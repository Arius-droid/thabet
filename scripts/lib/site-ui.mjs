// قاموس لغة الواجهة — مستخرج حرفياً من site.mjs
/* ── لغة الواجهة: عربي افتراضياً، إنجليزية بزر (الجمهوران معاً) ───────────── */
export const UI = {
  ar: { tag: 'أصول موثّقة بحدودها، لا بوعود', sub: 'كل أصل يأتي بملف حدود يوضّح ما <b>لا</b> يفعله، وسجل أدلة يوضّح ما اختُبر فعلاً. الخانة الفارغة تعني «غير مُختبَر» — لا نُزيّفها.',
    copy: 'نسخ', copied: 'نُسخ', files: 'الملفات', limits: 'حدود الاستخدام', evidence: 'ما اختُبر فعلاً', demo: 'جرّبه هنا',
    approved: 'معتمد', notapproved: 'غير معتمد', search: 'ابحث بالاسم أو الوظيفة…', all: 'الكل',
    trust: 'لماذا تثق بهذا؟', trustBody: 'لأننا لا نقول «آمن». نقول فقط ما استطعنا قياسه، ونكتب ما لم نقيسه. الفحوص جزء من المستودع: <code>node scripts/verify.mjs</code>.',
    aiNote: 'خذ هذا الملف مع الكود إلى أي نموذج', aiBtn: 'نسخ السياق الكامل', lang: 'English',
    measured: 'مقيس', unmeasured: 'غير مُثبَت', level: 'مستوى الاستقلالية', status: 'الحالة', domain: 'المجال',
    empty: 'لا أصل مطابق.', useTitle: 'كيف تستخدمه', integrate: 'الدمج في 3 خطوات',
    noWarranty: 'بلا ضمان · رخصة MIT · اختبار الدمج في بيئتك مسؤوليتك',
    notaudited: 'لا يُعدّ أي فحص هنا تدقيقاً أمنياً.' },
  en: { tag: 'Assets documented by their limits', sub: 'Every asset ships a SCOPE file stating what it does <b>not</b> do, and an evidence log stating what was actually tested. An empty cell means NOT TESTED — we do not fake it.',
    copy: 'Copy', copied: 'Copied', files: 'Files', limits: 'Usage limits', evidence: 'What was tested', demo: 'Try it live',
    approved: 'Approved', notapproved: 'Unapproved', search: 'Search by name or job…', all: 'All',
    trust: 'Why trust this?', trustBody: 'Because we never say “secure”. We state only what we measured, and we record what we did not. Checks live in the repo: <code>node scripts/verify.mjs</code>.',
    aiNote: 'Send this file with the code to any model', aiBtn: 'Copy full context', lang: 'العربية',
    measured: 'Measured', unmeasured: 'Unproven', level: 'Autonomy', status: 'Status', domain: 'Domain',
    empty: 'No matching asset.', useTitle: 'How to use', integrate: 'Integrate in 3 steps',
    noWarranty: 'No warranty · MIT · test the integration in your own environment',
    notaudited: 'Nothing here constitutes a security audit.' },
};
export const LEVEL = { L0: 'L0 · no JS', L1: 'L1 · one JS file', L2: 'L2 · needs context', NA: 'text asset' };
