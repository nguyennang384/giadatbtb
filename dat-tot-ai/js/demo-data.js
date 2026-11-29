// DỮ LIỆU MẪU MINH HỌA. Không phải giá thị trường thật.
// Tọa độ đặt quanh 6 phường khu Vinh cũ để trải nghiệm thuật toán; đơn giá sinh theo quy luật,
// chỉ dùng để chạy thử. Thay bằng dữ liệu bạn tự thu thập trước khi dùng thật.

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const CLUSTERS = [
  { ward: 'Thành Vinh', lat: 18.679, lng: 105.68, base: { 1: 118, 2: 68, 3: 45, 4: 29 } },
  { ward: 'Trường Vinh', lat: 18.662, lng: 105.695, base: { 1: 96, 2: 60, 3: 41, 4: 27 } },
  { ward: 'Vinh Phú', lat: 18.699, lng: 105.688, base: { 1: 62, 2: 39, 3: 27, 4: 18 } },
  { ward: 'Vinh Hưng', lat: 18.717, lng: 105.66, base: { 1: 46, 2: 29, 3: 19.5, 4: 12.5 } },
  { ward: 'Vinh Lộc', lat: 18.66, lng: 105.725, base: { 1: 51, 2: 32, 3: 22, 4: 15 } },
  { ward: 'Cửa Lò', lat: 18.808, lng: 105.721, base: { 1: 56, 2: 31, 3: 20.5, 4: 13.5 } },
];

const ROAD_NAME = { 1: 'Trục chính', 2: 'Đường nhánh', 3: 'Ngõ ô tô', 4: 'Ngõ xe máy' };
const TYPES = ['giao-dich', 'chao', 'chao-da-kiem', 'giao-dich', 'dau-gia', 'chao', 'giao-dich', 'chao-da-kiem', 'chao', 'giao-dich'];
const SHAPES = ['VU', 'VU', 'VU', 'KV', 'VU', 'KEM', 'VU', 'KV'];

function isoMonthsAgo(now, months, day) {
  const d = new Date(now);
  d.setDate(1);
  d.setMonth(d.getMonth() - months);
  d.setDate(Math.min(day, 28));
  return d.toISOString().slice(0, 10);
}

export function demoComps(now = new Date()) {
  const r = rng(20261129);
  const out = [];
  let n = 1;
  for (const cl of CLUSTERS) {
    for (let i = 0; i < 10; i += 1) {
      const roadType = (i % 4) + 1;
      const lat = cl.lat + (r() - 0.5) * 0.016;
      const lng = cl.lng + (r() - 0.5) * 0.016;
      const frontage = Math.round((4.5 + r() * 6) * 10) / 10;
      const depth = 16 + r() * 18;
      const area = Math.round(frontage * depth);
      const type = TYPES[(i + n) % TYPES.length];
      const markup = type === 'chao' || type === 'chao-da-kiem' ? 1.08 : 1;
      const price = Math.round(cl.base[roadType] * (0.9 + r() * 0.2) * markup * 10) / 10;
      out.push({
        id: `demo-${String(n).padStart(3, '0')}`,
        lat: Math.round(lat * 1e6) / 1e6,
        lng: Math.round(lng * 1e6) / 1e6,
        address: `${ROAD_NAME[roadType]} khu ${String.fromCharCode(65 + i)}, ${cl.ward}`,
        ward: cl.ward,
        roadType,
        area,
        frontage,
        shape: SHAPES[(i + n) % SHAPES.length],
        unitPrice: price,
        priceType: type,
        date: isoMonthsAgo(now, Math.floor(r() * 20), 1 + Math.floor(r() * 27)),
        source: 'Dữ liệu mẫu',
        note: 'Minh họa, không phải giá thật',
        demo: true,
      });
      n += 1;
    }
  }
  // Hai điểm cố ý để minh họa cảnh báo: một bản trùng và một giá ảo.
  const dup = { ...out[0], id: 'demo-dup', address: `${out[0].address} (tin đăng lại)`, unitPrice: out[0].unitPrice * 1.02, priceType: 'chao' };
  const fake = { ...out[11], id: 'demo-ao', lat: CLUSTERS[1].lat, lng: CLUSTERS[1].lng, unitPrice: Math.round(out[11].unitPrice * 1.6 * 10) / 10, priceType: 'chao', address: `${out[11].address} (giá rao bất thường)` };
  out.push(dup, fake);
  return out;
}

function daysAgo(now, d) {
  const x = new Date(now);
  x.setDate(Math.max(1, x.getDate() - d));
  return x.toISOString();
}

export function demoCases(now = new Date()) {
  return [
    {
      id: 'case-demo-1',
      code: 'DT-DEMO-01',
      demo: true,
      createdAt: daysAgo(now, 6),
      status: 'da-giao',
      service: 'combo',
      fee: 0.3,
      paid: true,
      customer: { name: 'Anh Hùng (mẫu)', phone: '0900000001', source: 'video', referrer: '' },
      property: {
        address: 'Đường nhánh khu C, Thành Vinh', ward: 'Thành Vinh', lat: 18.6805, lng: 105.6812, isUrban: true,
        area: 120, residentialRatio: 1, frontage: 5, roadType: 2, shape: 'VU',
        building: { type: 'none', floorArea: 0, yearBuilt: '' }, askingPrice: 8900, monthlyRent: 0,
      },
      risk: { qh_chuaro: 'khong', lo_gioi: 'khong', pl_sochung: 'khong', pl_chuaso: 'khong', pl_tranchap: 'khong', ht_duong: 'khong' },
      notes: 'Khách so sánh 2 lô cùng tuyến, chốt lô này sau khi đàm phán.',
    },
    {
      id: 'case-demo-2',
      code: 'DT-DEMO-02',
      demo: true,
      createdAt: daysAgo(now, 3),
      status: 'dang-xu-ly',
      service: 'thamtra',
      fee: 0.99,
      paid: true,
      customer: { name: 'Chị Lan (mẫu)', phone: '0900000002', source: 'moi-gioi', referrer: 'Môi giới Tuấn' },
      property: {
        address: 'Ngõ ô tô khu B, Vinh Phú', ward: 'Vinh Phú', lat: 18.7005, lng: 105.6875, isUrban: true,
        area: 180, residentialRatio: 0.6, frontage: 6, roadType: 3, shape: 'KV',
        building: { type: 'cap4', floorArea: 70, yearBuilt: 2008 }, askingPrice: 4200, monthlyRent: 6,
      },
      risk: { lo_gioi: 'co', pl_mucdich: 'co', qh_chuaro: 'chua-ro', pl_sochung: 'khong', pl_chuaso: 'khong', pl_tranchap: 'khong' },
      notes: 'Có phần đất vườn 40%; cần xác minh lộ giới mở rộng ngõ.',
    },
    {
      id: 'case-demo-3',
      code: 'DT-DEMO-03',
      demo: true,
      createdAt: daysAgo(now, 1),
      status: 'moi',
      service: 'phieu',
      fee: 0.15,
      paid: false,
      customer: { name: 'Anh Minh (mẫu)', phone: '0900000003', source: 'zalo', referrer: '' },
      property: {
        address: 'Ngõ xe máy khu H, Cửa Lò', ward: 'Cửa Lò', lat: 18.809, lng: 105.72, isUrban: true,
        area: 95, residentialRatio: 1, frontage: 4.5, roadType: 4, shape: 'VU',
        building: { type: 'none', floorArea: 0, yearBuilt: '' }, askingPrice: 1450, monthlyRent: 0,
      },
      risk: {},
      notes: '',
    },
  ];
}
