<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>Lass deinen KI-Agenten im Web suchen und die gefundenen Seiten lesen, auch viele, die Bots blockieren.</b><br>
  Kostenlos, auf deinem eigenen Rechner, ohne API-Schlüssel.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  Funktioniert mit OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw und anderen Agenten, die Skills unterstützen.
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <b>Deutsch</b> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## So sieht es aus

<p align="center">
  <img src="../img/demo.gif" alt="Demo: Der Agent findet die IMDb-Bewertung von The Odyssey und den Preis einer gebrauchten RTX 4090, auch auf Seiten, die einen einfachen Abruf blockieren" width="760">
</p>

<details>
<summary><b>Was das Skript zurückgibt, wenn eine Seite blockiert ist</b></summary>

<br>

Britannica lehnte die einfache Anfrage ab, also öffnete das Skript die Seite im selben Aufruf mit einem Browser:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// echte Ausgabe, gekürzt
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

Diese Befehle tippst du nie selbst: Du stellst eine Frage, und der Agent führt sie aus.

</details>

⭐ **Nützlich für dich? Ein Stern hilft anderen, den Skill zu finden.**

## Schnellstart

Du brauchst **Docker**, **Node.js** (22.20 oder neuer für `npx skills`, oder 20.19 oder neuer [mit einem Git-Klon](#install-without-npx-skills)) und etwa 5 GB Speicherplatz.

**1. Füge den Skill deinem Agenten hinzu:**

```bash
npx skills add Johell1NS/browser-search
```

**2. Gib deinem Agenten diesen Text**, er passt die Einrichtung an dein System an:

```text
Richte den Skill browser-search auf diesem Computer ein. Er ist bereits als Skill installiert: Finde seinen Ordner und arbeite von dort aus.

1. Lies SKILL.md und docker/setup.md.
2. Führe im Ordner des Skills `npm install` aus, danach `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. Starte SearXNG und Camofox mit Docker wie in docker/setup.md beschrieben und passe die Befehle an mein System an. Wenn sie schon laufen, benutze sie. Veröffentliche ihre Ports nur auf 127.0.0.1 und aktiviere die JSON-Ausgabe in der settings.yml von SearXNG.
4. Erzeuge zufällige Werte für CAMOFOX_API_KEY und CAMOFOX_ADMIN_KEY. Übergib sie dem Container mit einer .env-Datei und setze dieselben Werte als dauerhafte Umgebungsvariablen für die Skripte. Gib sie nicht aus.
5. Führe `bash scripts/check.sh` aus und behebe, was gemeldet wird, bis alle Prüfungen bestanden sind.
6. Teste den Skill: Starte eine Suche mit scripts/searxng/searxng.mjs, lies eines der Ergebnisse mit scripts/smart-extract.mjs und sag mir, wie es gelaufen ist.

Frag mich, bevor du einen bereits vorhandenen Container änderst oder entfernst.
```

**3. Frag etwas:**

> Suche im Web nach den aktuellen Einschränkungen der logischen Replikation von PostgreSQL und nenne deine Quellen.

Es gibt absichtlich keine fertige `docker-compose.yml`: Dein Agent liest die Anleitung und baut die Einrichtung, die zu deinem Betriebssystem und deiner Hardware passt.

## Was dein Agent bekommt

- **Ein Befehl für jede Seite.** Zuerst kommt eine einfache Anfrage, und ihre Antwort wird nur behalten, wenn sie sicher vollständig ist. Die anderen Seiten werden mit Camofox geöffnet, und was er nicht lesen kann, wird mit CloakBrowser erneut versucht, ohne dass der Agent etwas entscheiden muss.
- **Mehr als Webseiten.** PDFs, RSS- und Atom-Feeds, Sitemaps, JSON- und CSV-Dateien. Die 194 Seiten der [HTTP-Spezifikation](https://www.rfc-editor.org/rfc/rfc9110.pdf) kommen mit einem einzigen Aufruf zurück. Er kann auch Bilder finden und speichern, damit der Agent sie ansehen kann.
- **Viele Suchmaschinen auf einmal.** SearXNG fragt sie gemeinsam ab, und Ergebnisse, die mehrere Suchmaschinen gefunden haben, sind markiert. Wenn einige ausfallen, steht das in der Ausgabe.
- **Sauberer Text.** Menüs, Werbung und Cookie-Banner werden möglichst weggelassen, damit der Agent weniger Tokens dafür verbraucht.
- **Nur die nötigen Zeilen.** Der Agent kann in einer Seite oder einem langen PDF nach Wörtern suchen und bekommt nur die Zeilen, in denen sie vorkommen.
- **Sichtbare Fehler.** Eine Seite, die blockiert bleibt, kommt als `ok: false` mit dem Grund zurück. So hält der Agent sie nicht für den Inhalt.
- **Automatische Reparatur.** Wenn Camofox oder SearXNG auf deinem Rechner nicht mehr antworten, starten die Skripte sie neu und machen weiter.
- **Antworten mit Quellen.** Der Skill weist den Agenten an, zuerst zu suchen, mehrere Quellen zu vergleichen und sie zu nennen. Das verringert erfundene Antworten, aber kein Werkzeug kann sie ausschließen.

## So funktioniert es

```text
Frage → SearXNG (sucht) → einfache Anfrage (ohne Browser)
  → Camofox (wenn ein Browser nötig ist) → CloakBrowser (nur bei Blockade)
  → Antwort mit Quellen
```

| Werkzeug | Aufgabe | Läuft als |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | Findet Seiten über viele Suchmaschinen | Docker, Port 8080 |
| Einfache Anfrage | Liest Textdateien und Seiten, deren HTML schon vollständig ist, ohne Browser | Node.js, mit dem npm-Paket [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | Liest die Seiten, die einen Browser brauchen, mit einem Firefox-basierten, der immer läuft | Docker, Port 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | Versucht blockierte Seiten erneut mit einem Stealth-Chromium, der nur bei Bedarf startet | npm-Paket |

Warum zwei Browser? Camofox bleibt offen und bewältigt die meisten Seiten. CloakBrowser startet jedes Mal neu, kommt aber durch manche Schutzmaßnahmen, die Camofox aufhalten.

Die Regeln, denen der Agent folgt, stehen in [SKILL.md](../SKILL.md): reiner Text, den du bearbeiten kannst.

## Der Vergleich

| | browser-search | Gehostete Such- und Scraping-APIs | Einfacher Seitenabruf |
|---|---|---|---|
| Kosten | Kostenlos, auf deiner Hardware | Meist nach Nutzung | Kostenlos |
| API-Schlüssel | Nein | Meist | Nein |
| Mit JavaScript gebaute Seiten | Ja | Meist | Nein |
| Blockierte Seiten | Neuer Versuch mit einem Stealth-Browser | Hängt vom Dienst ab | Gibt den Fehler zurück |
| Wer deine Suchen sieht | Die Suchmaschinen und die Websites | Auch der Anbieter | Die Website |
| Einrichtung | Docker, Node.js, etwa 5 GB | Keine | Keine |

Eine gehostete API passt besser, wenn du in großem Umfang scrapst oder Docker nicht nutzen kannst.

## Grenzen

- **Manche Websites sagen trotzdem Nein.** Die strengsten Schutzmaßnahmen können beide Browser aufhalten. Das Ergebnis hängt von der Website und deiner IP-Adresse ab.
- **Suchmaschinen können dich ausbremsen.** Es gibt kein Kontingent, aber sie können eine Adresse sperren, die zu viele Anfragen sendet. Das Skript verteilt sie zeitlich.
- **Keine sozialen Netzwerke.** Instagram, Facebook, TikTok, LinkedIn, X und Reddit verlangen eine Anmeldung oder blockieren Bots. Der Agent nutzt nur, was die Suchergebnisse zeigen.
- **Keine Bezahlschranken, keine Anmeldungen.** Der Skill umgeht sie nicht.
- **Fast keine Downloads.** Er liest Seiten und Textdateien. Die einzigen Dateien, die er für dich speichert, sind die Bilder, Screenshots und PDFs, um die du bittest.

## Sicherheit

- **Halte es lokal.** Veröffentliche die Docker-Ports nur auf `127.0.0.1` und bewahre die Schlüssel in Umgebungsvariablen oder in einer `.env`-Datei auf, nie auf der Befehlszeile.
- **Dein Netzwerk bleibt privat.** Einfache Anfragen und beide Browser lehnen die Adressen deines Computers und deines lokalen Netzwerks ab, auch wenn eine Website dorthin weiterleitet. In einem offenen Tab angeklickte Links und eigene Skripte werden nicht geprüft. Um deine eigenen lokalen Seiten zu lesen, setze `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **Eigene Skripte.** `cloak-script.mjs` begrenzt, welche Browserfunktionen ein Skript nutzen kann, aber nicht Node.js selbst. Führe nur Skripte aus, denen du vertraust.
- **Prompt Injection.** Eine Webseite kann Text enthalten, der einen Agenten täuschen soll. Sei vorsichtig mit Agenten, die auch auf deine Dateien oder Konten zugreifen können.
- **Das Chromium von CloakBrowser ist proprietär.** Es ist kostenlos nutzbar und seine Prüfsumme wird beim Download geprüft, aber der Quellcode ist nicht öffentlich.

`bash scripts/audit.sh` prüft deine Installation.

## Referenz

<details>
<summary id="install-without-npx-skills"><b>Installation ohne <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

Verweise deinen Agenten danach auf `SKILL.md` und gib ihm den Prompt aus dem [Schnellstart](#schnellstart).

</details>

<details>
<summary><b>Fehler <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` kopiert die Dateien des Skills, installiert aber seine Pakete nicht. Führe im Ordner des Skills aus:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>SearXNG-Konfiguration (erforderlich)</b></summary>

<br>

Die JSON-Ausgabe von SearXNG ist standardmäßig ausgeschaltet, und ohne sie scheitert das Skript mit `HTTP 403`. In `settings.yml`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # oder SEARXNG_SECRET setzen
  limiter: false           # lokale Instanz: Der Limiter würde die JSON-Anfragen des Skripts blockieren
search:
  formats: [html, json]
```

Valkey/Redis wird nicht benötigt. Weitere Suchmaschinen, Sperrzeiten und Container-Optionen stehen in [docker/setup.md](../docker/setup.md).

</details>

<details>
<summary><b>Umgebungsvariablen</b></summary>

<br>

| Variable | Wofür sie da ist | Standardwert |
|---|---|---|
| `SEARXNG_URL` | SearXNG auf einem anderen Host oder Port (Basis-URL oder `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox auf einem anderen Host oder Port | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | JavaScript-Ausführung, Sitzungen und Aufräumen in Camofox | keiner |
| `CAMOFOX_ADMIN_KEY` | Neustart des Browsers in Camofox | keiner |
| `CAMOFOX_ACCESS_KEY` | Camofox mit Zugangsschlüssel gestartet, der jede Route außer `/health` schützt | keiner |
| `CAMOFOX_CONTAINER` | Container, der bei einer Reparatur neu gestartet wird (nur lokales Camofox) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` erlaubt dem Agenten, die Seiten deines Computers und deines lokalen Netzwerks zu öffnen | keiner |

</details>

<details>
<summary><b>Warum CloakBrowser bei Version 0.6 bleibt</b></summary>

<br>

Ab 0.7 braucht jeder Start einen Lizenzschlüssel, und der kostenlose Schlüssel erlaubt nur eine Sitzung gleichzeitig. Version 0.6 mit ihrem kostenlosen Browser (Chromium 146, 145 unter macOS) braucht keinen Schlüssel. Sie ist älter, daher können neuere Schutzmaßnahmen sie leichter erkennen. Der Skill blendet den Hinweis "Update available" aus, und `scripts/check.sh` warnt dich, wenn eine neuere Version installiert ist.

</details>

<details>
<summary><b>Warum ein Skill und kein MCP-Server?</b></summary>

<br>

Ein MCP-Server legt oft von Anfang an die Beschreibung aller seiner Werkzeuge in den Kontext des Agenten. Ein Skill fügt nur seinen Namen und eine kurze Beschreibung hinzu: Die vollständigen Anweisungen werden geladen, wenn der Agent sie braucht. Außerdem ist er reiner Text, den du lesen und bearbeiten kannst, ohne einen zusätzlichen Server zu betreiben.

</details>

<details>
<summary><b>Dateien für deinen Agenten</b></summary>

<br>

| Datei | Inhalt |
|---|---|
| [SKILL.md](../SKILL.md) | Regeln, Befehle und Optionen |
| [docker/setup.md](../docker/setup.md) | Einrichtung mit Docker, Diagnose und Aktualisierungen |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | Screenshots, Klicks, Sitzungen, Proxys |
| [scripts/check.sh](../scripts/check.sh) | Funktionsprüfung, endet mit Code 1, wenn etwas nicht funktioniert |

Die Befehle in `SKILL.md` beginnen mit `exec`, wie in OpenCode. Andere Agenten führen den Teil `node ...` in ihrer eigenen Shell aus.

</details>

## Mitmachen

[Eröffne ein Issue](https://github.com/Johell1NS/browser-search/issues) für einen Fehler oder eine Website, die nicht funktioniert, frag in den [Discussions](https://github.com/Johell1NS/browser-search/discussions) oder schick einen Pull Request. Neuigkeiten gibt es auf [X](https://x.com/Johell1NS).

## Lizenz

[MIT](../LICENSE). SearXNG, Camofox und CloakBrowser haben eigene Lizenzen.
