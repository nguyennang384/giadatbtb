// Chất lượng dữ liệu: đọc/ghi CSV, kiểm tra hợp lệ, phát hiện trùng và giá ảo.
import { PRICE_TYPES, SHAPES } from '../config.js';
import { distanceM, isValidLatLng } from './geo.js';
import { median } from './valuation.js';

export const COMP_COLUMNS = [
  ['id', 'id'],
  ['lat', 'lat'],
  ['lng', 'lng'],
  ['dia_chi', 'address'],
  ['phuong_xa', 'ward'],
  ['loai_duong', 'roadType'],
  ['dien_tich', 'area'],
  ['mat_tien', 'frontage'],
  ['hinh_dang', 'shape'],
  ['don_gia', 'unitPrice'],
  ['loai_gia', 'priceType'],
  ['ngay', 'date'],
  ['nguon', 'source'],
  ['ghi_chu', 'note'],
];

// Nhận diện dấu phân cách ở dòng tiêu đề: dấu phẩy, chấm phẩy (Excel tiếng Việt) hoặc tab.
export function detectDelimiter(firstLine) {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let q = false;
  for (const ch of firstLine) {
    if (ch === '"') q = !q;
    else if (!q && ch in counts) counts[ch] += 1;
  }
  const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return n ? best : ',';
}

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const s = String(text || '').replace(/^﻿/, '');
  const delim = detectDelimiter(s.split(/\r?\n/)[0] || '');
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 1;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function csvCell(v) {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function compsToCSV(comps) {
  const head = COMP_COLUMNS.map(([h]) => h).join(',');
  const lines = comps.map((c) => COMP_COLUMNS.map(([, k]) => csvCell(c[k])).join(','));
  return [head, ...lines].join('\n');
}

const toNum = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return NaN;
  // chấp nhận "41,5" hoặc "41.5"
  const s = String(v).trim().replace(/\s/g, '');
  const normalized = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
  return parseFloat(normalized);
};

// Excel tiếng Việt hay đổi ngày thành dd/mm/yyyy hoặc d-m-yyyy: đưa về yyyy-mm-dd.
export function normalizeDate(v) {
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return s.slice(0, 10);
}

export function validateComp(raw) {
  const errors = [];
  const c = {
    id: raw.id || `c_${Math.random().toString(36).slice(2, 10)}`,
    lat: toNum(raw.lat),
    lng: toNum(raw.lng),
    address: (raw.address || '').trim(),
    ward: (raw.ward || '').trim(),
    roadType: parseInt(raw.roadType, 10),
    area: toNum(raw.area),
    frontage: toNum(raw.frontage),
    shape: SHAPES[String(raw.shape || '').toUpperCase()] ? String(raw.shape).toUpperCase() : 'VU',
    unitPrice: toNum(raw.unitPrice),
    priceType: PRICE_TYPES[raw.priceType] ? raw.priceType : 'chao',
    date: raw.date ? normalizeDate(raw.date) : new Date().toISOString().slice(0, 10),
    source: (raw.source || '').trim(),
    note: (raw.note || '').trim(),
  };
  if (!isValidLatLng(c.lat, c.lng)) errors.push('Tọa độ không hợp lệ');
  if (![1, 2, 3, 4].includes(c.roadType)) errors.push('Loại đường phải là 1–4');
  if (!(c.area > 0)) errors.push('Diện tích phải lớn hơn 0');
  if (!(c.unitPrice > 0)) errors.push('Đơn giá phải lớn hơn 0');
  if (c.unitPrice > 1000) errors.push('Đơn giá tính bằng triệu đồng/m², kiểm tra lại (đang > 1.000)');
  if (Number.isNaN(new Date(c.date).getTime())) errors.push('Ngày không hợp lệ (yyyy-mm-dd)');
  if (!Number.isFinite(c.frontage)) c.frontage = null;
  return { comp: c, errors };
}

export function compsFromCSV(text) {
  const rows = parseCSV(text);
  if (!rows.length) return { comps: [], errors: [{ line: 0, errors: ['Không có dữ liệu'] }] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const map = {};
  for (const [h, k] of COMP_COLUMNS) {
    const idx = header.indexOf(h);
    if (idx >= 0) map[k] = idx;
  }
  const missing = ['lat', 'lng', 'roadType', 'area', 'unitPrice'].filter((k) => map[k] === undefined);
  if (missing.length) {
    return { comps: [], errors: [{ line: 1, errors: [`Thiếu cột: ${missing.map((k) => COMP_COLUMNS.find((c) => c[1] === k)[0]).join(', ')}`] }] };
  }
  const comps = [];
  const errors = [];
  rows.slice(1).forEach((r, i) => {
    const raw = {};
    for (const [k, idx] of Object.entries(map)) raw[k] = r[idx];
    if (!raw.id) delete raw.id;
    const { comp, errors: e } = validateComp(raw);
    if (e.length) errors.push({ line: i + 2, errors: e });
    else comps.push(comp);
  });
  return { comps, errors };
}

// Hai điểm cách nhau < 30 m, lệch diện tích < 5%, lệch ngày < 60 ngày → nghi trùng.
export function findDuplicates(comps, { meters = 30, areaPct = 0.05, days = 60 } = {}) {
  const pairs = [];
  for (let i = 0; i < comps.length; i += 1) {
    for (let j = i + 1; j < comps.length; j += 1) {
      const a = comps[i];
      const b = comps[j];
      if (distanceM(a, b) > meters) continue;
      if (Math.abs(a.area - b.area) / Math.max(a.area, b.area) > areaPct) continue;
      const dd = Math.abs(new Date(a.date) - new Date(b.date)) / 86400000;
      if (dd > days) continue;
      pairs.push([a.id, b.id]);
    }
  }
  return pairs;
}

// Điểm lệch > 25% so với trung vị các điểm cùng loại đường trong 1,5 km (cần ≥ 3 điểm lân cận).
export function flagOutliers(comps, { radius = 1500, pct = 0.25 } = {}) {
  const flags = {};
  for (const c of comps) {
    const near = comps.filter((o) => o.id !== c.id && o.roadType === c.roadType && distanceM(c, o) <= radius);
    if (near.length < 3) continue;
    const med = median(near.map((o) => o.unitPrice));
    const dev = (c.unitPrice - med) / med;
    if (Math.abs(dev) > pct) flags[c.id] = { median: med, dev };
  }
  return flags;
}

export function dataHealth(comps) {
  const byType = {};
  for (const k of Object.keys(PRICE_TYPES)) byType[k] = 0;
  for (const c of comps) byType[c.priceType] = (byType[c.priceType] || 0) + 1;
  const real = (byType['giao-dich'] || 0) + (byType['dau-gia'] || 0);
  return {
    total: comps.length,
    byType,
    realShare: comps.length ? real / comps.length : 0,
    duplicates: findDuplicates(comps).length,
    outliers: Object.keys(flagOutliers(comps)).length,
  };
}
