import { PLANS, DEFAULT_PARAMS, ROAD_TYPES } from '../config.js';
import { money } from '../core/format.js';
import { esc, icon, toast, download, readFile } from '../ui.js';

export function renderSettings(root, ctx) {
  const ui = { confirm: null };

  function draw() {
    const s = ctx.state.settings;
    const p = s.params;
    const numField = (id, label, value, { suffix = '', step = 'any', hint = '' } = {}) =>
      `<label class="field"><span>${label}</span><div class="${suffix ? 'input-suffix' : ''}"><input class="input" type="number" step="${step}" id="${id}" value="${esc(value)}">${suffix ? `<b>${suffix}</b>` : ''}</div>${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    const confirmRow = (key, label, btnLabel) =>
      ui.confirm === key
        ? `<div class="notice bad small"><span>${label}</span></div><div class="btn-row"><button class="btn danger solid" data-yes="${key}">${btnLabel}</button><button class="btn" data-no>Hủy</button></div>`
        : '';
    root.innerHTML = `
    <div class="page">
      <div class="page-head"><div><h1>Cài đặt</h1><p>Thông tin in trên phiếu, gói tài khoản, tham số tính và sao lưu.</p></div></div>

      <section class="card">
        <h2>Thông tin đơn vị</h2>
        <div class="grid-3">
          <label class="field"><span>Tên hiển thị trên phiếu</span><input class="input" id="s-businessName" value="${esc(s.businessName)}"></label>
          <label class="field"><span>Người phụ trách</span><input class="input" id="s-expertName" value="${esc(s.expertName)}"></label>
          <label class="field"><span>Liên hệ (Zalo / điện thoại)</span><input class="input" id="s-contact" value="${esc(s.contact)}"></label>
        </div>
        ${numField('s-targetRevenue', 'Mục tiêu doanh thu/tháng', s.targetRevenue, { suffix: 'tr', step: '1' })}
        <div class="btn-row"><button class="btn primary" data-save-info>${icon('check')} Lưu thông tin</button></div>
      </section>

      <section class="card">
        <div class="card-head"><h2>Gói tài khoản</h2><span class="muted small">Bản này chưa nối cổng thanh toán; chọn gói chỉ để dùng thử tính năng.</span></div>
        <div class="service-grid">
          ${Object.entries(PLANS)
            .map(
              ([k, pl]) => `<button type="button" class="service" data-plan="${k}" aria-pressed="${s.plan === k}">
              <b>${pl.label}</b><span class="price">${pl.price ? `${money(pl.price)}/tháng` : '0 đ'}</span>
              <small>${pl.reportsPerMonth === Infinity ? 'Không giới hạn hồ sơ' : `${pl.reportsPerMonth} hồ sơ/tháng`} · ${pl.maxComps === Infinity ? 'kho dữ liệu không giới hạn' : `${pl.maxComps} điểm dữ liệu`} · ${pl.watermark ? 'phiếu có dấu "Bản miễn phí"' : 'phiếu mang thương hiệu riêng'}${k === 'team' ? ' · nhiều người dùng (cần máy chủ, xem Hướng dẫn triển khai)' : ''}</small></button>`,
            )
            .join('')}
        </div>
      </section>

      <section class="card">
        <h2>Tham số tính giá</h2>
        <p class="hint">Giá trị mặc định là điểm khởi đầu. Chỉ sửa khi đã có backtest trên giao dịch thật.</p>
        <div class="grid-3">
          ${numField('p-radiusUrban', 'Bán kính đô thị', p.radiusUrban, { suffix: 'm', step: '100' })}
          ${numField('p-radiusRural', 'Bán kính nông thôn', p.radiusRural, { suffix: 'm', step: '100' })}
          ${numField('p-outlierPct', 'Ngưỡng lọc nhiễu', Math.round(p.outlierPct * 100), { suffix: '%', step: '1' })}
          ${numField('p-offerDiscountUrban', 'Trừ giá chào (đô thị)', +(p.offerDiscountUrban * 100).toFixed(1), { suffix: '%', step: '0.5' })}
          ${numField('p-offerDiscountRural', 'Trừ giá chào (vùng ven)', +(p.offerDiscountRural * 100).toFixed(1), { suffix: '%', step: '0.5' })}
          ${numField('p-gardenRate', 'Đất vườn so với đất ở', Math.round(p.gardenRate * 100), { suffix: '%', step: '1' })}
          ${numField('p-depthBase', 'Chiều sâu tính đủ', p.depthBase, { suffix: 'm', step: '1' })}
          ${numField('p-depthExcessRate', 'Phần sâu vượt tính', +(p.depthExcessRate * 100).toFixed(1), { suffix: '%', step: '0.5' })}
          ${numField('p-ageMaxMonths', 'Bỏ điểm cũ hơn', p.ageMaxMonths, { suffix: 'tháng', step: '1' })}
        </div>
        <h3>Hệ số quy đổi loại đường (chỉ dùng khi phải mượn đường liền kề)</h3>
        <div class="grid-4">${[1, 2, 3, 4].map((k) => numField(`p-road-${k}`, ROAD_TYPES[k], p.roadFactor[k], { step: '0.05' })).join('')}</div>
        <div class="btn-row"><button class="btn primary" data-save-params>${icon('check')} Lưu tham số</button><button class="btn" data-reset-params>Khôi phục mặc định</button></div>
      </section>

      <section class="card">
        <h2>Sao lưu và dữ liệu</h2>
        <p class="small muted">Dữ liệu chỉ nằm trên trình duyệt này. Xóa lịch sử trình duyệt là mất dữ liệu, hãy tải bản sao lưu mỗi tuần.</p>
        <div class="btn-row">
          <button class="btn" data-backup>${icon('download')} Tải bản sao lưu (.json)</button>
          <label class="btn" for="s-restore">${icon('upload')} Khôi phục từ file</label>
          <input type="file" id="s-restore" accept=".json,application/json" hidden>
        </div>
        <div class="btn-row">
          <button class="btn" data-ask="demo-off">Xóa dữ liệu mẫu</button>
          <button class="btn" data-ask="demo-reset">Nạp lại dữ liệu mẫu</button>
          <button class="btn danger" data-ask="wipe">${icon('trash')} Xóa toàn bộ</button>
        </div>
        ${confirmRow('demo-off', 'Xóa toàn bộ điểm giá và hồ sơ mẫu? Dữ liệu bạn tự nhập được giữ nguyên.', 'Xóa dữ liệu mẫu')}
        ${confirmRow('demo-reset', 'Nạp lại dữ liệu mẫu sẽ THAY THẾ toàn bộ dữ liệu hiện có. Hãy tải sao lưu trước.', 'Thay bằng dữ liệu mẫu')}
        ${confirmRow('wipe', 'Xóa toàn bộ hồ sơ và kho giá trên trình duyệt này? Không hoàn tác được.', 'Xóa toàn bộ')}
      </section>
    </div>`;
  }

  const val = (id) => root.querySelector(`#${id}`)?.value;
  const numVal = (id, scale = 1) => {
    const v = parseFloat(val(id));
    return Number.isFinite(v) ? v * scale : NaN;
  };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    const s = ctx.state.settings;
    if ('saveInfo' in d) {
      ctx.store.updateSettings({ businessName: val('s-businessName').trim() || s.businessName, expertName: val('s-expertName').trim(), contact: val('s-contact').trim(), targetRevenue: numVal('s-targetRevenue') || s.targetRevenue });
      toast('Đã lưu thông tin');
    } else if (d.plan) {
      ctx.store.updateSettings({ plan: d.plan });
      ctx.refreshChrome();
      toast(`Đã chuyển sang gói ${PLANS[d.plan].label}`);
      draw();
    } else if ('saveParams' in d) {
      const np = {
        ...s.params,
        radiusUrban: numVal('p-radiusUrban'),
        radiusRural: numVal('p-radiusRural'),
        outlierPct: numVal('p-outlierPct', 0.01),
        offerDiscountUrban: numVal('p-offerDiscountUrban', 0.01),
        offerDiscountRural: numVal('p-offerDiscountRural', 0.01),
        gardenRate: numVal('p-gardenRate', 0.01),
        depthBase: numVal('p-depthBase'),
        depthExcessRate: numVal('p-depthExcessRate', 0.01),
        ageMaxMonths: numVal('p-ageMaxMonths'),
        roadFactor: { 1: numVal('p-road-1'), 2: numVal('p-road-2'), 3: numVal('p-road-3'), 4: numVal('p-road-4') },
      };
      const bad = Object.entries(np).filter(([k, v]) => k !== 'roadFactor' && typeof v === 'number' && !(v > 0 || (k.includes('Discount') && v === 0)));
      if (bad.length || Object.values(np.roadFactor).some((v) => !(v > 0))) {
        toast('Có ô trống hoặc giá trị không hợp lệ');
        return;
      }
      if (np.ageMaxMonths <= np.ageFullMonths) np.ageFullMonths = Math.max(1, np.ageMaxMonths / 2);
      ctx.store.updateSettings({ params: np });
      toast('Đã lưu tham số');
    } else if ('resetParams' in d) {
      ctx.store.updateSettings({ params: structuredClone(DEFAULT_PARAMS) });
      draw();
      toast('Đã khôi phục mặc định');
    } else if ('backup' in d) {
      download(`dat-tot-sao-luu-${new Date().toISOString().slice(0, 10)}.json`, ctx.store.exportJSON(), 'application/json');
    } else if (d.ask) {
      ui.confirm = d.ask;
      draw();
    } else if ('no' in d) {
      ui.confirm = null;
      draw();
    } else if (d.yes) {
      if (d.yes === 'demo-off') ctx.store.removeDemo();
      if (d.yes === 'demo-reset') ctx.store.resetDemo();
      if (d.yes === 'wipe') ctx.store.clearAll();
      ui.confirm = null;
      ctx.refreshChrome();
      toast('Đã cập nhật dữ liệu');
      draw();
    }
  });

  root.addEventListener('change', async (e) => {
    if (e.target.id !== 's-restore' || !e.target.files[0]) return;
    try {
      ctx.store.importJSON(await readFile(e.target.files[0]));
      ctx.refreshChrome();
      toast('Đã khôi phục dữ liệu');
      draw();
    } catch (err) {
      toast(err.message || 'File không đọc được');
    }
  });

  draw();
}
