# TALATAYT LAB — الموقع الرسمي

الموقع الرسمي لـ **TALATAYT LAB**، استوديو البرمجيات المستقل: عرض التطبيقات، تفاصيلها، سجل إصداراتها، وتحميل ملفات APK مباشرة من GitHub Releases.

- موقع ثابت: HTML وCSS وJavaScript فقط، بلا إطار عمل، بلا خادم، بلا خدمات مدفوعة.
- عربي (من اليمين لليسار) وإنجليزي (من اليسار لليمين)، مع حفظ اللغة المختارة.
- مظهر فاتح وداكن مع حفظ الاختيار.
- يُنشر تلقائياً على GitHub Pages عند كل دفع (push) إلى الفرع `main`.

**الرابط:** `https://alwaldkbyr-wq.github.io/talatayt-lab/`

---

## هيكل الملفات

```
index.html          الصفحة الرئيسية
apps.html           كل التطبيقات (بحث + تصفية حسب الفئة)
app.html            قالب صفحة التطبيق (تُولَّد منه صفحة لكل تطبيق: apps/<id>/)
releases.html       سجل الإصدارات لكل التطبيقات (?app=… لتطبيق واحد)
about.html          عن المختبر
contact.html        التواصل (من data/site.json)
404.html            صفحة الخطأ

data/apps.json      ← بيانات التطبيقات والإصدارات (الملف الذي ستعدّله غالباً)
data/site.json      ← روابط التواصل ورابط الموقع

assets/css/style.css   التصميم كاملاً
assets/js/boot.js      يطبّق اللغة والمظهر قبل ظهور الصفحة
assets/js/i18n.js      كل نصوص الواجهة بالعربية والإنجليزية
assets/js/main.js      منطق الموقع وعرض الصفحات
assets/apps/<id>/      أيقونة التطبيق ولقطات الشاشة
assets/img/            الشعار وأيقونات الموقع وصورة المشاركة

scripts/validate-data.mjs     يفحص data/apps.json قبل النشر
scripts/build-site.mjs        يبني الموقع المنشور في _site/ (الصفحات، sitemap.xml، robots.txt)
.github/workflows/pages.yml   النشر التلقائي على GitHub Pages
```

---

## إضافة تطبيق جديد

1. ارفع أيقونة التطبيق (PNG مربعة، 512×512 مثلاً) ولقطات الشاشة إلى مجلد جديد:
   `assets/apps/<id>/icon.png` و `assets/apps/<id>/screen-1.png` …
2. افتح `data/apps.json` وأضف كائناً داخل قائمة `"apps"`:

```json
{
  "id": "my-app",
  "status": "published",
  "featured": true,
  "name":        { "ar": "اسم التطبيق", "en": "App name" },
  "tagline":     { "ar": "وصف قصير", "en": "Short description" },
  "description": { "ar": "الوصف الكامل…", "en": "Full description…" },
  "icon": "assets/apps/my-app/icon.png",
  "category":    { "ar": "أدوات", "en": "Tools" },
  "platform": "Android",
  "minimumAndroidVersion": "8.0",
  "repositoryUrl": "https://github.com/OWNER/REPO",
  "githubRepo": "OWNER/REPO",
  "screenshots": [
    "assets/apps/my-app/screen-1.png",
    { "src": "assets/apps/my-app/screen-2.png", "alt": { "ar": "الشاشة الرئيسية", "en": "Home screen" } }
  ],
  "features": [
    { "ar": "ميزة أولى", "en": "First feature" },
    { "ar": "ميزة ثانية", "en": "Second feature" }
  ],
  "releases": [
    {
      "version": "1.0.0",
      "date": "2026-12-01",
      "changelog": { "ar": ["أول إصدار"], "en": ["First release"] },
      "apkUrl": "https://github.com/OWNER/REPO/releases/download/v1.0.0/my-app-1.0.0.apk",
      "releaseUrl": "https://github.com/OWNER/REPO/releases/tag/v1.0.0",
      "fileSize": "8.4 MB"
    }
  ]
}
```

**الحقول:**

| الحقل | المعنى |
|---|---|
| `id` | معرّف فريد بحروف إنجليزية صغيرة وشرطات. يظهر في الرابط `app.html?id=my-app` |
| `status` | `published` منشور · `coming-soon` قريباً · `placeholder` بطاقة مؤقتة. غير المنشور لا يظهر له زر تحميل ولا يدخل في الإصدارات |
| `hidden` | `true` لإخفاء التطبيق من الموقع مع بقاء بياناته في الملف |
| `featured` | `true` ليظهر في «تطبيقات مميزة» على الرئيسية (أول 3) |
| `icon` | مسار نسبي أو رابط https. إن تُرك `null` يظهر الحرف الأول من الاسم |
| `currentVersion` | اختياري. إن لم يُذكر يُؤخذ من أحدث إصدار |
| `repositoryUrl` | رابط المستودع (اختياري، يظهر زر «عرض المستودع») |
| `githubRepo` | اختياري: `OWNER/REPO` لمستودع **عام**. يجلب الموقع الإصدارات من GitHub Releases تلقائياً ويدمجها |
| `releases` | قائمة الإصدارات. تُرتَّب تلقائياً من الأحدث إلى الأقدم حسب التاريخ |
| `changelog` | قائمة بالعربية والإنجليزية، أو نص Markdown عادي |
| `sha256` | داخل الإصدار، اختياري: بصمة ملف APK. إن لم تُذكر تُؤخذ من GitHub للإصدارات المرتبطة به |
| `sourceUrl` | داخل الإصدار، اختياري: رابط أرشيف الشيفرة، ويظهر زره بجانب التحميل (مطلوب لتطبيقات GPL) |
| `privacy` | اختياري: قائمة بنود الخصوصية بالعربية والإنجليزية |
| `licenses` | اختياري: قائمة `{ name, url, license, licenseUrl, note }` لإسناد المكونات |
| `fileSize` | نص مثل `"8.4 MB"` أو رقم بالبايت |

> لا تضع بيانات غير حقيقية. التطبيق الذي لم تكتمل بياناته اجعله `"status": "placeholder"`.

---

## نشر إصدار APK جديد

ملفات APK **لا تُرفع إلى هذا المستودع** أبداً؛ مكانها GitHub Releases في مستودع التطبيق.

1. في مستودع التطبيق على GitHub: **Releases → Draft a new release**.
2. أنشئ وسماً (tag) مثل `v1.1.0`، واكتب التغييرات، وأرفق ملف `.apk`، ثم **Publish release**.
3. في صفحة الإصدار اضغط مطولاً على ملف APK وانسخ الرابط. يكون بالشكل:
   `https://github.com/OWNER/REPO/releases/download/v1.1.0/app.apk`
4. أضف الإصدار **في أول** قائمة `releases` للتطبيق في `data/apps.json`:

```json
{
  "version": "1.1.0",
  "date": "2026-12-20",
  "changelog": { "ar": ["إصلاح مشكلة…"], "en": ["Fixed …"] },
  "apkUrl": "https://github.com/OWNER/REPO/releases/download/v1.1.0/app.apk",
  "releaseUrl": "https://github.com/OWNER/REPO/releases/tag/v1.1.0",
  "fileSize": "8.6 MB"
}
```

5. احفظ (Commit) على `main`. يُنشر الموقع تلقائياً خلال دقيقة أو دقيقتين.

**طريقة أسرع (للمستودعات العامة):** إن وضعت `"githubRepo": "OWNER/REPO"` في بيانات التطبيق، فسيقرأ الموقع الإصدارات المنشورة على GitHub مباشرة ويعرضها مع رابط APK وحجمه، دون تعديل `apps.json`. الإصدارات المكتوبة يدوياً في `apps.json` لها الأولوية (لأنها ثنائية اللغة)، وما ينقصها يُكمَل من GitHub. هذه الميزة تعمل فقط إذا كان مستودع التطبيق عاماً.

---

## تعديل بيانات تطبيق

- عدّل الحقل المطلوب في `data/apps.json` (النص العربي في `"ar"` والإنجليزي في `"en"`).
- لنقل تطبيق من «قيد الإعداد» إلى «منشور»: غيّر `"status"` إلى `"published"` وأضف إصداراً واحداً على الأقل.
- روابط التواصل في `data/site.json` (أضف بريداً بصيغة `"url": "mailto:you@example.com"` و `"type": "email"`).
- نصوص الواجهة (القوائم والأزرار وصفحة «عن المختبر») في `assets/js/i18n.js`.

### من الهاتف
افتح الملف على github.com، اضغط أيقونة القلم ✏️، عدّل، ثم **Commit changes** على `main`. تابع النشر من تبويب **Actions**.
إذا فشل الفحص (علامة ❌) فالسبب غالباً فاصلة ناقصة أو زائدة في JSON؛ افتح سجل خطوة «Validate data» لترى الخطأ بالتحديد. الموقع المنشور لا يتغيّر حتى يُصلح الخطأ.

---

## النشر (GitHub Pages)

الإعداد لمرة واحدة:

1. **Settings → General → Danger Zone → Change visibility → Public**
   (GitHub Pages على الحساب المجاني يتطلب مستودعاً عاماً).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. ادمج التغييرات إلى `main`. سيعمل سير العمل «Deploy to GitHub Pages» تلقائياً.

سير العمل يفحص البيانات أولاً (`scripts/validate-data.mjs`)، ثم يبني الموقع (`scripts/build-site.mjs`) وينشره.
يعمل النشر عند كل تعديل على `main`، وبعد كل نسخ لملفات APK، ومرة يومياً.

**عن الرابط:** مستودع باسم `talatayt-lab` داخل الحساب `alwaldkbyr-wq` يُنشر على
`https://alwaldkbyr-wq.github.io/talatayt-lab/`.
الرابط `https://talatayt-lab.github.io/` يتطلب حساباً أو منظمة على GitHub باسم `talatayt-lab` ومستودعاً باسم `talatayt-lab.github.io`.
كل روابط الموقع نسبية. عند النقل إلى رابط آخر يكفي تغيير `siteUrl` في `data/site.json`؛ الروابط الأساسية (canonical) وsitemap.xml وrobots.txt تُولَّد منه.

---

## محركات البحث (SEO)

يُبنى الموقع بحيث تقرؤه محركات البحث كاملاً، دون أي خدمة مدفوعة:

- **صفحة مستقلة لكل تطبيق** بلغتين: `apps/<id>/` بالعربية و`en/apps/<id>/` بالإنجليزية، مع عنوان ووصف خاصين، وبيانات منظَّمة `SoftwareApplication` للتطبيقات المنشورة.
- **رابط مستقل لكل لغة:** العربية في الجذر والإنجليزية تحت `en/`، مع وسوم `hreflang` و`lang`/`dir` الصحيحة. الزائر يُنقل تلقائياً إلى لغته المحفوظة أو لغة متصفحه، أما زواحف محركات البحث فلا تُنقل.
- **المحتوى مكتوب داخل HTML** (قوائم التطبيقات، الإصدارات، الروابط)، فيُقرأ حتى دون JavaScript.
- لكل صفحة: عنوان ووصف فريدان، ورابط أساسي (canonical)، ووسوم Open Graph وTwitter. لا توجد أي صفحة عامة عليها `noindex`.
- `sitemap.xml` و`robots.txt` يُولَّدان تلقائياً عند كل نشر من `data/apps.json`، فأي تطبيق جديد يدخل خريطة الموقع وحده.

> ملاحظة صريحة: محركات البحث تقرأ `robots.txt` من جذر النطاق فقط (`alwaldkbyr-wq.github.io/robots.txt`)، لا من `/talatayt-lab/robots.txt`. هذا لا يمنع الأرشفة (لا يوجد ملف يحظر الزواحف)، لكن يجب **إرسال خريطة الموقع يدوياً** من Google Search Console كما في الخطوات التالية.

### ظهور اسم العلامة في البحث

الهدف أن يظهر الموقع عند البحث عن **TALATAYT LAB** أو **تلاتيت لاب** (وتُكتب أحياناً «تلاتايت لاب»):

- عنوان الصفحة الرئيسية: `TALATAYT LAB | تلاتيت لاب`، والاسمان معاً في العنوان الرئيسي `<h1>` وفي فقرة التعريف وفي تذييل كل صفحة.
- الصفحة الرئيسية تحمل بيانات منظَّمة من نوع `WebSite` و`Organization` بالاسم والأسماء البديلة والرابط الرسمي والشعار، و`sameAs` تُؤخذ من روابط التواصل في `data/site.json`.
- الأسماء البديلة مكتوبة في `BRAND` أعلى `scripts/build-site.mjs`. عدّلها هناك إذا تغيّر التهجئة.
- ما يساعد أكثر من أي شيء: روابط حقيقية إلى الموقع من حساباتك الرسمية (GitHub، يوتيوب، فيسبوك، تيليجرام، تيك توك) بنفس الاسم «TALATAYT LAB | تلاتيت لاب».

### تسجيل الموقع في Google Search Console (مجاني)

1. افتح [Google Search Console](https://search.google.com/search-console) وسجّل الدخول بحساب Google.
2. اضغط **Add property** واختر **URL prefix**، واكتب:
   `https://alwaldkbyr-wq.github.io/talatayt-lab/`
3. في طرق التحقق اختر **HTML tag**، وانسخ قيمة `content` فقط من الوسم الذي يظهر لك
   (مثال: `<meta name="google-site-verification" content="abc123…">` ← انسخ `abc123…`).
4. ضعها في `data/site.json`:
   ```json
   "googleSiteVerification": "abc123…"
   ```
   ثم احفظ على `main` وانتظر انتهاء النشر في تبويب Actions (دقيقة أو دقيقتان).
   (بديل: طريقة **HTML file**: ضع اسم الملف الذي يعطيك إياه Google، مثل `"googleSiteVerificationFile": "google1234abcd.html"`، وسيُنشأ الملف تلقائياً.)
5. ارجع إلى Search Console واضغط **Verify**.
6. من القائمة الجانبية افتح **Sitemaps**، واكتب `sitemap.xml` ثم **Submit**.
7. (اختياري) من **URL inspection** الصق رابط الصفحة الرئيسية واضغط **Request indexing**.

الأرشفة تستغرق عادة من أيام إلى أسابيع، وتتابعها من تقرير **Pages** في Search Console. لا تعتبر الموقع مؤرشفاً قبل أن يظهر ذلك هناك.
يمكن أيضاً إضافة الموقع مجاناً إلى [Bing Webmaster Tools](https://www.bing.com/webmasters) باستيراده مباشرة من Search Console.

---

## التشغيل محلياً

```bash
python3 -m http.server 8000          # معاينة سريعة للقوالب: http://localhost:8000
node scripts/validate-data.mjs       # فحص البيانات
SITE_URL=http://localhost:8000/ node scripts/build-site.mjs && python3 -m http.server -d _site 8000
                                     # معاينة النسخة المبنية كما ستُنشر
```

(يجب تشغيل خادم؛ فتح الملفات مباشرة بـ file:// يمنع قراءة ملفات JSON.)

---

## English summary

Official static website of TALATAYT LAB (HTML/CSS/vanilla JS, no backend, no dependencies; a small Node script pre-renders per-language and per-app pages, sitemap.xml and robots.txt at deploy time). Bilingual AR (RTL) / EN (LTR) with saved preference, light/dark theme, app catalogue with search & filters, app detail pages, release history with direct APK downloads from GitHub Releases, and optional live sync from public GitHub Releases. Edit `data/apps.json` to add apps and releases; pushes to `main` are validated and deployed to GitHub Pages by `.github/workflows/pages.yml`.

## الزيارات والتنزيلات

- **الزيارات:** كل صفحة (العربية والإنجليزية وصفحات التطبيقات و404) تحمل عدّاد [GoatCounter](https://www.goatcounter.com) دون ملفات تعريف ارتباط. رابط العدّاد في `data/site.json` (`"goatcounter"`)؛ احذفه لإيقاف العدّ.
- **نقرات التنزيل:** كل نقرة على زر تحميل APK تُسجَّل حدثاً في GoatCounter باسم `download-<id>` (و`download-<id>-<variant>` للنسخ المتعددة؛ `"variant"` في عنصر `downloads`).
- **عدد التنزيلات الحقيقي:** لملفات APK المرفوعة في GitHub Releases فقط (يعدّها GitHub). يُحفظ وقت النشر في `data/dl-counts.json` ثم يُحدَّث من GitHub API في المتصفح، ويظهر على زر التحميل وفي «التنزيلات» بصفحة التطبيق. الملفات خارج Releases (مثل ميزان الشعر) لا عدد لها هنا، ونقراتها تظهر في GoatCounter.
- **إعلانات AdSense:** يُكتب كود AdSense في `<head>` كل الصفحات عدا 404 (سياسة Google تمنع الإعلانات في صفحات الخطأ). معرّف الناشر في `data/site.json` (`"adsenseClient"`)؛ احذفه لإزالة الكود.
- **المساحات الإعلانية:** أرقام الوحدات في `data/site.json` (`"adsenseSlots"`): `side` لعمودين جانبيين 160×600 (الشاشات بعرض 1536 فأكثر)، و`end` لمساحة واحدة في آخر الصفحة (الهاتف والشاشات الأصغر). الخانة الفارغة لا تُظهر شيئاً.
