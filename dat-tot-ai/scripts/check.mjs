// Kiểm tra cú pháp toàn bộ file JavaScript (không cần cài gói).
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    if (['node_modules', 'vendor', '.git'].includes(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(m?js)$/.test(f)) files.push(p);
  }
})(root);
let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) {
    bad += 1;
    console.error(`LỖI ${f}\n${r.stderr}`);
  }
}
console.log(`${files.length - bad}/${files.length} file hợp lệ`);
process.exit(bad ? 1 : 0);
