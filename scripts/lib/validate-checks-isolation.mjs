// checkIsolation — مرحلة من فحص validateAsset (مستخرجة حرفياً من validate.mjs)
import { ROOT, physicalProps, TYPES, AUTONOMY, STATUS, RISK, DOMAINS, SHA, BANNED, SECRET, sha256, walk } from './validate-shared.mjs';
import { join, relative, sep } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';

export function checkIsolation(ctx) {
  const { dir, m, a, P, has, text, say, soft, corpus, demo } = ctx;
  // ── 4. العزل: الأصل لا يلوّث مشروع المستخدم ───────────────────────────────
  for (const f of (m.files || []).filter((x) => /\.css$/.test(x.path))) {
    const css = text(f.path);
    const bad = [];
    // تفكيك الكتل: لا نعتمد على بداية السطر (سطر مصغَّر واحد يخدع الفحص)
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const chunkRe = /([^{}]+)\{([^{}]*)\}/g;
    let cm;
    const selViolations = [];
    const focusState = new Map();
    while ((cm = chunkRe.exec(stripped))) {
      const sel = cm[1].trim(), body = cm[2];
      if (sel.startsWith('@')) {
        if (!/^(@media|@supports|@keyframes\s+tb-)/.test(sel) && !sel.startsWith('@media') && !sel.startsWith('@supports'))
          selViolations.push(`_at-rule: ${sel.slice(0, 40)}`);
        continue;
      }
      // كل أصناف الفئة يجب أن تحمل بادئة المكتبة
      for (const cls of sel.match(/\.([A-Za-z_][\w-]*)/g) || [])
        if (!/^\.tb-/.test(cls) && !/tb-allow:/.test(sel)) selViolations.push(cls.slice(1));
      // تُسجَّل الحالة لكل محدِّد بترتيبه: في CSS الأخيرةُ هي الحاكمة،
      // فوجود حلقة سليمة في مكان آخر من الملف لا يشفي إلغاءَها لنفس المحدِّد.
      if (/:focus(-visible|-within)?/.test(sel)) {
        const k = sel.replace(/\s+/g, '');
        const strips = /outline\s*:\s*(?:none|0)\b/.test(body) ? 1 : 0;
        const alt = /box-shadow|outline\s*:\s*(?!none|0)\b|border-color\s*:|border\s*:\s*(?!0)/.test(body) ? 1 : 0;
        const cur = focusState.get(k) || [];
        focusState.set(k, [...cur, { strips, alt }]);
      }
    }
    stripped.split('\n').forEach((raw, i) => {
      const t = raw.trim();
      if (!t || /^[/*]|^\}/.test(t)) return;
      if (/^\*[\s,{]|^html[\s,{]|^body[\s,{]|^:root[\s,{]|^:global/.test(t)) bad.push(`سطر ${i + 1}: مُحدِّد عام`);
      if (/!important/.test(t)) bad.push(`سطر ${i + 1}: !important`);
      (t.match(/--(?!tb-)[A-Za-z][\w-]*\s*:/g) || []).forEach((v) => bad.push(`سطر ${i + 1}: متغيّر بلا بادئة (${v.trim()})`));
      (t.match(/@keyframes\s+(?!tb-)[\w-]+/g) || []).forEach(() => bad.push(`سطر ${i + 1}: keyframes بلا بادئة`));
      if (/@import|url\(\s*["']?https?:/i.test(t)) bad.push(`سطر ${i + 1}: مورد خارجي ممنوع`);
    });
    if (selViolations.length) a.fail.push(`${f.path}: أصناف خارج بادئة المكتبة → ${[...new Set(selViolations)].slice(0, 5).join(', ')} (تصادم محتمل مع مشروع المستخدم)`);
    // القرار: من يُلغي الحلقة يستبدلها، أو يورّثها لحاوية :focus-within تحمل بديلاً
    const delegates = [...focusState.entries()].some(([k, v]) => /:focus-within/.test(k) && v.some((x) => x.alt));
    const bare = [...focusState.entries()].filter(([k, v]) => {
      if (/:focus-within/.test(k)) return false;
      const last = v[v.length - 1];
      return last.strips && !last.alt;
    }).map(([k]) => k);
    if (bare.length && !delegates && !/tb-allow:/.test(css))
      a.fail.push(`${f.path}: وصولية → حلقة التركيز أُلغيت بلا بديل مرئي (${bare.slice(0, 3).join('، ')})`);
    else if (focusState.size) a.pass++;
    if (bad.length) a.fail.push(`${f.path}: خرق العزل → ${[...new Set(bad)].slice(0, 6).join(' | ')}`);
    else a.pass++;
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

}
