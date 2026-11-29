import { CASE_STATUS, SERVICES, SOURCES } from '../config.js';
import { money, dateVN } from '../core/format.js';
import { esc, icon, pill, options, toast, download } from '../ui.js';

export function renderCases(root, ctx) {
  const ui = { q: '', status: '', confirmId: null };

  function filtered() {
    const q = ui.q.trim().toLowerCase();
    return [...ctx.state.cases]
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
      .filter((c) => !ui.status || c.status === ui.status)
      .filter((c) => !q || [c.code, c.customer?.name, c.customer?.phone, c.property?.address, c.property?.ward].join(' ').toLowerCase().includes(q));
  }

  function draw() {
    const list = filtered();
    const total = list.filter((c) => c.paid).reduce((s, c) => s + (c.fee || 0), 0);
    root.querySelector('#case-list').innerHTML = list.length
      ? list
          .map(
            (c) => `
      <div class="row-card">
        <div>
          <div class="title">${esc(c.property?.address || 'Chưa có địa chỉ')}</div>
          <div class="meta">
            <span class="mono">${esc(c.code)}</span>
            <span>${esc(c.customer?.name || 'Khách lẻ')}${c.customer?.phone ? ` · ${esc(c.customer.phone)}` : ''}</span>
            <span>${esc(SOURCES[c.customer?.source] || '')}</span>
            <span>${dateVN(c.createdAt)}</span>
            ${c.snapshot ? `<span>Khung ${money(c.snapshot.low)} – ${money(c.snapshot.high)}</span>` : ''}
          </div>
        </div>
        <div class="side">
          <select class="input" style="min-height:34px;padding:4px 8px;width:auto;font-size:.82rem" data-status="${esc(c.id)}" aria-label="Trạng thái">${options(CASE_STATUS, c.status)}</select>
          <span class="small num">${money(c.fee)} ${c.paid ? pill('Đã thu', 'good') : pill('Chưa thu', 'warn')}</span>
        </div>
        <div class="actions">
          <button class="btn sm" data-edit="${esc(c.id)}">${icon('edit')} Mở</button>
          <button class="btn sm" data-report="${esc(c.id)}">${icon('file')} Phiếu</button>
          <button class="btn sm" data-paid="${esc(c.id)}">${c.paid ? 'Đánh dấu chưa thu' : 'Đánh dấu đã thu'}</button>
          ${
            ui.confirmId === c.id
              ? `<span class="small" style="align-self:center">Xóa hồ sơ này?</span><button class="btn sm danger solid" data-del-yes="${esc(c.id)}">Xóa</button><button class="btn sm" data-del-no>Giữ lại</button>`
              : `<button class="btn sm danger" data-del="${esc(c.id)}">${icon('trash')} Xóa</button>`
          }
          ${c.demo ? pill('Mẫu', 'muted') : ''}
        </div>
      </div>`,
          )
          .join('')
      : `<div class="empty"><p>Không có hồ sơ phù hợp.</p><button class="btn primary" data-new>Tạo hồ sơ</button></div>`;
    root.querySelector('#case-sum').textContent = `${list.length} hồ sơ · đã thu ${money(total)}`;
  }

  root.innerHTML = `
  <div class="page">
    <div class="page-head">
      <div><h1>Hồ sơ</h1><p id="case-sum"></p></div>
      <div class="btn-row">
        <button class="btn" data-export>${icon('download')} Xuất CSV</button>
        <button class="btn primary" data-new>${icon('plus')} Hồ sơ mới</button>
      </div>
    </div>
    <div class="grid-2">
      <label class="field"><span>Tìm</span><input class="input" id="case-q" placeholder="Mã, tên khách, số điện thoại, địa chỉ…"></label>
      <label class="field"><span>Trạng thái</span><select class="input" id="case-status"><option value="">Tất cả</option>${options(CASE_STATUS)}</select></label>
    </div>
    <div class="list" id="case-list"></div>
  </div>`;

  root.querySelector('#case-q').addEventListener('input', (e) => {
    ui.q = e.target.value;
    draw();
  });
  root.querySelector('#case-status').addEventListener('change', (e) => {
    ui.status = e.target.value;
    draw();
  });
  root.addEventListener('change', (e) => {
    const id = e.target.dataset.status;
    if (!id) return;
    const c = ctx.state.cases.find((x) => x.id === id);
    c.status = e.target.value;
    ctx.store.upsertCase(c);
    toast(`Đã chuyển ${c.code} sang "${CASE_STATUS[c.status].label}"`);
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('new' in d) ctx.newCase();
    else if (d.edit) ctx.editCase(d.edit);
    else if (d.report) ctx.openReport(d.report);
    else if (d.paid) {
      const c = ctx.state.cases.find((x) => x.id === d.paid);
      c.paid = !c.paid;
      ctx.store.upsertCase(c);
      draw();
    } else if (d.del) {
      ui.confirmId = d.del;
      draw();
    } else if ('delNo' in d) {
      ui.confirmId = null;
      draw();
    } else if (d.delYes) {
      ctx.store.deleteCase(d.delYes);
      ui.confirmId = null;
      toast('Đã xóa hồ sơ');
      draw();
    } else if ('export' in d) {
      const rows = [['ma', 'ngay', 'khach', 'sdt', 'nguon', 'dich_vu', 'phi_dong', 'da_thu', 'trang_thai', 'dia_chi', 'gia_giua_trieu']];
      for (const c of ctx.state.cases) {
        rows.push([c.code, c.createdAt.slice(0, 10), c.customer?.name, c.customer?.phone, SOURCES[c.customer?.source], SERVICES[c.service]?.label, Math.round((c.fee || 0) * 1e6), c.paid ? 'co' : 'khong', CASE_STATUS[c.status]?.label, c.property?.address, c.snapshot ? Math.round(c.snapshot.total) : '']);
      }
      const csv = rows.map((r) => r.map((x) => (/[",\n]/.test(String(x ?? '')) ? `"${String(x).replace(/"/g, '""')}"` : x ?? '')).join(',')).join('\n');
      download(`ho-so-dat-tot-${new Date().toISOString().slice(0, 10)}.csv`, `﻿${csv}`, 'text/csv');
    }
  });
  draw();
}
