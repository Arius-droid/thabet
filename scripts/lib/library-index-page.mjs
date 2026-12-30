// قالب صفحة الفهرس المولّدة — مستخرج من index() لإبقاء كل وحدة تحت حد الرفع
export const page = (approved, inbox, items, cards) => `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>مكتبة الأصول — أصول موثّقة، مختبرة، محدودة صراحة</title>
<style>
:root{--bg:#0f1115;--fg:#e7e9ee;--mu:#98a1b3;--ln:#232833;--cd:#161a22;--ac:#5b8cff}
@media (prefers-color-scheme:light){:root{--bg:#f7f8fa;--fg:#14171d;--mu:#5b6472;--ln:#e3e6ec;--cd:#fff;--ac:#2f5fd0}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.75 system-ui,"Segoe UI",Tahoma,sans-serif}
main{max-width:1120px;margin:0 auto;padding:clamp(20px,4vw,52px)}
h1{font-size:clamp(28px,4.4vw,44px);line-height:1.25;margin:0 0 10px}
.sub{color:var(--mu);max-width:66ch;margin:0 0 26px}
.rule{border:0;border-top:1px solid var(--ln);margin:34px 0}
h2{font-size:22px;margin:0 0 4px}
.h2n{color:var(--mu);font-size:15px;margin:0 0 18px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))}
.card{display:flex;flex-direction:column;gap:8px;padding:18px;background:var(--cd);border:1px solid var(--ln);border-radius:14px;color:inherit;text-decoration:none;transition:transform .16s ease,border-color .16s ease}
.card:hover{border-color:var(--ac);transform:translateY(-2px)}
.card h3{margin:0;font-size:17px;line-height:1.5}
.card p{margin:0;color:var(--mu);font-size:14px;flex:1}
.meta{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;color:var(--mu)}
.meta span,.meta code{border:1px solid var(--ln);border-radius:999px;padding:2px 9px}
.meta code{font-family:ui-monospace,monospace}
.pill{align-self:flex-start;font-size:12px;border-radius:999px;padding:2px 10px;border:1px solid var(--ln);color:var(--mu)}
.p42{color:#22c55e}.p33{color:#e0a63a}.p36{color:#6aa4ff}.p90{opacity:.6}.p31{color:#f87171}
.empty{color:var(--mu);border:1px dashed var(--ln);border-radius:12px;padding:22px;margin:0}
.stats{display:flex;flex-wrap:wrap;gap:22px;margin:22px 0 0;padding:0;list-style:none}
.stats b{display:block;font-size:26px}
.stats span{color:var(--mu);font-size:13px}
.note{background:var(--cd);border:1px solid var(--ln);border-inline-start:3px solid var(--ac);border-radius:12px;padding:16px 18px;color:var(--mu);font-size:15px}
footer{color:var(--mu);font-size:13px;padding:26px 0 40px;text-align:center}
@media (prefers-reduced-motion:reduce){.card{transition:none}.card:hover{transform:none}}
</style></head><body><main>
<h1>مكتبة الأصول</h1>
<p class="sub">أوامر ومكوّنات واجهة في نظام واحد: لكل أصل <b>إصدار مثبّت ببصمته</b>، و<b>حدود مكتوبة صراحة</b>، و<b>دليل اختبار حقيقي</b>، و<b>اعتماد بشري</b>. لا شيء هنا يُسمّى «آمناً» لأن نموذجاً لغوياً لم يعترض عليه.</p>
<ul class="stats">
<li><b>${approved.length}</b><span>معتمد وجاهز</span></li>
<li><b>${inbox.length}</b><span>في قائمة الوارد</span></li>
<li><b>${items.length}</b><span>إجمالي الأصول</span></li>
</ul>
<hr class="rule">
<h2>معتمد</h2><p class="h2n">يمكنك استخدامه كما هو — بعد اختبارك في بيئتك.</p>
<div class="grid">${cards(approved, 'لا أصل معتمد بعد. الاعتماد قرار بشري، وليس نتيجة فحص آلي.')}</div>
<h2 style="margin-top:34px">قائمة الوارد — غير معتمد</h2><p class="h2n">محفوظ ومصنّف مبدئياً، ولا يصلح للإنتاج قبل اجتيازه الحارس وموافقتك.</p>
<div class="grid">${cards(inbox, 'لا شيء معلّقاً.')}</div>
<hr class="rule">
<p class="note"><b>لماذا لا يوجد وعد «بلا ثغرات»؟</b> لأن الفحص اللغوي لا يثبت الأمان، ولأن الوعد الذي ينكسر في أول دمج يهدم المكتبة كلها. نعِد بما نستطيع إثباته: يعمل بلا تثبيت، لا يلوّث مشروعك، صحيح في الاتجاهين، موثّق الحدود، قابل للتصدير.</p>
<footer>${items.length} أصلاً · واجهة مولّدة من <code>manifest.json</code> · ${new Date().toISOString().slice(0, 10)}</footer>
</main></body></html>`;
