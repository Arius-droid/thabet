// العقد البنيوي + سلامة البصمات + الوعود — مراحل 1-3 من validateAsset
import { TYPES, AUTONOMY, STATUS, RISK, DOMAINS, SHA, sha256, walk, physicalProps, ROOT } from './validate-shared.mjs';
import { join, relative, sep } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';

export function checkContract(ctx) {
  const { dir, m, a, P, has, text, say, soft, corpus, demo } = ctx;
  // ── 1. العقد البنيوي (موحّد بين الأكواد والأوامر) ──────────────────────────
  for (const k of ['id', 'slug', 'name_ar', 'asset_type', 'domain', 'autonomy_level', 'status', 'risk', 'author', 'files', 'claims', 'scope', 'evidence'])
    say(m[k] !== undefined && m[k] !== '' && m[k] !== null, `حقل مطلوب: ${k}`);
  say(TYPES.includes(m.asset_type), `asset_type صالح (${m.asset_type})`);
  say(AUTONOMY.includes(m.autonomy_level), `autonomy_level صالح (${m.autonomy_level})`);
  say(STATUS.includes(m.status), `status ضمن الدورة المعتمدة (${m.status})`);
  say(RISK.includes(m.risk), `risk صالح (${m.risk})`);
  say(DOMAINS.includes(m.domain), `domain صالح (${m.domain})`);
  say(['public', 'private'].includes(m.visibility || 'public'), `visibility ضمن public/private (${m.visibility})`);
  say(/^[A-Z]{3}-\d{4}$/.test(m.id || ''), `المعرّف بالنمط XXX-0000 (${m.id})`);
  soft((m.description_ar || '').length > 20, 'وصف الوظيفة مكتوب (لا يُقبل فارغاً قبل الاختبار)');
  soft((m.description_en || '').length > 20, 'وصف إنجليزي مكتوب — الجمهور عالمي');
  say(m.status !== 'approved' || !!m.approved_version, `معتمد بلا رقم إصدار مثبت (${m.approved_version})`);

}

export function checkContent(ctx) {
  const { dir, m, a, P, has, text, say, soft, corpus, demo } = ctx;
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


}

export function checkClaims(ctx) {
  const { dir, m, a, P, has, text, say, soft, corpus, demo } = ctx;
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
      say(!/direction\s*:\s*(rtl|ltr)\s*;/i.test(c) || /tb-allow:/.test(c), `${f.path}: لا تثبيت اتجاه يدوي (دع dir inherited)`);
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

}
