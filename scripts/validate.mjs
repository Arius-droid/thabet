#!/usr/bin/env node
// حارس المكتبة — يرفض كل «ادعاء» لم يُثبت آلياً. بدون اعتماديات.
// node scripts/validate.mjs [root] [--strict]
// المنطق مقسّم إلى وحدات scripts/lib/ (حد حجم الرفع) — السلوك مطابق للنسخة الأحادية
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, walk } from './lib/validate-shared.mjs';
import { validateAsset } from './lib/validate-asset.mjs';

const ARGS = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const STRICT = process.argv.includes('--strict');
const BASE = ARGS[0] ? join(ROOT, ARGS[0]) : join(ROOT, 'assets');


const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;
if (!existsSync(BASE)) { console.error(C(`لا مجلد: ${relative(ROOT, BASE)}`, 31)); process.exit(2); }
const dirs = walk(BASE).filter((p) => p.endsWith('manifest.json')).map(dirname).sort();
const out = dirs.map(validateAsset);
const ids = out.length ? dirs.map((d) => JSON.parse(readFileSync(join(d, 'manifest.json'), 'utf8')).id) : [];
const dup = [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))];
if (dup.length && out[0]) out[0].fail.push(`معرّفات مكرّرة في المكتبة: ${dup.join(', ')}`);

let f = 0, w = 0;
for (const r of out) {
  const ok = !r.fail.length;
  f += r.fail.length; w += r.warn.length;
  console.log(`\n${C(`${ok ? '✔' : '✖'} ${r.slug}`, ok ? 32 : 31)}  ${r.fail.length ? '' : C(`(${r.pass} فحصاً)`, 90)}`);
  r.fail.forEach((x) => console.log('  ' + C('FAIL  ' + x, 31)));
  r.warn.forEach((x) => console.log('  ' + C('warn  ' + x, 33)));
}
console.log(`\n${C(`${f ? "✖" : "✔"} ${out.filter((r) => !r.fail.length).length}/${out.length} أصل يجتاز الحارس`, f ? 31 : 32)}  ${C(`(${w} تنبيه)`, 33)}`);
// الفشل يوقف الافتراضي: بوابة تخرج بصفر وفيها «FAIL» ليست بوابة.
// --strict يرفع التنبيهات أيضاً إلى مستوى الإيقاف.
if (f) process.exit(1);
if (STRICT && w) { console.log(C('--strict: تنبيهات تُحسب إخفاقاً', 31)); process.exit(1); }
