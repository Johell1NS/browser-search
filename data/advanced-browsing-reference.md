# Advanced browsing — direct script reference

For operations that `smart-extract.mjs` does not support (screenshots, interactive tabs, Cloak advanced features), use the underlying scripts directly.

## Camofox — `camofox.mjs`

Script: `<skill_dir>/scripts/camofox/camofox.mjs`

### Screenshot

```bash
exec node <skill_dir>/scripts/camofox/camofox.mjs screenshot <url> [output-path] [--fullpage]
```

`--fullpage` takes the whole page instead of the visible part (also with `tab screenshot`), and first loads the images that the page would load only while scrolling. A page longer than 32,767 px does not fit in one picture: the command stops with `ok: false` and says so. ⚠️ Writes a PNG file (breaks read-only rule).

The page is given time to settle before the picture is taken. The output has `httpStatus`: with 400 or higher the picture may show an error page or a CAPTCHA. `warning` says when the page was still empty (white picture) or still covered by the cookie box of Google.

### PDF download

```bash
exec node <skill_dir>/scripts/camofox/camofox.mjs pdf <url> [output-path]
```

Saves the complete PDF that the browser loaded (including PDFs behind a bot check) and returns `{pdf: <path>, bytes}`. To read the text of a PDF you do not need this command: `smart-extract` returns the text of every page, and with `--expr` (like `camofox.mjs evaluate`) the expression finds that text in `document.body.innerText`. `tab evaluate` instead sees the PDF viewer, with only the pages already drawn. Use `pdf` only when you need the file itself (images, tables, layout), and read it with your own PDF tools. Requires Camofox 1.16+, limit 50 MB. Fails with a clear error if the URL is not a PDF. ⚠️ Writes a file (breaks read-only rule); default path is in the system temp directory.

### Health & start

```bash
# Health check
exec node <skill_dir>/scripts/camofox/camofox.mjs health

# Start browser engine (if health shows browserRunning: false)
exec node <skill_dir>/scripts/camofox/camofox.mjs start

# Periodic storage cleanup + browser ready (smart-extract runs it once per call).
# Opens a test tab; if it does not open, restarts the browser, then the container if that is not enough
exec node <skill_dir>/scripts/camofox/camofox.mjs prepare

# Does the browser really open a tab? {"healthy": true|false} in about 25s at most (35s if other agents are reading)
exec node <skill_dir>/scripts/camofox/camofox.mjs probe
```

`health` can report a running browser that no longer opens tabs: use `probe` to check it, `prepare` to repair it.

### Interactive tabs — multi-step on the same tab

> ⚠️ Operate tabs sequentially — never in parallel.

```bash
exec node <skill_dir>/scripts/camofox/camofox.mjs tab open "<url>" [--wait]
exec node <skill_dir>/scripts/camofox/camofox.mjs tab snapshot <tabId>
exec node <skill_dir>/scripts/camofox/camofox.mjs tab click <tabId> <ref>
exec node <skill_dir>/scripts/camofox/camofox.mjs tab type <tabId> <ref> "<text>" [--submit] [--clear]
exec node <skill_dir>/scripts/camofox/camofox.mjs tab select <tabId> <ref> "<option name>"
exec node <skill_dir>/scripts/camofox/camofox.mjs tab press <tabId> <key>
exec node <skill_dir>/scripts/camofox/camofox.mjs tab scroll <tabId> [dir] [px]
exec node <skill_dir>/scripts/camofox/camofox.mjs tab navigate <tabId> "<url>"
exec node <skill_dir>/scripts/camofox/camofox.mjs tab evaluate <tabId> "<expression>"
exec node <skill_dir>/scripts/camofox/camofox.mjs tab screenshot <tabId> [output-path] [--fullpage]
exec node <skill_dir>/scripts/camofox/camofox.mjs tab close <tabId>
```

> **Stale refs:** Re-take a snapshot after every interaction — refs (`e1`, `e2`...) are regenerated. Close each tab you opened with `tab close <tabId>`. `tab close-all` and `stop` also close the tabs of the other agents that are using Camofox: use them only if you are sure that nobody else is.

> **Forms:** `--submit` presses Enter after typing, `--clear` empties the field first. Use `tab press` for keys such as `Enter`, `Escape`, `Tab`.

> **Drop-down menus:** always use `tab select`, with the ref of the menu (a `combobox`, or the button that opens it) and the name of the option. It works on the native menus and on those built by the page (Gradio, MUI, Radix, Ant Design...): it opens the menu by itself, so do not open it first. The options have no ref in the snapshot: an element with the same name and a ref is something else (e.g. the header of a table), and clicking it does not choose the option. Capitals and the symbols around the name (flags, asterisks) do not matter; for a native menu the value is accepted too. `selected` in the answer is the option chosen; with a name that is not in the menu, `error` lists its options. If the ref of an open menu has disappeared from the snapshot, `tab press <tabId> Escape` and take a new one.

> **Tables:** `snapshot` and `tab snapshot` give the rows of each table in `snapshot.structure.tables` (`headers`, `rows`, `rowCount`). The tables that draw only the rows in view are scrolled to collect all their rows, up to about 1,000, and then put back where they were: there is no need to scroll them, nor to read them from a screenshot. `rowsTruncated: true` means that some rows are missing, and `rowCount` is then how many the table should have; `columnsTruncated` and `columnCount` say the same of the columns. A table with `rowCount: 0` and `rowsTruncated: true` is usually in a tab of the page that is closed: open it and take a new snapshot. `tab evaluate` sees only the rows drawn at that moment, and on some pages (Gradio) also a hidden row that mixes the values of different rows: do not read these tables with it.

> **HTTP status:** On Camofox 1.15+, `tab open`, `evaluate`, `snapshot` and `readability` also return `httpStatus` and `navigationOk`. A status of 400 or higher does not always mean failure (some sites serve real content with a 403 after a challenge), so check the content too: `pageChars` is the length of the whole page (a 401, 403, 429 or 503 with a short page is a login, a challenge or a block page). `evaluate` always gives it, with `shortPage`, the text of the page when it is under 3,000 characters: read it to be sure that the expression ran on the right page. An image, a video or a sound gives `media` with its type and no text.

> **Expression errors:** when the expression of `evaluate` or `tab evaluate` fails, the result is `null` and `exprError` says why (the error thrown, a syntax error, or a value that cannot be returned). On a feed or another XML the expression can use both the XML elements (`document.querySelectorAll('item')`) and the source (`document.body.innerText`). XML with a syntax error is not shown by Firefox: `evaluate` then gives `xmlError`, and `smart-extract` reads it with CloakBrowser.

> **Intermediate pages:** `readability`, `evaluate`, `snapshot`, `screenshot` and `tab open --wait` wait for the real page when the site first shows the Anubis verification (at most 25s), the cookie page of YouTube/Google or the cookie box over the Google pages (the optional cookies are refused), or an empty page that loads the real one by script (at most 8s). When the real page does not open, the result has `interstitial` (`anubis` or `google-consent`): the content is not the page you asked for. A page that stays empty, or a Google box that stays open, gives a `warning` instead.

> **Storage:** Camofox persists cookies and localStorage of every visited site and never prunes them; a large file can exhaust the server heap when the session is recreated. `camofox.mjs` therefore resets the stored state automatically every 7 days (only when no session is active; consent banners and anti-bot cookies are regenerated on the next visit). `CAMOFOX_STORAGE_MAX_AGE_DAYS` changes the interval (`0` disables it), `CAMOFOX_STORAGE_MARKER` the marker file (default `~/.cache/browser-search/camofox-storage-reset`).

> **Several agents together:** the scripts coordinate by themselves through small files in `~/.browser-search/coordination` (same user, same computer). Starting or repairing Camofox is done by one process at a time, and only when no process has got an answer from it for 8 s (20 s if the session was not open). A repair closes every open tab, also the ones left by `tab open`: if a `tabId` is no longer valid, open the page again.

> **Timeouts:** when `smart-extract.mjs` gives a Camofox step a timeout, `camofox.mjs` stops itself slightly earlier (`CAMOFOX_DEADLINE_MS`) and closes the tabs it opened. The same happens on SIGTERM/SIGINT.

> **`tab open --wait`:** Waits for the page to settle (document complete and body text no longer growing, at most 2s) before returning the tabId. Useful for slow-loading sites where subsequent `tab evaluate` would otherwise see a half-rendered DOM. `readability`, `evaluate` and `snapshot` use the same adaptive wait, so static pages are read without a fixed delay.

> **Crashed tab:** when Camofox answers `410 page_crashed` / `browser_restarted` (marked retryable by the server), the scripts open a new tab once before giving up.

> **Lost tab:** the Camofox server closes the open tabs by itself when its browser uses too much memory (heavy pages do it within minutes), when it crashes, or after 3 pages in a row that do not open. A `tab` command on a tab that is gone gives `ok: false` and an `error` that starts with `the tab <tabId> is not open in Camofox`: open the page again with `tab open` and repeat the steps (clicks, filters, typed text), because the new tab starts from the beginning. Do not repeat the command with the old `tabId`.

> **Errors:** every command of `camofox.mjs` ends with a JSON, also when it fails: `ok: false` with the reason in `error`, and exit code 1.

> **Local addresses:** every command that opens an address (`camofox.mjs`, `smart-extract.mjs`, `save-images.mjs`, `cloak-fetch.mjs`) refuses those of this computer and of the local network, also when a name of the internet points to them or a website redirects to them: the error starts with `URL blocked`. A web page could otherwise lead the agent to a router or to a service that is open only on this computer. Links clicked in an open tab and pages changed by a script are not checked. To read your own local pages (a site under development, an intranet), set `BROWSER_SEARCH_ALLOW_LOCAL=1` in the environment of the agent: it is a choice of the user, the agent must not set it by itself. With Camofox in a container, `localhost` is the container itself: from there this computer is `host.docker.internal` (Docker Desktop) or the gateway of the Docker network (Linux).

> **Env vars:** `CAMOFOX_URL` (default `http://localhost:9377`) when Camofox runs on another host or port; `CAMOFOX_CONTAINER` (default `camofox-browser`) is the container started when it is stopped, or restarted when the server does not answer, the browser cannot recover by itself or tabs stay stuck after a browser restart (only when `CAMOFOX_URL` points to this machine); `CAMOFOX_API_KEY` (storage cleanup) and `CAMOFOX_ADMIN_KEY` (`/stop`) with the same values as in the container (see "API keys" in `docker/setup.md`); `CAMOFOX_ACCESS_KEY` when the Camofox server was started with it (sent as `Authorization: Bearer` on every request).

### Docker setup

```bash
docker start camofox-browser

docker run -d --name camofox-browser --restart unless-stopped \
  --ulimit core=0 \
  --shm-size=2g \
  --log-opt max-size=10m --log-opt max-file=3 \
  -v camofox-data:/root/.camofox \
  -e CAMOFOX_CRASH_REPORT_ENABLED=false \
  -e MAX_OLD_SPACE_SIZE=512 \
  -p 127.0.0.1:9377:9377 \
  --env-file .env \
  ghcr.io/jo-inc/camofox-browser:1.19.0
```

> **Windows / Git Bash:** prefix the command with `MSYS_NO_PATHCONV=1` (`MSYS_NO_PATHCONV=1 docker run -d ...`), otherwise `/tmp` and the other container paths are rewritten as Windows paths (e.g. `C:/Program Files/Git/tmp`) and Docker rejects them with `invalid mount path`. Not needed on Linux/macOS or in PowerShell.

Flag details (especially `--ulimit core=0`, which prevents core dumps from piling up, and `--shm-size=2g`, which prevents renderer crashes on heavy pages) in `<skill_dir>/docker/setup.md`.

---

## CloakBrowser — `cloak-fetch.mjs`

Script: `<skill_dir>/scripts/cloak/cloak-fetch.mjs`

### Several URLs at once

```bash
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://a.com" "https://b.com" "https://c.com" [--concurrency 2]
```

One browser launch for all URLs, a fresh context per URL (cookies and storage are not shared between them), `--concurrency` pages at a time (default 2). With one URL the output is a single JSON object; with several it is `{"results": [...]}` in the order given, a failed URL being `{"url", "error"}`. Not available with `--session` / `--persistent`.

### Output format

```bash
# Main article only (Mozilla Readability, same as Camofox; falls back to the page text)
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://example.com" --format readability

# Raw HTML
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://example.com" --format html

# Markdown (preserves headings, lists, links; needs `markitdown` on PATH, otherwise page text)
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://example.com" --format markdown
```

Every result has `httpStatus`, `challenge` (anti-bot system detected, or null) and `challengeResolved`; with HTTP 400 or higher, or `--expr`, also `pageChars`, the length of the whole page (and with `--expr` `shortPage`, its text when it is under 3,000 characters). `media` is the type of an image, a video or a sound, which has no text; `textFile: true` means a text file (JSON, CSV...); `onlyMenu` is how many characters the page shows apart from its menus, when they are nearly none. `cutTables` says how many rows or columns were read of the tables too long to be read whole. `interstitial` (`anubis` or `google-consent`) appears only when the page read is still the Anubis verification or the cookie page of YouTube/Google, not the one you asked for. With `--format readability`, `publishedTime` and `byline` come from the page metadata when it has them. With `--format readability`, `frames` lists the addresses of the frames that can hold a part of the page: their text is not in `content` (`smart-extract.mjs` adds it).

```bash
# Evaluate a JS expression on the loaded page (DOM element → its text, also inside lists and objects; object → JSON)
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://example.com" --expr "document.querySelector('h1')?.textContent"
```

With `--expr` the content is the expression's result (`format: "expr"`); `exprEmpty: true` when it returned nothing, `exprError` when it threw. `xml: true` means that the URL is a feed or another XML: the content (`text`, `readability`) is its whole source.

### Timing

Navigation waits for `domcontentloaded` (up to `--timeout`), then for network idle at most 5s. Some heavy pages show their whole text long before `domcontentloaded` fires: when the timeout expires and the page already has text, it is read anyway and the result has `partialLoad: true`. `--wait <ms>` (default 1000) is the maximum extra time for the page text to settle and ends earlier on static pages. A page that is still loading data or computing is then given up to 10 s more, and `changing: true` means that it was still changing at the end. A detected challenge is given up to 20s to resolve.

### Lazy loading (scroll)

```bash
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://ebay.com/..." --scroll
```

### Persistent session

Cookie sessions survive restarts (per-origin profile).

```bash
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://protected-site.com" --session
```

### Proxy + geoip

For sites that block datacenter IPs.

```bash
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://..." --proxy "socks5://user:pass@proxy:1080" --geoip
```

Add `--webrtc-auto` to prevent WebRTC IP leaks.

### Custom fingerprint

```bash
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://..." --seed 12345 --platform windows
```

### Slow sites (retry + timeout)

```bash
exec node <skill_dir>/scripts/cloak/cloak-fetch.mjs "https://..." --retry 3 --timeout 60000 --wait 5000
```

### Screenshot

⚠️ Writes PNG file — breaks read-only rule. Pass URL as positional arg after the script path.

```bash
exec node <skill_dir>/scripts/cloak/cloak-script.mjs --script "<skill_dir>/scripts/cloak/scripts/screenshot.mjs" "https://example.com"
```

Add `--fullpage` for full-page screenshot.

### Complex interactions (`cloak-script.mjs`)

For click, login, tabs and other complex workflows. Full guide: `<skill_dir>/scripts/cloak/guida-fetch.md`

```bash
exec node <skill_dir>/scripts/cloak/cloak-script.mjs \
  --script "<skill_dir>/scripts/cloak/scripts/<your-script>.mjs"
```

## SearXNG — `searxng.mjs`

Rate-limit tuning. Queries run one at a time with a pause between them, shared by every command and agent that searches on this computer.

### Env vars

| Var | Value | Default |
|---|---|---|
| `SEARXNG_QUERY_DELAY` | Pause in ms between consecutive queries, also of different commands and agents; `0` disables it | `3000` |
| `SEARXNG_URL` | SearXNG address (a trailing `/search` is accepted). When set, the script never restarts a container on errors | `http://127.0.0.1:8080` |
| `SEARXNG_TIMEOUT_MS` | Timeout in ms of each request to SearXNG | `30000` |

```bash
SEARXNG_QUERY_DELAY=5000 exec node <skill_dir>/scripts/searxng/searxng.mjs search --query "q1" --query "q2"
```
