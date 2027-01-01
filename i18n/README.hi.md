<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>अपने AI एजेंट को वेब पर खोजने और मिले हुए पेज पढ़ने दें, जिनमें बॉट को रोकने वाले कई पेज भी शामिल हैं।</b><br>
  मुफ़्त, आपके अपने कंप्यूटर पर, बिना API कुंजी के।
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw और स्किल का समर्थन करने वाले अन्य एजेंटों के साथ काम करता है।
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <b>हिन्दी</b> · <a href="README.it.md">Italiano</a></p>

## इसे काम करते देखें

<p align="center">
  <img src="../img/demo.gif" alt="डेमो: एजेंट The Odyssey की IMDb रेटिंग और पुराने RTX 4090 की कीमत खोजता है, उन पेजों से भी जो साधारण फ़ेच को ब्लॉक करते हैं" width="760">
</p>

<details>
<summary><b>पेज ब्लॉक होने पर स्क्रिप्ट क्या लौटाती है</b></summary>

<br>

Britannica ने सादा अनुरोध ठुकरा दिया, इसलिए स्क्रिप्ट ने उसी कॉल में पेज को ब्राउज़र से खोला:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// असली आउटपुट, छोटा किया हुआ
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

ये कमांड आपको कभी टाइप नहीं करने पड़ते: आप सवाल पूछते हैं और एजेंट इन्हें चलाता है।

</details>

⭐ **आपके काम आया? एक स्टार दूसरों को इसे खोजने में मदद करता है।**

## जल्दी शुरू करें

आपको **Docker**, **Node.js** (`npx skills` के लिए 22.20 या नया, या [git क्लोन के साथ](#install-without-npx-skills) 20.19 या नया) और लगभग 5 GB डिस्क स्पेस चाहिए।

**1. अपने एजेंट में स्किल जोड़ें:**

```bash
npx skills add Johell1NS/browser-search
```

**2. इसे अपने एजेंट में पेस्ट करें**, वह सेटअप को आपके सिस्टम के अनुसार ढाल लेगा:

```text
इस कंप्यूटर पर browser-search स्किल सेट अप करो। यह स्किल के रूप में पहले से इंस्टॉल है: इसका फ़ोल्डर ढूंढो और वहीं से काम करो।

1. SKILL.md और docker/setup.md पढ़ो।
2. स्किल के फ़ोल्डर में `npm install` चलाओ, फिर `node -e "import('cloakbrowser').then(c => c.ensureBinary())"` चलाओ।
3. docker/setup.md के अनुसार Docker से SearXNG और Camofox शुरू करो और कमांड को मेरे सिस्टम के अनुसार ढालो। अगर वे पहले से चल रहे हैं, तो उन्हीं का इस्तेमाल करो। उनके पोर्ट केवल 127.0.0.1 पर खोलो और SearXNG की settings.yml में JSON आउटपुट चालू करो।
4. CAMOFOX_API_KEY और CAMOFOX_ADMIN_KEY के लिए रैंडम मान बनाओ। उन्हें .env फ़ाइल से कंटेनर को दो और स्क्रिप्ट के लिए वही मान स्थायी एनवायरनमेंट वेरिएबल के रूप में सेट करो। उन्हें स्क्रीन पर मत दिखाओ।
5. `bash scripts/check.sh` चलाओ और जो समस्याएं यह बताए उन्हें ठीक करो, जब तक सभी जांचें पास न हो जाएं।
6. इसे परखो: scripts/searxng/searxng.mjs से एक खोज करो, scripts/smart-extract.mjs से एक नतीजा पढ़ो और मुझे बताओ कि कैसा रहा।

पहले से मौजूद किसी कंटेनर को बदलने या हटाने से पहले मुझसे पूछो।
```

**3. कुछ पूछें:**

> PostgreSQL लॉजिकल रेप्लिकेशन की मौजूदा सीमाएं वेब पर खोजो और अपने स्रोत बताओ।

तैयार `docker-compose.yml` जानबूझकर नहीं दी गई है: आपका एजेंट गाइड पढ़ता है और आपके ऑपरेटिंग सिस्टम और हार्डवेयर के लिए सही सेटअप बनाता है।

## आपके एजेंट को क्या मिलता है

- **कोई भी पेज पढ़ने के लिए एक ही कमांड।** पहले एक सादा अनुरोध भेजा जाता है और उसका जवाब तभी रखा जाता है जब वह पक्के तौर पर पूरा हो। बाकी पेज Camofox से खोले जाते हैं, और जिन्हें वह नहीं पढ़ पाता, उन्हें CloakBrowser से दोबारा आज़माया जाता है। एजेंट को कोई फ़ैसला नहीं लेना पड़ता।
- **सिर्फ़ वेब पेज नहीं।** PDF, RSS और Atom फ़ीड, साइटमैप, JSON और CSV फ़ाइलें भी। [HTTP स्पेसिफ़िकेशन](https://www.rfc-editor.org/rfc/rfc9110.pdf) के 194 पेज एक ही कॉल में मिल जाते हैं। यह इमेज भी खोजकर सहेज सकती है, ताकि एजेंट उन्हें देख सके।
- **एक साथ कई सर्च इंजन।** SearXNG सभी से एक साथ पूछता है और जो नतीजे कई इंजनों को मिले, उन्हें चिह्नित करता है। अगर कुछ इंजन विफल हों, तो आउटपुट में यह बताया जाता है।
- **साफ़ टेक्स्ट।** मेनू, विज्ञापन और कुकी बैनर जहां तक हो सके हटा दिए जाते हैं, ताकि एजेंट उन पर कम टोकन खर्च करे।
- **केवल ज़रूरी पंक्तियां।** एजेंट किसी पेज या लंबी PDF में कुछ शब्द खोज सकता है और केवल वे पंक्तियां पा सकता है जिनमें वे शब्द हैं।
- **दिखने वाली विफलताएं।** जो पेज ब्लॉक ही रहता है, वह कारण के साथ `ok: false` के रूप में लौटता है, ताकि एजेंट उसे असली सामग्री न समझ ले।
- **अपने आप मरम्मत।** अगर आपके कंप्यूटर पर Camofox या SearXNG जवाब देना बंद कर दें, तो स्क्रिप्ट उन्हें फिर से शुरू करके काम जारी रखती हैं।
- **स्रोतों पर आधारित जवाब।** स्किल एजेंट को पहले खोजने, कई स्रोतों की तुलना करने और उनका हवाला देने को कहती है। इससे मनगढ़ंत जवाब कम होते हैं, लेकिन कोई भी टूल उन्हें पूरी तरह रोक नहीं सकता।

## यह कैसे काम करता है

```text
सवाल → SearXNG (खोज) → सादा अनुरोध (बिना ब्राउज़र)
  → Camofox (ब्राउज़र की ज़रूरत होने पर) → CloakBrowser (केवल ब्लॉक होने पर)
  → स्रोतों के साथ जवाब
```

| टूल | काम | कैसे चलता है |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | कई सर्च इंजनों से पूछकर पेज ढूंढता है | Docker, पोर्ट 8080 |
| सादा अनुरोध | टेक्स्ट फ़ाइलें और वे पेज बिना ब्राउज़र के पढ़ता है जिनका HTML पहले से पूरा है | Node.js, npm पैकेज [linkedom](https://github.com/WebReflection/linkedom) के साथ |
| [Camofox](https://github.com/jo-inc/camofox-browser) | जिन पेजों को ब्राउज़र चाहिए, उन्हें हमेशा चालू रहने वाले Firefox-आधारित ब्राउज़र से पढ़ता है | Docker, पोर्ट 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | ब्लॉक हुए पेजों को स्टेल्थ Chromium से दोबारा आज़माता है, जो केवल ज़रूरत पर शुरू होता है | npm पैकेज |

दो ब्राउज़र क्यों? Camofox खुला रहता है और ज़्यादातर साइटें संभाल लेता है। CloakBrowser हर बार शून्य से शुरू होता है, लेकिन कुछ ऐसी सुरक्षाएं पार कर लेता है जो Camofox को रोक देती हैं।

एजेंट जिन नियमों का पालन करता है, वे [SKILL.md](../SKILL.md) में हैं: सादा टेक्स्ट, जिसे आप बदल सकते हैं।

## तुलना

| | browser-search | होस्टेड सर्च और स्क्रैपिंग API | साधारण पेज फ़ेच |
|---|---|---|---|
| लागत | मुफ़्त, आपके हार्डवेयर पर | आमतौर पर इस्तेमाल के हिसाब से भुगतान | मुफ़्त |
| API कुंजी | नहीं | आमतौर पर | नहीं |
| JavaScript से बने पेज | हां | आमतौर पर | नहीं |
| ब्लॉक हुए पेज | स्टेल्थ ब्राउज़र से दोबारा कोशिश | सेवा पर निर्भर | त्रुटि लौटाता है |
| आपकी खोजें कौन देखता है | सर्च इंजन और साइटें | सेवा प्रदाता भी | साइट |
| सेटअप | Docker, Node.js, लगभग 5 GB | कुछ नहीं | कुछ नहीं |

अगर आप बड़े पैमाने पर स्क्रैपिंग करते हैं या Docker नहीं चला सकते, तो होस्टेड API बेहतर विकल्प है।

## सीमाएं

- **कुछ साइटें फिर भी मना कर देती हैं।** सबसे सख़्त सुरक्षाएं दोनों ब्राउज़रों को रोक सकती हैं। नतीजा साइट और आपके IP पते पर निर्भर करता है।
- **सर्च इंजन आपकी गति रोक सकते हैं।** कोई तय कोटा नहीं है, लेकिन बहुत ज़्यादा क्वेरी भेजने वाले पते को वे कुछ समय के लिए रोक सकते हैं। स्क्रिप्ट क्वेरी के बीच अंतर रखती है।
- **सोशल मीडिया नहीं।** Instagram, Facebook, TikTok, LinkedIn, X और Reddit लॉगिन मांगते हैं या बॉट को रोकते हैं। एजेंट केवल वही इस्तेमाल करता है जो खोज के नतीजों में दिखता है।
- **पेवॉल और लॉगिन नहीं।** स्किल इन्हें बायपास नहीं करती।
- **लगभग कोई डाउनलोड नहीं।** यह पेज और टेक्स्ट फ़ाइलें पढ़ती है। यह आपके लिए केवल वही इमेज, स्क्रीनशॉट और PDF सहेजती है जो आप मांगते हैं।

## सुरक्षा

- **इसे लोकल रखें।** Docker के पोर्ट केवल `127.0.0.1` पर खोलें और कुंजियां एनवायरनमेंट वेरिएबल या `.env` फ़ाइल में रखें, कमांड लाइन पर कभी नहीं।
- **आपका नेटवर्क निजी रहता है।** सादे अनुरोध और दोनों ब्राउज़र आपके कंप्यूटर और लोकल नेटवर्क के पते खोलने से मना करते हैं, तब भी जब कोई वेबसाइट वहां रीडायरेक्ट करे। खुले टैब में क्लिक किए गए लिंक और कस्टम स्क्रिप्ट की जांच नहीं होती। अपने लोकल पेज पढ़ने के लिए `BROWSER_SEARCH_ALLOW_LOCAL=1` सेट करें।
- **कस्टम स्क्रिप्ट।** `cloak-script.mjs` यह सीमित करती है कि स्क्रिप्ट ब्राउज़र के कौन से फ़ंक्शन इस्तेमाल कर सकती है, लेकिन Node.js को नहीं। केवल भरोसेमंद स्क्रिप्ट चलाएं।
- **प्रॉम्प्ट इंजेक्शन।** किसी वेब पेज में एजेंट को गुमराह करने के लिए लिखा गया टेक्स्ट हो सकता है। ऐसे एजेंटों से सावधान रहें जो आपकी फ़ाइलों या खातों पर भी काम कर सकते हैं।
- **CloakBrowser का Chromium प्रोप्राइटरी है।** इसका इस्तेमाल मुफ़्त है और डाउनलोड के समय इसका चेकसम जांचा जाता है, लेकिन इसका सोर्स कोड सार्वजनिक नहीं है।

`bash scripts/audit.sh` आपके इंस्टॉलेशन की जांच करती है।

## संदर्भ

<details>
<summary id="install-without-npx-skills"><b><code>npx skills</code> के बिना इंस्टॉल करें</b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

फिर अपने एजेंट को `SKILL.md` दिखाएं और [जल्दी शुरू करें](#जल्दी-शुरू-करें) वाला प्रॉम्प्ट दें।

</details>

<details>
<summary><b>त्रुटि <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` स्किल की फ़ाइलें कॉपी करता है, लेकिन उसके पैकेज इंस्टॉल नहीं करता। स्किल के फ़ोल्डर में चलाएं:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>SearXNG कॉन्फ़िगरेशन (ज़रूरी)</b></summary>

<br>

SearXNG का JSON आउटपुट शुरू में बंद रहता है और इसके बिना स्क्रिप्ट `HTTP 403` के साथ विफल हो जाती है। `settings.yml` में:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # या SEARXNG_SECRET सेट करें
  limiter: false           # लोकल इंस्टेंस: limiter स्क्रिप्ट के JSON अनुरोध रोक देगा
search:
  formats: [html, json]
```

Valkey/Redis की ज़रूरत नहीं है। और इंजन, रोक की अवधि और कंटेनर के विकल्प [docker/setup.md](../docker/setup.md) में हैं।

</details>

<details>
<summary><b>एनवायरनमेंट वेरिएबल</b></summary>

<br>

| वेरिएबल | किस काम का है | डिफ़ॉल्ट |
|---|---|---|
| `SEARXNG_URL` | किसी दूसरे होस्ट या पोर्ट पर SearXNG (बेस URL या `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | किसी दूसरे होस्ट या पोर्ट पर Camofox | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Camofox में JavaScript चलाना, सेशन और सफ़ाई | कोई नहीं |
| `CAMOFOX_ADMIN_KEY` | Camofox के अंदर ब्राउज़र को फिर से शुरू करना | कोई नहीं |
| `CAMOFOX_ACCESS_KEY` | एक्सेस कुंजी के साथ शुरू किया गया Camofox, जो `/health` को छोड़कर हर रूट की सुरक्षा करती है | कोई नहीं |
| `CAMOFOX_CONTAINER` | मरम्मत के दौरान फिर से शुरू किया जाने वाला कंटेनर (केवल लोकल Camofox) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` एजेंट को आपके कंप्यूटर और लोकल नेटवर्क के पेज खोलने देता है | कोई नहीं |

</details>

<details>
<summary><b>CloakBrowser वर्ज़न 0.6 पर क्यों है</b></summary>

<br>

0.7 से हर बार शुरू करने के लिए लाइसेंस कुंजी चाहिए और मुफ़्त कुंजी एक समय में केवल एक सेशन की अनुमति देती है। वर्ज़न 0.6 और उसके मुफ़्त ब्राउज़र (Chromium 146, macOS पर 145) को कुंजी नहीं चाहिए। यह पुराना बिल्ड है, इसलिए नई सुरक्षाएं इसे ज़्यादा आसानी से पहचान सकती हैं। स्किल "Update available" सूचना छिपा देती है और अगर नया वर्ज़न इंस्टॉल हो तो `scripts/check.sh` आपको चेतावनी देती है।

</details>

<details>
<summary><b>MCP सर्वर की जगह स्किल क्यों?</b></summary>

<br>

MCP सर्वर अक्सर अपने सभी टूल का विवरण शुरू से ही एजेंट के कॉन्टेक्स्ट में डाल देता है। स्किल केवल अपना नाम और एक छोटा विवरण जोड़ती है: पूरे निर्देश तभी लोड होते हैं जब एजेंट को उनकी ज़रूरत हो। यह सादा टेक्स्ट भी है जिसे आप पढ़ और बदल सकते हैं, और कोई अतिरिक्त सर्वर नहीं चलाना पड़ता।

</details>

<details>
<summary><b>आपके एजेंट के लिए फ़ाइलें</b></summary>

<br>

| फ़ाइल | सामग्री |
|---|---|
| [SKILL.md](../SKILL.md) | नियम, कमांड और विकल्प |
| [docker/setup.md](../docker/setup.md) | Docker सेटअप, जांच और अपग्रेड |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | स्क्रीनशॉट, क्लिक, सेशन, प्रॉक्सी |
| [scripts/check.sh](../scripts/check.sh) | स्थिति की जांच, कुछ काम न करे तो कोड 1 के साथ समाप्त होती है |

`SKILL.md` के कमांड `exec` से शुरू होते हैं, जैसा OpenCode में होता है। दूसरे एजेंट `node ...` वाला हिस्सा अपने शेल टूल में चलाते हैं।

</details>

## भाग लें

किसी बग या काम न करने वाली साइट के लिए [issue खोलें](https://github.com/Johell1NS/browser-search/issues), [Discussions](https://github.com/Johell1NS/browser-search/discussions) में सवाल पूछें या pull request भेजें। नई जानकारी [X](https://x.com/Johell1NS) पर मिलती है।

## लाइसेंस

[MIT](../LICENSE). SearXNG, Camofox और CloakBrowser के अपने-अपने लाइसेंस हैं।
