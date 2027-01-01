<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>دع وكيل الذكاء الاصطناعي الخاص بك يبحث في الويب ويقرأ الصفحات التي يجدها، بما فيها كثير من الصفحات التي تحظر الروبوتات.</b><br>
  مجاني، يعمل على جهازك، دون مفاتيح API.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  يعمل مع OpenCode وClaude Code وCursor وGitHub Copilot وOpenClaw وغيرها من الوكلاء الذين يدعمون المهارات (skills).
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <b>العربية</b> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## شاهدها أثناء العمل

<p align="center">
  <img src="../img/demo.gif" alt="عرض توضيحي: يعثر الوكيل على تقييم فيلم The Odyssey في IMDb وعلى سعر بطاقة RTX 4090 مستعملة، حتى من صفحات تحظر الجلب البسيط" width="760">
</p>

<details>
<summary><b>ما يعيده السكربت عندما تكون الصفحة محظورة</b></summary>

<br>

رفض موقع Britannica الطلب البسيط، ففتح السكربت الصفحة بمتصفح في الاستدعاء نفسه:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// مخرجات حقيقية، مختصرة
{
  "mode": "camofox",
  "results": [{
    "ok": true,
    "source": "camofox-render-text",
    "chars": 3669,
    "content": "… Why is the sky blue? The science behind blue skies and beautiful sunsets. …",
    "steps": [
      { "tool": "direct", "ok": false, "reason": "HTTP 403" },
      { "tool": "camofox-readability", "ok": true }
    ]
  }]
}
```

لن تكتب هذه الأوامر بنفسك أبدًا: أنت تطرح سؤالًا، والوكيل ينفذها.

</details>

⭐ **هل أفادتك؟ نجمة واحدة تساعد الآخرين على العثور عليها.**

## البدء السريع

تحتاج إلى **Docker** و**Node.js** (الإصدار 22.20 أو أحدث لاستخدام `npx skills`، أو 20.19 أو أحدث [عند استنساخ المستودع](#install-without-npx-skills)) ونحو 5 غيغابايت من مساحة القرص.

**1. أضف المهارة إلى وكيلك:**

```bash
npx skills add Johell1NS/browser-search
```

**2. الصق هذا النص لوكيلك**، وسيكيّف الإعداد مع نظامك:

```text
قم بإعداد مهارة browser-search على هذا الحاسوب. إنها مثبتة بالفعل كمهارة: اعثر على مجلدها واعمل من هناك.

1. اقرأ SKILL.md وdocker/setup.md.
2. في مجلد المهارة شغّل `npm install` ثم `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. شغّل SearXNG وCamofox باستخدام Docker كما هو موضح في docker/setup.md، مع تكييف الأوامر مع نظامي. إذا كانا يعملان بالفعل فاستخدمهما. انشر منافذهما على 127.0.0.1 فقط، وفعّل مخرجات JSON في ملف settings.yml الخاص بـ SearXNG.
4. أنشئ قيمًا عشوائية لكل من CAMOFOX_API_KEY وCAMOFOX_ADMIN_KEY. مررها إلى الحاوية عبر ملف .env، واضبط القيم نفسها كمتغيرات بيئة دائمة للسكربتات. لا تعرضها على الشاشة.
5. شغّل `bash scripts/check.sh` وأصلح ما يبلّغ عنه حتى تنجح جميع الفحوصات.
6. اختبرها: نفّذ بحثًا باستخدام scripts/searxng/searxng.mjs، واقرأ إحدى النتائج باستخدام scripts/smart-extract.mjs، ثم أخبرني كيف سارت الأمور.

اسألني قبل تعديل أو حذف أي حاوية موجودة بالفعل.
```

**3. اطرح سؤالًا:**

> ابحث في الويب عن القيود الحالية للنسخ المنطقي في PostgreSQL، واذكر مصادرك.

لا يوجد ملف `docker-compose.yml` جاهز، وهذا مقصود: يقرأ وكيلك الدليل ويبني الإعداد المناسب لنظام تشغيلك وعتادك.

## ما الذي يحصل عليه وكيلك

- **أمر واحد لقراءة أي صفحة.** يُرسل أولًا طلب بسيط، ولا تُستخدم نتيجته إلا إذا كانت كاملة بالتأكيد. تُفتح الصفحات الأخرى باستخدام Camofox، وتُعاد محاولة ما لا يستطيع قراءته باستخدام CloakBrowser، دون ترك أي قرار للوكيل.
- **أكثر من صفحات الويب.** ملفات PDF وخلاصات RSS وAtom وخرائط المواقع وملفات JSON وCSV. تصل صفحات [مواصفة HTTP](https://www.rfc-editor.org/rfc/rfc9110.pdf) البالغ عددها 194 باستدعاء واحد. ويمكنها أيضًا العثور على الصور وحفظها ليتمكن الوكيل من مشاهدتها.
- **محركات بحث كثيرة في وقت واحد.** يستعلم SearXNG منها معًا، ويميّز النتائج التي عثرت عليها عدة محركات. وإذا فشل بعضها، تذكر المخرجات ذلك.
- **نص نظيف.** تُحذف القوائم والإعلانات وإشعارات ملفات تعريف الارتباط قدر الإمكان، فينفق الوكيل عليها عددًا أقل من الرموز (tokens).
- **الأسطر المطلوبة فقط.** يستطيع الوكيل البحث عن كلمات في صفحة أو في ملف PDF طويل، فيحصل على الأسطر التي تحتويها فقط.
- **إخفاقات ظاهرة.** الصفحة التي تبقى محظورة تعود بالنتيجة `ok: false` مع السبب، فلا يخلط الوكيل بينها وبين المحتوى.
- **إصلاح تلقائي.** إذا توقف Camofox أو SearXNG عن الاستجابة على جهازك، تعيد السكربتات تشغيلهما وتواصل العمل.
- **إجابات مبنية على مصادر.** توجّه المهارة الوكيل إلى البحث أولًا ومقارنة عدة مصادر وذكرها. هذا يقلل الإجابات المختلقة، لكن لا توجد أداة تستطيع منعها تمامًا.

## كيف تعمل

```text
سؤال → SearXNG (بحث) → طلب بسيط (دون متصفح)
  → Camofox (عند الحاجة إلى متصفح) → CloakBrowser (عند الحظر فقط)
  → إجابة مع المصادر
```

| الأداة | المهمة | طريقة التشغيل |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | يعثر على الصفحات بالاستعلام من محركات بحث كثيرة | Docker، المنفذ 8080 |
| طلب بسيط | يقرأ الملفات النصية والصفحات التي يكون HTML الخاص بها كاملًا، دون متصفح | Node.js مع حزمة npm ‏[linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | يقرأ الصفحات التي تحتاج إلى متصفح، بمتصفح مبني على Firefox يعمل دائمًا | Docker، المنفذ 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | يعيد محاولة الصفحات المحظورة بمتصفح Chromium متخفٍّ لا يعمل إلا عند الحاجة | حزمة npm |

لماذا متصفحان؟ يبقى Camofox مفتوحًا ويتعامل مع معظم المواقع. أما CloakBrowser فيبدأ من الصفر في كل مرة، لكنه يتجاوز بعض وسائل الحماية التي توقف Camofox.

القواعد التي يتبعها الوكيل موجودة في [SKILL.md](../SKILL.md): نص عادي يمكنك تعديله.

## مقارنة

| | browser-search | واجهات API مستضافة للبحث واستخراج البيانات | جلب بسيط للصفحة |
|---|---|---|---|
| التكلفة | مجاني، على عتادك | غالبًا الدفع حسب الاستخدام | مجاني |
| مفتاح API | لا | غالبًا | لا |
| الصفحات المبنية بـ JavaScript | نعم | غالبًا | لا |
| الصفحات المحظورة | تُعاد محاولتها بمتصفح متخفٍّ | حسب الخدمة | يعيد الخطأ |
| من يرى عمليات بحثك | محركات البحث والمواقع | مزود الخدمة أيضًا | الموقع |
| الإعداد | Docker وNode.js ونحو 5 غيغابايت | لا شيء | لا شيء |

تكون واجهة API المستضافة أنسب إذا كنت تستخرج البيانات على نطاق واسع أو لا تستطيع تشغيل Docker.

## الحدود

- **بعض المواقع ترفض رغم ذلك.** قد توقف أشد وسائل الحماية كلا المتصفحين. تعتمد النتيجة على الموقع وعلى عنوان IP الخاص بك.
- **قد تبطئك محركات البحث.** لا توجد حصة محددة، لكنها قد توقف مؤقتًا عنوانًا يرسل استعلامات كثيرة. يباعد السكربت بينها.
- **لا وسائل تواصل اجتماعي.** تتطلب Instagram وFacebook وTikTok وLinkedIn وX وReddit تسجيل الدخول أو تحظر الروبوتات. يستخدم الوكيل ما تعرضه نتائج البحث فقط.
- **لا محتوى مدفوعًا ولا تسجيل دخول.** المهارة لا تتحايل عليهما.
- **لا تنزيلات تقريبًا.** تقرأ المهارة الصفحات والملفات النصية. والملفات الوحيدة التي تحفظها لك هي الصور ولقطات الشاشة وملفات PDF التي تطلبها.

## الأمان

- **أبقها محلية.** انشر منافذ Docker على `127.0.0.1` فقط، واحفظ المفاتيح في متغيرات البيئة أو في ملف `.env`، ولا تكتبها أبدًا في سطر الأوامر.
- **شبكتك تبقى خاصة.** ترفض الطلبات البسيطة وكلا المتصفحين عناوين حاسوبك وشبكتك المحلية، حتى عندما يعيد موقع ويب التوجيه إليها. لا تُفحص الروابط التي يُنقر عليها في علامة تبويب مفتوحة ولا السكربتات المخصصة. لقراءة صفحاتك المحلية، اضبط `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **السكربتات المخصصة.** يحدّ `cloak-script.mjs` من وظائف المتصفح التي يمكن للسكربت استخدامها، لكنه لا يقيّد Node.js نفسه. شغّل فقط السكربتات التي تثق بها.
- **حقن الأوامر (prompt injection).** قد تحتوي صفحة ويب على نص مكتوب لتضليل الوكيل. احذر من الوكلاء الذين يمكنهم أيضًا التصرف في ملفاتك أو حساباتك.
- **متصفح Chromium الخاص بـ CloakBrowser مغلق المصدر.** استخدامه مجاني ويُتحقق من مجموعه الاختباري عند التنزيل، لكن شفرته المصدرية غير منشورة.

الأمر `bash scripts/audit.sh` يفحص تثبيتك.

## مرجع

<details>
<summary id="install-without-npx-skills"><b>التثبيت دون <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

بعد ذلك وجّه وكيلك إلى `SKILL.md` وأعطه النص الموجود في [البدء السريع](#البدء-السريع).

</details>

<details>
<summary><b>الخطأ <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

ينسخ `npx skills add` ملفات المهارة لكنه لا يثبّت حزمها. شغّل في مجلد المهارة:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>إعداد SearXNG (مطلوب)</b></summary>

<br>

مخرجات JSON في SearXNG معطلة افتراضيًا، ومن دونها يفشل السكربت بالخطأ `HTTP 403`. في `settings.yml`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # أو اضبط SEARXNG_SECRET
  limiter: false           # نسخة محلية: سيحظر limiter طلبات JSON الخاصة بالسكربت
search:
  formats: [html, json]
```

لا حاجة إلى Valkey/Redis. تجد المزيد من المحركات ومدد الإيقاف وخيارات الحاوية في [docker/setup.md](../docker/setup.md).

</details>

<details>
<summary><b>متغيرات البيئة</b></summary>

<br>

| المتغير | الغرض منه | القيمة الافتراضية |
|---|---|---|
| `SEARXNG_URL` | SearXNG على مضيف أو منفذ آخر (الرابط الأساسي أو `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox على مضيف أو منفذ آخر | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | تنفيذ JavaScript والجلسات والتنظيف في Camofox | لا يوجد |
| `CAMOFOX_ADMIN_KEY` | إعادة تشغيل المتصفح داخل Camofox | لا يوجد |
| `CAMOFOX_ACCESS_KEY` | Camofox مشغّل بمفتاح وصول يحمي كل المسارات ما عدا `/health` | لا يوجد |
| `CAMOFOX_CONTAINER` | الحاوية التي يُعاد تشغيلها أثناء الإصلاح (Camofox المحلي فقط) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | القيمة `1` تتيح للوكيل فتح صفحات حاسوبك وشبكتك المحلية | لا يوجد |

</details>

<details>
<summary><b>لماذا يبقى CloakBrowser على الإصدار 0.6</b></summary>

<br>

بدءًا من 0.7 يحتاج كل تشغيل إلى مفتاح ترخيص، ولا يسمح المفتاح المجاني إلا بجلسة واحدة في كل مرة. أما الإصدار 0.6 مع متصفحه المجاني (Chromium 146، و145 على macOS) فلا يحتاج إلى مفتاح. إنه إصدار أقدم، لذا قد تتعرف عليه وسائل الحماية الأحدث بسهولة أكبر. تخفي المهارة إشعار "Update available"، وينبهك `scripts/check.sh` إذا كان إصدار أحدث مثبتًا.

</details>

<details>
<summary><b>لماذا مهارة وليس خادم MCP؟</b></summary>

<br>

غالبًا ما يضع خادم MCP وصف جميع أدواته في سياق الوكيل منذ البداية. أما المهارة فتضيف اسمها ووصفًا قصيرًا فقط، وتُحمَّل التعليمات الكاملة عندما يحتاج إليها الوكيل. وهي أيضًا نص عادي يمكنك قراءته وتعديله، دون خادم إضافي تشغّله.

</details>

<details>
<summary><b>ملفات لوكيلك</b></summary>

<br>

| الملف | المحتوى |
|---|---|
| [SKILL.md](../SKILL.md) | القواعد والأوامر والخيارات |
| [docker/setup.md](../docker/setup.md) | إعداد Docker والتشخيص والترقيات |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | لقطات الشاشة والنقرات والجلسات والخوادم الوكيلة |
| [scripts/check.sh](../scripts/check.sh) | فحص السلامة، ينتهي بالرمز 1 إذا كان هناك شيء لا يعمل |

تبدأ الأوامر في `SKILL.md` بالكلمة `exec` كما في OpenCode. أما الوكلاء الآخرون فينفذون الجزء `node ...` في أداة الأوامر الخاصة بهم.

</details>

## شارك

[افتح issue](https://github.com/Johell1NS/browser-search/issues) للإبلاغ عن خطأ أو عن موقع لا يعمل، أو اطرح سؤالك في [Discussions](https://github.com/Johell1NS/browser-search/discussions)، أو أرسل pull request. تجد الأخبار على [X](https://x.com/Johell1NS).

## الترخيص

[MIT](../LICENSE). لكل من SearXNG وCamofox وCloakBrowser ترخيصه الخاص.
