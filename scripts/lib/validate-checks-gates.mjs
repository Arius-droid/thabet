// checkGates — مرحلة من فحص validateAsset (مستخرجة حرفياً من validate.mjs)
import { ROOT, physicalProps, TYPES, AUTONOMY, STATUS, RISK, DOMAINS, SHA, BANNED, SECRET, sha256, walk } from './validate-shared.mjs';
import { join, relative, sep } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';

export function checkGates(ctx) {
  const { dir, m, a, P, has, text, say, soft, corpus, demo } = ctx;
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
  // الخاص لا يتسرّب إلى أي مخرَج عام
  if ((m.visibility || 'public') === 'private') {
    say(m.status !== 'approved' || !!m.private_note, 'private: الأصل الخاص لا يظهر في الواجهة العامة (يتطلب ملاحظة خاصة أو عدم اعتماد)');
    say(!m.public_url, 'private: لا رابط عام مسجَّل');
    say(m.claims.public_docs !== true, 'private: لا وعود لجمهور عام على أصل خاص');
  }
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
}
