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

> **Una skill per agenti AI.** OpenCode, Claude Code, Cursor, OpenClaw e oltre. Cerca sul web con SearXNG, naviga con Camofox, bypassa le protezioni con CloakBrowser. **Progettato contro le allucinazioni.** Tutto self-hosted, gratuito, illimitato.

## Perché esiste

Oggi un agente AI che cerca di navigare il web è come un **ladro con il passamontagna** che si aggira in una scuola di polizia. Le protezioni dei siti lo bloccano, lo sfidano, lo respingono.

👮 browser-search ribalta la situazione: il tuo agente smette di essere il ladro e diventa il **capo della polizia**. Niente più tentativi goffi di accesso. Attraversa ogni porta perché ha gli strumenti giusti. SearXNG per le ricerche, Camofox per navigare, CloakBrowser quando il gioco si fa duro.

La skill impone l'uso esclusivo di script deterministici. Questo **azzera le allucinazioni del modello**, anche con i modelli più economici. La skill descrive i 3 strumenti in linguaggio naturale, ma l'esecuzione è rigida: il modello non può sbagliare né il comando da lanciare né come interpretare l'output. Il risultato è un **successo garantito su ogni query**: la skill e gli script deterministici guidano il modello a scandagliare la rete fino a trovare la risposta.

1. **[SearXNG](https://github.com/searxng/searxng)** — metamotore di ricerca per la fase di ricerca (multi-fonte, JSON)
2. **[Camofox](https://github.com/jo-inc/camofox-browser)** — browser navigabile via REST API per siti standard
3. **[CloakBrowser](https://github.com/cloakhq/cloakbrowser)** — browser stealth per siti protetti anti-bot

Il flusso tipico: l'agente prima cerca con SearXNG, poi naviga i risultati con Camofox (o CloakBrowser se il sito è protetto).

## Benefici

- **100% gratuito, self-hosted, illimitato.** Nessuna chiave API da comprare, nessun abbonamento, nessun limite di velocità. Tutto gira sulla tua macchina, Docker e npm. Utilizzo illimitato, costo zero.

- **Leggero, funziona ovunque.** Costruito e testato su un Raspberry Pi — se funziona lì, funziona ovunque. Consumo minimo di risorse, nessuna infrastruttura pesante necessaria, funziona 24/7 su hardware a basso consumo.

- **Ricerca + navigazione in un unico kit.** Nessuna integrazione manuale necessaria. Ricerca e navigazione sono due fasi distinte, entrambe coperte.

- **Escalation automatica della navigazione.** Se Camofox viene bloccato da Cloudflare/Akamai, l'agente passa automaticamente a CloakBrowser.

- **Prestazioni intelligenti.** SearXNG per la fase di ricerca (millisecondi). Camofox e CloakBrowser vengono usati solo per navigare i siti che ne hanno effettivamente bisogno.

- **Scelta automatica dell'agente.** L'agente AI decide quale strumento usare: SearXNG per la ricerca iniziale, Camofox per la navigazione, CloakBrowser se il sito è protetto. Zero intervento umano.

- **Progettato contro le allucinazioni.** La modalità Deep Research della skill impone un flusso "prima cerca, poi rispondi": l'agente deve verificare ogni affermazione fattuale su fonti web live, incrociare più fonti e mai indovinare. Niente più risposte inventate.

- **Completamente personalizzabile.** La SKILL.md è testo semplice. Puoi modificare le regole principali, aggiungere le tue, rimuovere ciò che non ti serve. Adattala al tuo flusso di lavoro, al tuo team, ai tuoi standard.

- **Stealth nativo.** CloakBrowser rileva automaticamente le sfide di Cloudflare, Akamai, DataDome, Imperva, PerimeterX e DDoS-Guard, e attende che si risolvano prima di estrarre il contenuto.

- **Funziona con qualsiasi agente.** La SKILL.md è scritta per OpenCode, ma la logica è identica per qualsiasi agente AI. Stesso README, stesso package.json, tutto funziona ovunque. Chiedi semplicemente al tuo agente di convertire la skill per il suo ambiente.

## Perché è diverso

La maggior parte degli strumenti web per AI agent si ferma dove inizia il muro: quando un sito presenta una sfida Cloudflare o Akamai, restituiscono un errore e l'agente si arrende. browser-search è progettato per attraversarlo, invece.

- **Ricerca → navigazione → bypass in un'unica skill.** Nessuna integrazione manuale, nessun costo per query, nessuna API key da acquistare.
- **Escalation a tre livelli.** SearXNG per ricerche in millisecondi, Camofox per il ~90% dei siti standard, CloakBrowser quando il sito gioca sporco — automaticamente, senza intervento umano.
- **Risultati anti-bot provati.** CloakBrowser applica 58 patch a livello di sorgente C++ e ottiene 0.9 su reCAPTCHA v3 (livello umano, verificato lato server), superando Cloudflare, Turnstile, DataDome, Akamai, Imperva, PerimeterX e DDoS-Guard — dove altri strumenti restituiscono solo `blocked_by_challenge`.
- **Gratuito, privato, self-hosted.** SearXNG, Camofox e CloakBrowser girano tutti sulla tua macchina. Costo zero, illimitato, nulla a consumo.

Dove gli altri strumenti si arrendono, browser-search continua.

## 🏆 Stato dell'arte

Questi tre strumenti sono stati scelti perché rappresentano al momento lo stato dell'arte di quanto disponibile sul mercato. Una skill come questa è pensata per evolversi: quando usciranno strumenti migliori, basterà aggiornare qualche riga nella SKILL.md per sostituirli. 🔄

⭐ **Metti una stella al repo e seguici** per restare sempre aggiornato su nuovi strumenti, miglioramenti del flusso e aggiornamenti dell'orchestrazione. 🚀

## Architettura

```
┌─────────────────────────────────────────────────────────┐
│                    browser-search                        │
│                                                         │
│  ┌──────────────┐                                       │
│  │   Ricerca    │                                       │
│  │               │                                       │
│  │  SearXNG      │  motori di ricerca → URL             │
│  │  (Docker)     │  risultati JSON, veloci              │
│  │  :8080        │                                       │
│  └──────────────┘                                       │
│         │                                                │
│         │ risultati pronti → navigare                    │
│         ↓                                                │
│  ┌─────────────────────────────────────┐                │
│  │          Navigazione                 │                │
│  │                                      │                │
│  │  ┌──────────────┐                   │                │
│  │  │   Camofox    │  browser + REST   │                │
│  │  │  (Docker)    │  JS, click, eval  │                │
│  │  │  :9377       │                   │                │
│  │  └──────┬───────┘                   │                │
│  │         │                           │                │
│  │         │ se bloccato               │                │
│  │         ↓                           │                │
│  │  ┌──────────────┐                   │                │
│  │  │ CloakBrowser │  Chromium stealth │                │
│  │  │   (npm)      │  anti-bot, proxy  │                │
│  │  └──────────────┘                   │                │
│  └─────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────┘
```

## Come funziona

### Fase 1 — Ricerca con SearXNG

Container Docker su `localhost:8080`. Metamotore che interroga Google, Wikipedia, Bing, DuckDuckGo e molti altri simultaneamente. Output JSON con titoli, snippet e URL.

**Esempio:**

```bash
node scripts/searxng/searxng.mjs search "largest llm benchmark 2026"
```

L'agente ora ha un elenco di URL da visitare e decide autonomamente se navigarli con Camofox o CloakBrowser in base al sito.

### Fase 2 — Navigazione con Camofox

Container Docker su `localhost:9377`. Espone un browser Firefox completo tramite API REST. L'agente può creare schede, navigare, cliccare, scorrere, eseguire JavaScript arbitrario e strutturare dati.

**Include:** Readability.js di Mozilla per estrarre articoli puliti, rimuovendo navigazione, barra laterale e pubblicità (~70% di risparmio token).

**Comandi principali:**

```bash
# Single-URL extraction (Readability.js, auto-fallback to snapshot)
node scripts/camofox/camofox.mjs readability "https://example.com"

# JavaScript evaluation
node scripts/camofox/camofox.mjs evaluate "https://example.com" "document.title"

# Accessibility snapshot
node scripts/camofox/camofox.mjs snapshot "https://example.com"
```

### Fase 3 — Navigazione con CloakBrowser (quando Camofox non basta)

Pacchetto npm basato su Playwright + `cloakbrowser`. Avvia un browser Chromium con impronta digitale avanzata per bypassare Cloudflare, Akamai, DataDome e altri sistemi anti-bot. Rilevamento automatico delle sfide con attesa e riprova.

**Script disponibili:**

- `cloak-fetch.mjs` — fetch universale con rilevamento sfide
- `cloak-script.mjs` — esecuzione script Playwright personalizzato

**Esempio:**

```bash
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com"
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com" --proxy socks5://... --geoip

# Markdown output (requires: pip install markitdown)
node scripts/cloak/cloak-fetch.mjs "https://example.com" --format markdown
```

> **Nota sulle versioni:** browser-search fissa CloakBrowser `^0.6.3` e Playwright Core `1.64.1`. CloakBrowser 0.6 richiede Node.js 20.19+ oppure 22.12+. La skill usa il binario gratuito di CloakBrowser (Chromium 146; 145 su macOS), che non richiede alcuna chiave di licenza; gli aggiornamenti del wrapper (supporto Linux arm64, download del binario più sicuro, fingerprint stabile per ogni profilo persistente, azioni humanize più affidabili) valgono anche per esso. Non aggiornare CloakBrowser oltre la 0.6: dalla 0.7 ogni avvio richiede una chiave di licenza (quella gratuita, ottenuta via email, consente una sola sessione concorrente; per averne di più serve un piano Pro a pagamento). Per questo la skill nasconde l'avviso "Update available" di CloakBrowser, e `scripts/check.sh` segnala se è installata una versione più recente.

## Perché sia Camofox che CloakBrowser?

Perché velocità e stealth sono un compromesso, e lo strumento giusto dipende dal sito.

**Camofox — veloce, strutturato, persistente.**
Camofox avvolge Camoufox (un fork di Firefox a livello C++) in una API REST con un browser sempre caldo. Dopo un avvio a freddo di ~1-3s, ogni richiesta è quasi istantanea. I suoi snapshot di accessibilità sono ~90% più piccoli dell'HTML grezzo, con riferimenti a elementi stabili (e1, e2, ...) per un'interazione affidabile. Gestisce ~90% dei siti che non usano protezione anti-bot avanzata: articoli, documenti, motori di ricerca, pagine web standard.

**CloakBrowser — stealth, anti-bot, on-demand.**
CloakBrowser avvia una nuova istanza Chromium per richiesta (~1-3s di avvio ogni volta). Usa impronte digitali avanzate, supporto proxy, geoip e rilevamento automatico delle sfide per bypassare Cloudflare, Akamai, DataDome, Imperva, PerimeterX e DDoS-Guard. È l'ultima risorsa per il ~10% dei siti che bloccano Camofox.

**Numeri reali:**

| Strumento | Cloudflare standard | Cloudflare Turnstile | DataDome |
|---|---|---|---|
| **Camoufox** (motore Camofox) | fino a **~92%** [¹] | **~65-78%** [¹] | **60-75%** [¹] |
| **Playwright Stealth** | ~70-80% [¹] | ~40-55% [¹] | ~30-50% [¹] |

- **CloakBrowser** applica **58 patch a livello di codice sorgente C++** e ottiene **0.9 reCAPTCHA v3** (livello umano, verificato dal server), superando tutti i principali test anti-bot inclusi Cloudflare Turnstile e FingerprintJS [²]
- **Camofox** avvio a freddo: **~1-3s** (una tantum, poi ~0ms per richiesta via API REST calda) [³]
- **Playwright/Chromium** avvio a freddo: **~0.5-6s** (ogni avvio, varia in base all'ambiente) [⁴]

Camofox gestisce il percorso veloce. CloakBrowser gestisce i casi limite. Insieme coprono l'intero web senza lacune. L'agente decide quale usare.

### Fonti

¹ "Camoufox Vs Playwright Stealth: Complete Comparison & Alternatives (2026)" — [blog.send.win](https://blog.send.win/camoufox-vs-playwright-stealth-complete-comparison-alternatives-2026/)
² CloakBrowser README — [github.com/cloakhq/cloakbrowser](https://github.com/cloakhq/cloakbrowser)
³ camoufox-pi README (cold start comparison) — [github.com/MonsieurBarti/camoufox-pi](https://github.com/MonsieurBarti/camoufox-pi)
⁴ Playwright issue #4345 (launch time variability) — [github.com/microsoft/playwright/issues/4345](https://github.com/microsoft/playwright/issues/4345)

## Installazione

### Passo 1 — Installa la skill

Installa la definizione della skill nel tuo agente AI con un solo comando:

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

Funziona con oltre 70 agenti AI tra cui OpenCode, Claude Code, Cursor, GitHub Copilot e altri.

### Passo 2 — Configura l'infrastruttura

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
```

CloakBrowser viene installato con npm (richiede `npm install` + download binario via `ensureBinary`). SearXNG e Camofox richiedono container Docker separati — assicurati che siano in esecuzione prima di usare la skill.

Mostra questo README al tuo agente AI per un'installazione completa adattata al tuo ambiente e piattaforma.

browser-search non fornisce file docker-compose o script di installazione specifici per piattaforma. Il tuo agente AI legge i riferimenti sottostanti e adatta automaticamente il setup al tuo sistema operativo, architettura e ambiente.

**Panoramica servizi:**

| Servizio | Come | Riferimento |
|---|---|---|
| SearXNG | Docker, `:8080` | [docs.searxng.org](https://docs.searxng.org/admin/installation-docker.html) |
| Camofox | Docker, `:9377` | [github.com/jo-inc/camofox-browser](https://github.com/jo-inc/camofox-browser) |
| CloakBrowser | npm (requires `npm install` in skill dir + `ensureBinary`) | `scripts/cloak/cloak-fetch.mjs` |

**Configurazione di SearXNG (obbligatoria)**

L'installazione predefinita di SearXNG ha l'output JSON **disattivato**, e la skill ne ha bisogno: senza, lo script fallisce con `HTTP 403`. Nel `settings.yml` di SearXNG (la cartella `core-config` nell'installazione Docker ufficiale) usa:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # or set SEARXNG_SECRET
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

- `use_default_settings: true` mantiene motori e valori predefiniti allineati al progetto originale a ogni aggiornamento. Per attivare motori in più, aggiungi voci come `engines:` → `- name: seznam` con `disabled: false`.
- Tienilo in locale: collega SearXNG a `127.0.0.1` (`SEARXNG_HOST=127.0.0.1` in `.env`).
- Valkey/Redis **non serve** alla skill (SearXNG lo usa solo per il limiter, che resta spento).
- Se SearXNG non è su `http://127.0.0.1:8080`, imposta `SEARXNG_URL`.

**Per l'agente AI — leggi questi file:**

| File | Cosa contiene |
|---|---|
| `SKILL.md` | Skill completa: comandi, escalation, risoluzione problemi |
| `scripts/cloak/cloak-fetch.mjs` | Utilizzo CLI CloakBrowser e tutte le opzioni |
| `scripts/setup.sh` | Dipendenze di sistema |
| `scripts/check.sh` | Verifica post-installazione (esce con codice 1 se un componente non funziona) |
| `docker/setup.md` | Suggerimenti configurazione Docker |

**Nota:** `SKILL.md` è scritta per la sintassi di **OpenCode** (`exec`, `node scripts`). Se il tuo agente usa un formato diverso (Claude Code, Cursor, ecc.), leggila e converti i comandi nella sintassi del tuo agente prima di usare la skill.

## Variabili d'ambiente

| Variabile | Richiesta per | Default |
|---|---|---|
| `SEARXNG_URL` | SearXNG su un altro host o porta (URL base o `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_API_KEY` | evaluate, session, cleanup in Camofox | — |
| `CAMOFOX_ADMIN_KEY` | Endpoint stop di Camofox | — |
| `CAMOFOX_ACCESS_KEY` | Camofox avviato con `CAMOFOX_ACCESS_KEY` (protegge tutte le rotte tranne `/health`) | — |
| `CAMOFOX_URL` | Camofox su un altro host o porta | `http://localhost:9377` |
| `CAMOFOX_CONTAINER` | Container riavviato in caso di recupero (solo Camofox locale) | `camofox-browser` |

## Cosa NON fa questa skill

- **Social media.** Instagram, Facebook, TikTok, LinkedIn e Twitter/X richiedono l'accesso. `browser-search` non tenta di navigarli.
- **Scaricare file.** È in sola lettura (tranne screenshot espliciti).
- **Bypassare paywall.** Non aggira sistemi di pagamento o login.

## Sicurezza

browser-search include diversi livelli di protezione per la sicurezza:

### Protezioni integrate

- **Prevenzione SSRF.** Gli URL vengono validati prima della navigazione — IP interni (`127.x`, `10.x`, `192.168.x`, `169.254.x`), endpoint dei metadati cloud e domini `.internal`/`.local` sono bloccati. Anche la risoluzione DNS viene controllata per prevenire attacchi di DNS rebinding.
- **Sandbox degli script.** Gli script personalizzati (`cloak-script.mjs`) vengono eseguiti in una sandbox che limita la superficie API di Playwright (solo i metodi autorizzati su `page`, `browser`, `context` sono accessibili). Nota: le API Node.js rimangono disponibili — per un isolamento completo sarebbe necessario un `vm.Context`. Usa `--unsafe` per bypassare la sandbox e la protezione SSRF.
- **Protezione path traversal.** I percorsi di `--script` devono essere all'interno della directory della skill. I percorsi assoluti e l'attraversamento con `../` sono bloccati.
- **Rate limiting.** 30 richieste/minuto di default per prevenire DoS accidentale o attivazione anti-bot (usa `--no-rate-limit` per disabilitare).
- **Nomi file sicuri.** Gli screenshot usano UUID casuali invece di timestamp prevedibili.
- **Soppressione stack trace.** L'output degli errori omette gli stack trace di default. Usa `--verbose` per il debugging.

### Buone pratiche

- **Chiavi API.** Usa variabili d'ambiente (`$CAMOFOX_API_KEY`) o `--env-file` per Docker. Non incollare chiavi sulla riga di comando — appaiono in `ps aux` e nella cronologia della shell.
- **Binding Docker.** Usa sempre il prefisso `127.0.0.1:` per il port mapping (`-p 127.0.0.1:9377:9377`). Non esporre mai su `0.0.0.0`.
- **Codifica URL.** Gli script deterministici gestiscono la codifica internamente. Nessun escaping manuale necessario.
- **Versioni bloccate.** Le dipendenze usano versioni esatte (nessun range con `^`) e `package-lock.json` per build riproducibili.

### Audit

Esegui `bash scripts/audit.sh` per verificare la postura di sicurezza della tua installazione.

### Rischi residui

- **Iniezione di prompt.** Un agente AI può essere indotto a compiere azioni dannose. Gli strumenti mitigano i danni ma non possono impedire un agente completamente compromesso.
- **Supply chain.** CloakBrowser scarica un binario Chromium da `cloakbrowser.dev`. Il binario è verificato tramite SHA-256 ma è proprietario.
- **Automazione browser.** Qualsiasi strumento con accesso al browser ha rischi intrinseci. Esegui in ambienti isolati quando possibile.

## Partecipa

browser-search è open source e gratuito. Se lo trovi utile:

- ⭐ **Metti una stella sul repo** — aiuta altri a scoprirlo
- 🐛 **Apri un issue** — segnala bug o suggerisci funzionalità
- 🔀 **Invia una PR** — correggi, migliora, estendi
- 💬 **Condividilo** — con il tuo team, su Reddit, Twitter, Discord
- 🧠 **Adattalo** — fanne un fork, modifica SKILL.md, rendilo tuo

Ogni contributo, per quanto piccolo, lo rende migliore.

## FAQ

Vedi [FAQ.md](../FAQ.md) per le domande frequenti su installazione, architettura, decisioni di progettazione e problemi comuni.

## Licenza

MIT
