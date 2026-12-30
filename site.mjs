#!/usr/bin/env node
// يبني الواجهة العامة من البيانات نفسها: لا نسخة يدوية، فلا انحراف.
// node scripts/site.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync, rmSync, cpSync, copyFileSync } from 'node:fs';
import { join, dirname, relative, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(ROOT, 'site');
const ASSETS = join(ROOT, 'assets');
const walk = (d) => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;

/* ── Markdown → HTML (مصغّر، بلا اعتماديات) ───────────────────────────────── */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
function md2html(src) {
  const lines = src.replace(/^---[\s\S]*?---\n/, '').split('\n');
  const out = []; let list = null, inCode = false, code = [], table = null;
  const flushList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const flushTable = () => {
    if (!table) return;
    const [head, ...rows] = table.filter((r) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(r));
    const cells = (r) => r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
    out.push('<table><thead><tr>' + cells(head).map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>'
      + rows.map((r) => '<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
    table = null;
  };
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, '');
    if (/^```/.test(l)) {
      if (inCode) { out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); code = []; inCode = false; }
      else { flushList(); flushTable(); inCode = true; }
      continue;
    }
    if (inCode) { code.push(raw); continue; }
    if (/^\s*\|.*\|/.test(l)) { flushList(); (table ||= []).push(l); continue; }
    flushTable();
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { flushList(); out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`); continue; }
    if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (list !== 'ul') { flushList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = l.match(/^\s*(\d+)\.\s+(.*)/))) { if (list !== 'ol') { flushList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[2])}</li>`); continue; }
    if (/^>\s?/.test(l)) { flushList(); out.push(`<blockquote>${inline(l.replace(/^>\s?/, ''))}</blockquote>`); continue; }
    if (!l.trim()) { flushList(); continue; }
    flushList(); out.push(`<p>${inline(l)}</p>`);
  }
  flushList(); flushTable();
  if (inCode && code.length) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
  return out.join('\n');
}

/* ── لغة الواجهة: عربي افتراضياً، إنجليزية بزر (الجمهوران معاً) ───────────── */
const UI = {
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
const LEVEL = { L0: 'L0 · no JS', L1: 'L1 · one JS file', L2: 'L2 · needs context', NA: 'text asset' };

function assetView(dir) {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  const pub = join(SITE, 'd', m.slug);
  mkdirSync(pub, { recursive: true });
  for (const rel of walk(dir).map((p) => relative(dir, p))) {
    if (rel === 'manifest.json') continue;
    const dest = join(pub, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(dir, rel), dest);
  }
  const shown = (m.files || []).map((f) => f.path).filter((p) => !['SCOPE.md', 'EVIDENCE.md', 'README.md'].includes(p));
  const codeFiles = shown.length ? shown : (m.files || []).map((f) => f.path);
  const raw = Object.fromEntries(codeFiles.map((p) => [p, readFileSync(join(dir, p), 'utf8')]));
  const context = ['SCOPE.md', 'README.md'].filter((f) => existsSync(join(dir, f)))
    .map((f) => `\n\n=== ${f} ===\n` + readFileSync(join(dir, f), 'utf8')).join('');
  return { m, pub: `d/${m.slug}`, raw, context,
    scopeHtml: existsSync(join(dir, 'SCOPE.md')) ? md2html(readFileSync(join(dir, 'SCOPE.md'), 'utf8')) : '',
    evidHtml: existsSync(join(dir, 'EVIDENCE.md')) ? md2html(readFileSync(join(dir, 'EVIDENCE.md'), 'utf8')) : '',
    readmeHtml: existsSync(join(dir, 'README.md')) ? md2html(readFileSync(join(dir, 'README.md'), 'utf8')) : '' };
}

const dirs = walk(ASSETS).filter((x) => x.endsWith('manifest.json')).map(dirname).sort();
// النشر أولاً في مجلد نظيف، وإلا بقيت ملفات أصل محذوف في الموقع
rmSync(join(SITE, 'd'), { recursive: true, force: true });
mkdirSync(join(SITE, 'd'), { recursive: true });
const built = dirs.map(assetView);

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
writeFileSync(join(SITE, 'data.js'), 'window.XV_DATA=' + JSON.stringify(payload) + ';');

const total = built.length;
const approved = built.filter((v) => v.m.status === 'approved').length;
writeFileSync(join(SITE, 'index.html'), `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>مكتبة الأصول — أصول موثّقة بحدودها</title>
<meta name="description" content="مكوّنات وأوامر موثّقة: كل أصل مع ملف حدود يوضّح ما لا يفعله، وسجل أدلة يوضّح ما اختُبر فعلاً.">
<link rel="stylesheet" href="app.css"><link rel="icon" href="data:,">
</head><body>
<header class="top">
  <div class="brand"><span class="mark">◈</span><b data-i="tag">أصول موثّقة بحدودها</b></div>
  <div class="tools">
    <input id="q" class="q" type="search" data-ph="search" placeholder="ابحث…" autocomplete="off">
    <select id="fLevel" class="sel" aria-label="مستوى الاستقلالية"></select>
    <select id="fDomain" class="sel" aria-label="المجال"></select>
    <button id="lang" class="btn ghost" data-i="lang">English</button>
  </div>
</header>

<main>
<p class="lede" data-i="sub"></p>
<div class="count"><span id="countText"></span> · ${approved} <span data-i="approved">معتمد</span> · ${total - approved} <span data-i="notapproved">غير معتمد</span></div>
<div id="grid" class="grid"></div>
<p id="empty" class="empty" hidden data-i="empty"></p>

<aside class="trust">
  <h2 data-i="trust"></h2><p data-i="trustBody"></p>
  <ul class="chips" id="chips"></ul>
  <p class="warn" data-i="notaudited"></p>
</aside>
</main>

<div id="modal" class="modal" hidden role="dialog" aria-modal="true" aria-labelledby="mTitle">
  <div class="sheet">
    <button id="close" class="btn ghost close" aria-label="إغلاق">✕</button>
    <header class="mHead"><h2 id="mTitle"></h2><div class="mMeta" id="mMeta"></div></header>
    <nav class="tabs" id="mTabs" role="tablist"></nav>
    <div class="mBody" id="mBody"></div>
    <footer class="mFoot">
      <button class="btn primary" id="copyCtx" data-i="aiBtn"></button>
      <span class="hint" data-i="aiNote"></span>
    </footer>
  </div>
</div>

<footer class="foot"><span data-i="noWarranty"></span> · <a href="../INDEX.md">INDEX</a> · <a href="../llms.txt">llms.txt</a></footer>
<script src="data.js"></script><script src="app.js"></script>
</body></html>`);
console.log(`${C('✔ site', 32)} ${total} أصلاً · ${approved} معتمد · ${SITE.replace(ROOT + '/', '')}/`);
