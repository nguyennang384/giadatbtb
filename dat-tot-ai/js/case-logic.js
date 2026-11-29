// Ghép thuật toán giá + rủi ro + đàm phán cho một hồ sơ.
import { valuate, analyzeDeal, analyzeYield } from './core/valuation.js';
import { assessRisk } from './core/risk.js';
import { SERVICES } from './config.js';

export function emptyCase() {
  return {
    id: null,
    code: '',
    createdAt: new Date().toISOString(),
    status: 'moi',
    service: 'combo',
    fee: SERVICES.combo.price,
    paid: false,
    customer: { name: '', phone: '', source: 'zalo', referrer: '' },
    property: {
      address: '',
      ward: 'Thành Vinh',
      lat: null,
      lng: null,
      isUrban: true,
      area: null,
      residentialRatio: 1,
      frontage: null,
      roadType: 2,
      shape: 'VU',
      building: { type: 'none', floorArea: null, yearBuilt: '' },
      askingPrice: null,
      monthlyRent: null,
    },
    risk: {},
    notes: '',
  };
}

export function computeCase(c, state, today) {
  const p = c.property || {};
  const subject = {
    lat: num(p.lat),
    lng: num(p.lng),
    area: num(p.area),
    residentialRatio: Number.isFinite(num(p.residentialRatio)) ? num(p.residentialRatio) : 1,
    frontage: num(p.frontage),
    roadType: parseInt(p.roadType, 10),
    shape: p.shape || 'VU',
    isUrban: p.isUrban !== false,
    building: p.building,
  };
  const valuation = valuate(subject, state.comps, { params: state.settings.params, today });
  const risk = assessRisk(c.risk || {});
  const deal = valuation.ok ? analyzeDeal(valuation, num(p.askingPrice), risk.discount) : null;
  const priceForYield = num(p.askingPrice) > 0 ? num(p.askingPrice) : valuation.ok ? valuation.total : NaN;
  const yieldResult = analyzeYield({ price: priceForYield, monthlyRent: num(p.monthlyRent) });
  return { valuation, risk, deal, yield: yieldResult };
}

function num(v) {
  if (v === null || v === undefined || v === '') return NaN;
  return typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
}

export function summaryText(c, r, settings) {
  const { money, unit, pct } = fmt;
  const v = r.valuation;
  const lines = [
    `${settings.businessName} – Phiếu thẩm tra sơ bộ ${c.code}`,
    `Vị trí: ${c.property.address || `${c.property.lat}, ${c.property.lng}`}`,
    `Diện tích: ${c.property.area} m² (đất ở ${Math.round((c.property.residentialRatio ?? 1) * 100)}%)`,
  ];
  if (v.ok) {
    lines.push(`Khung giá tham chiếu: ${money(v.low)} – ${money(v.high)} (giữa ${money(v.total)})`);
    lines.push(`Đơn giá đất ở tham chiếu: ${unit(v.unitPrice)}`);
    if (r.deal) {
      lines.push(`Giá mua hợp lý: ${money(r.deal.opening)} – ${money(r.deal.target)}`);
      if (r.deal.asking) lines.push(`Giá chào ${money(r.deal.asking)}: ${r.deal.verdict.label} (chênh ${pct(r.deal.gapPct)})`);
    }
    lines.push(`Độ tin cậy: ${v.confidence.level}`);
  } else lines.push(`Chưa ra được khung giá: ${v.reason}`);
  lines.push(`Mức rủi ro: ${r.risk.level}${r.risk.flagged.length ? ` (${r.risk.flagged.length} điểm cần lưu ý)` : ''}`);
  lines.push('Kết quả mang tính tham khảo thị trường, không có giá trị pháp lý.');
  return lines.join('\n');
}

import * as fmt from './core/format.js';
