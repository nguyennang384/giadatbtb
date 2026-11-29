// Phiếu thẩm tra sơ bộ gửi khách. Không lộ địa chỉ điểm so sánh (bảo vệ kho giá).
// Từ ngữ trên phiếu tránh danh sách từ cấm của dự án (xem tests/wording.test.mjs).
import { ROAD_TYPES, ROAD_SHORT, SHAPES, PRICE_TYPES, SERVICES, BUILDING_TYPES, PLANS } from '../config.js';
import { RISK_ITEMS } from '../core/risk.js';
import { money, unit, pct, meters, monthYear, dateVN, num } from '../core/format.js';
import { computeCase, summaryText } from '../case-logic.js';
import { esc, icon, pill, copyText, toast } from '../ui.js';

export function renderReport(root, ctx) {
  const s = ctx.state;
  const id = ctx.session.reportCaseId;
  const c = s.cases.find((x) => x.id === id) || [...s.cases].sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))[0];
  if (!c) {
    root.innerHTML = '<div class="page"><div class="empty"><p>Chưa có hồ sơ để in phiếu.</p><a class="btn primary" href="#tham-tra">Tạo hồ sơ</a></div></div>';
    return;
  }
  const r = computeCase(c, s);
  const plan = PLANS[s.settings.plan] || PLANS.free;
  root.innerHTML = `
  <div class="page">
    <div class="page-head">
      <div><h1>Phiếu <span class="mono">${esc(c.code)}</span></h1><p>Xem trước phiếu gửi khách. Nút In tạo được file PDF khi chạy trên trình duyệt thường.</p></div>
      <div class="report-tools">
        <button class="btn" data-back>${icon('edit')} Sửa hồ sơ</button>
        <button class="btn" data-copy>${icon('copy')} Sao chép tóm tắt gửi Zalo</button>
        <button class="btn primary" data-print>${icon('print')} In / Lưu PDF</button>
      </div>
    </div>
    ${sheetHTML(c, r, s.settings, plan)}
  </div>`;

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('back' in b.dataset) ctx.editCase(c.id);
    if ('copy' in b.dataset) copyText(summaryText(c, r, s.settings));
    if ('print' in b.dataset) {
      try {
        window.print();
      } catch {
        toast('Trình duyệt này không mở được hộp thoại in.');
      }
    }
  });
}

export function sheetHTML(c, r, settings, plan) {
  const v = r.valuation;
  const p = c.property;
  const d = r.deal;
  const risk = r.risk;
  const answered = RISK_ITEMS.filter((i) => c.risk?.[i.id]);
  return `
  <article class="sheet" id="sheet">
    ${plan.watermark ? '<div class="watermark">BẢN MIỄN PHÍ</div>' : ''}
    <header class="s-head">
      <div class="s-brand">
        <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0d4a3e"/><path d="M6 22 L13 12 L18 18 L21 14 L26 22 Z" fill="#dcae55"/><circle cx="22" cy="9" r="2.5" fill="#fff"/></svg>
        <div>${esc(settings.businessName)}<small>Thẩm tra trước khi xuống tiền · ${esc(settings.contact)}</small></div>
      </div>
      <div class="s-meta">Mã phiếu <b>${esc(c.code)}</b><br>Ngày lập ${dateVN(c.updatedAt || c.createdAt)}<br>Dịch vụ: ${esc(SERVICES[c.service]?.label || '')}</div>
    </header>

    <div><h1>PHIẾU THẨM TRA SƠ BỘ BẤT ĐỘNG SẢN</h1><p style="color:#5a6a64;font-size:.85rem;margin-top:4px">Khách hàng: ${esc(c.customer?.name || '—')} · Vị trí: ${esc(p.address || `${p.lat}, ${p.lng}`)}${p.ward && p.ward !== 'Khác' && !(p.address || '').includes(p.ward) ? `, ${esc(p.ward)}` : ''}</p></div>

    ${
      v.ok
        ? `<section class="conclusion">
      <div>
        <div class="lbl">Khung giá tham chiếu thị trường</div>
        <div class="big">${money(v.low)} – ${money(v.high)}</div>
        <div style="font-size:.88rem">Mức giữa <b>${money(v.total)}</b> · đơn giá đất ở ${unit(v.unitPrice)}</div>
      </div>
      <div>
        <div class="lbl">Khuyến nghị khi mua</div>
        <div style="font-size:.9rem">Mở đàm phán: <b>${money(d.opening)}</b><br>Giá mua hợp lý: <b>${money(d.target)}</b><br>Không nên vượt: <b>${money(d.ceiling)}</b></div>
        ${d.asking ? `<div style="margin-top:6px">${pill(`Giá chào ${money(d.asking)}: ${d.verdict.label}`, d.verdict.tone)}</div>` : ''}
      </div>
    </section>`
        : `<section><div class="notice warn"><span>Chưa đủ dữ liệu để ra khung giá: ${esc(v.reason)}</span></div></section>`
    }

    <section>
      <h2>Thông tin thửa đất</h2>
      <dl class="kv">
        <dt>Diện tích</dt><dd>${num(p.area, 1)} m²</dd>
        <dt>Tỷ lệ đất ở</dt><dd>${pct(p.residentialRatio ?? 1)}${(p.residentialRatio ?? 1) < 1 ? ' (phần còn lại tính đất vườn)' : ''}</dd>
        ${p.frontage ? `<dt>Mặt tiền / chiều sâu</dt><dd>${num(p.frontage, 1)} m / ${num(p.area / p.frontage, 1)} m</dd>` : ''}
        <dt>Loại đường</dt><dd>${esc(ROAD_TYPES[p.roadType])}</dd>
        <dt>Hình dáng</dt><dd>${esc(SHAPES[p.shape]?.label || '')}</dd>
        ${p.building && p.building.type !== 'none' ? `<dt>Công trình</dt><dd>${esc(BUILDING_TYPES[p.building.type].label)}, ${num(p.building.floorArea, 0)} m² sàn${p.building.yearBuilt ? `, xây năm ${esc(p.building.yearBuilt)}` : ''}</dd>` : ''}
        <dt>Tọa độ</dt><dd class="mono">${Number(p.lat).toFixed(6)}, ${Number(p.lng).toFixed(6)}</dd>
      </dl>
    </section>

    ${
      v.ok
        ? `<section>
      <h2>Cơ sở tính</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Điểm</th><th>Khoảng cách</th><th>Loại đường</th><th>Nguồn giá</th><th>Thời điểm</th><th class="r">Đơn giá chuẩn hóa</th><th class="r">Tỷ trọng</th></tr></thead>
        <tbody>${v.used
          .map(
            (u, i) => `<tr><td>${i + 1}</td><td class="num">${meters(u.distance)}</td><td>${esc(ROAD_SHORT[u.roadType])}${u.borrowed ? ' (quy đổi)' : ''}</td><td>${esc(PRICE_TYPES[u.priceType].label)}</td><td>${monthYear(u.date)}</td><td class="r num">${unit(u.price)}</td><td class="r num">${pct(u.share)}</td></tr>`,
          )
          .join('')}</tbody></table></div>
      <dl class="kv">
        <dt>Đơn giá đại diện (bình quân gia quyền theo khoảng cách)</dt><dd>${unit(v.representative)}</dd>
        <dt>Điều chỉnh hình dáng × chiều sâu</dt><dd>× ${v.shapeFactor.toFixed(2).replace('.', ',')} × ${v.depthFactor.toFixed(3).replace('.', ',')}</dd>
        <dt>Diện tích quy đổi</dt><dd>${num(v.effectiveArea, 1)} m²</dd>
        <dt>Giá trị quyền sử dụng đất</dt><dd>${money(v.landValue)}</dd>
        ${v.building.value ? `<dt>Giá trị công trình còn lại (hao mòn ${pct(v.building.wear)})</dt><dd>${money(v.building.value)}</dd>` : ''}
        <dt>Độ tin cậy của khung giá</dt><dd>${esc(v.confidence.level)} (${v.confidence.score}/100)</dd>
      </dl>
      <div class="diagram">${diagramSVG(v)}</div>
      <p style="font-size:.76rem;color:#5a6a64">Sơ đồ vị trí: ghim cam là thửa đất, số 1-2-3 là điểm so sánh. Địa chỉ cụ thể của điểm so sánh được giữ kín.</p>
    </section>`
        : ''
    }

    <section>
      <h2>Rủi ro và khuyến nghị</h2>
      <div>${pill(`Mức rủi ro ${risk.level} · ${risk.score}/100`, risk.tone)} <span style="font-size:.8rem;color:#5a6a64">Đã kiểm ${risk.answered}/${risk.total} mục</span></div>
      ${
        risk.recommendations.length
          ? `<ul>${risk.recommendations.map((x) => `<li><b>${x.kind === 'co' ? '' : 'Chưa xác minh: '}${esc(x.label)}.</b> ${esc(x.advice)}</li>`).join('')}</ul>`
          : `<p style="font-size:.86rem">${answered.length ? 'Không ghi nhận rủi ro ở các mục đã kiểm.' : 'Chưa kiểm tra các mục rủi ro.'}</p>`
      }
      ${risk.blocker ? '<div class="notice bad small"><span><b>Có rủi ro chặn giao dịch.</b> Không nên đặt cọc trước khi được giải quyết bằng văn bản.</span></div>' : ''}
      ${d?.riskDiscount ? `<p style="font-size:.82rem;color:#5a6a64">Giá mua hợp lý đã trừ ${pct(d.riskDiscount)} cho mức rủi ro hiện tại.</p>` : ''}
    </section>

    ${
      r.yield
        ? `<section><h2>Hiệu quả cho thuê</h2><dl class="kv"><dt>Tiền thuê dự kiến</dt><dd>${money(p.monthlyRent)}/tháng</dd><dt>Lợi suất gộp</dt><dd>${pct(r.yield.grossYield, 1)}/năm</dd><dt>Lợi suất ròng</dt><dd>${pct(r.yield.netYield, 1)}/năm</dd><dt>Hoàn vốn</dt><dd>${num(r.yield.paybackYears, 1)} năm</dd></dl></section>`
        : ''
    }

    ${c.notes ? `<section><h2>Nhận xét của chuyên viên</h2><p style="font-size:.88rem;white-space:pre-wrap">${esc(c.notes)}</p></section>` : ''}

    <div class="sign"><span>Người lập phiếu: <b>${esc(settings.expertName)}</b></span><span>${esc(settings.businessName)} · ${esc(settings.contact)}</span></div>

    <p class="disclaimer">Phiếu này là ý kiến tham khảo thị trường dựa trên dữ liệu đã thu thập đến ngày lập và thông tin khách cung cấp. Phiếu không có giá trị pháp lý như một văn bản định giá chính thức và không dùng làm căn cứ công chứng, vay vốn hay giải quyết tranh chấp. Khung giá có thể thay đổi khi có thông tin quy hoạch, pháp lý hoặc hiện trạng mới. Người mua tự chịu trách nhiệm kiểm tra hồ sơ pháp lý tại cơ quan có thẩm quyền trước khi giao dịch.</p>
  </article>`;
}

// Sơ đồ vị trí dạng SVG (không cần bản đồ nền, in được, không phụ thuộc mạng).
export function diagramSVG(v) {
  const W = 640;
  const H = 300;
  const cx = W / 2;
  const cy = H / 2;
  const pts = v.used;
  const maxD = Math.max(100, ...pts.map((u) => u.distance));
  const scale = (Math.min(W, H) / 2 - 40) / maxD;
  const ring = niceRing(maxD);
  const items = pts.map((u, i) => {
    const ang = u.bearing ?? (i * 2 * Math.PI) / Math.max(1, pts.length);
    const x = cx + Math.sin(ang) * u.distance * scale;
    const y = cy - Math.cos(ang) * u.distance * scale;
    return { x, y, u, i };
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sơ đồ vị trí thửa đất và điểm so sánh">
    <rect width="${W}" height="${H}" fill="#fbfcfb"/>
    <circle cx="${cx}" cy="${cy}" r="${ring * scale}" fill="none" stroke="#c9d6cf" stroke-dasharray="4 5"/>
    <text x="${cx + ring * scale * 0.71 + 4}" y="${cy - ring * scale * 0.71 - 4}" font-size="11" fill="#5a6a64">${ring >= 1000 ? `${ring / 1000} km` : `${ring} m`}</text>
    <text x="${W - 20}" y="24" font-size="12" font-weight="700" fill="#5a6a64" text-anchor="middle">B</text>
    <path d="M${W - 20} 30 l-5 12 h10 z" fill="#5a6a64"/>
    ${items
      .map(
        ({ x, y, u, i }) => `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#0d4a3e" stroke-width="1.5" stroke-dasharray="5 5"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="#0d4a3e" stroke="#fff" stroke-width="2"/>
      <text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" font-size="12" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text>
      <text x="${x.toFixed(1)}" y="${(y + 28).toFixed(1)}" font-size="11" fill="#13201b" text-anchor="middle">${Math.round(u.distance)} m · ${num(u.price, 1)} tr/m²</text>`,
      )
      .join('')}
    <circle cx="${cx}" cy="${cy}" r="9" fill="#e0621d" stroke="#fff" stroke-width="3"/>
    <text x="${cx}" y="${cy - 16}" font-size="12" font-weight="700" fill="#e0621d" text-anchor="middle">Thửa cần tra</text>
  </svg>`;
}

function niceRing(maxD) {
  const steps = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
  return steps.find((s) => s >= maxD * 0.8) || 10000;
}
