// add: التقاط أمر خلال ثوانٍ، والتصنيف لاحقاً في جلسة المراجعة
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { ROOT, ASSETS, read, C, arg } from './library-shared.mjs';
import { seal1 } from './library-seal.mjs';

const TYPE_BY_EXT = { html: 'component', css: 'component', js: 'component', md: 'prompt', txt: 'prompt' };
export function add() {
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
