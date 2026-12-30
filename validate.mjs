#!/usr/bin/env node
// حارس المكتبة — يرفض كل «ادعاء» لم يُثبت آلياً. بدون اعتماديات.
// node scripts/validate.mjs [root] [--strict]
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const ARGS = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const STRICT = process.argv.includes('--strict');
const BASE = ARGS[0] ? join(ROOT, ARGS[0]) : join(ROOT, 'assets');

const TYPES = ['component', 'prompt', 'template', 'workflow', 'pattern'];
const AUTONOMY = ['L0', 'L1', 'L2', 'NA'];
const STATUS = ['draft', 'testing', 'review', 'approved', 'retired', 'rejected'];
const RISK = ['low', 'medium', 'high', 'critical'];
const DOMAINS = ['cosmetic', 'rtl', 'security', 'content', 'automation', 'research', 'general'];
const SHA = /^[a-f0-9]{64}$/;
const BANNED = [/تدقيق\s+أمني/i, /security\s+audited/i, /bug\s*-?\s*free/i, /خالٍ\s+من\s+الثغرات/i,
  /مضمون\s*100/, /100%\s*(safe|secure)/i, /works\s+everywhere/i, /يعمل\s+في\s+كل/, /بلا\s+أي\s+قيود/i];
const SECRET = /\b(sk-[A-Za-z0-9]{12,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|api[_-]?key\s*[:=]\s*['"][^'"]{12,}|Bearer\s+[A-Za-z0-9._-]{20,})\b/i;

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

function physicalProps(path, raw, a) {
  const css = /\.css$/.test(path);
  // تعليق يشرح المشكلة ليس خاصية مستعملة
  raw = /\.css$/.test(path) ? raw.replace(/\/\*[\s\S]*?\*\//g, '') : raw;
  const re = css
    ? /(?:^|[\s{;])(?:margin|padding|border)-(?:left|right)\s*:|(?:^|[\s{;])(?:left|right|top|bottom)\s*:|text-align\s*:\s*(?:left|right)\s*;/g
    : /\.(?:style\s*\.)?(?:left|right|margin-left|margin-right|padding-left|padding-right)\s*=/g;
  raw.split('\n').forEach((line, i) => {
    if (/xv-allow:/.test(line)) return;
    const hit = line.match(re);
    if (hit) a.warn.push(`${relative(ROOT, path)}:${i + 1} خاصية فيزيائية (${hit[0].trim()}) → استخدم الخصائص المنطقية أو أضف /* xv-allow: سبب */`);
  });
}

function validateAsset(dir) {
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

  // ── 1. العقد البنيوي (موحّد بين الأكواد والأوامر) ──────────────────────────
  for (const k of ['id', 'slug', 'name_ar', 'asset_type', 'domain', 'autonomy_level', 'status', 'risk', 'author', 'files', 'claims', 'scope', 'evidence'])
    say(m[k] !== undefined && m[k] !== '' && m[k] !== null, `حقل مطلوب: ${k}`);
  say(TYPES.includes(m.asset_type), `asset_type صالح (${m.asset_type})`);
  say(AUTONOMY.includes(m.autonomy_level), `autonomy_level صالح (${m.autonomy_level})`);
  say(STATUS.includes(m.status), `status ضمن الدورة المعتمدة (${m.status})`);
  say(RISK.includes(m.risk), `risk صالح (${m.risk})`);
  say(DOMAINS.includes(m.domain), `domain صالح (${m.domain})`);
  say(/^[A-Z]{3}-\d{4}$/.test(m.id || ''), `المعرّف بالنمط XXX-0000 (${m.id})`);
  soft((m.description_ar || '').length > 20, 'وصف الوظيفة مكتوب (لا يُقبل فارغاً قبل الاختبار)');
  soft((m.description_en || '').length > 20, 'وصف إنجليزي مكتوب — الجمهور عالمي');
  say(m.status !== 'approved' || !!m.approved_version, `معتمد بلا رقم إصدار مثبت (${m.approved_version})`);

  // ── 2. سلامة المحتوى: كل ملف مُثبَّت ببصمته، ولا شيء خارج السجل ────────────
  say(has(m.scope), `SCOPE موجود (${m.scope})`);
  say(has(m.evidence), `EVIDENCE موجود (${m.evidence})`);
  const listed = (m.files || []).map((f) => f.path);
  for (const f of m.files || []) {
    if (!has(f.path)) { a.fail.push(`ملف مفقود: ${f.path}`); continue; }
    say(SHA.test(f.sha256 || ''), `${f.path}: بصمة مسجّلة`);
    say(sha256(readFileSync(P(f.path))) === f.sha256, `${f.path}: المحتوى مطابق للبصمة (لم يُعدَّل بعد التسجيل)`);
  }
  const keep = new Set(['manifest.json', m.scope, m.evidence, 'README.md', ...listed].filter(Boolean));
  const orphans = walk(dir).map((p) => relative(dir, p)).filter((r) => !keep.has(r));
  say(!orphans.length, orphans.length ? `ملفات يتيمة غير مسجّلة في الأصل: ${orphans.join(', ')}` : 'لا ملفات يتيمة');

  const corpus = listed.map(text).join('\n') + text(m.scope) + text(m.evidence) + text('README.md');
  const demo = (m.files || []).find((f) => /\.html$/.test(f.path))?.path;

  // ── 3. الوعود: كل claim له فحص حقيقي يقابله ───────────────────────────────
  if (m.claims.zero_dependency) {
    say(!!demo, 'zero_dependency: يجب وجود عرض قائم بذاته');
    const h = text(demo);
    say(!/(src|href)\s*=\s*["']https?:/i.test(h), 'zero_dependency: لا موارد خارجية في العرض');
    say(!/node_modules|require\(|import\s+.+from\s*["']https?:/i.test(h), 'zero_dependency: لا استيراد حزم');
  }
  if (m.autonomy_level === 'L0') {
    say(!(m.dependencies || []).length, 'L0: صفر اعتماديات معلنة');
    say(!(m.files || []).some((f) => /\.js$/.test(f.path)), 'L0: لا ملفات JS');
    say(!/<script[\s>]/i.test(text(demo)), 'L0: لا سكربت داخل العرض');
  }
  if (m.claims.rtl_safe) {
    for (const f of (m.files || []).filter((x) => /\.css$/.test(x.path))) {
      const c = text(f.path);
      say(!/direction\s*:\s*(rtl|ltr)\s*;/i.test(c) || /xv-allow:/.test(c), `${f.path}: لا تثبيت اتجاه يدوي (دع dir inherited)`);
      say(/padding-inline|margin-inline|inset-inline|border-inline|gap|text-align\s*:\s*start/.test(c), `${f.path}: يستخدم الخصائص المنطقية`);
      physicalProps(P(f.path), c, a);
    }
    if (demo) {
      const h = text(demo);
      say(/dir\s*=\s*["']rtl["']/i.test(h) && /dir\s*=\s*["']ltr["']/i.test(h), 'العرض يثبت الاتجاهين معاً');
    }
  }
  if (m.claims.responsive) {
    const c = (m.files || []).filter((x) => /\.css$/.test(x.path)).map((x) => text(x.path)).join('\n');
    say(/@media[^{]*(max-width|min-width)/.test(c) || /clamp\(|min\(|max\(|aspect-ratio|flex-wrap|inline-size\s*:\s*100%/.test(c),
      'responsive: سائل أو بنقاط كسر معلنة');
    say(!/width\s*:\s*\d{3,}px\s*;/.test(c), 'responsive: لا عرض ثابت مقفل');
  }

  // ── 4. العزل: الأصل لا يلوّث مشروع المستخدم ───────────────────────────────
  for (const f of (m.files || []).filter((x) => /\.css$/.test(x.path))) {
    const css = text(f.path);
    const bad = [];
    // تفكيك الكتل: لا نعتمد على بداية السطر (سطر مصغَّر واحد يخدع الفحص)
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const chunkRe = /([^{}]+)\{([^{}]*)\}/g;
    let cm;
    const selViolations = [];
    const focusStrips = [], focusProviders = [];
    while ((cm = chunkRe.exec(stripped))) {
      const sel = cm[1].trim(), body = cm[2];
      if (sel.startsWith('@')) {
        if (!/^(@media|@supports|@keyframes\s+xv-)/.test(sel) && !sel.startsWith('@media') && !sel.startsWith('@supports'))
          selViolations.push(`_at-rule: ${sel.slice(0, 40)}`);
        continue;
      }
      // كل أصناف الفئة يجب أن تحمل بادئة المكتبة
      for (const cls of sel.match(/\.([A-Za-z_][\w-]*)/g) || [])
        if (!/^\.xv-/.test(cls) && !/xv-allow:/.test(sel)) selViolations.push(cls.slice(1));
      // الحلقة قد تُفوّض إلى حاوية الأب (:focus-within) — لا نُدين داخل الكتلة وحدها
      if (/:focus(-visible|-within)?/.test(sel) && /outline\s*:\s*(?:none|0)\b/.test(body)) {
        const own = body.replace(/outline\s*:\s*(?:none|0)\s*;?/g, '');
        if (!/box-shadow|outline\s*:\s*(?!none|0)|border(?!-collapse|\s*:\s*0)/.test(own)) focusStrips.push(sel.trim());
      }
      if (/:focus(-visible|-within)?/.test(sel) && /box-shadow|outline\s*:\s*(?!none|0)|border-color|border\s*:\s*(?!0)/.test(body)) focusProviders.push(sel.trim());
    }
    stripped.split('\n').forEach((raw, i) => {
      const t = raw.trim();
      if (!t || /^[/*]|^\}/.test(t)) return;
      if (/^\*[\s,{]|^html[\s,{]|^body[\s,{]|^:root[\s,{]|^:global/.test(t)) bad.push(`سطر ${i + 1}: مُحدِّد عام`);
      if (/!important/.test(t)) bad.push(`سطر ${i + 1}: !important`);
      (t.match(/--(?!xv-)[A-Za-z][\w-]*\s*:/g) || []).forEach((v) => bad.push(`سطر ${i + 1}: متغيّر بلا بادئة (${v.trim()})`));
      (t.match(/@keyframes\s+(?!xv-)[\w-]+/g) || []).forEach(() => bad.push(`سطر ${i + 1}: keyframes بلا بادئة`));
      if (/@import|url\(\s*["']?https?:/i.test(t)) bad.push(`سطر ${i + 1}: مورد خارجي ممنوع`);
    });
    if (selViolations.length) a.fail.push(`${f.path}: أصناف خارج بادئة المكتبة → ${[...new Set(selViolations)].slice(0, 5).join(', ')} (تصادم محتمل مع مشروع المستخدم)`);
    if (focusStrips.length && !focusProviders.length && !/xv-allow:/.test(css))
      a.fail.push(`${f.path}: وصولية → أُلغيت حلقة التركيز (${focusStrips.map((x) => x.slice(0, 30)).join('، ')}) بلا أي بديل مرئي في الملف`);
    else if (focusStrips.length) a.pass++;
    if (bad.length) a.fail.push(`${f.path}: خرق العزل → ${[...new Set(bad)].slice(0, 6).join(' | ')}`);
    else a.pass++;
    const focusRules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, sel, body]) => ({ sel: sel.trim(), body }))
      .filter((x) => /:focus/.test(x.sel));
    const strips = focusRules.filter((x) => /outline\s*:\s*(?:none|0)\b/.test(x.body));
    const providers = focusRules.filter((x) => /box-shadow|outline\s*:\s*(?!none|0)|border(?!-collapse)|border-color/.test(x.body));
    if (strips.length && !providers.length && !/xv-allow:/.test(css))
      a.fail.push(`${f.path}: الوصولية → إلغا حلقة التركيز بلا بديل مرئي في نفس الملف (${strips.length} موضعاً)`);
    else if (strips.length && providers.length) a.pass++;
    if (/animation\s*:|transition\s*:|@keyframes/.test(css))
      say(/prefers-reduced-motion/.test(css), `${f.path}: يحترم prefers-reduced-motion`);
  }
  // وسم «تدقيق أمني» ممنوع على أي أصل، لا على مجال الأمان وحده
  say(m.claims.security_audit !== true, 'لا أصل يوسم نفسه «مدقَّقاً أمنياً» — لا يملكه أحد');
  for (const f of (m.files || []).filter((x) => /\.js$/.test(x.path))) {
    const js = text(f.path);
    say(!/\.(innerHTML|outerHTML|insertAdjacentHTML)\s*[=(]/.test(js), `${f.path}: لا حقن HTML`);
    say(!/\beval\(|new\s+Function\(|document\.write\(/.test(js), `${f.path}: لا تنفيذ ديناميكي`);
    say(!/\b(localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest)\b/.test(js), `${f.path}: لا لمس لبيانات أو شبكة`);
    physicalProps(P(f.path), js, a);
  }
  if (demo) {
    const h = text(demo);
    say(/<html[^>]*\blang=/i.test(h), 'العرض يصرّح اللغة');
    say(!/\son(?:click|load|error|change|input|submit)\s*=|javascript:/i.test(h), 'العرض خالٍ من معالجات مضمّنة');
    const blocks = h.replace(/\s+/g, ' ').match(/<(?:button|a|input|select|textarea)\b[^>]*>([\s\S]{0,160}?)(?:<\/(?:button|a|select|textarea)>|>)/gi) || [];
    for (const b of blocks) {
      const open = b.slice(0, b.search(/>/) + 1), inner = b.slice(b.search(/>/) + 1).replace(/<\/.*$/, '');
      const named = /aria-label|aria-labelledby|placeholder|value=|<svg[^>]*role=["']img/.test(open);
      const visible = inner.replace(/<[^>]+>/g, '').trim().length > 0;
      if (!named && !visible && !/type=["'](hidden|submit|button)["']/.test(open))
        a.warn.push('عنصر تفاعلي بلا اسم مُتاح: ' + open.slice(0, 70));
    }
    for (const img of h.match(/<img\b[^>]*>/gi) || []) if (!/\balt=/.test(img)) a.fail.push('صورة بلا alt: ' + img.slice(0, 60));
    const inline = (h.match(/<style[\s\S]*?<\/style>/gi) || []).join('');
    if (inline.length > 400) a.warn.push('العرض يحشو أنماطاً داخل <style> بدل ملف CSS المرفق');
  }

  // ── 5. بوابة الاعتماد: لا «أخضر» بلا دليل ─────────────────────────────────
  if (m.status === 'approved') {
    say(!!m.reviewer && m.reviewer !== m.author, 'approved: مراجع بشري مختلف عمّن أنتج الأصل');
    say(m.reviewed_by_human === true, 'approved: تأكيد صريح بالمراجعة البشرية');
    say((m.reproducible || []).length > 0, 'approved: دليل قابل للتكرار بأمر محدد');
    const ev = text(m.evidence);
    say(!/\bPENDING\b|\bTODO\b|\bTBD\b|يُرجى التأكيد|غير مُختبَر/i.test(ev), 'approved: لا خانة ناقصة في سجل الأدلة');
    say(ev.length > 240, 'approved: سجل الأدلة وصفٌ عام وليس بيانات اختبار');
    if (m.claims.browser_matrix)
      say(/(chrome|chromium)[\s\S]{0,600}(firefox|safari)/i.test(ev) && /\d{4}-\d{2}-\d{2}/.test(ev), 'browser_matrix: متصفّحان بتاريخ تسجيل');
    say(!JSON.stringify(m.claims).includes('not_verified'), 'approved: لا وعد غير متحقَّق يُعرض على المستخدم');
    say(new Date(m.next_review || 0) > new Date(), `approved: مراجعة دورية مجدولة (${m.next_review}) لمنع التقادم الصامت`);
    say(!/تقديري|لم يُجرَب|افترض/i.test(ev), 'approved: لا استنتاجات مكان الاختبار');
  }
  if (m.status === 'retired') say(!!m.retirement_reason, 'متقاعد: سبب التقاعد إلزامي (الأرشفة لا الحذف)');

  // ── 6. الخطوط الحمر ───────────────────────────────────────────────────────
  // الادعاء ممنوع، لا النفي عنه. وإلا عجز الأصل عن كتابة تحذيره بنفسه.
  const hay = corpus + '\n' + JSON.stringify(m);
  const NEG = /(?:لا|ليس|ليست|لن|غير|بدون|منع|ممنوع|تجنّب|توقّع|يُخطِئ|يُخطئ|يُسمّى|يُعدّ|يقدّم|يضمن)\s*[^\n]{0,26}$/i;
  const offenders = [];
  for (const re of BANNED) {
    const rx = new RegExp(re.source, re.flags.replace('i', '') + 'gi');
    let g;
    while ((g = rx.exec(hay))) {
      const before = hay.slice(Math.max(0, g.index - 34), g.index);
      if (NEG.test(before) || /[«"'(]/.test(before.trim().slice(-1))) continue;
      offenders.push(`${g[0]} ← /${re.source}/`);
    }
  }
  say(!offenders.length, offenders.length ? `ادعاء مبالغ فيه مرفوض: ${offenders.slice(0, 3).join(' | ')}` : 'لا ادعاءات «تدقيق أمني / مضمون 100% / يعمل في كل مكان»');
  say(!SECRET.test(corpus + JSON.stringify(m)), 'لا مفاتيح أو رموز سرية داخل الأصل');
  if (m.asset_type === 'prompt' || m.asset_type === 'template') {
    const body = text(m.body || demo || (m.files || [])[0]?.path);
    soft(!!m.body && has(m.body), `ملف المتن معلن وموجود (${m.body})`);
    for (const v of m.variables || []) say(new RegExp(`{{\\s*${v.name}\\s*}}`).test(body), `متغيّر ${v.name} معلن ومستعمل في المتن`);
    const undeclared = [...new Set([...body.matchAll(/{{\s*([\w-]+)\s*}}/g)].map((x) => x[1]))]
      .filter((n) => !(m.variables || []).some((v) => v.name === n));
    say(!undeclared.length, undeclared.length ? `متغيّرات في المتن بلا إعلان: ${undeclared.join(', ')}` : 'كل متغيّر في المتن معلن بوظيفة');
    soft((m.variables || []).every((v) => v.desc), 'كل متغيّر له وصف');
    soft(!!m.model?.requirement, 'prompt: النموذج/البيئة المستهدفة معلنة');
    soft(/```/.test(body) || m.asset_type === 'prompt', 'prompt: ضع المتن داخل كتلة code ليُنسخ بلا فقدان تنسيق');
  }
  if (m.domain === 'security') {
    say(m.asset_type === 'pattern', 'الأمان يُنشر Pattern موثّقاً لا كوداً «جاهزاً»');
    say(m.claims.security_audit !== true, 'ممنوع وسم «مدقَّق أمنياً»');
    say(/لا\s+(يحمي|يفعل|يستطيع|يقوم)|does\s+not\s+protect/i.test(text(m.scope)), 'الأمان: «ما لا يفعله» موثّق صراحة');
  }
  return a;
}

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
console.log(`\n${C(`${out.length - f ? '✔' : '✖'} ${out.filter((r) => !r.fail.length).length}/${out.length} أصل يجتاز الحارس`, f ? 31 : 32)}  ${C(`(${w} تنبيه)`, 33)}`);
if (f && STRICT) process.exit(1);
