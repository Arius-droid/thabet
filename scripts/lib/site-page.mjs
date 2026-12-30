// قالب index.html — مستخرج حرفياً من site.mjs
export const page = (approved, total) => `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ثابت · thabet — أصول موثّقة بحدودها</title>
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
</body></html>`;
