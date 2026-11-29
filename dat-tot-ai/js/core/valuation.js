// Tham chiếu giá theo phương pháp so sánh có lọc không gian.
// Quy trình (khớp quy tắc giadatbtb):
// 1. Loại điểm quá 24 tháng.
// 2. Lọc cùng loại đường, trong bán kính 2 km (đô thị) / 5 km (nông thôn); thiếu thì nới gấp đôi;
//    vẫn thiếu thì mượn loại đường liền kề, có quy đổi hệ số.
// 3. Chuẩn hóa từng điểm: giá chào → giá giao dịch, hình dáng → vuông, chiều sâu → lớp đầu.
// 4. Lọc nhiễu ±25% quanh trung vị khi có ≥ 4 điểm.
// 5. Lấy 5 điểm gần nhất, đưa 3 điểm gần nhất vào công thức, trọng số W = tin cậy × thời gian / (d² + 100).
// 6. Kiểm soát chênh lệch: ≤ 10% đạt, ≤ 15% trần, > 15% vượt.
// 7. Giá trị đất = Đơn giá × (S × r + S × (1 − r) × 35%); cộng công trình theo chiết trừ – hao mòn.
import { DEFAULT_PARAMS, PRICE_TYPES, SHAPES, BUILDING_TYPES } from '../config.js';
import { distanceM, bearingRad } from './geo.js';

const MIN_COMPS = 3;

export function depthFactor(area, frontage, p = DEFAULT_PARAMS) {
  if (!(frontage > 0) || !(area > 0)) return 1;
  const depth = area / frontage;
  if (depth <= p.depthBase) return 1;
  return (p.depthBase + (depth - p.depthBase) * p.depthExcessRate) / depth;
}

export function monthsBetween(fromISO, toISO) {
  const a = new Date(fromISO);
  const b = new Date(toISO);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return Infinity;
  return (b - a) / (1000 * 60 * 60 * 24 * 30.4375);
}

export function median(values) {
  if (!values.length) return NaN;
  const s = [...values].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function shapeFactor(code) {
  return (SHAPES[code] || SHAPES.VU).factor;
}

// Đơn giá của một điểm so sánh sau khi đưa về chuẩn của thửa cần tra.
export function normalizeComp(comp, subject, p, { roadConvert = false } = {}) {
  const type = PRICE_TYPES[comp.priceType] || PRICE_TYPES.chao;
  const k = subject.isUrban === false ? p.offerDiscountRural : p.offerDiscountUrban;
  let price = comp.unitPrice;
  const notes = [];
  if (type.isOffer) {
    price *= 1 - k;
    notes.push(`giá chào −${Math.round(k * 100)}%`);
  }
  const sf = shapeFactor(comp.shape);
  if (sf !== 1) {
    price /= sf;
    notes.push(`hình dáng ÷${sf}`);
  }
  const df = depthFactor(comp.area, comp.frontage, p);
  if (df !== 1) {
    price /= df;
    notes.push(`chiều sâu ÷${df.toFixed(3)}`);
  }
  if (roadConvert && comp.roadType !== subject.roadType) {
    const f = (p.roadFactor[subject.roadType] || 1) / (p.roadFactor[comp.roadType] || 1);
    price *= f;
    notes.push(`quy đổi đường ×${f.toFixed(2)}`);
  }
  return { price, notes, confidence: type.confidence };
}

export function buildingValue(building, today) {
  if (!building || !BUILDING_TYPES[building.type] || building.type === 'none') return { value: 0, wear: 0, cost: 0 };
  const t = BUILDING_TYPES[building.type];
  const floor = Number(building.floorArea) || 0;
  const year = Number(building.yearBuilt) || new Date(today).getFullYear();
  const age = Math.max(0, new Date(today).getFullYear() - year);
  const wear = Math.min(0.8, age / t.life);
  const cost = t.cost * floor;
  return { value: cost * (1 - wear), wear, cost, age };
}

export function valuate(subject, comps, options = {}) {
  const p = { ...DEFAULT_PARAMS, ...(options.params || {}) };
  p.roadFactor = { ...DEFAULT_PARAMS.roadFactor, ...((options.params && options.params.roadFactor) || {}) };
  const today = options.today || new Date().toISOString().slice(0, 10);
  const steps = [];
  const excluded = [];

  if (!(subject && Number.isFinite(subject.lat) && Number.isFinite(subject.lng))) {
    return { ok: false, reason: 'Chưa có vị trí thửa đất. Chạm vào bản đồ hoặc nhập tọa độ.' };
  }
  if (!(subject.area > 0)) return { ok: false, reason: 'Nhập diện tích lớn hơn 0.' };
  if (!subject.roadType) return { ok: false, reason: 'Chọn loại đường.' };

  // 1. tuổi dữ liệu
  const fresh = [];
  for (const c of comps || []) {
    if (!(c.unitPrice > 0) || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) {
      excluded.push({ comp: c, reason: 'Thiếu tọa độ hoặc đơn giá' });
      continue;
    }
    const age = monthsBetween(c.date, today);
    if (age > p.ageMaxMonths) {
      excluded.push({ comp: c, reason: `Quá ${p.ageMaxMonths} tháng` });
      continue;
    }
    fresh.push({ comp: c, age: Math.max(0, age), distance: distanceM(subject, c), bearing: bearingRad(subject, c) });
  }

  // 2. lọc không gian
  const baseRadius = subject.isUrban === false ? p.radiusRural : p.radiusUrban;
  let radius = baseRadius;
  let borrowed = false;
  let pool = fresh.filter((x) => x.comp.roadType === subject.roadType && x.distance <= radius);
  steps.push(`Cùng loại đường trong ${radius / 1000} km: ${pool.length} điểm.`);
  if (pool.length < MIN_COMPS) {
    radius = baseRadius * 2;
    pool = fresh.filter((x) => x.comp.roadType === subject.roadType && x.distance <= radius);
    steps.push(`Nới bán kính lên ${radius / 1000} km: ${pool.length} điểm.`);
  }
  if (pool.length < MIN_COMPS) {
    const adjacent = fresh.filter(
      (x) => Math.abs(x.comp.roadType - subject.roadType) === 1 && x.distance <= radius && !pool.includes(x),
    );
    if (adjacent.length) {
      borrowed = true;
      pool = pool.concat(adjacent);
      steps.push(`Mượn ${adjacent.length} điểm loại đường liền kề, có quy đổi hệ số.`);
    }
  }
  if (!pool.length) {
    return {
      ok: false,
      reason: 'Không có điểm so sánh phù hợp quanh vị trí này. Bổ sung dữ liệu khu vực trong mục Kho dữ liệu.',
      excluded,
      steps,
    };
  }

  // 3. chuẩn hóa
  let items = pool.map((x) => {
    const n = normalizeComp(x.comp, subject, p, { roadConvert: borrowed });
    const timeW = x.age <= p.ageFullMonths ? 1 : 1 - ((x.age - p.ageFullMonths) / (p.ageMaxMonths - p.ageFullMonths)) * 0.5;
    return { ...x, price: n.price, notes: n.notes, confidence: n.confidence, timeW, borrowed: x.comp.roadType !== subject.roadType };
  });

  // 4. lọc nhiễu
  if (items.length >= 4) {
    const med = median(items.map((i) => i.price));
    const kept = [];
    for (const i of items) {
      const dev = Math.abs(i.price - med) / med;
      if (dev > p.outlierPct) excluded.push({ comp: i.comp, reason: `Lệch ${Math.round(dev * 100)}% so với trung vị` });
      else kept.push(i);
    }
    steps.push(`Lọc nhiễu ±${Math.round(p.outlierPct * 100)}% quanh trung vị ${med.toFixed(1)} tr/m²: còn ${kept.length} điểm.`);
    items = kept;
  }

  // 5. chọn điểm và trọng số
  items.sort((a, b) => a.distance - b.distance);
  const considered = items.slice(0, p.maxComps);
  const used = considered.slice(0, p.formulaComps);
  used.forEach((i) => {
    i.weight = (i.confidence * i.timeW) / (i.distance ** 2 + 100);
  });
  const wSum = used.reduce((s, i) => s + i.weight, 0);
  const rep = used.reduce((s, i) => s + i.weight * i.price, 0) / wSum;
  used.forEach((i) => {
    i.share = i.weight / wSum;
  });

  // 6. kiểm soát
  const control = used.map((i) => {
    const dev = (i.price - rep) / rep;
    const a = Math.abs(dev);
    return { id: i.comp.id, dev, status: a <= p.controlPass ? 'dat' : a <= p.controlMax ? 'tran' : 'vuot' };
  });

  // 7. giá trị
  const sf = shapeFactor(subject.shape);
  const df = depthFactor(subject.area, subject.frontage, p);
  const unitPrice = rep * sf * df;
  const ratio = Math.min(1, Math.max(0, subject.residentialRatio ?? 1));
  const effectiveArea = subject.area * ratio + subject.area * (1 - ratio) * p.gardenRate;
  const landValue = unitPrice * effectiveArea;
  const bld = buildingValue(subject.building, today);
  const total = landValue + bld.value;

  // khoảng giá
  const variance = used.reduce((s, i) => s + i.share * (i.price - rep) ** 2, 0);
  let spread = Math.sqrt(variance) / rep;
  spread = Math.min(0.2, Math.max(0.05, spread));
  const avgConf = used.reduce((s, i) => s + i.confidence * i.share, 0);
  if (borrowed) spread += 0.03;
  if (avgConf < 0.7) spread += 0.02;
  spread = Math.min(0.25, spread);

  // độ tin cậy
  const avgDist = used.reduce((s, i) => s + i.distance * i.share, 0);
  let score = used.length >= 3 ? 40 : used.length === 2 ? 25 : 10;
  score += Math.round(avgConf * 30);
  score += avgDist <= 500 ? 20 : avgDist <= 1500 ? 12 : 5;
  if (control.every((c) => c.status !== 'vuot')) score += 10;
  if (borrowed) score -= 10;
  score = Math.max(0, Math.min(100, score));
  const level = score >= 75 ? 'Cao' : score >= 50 ? 'Trung bình' : 'Thấp';
  const confidenceNotes = [];
  if (used.length < 3) confidenceNotes.push(`Chỉ có ${used.length} điểm so sánh.`);
  if (avgConf < 0.7) confidenceNotes.push('Phần lớn là giá chào, ít giao dịch thật.');
  if (avgDist > 1500) confidenceNotes.push('Điểm so sánh ở xa (trên 1,5 km).');
  if (borrowed) confidenceNotes.push('Phải mượn loại đường liền kề.');
  if (control.some((c) => c.status === 'vuot')) confidenceNotes.push('Có điểm lệch quá 15% so với mức đại diện.');

  steps.push(`Đơn giá đại diện ${rep.toFixed(2)} tr/m² × hình dáng ${sf} × chiều sâu ${df.toFixed(3)} = ${unitPrice.toFixed(2)} tr/m².`);
  steps.push(`Diện tích quy đổi ${effectiveArea.toFixed(1)} m² (đất ở ${Math.round(ratio * 100)}%, vườn tính ${Math.round(p.gardenRate * 100)}%).`);

  return {
    ok: true,
    today,
    radius,
    borrowed,
    representative: rep,
    unitPrice,
    shapeFactor: sf,
    depthFactor: df,
    effectiveArea,
    landValue,
    building: bld,
    total,
    low: total * (1 - spread),
    high: total * (1 + spread),
    spread,
    confidence: { score, level, notes: confidenceNotes },
    used: used.map(slim),
    considered: considered.map(slim),
    control,
    excluded: excluded.map((e) => ({ id: e.comp.id, reason: e.reason })),
    steps,
  };
}

function slim(i) {
  return {
    id: i.comp.id,
    lat: i.comp.lat,
    lng: i.comp.lng,
    roadType: i.comp.roadType,
    priceType: i.comp.priceType,
    date: i.comp.date,
    rawPrice: i.comp.unitPrice,
    price: i.price,
    distance: i.distance,
    bearing: i.bearing,
    notes: i.notes,
    confidence: i.confidence,
    weight: i.weight ?? 0,
    share: i.share ?? 0,
    borrowed: i.borrowed,
  };
}

// Phân tích giá chào và biên độ thương lượng.
export function analyzeDeal(result, askingPrice, riskDiscount = 0) {
  if (!result || !result.ok) return null;
  const mid = result.total * (1 - riskDiscount);
  const opening = result.low * (1 - riskDiscount);
  const ceiling = result.high * (1 - riskDiscount);
  const out = { opening, target: mid, ceiling, riskDiscount };
  if (askingPrice > 0) {
    out.asking = askingPrice;
    out.gap = askingPrice - mid;
    out.gapPct = (askingPrice - mid) / askingPrice;
    if (askingPrice <= mid) out.verdict = { code: 'tot', label: 'Giá chào tốt, thấp hơn mức hợp lý', tone: 'good' };
    else if (askingPrice <= ceiling) out.verdict = { code: 'trong-khung', label: 'Trong khung, nên thương lượng', tone: 'info' };
    else if (askingPrice <= ceiling * 1.1) out.verdict = { code: 'cao', label: 'Cao hơn khung, cần đàm phán mạnh', tone: 'warn' };
    else out.verdict = { code: 'qua-cao', label: 'Cao bất thường, cân nhắc bỏ qua', tone: 'bad' };
  }
  return out;
}

// Lợi suất cho thuê.
export function analyzeYield({ price, monthlyRent, costPct = 0.1, vacancyMonths = 1 }) {
  if (!(price > 0) || !(monthlyRent > 0)) return null;
  const grossYear = monthlyRent * 12;
  const effective = monthlyRent * Math.max(0, 12 - vacancyMonths);
  const net = effective * (1 - costPct);
  return {
    grossYield: grossYear / price,
    netYield: net / price,
    netYear: net,
    paybackYears: price / net,
  };
}
