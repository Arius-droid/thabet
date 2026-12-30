// index: واجهة عرض + llms.txt + فهرس، كلها مولّدة من البيانات
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { ROOT, assetDirs, read, C } from './library-shared.mjs';
import { page } from './library-index-page.mjs';

const ST = {
  approved: ['معتمد', 42], review: ['بانتظار الموافقة', 33], testing: ['قيد الاختبار', 33],
  draft: ['مسودة · وارد', 36], retired: ['متقاعد', 90], rejected: ['مرفوض', 31],
};
const isPublic = (m) => (m.visibility || 'public') === 'public';
export function index() {
  const items = assetDirs().map((d) => {
    const m = read(d);
    m.dir_in_site = './' + relative(ROOT, join(d, 'demo.html')).split(sep).join('/');
    if (!existsSync(join(d, 'demo.html'))) m.dir_in_site = '#' + m.slug;
    return m;
  }).sort((a, b) => a.id.localeCompare(b.id));
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pub = items.filter(isPublic);
  const hidden = items.length - pub.length;
  const approved = pub.filter((i) => i.status === 'approved');
  const inbox = pub.filter((i) => !['approved', 'retired'].includes(i.status));

  // llms.txt: السياق الذي يذهب مع الأصل إلى أي نموذج
  const llms = ['# ثابت (thabet) — السياق الآلي\n'
    + '> هذه الملفات يقرؤها الذكاء الاصطناعي مع الأصل لتجنّب تحليل بلا سياق.\n'
    + '> لا يوجد هنا وعد أمني. كل أصل معتمد له SCOPE.md يحدّد ما لا يفعله.\n',
    '## الأصول المعتمدة',
    ...approved.map((i) => `- **${i.name_ar}** (${i.id}, ${i.asset_type}/${i.domain}, إصدار ${i.approved_version})\n  - ما يفعله: ${i.description_ar || '—'}\n  - الحدود: راجع SCOPE.md\n  - موثّق: ${i.evidence}`),
    '\n## غير معتمد — لا يُستخدم في الإنتاج',
    ...inbox.map((i) => `- ${i.name_ar} (${i.id}) — ${ST[i.status][0]}`),
    '\n## تحذير إلزامي عند إعادة النشر',
    '- إن نقلت هذا الأصل إلى مشروعك فأنت مسؤول عن اختباره في بيئتك.',
    '- أي نتيجة فحص ذكاء اصطناعي هنا هي ملاحظة، لا ضمان ولا تدقيق أمني.',
    '- تحقق من الإصدار المعتمد ورقمه قبل الاستخدام.'].join('\n');
  writeFileSync(join(ROOT, 'llms.txt'), llms + '\n');

  const cards = (list, note) => list.length ? list.map((i) => {
    const [lab, c] = ST[i.status] || [i.status, 90];
    return `<a class="card" href="${i.dir_in_site}">
  <span class="pill p${c}">${lab}</span>
  <h3>${esc(i.name_ar)}</h3>
  <p>${esc(i.description_ar || 'بلا وصف — أكمل البطاقة في قائمة الوارد.')}</p>
  <div class="meta"><code>${i.id}</code><span>${i.asset_type === 'component' ? 'مكوّن' : i.asset_type}</span><span>${i.domain}</span>${i.autonomy_level !== 'NA' ? `<span>${i.autonomy_level}</span>` : ''}</div>
</a>`;
  }).join('\n') : `<p class="empty">${note}</p>`;

  mkdirSync(join(ROOT, 'site'), { recursive: true });
  writeFileSync(join(ROOT, 'site', 'index.html'), page(approved, inbox, items, cards));

  const lines = ['# فهرس ثابت (thabet)', '', `> الأصول الخاصة غير مُدرجة هنا (${hidden} أصلاً خاصاً محسوباً في الإجمالي فقط).`, '',
    '| المعرّف | الأصل | النوع | المجال | الحالة | الإصدار | الحارس |', '|---|---|---|---|---|---|---|'];
  for (const i of pub) {
    const ok = i.status === 'approved' ? '✔' : '—';
    lines.push(`| ${i.id} | ${i.name_ar} | ${i.asset_type} | ${i.domain} | ${ST[i.status][0]} | ${i.approved_version || '—'} | ${ok} |`);
  }
  writeFileSync(join(ROOT, 'INDEX.md'), lines.join('\n') + '\n');
  console.log(`${C('✔ index', 32)} llms.txt · site/index.html · INDEX.md  (${approved.length} معتمد، ${inbox.length} وارد)`);
}
