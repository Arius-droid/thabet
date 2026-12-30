# كيف ترفع المستودع بنفسك (خطوة بخطوة)

المجلد الذي فككته من `thabet-full.zip` **يحتوي تاريخ git ومكان الرفع مضبوطين مسبقاً** — لن تنشئ شيئاً من الصفر، ستدفع فقط.

> **ملاحظة 2026-12-30:** صارت على GitHub دفعات أحدث من الـzip. لذا **الخطوة 4 قد تطلب `git pull --rebase` أولاً** — هذا طبيعي وليس خطأً.

---

## الخطوة 1) هل git موجود عندك؟

**ويندوز:** اضغط `Win` ← اكتب `cmd` ← Enter.
**ماك:** اضغط `Cmd + Space` ← اكتب `Terminal` ← Enter.

اكتب الأمر ثم Enter:
```bash
git --version
```
- طلع مثل `git version 2.47.3` → **تمام**، انتقل للخطوة 2.
- طلع `command not found` / «ليس أمراً داخلياً» → git غير مثبّت. ثبّته:
  - **ويندوز:** «Git for Windows» من <https://git-scm.com/download/win> → التثبيت الافتراضي (Next ×5) → **أعد فتح النافذة**.
  - **ماك:** `xcode-select --install` ثم Enter واتركه ينتهي → **أعد فتح النافذة**.

---

## الخطوة 2) ادخل المجلد

اكتب `cd ` (سي دي ثم **مسافة**)، ثم **اسحب مجلد `asset-library` وأفلته داخل النافذة** ← سيُكتب مساره وحده. اضغط Enter.

تحقق:
```bash
git status
```
يجب أن ترى `On branch main`. وإن قال `not a git repository` فأنت في المجلد الخطأ.

---

## الخطوة 3) انظر أين سيُرفع

```bash
git remote -v
```
المفروض: `https://github.com/Arius-droid/thabet.git`
إن لم يظهر:
```bash
git remote add origin https://github.com/Arius-droid/thabet.git
```

---

## الخطوة 4) الرفع

```bash
git pull origin main --rebase   # لأن على GitHub دفعات أحدث
git push -u origin main
```

بعد ثوانٍ تطلب GitHub هوية. ثلاث حالات:

### أ — تفتح نافذة متصفح فيها تسجيل دخول (الأفضل)
هذا **Git Credential Manager**. اضغط «Sign in with a browser»، اختر حسابك، وافق. لا أرقام ولا نسخ.

### ب — يطلب `Username` و `Password`
- `Username` = `Arius-droid`
- `Password` = **ليس كلمة مرور حسابك** (لن تقبلها). تحتاج **رمز وصول**:
  1. <https://github.com/settings/personal-access-tokens/new>
  2. الاسم `thabet-push` · المدة **30 يوماً**.
  3. **Repository access** ← **Only select repositories** ← اختر `thabet`.
  4. **Permissions** ← **Contents** ← **Read and write**.
  5. احفظ ← انسخ النص الذي يبدأ بـ `github_pat_...` (يظهر مرة واحدة).
  6. الصقه عند `Password` (زر ماوس يمين، أو `Ctrl+V` — لا يظهر أثناء الكتابة، وهذا طبيعي).

> الرمز مفتاح لهذا المستودع. لا ترسله لأحد ولا تلصقه في ملف أو محادثة. إن تسرّب: احذفه (Revoke) وأنشئ غيره.

### ج — `rejected` / `non-fast-forward`
```bash
git pull origin main --rebase
git push -u origin main
```
وإن ظهر `CONFLICT` توقّف وأرسل نص الرسالة. **لا تستخدم `--force`** — يمحو الموجود على GitHub.

---

## الخطوة 5) تأكد أنه طلع

افتح <https://github.com/Arius-droid/thabet> ← يجب أن ترى `scripts/` · `assets/` · `docs/` · `standards/` · `templates/` · `.github/` · `package.json`.

ثم داخل `asset-library`:
```bash
npm run check
npm test
```
- `npm: command not found` → ثبّت Node.js LTS من <https://nodejs.org> ← **أعد فتح النافذة**.
- المفروض: `✔ 5/5 أصل يجتاز الحارس` و `21/21 انحرافاً يُرفض فعلاً`.

---

## الخطوة 6) تفعيل صفحات GitHub

1. المستودع ← **Settings** ← يسار: **Pages**.
2. **Build and deployment** ← **Source** ← **GitHub Actions**.
3. تبويب **Actions** ← انتظر `pages` أخضر (دقيقة–3).
4. عُد إلى **Settings → Pages** ← الرابط: `https://arius-droid.github.io/thabet/`

**لا تفعّله قبل وصول `scripts/` و`templates/`** وإلا فشل النشر. وإن فشل `Actions` بالأحمر: افتح الـ run ← انسخ أول سطر أحمر ← أرسله. البوابة تفشل لأنها وجدت ما يجب إصلاحه — هذا عملها.

---

## طريق بدون سطر أوامر
حمّل **GitHub Desktop** ← <https://desktop.github.com> ← سجّل دخول.
**File → Add local repository** ← اختر `asset-library` ← **Add** ← زر **Push origin**.
إن رفض لأن على GitHub أحدث: **Repository → Pull** أولاً، ثم Push.

## إن تعثّرت
أرسل **نص ما ظهر في النافذة كما هو** (لا تصفه). أخطاء git نصّها هو الجواب.
