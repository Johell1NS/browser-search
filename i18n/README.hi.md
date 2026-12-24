# browser-search

<p align="center">
  <img src="../img/logoLarge-browser-search.png" alt="browser-search logo" width="80%">
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="https://github.com/Johell1NS/browser-search/issues"><img src="https://img.shields.io/github/issues/Johell1NS/browser-search" alt="GitHub issues"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
  <a href="https://github.com/Johell1NS/browser-search/discussions"><img src="https://img.shields.io/badge/Discussions-GitHub-333333?logo=github&logoColor=white" alt="Discussions"></a>
  <a href="https://x.com/Johell1NS"><img src="https://img.shields.io/badge/-Follow%20updates-333333?logo=x" alt="Follow updates"></a>
</p>

> **AI एजेंटों के लिए एक स्किल।** OpenCode, Claude Code, Cursor, OpenClaw और अन्य। SearXNG के साथ वेब पर खोजें, Camofox के साथ ब्राउज़ करें, CloakBrowser के साथ सुरक्षा को बायपास करें। **डिज़ाइन द्वारा एंटी-हैलुसिनेशन।** पूरी तरह से self-hosted, मुफ़्त, असीमित।

## यह क्यों मौजूद है

आज, वेब ब्राउज़ करने की कोशिश करने वाला AI एजेंट एक **पुलिस अकादमी में घुसने वाले बालाक्लावा पहने चोर** जैसा है। साइट की सुरक्षा इसे रोकती है, चुनौती देती है, अस्वीकार करती है।

👮 browser-search स्थिति को पलट देता है: आपका एजेंट चोर नहीं रहता बल्कि **पुलिस प्रमुख** बन जाता है। अब कोई बेढंगी पहुँच कोशिशें नहीं। यह हर दरवाजे से गुज़रता है क्योंकि इसके पास सही उपकरण हैं। SearXNG खोज के लिए, Camofox ब्राउज़िंग के लिए, CloakBrowser जब खेल कठिन हो जाए।

स्किल नियतात्मक स्क्रिप्ट के अनन्य उपयोग को लागू करती है। यह सबसे सस्ते मॉडलों में भी **मॉडल हैलुसिनेशन को समाप्त करता है**। 3 टूल प्राकृतिक भाषा में वर्णित हैं, लेकिन निष्पादन कठोर है: मॉडल न तो कमांड गलत कर सकता है और न ही आउटपुट की गलत व्याख्या कर सकता है। परिणाम हर क्वेरी पर **गारंटीड सफलता है** — स्किल और इसकी नियतात्मक स्क्रिप्ट मॉडल को तब तक वेब को खंगालने के लिए मार्गदर्शन करती हैं जब तक वह उत्तर नहीं ढूंढ लेता।

1. **[SearXNG](https://github.com/searxng/searxng)** — खोज चरण के लिए मेटासर्च इंजन (मल्टी-सोर्स, JSON)
2. **[Camofox](https://github.com/jo-inc/camofox-browser)** — मानक साइटों के लिए REST API के माध्यम से नेविगेट किया जा सकने वाला ब्राउज़र
3. **[CloakBrowser](https://github.com/cloakhq/cloakbrowser)** — एंटी-बॉट संरक्षित साइटों के लिए स्टील्थ ब्राउज़र

सामान्य प्रवाह: एजेंट पहले SearXNG से खोजता है, फिर Camofox (या CloakBrowser यदि साइट संरक्षित है) के साथ परिणामों को ब्राउज़ करता है।

## लाभ

- **100% मुफ़्त, self-hosted, असीमित।** खरीदने के लिए कोई API कुंजी नहीं, कोई सब्सक्रिप्शन नहीं, कोई दर सीमा नहीं। सब कुछ आपकी मशीन पर, Docker और npm पर चलता है। असीमित उपयोग, शून्य लागत।

- **हल्का, कहीं भी चलता है।** Raspberry Pi पर बनाया और परीक्षण किया गया — यदि यह वहाँ चलता है, तो यह हर जगह चलता है। न्यूनतम संसाधन खपत, कोई भारी बुनियादी ढाँचा आवश्यक नहीं, कम-शक्ति वाले हार्डवेयर पर 24/7 चलता है।

- **एक किट में खोज + ब्राउज़िंग।** किसी मैन्युअल एकीकरण की आवश्यकता नहीं। खोज और ब्राउज़िंग दो अलग-अलग चरण हैं, दोनों कवर किए गए हैं।

- **स्वचालित नेविगेशन एस्केलेशन।** यदि Camofox Cloudflare/Akamai द्वारा ब्लॉक हो जाता है, तो एजेंट स्वचालित रूप से CloakBrowser पर स्विच करता है।

- **स्मार्ट प्रदर्शन।** खोज चरण के लिए SearXNG (मिलीसेकंड)। Camofox और CloakBrowser केवल उन साइटों को ब्राउज़ करने के लिए उपयोग किए जाते हैं जिन्हें वास्तव में इसकी आवश्यकता है।

- **स्वचालित एजेंट चयन।** AI एजेंट तय करता है कि कौन सा टूल उपयोग करना है: प्रारंभिक खोज के लिए SearXNG, ब्राउज़िंग के लिए Camofox, यदि साइट संरक्षित है तो CloakBrowser। शून्य मानव हस्तक्षेप।

- **डिज़ाइन द्वारा एंटी-हैलुसिनेशन।** स्किल का डीप रिसर्च मोड "पहले खोजें, फिर उत्तर दें" वर्कफ़्लो लागू करता है: एजेंट को प्रत्येक तथ्यात्मक दावे को लाइव वेब स्रोतों के खिलाफ सत्यापित करना चाहिए, कई कोणों को क्रॉस-रेफरेंस करना चाहिए, और कभी अनुमान नहीं लगाना चाहिए। अब और मनगढ़ंत उत्तर नहीं।

- **पूरी तरह से अनुकूलन योग्य।** SKILL.md सादा टेक्स्ट है। आप मुख्य नियमों को संपादित कर सकते हैं, अपने खुद के जोड़ सकते हैं, जो आपको चाहिए उसे हटा सकते हैं। इसे अपने वर्कफ़्लो, अपनी टीम, अपने मानकों के अनुसार अनुकूलित करें।

- **नेटिव स्टील्थ।** CloakBrowser स्वचालित रूप से Cloudflare, Akamai, DataDome, Imperva, PerimeterX और DDoS-Guard चुनौतियों का पता लगाता है, और सामग्री निकालने से पहले उनके हल होने की प्रतीक्षा करता है।

- **किसी भी एजेंट के साथ काम करता है।** SKILL.md OpenCode के लिए लिखी गई है, लेकिन तर्क किसी भी AI एजेंट के लिए समान है। एक ही README, एक ही package.json, सब कुछ हर जगह काम करता है। बस अपने एजेंट से पूछें कि स्किल को उसके वातावरण में कैसे बदलना है।

## यह अलग क्यों है

AI एजेंटों के लिए अधिकांश वेब टूल उसी जगह रुक जाते हैं जहाँ दीवार शुरू होती है: जब कोई साइट Cloudflare या Akamai चैलेंज देती है, तो वे एक त्रुटि लौटाते हैं और एजेंट हार मान लेता है। browser-search इसके बजाय उस पार जाने के लिए बनाया गया है।

- **एक ही स्किल में खोज → ब्राउज़िंग → बायपास।** कोई मैनुअल इंटीग्रेशन नहीं, कोई प्रति-क्वेरी लागत नहीं, खरीदने के लिए कोई API key नहीं।
- **तीन-स्तरीय एस्केलेशन।** मिलीसेकंड-तेज़ खोज के लिए SearXNG, ~90% मानक साइटों के लिए Camofox, और जब साइट सख्त खेलती है तो CloakBrowser — स्वचालित रूप से, बिना किसी मानवीय हस्तक्षेप के।
- **सिद्ध एंटी-बॉट परिणाम।** CloakBrowser 58 C++ सोर्स-लेवल पैच लागू करता है और reCAPTCHA v3 पर 0.9 स्कोर करता है (मानव-स्तर, सर्वर-सत्यापित), Cloudflare, Turnstile, DataDome, Akamai, Imperva, PerimeterX और DDoS-Guard को पार करता है — जहाँ अन्य टूल केवल `blocked_by_challenge` लौटाते हैं।
- **मुफ़्त, निजी, सेल्फ-होस्टेड।** SearXNG, Camofox और CloakBrowser सभी आपकी मशीन पर चलते हैं। शून्य लागत, असीमित, कुछ भी मीटर नहीं।

जहाँ अन्य टूल हार मानते हैं, browser-search आगे बढ़ता रहता है।

## 🏆 अत्याधुनिक

ये तीन टूल चुने गए क्योंकि वे आज उपलब्ध अत्याधुनिक तकनीक का प्रतिनिधित्व करते हैं। इस तरह की एक स्किल विकसित होने के लिए डिज़ाइन की गई है: जब बेहतर टूल सामने आते हैं, तो SKILL.md को अपडेट करना ही उन्हें बदलने के लिए पर्याप्त है। 🔄

⭐ **रिपो को स्टार करें और फ़ॉलो करें** ताकि नए टूल, प्रवाह सुधार और समय के साथ ऑर्केस्ट्रेशन अपडेट पर अपडेटेड रहें। 🚀

## आर्किटेक्चर

```
┌─────────────────────────────────────────────────────────┐
│                    browser-search                        │
│                                                         │
│  ┌──────────────┐                                       │
│  │    Search     │                                       │
│  │               │                                       │
│  │  SearXNG      │  search engines → URLs               │
│  │  (Docker)     │  JSON results, fast                  │
│  │  :8080        │                                       │
│  └──────────────┘                                       │
│         │                                                │
│         │ results ready → to browse                      │
│         ↓                                                │
│  ┌─────────────────────────────────────┐                │
│  │           Browsing                   │                │
│  │                                      │                │
│  │  ┌──────────────┐                   │                │
│  │  │   Camofox    │  browser + REST   │                │
│  │  │  (Docker)    │  JS, click, eval  │                │
│  │  │  :9377       │                   │                │
│  │  └──────┬───────┘                   │                │
│  │         │                           │                │
│  │         │ if blocked                │                │
│  │         ↓                           │                │
│  │  ┌──────────────┐                   │                │
│  │  │ CloakBrowser │  stealth Chromium │                │
│  │  │   (npm)      │  anti-bot, proxy  │                │
│  │  └──────────────┘                   │                │
│  └─────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────┘
```

## यह कैसे काम करता है

### चरण 1 — SearXNG के साथ खोजें

`localhost:8080` पर Docker कंटेनर। मेटासर्च इंजन जो Google, Wikipedia, Bing, DuckDuckGo और कई अन्य को एक साथ क्वेरी करता है। शीर्षकों, स्निपेट और URL के साथ JSON आउटपुट।

**उदाहरण:**

```bash
node scripts/searxng/searxng.mjs search "largest llm benchmark 2026"
```

एजेंट के पास अब विज़िट करने के लिए URL की एक सूची है और वह स्वायत्त रूप से तय करता है कि साइट के आधार पर उन्हें Camofox या CloakBrowser से ब्राउज़ करना है या नहीं।

### चरण 2 — Camofox के साथ ब्राउज़ करें

`localhost:9377` पर Docker कंटेनर। REST API के माध्यम से एक पूर्ण Firefox ब्राउज़र को उजागर करता है। एजेंट टैब बना सकता है, नेविगेट कर सकता है, क्लिक कर सकता है, स्क्रॉल कर सकता है, मनमाना JavaScript निष्पादित कर सकता है और डेटा संरचित कर सकता है।

**शामिल है:** साफ़ लेख निकालने के लिए Mozilla का Readability.js, नेविगेशन, साइडबार और विज्ञापन हटाना (~70% टोकन बचत)।

**मुख्य कमांड:**

```bash
# Single-URL extraction (Readability.js, auto-fallback to snapshot)
node scripts/camofox/camofox.mjs readability "https://example.com"

# JavaScript evaluation
node scripts/camofox/camofox.mjs evaluate "https://example.com" "document.title"

# Accessibility snapshot
node scripts/camofox/camofox.mjs snapshot "https://example.com"
```

### चरण 3 — CloakBrowser के साथ ब्राउज़ करें (जब Camofox पर्याप्त न हो)

Playwright + `cloakbrowser` पर आधारित npm पैकेज। Cloudflare, Akamai, DataDome और अन्य एंटी-बॉट सिस्टम को बायपास करने के लिए उन्नत फ़िंगरप्रिंटिंग के साथ एक Chromium ब्राउज़र लॉन्च करता है। प्रतीक्षा और पुनः प्रयास के साथ स्वचालित चैलेंज डिटेक्शन।

**उपलब्ध स्क्रिप्ट:**

- `cloak-fetch.mjs` — चैलेंज डिटेक्शन के साथ यूनिवर्सल फ़ेच
- `cloak-script.mjs` — कस्टम Playwright स्क्रिप्ट निष्पादन

**उदाहरण:**

```bash
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com"
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com" --proxy socks5://... --geoip

# Markdown output (requires: pip install markitdown)
node scripts/cloak/cloak-fetch.mjs "https://example.com" --format markdown
```

> **संस्करण नोट:** browser-search CloakBrowser `^0.6.3` और Playwright Core `1.64.1` को पिन करता है। CloakBrowser 0.6 के लिए Node.js 20.19+ या 22.12+ चाहिए। यह skill CloakBrowser की मुफ़्त बाइनरी (Chromium 146; macOS पर 145) इस्तेमाल करती है, जिसे लाइसेंस कुंजी की आवश्यकता नहीं है; wrapper के अपडेट (Linux arm64 समर्थन, अधिक सुरक्षित बाइनरी डाउनलोड, हर स्थायी प्रोफ़ाइल के लिए स्थिर fingerprint, अधिक भरोसेमंद humanize क्रियाएँ) इस पर भी लागू होते हैं। CloakBrowser को 0.6 से आगे अपडेट न करें: 0.7 से हर लॉन्च के लिए लाइसेंस कुंजी चाहिए (ईमेल से मिलने वाली मुफ़्त कुंजी केवल एक समवर्ती सत्र देती है; अधिक सत्रों के लिए सशुल्क Pro प्लान चाहिए)। इसी कारण skill CloakBrowser की "Update available" सूचना छिपाती है, और नया संस्करण इंस्टॉल होने पर `scripts/check.sh` चेतावनी देता है।

## Camofox और CloakBrowser दोनों क्यों?

क्योंकि गति और स्टील्थ एक समझौता है, और सही टूल साइट पर निर्भर करता है।

**Camofox — तेज़, संरचित, स्थायी।**
Camofox Camoufox (Firefox का C++-स्तरीय फ़ोर्क) को एक REST API में लपेटता है जिसमें हमेशा-गर्म ब्राउज़र होता है। ~1-3s कोल्ड स्टार्ट के बाद, हर अनुरोध लगभग तुरंत होता है। इसके एक्सेसिबिलिटी स्नैपशॉट कच्चे HTML से ~90% छोटे होते हैं, जिनमें विश्वसनीय इंटरैक्शन के लिए स्थिर एलिमेंट रेफरेंस (e1, e2, ...) होते हैं। यह ~90% साइटों को संभालता है जो उन्नत एंटी-बॉट सुरक्षा का उपयोग नहीं करती हैं: लेख, दस्तावेज़, खोज इंजन, मानक वेब पेज।

**CloakBrowser — स्टील्थ, एंटी-बॉट, ऑन-डिमांड।**
CloakBrowser प्रति अनुरोध एक नया Chromium इंस्टेंस लॉन्च करता है (हर बार ~1-3s स्टार्टअप)। यह Cloudflare, Akamai, DataDome, Imperva, PerimeterX और DDoS-Guard को बायपास करने के लिए उन्नत फ़िंगरप्रिंटिंग, प्रॉक्सी सपोर्ट, जियोआईपी और स्वचालित चैलेंज डिटेक्शन का उपयोग करता है। यह ~10% साइटों के लिए अंतिम विकल्प है जो Camofox को ब्लॉक करती हैं।

**वास्तविक दुनिया के आंकड़े:**

| टूल | Cloudflare standard | Cloudflare Turnstile | DataDome |
|---|---|---|---|
| **Camoufox** (Camofox इंजन) | **~92%** तक [¹] | **~65-78%** [¹] | **60-75%** [¹] |
| **Playwright Stealth** | ~70-80% [¹] | ~40-55% [¹] | ~30-50% [¹] |

- **CloakBrowser** **58 C++ स्रोत-स्तरीय पैच** लागू करता है और **0.9 reCAPTCHA v3** (मानव-स्तरीय, सर्वर-सत्यापित) स्कोर करता है, जो Cloudflare Turnstile और FingerprintJS सहित सभी प्रमुख एंटी-बॉट परीक्षणों को पास करता है [²]
- **Camofox** कोल्ड स्टार्ट: **~1-3s** (एक बार, फिर वार्म REST API के माध्यम से ~0ms प्रति अनुरोध) [³]
- **Playwright/Chromium** कोल्ड स्टार्ट: **~0.5-6s** (हर लॉन्च, वातावरण के अनुसार भिन्न) [⁴]

Camofox तेज़ पथ को संभालता है। CloakBrowser किनारे के मामलों को संभालता है। साथ में वे बिना किसी अंतराल के पूरे वेब को कवर करते हैं। एजेंट तय करता है कि किसका उपयोग करना है।

### स्रोत

¹ "Camoufox Vs Playwright Stealth: Complete Comparison & Alternatives (2026)" — [blog.send.win](https://blog.send.win/camoufox-vs-playwright-stealth-complete-comparison-alternatives-2026/)
² CloakBrowser README — [github.com/cloakhq/cloakbrowser](https://github.com/cloakhq/cloakbrowser)
³ camoufox-pi README (cold start comparison) — [github.com/MonsieurBarti/camoufox-pi](https://github.com/MonsieurBarti/camoufox-pi)
⁴ Playwright issue #4345 (launch time variability) — [github.com/microsoft/playwright/issues/4345](https://github.com/microsoft/playwright/issues/4345)

## स्थापना

### चरण 1 — स्किल स्थापित करें

एक ही कमांड से अपने AI एजेंट में स्किल परिभाषा स्थापित करें:

```bash
npx skills add Johell1NS/browser-search
```

> **Required after `npx skills add`:** CloakBrowser is an npm dependency (`cloakbrowser` + `playwright-core`). The `skills` installer does **not** run `npm install` automatically. You must run it manually inside the skill directory:
>
> ```bash
> # Find your skill directory (OpenCode example):
> #   ~/.config/opencode/skills/browser-search
> #   or .agents/skills/browser-search  (project-local)
> cd ~/.config/opencode/skills/browser-search
> npm install
> node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
> # Verify:
> bash scripts/check.sh
> ```
>
> Without this, SearXNG and Camofox (Docker) work, but `smart-extract` -> CloakBrowser (`--fallback` / `full-auto`) will fail with `ERR_MODULE_NOT_FOUND: Cannot find package 'cloakbrowser'`.

यह OpenCode, Claude Code, Cursor, GitHub Copilot और अन्य सहित 70+ AI एजेंटों के साथ काम करता है।

### चरण 2 — बुनियादी ढाँचा सेटअप करें

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
```

CloakBrowser npm द्वारा स्थापित किया जाता है। SearXNG और Camofox को अलग-अलग Docker कंटेनर की आवश्यकता होती है — स्किल का उपयोग करने से पहले सुनिश्चित करें कि वे चल रहे हैं।

यह README अपने AI एजेंट को दिखाएँ ताकि आपके वातावरण और प्लेटफ़ॉर्म के अनुरूप पूर्ण स्थापना हो सके।

browser-search प्लेटफ़ॉर्म-विशिष्ट docker-compose फ़ाइलें या इंस्टॉलेशन स्क्रिप्ट प्रदान नहीं करता है। आपका AI एजेंट नीचे दिए गए संदर्भों को पढ़ता है और आपके OS, आर्किटेक्चर और वातावरण के अनुसार स्वचालित रूप से सेटअप को अनुकूलित करता है।

**सेवाओं का अवलोकन:**

| सेवा | कैसे | संदर्भ |
|---|---|---|
| SearXNG | Docker, `:8080` | [docs.searxng.org](https://docs.searxng.org/admin/installation-docker.html) |
| Camofox | Docker, `:9377` | [github.com/jo-inc/camofox-browser](https://github.com/jo-inc/camofox-browser) |
| CloakBrowser | npm (requires `npm install` in skill dir + `ensureBinary`) | `scripts/cloak/cloak-fetch.mjs` |

**SearXNG कॉन्फ़िगरेशन (आवश्यक)**

SearXNG की डिफ़ॉल्ट स्थापना में JSON आउटपुट **बंद** होता है, जबकि स्किल को इसकी ज़रूरत है: इसके बिना स्क्रिप्ट `HTTP 403` के साथ विफल हो जाती है। SearXNG की `settings.yml` में (आधिकारिक Docker सेटअप में `core-config` फ़ोल्डर) यह उपयोग करें:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # or set SEARXNG_SECRET
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

- `use_default_settings: true` हर अपडेट पर इंजन और डिफ़ॉल्ट मान अपस्ट्रीम के अनुरूप रखता है। अतिरिक्त इंजन चालू करने के लिए `engines:` में `- name: seznam` जैसी प्रविष्टि `disabled: false` के साथ जोड़ें।
- इसे लोकल रखें: SearXNG को `127.0.0.1` से बाइंड करें (`.env` में `SEARXNG_HOST=127.0.0.1`)।
- स्किल को Valkey/Redis की **ज़रूरत नहीं** है (SearXNG इसे केवल limiter के लिए उपयोग करता है, जो बंद रहता है)।
- यदि SearXNG `http://127.0.0.1:8080` पर नहीं है, तो `SEARXNG_URL` सेट करें।

**AI एजेंट के लिए — ये फ़ाइलें पढ़ें:**

| फ़ाइल | इसमें क्या है |
|---|---|
| `SKILL.md` | पूर्ण स्किल: कमांड, एस्केलेशन, समस्या निवारण |
| `scripts/cloak/cloak-fetch.mjs` | CloakBrowser CLI उपयोग और सभी विकल्प |
| `scripts/setup.sh` | सिस्टम निर्भरताएँ |
| `scripts/check.sh` | स्थापना के बाद सत्यापन (कोई घटक काम न करे तो कोड 1 के साथ बाहर निकलता है) |
| `docker/setup.md` | Docker सेटअप टिप्स |

**नोट:** `SKILL.md` **OpenCode** सिंटैक्स (`exec`, `node scripts`) के लिए लिखी गई है। यदि आपका एजेंट कोई अलग फ़ॉर्मेट (Claude Code, Cursor, आदि) का उपयोग करता है, तो इसे पढ़ें और स्किल का उपयोग करने से पहले कमांड को अपने एजेंट के सिंटैक्स में बदलें।

## पर्यावरण चर

| वेरिएबल | किसके लिए आवश्यक | डिफ़ॉल्ट |
|---|---|---|
| `SEARXNG_URL` | किसी अन्य होस्ट या पोर्ट पर SearXNG (बेस URL या `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_API_KEY` | Camofox में evaluate, session, cleanup | — |
| `CAMOFOX_ADMIN_KEY` | Camofox stop एंडपॉइंट | — |
| `CAMOFOX_ACCESS_KEY` | `CAMOFOX_ACCESS_KEY` के साथ शुरू किया गया Camofox (`/health` को छोड़कर हर रूट सुरक्षित करता है) | — |
| `CAMOFOX_URL` | किसी अन्य होस्ट या पोर्ट पर Camofox | `http://localhost:9377` |
| `CAMOFOX_CONTAINER` | रिकवरी के समय रीस्टार्ट होने वाला कंटेनर (केवल स्थानीय Camofox) | `camofox-browser` |

## यह स्किल क्या नहीं करती

- **सोशल मीडिया।** Instagram, Facebook, TikTok, LinkedIn और Twitter/X में लॉगिन आवश्यक है। `browser-search` उन्हें ब्राउज़ करने का प्रयास नहीं करता।
- **फ़ाइलें डाउनलोड करना।** यह केवल पढ़ने योग्य है (स्पष्ट स्क्रीनशॉट को छोड़कर)।
- **पेवॉल को बायपास करना।** भुगतान या लॉगिन सिस्टम को दरकिनार नहीं करता।

## सुरक्षा

browser-search में सुरक्षा सख्तीकरण की कई परतें शामिल हैं:

### अंतर्निहित सुरक्षा

- **SSRF रोकथाम।** URL नेविगेशन से पहले मान्य किए जाते हैं — आंतरिक IP (`127.x`, `10.x`, `192.168.x`, `169.254.x`), क्लाउड मेटाडेटा एंडपॉइंट, और `.internal`/`.local` TLD अवरुद्ध किए जाते हैं। DNS रिबाइंडिंग हमलों को रोकने के लिए DNS रिज़ॉल्यूशन भी जांचा जाता है।
- **स्क्रिप्ट सैंडबॉक्स।** कस्टम स्क्रिप्ट (`cloak-script.mjs`) एक सैंडबॉक्स में चलती हैं जो Playwright API सतह को प्रतिबंधित करता है (केवल `page`, `browser`, `context` पर अनुमत विधियाँ सुलभ हैं)। नोट: Node.js API उपलब्ध रहती हैं — पूर्ण अलगाव के लिए `vm.Context` की आवश्यकता होगी। सैंडबॉक्स और SSRF सुरक्षा को बायपास करने के लिए `--unsafe` का उपयोग करें।
- **पथ ट्रैवर्सल सुरक्षा।** `--script` पथ स्किल डायरेक्टरी के भीतर होने चाहिए। निरपेक्ष पथ और `../` ट्रैवर्सल अवरुद्ध हैं।
- **दर सीमा।** डिफ़ॉल्ट रूप से 30 अनुरोध/मिनट — आकस्मिक DoS या एंटी-बॉट ट्रिगर को रोकने के लिए (अक्षम करने के लिए `--no-rate-limit` का उपयोग करें)।
- **सुरक्षित फ़ाइल नाम।** स्क्रीनशॉट पूर्वानुमानित टाइमस्टैम्प के बजाय यादृच्छिक UUID का उपयोग करते हैं।
- **स्टैक ट्रेस दमन।** त्रुटि आउटपुट डिफ़ॉल्ट रूप से स्टैक ट्रेस को छोड़ देता है। डिबगिंग के लिए `--verbose` का उपयोग करें।

### सर्वोत्तम अभ्यास

- **API कुंजियाँ।** पर्यावरण चर (`$CAMOFOX_API_KEY`) या Docker के लिए `--env-file` का उपयोग करें। कभी भी कमांड लाइन पर कुंजियाँ न चिपकाएँ — वे `ps aux` और शेल इतिहास में दिखाई देती हैं।
- **Docker बाइंडिंग।** पोर्ट मैपिंग के लिए हमेशा `127.0.0.1:` उपसर्ग का उपयोग करें (`-p 127.0.0.1:9377:9377`). कभी भी `0.0.0.0` पर एक्सपोज़ न करें।
- **URL एन्कोडिंग।** नियतात्मक स्क्रिप्ट एन्कोडिंग को आंतरिक रूप से संभालती हैं। मैन्युअल एस्केपिंग की आवश्यकता नहीं है।
- **संस्करण पिनिंग।** निर्भरताएँ सटीक संस्करण (कोई `^` रेंज नहीं) और `package-lock.json` का उपयोग करती हैं ताकि पुनरुत्पादनीय बिल्ड सुनिश्चित हो सकें।

### ऑडिट

अपनी स्थापना की सुरक्षा स्थिति की पुष्टि करने के लिए `bash scripts/audit.sh` चलाएँ।

### शेष जोखिम

- **प्रॉम्प्ट इंजेक्शन।** एक AI एजेंट को हानिकारक कार्य करने के लिए धोखा दिया जा सकता है। उपकरण क्षति को कम करते हैं लेकिन पूरी तरह से समझौता किए गए एजेंट को नहीं रोक सकते।
- **आपूर्ति श्रृंखला।** CloakBrowser `cloakbrowser.dev` से Chromium बाइनरी डाउनलोड करता है। बाइनरी SHA-256 द्वारा सत्यापित है लेकिन मालिकाना है।
- **ब्राउज़र स्वचालन।** ब्राउज़र एक्सेस वाले किसी भी उपकरण में निहित जोखिम होते हैं। जब संभव हो तो पृथक वातावरण में चलाएँ।

## शामिल हों

browser-search ओपन सोर्स और मुफ़्त है। यदि आप इसे उपयोगी पाते हैं:

- ⭐ **रिपो को स्टार करें** — दूसरों को इसे खोजने में मदद करता है
- 🐛 **एक इश्यू खोलें** — बग रिपोर्ट करें या सुविधाएँ सुझाएँ
- 🔀 **PR सबमिट करें** — ठीक करें, सुधारें, विस्तारित करें
- 💬 **इसे साझा करें** — अपनी टीम के साथ, Reddit, Twitter, Discord पर
- 🧠 **इसे अनुकूलित करें** — फ़ोर्क करें, SKILL.md को ट्वीक करें, इसे अपना बनाएँ

हर छोटा योगदान, चाहे कितना भी छोटा हो, इसे बेहतर बनाता है।

## FAQ

इंस्टॉलेशन, आर्किटेक्चर, डिज़ाइन निर्णय और सामान्य समस्याओं के बारे में अक्सर पूछे जाने वाले प्रश्नों के लिए [FAQ.md](../FAQ.md) देखें।

## लाइसेंस

MIT
