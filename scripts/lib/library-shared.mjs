// أدوات مشتركة بين أوامر المكتبة — مستخرجة من library.mjs (تقسيم وحدات الرفع)
// تنبيه: هذا الملف في scripts/lib/ لذا ROOT يصعد درجتين لا واحدة
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ASSETS = join(ROOT, 'assets');
export const SHA = (b) => createHash('sha256').update(b).digest('hex');
export const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
export const assetDirs = () => walk(ASSETS).filter((p) => basename(p) === 'manifest.json').map(dirname).sort();
export const read = (d) => JSON.parse(readFileSync(join(d, 'manifest.json'), 'utf8'));
export const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;
export const arg = (k, d = '') => {
  const i = process.argv.indexOf(k);
  return i > -1 ? process.argv[i + 1] : d;
};
export const flag = (k) => process.argv.includes(k);
