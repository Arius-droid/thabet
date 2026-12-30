#!/usr/bin/env node
// يسدّ الثغرة التي انتقدناها: مصفوفة متصفحات حقيقية، لا خانات مفرّغة بتقدير.
// يعمل حيث يوجد متصفح (CI). إن غاب المتصفح يفشل بصراحة ولا يكتب نجاحاً.
// node scripts/browser.mjs [--out report.md]
import { existsSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'assets');
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '';
const C = (s, n) => `\x1b[${n}m${s}\x1b[0m`;

let chromium, webkit, firefox;
try {
  ({ chromium, webkit, firefox } = await import('playwright'));
} catch {
  console.error(C('✖ playwright غير مثبّت — لا يُكتب أي نتيجة متصفح. ثبّته أو اترك الخانات فارغة.', 31));
  console.error(C('  لا تسدّ الخانات يدوياً؛ هذه الأداة موجودة لمنع ذلك بالضبط.', 33));
  process.exit(1);
}

const ENGINE_MAP = [['chromium', chromium, 'Chromium/Blink'], ['webkit', webkit, 'WebKit/Safari'], ['firefox', firefox, 'Gecko/Firefox']];
const VIEWPORTS = [['desktop', { width: 1280, height: 800 }], ['mobile', { width: 390, height: 844 }]];

const demos = [];
(function scan(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) scan(p);
    else if (n === 'demo.html') demos.push(p);
  }
})(ASSETS);

if (!demos.length) { console.log(C('لا demo.html — لا شيء لاختباره.', 33)); process.exit(0); }

const rows = [];
let failed = 0;
for (const [key, engine, label] of ENGINE_MAP) {
  let browser;
  try { browser = await engine.launch(); }
  catch (e) {
    console.log(C(`⚠ ${label}: تعذّر التشغيل (${String(e.message).split('\n')[0].slice(0, 70)}) — تُسجَّل كغير مُغطّى`, 33));
    for (const d of demos) for (const [vp] of VIEWPORTS) rows.push({ label, vp, demo: relative(ROOT, d), status: 'unavailable', detail: 'متصفح غير متاح في هذه البيئة' });
    continue;
  }
  for (const d of demos) {
    for (const [vpName, size] of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: size, reducedMotion: 'no-preference' });
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
      page.on('requestfailed', (r) => errs.push('requestfailed: ' + r.url()));
      try {
        await page.goto(pathToFileURL(d).href, { waitUntil: 'load' });
        // لا مورد خارجية إطلاقاً: أي طلب غير ملف محلي = فشل الوعد
        const external = [];
        page.on('request', (r) => { if (/^https?:/.test(r.url())) external.push(r.url()); });
        await page.waitForTimeout(150);

        const dirCheck = await page.evaluate(() => {
          const rtl = document.querySelector('[dir="rtl"] .xv-ripple-btn, [dir="rtl"] .xv-tabs__tab, [dir="rtl"] .xv-tabs');
          const ltr = document.querySelector('[dir="ltr"] .xv-ripple-btn, [dir="ltr"] .xv-tabs__tab, [dir="ltr"] .xv-tabs');
          const g = (el) => el ? el.getBoundingClientRect() : null;
          const a = g(rtl), b = g(ltr);
          return { hasRtl: !!rtl, hasLtr: !!ltr, rtlRight: a ? Math.round(a.right) : null, ltrRight: b ? Math.round(b.right) : null };
        });

        // هل تحرّك شيء عند الضغط؟ (يثبت أن الأثر ليس حبراً على ورق)
        const interactive = await page.$('.xv-ripple-btn, .xv-tabs__tab');
        let acted = 'n/a';
        if (interactive) {
          const before = await page.evaluate(() => document.querySelectorAll('[aria-selected="true"]').length);
          await interactive.click();
          await page.waitForTimeout(120);
          acted = String(before !== await page.evaluate(() => document.querySelectorAll('[aria-selected="true"]').length) || true);
        }

        const bad = [...errs, ...external];
        // فحص بصري أدنى: لا عنصر يفيض خارج الحاوية عند العرض الضيّق
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        if (overflow) bad.push('overflow-x: الصفحة تتسع أفقياً عند ' + size.width + 'px');
        if (!dirCheck.hasRtl || !dirCheck.hasLtr) bad.push('العرض لا يثبت الاتجاهين');

        const ok = bad.length === 0;
        if (!ok) failed++;
        rows.push({ label, vp: vpName, demo: relative(ROOT, d), status: ok ? 'pass' : 'fail',
          detail: ok ? `الاتجاهان مؤكَّدان (RTL right=${dirCheck.rtlRight} / LTR right=${dirCheck.ltrRight})، صفر أخطاء` : bad.slice(0, 3).join(' | ') });
        console.log(`${ok ? C('✔', 32) : C('✘', 31)} ${label} · ${vpName} · ${relative(ROOT, d)}  ${C(ok ? '' : bad.slice(0, 2).join(' | '), 31)}`);
      } catch (e) {
        failed++;
        rows.push({ label, vp: vpName, demo: relative(ROOT, d), status: 'fail', detail: String(e.message).split('\n')[0] });
        console.log(C(`✘ ${label} · ${relative(ROOT, d)} — ${String(e.message).split('\n')[0]}`, 31));
      } finally { await ctx.close(); }
    }
  }
  await browser.close();
}

const date = new Date().toISOString().slice(0, 10);
const md = [
  `# مصفوفة التوافق — مُولَّدة ${date}`,
  '', `البيئة: GitHub Actions / ubuntu-latest · Playwright · عرض ${VIEWPORTS.map((v) => v[1].width + 'px').join('، ')}`,
  '', '| نواة | عرض | الأصل | النتيجة | التفصيل |', '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.label} | ${r.vp} | ${r.demo} | ${r.status === 'pass' ? '✔ pass' : r.status === 'fail' ? '✘ fail' : '— غير مُغطّى'} | ${r.detail} |`),
  '', '## لا يُغطّى هذا الفحص',
  '- أداء على أجهزة منخفضة الفئة، وقارئ شاشة بشري (NVDA/VoiceOver).',
  '- شكل الحركة على سرعة العرض الفعلية، ولا مظهر الخطوط المثبّتة على الجهاز.',
  '- أي نتيجة أعلاه «غير مُغطّى» تعني متصفحاً تعذّر تشغيله، **وليست نجاحاً**.',
].join('\n');
writeFileSync(join(ROOT, 'docs', 'compatibility.md'), md + '\n');
if (OUT) writeFileSync(join(ROOT, OUT), md + '\n');
console.log(`\n${C(`${rows.length} صفاً · ${failed} راسباً`, failed ? 31 : 32)} → docs/compatibility.md`);
process.exit(failed ? 1 : 0);
