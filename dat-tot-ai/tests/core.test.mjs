import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valuate, depthFactor, analyzeDeal, analyzeYield, median, buildingValue } from '../js/core/valuation.js';
import { assessRisk } from '../js/core/risk.js';
import { parseCSV, compsToCSV, compsFromCSV, findDuplicates, flagOutliers, validateComp } from '../js/core/quality.js';
import { parseLatLng, distanceM } from '../js/core/geo.js';
import { businessStats } from '../js/core/analytics.js';
import { demoComps, demoCases } from '../js/demo-data.js';
import { money, unit } from '../js/core/format.js';

const TODAY = '2026-11-29';
const base = { lat: 18.68, lng: 105.68 };
// điểm cách tâm theo hướng bắc khoảng d mét
const north = (d) => ({ lat: base.lat + d / 111320, lng: base.lng });

function comp(id, d, price, extra = {}) {
  return { id, ...north(d), roadType: 2, area: 100, frontage: 5, shape: 'VU', unitPrice: price, priceType: 'giao-dich', date: '2026-10-01', ...extra };
}

const subject = { ...base, area: 100, residentialRatio: 1, frontage: 5, roadType: 2, shape: 'VU', isUrban: true };

test('khoảng cách Haversine chính xác ±1%', () => {
  const d = distanceM(base, north(1000));
  assert.ok(Math.abs(d - 1000) < 10, `d=${d}`);
});

test('đọc tọa độ từ chuỗi và link Google Maps', () => {
  assert.deepEqual(parseLatLng('18.6733, 105.6923'), { lat: 18.6733, lng: 105.6923 });
  assert.deepEqual(parseLatLng('https://www.google.com/maps/@18.6733,105.6923,17z'), { lat: 18.6733, lng: 105.6923 });
  assert.deepEqual(parseLatLng('https://maps.google.com/?q=18.70,105.68'), { lat: 18.7, lng: 105.68 });
  assert.deepEqual(parseLatLng('...!3d18.6612!4d105.7001'), { lat: 18.6612, lng: 105.7001 });
  assert.equal(parseLatLng('abc'), null);
});

test('hệ số chiều sâu: ≤ 25 m giữ nguyên, phần vượt tính 57,5%', () => {
  assert.equal(depthFactor(100, 5), 1); // sâu 20 m
  const f = depthFactor(200, 5); // sâu 40 m
  assert.ok(Math.abs(f - (25 + 15 * 0.575) / 40) < 1e-9);
  assert.equal(depthFactor(100, null), 1);
});

test('3 điểm giao dịch cùng giá → đơn giá đúng bằng giá đó', () => {
  const r = valuate(subject, [comp('a', 100, 50), comp('b', 200, 50), comp('c', 300, 50)], { today: TODAY });
  assert.equal(r.ok, true);
  assert.ok(Math.abs(r.unitPrice - 50) < 1e-9);
  assert.ok(Math.abs(r.landValue - 5000) < 1e-6);
  assert.equal(r.used.length, 3);
  assert.ok(r.low < r.total && r.total < r.high);
});

test('điểm gần có trọng số lớn hơn điểm xa', () => {
  const r = valuate(subject, [comp('gan', 50, 60), comp('xa1', 900, 40), comp('xa2', 950, 40)], { today: TODAY });
  assert.ok(r.representative > 50, `rep=${r.representative}`);
  assert.ok(r.used[0].share > r.used[1].share);
});

test('giá chào được trừ 8% ở đô thị', () => {
  const r = valuate(subject, [comp('a', 100, 50, { priceType: 'chao' }), comp('b', 120, 50, { priceType: 'chao' }), comp('c', 140, 50, { priceType: 'chao' })], { today: TODAY });
  assert.ok(Math.abs(r.representative - 46) < 1e-9);
});

test('lọc nhiễu loại điểm lệch > 25% trung vị', () => {
  const r = valuate(subject, [comp('a', 100, 50), comp('b', 150, 52), comp('c', 200, 48), comp('ao', 120, 90)], { today: TODAY });
  assert.ok(r.excluded.some((e) => e.id === 'ao'));
  assert.ok(!r.used.some((u) => u.id === 'ao'));
});

test('loại điểm quá 24 tháng', () => {
  const r = valuate(subject, [comp('a', 100, 50), comp('b', 150, 50), comp('c', 200, 50), comp('cu', 50, 20, { date: '2023-01-01' })], { today: TODAY });
  assert.ok(r.excluded.some((e) => e.id === 'cu' && /24 tháng/.test(e.reason)));
});

test('thiếu điểm cùng loại đường thì nới bán kính, rồi mượn đường liền kề', () => {
  const far = [comp('x1', 3000, 50), comp('x2', 3200, 50), comp('x3', 3500, 50)];
  const r1 = valuate(subject, far, { today: TODAY });
  assert.equal(r1.radius, 4000);
  assert.equal(r1.borrowed, false);
  const mixed = [comp('a', 100, 50), comp('n1', 150, 70, { roadType: 1 }), comp('n2', 180, 70, { roadType: 1 })];
  const r2 = valuate(subject, mixed, { today: TODAY });
  assert.equal(r2.borrowed, true);
  // 70 × 0,7/1,0 = 49 → quy đổi về đường loại 2
  assert.ok(r2.used.filter((u) => u.borrowed).every((u) => Math.abs(u.price - 49) < 1e-9));
});

test('không có dữ liệu → báo lỗi dễ hiểu', () => {
  const r = valuate(subject, [], { today: TODAY });
  assert.equal(r.ok, false);
  assert.match(r.reason, /Kho dữ liệu/);
});

test('đất vườn tính 35%: 200 m², đất ở 80%, 41,17 tr/m² → 7.164 tr (ví dụ trong SKILL)', () => {
  const s = { ...subject, area: 200, residentialRatio: 0.8, frontage: null };
  const r = valuate(s, [comp('a', 100, 41.17), comp('b', 200, 41.17), comp('c', 300, 41.17)], { today: TODAY });
  assert.ok(Math.abs(r.effectiveArea - 174) < 1e-9);
  assert.ok(Math.abs(r.landValue - 41.17 * 174) < 1e-6);
});

test('công trình: hao mòn theo tuổi, tối đa 80%', () => {
  const b = buildingValue({ type: 'cap4', floorArea: 100, yearBuilt: 2011 }, TODAY);
  assert.equal(b.cost, 300);
  assert.ok(Math.abs(b.wear - 15 / 30) < 1e-9);
  const old = buildingValue({ type: 'cap4', floorArea: 100, yearBuilt: 1970 }, TODAY);
  assert.equal(old.wear, 0.8);
});

test('phân tích giá chào', () => {
  const r = { ok: true, total: 1000, low: 900, high: 1100 };
  assert.equal(analyzeDeal(r, 950).verdict.code, 'tot');
  assert.equal(analyzeDeal(r, 1050).verdict.code, 'trong-khung');
  assert.equal(analyzeDeal(r, 1150).verdict.code, 'cao');
  assert.equal(analyzeDeal(r, 1500).verdict.code, 'qua-cao');
  const withRisk = analyzeDeal(r, 1000, 0.07);
  assert.ok(Math.abs(withRisk.target - 930) < 1e-9);
});

test('lợi suất cho thuê', () => {
  const y = analyzeYield({ price: 1200, monthlyRent: 10, costPct: 0.1, vacancyMonths: 0 });
  assert.ok(Math.abs(y.grossYield - 0.1) < 1e-9);
  assert.ok(Math.abs(y.netYield - 0.09) < 1e-9);
});

test('rủi ro: mục chặn → Rất cao; chưa rõ tính 40% trọng số', () => {
  assert.equal(assessRisk({ qh_giaothong: 'co' }).code, 'rat-cao');
  const r = assessRisk({ lo_gioi: 'co', pl_mucdich: 'chua-ro' });
  assert.equal(r.score, 16);
  assert.equal(r.code, 'thap');
  assert.equal(assessRisk({ pl_sochung: 'co', lo_gioi: 'co' }).code, 'trung-binh');
  assert.equal(assessRisk({}).answered, 0);
});

test('CSV: ghi rồi đọc lại giữ nguyên dữ liệu, chấp nhận dấu phẩy thập phân', () => {
  const comps = [{ id: 'x1', lat: 18.7, lng: 105.6, address: 'Ngõ 5, "Khối 3"', ward: 'Vinh Phú', roadType: 3, area: 90, frontage: 5, shape: 'VU', unitPrice: 27.5, priceType: 'giao-dich', date: '2026-08-01', source: 'MG A', note: '' }];
  const back = compsFromCSV(compsToCSV(comps));
  assert.equal(back.errors.length, 0);
  assert.equal(back.comps[0].address, 'Ngõ 5, "Khối 3"');
  assert.equal(back.comps[0].unitPrice, 27.5);
  const vn = compsFromCSV('lat;lng;loai_duong;dien_tich;don_gia\n18,7;105,6;2;100;41,5');
  assert.equal(vn.comps[0].unitPrice, 41.5);
  assert.equal(parseCSV('a,b\n1,2\n').length, 2);
});

test('CSV: báo dòng lỗi và cột thiếu', () => {
  const r = compsFromCSV('lat,lng,loai_duong,dien_tich,don_gia\n18.7,105.6,9,100,40');
  assert.equal(r.comps.length, 0);
  assert.equal(r.errors[0].line, 2);
  assert.match(compsFromCSV('lat,lng\n1,2').errors[0].errors[0], /Thiếu cột/);
  assert.ok(validateComp({ lat: 18.7, lng: 105.6, roadType: 1, area: 50, unitPrice: 4500 }).errors.some((e) => /triệu/.test(e)));
});

test('dữ liệu mẫu: phát hiện được bản trùng và giá ảo cài sẵn', () => {
  const comps = demoComps(new Date(TODAY));
  assert.ok(findDuplicates(comps).some(([a, b]) => [a, b].includes('demo-dup')));
  assert.ok(flagOutliers(comps)['demo-ao']);
});

test('dữ liệu mẫu: mọi hồ sơ mẫu đều ra kết quả', () => {
  const now = new Date(TODAY);
  const comps = demoComps(now);
  for (const c of demoCases(now)) {
    const r = valuate(c.property, comps, { today: TODAY });
    assert.equal(r.ok, true, `${c.code}: ${r.reason}`);
    assert.ok(r.total > 0);
  }
});

test('thống kê doanh thu tháng', () => {
  const cases = [
    { createdAt: '2026-11-03', fee: 0.3, paid: true, status: 'da-giao', customer: { source: 'zalo' } },
    { createdAt: '2026-11-10', fee: 0.99, paid: true, status: 'da-giao', customer: { source: 'moi-gioi' } },
    { createdAt: '2026-11-12', fee: 0.15, paid: false, status: 'moi', customer: { source: 'zalo' } },
    { createdAt: '2026-10-12', fee: 0.5, paid: true, status: 'da-giao', customer: { source: 'zalo' } },
  ];
  const s = businessStats(cases, { today: '2026-11-20', target: 100 });
  assert.ok(Math.abs(s.revenue - 1.29) < 1e-9);
  assert.equal(s.monthCases, 3);
  assert.equal(s.unpaid, 1);
  assert.equal(s.bySource.zalo.count, 2);
});

test('định dạng tiền Việt', () => {
  assert.equal(money(7164), '7,16 tỷ');
  assert.equal(money(850), '850 triệu');
  assert.equal(money(0.3), '300.000 đ');
  assert.equal(unit(41.17), '41,2 tr/m²');
});

test('file mẫu nhập giao dịch đọc được, ngày dd/mm/yyyy đổi đúng', async () => {
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(new URL('../templates/mau-nhap-giao-dich.csv', import.meta.url), 'utf8');
  const { comps, errors } = compsFromCSV(text);
  assert.equal(errors.length, 0);
  assert.equal(comps.length, 2);
  assert.equal(comps[0].date, '2026-10-15');
  assert.equal(comps[0].lat, 18.6712);
  assert.equal(comps[1].unitPrice, 65);
  assert.equal(validateComp({ lat: 18.7, lng: 105.7, roadType: 2, area: 90, unitPrice: 30, date: '3-1-2026' }).comp.date, '2026-01-03');
});
