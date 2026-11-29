// Màn hình Thẩm tra: nhập hồ sơ, xem kết quả trực tiếp.
import { ROAD_TYPES, ROAD_SHORT, SHAPES, SERVICES, SOURCES, WARDS, BUILDING_TYPES, CASE_STATUS, PRICE_TYPES, PLANS } from '../config.js';
import { RISK_ITEMS, RISK_GROUPS } from '../core/risk.js';
import { parseLatLng } from '../core/geo.js';
import { money, unit, pct, meters, monthYear, num } from '../core/format.js';
import { emptyCase, computeCase } from '../case-logic.js';
import { createMap, mapAvailable, VINH_CENTER } from '../map.js';
import { esc, icon, toast, pill, options, uid } from '../ui.js';
import { sameMonth } from '../core/analytics.js';

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
function set(obj, path, val) {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k) => {
    if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
    o = o[k];
  });
  o[keys[keys.length - 1]] = val;
}

export function renderWorkbench(root, ctx) {
  const state = ctx.state;
  const existing = ctx.session.editingCaseId && state.cases.find((c) => c.id === ctx.session.editingCaseId);
  const draft = existing ? structuredClone(existing) : emptyCase();
  let dirty = false;

  const P = draft.property;
  const field = (path, label, { type = 'text', suffix = '', placeholder = '', hint = '', step = 'any', scale = 1, inputmode = '' } = {}) => {
    let v = get(draft, path);
    if (v != null && v !== '' && scale !== 1) v = +(v / scale).toFixed(4);
    return `<label class="field"><span>${label}</span>
      <div class="${suffix ? 'input-suffix' : ''}">
        <input class="input" id="f-${path.replace(/\./g, '-')}" data-path="${path}" data-scale="${scale}" type="${type}" ${type === 'number' ? `step="${step}" inputmode="${inputmode || 'decimal'}"` : ''}
          value="${esc(v ?? '')}" placeholder="${esc(placeholder)}">
        ${suffix ? `<b>${suffix}</b>` : ''}
      </div>${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
  };
  const seg = (path, map, { cls = '' } = {}) =>
    `<div class="seg full ${cls}" role="group" data-seg="${path}">${Object.entries(map)
      .map(([k, v]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${String(get(draft, path)) === String(k)}">${esc(typeof v === 'string' ? v : v.label)}</button>`)
      .join('')}</div>`;

  root.innerHTML = `
  <div class="page">
    <div class="page-head">
      <div>
        <h1>${existing ? `Hồ sơ <span class="mono">${esc(draft.code)}</span>` : 'Hồ sơ thẩm tra mới'}</h1>
        <p>Nhập thông tin bên trái, kết quả cập nhật ngay${mapAvailable() ? '' : ' (bản đồ không tải được, nhập tọa độ thủ công)'}.</p>
      </div>
      <div class="btn-row">
        ${existing ? `<button class="btn" data-act="new">${icon('plus')} Hồ sơ mới</button>` : ''}
      </div>
    </div>

    <div class="workbench">
      <div class="form-col">
        <section class="card">
          <div class="card-head"><h2>Khách hàng và dịch vụ</h2><span class="step">BƯỚC 1/4</span></div>
          <div class="service-grid" data-group="service">
            ${Object.entries(SERVICES)
              .map(
                ([k, s]) => `<button type="button" class="service" data-service="${k}" aria-pressed="${draft.service === k}">
                ${s.popular ? `<span class="tag">${pill('Phổ biến', 'gold')}</span>` : ''}
                <b>${esc(s.label)}</b><span class="price">${money(s.price)}</span><small>${esc(s.desc)}</small></button>`,
              )
              .join('')}
          </div>
          <div class="grid-2">
            ${field('customer.name', 'Tên khách', { placeholder: 'Anh/chị…' })}
            ${field('customer.phone', 'Số điện thoại / Zalo', { type: 'tel', placeholder: '09xxxxxxxx' })}
            <label class="field"><span>Khách đến từ</span><select class="input" id="f-customer-source" data-path="customer.source">${options(SOURCES, draft.customer.source)}</select></label>
            ${field('customer.referrer', 'Người giới thiệu <em>(nếu có)</em>', { placeholder: 'Tên môi giới' })}
            ${field('fee', 'Phí thu của ca này', { type: 'number', suffix: 'đ', scale: 0.000001, step: '1000', inputmode: 'numeric' })}
            <label class="field"><span>Trạng thái</span><select class="input" id="f-status" data-path="status">${options(CASE_STATUS, draft.status)}</select></label>
          </div>
          <label class="field" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="f-paid" data-path="paid" ${draft.paid ? 'checked' : ''} style="width:20px;height:20px"> <span style="font-size:.9rem;color:var(--ink)">Đã nhận tiền</span></label>
        </section>

        <section class="card">
          <div class="card-head"><h2>Vị trí thửa đất</h2><span class="step">BƯỚC 2/4</span></div>
          <div class="map" id="wb-map">${mapAvailable() ? '' : '<div class="empty" style="height:100%;border:0">Bản đồ chưa tải được. Dán link Google Maps hoặc nhập tọa độ bên dưới.</div>'}</div>
          <p class="map-note">Chạm vào bản đồ để đặt ghim cam, kéo ghim để chỉnh. Ghim số 1-2-3 là điểm so sánh đưa vào công thức.</p>
          <label class="field"><span>Dán link Google Maps hoặc tọa độ</span>
            <input class="input" id="f-paste" placeholder="https://maps.google.com/… hoặc 18.6796, 105.6813"><span class="hint" id="paste-hint">Hệ thống tự đọc tọa độ từ link.</span></label>
          <div class="grid-2">
            ${field('property.lat', 'Vĩ độ (Lat)', { type: 'number', step: '0.000001' })}
            ${field('property.lng', 'Kinh độ (Lng)', { type: 'number', step: '0.000001' })}
          </div>
          <div class="grid-2">
            ${field('property.address', 'Địa chỉ / mô tả', { placeholder: 'Số nhà, ngõ, đường, khối…' })}
            <label class="field"><span>Phường/xã</span><select class="input" id="f-property-ward" data-path="property.ward">${WARDS.map((w) => `<option${w === P.ward ? ' selected' : ''}>${w}</option>`).join('')}</select></label>
          </div>
          <div class="field"><span>Khu vực</span>${seg('property.isUrban', { true: 'Đô thị (bán kính 2 km)', false: 'Nông thôn (5 km)' })}</div>
        </section>

        <section class="card">
          <div class="card-head"><h2>Thông số</h2><span class="step">BƯỚC 3/4</span></div>
          <div class="grid-3">
            ${field('property.area', 'Diện tích', { type: 'number', suffix: 'm²' })}
            ${field('property.residentialRatio', 'Tỷ lệ đất ở', { type: 'number', suffix: '%', scale: 0.01, step: '1', hint: 'Phần còn lại tính là đất vườn (35%).' })}
            ${field('property.frontage', 'Mặt tiền <em>(tùy chọn)</em>', { type: 'number', suffix: 'm', hint: 'Có mặt tiền thì tự điều chỉnh chiều sâu.' })}
          </div>
          <div class="field"><span>Loại đường</span>${seg('property.roadType', ROAD_TYPES)}</div>
          <div class="field"><span>Hình dáng</span>${seg('property.shape', SHAPES)}</div>
          <div class="grid-3">
            <label class="field"><span>Công trình trên đất</span><select class="input" id="f-property-building-type" data-path="property.building.type">${options(BUILDING_TYPES, P.building?.type || 'none')}</select></label>
            ${field('property.building.floorArea', 'Tổng diện tích sàn', { type: 'number', suffix: 'm²' })}
            ${field('property.building.yearBuilt', 'Năm xây', { type: 'number', step: '1', inputmode: 'numeric', placeholder: '2015' })}
          </div>
          <div class="grid-2">
            ${field('property.askingPrice', 'Giá chủ nhà đang chào', { type: 'number', suffix: 'tr', hint: 'Đơn vị triệu đồng. Ví dụ 3,2 tỷ nhập 3200.' })}
            ${field('property.monthlyRent', 'Tiền thuê dự kiến/tháng <em>(nếu cho thuê)</em>', { type: 'number', suffix: 'tr' })}
          </div>
        </section>

        <section class="card">
          <div class="card-head"><h2>Kiểm tra rủi ro</h2><span class="step">BƯỚC 4/4</span></div>
          <p class="hint">Trả lời theo những gì đã kiểm tra được. "Chưa rõ" vẫn được tính một phần rủi ro.</p>
          ${RISK_GROUPS.map(
            (g) => `<div class="risk-group"><h3>${g}</h3>${RISK_ITEMS.filter((i) => i.group === g)
              .map(
                (i) => `<div class="risk-row"><span class="lbl">${esc(i.label)}${i.blocker ? '<span class="blk">CHẶN</span>' : ''}</span>
                <div class="seg risk" role="group" aria-label="${esc(i.label)}" data-risk="${i.id}">
                  ${[['co', 'Có'], ['khong', 'Không'], ['chua-ro', 'Chưa rõ']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${draft.risk[i.id] === v}">${l}</button>`).join('')}
                </div></div>`,
              )
              .join('')}</div>`,
          ).join('')}
          <label class="field"><span>Ghi chú của chuyên viên <em>(in trên phiếu)</em></span><textarea class="input" id="f-notes" data-path="notes" placeholder="Nhận xét hiện trạng, lưu ý khi đàm phán…">${esc(draft.notes || '')}</textarea></label>
        </section>

        <div class="savebar">
          <span class="muted small" id="save-state" style="margin-right:auto;align-self:center"></span>
          <button class="btn mini-result" type="button" data-act="jump" id="mini-result" hidden></button>
          <button class="btn" data-act="save">${icon('check')} Lưu hồ sơ</button>
          <button class="btn primary" data-act="save-report">${icon('file')} Lưu và xem phiếu</button>
        </div>
      </div>

      <aside class="result-col" id="result" aria-live="polite"></aside>
    </div>
  </div>`;

  // ---------- bản đồ ----------
  const mapEl = root.querySelector('#wb-map');
  const startPt = Number.isFinite(+P.lat) && P.lat !== null && P.lat !== '' ? { lat: +P.lat, lng: +P.lng } : null;
  const m = mapAvailable()
    ? createMap(mapEl, {
        center: startPt || VINH_CENTER,
        zoom: startPt ? 15 : 13,
        onPick: (pt) => setLocation(pt, false),
      })
    : null;
  if (m && startPt) m.setSubject(startPt);

  function setLocation(pt, pan = true) {
    draft.property.lat = pt.lat;
    draft.property.lng = pt.lng;
    root.querySelector('#f-property-lat').value = pt.lat;
    root.querySelector('#f-property-lng').value = pt.lng;
    if (m) m.setSubject(pt, { pan });
    changed();
  }

  // ---------- sự kiện ----------
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'f-paste') {
      const pt = parseLatLng(el.value);
      const hint = root.querySelector('#paste-hint');
      if (pt) {
        hint.textContent = `Đã đọc tọa độ ${pt.lat}, ${pt.lng}.`;
        setLocation(pt, true);
      } else if (el.value.trim()) {
        hint.textContent = 'Chưa đọc được tọa độ. Link rút gọn (goo.gl) cần mở ra trước rồi sao chép link đầy đủ.';
      }
      return;
    }
    const path = el.dataset.path;
    if (!path) return;
    let v;
    if (el.type === 'checkbox') v = el.checked;
    else if (el.type === 'number') {
      v = el.value === '' ? null : parseFloat(el.value);
      const scale = parseFloat(el.dataset.scale || '1');
      if (v !== null && scale !== 1) v = +(v * scale).toFixed(6);
    } else v = el.value;
    set(draft, path, v);
    if ((path === 'property.lat' || path === 'property.lng') && m && Number.isFinite(draft.property.lat) && Number.isFinite(draft.property.lng)) {
      m.setSubject({ lat: draft.property.lat, lng: draft.property.lng });
    }
    changed();
  });
  root.addEventListener('change', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox') e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.service) {
      draft.service = b.dataset.service;
      draft.fee = SERVICES[b.dataset.service].price;
      root.querySelectorAll('[data-service]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      root.querySelector('#f-fee').value = Math.round(draft.fee * 1e6);
      changed();
      return;
    }
    const segEl = b.closest('[data-seg]');
    if (segEl) {
      const path = segEl.dataset.seg;
      let v = b.dataset.v;
      if (path === 'property.isUrban') v = v === 'true';
      if (path === 'property.roadType') v = parseInt(v, 10);
      set(draft, path, v);
      segEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      changed();
      return;
    }
    const riskEl = b.closest('[data-risk]');
    if (riskEl) {
      const id = riskEl.dataset.risk;
      const v = b.dataset.v;
      if (draft.risk[id] === v) delete draft.risk[id];
      else draft.risk[id] = v;
      riskEl.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(draft.risk[id] === x.dataset.v)));
      changed();
      return;
    }
    if (b.dataset.act === 'save') save(false);
    if (b.dataset.act === 'save-report') save(true);
    if (b.dataset.act === 'new') ctx.newCase();
    if (b.dataset.act === 'jump') root.querySelector('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // ---------- tính & hiển thị ----------
  let timer;
  function changed() {
    dirty = true;
    root.querySelector('#save-state').textContent = 'Có thay đổi chưa lưu';
    clearTimeout(timer);
    timer = setTimeout(update, 120);
  }

  function update() {
    const r = computeCase(draft, ctx.state);
    renderResult(root.querySelector('#result'), r, draft, ctx.state);
    const mini = root.querySelector('#mini-result');
    mini.hidden = !r.valuation.ok;
    if (r.valuation.ok) mini.textContent = `Khung ${money(r.valuation.low)} – ${money(r.valuation.high)} ↓`;
    if (m) {
      const v = r.valuation;
      const subj = Number.isFinite(+draft.property.lat) && draft.property.lat !== null ? { lat: +draft.property.lat, lng: +draft.property.lng } : null;
      if (v.ok) {
        const usedIds = new Set(v.used.map((u) => u.id));
        m.setComps(
          v.used.map((u, i) => ({ ...u, label: `${i + 1}. ${ROAD_SHORT[u.roadType]} · ${meters(u.distance)} · ${PRICE_TYPES[u.priceType].short}` })),
          v.considered.filter((c) => !usedIds.has(c.id)).map((c) => ({ ...c, label: `Tham khảo · ${meters(c.distance)}` })),
          subj,
        );
      } else m.setComps([], [], subj);
    }
  }

  function validate() {
    const errs = [];
    const p = draft.property;
    if (!(Number.isFinite(+p.lat) && p.lat !== null && Number.isFinite(+p.lng) && p.lng !== null)) errs.push('Chưa có vị trí thửa đất.');
    if (!(p.area > 0)) errs.push('Chưa nhập diện tích.');
    if (draft.customer.phone && !/^0\d{9}$/.test(String(draft.customer.phone).replace(/\s|\./g, ''))) errs.push('Số điện thoại cần đủ 10 số, bắt đầu bằng 0.');
    if (p.residentialRatio != null && (p.residentialRatio < 0 || p.residentialRatio > 1)) errs.push('Tỷ lệ đất ở phải trong khoảng 0–100%.');
    return errs;
  }

  function save(openReport) {
    const errs = validate();
    if (errs.length) {
      toast(errs[0]);
      root.querySelector('#save-state').innerHTML = `<span class="err">${esc(errs.join(' '))}</span>`;
      return;
    }
    const plan = PLANS[ctx.state.settings.plan] || PLANS.free;
    if (!draft.id) {
      const used = ctx.state.cases.filter((c) => !c.demo && sameMonth(c.createdAt, new Date().toISOString())).length;
      if (used >= plan.reportsPerMonth) {
        root.querySelector('#save-state').innerHTML = `<span class="err">Gói ${plan.label} cho phép ${plan.reportsPerMonth} hồ sơ/tháng. Nâng lên Pro trong Cài đặt để lưu thêm.</span>`;
        toast('Đã đạt giới hạn gói Miễn phí');
        return;
      }
      draft.id = uid('case');
      draft.code = ctx.store.nextCaseCode();
      draft.createdAt = new Date().toISOString();
    }
    const r = computeCase(draft, ctx.state);
    draft.snapshot = r.valuation.ok
      ? { total: r.valuation.total, low: r.valuation.low, high: r.valuation.high, unitPrice: r.valuation.unitPrice, risk: r.risk.level, at: new Date().toISOString() }
      : null;
    ctx.store.upsertCase(structuredClone(draft));
    ctx.session.editingCaseId = draft.id;
    dirty = false;
    toast(`Đã lưu ${draft.code}`);
    if (openReport) ctx.openReport(draft.id);
    else ctx.editCase(draft.id);
  }

  update();
  root.querySelector('#save-state').textContent = existing ? 'Đã lưu' : 'Hồ sơ chưa lưu';

  const beforeUnload = (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', beforeUnload);
  return () => {
    window.removeEventListener('beforeunload', beforeUnload);
    if (m) m.destroy();
  };
}

const CONTROL = { dat: ['Đạt', 'good'], tran: ['Sát trần', 'warn'], vuot: ['Vượt 15%', 'bad'] };

export function renderResult(el, r, draft) {
  const v = r.valuation;
  if (!v.ok) {
    el.innerHTML = `<section class="card"><h2>Kết quả</h2><div class="notice info">${esc(v.reason)}</div>
      <p class="hint">Cần tối thiểu: vị trí, diện tích, loại đường. Kết quả hiện ngay khi đủ.</p></section>
      ${riskCard(r.risk)}`;
    return;
  }
  const d = r.deal;
  const conf = v.confidence;
  let scale = '';
  if (d && d.asking) {
    const lo = Math.min(d.opening, d.asking) * 0.95;
    const hi = Math.max(d.ceiling * 1.1, d.asking) * 1.03;
    const pos = (x) => `${(((x - lo) / (hi - lo)) * 100).toFixed(1)}%`;
    scale = `<div class="deal-scale" aria-hidden="true"><div class="track"></div>
      <div class="pin" style="left:${pos(d.target)}"><span>Hợp lý</span></div>
      <div class="pin" style="left:${pos(d.asking)};background:var(--bad)"><span style="color:var(--bad)">Giá chào</span></div></div>
      <div class="deal-legend"><span>${money(lo)}</span><span>${money(hi)}</span></div>`;
  }
  el.innerHTML = `
    <section class="verdict">
      <span class="eyebrow">Khung giá tham chiếu</span>
      <div class="range">${money(v.low)} – ${money(v.high)}</div>
      <div class="mid">Mức giữa ${money(v.total)} · đơn giá đất ở ${unit(v.unitPrice)}</div>
      <div class="facts">
        <div>Giá mở đàm phán<b>${money(d.opening)}</b></div>
        <div>Giá mua hợp lý<b>${money(d.target)}</b></div>
        <div>Không nên vượt<b>${money(d.ceiling)}</b></div>
        <div>Độ tin cậy<b>${conf.level} (${conf.score}/100)</b></div>
      </div>
    </section>

    ${
      d.asking
        ? `<section class="card">
      <div class="card-head"><h2>So với giá chào</h2>${pill(d.verdict.label, d.verdict.tone)}</div>
      ${scale}
      <dl class="kv">
        <dt>Giá chủ nhà chào</dt><dd>${money(d.asking)}</dd>
        <dt>Chênh so với mức hợp lý</dt><dd>${d.gap > 0 ? '+' : ''}${money(d.gap)} (${pct(d.gapPct, 1)})</dd>
        ${d.riskDiscount ? `<dt>Đã trừ rủi ro</dt><dd>−${pct(d.riskDiscount)}</dd>` : ''}
      </dl>
      ${d.gap > 0 ? `<p class="small">Có cơ sở đề nghị giảm khoảng <b>${money(d.gap)}</b>. Mở đàm phán từ ${money(d.opening)}.</p>` : `<p class="small">Giá chào đang thấp hơn mức hợp lý. Kiểm tra kỹ pháp lý vì giá rẻ bất thường thường có lý do.</p>`}
    </section>`
        : ''
    }

    <section class="card">
      <div class="card-head"><h2>Điểm so sánh</h2><span class="muted small">${v.used.length} điểm trong ${v.radius / 1000} km${v.borrowed ? ' · có mượn đường' : ''}</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th>#</th><th>Cách</th><th>Loại</th><th class="r">Đã chuẩn hóa</th><th class="r">Trọng số</th><th>Kiểm soát</th></tr></thead>
        <tbody>${v.used
          .map((u, i) => {
            const c = v.control.find((x) => x.id === u.id);
            const [lbl, tone] = CONTROL[c.status];
            return `<tr><td><span class="comp-tag">${i + 1}</span></td><td class="num">${meters(u.distance)}</td>
              <td>${esc(PRICE_TYPES[u.priceType].short)}<div class="hint">${esc(ROAD_SHORT[u.roadType])} · ${monthYear(u.date)}</div></td>
              <td class="r num">${num(u.price, 1)}<div class="hint">gốc ${num(u.rawPrice, 1)}</div></td>
              <td class="r num">${pct(u.share)}</td><td>${pill(`${lbl} ${c.dev > 0 ? '+' : ''}${pct(c.dev)}`, tone)}</td></tr>`;
          })
          .join('')}</tbody></table></div>
      ${conf.notes.length ? `<div class="notice warn small"><span>${conf.notes.map(esc).join(' ')}</span></div>` : ''}
      <details class="more"><summary>Cách hệ thống tính</summary>
        <ol class="steps">${v.steps.map((s) => `<li>${esc(s)}</li>`).join('')}
          <li>Giá trị đất ${money(v.landValue)}${v.building.value ? ` + công trình ${money(v.building.value)} (hao mòn ${pct(v.building.wear)})` : ''} = ${money(v.total)}.</li>
          <li>Biên độ ±${pct(v.spread)} theo độ phân tán của các điểm và chất lượng nguồn.</li>
          ${v.excluded.length ? `<li>Đã loại ${v.excluded.length} điểm (quá cũ, lệch giá hoặc thiếu dữ liệu).</li>` : ''}
        </ol></details>
    </section>

    ${riskCard(r.risk)}

    ${
      r.yield
        ? `<section class="card"><h2>Hiệu quả cho thuê</h2>
      <dl class="kv"><dt>Lợi suất gộp</dt><dd>${pct(r.yield.grossYield, 1)}/năm</dd>
      <dt>Lợi suất ròng (trừ 1 tháng trống, 10% chi phí)</dt><dd>${pct(r.yield.netYield, 1)}/năm</dd>
      <dt>Thời gian hoàn vốn</dt><dd>${num(r.yield.paybackYears, 1)} năm</dd></dl>
      <p class="hint">Tính trên ${draft.property.askingPrice ? 'giá chào' : 'mức giữa khung giá'}.</p></section>`
        : ''
    }`;
}

function riskCard(risk) {
  return `<section class="card">
    <div class="card-head"><h2>Rủi ro</h2>${pill(`${risk.level} · ${risk.score}/100`, risk.tone)}</div>
    <div class="meter"><div class="bar"><i style="width:${risk.score}%;background:var(--${risk.tone === 'good' ? 'good' : risk.tone === 'info' ? 'info' : risk.tone === 'warn' ? 'warn' : 'bad'})"></i></div><span class="small muted">${risk.answered}/${risk.total} mục đã kiểm</span></div>
    ${
      risk.recommendations.length
        ? `<ul class="steps" style="color:var(--ink)">${risk.recommendations
            .slice(0, 5)
            .map((x) => `<li><b>${x.kind === 'co' ? '' : 'Chưa rõ: '}${esc(x.label)}.</b> ${esc(x.advice)}</li>`)
            .join('')}</ul>`
        : `<p class="small muted">${risk.answered ? 'Chưa ghi nhận rủi ro nào.' : 'Chưa kiểm mục nào. Trả lời ở Bước 4.'}</p>`
    }
    ${risk.blocker ? '<div class="notice bad small"><span><b>Có mục chặn.</b> Không nên đặt cọc trước khi xử lý xong.</span></div>' : ''}
  </section>`;
}
