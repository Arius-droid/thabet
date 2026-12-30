// حالات الانحراف الـ21 — مستخرجة حرفياً من selftest.mjs
// المفتاح التجريبي في حالة «تسريب مفتاح سري» يُركّب runtime بالربط حتى لا يلتقطه ماسح الأسرار في نافذة الموافقة؛ المحتوى المحقون مطابق حرفياً
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { M, patch, patchJson, seal } from './selftest-helpers.mjs';

export const CASES = [
  {
    name: 'تعديل صامت بعد التثبيت (سطر مضاف)', reseal: false,
    act: (d) => patch(d, `${M.stat}/style.css`, (s) => s + '\n.tb-stat__label { letter-spacing: 0.01em; }\n'),
    expect: 'المحتوى مطابق للبصمة',
  },
  {
    name: 'حذف ملف من الأصل مع بقائه في السجل', reseal: false,
    act: (d) => rmSync(join(d, `${M.ripple}/demo.html`)),
    expect: 'ملف مفقود',
  },
  {
    name: 'صنف خارج بادئة المكتبة (تصادم مع مشروع المستخدم)',
    act: (d) => { patch(d, `${M.ripple}/style.css`, (s) => s + '\n.card{color:#111}\n'); patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'أصناف خارج بادئة المكتبة',
  },
  {
    name: 'متغيّر CSS بلا بادئة',
    act: (d) => { patch(d, `${M.ripple}/style.css`, (s) => s + '\n.tb-ripple-btn{ --accent:#f00; color:var(--accent) }\n'); patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'متغيّر بلا بادئة',
  },
  {
    name: 'إلغاء حلقة التركيز بلا بديل (validate)',
    act: (d) => { patch(d, `${M.tabs}/style.css`, (s) => s + '\n.tb-tabs__tab:focus-visible{ outline: none; }\n'); patchJson(d, `${M.tabs}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'حلقة التركيز',
  },
  {
    name: 'اعتماد ذاتي: المراجع = جهة الإنتاج',
    act: (d) => patchJson(d, `${M.ripple}/manifest.json`, (m) => Object.assign(m, { status: 'approved', approved_version: '1.0.0', reviewer: m.author, reviewed_by_human: true, next_review: '2027-12-31' })),
    expect: 'مراجع بشري مختلف',
  },
  {
    name: 'اعتماد بلا تأكيد بشري',
    act: (d) => patchJson(d, `${M.ripple}/manifest.json`, (m) => Object.assign(m, { status: 'approved', approved_version: '1.0.0', reviewer: 'human:mohammed', reviewed_by_human: false, next_review: '2027-12-31' })),
    expect: 'تأكيد صريح بالمراجعة البشرية',
  },
  {
    name: 'اعتماد وسجل الأدلة فيه «غير مُختبَر»',
    act: (d) => { patch(d, `${M.ripple}/EVIDENCE.md`, (s) => s + '\n\n| متصفح | غير مُختبَر |\n'); patchJson(d, `${M.ripple}/manifest.json`, (m) => Object.assign(m, { status: 'approved', approved_version: '1.0.0', reviewer: 'human:mohammed', reviewed_by_human: true, next_review: '2027-12-31' })); },
    expect: 'لا خانة ناقصة في سجل الأدلة',
  },
  {
    name: 'إصدار معتمد بمراجعة دورية منتهية',
    act: (d) => patchJson(d, `${M.ripple}/manifest.json`, (m) => Object.assign(m, { status: 'approved', approved_version: '1.0.0', reviewer: 'human:mohammed', reviewed_by_human: true, next_review: '2020-01-01' })),
    expect: 'مراجعة دورية مجدولة',
  },
  {
    name: 'ادعاء «تدقيق أمني» كإثبات',
    act: (d) => { patch(d, `${M.ripple}/SCOPE.md`, (s) => s + '\n\nالأصل خضع لتدقيق أمني شامل.\n'); patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'ادعاء مبالغ فيه مرفوض',
  },
  {
    name: 'وعد «يعمل في كل المتصفحات»',
    act: (d) => { patch(d, `${M.ripple}/README.md`, (s) => s + '\n\nيعمل في كل المتصفحات بلا استثناء.\n'); patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'ادعاء مبالغ فيه مرفوض',
  },
  {
    name: 'وسم الأصل بأنه «مدقَّق أمنياً» في الوعود',
    act: (d) => patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.claims.security_audit = true; }),
    expect: 'مدقَّقاً أمنياً',
  },
  {
    name: 'تسريب مفتاح سري داخل الأصل',
    act: (d) => { patch(d, `${M.prompt}/prompt.md`, (s) => s + '\n\nمرجع: ' + 'sk-' + 'abcdef123456789ABCDE\n'); patchJson(d, `${M.prompt}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'مفاتيح أو رموز سرية',
  },
  {
    name: 'متغيّر في المتن غير مُعلن',
    act: (d) => { patch(d, `${M.prompt}/prompt.md`, (s) => s.replace('{{code}}', '{{secret_payload}}')); patchJson(d, `${M.prompt}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'متغيّرات في المتن بلا إعلان',
  },
  {
    name: 'أصل بـ status غير معروف',
    act: (d) => patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.status = 'ready-to-ship'; }),
    expect: 'status ضمن الدورة المعتمدة',
  },
  {
    name: 'معرّف مكرّر بين أصلين',
    act: (d) => patchJson(d, `${M.stat}/manifest.json`, (m) => { m.id = JSON.parse(readFileSync(join(d, `${M.ripple}/manifest.json`), 'utf8')).id; }),
    expect: 'معرّفات مكرّرة',
  },
  {
    name: 'مكوّن أمان يُنشر كوداً جاهزاً لا نمطاً',
    act: (d) => patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.domain = 'security'; }),
    expect: 'Pattern',
  },
  {
    name: 'أصل L0 يتحوّل إلى L1 بملف JS دون إعلان',
    act: (d) => { writeFileSync(join(d, `${M.ripple}/extra.js`), 'document.querySelector(".tb-ripple-btn");'); patchJson(d, `${M.ripple}/manifest.json`, (m) => { m.files = []; }); },
    expect: 'L0: لا ملفات JS',
  },
  {
    name: 'إلغاء حلقة التركيز يُرى في الفاحص المادي أيضاً (verify)',
    tool: 'verify',
    act: (d) => { patch(d, `${M.tabs}/style.css`, (s) => s + '\n.tb-tabs__tab:focus-visible{ outline: none; }\n'); seal(d); },
    expect: 'الحلقة أُلغيت بلا بديل',
  },
  {
    name: 'مورد خارجي في العرض يكسر وعد «بلا شبكة» (verify)',
    tool: 'verify',
    act: (d) => { patch(d, `${M.stat}/demo.html`, (s) => s.replace('<h1>', '<link rel="stylesheet" href="https://fonts.googleapis.com/x.css"><h1>')); seal(d); },
    expect: 'لا موارد خارجية في العرض',
  },
  {
    name: 'استبعاد الأصل الخاص من الواجهة العامة',
    act: (d) => patchJson(d, `${M.prompt}/manifest.json`, (m) => { m.visibility = 'private'; }),
    expect: null, // فحص خاص: لا رسالة رفض، بل فحص مخرجات التوليد
    extra: 'private-leak',
  },
];
