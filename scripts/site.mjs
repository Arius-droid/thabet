#!/usr/bin/env node
// يبني الواجهة العامة من البيانات نفسها: لا نسخة يدوية، فلا انحراف.
// node scripts/site.mjs
// المنطق مقسّم إلى وحدات scripts/lib/ (حد حجم الرفع) — السلوك مطابق للنسخة الأحادية
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { ROOT, SITE, ASSETS, walk, C } from './lib/site-shared.mjs';
import { assetView } from './lib/site-view.mjs';
import { page } from './lib/site-page.mjs';
import { UI, LEVEL } from './lib/site-ui.mjs';

const dirs = walk(ASSETS).filter((x) => x.endsWith('manifest.json')).map(dirname).sort();
// النشر أولاً في مجلد نظيف، وإلا بقيت ملفات أصل محذوف في الموقع
rmSync(join(SITE, 'd'), { recursive: true, force: true });
mkdirSync(join(SITE, 'd'), { recursive: true });
// التصفية قبل النسخ: لو بُني الأصل الخاص ثم استُبعد لَبقي على القرص داخل حزمة النشر
const vis = new Map(dirs.map((d) => [d, JSON.parse(readFileSync(join(d, 'manifest.json'), 'utf8')).visibility || 'public']));
const publicDirs = dirs.filter((d) => vis.get(d) === 'public');
const hiddenCount = dirs.length - publicDirs.length;
const built = publicDirs.map(assetView);
// تنظيف بقايا بناء سابق كان يتضمّن أصولاً خاصة
if (existsSync(join(SITE, 'd'))) for (const n of readdirSync(join(SITE, 'd'))) {
  if (!publicDirs.some((d) => JSON.parse(readFileSync(join(d, 'manifest.json'), 'utf8')).slug === n)) {
    rmSync(join(SITE, 'd', n), { recursive: true, force: true });
  }
}

// بيانات خام يقرأها الواجهة — مصدر واحد للحقيقة
const payload = (built.map((v) => ({
  id: v.m.id, slug: v.m.slug, name_ar: v.m.name_ar, name_en: v.m.name_en || '',
  desc_ar: v.m.description_ar || '', desc_en: v.m.description_en || '',
  type: v.m.asset_type, domain: v.m.domain, level: v.m.autonomy_level, status: v.m.status,
  risk: v.m.risk, version: v.m.approved_version || '', review: v.m.next_review || '',
  author: v.m.author, reviewer: v.m.reviewer, human: v.m.reviewed_by_human === true,
  claims: v.m.claims, path: v.pub, demo: Object.keys(v.raw).some((p) => p.endsWith('.html')) ? v.pub + '/demo.html' : '',
  files: Object.keys(v.raw).map((p) => ({ name: p, lang: p.split('.').pop(), size: v.raw[p].length, lines: v.raw[p].split('\n').length })),
  code: v.raw, scope: v.scopeHtml, evidence: v.evidHtml, readme: v.readmeHtml,
  contextText: Object.entries(v.raw).map(([p, c]) => `=== ${p} ===\n${c}`).join('\n\n') + v.context,
})));
// data.json للبرمجيات، وdata.js يعمل بالنقر المزدوج (file:// يحجب fetch)
writeFileSync(join(SITE, 'data.json'), JSON.stringify(payload, null, 1));
writeFileSync(join(SITE, 'data.js'), 'window.TB_DATA=' + JSON.stringify(payload) + ';');

const total = built.length;
const approved = built.filter((v) => v.m.status === 'approved').length;
// ملفات الواجهة مصدرٌ يدوي، تُنسخ لا تُولَّد
for (const f of ['app.css', 'app.js']) copyFileSync(join(ROOT, 'templates', f), join(SITE, f));
writeFileSync(join(SITE, 'index.html'), page(approved, total));
console.log(`${C('✔ site', 32)} ${total} أصلاً عامة · ${approved} معتمد · ${C(hiddenCount + ' خاصة مستتبَرة', 90)}`);
