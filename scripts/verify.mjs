#!/usr/bin/env node
// بوابة الجودة: تقيس ما يمكن قياسه بلا متصفح، وتُصرّح بما لم يُقَس.
// لا تخترع «ناجح» لشيء لم يُفحص — هذا الفرق بين الدليل والوعد.
// node scripts/verify.mjs [--json] [--page #ffffff]
// المنطق مقسّم إلى وحدات scripts/lib/ (حد حجم الرفع) — السلوك مطابق للنسخة الأحادية
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { ROOT, ASSETS, walk, C } from './lib/verify-shared.mjs';
import { blocks } from './lib/verify-css.mjs';
import { measure } from './lib/verify-measure.mjs';
import { a11y } from './lib/verify-a11y.mjs';
import { promptCheck } from './lib/verify-prompt.mjs';

function verify(dir) {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const rel = relative(ROOT, dir).split(sep).join('/');
  const r = { asset: m.id, slug: rel, id: m.id, name: m.name_ar, status: m.status, type: m.asset_type,
    metrics: {}, checks: [], unproven: [] };
  const read = (f) => (f && existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '');
  const add = (name, pass, detail) => r.checks.push({ name, pass: pass === null ? null : !!pass, detail });
  if (m.asset_type === 'component' || m.asset_type === 'pattern') {
    const cssFiles = (m.files || []).map((f) => f.path).filter((x) => x.endsWith('.css'));
    // التعليقات تُجرد قبل التحليل: تعليق يذكر «left:» ليس خاصية مستعملة
    const css = cssFiles.map(read).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    const htmlPath = (m.files || []).map((f) => f.path).find((p) => p.endsWith('.html'));
    const demo = read(htmlPath);
    const bl = blocks(css);
    const vars = new Map();
    bl.forEach((b) => b.decls.forEach((d) => { if (d.prop.startsWith('--')) vars.set(d.prop, d.val); }));

    const ctx = { dir, m, r, read, add, css, demo, bl, vars };
    measure(ctx);
    a11y(ctx);
  } else {
    promptCheck({ dir, m, r, read, add });
  }
  return r;
}


const dirs = walk(ASSETS).filter((p) => p.endsWith('manifest.json')).map(dirname).sort();
const out = dirs.map(verify);
if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

let bad = 0;
for (const r of out) {
  const fails = r.checks.filter((c) => c.pass === false);
  const unsure = r.checks.filter((c) => c.pass === null);
  bad += fails.length + unsure.length;
  console.log(`\n${C(`${fails.length ? '✖' : '✔'} ${r.id} — ${r.name}`, fails.length ? 31 : 32)}  ${C(`${r.checks.length - fails.length - unsure.length}/${r.checks.length}`, 90)}`);
  for (const c of r.checks)
    console.log(`   ${c.pass === null ? C('?  ', 33) : c.pass ? C('✔  ', 32) : C('✘  ', 31)}${c.name} — ${C(c.detail, c.pass ? 90 : c.pass === null ? 33 : 31)}`);
  if (r.metrics.contrast?.length) console.log('   ' + C('تباين محسوب: ', 1) + r.metrics.contrast.map((p) => `${p.sel} ${p.ratio}:1`).join(' · '));
  console.log('   ' + C('غير مُثبَت (يُنقل للمستهلك بصدقه، ولا يُملى أخضر):', 33));
  r.unproven.forEach((u) => console.log(`      · ${u}`));
}
let hard = 0; for (const r of out) hard += r.checks.filter((c) => c.pass === false).length;
console.log(`\n${C(`${out.length} أصول · ${bad} غير مؤكَّدة · ${hard} راسبة`, hard ? 31 : bad ? 33 : 32)}`);
console.log(C('«غير مؤكَّد» ليست فشلاً في البناء؛ هي سبب يمنع وسم الأصل «معتمد».', 90));
if (hard) process.exit(1); // الراسب يوقف، غير المؤكَّد لا يُخفى
