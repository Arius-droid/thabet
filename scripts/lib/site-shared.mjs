// أدوات مشتركة لبناء الواجهة — مستخرجة من site.mjs (تقسيم وحدات الرفع)
// تنبيه: هذا الملف في scripts/lib/ لذا ROOT يصعد درجتين لا واحدة
import { readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SITE = join(ROOT, 'site');
export const ASSETS = join(ROOT, 'assets');
export const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
export const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;
