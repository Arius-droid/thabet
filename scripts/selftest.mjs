#!/usr/bin/env node
// من يختبر الحارس؟ هذا الملف. كل انحراف متوقَّع يجب أن يُرفض فعلاً.
// البوابة التي لا تُختبر تتعطل بصمت، ثم تمرّر ما يُفترض أن تمنعه.
// node scripts/selftest.mjs
// الحالات والأدوات مقسّمة إلى وحدات scripts/lib/ (حد حجم الرفع) — السلوك مطابق للنسخة الأحادية
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { C, sandbox, seal, exec, run } from './lib/selftest-helpers.mjs';
import { CASES } from './lib/selftest-cases.mjs';

const BASELINE = (() => { const d = sandbox(); const r = run(d); rmSync(d, { recursive: true, force: true }); return r; })();
if (BASELINE.code !== 0) {
  console.log(C('✖ الحالة السليمة تفشل أصلاً — الاختبار بلا معنى قبل إصلاحها.', 31));
  console.log(BASELINE.out.split('\n').filter((l) => /FAIL/.test(l)).slice(0, 6).join('\n'));
  process.exit(1);
}
console.log(C('✔ خط الأساس: الأصول السليمة تمرّ (لا إنذارات كاذبة).', 32));

let pass = 0, fail = 0;
for (const c of CASES) {
  const d = sandbox();
  c.act(d);
  if (c.reseal !== false) seal(d); // نفصل العيب المستهدف عن ضجيجه الجانبي
  let ok = false, note = '';
  if (c.extra === 'private-leak') {
    // الخاص يجب ألّا يظهر في data.json ولا في ملفات النشر
    try { execFileSync('node', ['scripts/library.mjs', 'index'], { cwd: d, encoding: 'utf8' }); } catch {}
    try { execFileSync('node', ['scripts/site.mjs'], { cwd: d, encoding: 'utf8' }); } catch {}
    const data = existsSync(join(d, 'site/data.json')) ? readFileSync(join(d, 'site/data.json'), 'utf8') : '';
    const leakedDisk = existsSync(join(d, 'site/d/tb-scope-aware-review'));
    const idxTxt = existsSync(join(d, 'INDEX.md')) ? readFileSync(join(d, 'INDEX.md'), 'utf8') : '';
    const leakIdx = idxTxt.includes('PRM-0001');
    ok = !data.includes('PRM-0001') && !leakedDisk && !leakIdx;
    note = ok ? 'مُستبعد من data.json و INDEX.md و site/d/' : `تسريب: data=${data.includes('PRM-0001')} disk=${leakedDisk} index=${leakIdx}`;
  } else {
    const r = c.tool === 'verify' ? exec(d, 'scripts/verify.mjs') : run(d);
    ok = r.code !== 0 && r.out.includes(c.expect);
    if (r.code === 0 && r.out.includes(c.expect)) note = 'رفض نصياً لكنه خرج بصفر — عيب في العقد';
    note = ok ? `رُفض: «${c.expect}»` : (r.code === 0 ? '⚠ مرّ بلا رفض' : `رفض لسبب آخر: ${r.out.split('\n').find((l) => /FAIL/.test(l))?.trim().slice(0, 70) || '؟'}`);
  }
  rmSync(d, { recursive: true, force: true });
  ok ? pass++ : fail++;
  console.log(`  ${ok ? C('✔', 32) : C('✘', 31)} ${c.name} — ${C(note, ok ? 90 : 31)}`);
}

console.log(`\n${C(`${pass}/${CASES.length} انحرافاً يُرفض فعلاً`, fail ? 31 : 32)}`);
if (fail) {
  console.log(C('الحارس أعمى عن هذه الحالات. لا تُصدِر «بوابة جودة» قبل إصلاحها.', 31));
  process.exit(1);
}
console.log(C('الحارس يرى الانحرافات ولا يكتفي بالنظر إلى الأصول السليمة.', 90));
