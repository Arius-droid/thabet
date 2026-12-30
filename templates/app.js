/* واجهة العرض — بلا اعتماديات. لا تتبّع افتراضياً؛ القياس اختياري ومعلن. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const UI = {
    ar: { tag: 'أصول موثّقة بحدودها، لا بوعود', sub: 'كل أصل يأتي بملف حدود يوضّح ما <b>لا</b> يفعله، وسجل أدلة يوضّح ما اختُبر فعلاً. الخانة الفارغة تعني «غير مُختبَر» — لا نُزيّفها.',
      copy: 'نسخ', copied: 'نُسخ ✓', files: 'الملفات', limits: 'حدود الاستخدام', evidence: 'ما اختُبر', demo: 'جرّبه', code: 'الكود',
      approved: 'معتمد', notapproved: 'غير معتمد', search: 'ابحث بالاسم أو الوظيفة…', all: 'الكل',
      trust: 'لماذا تثق بهذا؟', trustBody: 'لأننا لا نقول «آمن». نقول ما قِسناه فقط، ونكتب ما لم نقه. الفحوص جزء من المستودع: <code>node scripts/verify.mjs</code>.',
      aiNote: 'هذا الزر ينسخ الكود + ملف الحدود معاً، فيذهب السياق مع الأصل إلى أي نموذج.', aiBtn: 'نسخ الكود مع حدوده', lang: 'English',
      empty: 'لا أصل مطابق.', noWarranty: 'بلا ضمان · رخصة MIT · اختبار الدمج في بيئتك مسؤوليتك',
      notaudited: 'لا يُعدّ أي فحص هنا تدقيقاً أمنياً. الخانات الفارغة في سجل الأدلة معناها: لم يُختبَر.',
      untested: 'غير مُختبَر', browsers: 'مصفوفة المتصفحات', author: 'أنتجه', reviewer: 'اعتمده', none: 'لا أحد بعد',
      showN: (a, b) => `${a} من ${b} أصلاً`, filterLevel: 'المستوى', filterDomain: 'المجال', closeHint: 'Esc للإغلاق',
      copiedToast: 'نُسخت {n} نسخة — جرّبها في مشروعك وأخبرنا أين تعطّلت' },
    en: { tag: 'Assets documented by their limits', sub: 'Every asset ships a SCOPE file stating what it does <b>not</b> do, and an evidence log stating what was actually tested. An empty cell means NOT TESTED — we never fake it.',
      copy: 'Copy', copied: 'Copied ✓', files: 'Files', limits: 'Limits', evidence: 'What was tested', demo: 'Live demo', code: 'Code',
      approved: 'Approved', notapproved: 'Unapproved', search: 'Search by name or job…', all: 'All',
      trust: 'Why trust this?', trustBody: 'Because we never say “secure”. We state only what we measured, and record what we did not. Checks live in the repo: <code>node scripts/verify.mjs</code>.',
      aiNote: 'This button copies the code together with its SCOPE file, so context travels with it to any model.', aiBtn: 'Copy code + limits', lang: 'العربية',
      empty: 'No matching asset.', noWarranty: 'No warranty · MIT · test the integration in your own environment',
      notaudited: 'Nothing here is a security audit. Blank cells in the evidence log mean: not tested.',
      untested: 'not tested', browsers: 'Browser matrix', author: 'Authored by', reviewer: 'Approved by', none: 'nobody yet',
      showN: (a, b) => `${a} of ${b} assets`, filterLevel: 'Level', filterDomain: 'Domain', closeHint: 'Esc to close',
      copiedToast: 'Copied — try it in your project and tell us where it broke' },
  };
  const STATUS = {
    approved: ['ok'], review: ['warn'], testing: ['warn'], draft: ['acc'], retired: [''], rejected: ['bad'],
  };
  const DATA_URL = 'data.json';
  let DATA = [], lang = 'localStorage' in window ? (localStorage.getItem('tb-lang') || 'ar') : 'ar';
  let t = UI.ar, openSlug = null, lastFocus = null;

  const store = typeof Plausible === 'function' ? (n, p) => Plausible(n, p)
    : (window.tbAnalytics && window.tbAnalytics.endpoint) ? (n, p) => {
      const q = new URLSearchParams({ name: n, ...p });
      (navigator.sendBeacon || ((u) => fetch(u, { keepalive: true })))(window.tbAnalytics.endpoint + '/event?' + q);
    } : null;

  const setLang = (l) => {
    lang = l; t = UI[l];
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i]').forEach((e) => { const k = e.dataset.i; if (t[k]) e.innerHTML = t[k]; });
    $$('[data-ph]').forEach((e) => { e.placeholder = t[e.dataset.ph] || ''; });
    try { localStorage.setItem('tb-lang', l); } catch {}
    $('#lang').textContent = t.lang;
    $('#q').placeholder = t.search;
    buildFilters(); render();
    if (openSlug) openModal(openSlug, false);
  };

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const badge = (txt, cls = '') => `<span class="b ${cls}">${txt}</span>`;
  const honesty = (a) => {
    // الحالة تُعرض كما هي: «غير معتمد» لا يُخفى لأنه قد يكون قيد الاختبار
    const s = STATUS[a.status]?.[0] ?? '';
    const label = a.human && a.status === 'approved' ? t.approved : t.notapproved;
    return [badge(a.id, 'id'), badge(label, s || 'warn'), badge(t.filterLevel + ': ' + a.level), badge(a.domain, 'acc'),
      a.version ? badge('v' + a.version, 'ok') : badge(t.untested, 'bad')];
  };

  function matches(a, q, lv, dm) {
    const hay = [a.name_ar, a.name_en, a.desc_ar, a.id, a.domain, a.type].join(' ').toLowerCase();
    return (!q || hay.includes(q)) && (lv === 'all' || a.level === lv) && (dm === 'all' || a.domain === dm);
  }

  function buildFilters() {
    const lv = $('#fLevel'), dm = $('#fDomain');
    if (!DATA.length) return;
    const opt = (v, l) => `<option value="${v}">${l}</option>`;
    lv.innerHTML = opt('all', t.filterLevel + ': ' + t.all) + [...new Set(DATA.map((a) => a.level))].map((v) => opt(v, v)).join('');
    dm.innerHTML = opt('all', t.filterDomain + ': ' + t.all) + [...new Set(DATA.map((a) => a.domain))].map((v) => opt(v, v)).join('');
    lv.value = lv.dataset.v || 'all'; dm.value = dm.dataset.v || 'all';
  }

  function render() {
    const q = $('#q').value.trim().toLowerCase(), lv = $('#fLevel').value, dm = $('#fDomain').value;
    lv && ($('#fLevel').dataset.v = lv); dm && ($('#fDomain').dataset.v = dm);
    const list = DATA.filter((a) => matches(a, q, lv, dm));
    $('#grid').innerHTML = list.map((a) => `
      <button class="card" data-slug="${a.slug}" aria-label="${esc(a.name_ar)}">
        <div class="badges">${honesty(a).join('')}</div>
        <h3>${esc(a.name_ar)}${lang === 'en' && a.name_en ? ' <span class="b">' + esc(a.name_en) + '</span>' : ''}</h3>
        <p>${esc(a.desc_ar || a.desc_en || '')}</p>
        <div class="badges">${a.files.map((f) => badge(f.name, 'id')).join('')}</div>
      </button>`).join('');
    $('#empty').hidden = list.length > 0;
    $('#countText').textContent = t.showN(list.length, DATA.length);
    $$('.card').forEach((c) => c.addEventListener('click', () => openModal(c.dataset.slug)));
  }

  /* النسخ: الحدث مقاس، لأن «معدل النسخ» معيار النجاح ولا يوفّره GitHub */
  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    if (store) store('copy_code', { props: { asset: openSlug || 'index', part: what, lang } });
    return true;
  }

  function tabDefs(a) {
    const tabs = [];
    if (a.demo) tabs.push(['demo', t.demo, () => `<p class="hint">${t.demo} — ${esc(a.demo || a.path)}</p><iframe class="frame" title="${esc(a.name_ar)}" src="${a.path}/demo.html" loading="lazy"></iframe>`]);
    tabs.push(['code', t.code, () => a.files.map((f) => `
      <div class="fileHead"><b>${esc(f.name)}</b>
        <span class="badges">${badge(f.lines + ' سطر')}${badge((f.size / 1024).toFixed(1) + ' KB')}</span>
        <button class="btn" data-copy="${esc(f.name)}">${t.copy}</button></div>
      <pre><code>${esc(a.code[f.name] || '')}</code></pre>`).join('')]);
    if (a.scope) tabs.push(['scope', t.limits, () => a.scope]);
    if (a.evidence) tabs.push(['evid', t.evidence, () => a.evidence]);
    if (a.readme) tabs.push(['readme', t.files, () => a.readme]);
    return tabs;
  }

  function openModal(slug, focus = true) {
    const a = DATA.find((x) => x.slug === slug); if (!a) return;
    openSlug = slug;
    if (focus) lastFocus = document.activeElement;
    $('#mTitle').textContent = lang === 'en' && a.name_en ? a.name_en : a.name_ar;
    $('#mMeta').innerHTML = honesty(a).join('') + badge(t.author + ': ' + a.author) + badge(t.reviewer + ': ' + (a.reviewer || t.none));
    const tabs = tabDefs(a);
    $('#mTabs').innerHTML = tabs.map(([id, label], i) =>
      `<button class="tab" role="tab" id="tb-${id}" aria-controls="tp-${id}" aria-selected="${i === 0}">${label}</button>`).join('');
    const show = (i) => {
      $$('#mTabs .tab').forEach((b, j) => b.setAttribute('aria-selected', String(i === j)));
      $('#mBody').innerHTML = tabs[i][2]();
      $$('[data-copy]', $('#mBody')).forEach((b) => b.addEventListener('click', async () => {
        await copy(a.code[b.dataset.copy] || '', b.dataset.copy);
        b.textContent = t.copied; setTimeout(() => { b.textContent = t.copy; }, 1600);
      }));
    };
    $$('#mTabs .tab').forEach((b, i) => b.addEventListener('click', () => show(i)));
    show(0);
    $('#copyCtx').onclick = async () => {
      await copy(a.contextText, 'code+scope');
      $('#copyCtx').textContent = t.copied;
      setTimeout(() => { $('#copyCtx').textContent = t.aiBtn; }, 1800);
      if (store) store('copy_with_scope', { props: { asset: a.slug } });
    };
    $('#modal').hidden = false;
    document.body.style.overflow = 'hidden';
    (focus ? $('#close') : null)?.focus();
  }
  const closeModal = () => { $('#modal').hidden = true; openSlug = null; document.body.style.overflow = ''; lastFocus?.focus(); };

  async function boot() {
    try { DATA = window.TB_DATA && window.TB_DATA.length ? window.TB_DATA : await (await fetch(DATA_URL)).json(); }
    catch { $('#grid').innerHTML = '<p class="empty">' + 'تعذّر تحميل data.json — شغّل الموقع عبر خادم ملفات (python3 -m http.server) لا بفتحه كملف محلي.' + '</p>'; return; }
    buildFilters();
    $('#lang').addEventListener('click', () => setLang(lang === 'ar' ? 'en' : 'ar'));
    $('#q').addEventListener('input', render);
    $('#fLevel').addEventListener('change', render);
    $('#fDomain').addEventListener('change', render);
    $('#close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
      if (e.key === '/' && document.activeElement !== $('#q')) { e.preventDefault(); $('#q').focus(); }
    });
    setLang(lang);
    if (store) store('library_view', { props: { assets: DATA.length, lang } });
  }
  boot();
})();
