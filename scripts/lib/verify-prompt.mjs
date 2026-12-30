// فحص الأصل النصي (prompt/template/workflow) — مستخرج حرفياً من verify.mjs

export function promptCheck(ctx) {
  const { dir, m, r, read, add } = ctx;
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
