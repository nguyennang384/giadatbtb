// Số liệu kinh doanh cho trang Tổng quan.
import { SOURCES } from '../config.js';

export function sameMonth(iso, ref) {
  const a = new Date(iso);
  const b = new Date(ref);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function businessStats(cases, { today, target = 100 } = {}) {
  const ref = today || new Date().toISOString();
  const active = cases.filter((c) => c.status !== 'huy');
  const month = active.filter((c) => sameMonth(c.createdAt, ref));
  const paid = month.filter((c) => c.paid);
  const revenue = paid.reduce((s, c) => s + (c.fee || 0), 0);
  const avgFee = paid.length ? revenue / paid.length : 0;
  const d = new Date(ref);
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const dayOfMonth = d.getDate();
  const remainingDays = Math.max(1, daysInMonth - dayOfMonth + 1);
  const gap = Math.max(0, target - revenue);
  const feeForPlan = avgFee || 0.35;
  const bySource = {};
  for (const k of Object.keys(SOURCES)) bySource[k] = { count: 0, revenue: 0 };
  for (const c of month) {
    const k = bySource[c.customer?.source] ? c.customer.source : 'khac';
    bySource[k].count += 1;
    if (c.paid) bySource[k].revenue += c.fee || 0;
  }
  return {
    monthCases: month.length,
    paidCases: paid.length,
    revenue,
    avgFee,
    target,
    progress: target > 0 ? Math.min(1, revenue / target) : 0,
    casesNeeded: Math.ceil(gap / feeForPlan),
    perDayNeeded: gap > 0 ? Math.ceil(gap / feeForPlan / remainingDays) : 0,
    remainingDays,
    unpaid: month.filter((c) => !c.paid).length,
    open: active.filter((c) => c.status === 'moi' || c.status === 'dang-xu-ly').length,
    bySource,
  };
}
