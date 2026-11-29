// Định dạng số theo kiểu Việt Nam. Đầu vào tiền: triệu đồng.
const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: d });

export function num(v, d = 1) {
  if (!Number.isFinite(v)) return '—';
  return nf(d).format(v);
}

// 7164 → "7,16 tỷ"; 850 → "850 triệu"; 0.3 → "300.000 đ"
export function money(tr, opts = {}) {
  if (!Number.isFinite(tr)) return '—';
  const abs = Math.abs(tr);
  if (abs >= 1000) return `${nf(2).format(tr / 1000)} tỷ`;
  if (abs >= 1) return `${nf(abs >= 100 ? 0 : 1).format(tr)} triệu`;
  if (opts.vnd !== false) return `${nf(0).format(Math.round(tr * 1e6))} đ`;
  return `${nf(2).format(tr)} triệu`;
}

export function vnd(tr) {
  if (!Number.isFinite(tr)) return '—';
  return `${nf(0).format(Math.round(tr * 1e6))} đ`;
}

export function unit(trPerM2) {
  return Number.isFinite(trPerM2) ? `${nf(1).format(trPerM2)} tr/m²` : '—';
}

export function pct(v, d = 0) {
  return Number.isFinite(v) ? `${nf(d).format(v * 100)}%` : '—';
}

export function meters(m) {
  if (!Number.isFinite(m)) return '—';
  return m >= 1000 ? `${nf(1).format(m / 1000)} km` : `${Math.round(m)} m`;
}

export function dateVN(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function monthYear(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function escapeHTML(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
