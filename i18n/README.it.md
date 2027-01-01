<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>Permetti al tuo agente AI di cercare sul web e leggere le pagine che trova, comprese molte di quelle che bloccano i bot.</b><br>
  Gratis, sul tuo computer, senza chiavi API.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  Funziona con OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw e altri agenti che supportano le skill.
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <b>Italiano</b></p>

## Guardala all'opera

<p align="center">
  <img src="../img/demo.gif" alt="Demo: l'agente trova il voto IMDb di The Odyssey e il prezzo di una RTX 4090 usata, anche da pagine che bloccano una lettura semplice" width="760">
</p>

<details>
<summary><b>Cosa restituisce lo script quando una pagina è bloccata</b></summary>

<br>

Britannica ha rifiutato la richiesta semplice, quindi lo script ha aperto la pagina con un browser nella stessa chiamata:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// output reale, abbreviato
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

Questi comandi non li scrivi mai tu: fai una domanda e l'agente li esegue.

</details>

⭐ **Ti è utile? Una stella aiuta altre persone a trovarla.**

## Per iniziare

Servono **Docker**, **Node.js** (22.20 o superiore per `npx skills`, oppure 20.19 o superiore [clonando il repo](#install-without-npx-skills)) e circa 5 GB di spazio su disco.

**1. Aggiungi la skill al tuo agente:**

```bash
npx skills add Johell1NS/browser-search
```

**2. Incolla questo al tuo agente**, che adatta l'installazione al tuo sistema:

```text
Configura la skill browser-search su questo computer. È già installata come skill: trova la sua cartella e lavora da lì.

1. Leggi SKILL.md e docker/setup.md.
2. Nella cartella della skill esegui `npm install`, poi `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. Avvia SearXNG e Camofox con Docker come descritto in docker/setup.md, adattando i comandi al mio sistema. Se sono già attivi, usali. Pubblica le loro porte solo su 127.0.0.1 e attiva l'output JSON nel settings.yml di SearXNG.
4. Genera valori casuali per CAMOFOX_API_KEY e CAMOFOX_ADMIN_KEY. Passali al container con un file .env e imposta gli stessi valori come variabili d'ambiente permanenti per gli script. Non mostrarli.
5. Esegui `bash scripts/check.sh` e correggi ciò che segnala, finché tutti i controlli passano.
6. Provala: fai una ricerca con scripts/searxng/searxng.mjs, leggi uno dei risultati con scripts/smart-extract.mjs e dimmi com'è andata.

Chiedimi prima di modificare o rimuovere un container che esiste già.
```

**3. Chiedi qualcosa:**

> Cerca sul web i limiti attuali della replica logica di PostgreSQL e cita le fonti.

Non c'è un `docker-compose.yml` già pronto, ed è voluto: il tuo agente legge la guida e costruisce l'installazione adatta al tuo sistema operativo e al tuo hardware.

## Cosa ottiene il tuo agente

- **Un solo comando per leggere qualsiasi pagina.** Prima parte una richiesta semplice, e la risposta si tiene solo se è sicuramente completa. Le altre pagine si aprono con Camofox, e quelle che non riesce a leggere vengono riprovate con CloakBrowser, senza lasciare decisioni all'agente.
- **Non solo pagine web.** PDF, feed RSS e Atom, sitemap, file JSON e CSV. Le 194 pagine della [specifica HTTP](https://www.rfc-editor.org/rfc/rfc9110.pdf) arrivano con una sola chiamata. Può anche trovare immagini e salvarle, così l'agente può guardarle.
- **Molti motori di ricerca insieme.** SearXNG li interroga tutti e segnala i risultati trovati da più motori. Se qualche motore non risponde, il risultato lo dice.
- **Testo pulito.** Menu, pubblicità e avvisi sui cookie vengono tolti dove possibile, così l'agente ci spreca meno token.
- **Solo le righe che servono.** L'agente può cercare alcune parole in una pagina o in un PDF lungo e ricevere soltanto le righe che le contengono.
- **Errori visibili.** Una pagina che resta bloccata torna come `ok: false` con il motivo, così l'agente non la scambia per il contenuto.
- **Riparazione automatica.** Se Camofox o SearXNG smettono di rispondere sul tuo computer, gli script li riavviano e proseguono.
- **Risposte basate su fonti.** La skill dice all'agente di cercare prima, confrontare più fonti e citarle. Questo riduce le risposte inventate, ma nessuno strumento può escluderle.

## Come funziona

```text
domanda → SearXNG (cerca) → richiesta semplice (senza browser)
  → Camofox (se serve un browser) → CloakBrowser (solo se bloccato)
  → risposta con le fonti
```

| Strumento | Compito | Come gira |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | Trova le pagine interrogando molti motori di ricerca | Docker, porta 8080 |
| Richiesta semplice | Legge i file di testo e le pagine il cui HTML è già completo, senza browser | Node.js, con il pacchetto npm [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | Legge le pagine che hanno bisogno di un browser, con uno basato su Firefox sempre acceso | Docker, porta 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | Riprova le pagine bloccate con un Chromium stealth, avviato solo quando serve | Pacchetto npm |

Perché due browser? Camofox resta aperto e gestisce la maggior parte dei siti. CloakBrowser riparte da zero ogni volta, ma supera alcune protezioni che fermano Camofox.

Le regole che l'agente segue sono in [SKILL.md](../SKILL.md): testo semplice, che puoi modificare.

## Il confronto

| | browser-search | API esterne di ricerca e scraping | Semplice lettura di pagina |
|---|---|---|---|
| Costo | Gratis, sul tuo hardware | Di solito a consumo | Gratis |
| Chiave API | No | Di solito | No |
| Pagine in JavaScript | Sì | Di solito | No |
| Pagine bloccate | Riprovate con un browser stealth | Dipende dal servizio | Restituisce l'errore |
| Chi vede le tue ricerche | I motori di ricerca e i siti | Anche il fornitore | Il sito |
| Installazione | Docker, Node.js, circa 5 GB | Nessuna | Nessuna |

Un'API esterna è più adatta se raccogli dati su larga scala o non puoi usare Docker.

## Limiti

- **Alcuni siti dicono comunque di no.** Le protezioni più severe possono fermare entrambi i browser. Dipende dal sito e dal tuo indirizzo IP.
- **I motori di ricerca possono rallentarti.** Non c'è una quota, ma possono sospendere un indirizzo che invia troppe richieste. Lo script le distanzia.
- **Niente social.** Instagram, Facebook, TikTok, LinkedIn, X e Reddit chiedono il login o bloccano i bot. L'agente usa solo ciò che mostrano i risultati di ricerca.
- **Niente contenuti a pagamento né login.** La skill non li aggira.
- **Quasi nessun download.** Legge pagine e file di testo. Gli unici file che salva per te sono le immagini, gli screenshot e i PDF che chiedi.

## Sicurezza

- **Tienila in locale.** Pubblica le porte Docker solo su `127.0.0.1` e conserva le chiavi in variabili d'ambiente o in un file `.env`, mai nella riga di comando.
- **La tua rete resta privata.** Le richieste semplici ed entrambi i browser rifiutano gli indirizzi del tuo computer e della tua rete locale, anche quando è un sito a reindirizzare lì. I link cliccati in una scheda aperta e gli script personali non vengono controllati. Per leggere le tue pagine locali imposta `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **Script personali.** `cloak-script.mjs` limita le funzioni del browser che uno script può usare, ma non Node.js. Esegui solo script di cui ti fidi.
- **Istruzioni nascoste nelle pagine (prompt injection).** Una pagina web può contenere testo scritto per ingannare un agente. Attenzione agli agenti che possono agire anche sui tuoi file o account.
- **Il Chromium di CloakBrowser è proprietario.** È gratuito e la sua integrità viene verificata al download, ma il codice sorgente non è pubblico.

`bash scripts/audit.sh` controlla la tua installazione.

## Riferimenti

<details>
<summary id="install-without-npx-skills"><b>Installazione senza <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

Poi indica al tuo agente il file `SKILL.md` e dagli il prompt della sezione [Per iniziare](#per-iniziare).

</details>

<details>
<summary><b>Errore <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` copia i file della skill ma non installa i suoi pacchetti. Nella cartella della skill esegui:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>Configurazione di SearXNG (obbligatoria)</b></summary>

<br>

L'output JSON di SearXNG è disattivato in partenza, e senza lo script fallisce con `HTTP 403`. In `settings.yml`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # oppure imposta SEARXNG_SECRET
  limiter: false           # istanza locale: il limiter bloccherebbe le richieste JSON dello script
search:
  formats: [html, json]
```

Valkey/Redis non serve. Altri motori, tempi di sospensione e opzioni del container sono in [docker/setup.md](../docker/setup.md).

</details>

<details>
<summary><b>Variabili d'ambiente</b></summary>

<br>

| Variabile | A cosa serve | Predefinito |
|---|---|---|
| `SEARXNG_URL` | SearXNG su un altro host o un'altra porta (URL di base o `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox su un altro host o un'altra porta | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Esecuzione di JavaScript, sessioni e pulizia in Camofox | nessuno |
| `CAMOFOX_ADMIN_KEY` | Riavvio del browser dentro Camofox | nessuno |
| `CAMOFOX_ACCESS_KEY` | Camofox avviato con una chiave di accesso, che protegge tutte le rotte tranne `/health` | nessuno |
| `CAMOFOX_CONTAINER` | Container da riavviare durante una riparazione (solo Camofox locale) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` permette all'agente di aprire le pagine del tuo computer e della tua rete locale | nessuno |

</details>

<details>
<summary><b>Perché CloakBrowser resta alla versione 0.6</b></summary>

<br>

Dalla 0.7 ogni avvio richiede una chiave di licenza, e quella gratuita permette una sola sessione alla volta. La versione 0.6 con il suo browser gratuito (Chromium 146, 145 su macOS) non chiede chiavi. È una versione più vecchia, quindi le protezioni recenti possono riconoscerla più facilmente. La skill nasconde l'avviso "Update available" e `scripts/check.sh` ti avverte se è installata una versione più nuova.

</details>

<details>
<summary><b>Perché una skill e non un server MCP?</b></summary>

<br>

Un server MCP spesso mette nel contesto dell'agente la descrizione di tutti i suoi strumenti fin dall'inizio. Una skill aggiunge solo il nome e una breve descrizione: le istruzioni complete vengono caricate quando l'agente ne ha bisogno. Inoltre è testo semplice che puoi leggere e modificare, senza un altro server da far girare.

</details>

<details>
<summary><b>File per il tuo agente</b></summary>

<br>

| File | Contenuto |
|---|---|
| [SKILL.md](../SKILL.md) | Regole, comandi e opzioni |
| [docker/setup.md](../docker/setup.md) | Installazione con Docker, diagnostica e aggiornamenti |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | Screenshot, clic, sessioni, proxy |
| [scripts/check.sh](../scripts/check.sh) | Controllo generale, termina con codice 1 se qualcosa non funziona |

I comandi in `SKILL.md` iniziano con `exec`, come in OpenCode. Gli altri agenti eseguono la parte `node ...` nella propria shell.

</details>

## Partecipa

[Apri una issue](https://github.com/Johell1NS/browser-search/issues) per un bug o per un sito che non funziona, chiedi nelle [Discussions](https://github.com/Johell1NS/browser-search/discussions) o invia una pull request. Le novità sono su [X](https://x.com/Johell1NS).

## Licenza

[MIT](../LICENSE). SearXNG, Camofox e CloakBrowser hanno le loro licenze.
