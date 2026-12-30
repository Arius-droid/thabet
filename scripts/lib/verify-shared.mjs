// أدوات مشتركة لبوابة القياس — مستخرجة من verify.mjs (تقسيم وحدات الرفع)
// تنبيه: هذا الملف في scripts/lib/ لذا ROOT يصعد درجتين لا واحدة
import { readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ASSETS = join(ROOT, 'assets');
export const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
export const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;
export const opt = (k, d = '') => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
