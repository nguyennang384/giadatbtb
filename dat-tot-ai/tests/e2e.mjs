// Kiểm thử đầu-cuối bằng Playwright: chạy các luồng chính trên điện thoại và máy tính.
// Chạy: node tests/e2e.mjs  (cần Playwright + Chromium; SHOTS=thư-mục để lưu ảnh chụp)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// require() tìm được Playwright cài toàn cục lẫn cài trong dự án
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 5199;
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const server = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
await new Promise((r) => server.stdout.once('data', r));

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra });
  console.log(`${ok ? 'ĐẠT ' : 'LỖI '} ${name}${extra ? ` — ${extra}` : ''}`);
};

async function run(label, contextOpts) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...contextOpts, locale: 'vi-VN' });
  // chặn tile bản đồ bên ngoài để test ổn định, không phụ thuộc mạng
  await ctx.route(/tile\.openstreetmap|arcgisonline|fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text()) && errors.push(m.text()));
  const shot = async (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${label}-${n}.png`, fullPage: true });
  const noOverflow = async (n) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`[${label}] ${n}: không tràn ngang`, w <= 1, `lệch ${w}px`);
  };

  // Trang giới thiệu
  await page.goto(`${BASE}/index.html`);
  check(`[${label}] Trang giới thiệu có bảng giá`, (await page.locator('#bang-gia').count()) === 1);
  await noOverflow('trang giới thiệu');
  await shot('0-landing');

  // Tổng quan
  await page.goto(`${BASE}/app.html#tong-quan`);
  await page.waitForSelector('.kpi');
  check(`[${label}] Tổng quan hiện 4 chỉ số`, (await page.locator('.kpi').count()) === 4);
  await noOverflow('tổng quan');
  await shot('1-tong-quan');

  // Mở hồ sơ mẫu và xem kết quả
  await page.locator('[data-edit]').first().click();
  await page.waitForSelector('.verdict');
  check(`[${label}] Hồ sơ mẫu ra khung giá`, /tỷ|triệu/.test(await page.locator('.verdict .range').innerText()));
  await noOverflow('thẩm tra');
  await shot('2-ho-so-mau');

  // Hồ sơ mới
  await page.goto(`${BASE}/app.html#tham-tra`);
  await page.locator('[data-act="new"]').click().catch(() => {});
  await page.waitForSelector('#f-paste');
  await page.fill('#f-paste', 'https://www.google.com/maps/@18.6621,105.6952,17z');
  await page.fill('#f-property-area', '150');
  await page.fill('#f-property-frontage', '5');
  await page.fill('#f-property-askingPrice', '7800');
  await page.fill('#f-customer-name', 'Khách kiểm thử');
  await page.fill('#f-customer-phone', '0912345678');
  await page.locator('[data-seg="property.roadType"] button[data-v="2"]').click();
  await page.locator('[data-service="thamtra"]').click();
  await page.locator('[data-risk="lo_gioi"] button[data-v="co"]').click();
  await page.locator('[data-risk="qh_chuaro"] button[data-v="chua-ro"]').click();
  await page.waitForTimeout(300);
  const range = await page.locator('.verdict .range').innerText().catch(() => '');
  check(`[${label}] Hồ sơ mới tính ra khung giá`, /–/.test(range), range);
  check(`[${label}] Phí tự điền theo gói 990k`, (await page.inputValue('#f-fee')) === '990000');
  check(`[${label}] Có so sánh giá chào`, (await page.locator('.deal-scale').count()) === 1);
  await shot('3-ho-so-moi');

  // Kiểm tra bắt lỗi nhập
  await page.fill('#f-customer-phone', '123');
  await page.locator('[data-act="save"]').click();
  check(`[${label}] Báo lỗi số điện thoại sai`, /10 số/.test(await page.locator('#save-state').innerText()));
  await page.fill('#f-customer-phone', '0912345678');
  await page.locator('[data-act="save-report"]').click();
  await page.waitForSelector('#sheet');
  check(`[${label}] Lưu xong mở phiếu`, (await page.locator('#sheet h1').innerText()).includes('PHIẾU'));
  check(`[${label}] Phiếu có sơ đồ vị trí`, (await page.locator('#sheet .diagram svg').count()) === 1);
  const sheetText = await page.locator('#sheet').innerText();
  check(`[${label}] Phiếu không lộ địa chỉ điểm so sánh`, !/khu [A-J], /.test(sheetText));
  await noOverflow('phiếu');
  await shot('4-phieu');

  // Hồ sơ
  await page.goto(`${BASE}/app.html#ho-so`);
  await page.waitForSelector('.row-card');
  const nCases = await page.locator('.row-card').count();
  check(`[${label}] Danh sách hồ sơ có hồ sơ vừa tạo`, nCases >= 4, `${nCases} hồ sơ`);
  await page.fill('#case-q', 'kiểm thử');
  check(`[${label}] Tìm hồ sơ theo tên`, (await page.locator('.row-card').count()) === 1);
  await page.locator('[data-paid]').first().click();
  await page.locator('[data-del]').first().click();
  await page.locator('[data-del-yes]').first().click();
  check(`[${label}] Xóa hồ sơ có bước xác nhận`, (await page.locator('.row-card').count()) === 0);
  await noOverflow('hồ sơ');

  // Kho dữ liệu
  await page.goto(`${BASE}/app.html#du-lieu`);
  await page.waitForSelector('table');
  const before = await page.locator('tbody tr').count();
  check(`[${label}] Kho dữ liệu hiển thị bảng`, before > 0);
  await page.selectOption('#df-type', 'flag:dup');
  check(`[${label}] Lọc được điểm nghi trùng`, (await page.locator('tbody tr').count()) >= 2);
  await page.selectOption('#df-type', 'flag:out');
  check(`[${label}] Lọc được điểm lệch giá`, (await page.locator('tbody tr').count()) >= 1);
  await page.selectOption('#df-type', '');
  await page.locator('[data-add]').first().click();
  await page.fill('#cf-paste', '18.6801, 105.6822');
  await page.fill('#cf-area', '100');
  await page.fill('#cf-unitPrice', '65');
  await page.locator('[data-save-comp]').click();
  await page.waitForTimeout(100);
  check(`[${label}] Thêm điểm dữ liệu`, /Đã thêm/.test(await page.locator('.toast').innerText()));
  await page.locator('[data-import]').click();
  await page.fill('#imp-text', 'lat;lng;loai_duong;dien_tich;don_gia;loai_gia;ngay\n18,681;105,683;3;90;44,5;giao-dich;2026-09-01\n18,682;105,684;9;90;44;giao-dich;2026-09-01');
  await page.locator('[data-do-import]').click();
  await page.waitForTimeout(100);
  check(`[${label}] Nhập CSV, bỏ qua dòng lỗi`, /Đã nhập 1 điểm, bỏ qua 1/.test(await page.locator('.toast').innerText()));
  await noOverflow('kho dữ liệu');
  await shot('5-du-lieu');

  // Cài đặt
  await page.goto(`${BASE}/app.html#cai-dat`);
  await page.locator('[data-plan="pro"]').click();
  check(`[${label}] Đổi gói hiển thị trên thanh trên`, (await page.locator('#plan-chip').innerText()).includes('Pro'));
  await page.fill('#s-businessName', 'Đất Tốt Test');
  await page.locator('[data-save-info]').click();
  await page.locator('[data-ask="demo-off"]').click();
  await page.locator('[data-yes="demo-off"]').click();
  await page.goto(`${BASE}/app.html#du-lieu`);
  await page.waitForSelector('#data-sum');
  check(`[${label}] Xóa dữ liệu mẫu giữ dữ liệu tự nhập`, /^2 điểm/.test(await page.locator('#data-sum').innerText()), await page.locator('#data-sum').innerText());
  await noOverflow('cài đặt');
  await shot('6-cai-dat');

  // Dữ liệu còn sau khi tải lại trang
  await page.reload();
  await page.waitForSelector('#data-sum');
  check(`[${label}] Dữ liệu còn sau khi tải lại`, /^2 điểm/.test(await page.locator('#data-sum').innerText()));

  check(`[${label}] Không có lỗi JavaScript`, errors.length === 0, errors.join(' | '));
  await browser.close();
}

try {
  await run('dien-thoai', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await run('may-tinh', { viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
} finally {
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} kiểm tra đạt`);
process.exit(failed.length ? 1 : 0);
