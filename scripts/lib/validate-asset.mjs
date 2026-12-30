// validateAsset: ينسّق مراحل الفحص بالترتيب الأصلي نفسه
import { readFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { ROOT } from './validate-shared.mjs';
import { checkContract, checkContent, checkClaims } from './validate-checks-core.mjs';
import { checkIsolation } from './validate-checks-isolation.mjs';
import { checkGates } from './validate-checks-gates.mjs';

export function validateAsset(dir) {
  const mPath = join(dir, 'manifest.json');
  const a = { slug: relative(ROOT, dir).split(sep).join('/'), pass: 0, fail: [], warn: [] };
  let m;
  try { m = JSON.parse(readFileSync(mPath, 'utf8')); }
  catch (e) { a.fail.push(`manifest.json غير قابل للتحليل: ${e.message}`); return a; }
  const P = (f) => (f ? join(dir, f) : '');
  const has = (f) => !!f && existsSync(P(f));
  const text = (f) => (has(f) ? readFileSync(P(f), 'utf8') : '');
  const say = (c, t) => { if (c) a.pass++; else a.fail.push(t); };
  // اكتمال الوصف يُطلب من مرحلة الاختبار فصاعداً — لا يمنع الالتقاط السريع
  const soft = (c, t) => {
    if (c) a.pass++;
    else if (m.status === 'draft') a.warn.push(t + '  [مطلوب قبل «قيد الاختبار»، لا قبل الالتقاط]');
    else a.fail.push(t);
  };

  const listed = (m.files || []).map((f) => f.path);
  const corpus = listed.map(text).join('\n') + text(m.scope) + text(m.evidence) + text('README.md');
  const demo = (m.files || []).find((f) => /\.html$/.test(f.path))?.path;
  const ctx = { dir, m, a, P, has, text, say, soft, corpus, demo };
  checkContract(ctx);
  checkContent(ctx);
  checkClaims(ctx);
  checkIsolation(ctx);
  checkGates(ctx);
  return a;
}
