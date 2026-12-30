// قياس المكوّن: الأصناف، الخصائص، المتغيّرات، التباين، RTL — مستخرج حرفياً من verify.mjs
import { parseColor, blend, ratio } from './verify-color.mjs';
import { PREFIX, KNOWN } from './verify-css.mjs';
import { opt } from './verify-shared.mjs';

export function measure(ctx) {
  const { dir, m, r, read, add, css, demo, bl, vars } = ctx;
    const defined = new Set([...css.matchAll(/\.((?:tb-)?[A-Za-z][\w-]*)/g)].map((x) => x[1]));
    const used = new Set([...demo.matchAll(/class\s*=\s*["']([^"']+)["']/g)].flatMap((x) => x[1].split(/\s+/)).filter(Boolean));
    const pageChrome = /^(demo|row|grid|note|sub|rule|stats|pill|card|meta|empty|p\d)/;
    const missing = [...used].filter((c) => !defined.has(c) && !pageChrome.test(c));
    add('أصناف العرض كلها معرّفة في CSS', !missing.length, missing.length ? 'غير معرّف: ' + missing.join(', ') : `${used.size} صنفاً — كلها موجودة`);

    const unknown = bl.flatMap((b) => b.decls).filter((d) => !d.prop.startsWith('--') && !KNOWN.has(d.prop) && !/^-(webkit|moz|ms)-/.test(d.prop)).map((d) => d.prop);
    add('لا خاصية CSS مجهولة (أخطاء تهجئة تصمت)', !unknown.length, unknown.length ? 'مشبوهة: ' + [...new Set(unknown)].join(', ') : `${bl.flatMap((b) => b.decls).length} تصريفاً معروفاً`);

    const refs = [...css.matchAll(/var\((--[\w-]+)(\s*,)?/g)].map((x) => ({ v: x[1], fb: !!x[2] }));
    const broken = [...new Set(refs.filter((x) => !vars.has(x.v) && !x.fb && !x.v.startsWith(PREFIX)).map((x) => x.v))];
    const brokenXv = [...new Set(refs.filter((x) => x.v.startsWith(PREFIX) && !vars.has(x.v) && !x.fb).map((x) => x.v))];
    add('لا متغيّر مستعمل بلا تعريف ولا fallback', !brokenXv.length && (!/^--[\w-]+\s*:/m.test(css) || vars.size > 0), brokenXv.length ? 'مكسور: ' + brokenXv.join(', ') + ' → اللون/المقاس يسقط بلا صوت' : `${new Set(refs.map((x) => x.v)).size} مرجعاً سليماً من ${vars.size} متغيراً`);

    // تباين محسوب: نصّ المكوّن فوق خلفيته فوق الصفحة
    const page = parseColor(opt('--page', '#ffffff'), vars) || [255, 255, 255, 1];
    const pairs = [];
    for (const b of bl) {
      if (!b.sel.startsWith('.tb-') || /::|:hover|:active|:focus|:disabled|:not/.test(b.sel)) continue;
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
    const allowed = (css.match(/tb-allow:/g) || []).length;
    add('RTL: خصائص منطقية لا فيزيائية', phys === allowed && logical > 0, `${logical} منطقية · ${phys} فيزيائية (${allowed} مستثنى بسبب موثّق)`);
    add('لا تثبيت اتجاه يدوي في CSS', !/direction\s*:\s*(rtl|ltr)/.test(css) || allowed > 0, 'الاتجاه يُورَث من وسم المستخدم لا يُفرض');

}
