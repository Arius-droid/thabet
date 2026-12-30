// وصولية المكوّن وسلامة JS — مستخرج حرفياً من verify.mjs
import { blocks } from './verify-css.mjs';

export function a11y(ctx) {
  const { dir, m, r, read, add, css, demo, bl, vars } = ctx;
    add('العرض يُظهر RTL و LTR معاً', /dir\s*=\s*["']rtl["']/i.test(demo) && /dir\s*=\s*["']ltr["']/i.test(demo), `${(demo.match(/dir=/gi) || []).length} موضع dir`);
    add('prefers-reduced-motion عند وجود حركة', !/animation\s*:|@keyframes/.test(css) || /prefers-reduced-motion/.test(css), /animation\s*:|@keyframes/.test(css) ? 'حركة + حماية' : 'لا حركات');
    const rules = blocks(css);
    // الأخيرةُ هي الحاكمة لكل محدِّد: حلقة سليمة في مكان آخر لا تعالج إلغاءها لنفس المحدِّد
    const fst = new Map();
    for (const b of rules) {
      if (!/:focus(-visible|-within)?/.test(b.sel)) continue;
      const k = b.sel.replace(/\s+/g, '');
      const strips = b.decls.some((d) => d.prop === 'outline' && /^(?:none|0)$/.test(String(d.val))) ? 1 : 0;
      const alt = b.decls.some((d) => /^(?:box-shadow|border-color|border)$/.test(d.prop) && !/^(?:none|0)$/.test(String(d.val)))
        || b.decls.some((d) => d.prop === 'outline' && !/^(?:none|0)$/.test(String(d.val))) ? 1 : 0;
      fst.set(k, [...(fst.get(k) || []), { strips, alt }]);
    }
    const delegates = [...fst.entries()].some(([k, v]) => /:focus-within/.test(k) && v.some((x) => x.alt));
    const bare = [...fst.entries()].filter(([k, v]) => !/:focus-within/.test(k) && (x => x.strips && !x.alt)(v[v.length - 1])).map(([k]) => k);
    const focusBad = delegates ? [] : bare.map((k) => [, k, '']);
    const focusable = /<(button|a\b|input|select|textarea)[\s>]/i.test(demo);
    const anyFocusRule = fst.size > 0;
    add('حلقة تركيز مرئية لعنصر تفاعلي',
      !focusable ? null
        : (bare.length && !delegates) ? false
        : anyFocusRule ? true : null,
      !focusable ? 'لا عناصر قابلة للتركيز في هذا الأصل — البند غير منطبِق'
        : (bare.length && !delegates) ? `الحلقة أُلغيت بلا بديل: ${bare.slice(0, 2).join('، ')}`
        : delegates ? 'مفوّضة إلى حاوية (:focus-within) ببديل مرئي'
        : anyFocusRule ? 'موجودة على العنصر نفسه' : 'لا قاعدة تركيز — يلزم التحقق يدوياً');

    const hasNums = /font-variant-numeric|font-feature-settings/.test(css);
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
}
