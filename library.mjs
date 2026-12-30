#!/usr/bin/env node
// أدوات المكتبة الموحّدة: seal (تثبيت البصمات) · index (توليد الواجهة و llms.txt) · add (التقاط خلال 45 ثانية)
// node scripts/library.mjs <seal|index|add> [خيارات]
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, relative, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const SHA = (b) => createHash('sha256').update(b).digest('hex');
const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const assetDirs = () => walk(ASSETS).filter((p) => basename(p) === 'manifest.json').map(dirname).sort();
const read = (d) => JSON.parse(readFileSync(join(d, 'manifest.json'), 'utf8'));
const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;
const arg = (k, d = '') => {
  const i = process.argv.indexOf(k);
  return i > -1 ? process.argv[i + 1] : d;
};
const flag = (k) => process.argv.includes(k);

/* ── seal: يثبّت بصمة كل ملف، فلا يستطيع أحد تعديل نص معتمد بصمت ───────────── */
function seal() {
  const only = arg('--asset');
  const today = new Date().toISOString().slice(0, 10);
  for (const dir of assetDirs()) {
    if (only && !dir.endsWith(only)) continue;
    const m = read(dir);
    const files = walk(dir)
      .map((p) => relative(dir, p).split(sep).join('/'))
      .filter((r) => r !== 'manifest.json')
      .map((r) => ({ path: r, sha256: SHA(readFileSync(join(dir, r))) }))
      .sort((a, b) => a.path.localeCompare(b.path));
    m.files = files;
    m.sealed_at = today;
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
    console.log(`${C('seal', 36)} ${relative(ROOT, dir)}  ${files.length} ملفاً مثبّتاً`);
  }
}

/* ── add: التقاط أمر خلال ثوانٍ، والتصنيف لاحقاً في جلسة المراجعة ─────────── */
const TYPE_BY_EXT = { html: 'component', css: 'component', js: 'component', md: 'prompt', txt: 'prompt' };
function add() {
  const src = arg('--file');
  if (!src) { console.log(C('استعمل: node scripts/library.mjs add --file لقطة.md [--type prompt]', 31)); process.exit(2); }
  const abs = src.startsWith('/') || /^[A-Za-z]:[\\/]/.test(src) ? src : join(ROOT, src);
  if (!existsSync(abs)) { console.log(C('ملف غير موجود: ' + src, 31)); process.exit(2); }
  const raw = readFileSync(abs, 'utf8');
  const type = arg('--type', TYPE_BY_EXT[src.split('.').pop()?.toLowerCase()] || 'prompt');
  const isCode = type === 'component';
  const kind = isCode ? 'components' : 'prompts';
  const prefix = isCode ? 'CMP' : 'PRM';
  const pool = join(ASSETS, kind);
  mkdirSync(pool, { recursive: true });
  const nums = readdirSync(pool).filter((d) => statSync(join(pool, d)).isDirectory())
    .flatMap((d) => { try { return [Number(read(join(pool, d)).id.split('-')[1])]; } catch { return []; } });
  const next = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
  const title = (raw.match(/^#\s+(.+)$/m) || [])[1]?.trim()
    || (raw.split('\n').find((l) => l.trim()) || 'أصل جديد').slice(0, 60);
  const slug = arg('--slug', `${prefix.toLowerCase()}-${next}`);
  const dir = join(pool, slug);
  mkdirSync(join(dir), { recursive: true });
  const stored = isCode ? 'source.txt' : 'prompt.md';
  writeFileSync(join(dir, stored), raw);

  // تصنيف مبدئي مقترح — اقتراح فقط، لا قرار. الاعتماد بشري دائماً.
  const hits = [
    ['rtl', /\brtl\b|اتجاه|عرب|يمين|يسار|logical|dir=/i],
    ['cosmetic', /css|hover|animation|@keyframes|transition|color|تصميم|لون|حرك/],
    ['automation', /workflow|سير\s*العمل|خطوات\s*:|api|webhook|n8n|أتمت/],
    ['research', /بحث|مراجع|citation|دراسة|تحليل\s*بي|منهج/],
    ['content', /محتوى|كتابة|نص\s*تسوي|منشور|عنوان|سكربت/],
    ['security', /auth|jwt|token|تشفير|مصادقة|كلمة\s*مرور|csrf|xss/i],
  ].filter(([, re]) => re.test(raw)).map(([d]) => d);
  const domain = hits[0] || 'general';

  const m = {
    id: `${prefix}-${next}`, slug, name_ar: title, name_en: '', asset_type: isCode ? 'component' : 'prompt',
    domain, autonomy_level: isCode ? 'NA' : 'NA', status: 'draft', risk: 'low',
    author: arg('--author', 'unassigned'), reviewer: null, reviewed_by_human: false,
    description_ar: '', approved_version: '', next_review: '', reproducible: ['node scripts/validate.mjs'],
    dependencies: [], model: isCode ? null : { requirement: 'غير محدد بعد' },
    variables: [...new Set([...raw.matchAll(/{{\s*([\w-]+)\s*}}/g)].map((x) => ({ name: x[1], desc: '' })))],
    claims: { zero_dependency: false, rtl_safe: false, responsive: false, browser_matrix: false, security_audit: false },
    body: isCode ? null : stored,
    scope: 'SCOPE.md', evidence: 'EVIDENCE.md', files: [],
    suggested_domain: hits, intake: { source: (src.startsWith('/') ? basename(src) : src), at: new Date().toISOString(), chars: raw.length },
  };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
  writeFileSync(join(dir, 'SCOPE.md'), SCOPE_STUB(title, isCode));
  writeFileSync(join(dir, 'EVIDENCE.md'), EVIDENCE_STUB(title, isCode));
  seal1(dir);
  console.log(`\n${C('✔ التقاط', 32)} ${relative(ROOT, dir)}  ${C(`[مسودة · تصنيف مقترح: ${domain}]`, 90)}`);
  console.log(`  النص الأصلي محفوظ دون تعديل (${raw.length} حرفاً). حان وقت الحقل لاحقاً في: ${C('قائمة الوارد', 1)}`);
  console.log(`  المراجعة المطلوبة: ${C(`node scripts/validate.mjs assets/${kind}/${slug}`, 36)}`);
}
function seal1(dir) {
  const m = read(dir);
  m.files = walk(dir).map((p) => relative(dir, p).split(sep).join('/')).filter((r) => r !== 'manifest.json')
    .map((r) => ({ path: r, sha256: SHA(readFileSync(join(dir, r))) })).sort((a, b) => a.path.localeCompare(b.path));
  m.sealed_at = new Date().toISOString().slice(0, 10);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
}

const SCOPE_STUB = (t, code) => `# حدود الاستخدام — ${t}

> هذا الملف هو ما يقرؤه الإنسان **والذكاء الاصطناعي** مع الأصل. الهدف: منع تحليل بلا سياق.

## ما يفعله
- (اذكر فعلاً واحداً محدداً، لا وعياً عاماً)

## ما **لا** يفعله
- (هذه أهم فقرة؛ اذكر كل ما قد يظنّه القارئ موجوداً)
- لا يقدّم أي حماية أمنية.

## يفترض مسبقاً
- (بنية، مكتبة، لغة، أداة، صلاحية)

## لا يفترض شيئاً
- (ما الذي يعمل في أي مشروع كما هو)

## حالات لا يجب استخدامه فيها
- (مثال: لا يُستخدم للبيانات الشخصية؛ لا يُستخدم في الإنتاج قبل مراجعة بشرية)

## الثغرات أو الملاحظات المعروفة
- لا شيء معروف حتى ${new Date().toISOString().slice(0, 10)}.

${code ? '## بديل ناضج إن احتجت أكثر\n- (اذكر مكتبة راسخة تغطي الحاجة الأوسع، بصدق)\n' : '## نموذج التنفيذ\n- النموذج المستهدف مُسجَّل في \`manifest.json → model.requirement\`.\n- المخرجات تتغير بين النماذج؛ لا تعتبر نتيجة اختبار واحدة دليلاً عالمياً.\n'}`;

const EVIDENCE_STUB = (t, code) => `# سجل الأدلة — ${t}

لا يُعتمد الأصل قبل تعبئة كل خانة. الفراغ = مرفوض، لا = «يبدو جيداً».

## معايير القبول
| المعيار | الحالة | كيف فُحص | التاريخ |
|---|---|---|---|
| يعمل كما هو بلا تثبيت |  |  |  |
| لا يلوّث مشروع المستخدم |  |  |  |
| RTL/LTR صحيحان |  |  |  |
| متجاوب |  |  |  |
| تباين وأسماء مُتاحة |  |  |  |
| يُطبَّع مع \`prefers-reduced-motion\` |  |  |  |

${code ? '## مصفوفة المتصفحات\n| نواة/متصفح | إصدار | تاريخ | نتيجة | ملاحظة |\n|---|---|---|---|---|\n| Chromium |  |  |  |  |\n| WebKit |  |  |  |  |\n| Firefox |  |  |  |  |\n' : '## سيناريو الاختبار\n- **المدخلات:**\n- **النتيجة المتوقعة قبل التجربة:**\n- **النتيجة الفعلية:**\n- **التكرار (3 مرات على الأقل):** متسق / غير متسق\n\n| نموذج | إصدار | تاريخ | نتيجة | انحراف observed |\n|---|---|---|---|---|\n|  |  |  |  |  |\n'}
## قرار الاعتماد
- راجعه: — (اسم بشري، يجب ألا يكون نفس جهة الإنتاج)
- القرار: مرفوض (الافتراضي حتى يوقّع إنسان)

## اختبار الذكاء الاصطناعي
- النموذج + الصيغة الثابتة: \`راجع هذا الأصل وابحث عن مشاكل حقيقية وحدود استخدام مفقودة.\`
- النتيجة: (لا تُسمَّ «تدقيقاً أمنياً» إطلاقاً)
- تصنيف كل ملاحظة: ثغرة حقيقية أُصلحت / قيد موثّق / إيجابية كاذبة موثّقة بسبب`;

/* ── index: واجهة عرض + llms.txt + فهرس، كلها مولّدة من البيانات ───────────── */
const ST = {
  approved: ['معتمد', 42], review: ['بانتظار الموافقة', 33], testing: ['قيد الاختبار', 33],
  draft: ['مسودة · وارد', 36], retired: ['متقاعد', 90], rejected: ['مرفوض', 31],
};
function index() {
  const items = assetDirs().map((d) => {
    const m = read(d);
    m.dir_in_site = './' + relative(ROOT, join(d, 'demo.html')).split(sep).join('/');
    if (!existsSync(join(d, 'demo.html'))) m.dir_in_site = '#' + m.slug;
    return m;
  }).sort((a, b) => a.id.localeCompare(b.id));
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const approved = items.filter((i) => i.status === 'approved');
  const inbox = items.filter((i) => !['approved', 'retired'].includes(i.status));

  // llms.txt: السياق الذي يذهب مع الأصل إلى أي نموذج
  const llms = ['# مكتبة الأصول — السياق الآلي\n'
    + '> هذه الملفات يقرؤها الذكاء الاصطناعي مع الأصل لتجنّب تحليل بلا سياق.\n'
    + '> لا يوجد هنا وعد أمني. كل أصل معتمد له SCOPE.md يحدّد ما لا يفعله.\n',
    '## الأصول المعتمدة',
    ...approved.map((i) => `- **${i.name_ar}** (${i.id}, ${i.asset_type}/${i.domain}, إصدار ${i.approved_version})\n  - ما يفعله: ${i.description_ar || '—'}\n  - الحدود: راجع SCOPE.md\n  - موثّق: ${i.evidence}`),
    '\n## غير معتمد — لا يُستخدم في الإنتاج',
    ...inbox.map((i) => `- ${i.name_ar} (${i.id}) — ${ST[i.status][0]}`),
    '\n## تحذير إلزامي عند إعادة النشر',
    '- إن نقلت هذا الأصل إلى مشروعك فأنت مسؤول عن اختباره في بيئتك.',
    '- أي نتيجة فحص ذكاء اصطناعي هنا هي ملاحظة، لا ضمان ولا تدقيق أمني.',
    '- تحقق من الإصدار المعتمد ورقمه قبل الاستخدام.'].join('\n');
  writeFileSync(join(ROOT, 'llms.txt'), llms + '\n');

  const cards = (list, note) => list.length ? list.map((i) => {
    const [lab, c] = ST[i.status] || [i.status, 90];
    return `<a class="card" href="${i.dir_in_site}">
  <span class="pill p${c}">${lab}</span>
  <h3>${esc(i.name_ar)}</h3>
  <p>${esc(i.description_ar || 'بلا وصف — أكمل البطاقة في قائمة الوارد.')}</p>
  <div class="meta"><code>${i.id}</code><span>${i.asset_type === 'component' ? 'مكوّن' : i.asset_type}</span><span>${i.domain}</span>${i.autonomy_level !== 'NA' ? `<span>${i.autonomy_level}</span>` : ''}</div>
</a>`;
  }).join('\n') : `<p class="empty">${note}</p>`;

  const site = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>مكتبة الأصول — أصول موثّقة، مختبرة، محدودة صراحة</title>
<style>
:root{--bg:#0f1115;--fg:#e7e9ee;--mu:#98a1b3;--ln:#232833;--cd:#161a22;--ac:#5b8cff}
@media (prefers-color-scheme:light){:root{--bg:#f7f8fa;--fg:#14171d;--mu:#5b6472;--ln:#e3e6ec;--cd:#fff;--ac:#2f5fd0}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.75 system-ui,"Segoe UI",Tahoma,sans-serif}
main{max-width:1120px;margin:0 auto;padding:clamp(20px,4vw,52px)}
h1{font-size:clamp(28px,4.4vw,44px);line-height:1.25;margin:0 0 10px}
.sub{color:var(--mu);max-width:66ch;margin:0 0 26px}
.rule{border:0;border-top:1px solid var(--ln);margin:34px 0}
h2{font-size:22px;margin:0 0 4px}
.h2n{color:var(--mu);font-size:15px;margin:0 0 18px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))}
.card{display:flex;flex-direction:column;gap:8px;padding:18px;background:var(--cd);border:1px solid var(--ln);border-radius:14px;color:inherit;text-decoration:none;transition:transform .16s ease,border-color .16s ease}
.card:hover{border-color:var(--ac);transform:translateY(-2px)}
.card h3{margin:0;font-size:17px;line-height:1.5}
.card p{margin:0;color:var(--mu);font-size:14px;flex:1}
.meta{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;color:var(--mu)}
.meta span,.meta code{border:1px solid var(--ln);border-radius:999px;padding:2px 9px}
.meta code{font-family:ui-monospace,monospace}
.pill{align-self:flex-start;font-size:12px;border-radius:999px;padding:2px 10px;border:1px solid var(--ln);color:var(--mu)}
.p42{color:#22c55e}.p33{color:#e0a63a}.p36{color:#6aa4ff}.p90{opacity:.6}.p31{color:#f87171}
.empty{color:var(--mu);border:1px dashed var(--ln);border-radius:12px;padding:22px;margin:0}
.stats{display:flex;flex-wrap:wrap;gap:22px;margin:22px 0 0;padding:0;list-style:none}
.stats b{display:block;font-size:26px}
.stats span{color:var(--mu);font-size:13px}
.note{background:var(--cd);border:1px solid var(--ln);border-inline-start:3px solid var(--ac);border-radius:12px;padding:16px 18px;color:var(--mu);font-size:15px}
footer{color:var(--mu);font-size:13px;padding:26px 0 40px;text-align:center}
@media (prefers-reduced-motion:reduce){.card{transition:none}.card:hover{transform:none}}
</style></head><body><main>
<h1>مكتبة الأصول</h1>
<p class="sub">أوامر ومكوّنات واجهة في نظام واحد: لكل أصل <b>إصدار مثبّت ببصمته</b>، و<b>حدود مكتوبة صراحة</b>، و<b>دليل اختبار حقيقي</b>، و<b>اعتماد بشري</b>. لا شيء هنا يُسمّى «آمناً» لأن نموذجاً لغوياً لم يعترض عليه.</p>
<ul class="stats">
<li><b>${approved.length}</b><span>معتمد وجاهز</span></li>
<li><b>${inbox.length}</b><span>في قائمة الوارد</span></li>
<li><b>${items.length}</b><span>إجمالي الأصول</span></li>
</ul>
<hr class="rule">
<h2>معتمد</h2><p class="h2n">يمكنك استخدامه كما هو — بعد اختبارك في بيئتك.</p>
<div class="grid">${cards(approved, 'لا أصل معتمد بعد. الاعتماد قرار بشري، وليس نتيجة فحص آلي.')}</div>
<h2 style="margin-top:34px">قائمة الوارد — غير معتمد</h2><p class="h2n">محفوظ ومصنّف مبدئياً، ولا يصلح للإنتاج قبل اجتيازه الحارس وموافقتك.</p>
<div class="grid">${cards(inbox, 'لا شيء معلّقاً.')}</div>
<hr class="rule">
<p class="note"><b>لماذا لا يوجد وعد «بلا ثغرات»؟</b> لأن الفحص اللغوي لا يثبت الأمان، ولأن الوعد الذي ينكسر في أول دمج يهدم المكتبة كلها. نعِد بما نستطيع إثباته: يعمل بلا تثبيت، لا يلوّث مشروعك، صحيح في الاتجاهين، موثّق الحدود، قابل للتصدير.</p>
<footer>${items.length} أصلاً · واجهة مولّدة من <code>manifest.json</code> · ${new Date().toISOString().slice(0, 10)}</footer>
</main></body></html>`;

  mkdirSync(join(ROOT, 'site'), { recursive: true });
  writeFileSync(join(ROOT, 'site', 'index.html'), site);

  const lines = ['# فهرس المكتبة', '',
    '| المعرّف | الأصل | النوع | المجال | الحالة | الإصدار | الحارس |', '|---|---|---|---|---|---|---|'];
  for (const i of items) {
    const ok = i.status === 'approved' ? '✔' : '—';
    lines.push(`| ${i.id} | ${i.name_ar} | ${i.asset_type} | ${i.domain} | ${ST[i.status][0]} | ${i.approved_version || '—'} | ${ok} |`);
  }
  writeFileSync(join(ROOT, 'INDEX.md'), lines.join('\n') + '\n');
  console.log(`${C('✔ index', 32)} llms.txt · site/index.html · INDEX.md  (${approved.length} معتمد، ${inbox.length} وارد)`);
}

const cmd = process.argv[2];
if (cmd === 'seal') seal();
else if (cmd === 'add') add();
else if (cmd === 'index') index();
else console.log(`node scripts/library.mjs <seal|add|index>\n  seal   تثبيت بصمات كل ملف (منع التعديل الصامت)\n  add    التقاط أصل جديد خلال ثوانٍ (--file ملف --type prompt|component)\n  index  توليد site/index.html و llms.txt و INDEX.md`);
