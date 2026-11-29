// Phiếu và trang giới thiệu là nội dung gửi khách: không được chứa từ cấm của dự án.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const BANNED = ['ngân hàng', 'ngan hang', 'bank', 'thẩm định', 'tham dinh', 'chứng thư', 'chung thu', 'tài sản đảm bảo', 'tai san dam bao', 'TSBĐ', 'TSBD', 'TSĐG', 'TSDG', 'TSSS'];
const FILES = ['index.html', 'js/views/report.js', 'js/case-logic.js'];

for (const f of FILES) {
  test(`không có từ cấm trong ${f}`, () => {
    const text = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').toLowerCase();
    const hits = BANNED.filter((w) => text.includes(w.toLowerCase()));
    assert.deepEqual(hits, []);
  });
}
