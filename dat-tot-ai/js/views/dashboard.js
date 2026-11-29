import { businessStats } from '../core/analytics.js';
import { dataHealth } from '../core/quality.js';
import { SOURCES, CASE_STATUS, SERVICES, PRICE_TYPES } from '../config.js';
import { money, num, pct, dateVN } from '../core/format.js';
import { esc, icon, pill } from '../ui.js';

export function renderDashboard(root, ctx) {
  const s = ctx.state;
  const st = businessStats(s.cases, { target: s.settings.targetRevenue });
  const dh = dataHealth(s.comps);
  const recent = [...s.cases].sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)).slice(0, 5);
  const maxSrc = Math.max(1, ...Object.values(st.bySource).map((x) => x.count));
  const hasDemo = s.cases.some((c) => c.demo) || s.comps.some((c) => c.demo);

  root.innerHTML = `
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Tổng quan tháng ${new Date().getMonth() + 1}</h1>
        <p>Doanh thu, số ca và sức khỏe kho dữ liệu.</p>
      </div>
      <button class="btn primary" data-act="new">${icon('plus')} Tạo hồ sơ thẩm tra</button>
    </div>
    ${hasDemo ? `<div class="notice info"><span>Đang có <b>dữ liệu mẫu minh họa</b> (không phải giá thật). Khi dùng thật, vào <a href="#cai-dat">Cài đặt</a> để xóa dữ liệu mẫu.</span></div>` : ''}

    <div class="grid-4">
      <div class="kpi">
        <span class="kpi-label">Doanh thu đã thu</span>
        <span class="kpi-value">${money(st.revenue)}</span>
        <div class="bar gold" title="Tiến độ mục tiêu"><i style="width:${(st.progress * 100).toFixed(1)}%"></i></div>
        <span class="kpi-sub">${pct(st.progress)} mục tiêu ${money(st.target)}</span>
      </div>
      <div class="kpi">
        <span class="kpi-label">Ca trong tháng</span>
        <span class="kpi-value">${st.monthCases}</span>
        <span class="kpi-sub">${st.paidCases} đã thu tiền · ${st.unpaid} chưa thu</span>
      </div>
      <div class="kpi">
        <span class="kpi-label">Phí trung bình/ca</span>
        <span class="kpi-value">${st.avgFee ? money(st.avgFee) : '—'}</span>
        <span class="kpi-sub">${st.open} ca đang mở</span>
      </div>
      <div class="kpi">
        <span class="kpi-label">Cần thêm để đạt mục tiêu</span>
        <span class="kpi-value">${num(st.casesNeeded, 0)} ca</span>
        <span class="kpi-sub">≈ ${num(st.perDayNeeded, 0)} ca/ngày trong ${st.remainingDays} ngày còn lại</span>
      </div>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h2>Khách đến từ đâu</h2><span class="muted small">tháng này</span></div>
        <div class="list">
          ${Object.entries(st.bySource)
            .filter(([, v]) => v.count)
            .sort((a, b) => b[1].count - a[1].count)
            .map(
              ([k, v]) => `
            <div>
              <div class="card-head small"><span>${esc(SOURCES[k])}</span><span class="num">${v.count} ca · ${money(v.revenue)}</span></div>
              <div class="bar"><i style="width:${((v.count / maxSrc) * 100).toFixed(1)}%"></i></div>
            </div>`,
            )
            .join('') || '<p class="muted small">Chưa có ca nào trong tháng.</p>'}
        </div>
        <p class="hint">Kênh có chi phí thấp nhất thường là video ngắn và môi giới giới thiệu. Ghi đúng nguồn khách ở mỗi hồ sơ để đo.</p>
      </section>

      <section class="card">
        <div class="card-head"><h2>Kho dữ liệu giá</h2><a class="btn sm" href="#du-lieu">Mở kho</a></div>
        <div class="grid-3">
          <div><div class="kpi-label">Tổng điểm</div><div class="kpi-value">${dh.total}</div></div>
          <div><div class="kpi-label">Giao dịch thật</div><div class="kpi-value">${pct(dh.realShare)}</div></div>
          <div><div class="kpi-label">Cần xem lại</div><div class="kpi-value">${dh.duplicates + dh.outliers}</div></div>
        </div>
        <div class="list small">
          ${Object.entries(dh.byType)
            .map(([k, n]) => `<div class="card-head"><span>${esc(PRICE_TYPES[k].label)}</span><span class="num">${n}</span></div>`)
            .join('')}
        </div>
        <p class="hint">Mục tiêu 90 ngày: 300–500 điểm, ít nhất 30% là giao dịch thật hoặc đấu giá.</p>
      </section>
    </div>

    <section class="card">
      <div class="card-head"><h2>Hồ sơ gần đây</h2><a class="btn sm" href="#ho-so">Tất cả hồ sơ</a></div>
      ${
        recent.length
          ? `<div class="list">${recent
              .map(
                (c) => `
          <div class="row-card">
            <div>
              <div class="title">${esc(c.property.address || 'Chưa có địa chỉ')}</div>
              <div class="meta"><span class="mono">${esc(c.code)}</span><span>${esc(c.customer.name || 'Khách lẻ')}</span><span>${dateVN(c.createdAt)}</span></div>
            </div>
            <div class="side">
              ${pill(CASE_STATUS[c.status]?.label || c.status, CASE_STATUS[c.status]?.tone)}
              <span class="small num">${money(c.fee)} · ${esc(SERVICES[c.service]?.label || '')}</span>
            </div>
            <div class="actions">
              <button class="btn sm" data-edit="${esc(c.id)}">${icon('edit')} Mở</button>
              <button class="btn sm" data-report="${esc(c.id)}">${icon('file')} Phiếu</button>
            </div>
          </div>`,
              )
              .join('')}</div>`
          : `<div class="empty"><p>Chưa có hồ sơ nào.</p><button class="btn primary" data-act="new">Tạo hồ sơ đầu tiên</button></div>`
      }
    </section>
  </div>`;

  root.onclick = (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.act === 'new') ctx.newCase();
    if (t.dataset.edit) ctx.editCase(t.dataset.edit);
    if (t.dataset.report) ctx.openReport(t.dataset.report);
  };
}
