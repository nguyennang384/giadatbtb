// Kho dữ liệu giá: thêm/sửa/xóa, nhập/xuất CSV, cảnh báo trùng và giá ảo.
import { ROAD_TYPES, ROAD_SHORT, SHAPES, PRICE_TYPES, WARDS, PLANS } from '../config.js';
import { compsToCSV, compsFromCSV, findDuplicates, flagOutliers, validateComp, COMP_COLUMNS } from '../core/quality.js';
import { parseLatLng } from '../core/geo.js';
import { num, dateVN, pct } from '../core/format.js';
import { createMap, mapAvailable, VINH_CENTER } from '../map.js';
import { esc, icon, pill, options, toast, download, copyText, readFile, uid } from '../ui.js';

const PAGE = 30;

export function renderData(root, ctx) {
  const ui = { ward: '', road: '', type: '', flag: '', q: '', limit: PAGE, editing: null, confirmId: null, showImport: false, showMap: false };
  let m = null;

  function flags() {
    const comps = ctx.state.comps;
    const dupIds = new Set(findDuplicates(comps).flat());
    const out = flagOutliers(comps);
    return { dupIds, out };
  }

  function filtered(f) {
    const q = ui.q.trim().toLowerCase();
    return ctx.state.comps.filter(
      (c) =>
        (!ui.ward || c.ward === ui.ward) &&
        (!ui.road || String(c.roadType) === ui.road) &&
        (!ui.type || c.priceType === ui.type) &&
        (!ui.flag || (ui.flag === 'dup' ? f.dupIds.has(c.id) : f.out[c.id])) &&
        (!q || [c.address, c.source, c.note, c.id].join(' ').toLowerCase().includes(q)),
    );
  }

  function formHTML(c) {
    const v = (k) => esc(c?.[k] ?? '');
    return `<section class="card" id="comp-form">
      <div class="card-head"><h2>${c?.id && ctx.state.comps.some((x) => x.id === c.id) ? 'Sửa điểm dữ liệu' : 'Thêm điểm dữ liệu'}</h2><button class="btn ghost" data-cancel>Đóng</button></div>
      <label class="field"><span>Dán link Google Maps hoặc tọa độ</span><input class="input" id="cf-paste" placeholder="18.6796, 105.6813"></label>
      <div class="grid-3">
        <label class="field"><span>Vĩ độ</span><input class="input" id="cf-lat" type="number" step="0.000001" value="${v('lat')}"></label>
        <label class="field"><span>Kinh độ</span><input class="input" id="cf-lng" type="number" step="0.000001" value="${v('lng')}"></label>
        <label class="field"><span>Phường/xã</span><select class="input" id="cf-ward">${WARDS.map((w) => `<option${w === c?.ward ? ' selected' : ''}>${w}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Địa chỉ / mô tả</span><input class="input" id="cf-address" value="${v('address')}"></label>
      <div class="grid-3">
        <label class="field"><span>Loại đường</span><select class="input" id="cf-roadType">${options(ROAD_TYPES, c?.roadType ?? 2)}</select></label>
        <label class="field"><span>Diện tích (m²)</span><input class="input" id="cf-area" type="number" step="any" value="${v('area')}"></label>
        <label class="field"><span>Mặt tiền (m, tùy chọn)</span><input class="input" id="cf-frontage" type="number" step="any" value="${v('frontage')}"></label>
        <label class="field"><span>Hình dáng</span><select class="input" id="cf-shape">${options(SHAPES, c?.shape ?? 'VU')}</select></label>
        <label class="field"><span>Đơn giá đất ở (tr/m²)</span><input class="input" id="cf-unitPrice" type="number" step="any" value="${v('unitPrice')}"><span class="hint">Đã tách giá trị nhà trên đất.</span></label>
        <label class="field"><span>Loại giá</span><select class="input" id="cf-priceType">${options(PRICE_TYPES, c?.priceType ?? 'giao-dich')}</select></label>
        <label class="field"><span>Ngày ghi nhận</span><input class="input" id="cf-date" type="date" value="${v('date') || new Date().toISOString().slice(0, 10)}"></label>
        <label class="field"><span>Nguồn</span><input class="input" id="cf-source" value="${v('source')}" placeholder="MG Tuấn, khảo sát…"></label>
        <label class="field"><span>Ghi chú</span><input class="input" id="cf-note" value="${v('note')}"></label>
      </div>
      <p class="hint">Không lưu tên, số điện thoại chủ nhà trong kho giá. Chỉ ghi nguồn ở mức "MG Tuấn", "khảo sát CTV".</p>
      <div class="err" id="cf-err"></div>
      <div class="btn-row"><button class="btn primary" data-save-comp="${esc(c?.id || '')}">${icon('check')} Lưu điểm</button><button class="btn" data-cancel>Hủy</button></div>
    </section>`;
  }

  function importHTML() {
    return `<section class="card" id="import-box">
      <div class="card-head"><h2>Nhập từ CSV</h2><button class="btn ghost" data-close-import>Đóng</button></div>
      <p class="small muted">Cột bắt buộc: <span class="mono">lat, lng, loai_duong, dien_tich, don_gia</span>. Cột khác: ${COMP_COLUMNS.map(([h]) => `<span class="mono">${h}</span>`).join(', ')}. Excel tiếng Việt (dấu chấm phẩy) cũng đọc được.</p>
      <label class="field"><span>Chọn file .csv</span><input class="input" type="file" id="imp-file" accept=".csv,text/csv,text/plain"></label>
      <label class="field"><span>Hoặc dán nội dung</span><textarea class="input mono" id="imp-text" placeholder="lat,lng,loai_duong,dien_tich,don_gia,loai_gia,ngay\n18.68,105.68,2,100,62,giao-dich,2026-10-01"></textarea></label>
      <div id="imp-result"></div>
      <div class="btn-row"><button class="btn primary" data-do-import>${icon('upload')} Kiểm tra và nhập</button></div>
    </section>`;
  }

  function draw() {
    const f = flags();
    const list = filtered(f);
    const shown = list.slice(0, ui.limit);
    const plan = PLANS[ctx.state.settings.plan] || PLANS.free;
    const userCount = ctx.state.comps.filter((c) => !c.demo).length;
    root.querySelector('#data-sum').textContent = `${ctx.state.comps.length} điểm · đang lọc ${list.length} · cần xem lại ${f.dupIds.size + Object.keys(f.out).length}`;
    root.querySelector('#data-extra').innerHTML = `${ui.editing ? formHTML(ui.editing) : ''}${ui.showImport ? importHTML() : ''}${
      plan.maxComps !== Infinity ? `<p class="hint">Gói ${plan.label}: ${userCount}/${plan.maxComps} điểm tự nhập.</p>` : ''
    }`;
    const rows = shown
      .map((c) => {
        const o = f.out[c.id];
        const dup = f.dupIds.has(c.id);
        return `<tr class="${o || dup ? 'flag' : ''}">
          <td>${esc(c.address || '—')}<div class="hint">${esc(c.ward || '')} · <span class="mono">${num(c.lat, 5)}, ${num(c.lng, 5)}</span></div></td>
          <td>${esc(ROAD_SHORT[c.roadType] || '')}</td>
          <td class="r num">${num(c.area, 0)}</td>
          <td class="r num"><b>${num(c.unitPrice, 1)}</b></td>
          <td>${pill(PRICE_TYPES[c.priceType]?.short || c.priceType, c.priceType === 'giao-dich' || c.priceType === 'dau-gia' ? 'good' : 'muted')}${c.demo ? ` ${pill('Mẫu', 'muted')}` : ''}</td>
          <td class="num">${dateVN(c.date)}</td>
          <td>${o ? pill(`Lệch ${o.dev > 0 ? '+' : ''}${pct(o.dev)}`, 'warn') : ''}${dup ? pill('Nghi trùng', 'bad') : ''}</td>
          <td style="white-space:nowrap">
            <button class="btn sm ghost" data-edit-comp="${esc(c.id)}" aria-label="Sửa">${icon('edit')}</button>
            ${ui.confirmId === c.id ? `<button class="btn sm danger solid" data-del-yes="${esc(c.id)}">Xóa</button><button class="btn sm" data-del-no>Giữ</button>` : `<button class="btn sm ghost danger" data-del-comp="${esc(c.id)}" aria-label="Xóa">${icon('trash')}</button>`}
          </td></tr>`;
      })
      .join('');
    root.querySelector('#data-table').innerHTML = list.length
      ? `<div class="table-wrap"><table><thead><tr><th>Vị trí</th><th>Đường</th><th class="r">m²</th><th class="r">tr/m²</th><th>Loại giá</th><th>Ngày</th><th>Cảnh báo</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        ${list.length > ui.limit ? `<button class="btn" data-more>Xem thêm ${Math.min(PAGE, list.length - ui.limit)} điểm</button>` : ''}`
      : '<div class="empty"><p>Không có điểm nào khớp bộ lọc.</p><button class="btn primary" data-add>Thêm điểm đầu tiên</button></div>';
    if (m) {
      m.setComps([], list.map((c) => ({ lat: c.lat, lng: c.lng, label: `${ROAD_SHORT[c.roadType]} · ${num(c.unitPrice, 1)} tr/m² · ${PRICE_TYPES[c.priceType]?.short}` })));
    }
  }

  root.innerHTML = `
  <div class="page">
    <div class="page-head">
      <div><h1>Kho dữ liệu giá</h1><p id="data-sum"></p></div>
      <div class="btn-row">
        <button class="btn" data-toggle-map>${icon('pin')} Bản đồ</button>
        <button class="btn" data-import>${icon('upload')} Nhập CSV</button>
        <button class="btn" data-export>${icon('download')} Xuất CSV</button>
        <button class="btn primary" data-add>${icon('plus')} Thêm điểm</button>
      </div>
    </div>
    <div class="notice info small"><span>Kho giá là tài sản riêng, không hiển thị cho khách. Ưu tiên <b>giao dịch thật</b> và <b>trúng đấu giá</b>; giá chào được tự trừ ${pct(ctx.state.settings.params.offerDiscountUrban)} (đô thị) khi tính.</span></div>
    <div id="data-map-wrap" hidden><div class="map" id="data-map" style="height:360px"></div></div>
    <div class="grid-4">
      <label class="field"><span>Tìm</span><input class="input" id="df-q" placeholder="Địa chỉ, nguồn…"></label>
      <label class="field"><span>Phường/xã</span><select class="input" id="df-ward"><option value="">Tất cả</option>${WARDS.map((w) => `<option>${w}</option>`).join('')}</select></label>
      <label class="field"><span>Loại đường</span><select class="input" id="df-road"><option value="">Tất cả</option>${options(ROAD_SHORT)}</select></label>
      <label class="field"><span>Loại giá / cảnh báo</span><select class="input" id="df-type"><option value="">Tất cả</option>${options(PRICE_TYPES)}<option value="flag:dup">Chỉ điểm nghi trùng</option><option value="flag:out">Chỉ điểm lệch giá</option></select></label>
    </div>
    <div id="data-extra"></div>
    <div id="data-table"></div>
  </div>`;

  const bindFilter = (id, key) =>
    root.querySelector(id).addEventListener('input', (e) => {
      const val = e.target.value;
      if (key === 'type') {
        ui.flag = val.startsWith('flag:') ? val.slice(5) : '';
        ui.type = val.startsWith('flag:') ? '' : val;
      } else ui[key] = val;
      ui.limit = PAGE;
      draw();
    });
  bindFilter('#df-q', 'q');
  bindFilter('#df-ward', 'ward');
  bindFilter('#df-road', 'road');
  bindFilter('#df-type', 'type');

  root.addEventListener('input', (e) => {
    if (e.target.id === 'cf-paste') {
      const pt = parseLatLng(e.target.value);
      if (pt) {
        root.querySelector('#cf-lat').value = pt.lat;
        root.querySelector('#cf-lng').value = pt.lng;
      }
    }
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('add' in d) {
      ui.editing = { id: '', priceType: 'giao-dich', roadType: 2, shape: 'VU', ward: 'Thành Vinh' };
      ui.showImport = false;
      draw();
      root.querySelector('#comp-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (d.editComp) {
      ui.editing = structuredClone(ctx.state.comps.find((c) => c.id === d.editComp));
      draw();
      root.querySelector('#comp-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if ('cancel' in d) {
      ui.editing = null;
      draw();
    } else if ('saveComp' in d) {
      const val = (k) => root.querySelector(`#cf-${k}`)?.value;
      const plan = PLANS[ctx.state.settings.plan] || PLANS.free;
      const isNew = !d.saveComp;
      if (isNew && ctx.state.comps.filter((c) => !c.demo).length >= plan.maxComps) {
        root.querySelector('#cf-err').textContent = `Gói ${plan.label} giới hạn ${plan.maxComps} điểm tự nhập. Nâng lên Pro trong Cài đặt.`;
        return;
      }
      const raw = { id: d.saveComp || uid('c'), lat: val('lat'), lng: val('lng'), ward: val('ward'), address: val('address'), roadType: val('roadType'), area: val('area'), frontage: val('frontage'), shape: val('shape'), unitPrice: val('unitPrice'), priceType: val('priceType'), date: val('date'), source: val('source'), note: val('note') };
      const { comp, errors } = validateComp(raw);
      if (errors.length) {
        root.querySelector('#cf-err').textContent = errors.join('. ');
        return;
      }
      const old = ctx.state.comps.find((c) => c.id === comp.id);
      if (old?.demo) comp.demo = true;
      ctx.store.upsertComp(comp);
      ui.editing = null;
      toast(isNew ? 'Đã thêm điểm dữ liệu' : 'Đã cập nhật điểm');
      draw();
    } else if (d.delComp) {
      ui.confirmId = d.delComp;
      draw();
    } else if ('delNo' in d) {
      ui.confirmId = null;
      draw();
    } else if (d.delYes) {
      ctx.store.deleteComp(d.delYes);
      ui.confirmId = null;
      toast('Đã xóa điểm');
      draw();
    } else if ('more' in d) {
      ui.limit += PAGE;
      draw();
    } else if ('import' in d) {
      ui.showImport = !ui.showImport;
      ui.editing = null;
      draw();
    } else if ('closeImport' in d) {
      ui.showImport = false;
      draw();
    } else if ('doImport' in d) {
      const fileEl = root.querySelector('#imp-file');
      let text = root.querySelector('#imp-text').value;
      if (fileEl.files[0]) text = await readFile(fileEl.files[0]);
      const res = compsFromCSV(text);
      const box = root.querySelector('#imp-result');
      if (!res.comps.length) {
        box.innerHTML = `<div class="notice bad small"><span>${res.errors.slice(0, 5).map((x) => `Dòng ${x.line}: ${esc(x.errors.join(', '))}`).join('<br>')}</span></div>`;
        return;
      }
      const n = ctx.store.addComps(res.comps);
      ui.showImport = false;
      draw();
      toast(`Đã nhập ${n} điểm${res.errors.length ? `, bỏ qua ${res.errors.length} dòng lỗi` : ''}`);
    } else if ('export' in d) {
      const csv = compsToCSV(ctx.state.comps.filter((c) => !c.demo).length ? ctx.state.comps.filter((c) => !c.demo) : ctx.state.comps);
      download(`kho-gia-dat-tot-${new Date().toISOString().slice(0, 10)}.csv`, `﻿${csv}`, 'text/csv');
      await copyText(csv);
    } else if ('toggleMap' in d) {
      ui.showMap = !ui.showMap;
      const wrap = root.querySelector('#data-map-wrap');
      wrap.hidden = !ui.showMap;
      if (ui.showMap && !m && mapAvailable()) {
        m = createMap(root.querySelector('#data-map'), { center: VINH_CENTER, zoom: 12 });
      }
      if (ui.showMap && !mapAvailable()) root.querySelector('#data-map').innerHTML = '<div class="empty" style="height:100%;border:0">Bản đồ chưa tải được.</div>';
      draw();
      if (m) setTimeout(() => m.map.invalidateSize(), 60);
    }
  });

  draw();
  return () => m && m.destroy();
}
