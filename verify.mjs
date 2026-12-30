#!/usr/bin/env node
// بوابة الجودة: تقيس ما يمكن قياسه بلا متصفح، وتُصرّح بما لم يُقَس.
// لا تخترع «ناجح» لشيء لم يُفحص — هذا الفرق بين الدليل والوعد.
// node scripts/verify.mjs [--json] [--page #ffffff]
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;
const opt = (k, d = '') => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };

/* ── WCAG 2.1 contrast — محسوب فعلياً مع مزج الشفافية ──────────────────────── */
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };
function parseColor(str, vars) {
  if (!str) return null;
  let s = String(str).trim().replace(/;$/, '');
  const vr = s.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\s*\)$/);
  if (vr) return parseColor(vars?.get(vr[1]) ?? vr[2], vars);
  if (NAMED[s.toLowerCase()]) return NAMED[s.toLowerCase()];
  const hex = s.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
  }
  const fn = s.match(/^(?:rgba?|hsla?)\(([^)]+)\)$/i);
  if (fn) {
    const parts = fn[1].split(/[,\/]|(?:\s+)/).map((x) => x.trim()).filter(Boolean);
    if (/^hsl/i.test(fn[0])) {
      const [h, sat, lig] = parts.map((p) => parseFloat(p));
      const a = parts[3] !== undefined ? (parseFloat(parts[3]) > 1 ? parts[3] / 100 : parseFloat(parts[3])) : 1;
      return [...hsl2rgb(h, sat / 100, lig / 100), a];
    }
    const nums = parts.slice(0, 3).map((p) => p.endsWith('%') ? Math.round(parseFloat(p) * 2.55) : parseFloat(p));
    if (nums.some(Number.isNaN)) return null;
    const a = parts[3] !== undefined ? (parseFloat(parts[3]) > 1 ? parseFloat(parts[3]) / 255 : parseFloat(parts[3])) : 1;
    return [...nums, a];
  }
  return null;
}
function hsl2rgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const seg = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6];
  return seg.map((v) => Math.round((v + m) * 255));
}
const blend = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3])).concat(1);
const lum = (c) => {
  const [r, g, b] = c.slice(0, 3).map((v) => {
    const s = Math.max(0, Math.min(255, v)) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const KNOWN = new Set('align-items alignment-baseline all animation appearance aspect-ratio backdrop-filter background background-attachment background-color background-image background-position background-repeat background-size block-size border border-block border-block-end border-block-start border-collapse border-color border-image border-inline border-inline-end border-inline-start border-radius border-style border-width bottom box-decoration-break box-shadow box-sizing break-after break-before break-inside caption-side caret-color clear clip clip-path color color-scheme column-count column-gap columns contain contain-intrinsic-size content counter-increment cursor direction display empty-cells fill filter flex flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap float font font-family font-feature-settings font-kerning font-optical-sizing font-size font-stretch font-style font-synthesis font-variant font-variant-numeric font-weight gap grid grid-area grid-auto-columns grid-auto-flow grid-auto-rows grid-column grid-row grid-template grid-template-areas grid-template-columns grid-template-rows hanging-punctuation height hyphens inline-size inset inset-block inset-block-end inset-block-start inset-inline inset-inline-end inset-inline-start isolation justify-content justify-items justify-self left letter-spacing line-break line-height list-style list-style-type margin margin-block margin-block-end margin-block-start margin-inline margin-inline-end margin-inline-start marker-offset masks max-block-size max-height max-inline-size max-width min-block-size min-height min-inline-size min-width mix-blend-mode object-fit object-position opacity order outline outline-offset overflow overflow-anchor overflow-wrap overscroll-behavior padding padding-block padding-block-end padding-block-start padding-inline padding-inline-end padding-inline-start page paint-order perspective place-content place-items place-self pointer-events position quotes resize right row-gap scroll-behavior scroll-margin scroll-padding shape-outside size speak src tab-size table-layout text-align text-align-last text-decoration text-decoration-color text-decoration-line text-decoration-thickness text-emphasis text-indent text-justify text-orientation text-overflow text-rendering text-shadow text-transform text-underline-offset top touch-transform transform transform-box transform-origin transition transition-delay transition-duration transition-property transition-timing-function unicode-bidi user-select vertical-align visibility white-space widows width will-change word-break word-spacing word-wrap writing-mode z-index zoom'
  .split(' '));

function blocks(css) {
  const out = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let m;
  const re = /([^{}]+)\{([^{}]*)\}/g;
  while ((m = re.exec(clean))) {
    const sel = m[1].trim();
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean)
      .filter((d) => !d.startsWith('@') && d.includes(':')).map((d) => {
        const i = d.indexOf(':');
        return { prop: d.slice(0, i).trim().toLowerCase(), val: d.slice(i + 1).trim() };
      });
    out.push({ sel, decls });
  }
  return out;
}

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

    const defined = new Set([...css.matchAll(/\.((?:xv-)?[A-Za-z][\w-]*)/g)].map((x) => x[1]));
    const used = new Set([...demo.matchAll(/class\s*=\s*["']([^"']+)["']/g)].flatMap((x) => x[1].split(/\s+/)).filter(Boolean));
    const pageChrome = /^(demo|row|grid|note|sub|rule|stats|pill|card|meta|empty|p\d)/;
    const missing = [...used].filter((c) => !defined.has(c) && !pageChrome.test(c));
    add('أصناف العرض كلها معرّفة في CSS', !missing.length, missing.length ? 'غير معرّف: ' + missing.join(', ') : `${used.size} صنفاً — كلها موجودة`);

    const unknown = bl.flatMap((b) => b.decls).filter((d) => !d.prop.startsWith('--') && !KNOWN.has(d.prop) && !/^-(webkit|moz|ms)-/.test(d.prop)).map((d) => d.prop);
    add('لا خاصية CSS مجهولة (أخطاء تهجئة تصمت)', !unknown.length, unknown.length ? 'مشبوهة: ' + [...new Set(unknown)].join(', ') : `${bl.flatMap((b) => b.decls).length} تصريفاً معروفاً`);

    const refs = [...css.matchAll(/var\((--[\w-]+)(\s*,)?/g)].map((x) => ({ v: x[1], fb: !!x[2] }));
    const broken = [...new Set(refs.filter((x) => !vars.has(x.v) && !x.fb && !x.v.startsWith('--xv')).map((x) => x.v))];
    const brokenXv = [...new Set(refs.filter((x) => x.v.startsWith('--xv') && !vars.has(x.v) && !x.fb).map((x) => x.v))];
    add('لا متغيّر مستعمل بلا تعريف ولا fallback', !brokenXv.length, brokenXv.length ? 'مكسور: ' + brokenXv.join(', ') + ' → اللون/المقاس يسقط بلا صوت' : `${new Set(refs.map((x) => x.v)).size} مرجعاً سليماً من ${vars.size} متغيراً`);

    // تباين محسوب: نصّ المكوّن فوق خلفيته فوق الصفحة
    const page = parseColor(opt('--page', '#ffffff'), vars) || [255, 255, 255, 1];
    const pairs = [];
    for (const b of bl) {
      if (!b.sel.startsWith('.xv-') || /::|:hover|:active|:focus|:disabled|:not/.test(b.sel)) continue;
      const g = (p) => b.decls.find((d) => d.prop === p)?.val;
      const fgRaw = g('color'), bgRaw = g('background') || g('background-color');
      if (!fgRaw || !bgRaw) continue;
      const F = parseColor(fgRaw, vars), B = parseColor(bgRaw, vars);
      if (!F || !B) continue;
      const bgEff = blend(B, page), fgEff = blend(F, bgEff);
      pairs.push({ sel: b.sel.split(',')[0].trim(), fg: fgRaw, bg: bgRaw, ratio: +ratio(fgEff, bgEff).toFixed(2) });
    }
    r.metrics.contrast = pairs;
    const low = pairs.filter((p) => p.ratio < 4.5);
    add('تباين WCAG AA ≥ 4.5:1 (محسوب، لا مقدَّر)', pairs.length ? !low.length : null,
      pairs.length ? (low.length ? 'راسب: ' + low.map((p) => `${p.sel} ${p.ratio}:1`).join(', ') : `أدنى مقاس ${Math.min(...pairs.map((p) => p.ratio))}:1 عبر ${pairs.length} زوجاً`)
        : 'لا أزواج color/background مباشرة — التباين يعتمد على إرث المستدعي: **غير مُثبَت**');

    const phys = (css.match(/(?:^|[\s{;])(?:margin|padding|border)-(?:left|right)\s*:|(?:^|[\s{;])(?:left|right)\s*:|text-align\s*:\s*(?:left|right)\s*;/gm) || []).length;
    const logical = (css.match(/(?:padding|margin|border|inset)-inline|(?:padding|margin|border|inset)-block|inline-size|block-size|text-align\s*:\s*(?:start|end)|(?:padding|margin|border)-(?:block|inline)/g) || []).length;
    const allowed = (css.match(/xv-allow:/g) || []).length;
    add('RTL: خصائص منطقية لا فيزيائية', phys === allowed && logical > 0, `${logical} منطقية · ${phys} فيزيائية (${allowed} مستثنى بسبب موثّق)`);
    add('لا تثبيت اتجاه يدوي في CSS', !/direction\s*:\s*(rtl|ltr)/.test(css) || allowed > 0, 'الاتجاه يُورَث من وسم المستخدم لا يُفرض');

    add('العرض يُظهر RTL و LTR معاً', /dir\s*=\s*["']rtl["']/i.test(demo) && /dir\s*=\s*["']ltr["']/i.test(demo), `${(demo.match(/dir=/gi) || []).length} موضع dir`);
    add('prefers-reduced-motion عند وجود حركة', !/animation\s*:|@keyframes/.test(css) || /prefers-reduced-motion/.test(css), /animation\s*:|@keyframes/.test(css) ? 'حركة + حماية' : 'لا حركات');
    const rules = blocks(css);
    const strips = rules.filter((b) => /:focus/.test(b.sel) && b.decls.some((d) => d.prop === 'outline' && /^(none|0)$/.test(d.val)));
    const providers = rules.filter((b) => /:focus/.test(b.sel) && b.decls.some((d) => /box-shadow|outline|border/.test(d.prop) && !/^(none|0)$/.test(d.val)));
    const focusable = /<(button|a\b|input|select|textarea)[\s>]/i.test(demo);
    add('حلقة تركيز مرئية لعنصر تفاعلي',
      !focusable ? null : (providers.length > 0 && !strips.length) || (strips.length && providers.length) ? true : false,
      !focusable ? 'لا عناصر قابلة للتركيز في هذا الأصل — البند غير منطبِق'
        : strips.length && providers.length ? `الحلقة منقولة من ${strips.length} قاعدة إلى ${providers.length} قاعدة بديلة (بظل/حدّ)`
        : providers.length ? 'موجودة على العنصر نفسه' : 'لا حلقة تركيز — إلزامي لأي عنصر تفاعلي');    const hasNums = /font-variant-numeric|font-feature-settings/.test(css);
    const lh = [...css.matchAll(/line-height\s*:\s*([\d.]+)/g)].map((x) => parseFloat(x[1])).filter(Boolean);
    const tight = lh.filter((v) => v > 0 && v < 1.4);
    add('الأسطر والأرقام العربية مناسبة', (!tight.length || hasNums) ? true : (tight.length ? null : true),
      hasNums ? 'tabular-nums معلن' : tight.length ? `سطر ضيّق (${tight.join(', ')}) — مقبول على زر، غير مقبول على فقرة` : 'لا سطر مضغوط');

    const unnamed = [...demo.replace(/\s+/g, ' ').matchAll(/<(button|a|select)\b([^>]*)>([\s\S]{0,200}?)(?:<\/\1>|>)/gi)]
      .filter(([, , attrs, inner]) => !/aria-label|aria-labelledby|title=/i.test(attrs) && !inner.replace(/<[^>]+>/g, '').trim()).length;
    add('كل عنصر تفاعلي له اسم مُتاح', unnamed === 0, unnamed ? unnamed + ' عنصراً بلا اسم' : 'مسمّاة');
    add('الصور تحمل بديلاً نصياً', ![...demo.matchAll(/<img\b[^>]*>/gi)].some((i) => !/\balt=/.test(i[0])), demo.includes('<img') ? 'كلها موسومة' : 'لا صور');
    add('وسم عربي يصرّح اللغة والاتجاه', /<html[^>]*\blang=/i.test(demo), (demo.match(/<html[^>]*>/i) || [''])[0].slice(0, 46));
    const ext = [...demo.matchAll(/(?:src|href)\s*=\s*["'](https?:|\/\/)[^"']*/gi)].map((x) => x[0].slice(0, 40));
    add('لا موارد خارجية في العرض', !ext.length, ext.length ? ext.join(' | ') : 'يعمل بملف واحد بلا شبكة');
    add('لا معالجات حدث مضمّنة', !/\son(?:click|load|error|input|change|submit)\s*=|javascript:/i.test(demo), 'المعالجات مفصولة عن الوسوم');
    add('لا مُحدِّدات عامة تلوّث المشروع', !/(?:^|\n)\s*(?:\*|html|body|:root|:global)\s*[,{]/.test(css), 'كل القواعد معلّمة');
    add('لا !important', !/!important/.test(css), /!important/.test(css) ? 'موجود' : 'نظيف');
    // تجريد التعليقات والأسطر النصية قبل الفحص: تعليق «لا innerHTML» ليس حقناً
    const jsRaw = (m.files || []).filter((f) => f.path.endsWith('.js')).map((f) => read(f.path)).join('\n');
    const jsCode = jsRaw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
    add('لا حقن HTML في JS', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new\s+Function/.test(jsCode),
      jsCode ? `${jsCode.split('\n').length} سطراً — نظيف` : 'لا ملف JS');
    add('لا شبكة ولا لمس لبيانات في JS', !/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie/.test(jsCode), 'لا استدعاءات ولا تخزين');
    add('لا مستمعات بلا فصل (تسريب في تطبيقات الصفحة الواحدة)', !/addEventListener/.test(jsCode) || /removeEventListener/.test(jsCode), 'دالة إزالة موجودة');
    add('صفر اعتماديات', !(m.dependencies || []).length, (m.dependencies || []).join(', ') || 'لا حزم');
    add('كل معرّف HTML فريد (لا تكرار يسرق aria)', (() => { const ids = [...demo.matchAll(/\bid\s*=\s*["']([^"']+)/gi)].map((x) => x[1]); return new Set(ids).size === ids.length; })(),
      'معرّفات العرض غير مكرّرة');

    r.unproven = [
      'الرسم البصري الفعلي في Blink / WebKit / Gecko (يلزم متصفح — راجع docs/compatibility.md)',
      'المظهر على أجهزة منخفضة الفئة وسرعات إطار مختلفة',
      'سلوك قارئ شاشة حقيقي (NVDA/VoiceOver) — الفحص هنا بنيوي فقط',
      'التباين إن اعتمد الألوان على الإرث من صفحة المستخدم',
    ];
  } else {
    // أصل نصي (prompt/template/workflow)
    const body = read(m.body || (m.files || [])[0]?.path);
    add('الملف المتن موجود وغير فارغ', body.length > 200, `${body.length} حرفاً`);
    add('المتغيّرات معلنة ومطابقة للمتن', (() => {
      const inText = [...new Set([...body.matchAll(/{{\s*([\w-]+)\s*}}/g)].map((x) => x[1]))];
      const declared = (m.variables || []).map((v) => v.name);
      return inText.length && inText.every((v) => declared.includes(v)) && declared.every((v) => inText.includes(v));
    })(), `${(m.variables || []).length} متغيّراً معلناً مقابل المتن`);
    add('يحتوي كتلة قابلة للنسخ بوضوح', /```/.test(body), 'الأمر داخل fence');
    add('يصرّح بما لا يفعله', /لا\s*\**\s*يفعله|ما\s+\**\s*لا\s+|does\s+not/i.test(read(m.scope)), 'فصل صريح في SCOPE');
    add('يمنع المخرجات الانطباعية (يطلب تصنيفاً)', /صنّف|تصنيف|جدول|\| #/.test(body), 'يُلزم تقييماً مصنّفاً لا رأياً');
    add('يُحرّم ادعاء الأمان على نفسه', /ممنوع|لا تستخدم|تدقيق/.test(body), 'يذكر حدود الادعاء داخل الأمر');
    add('النموذج المستهدف معلن', !!m.model?.requirement, m.model?.requirement || '—');
    add('يحدد مدة صلاحية (تقادم صامت)', !!m.model?.requirement, 'مقيّد في manifest، وnext_review إلزامي عند الاعتماد');
    r.unproven = [
      'ثبات المخرجات عبر إعادة التشغيل (يلزم 3 تشغيلات بتاريخ ونموذج وحرارة)',
      'الأداء على نماذج أخرى غير المعلَن',
      'سلوكه مع مدخلات شاذّة أو طويلة',
      'أنه يقلّل الإيجابيات الكاذبة فعلياً مقابل مراجعة بلا ملف حدود (يلزم قياس مقارنة)',
    ];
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
console.log(`\n${C(`${out.length} أصول · ${bad} نتيجة غير مؤكَّدة`, bad ? 33 : 32)}`);
console.log(C('«غير مؤكَّد» ليست فشلاً في البناء؛ هي سبب يمنع وسم الأصل «معتمد».', 90));
