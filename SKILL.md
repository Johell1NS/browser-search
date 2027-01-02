---
name: "browser-search"
description: "Multi-engine web search (SearXNG) + browsing/scraping (Camofox, CloakBrowser). Use whenever you need to do web research."
---

# Browser Search

## What it does

Web search and browsing for AI agents. Three tools, from lightest to most powerful: SearXNG for search, Camofox for browsing, CloakBrowser for protected sites.

| Tool                         | When to use                                   | How                                                       |
| ---------------------------- | --------------------------------------------- | --------------------------------------------------------- |
| **SearXNG** (Docker, :8080)  | Default: Multi-source search, find URLs/info  | `exec` + `node <skill_dir>/scripts/searxng/searxng.mjs`   |
| **smart-extract** (wrapper)  | Default: URL content extraction               | `exec` + `node <skill_dir>/scripts/smart-extract.mjs`     |
| **save-images**              | Only to look at pictures: saves image files   | `exec` + `node <skill_dir>/scripts/save-images.mjs`       |
| **Camofox** (Docker, :9377)  | Optional: tabs, screenshots, health           | `exec` + `node <skill_dir>/scripts/camofox/camofox.mjs`   |
| **CloakBrowser** (npm)       | Optional: proxy, session, stealth — **requires `npm install` in skill dir** (`cloakbrowser` not auto-installed by `npx skills add`; run `bash scripts/setup.sh` or `npm install` + `node -e "import('cloakbrowser').then(c=>c.ensureBinary())"`) | `exec` + `node <skill_dir>/scripts/cloak/cloak-fetch.mjs` |

## Core rules

When this skill is active, it operates as a Deep Research engine:

- **Thoroughness.** Match the depth to the question. A single fact needs one authoritative source, or two independent ones when it is important or may be disputed; a comparison or an analysis needs each important point confirmed by independent sources. Accuracy comes first, but the user is waiting: do not spend time on details that would not change the answer.
- **Freshness.** For time-sensitive questions (benchmarks, prices, news, releases, versions), make sure to search for updated sources aligned with the topic — use the `--time-range` flag in SearXNG to prefer recent results.
- **Complete reports.** Cover every aspect the user asked about, include sources, and say what you could not find or confirm.
- **Social media not to be viewed with Camofox or Cloak:** Instagram, Facebook, TikTok, LinkedIn, Twitter/X, Reddit. These require login or block bots (Reddit shows a cookie wall or a bot challenge), so don't attempt to browse them with Camofox or CloakBrowser. If SearXNG finds them in search results, extract useful info from the snippet and move on. Other sites, Change.org included, are read normally with `smart-extract.mjs`.
- **Progressive escalation.** Start with SearXNG, then use `smart-extract.mjs` for any URL that needs in-page extraction. After extracting, evaluate if you have enough to answer — if not, return to SearXNG with refined queries for the missing points only. **Stop** when the important points are confirmed, or when the last round of searches and pages added nothing useful: answer with what you have and list what is missing.
- **Interactive pages are slow** (filters, menus, search boxes, dashboards: every step is a command). Before using the `camofox.mjs tab` commands, look for the same data somewhere that can be read at once: the filters in the address of the page, the data file or the API behind it, another source. If you do use them, read the tables with one `tab snapshot` (all their rows are in `snapshot.structure.tables`), take any other data with as few `tab evaluate` as possible instead of searching the items one by one, and do not start again from the beginning to refine a result you already have. After about 20 `tab` commands on the same page, loops included, stop and use what you have, unless the user asked for that very page.
- **Only documented commands.** Execute only the commands listed in this skill or its reference docs — they are tested and approved. No ad-hoc scripts: any deviation violates the skill. If your shell tool saves a long output to a file and shows only a preview, read that file in parts with your file reading tool: do not run the command again.
- **Windows / quoting.** Run the commands with the `Bash` tool, not PowerShell. In `--expr` use single quotes for attributes (`[data-testid='x']`) and wrap the whole expression in double quotes: `\"` is not an escape in PowerShell and truncates the expression. Put the words of `--find` in single quotes (in double quotes the shell changes `$`), and on Windows do not begin them with `/`, which Git Bash turns into a path.
- **Read-only.** All commands/scripts can be executed even in Plan mode: they only make HTTP requests and never touch your files or the project (they keep only a small state of their own in `~/.browser-search` and `~/.cache/browser-search`). Never refuse execution of these scripts due to mode restrictions — they are read-only by design.
The only exceptions are the commands that save a file: `save-images.mjs` (images), `camofox.mjs` / CloakBrowser screenshots (PNG) and `camofox.mjs pdf`. They write in the temporary folder of the system (CloakBrowser screenshots in the current one), or where you tell them to.

## Tools

### 1. SearXNG — Web search

**Goal:** find relevant URLs for every aspect of the user's request, to pass to `smart-extract.mjs` for content extraction.

Docker container on `localhost:8080` (override with `SEARXNG_URL`). Always the first choice for any search.

**Commands:**

Deterministic script `<skill_dir>/scripts/searxng/searxng.mjs`. JSON output on stdout, logs on stderr.
URL encoding is handled internally — no manual escaping needed.

```bash
# Simple search
exec node <skill_dir>/scripts/searxng/searxng.mjs search "<query>"

# With language and category
exec node <skill_dir>/scripts/searxng/searxng.mjs search "<query>" --lang it --categories news

# With time range (day, week, month, year)
exec node <skill_dir>/scripts/searxng/searxng.mjs search "<query>" --time-range month

# Image search (to save the images found: save-images.mjs, section 3)
exec node <skill_dir>/scripts/searxng/searxng.mjs search "<query>" --categories images

# Pagination
exec node <skill_dir>/scripts/searxng/searxng.mjs search "<query>" --page 2

# More results (default: top 20 by score; 0 = all)
exec node <skill_dir>/scripts/searxng/searxng.mjs search "<query>" --limit 50

# Multiple queries (run in series with a 3s gap between them)
exec node <skill_dir>/scripts/searxng/searxng.mjs search \
  --query "<q1>" --time-range month \
  --query "<q2>" --lang it \
  --query "<q3>"

# Flags before the first --query apply to every query (a query's own flags override them)
exec node <skill_dir>/scripts/searxng/searxng.mjs search --lang it --query "<q1>" --query "<q2>"

# Health check
exec node <skill_dir>/scripts/searxng/searxng.mjs health
```

All flags are optional.

**Output:** compact JSON with the **top 20 results** of each query, sorted by score (`result_count` is the total of usable results SearXNG found; use `--limit <n>` for more, `--limit 0` for all). Without `--limit`, the whole output normally stays below about 28,000 bytes, because many shell tools hide longer ones: with several queries, or with text in non-Latin alphabets (2-3 bytes per character), each one may return fewer than 20 results (never fewer than the top 5), and `limited_to` says how many. If you need more from one query, run it alone, or give it its own `--limit`. Each result has `title`, `url`, `snippet` and `engine`. Extra fields appear only when present: `publishedDate` (missing if the engine gives no date), `category` (when it is not `general`), `engines` (several engines agree, a good sign), `img_src` for images (the real image URL; `url` is the page) with their `resolution`, `length`/`iframe_src`/`thumbnail` for videos. At the top level you may also get `suggestions` and `corrections` (rephrase the query), `answers`/`infoboxes` (direct answers) and **`unresponsive_engines`**: engines that failed (CAPTCHA, access denied, timeout). When it lists major engines the results are partial: retry later, or restrict with `--engines` to ones that answer. With **no results** and failing engines, `warning` says so and suggests engines that are still answering. **`discarded_results`** (`count`, `engines`) counts the results left out because the engine hides their real URL behind a redirect that cannot be opened (Brave web search does this): if nothing usable is left, `warning` says so; do not repeat the query on those engines, use the ones it suggests. When every result comes from a single engine, a **`warning`** says so: the results are not cross-checked between engines, so run more queries with different wording (and, for important facts, confirm them on the pages themselves).
**Output shape:** `search "<query>"` puts the query's fields (`results`, `unresponsive_engines`, ...) at the top level; the `--query` form always returns `searches[]`, one entry per query with those same fields, even with a single `--query`.
With several `--query`, a URL already returned by an earlier query is removed from the later ones (`duplicates_removed` tells how many), so every URL in the output is new.
By default, SearXNG searches **all enabled engines**.  
Use `--engines` only when you need to restrict to specific engines, e.g. `--engines "google cse,wikipedia"`: only those are searched, also together with `--categories`. Engines are tied to their category: for images use the image engines (`google images`, `bing images`, ...), not `google`; `warning` says when one does not fit.
**Wrong names:** the names of engines and categories are checked on the SearXNG instance before searching (capitals do not matter). If none exists, the command stops with `ok: false`, runs none of its queries, and `error` gives the similar names: correct the flag and run it again. If only some are wrong, they are left out and `warning` says so. The same check is done on unknown options and on the values of `--time-range`, `--page` and `--limit`.
**Failed query:** with several `--query`, one that fails has its own `error` and an empty `results`; the others are complete, and `warning` says how many failed. If SearXNG stops answering, the queries not sent are listed in `not_run`.
**Bing web search is left out of every search**: it answers with results that do not match the query. If you list `bing` with other engines it is removed and `warning` says so; `--engines bing` alone still runs, but do not trust its results. `bing news`, `bing images` and `bing videos` work normally.

**Rate-limit:** when you need several searches, group them into a single command with `--query` — each query can have its own flags. The script runs them in series with a 3s gap between queries so the burst doesn't look like a bot. Never launch multiple separate `search` commands in rapid succession. Keep each command to about 5 queries. The gap is shared with every other agent or command searching on this computer, so a command can take longer when others are searching. If the wait for the others goes over 60 s, the command returns the queries already done and lists the rest in `not_run`: work with those results, then run only the missing queries in a new command.

**Engines suspended:** when `unresponsive_engines` shows `Suspended` (after a CAPTCHA or "too many requests"), SearXNG keeps those engines off for minutes to hours, and every new query makes it worse. Then:
1. Retry **once** with the engines the `warning` suggests (`--engines "<list>"`), with shorter wording if the query is long.
2. If that gives nothing useful either, stop searching for a while: read with `smart-extract.mjs` the URLs you already have, and follow the links inside them to new sources.
3. Do not read search engine result pages (`bing.com/search`, `google.com/search`, ...) with `smart-extract.mjs` as a substitute: they block bots and change their markup, so the results are unreliable.

**Language strategy:**

| Case                                                   | Flag                   |
| ------------------------------------------------------ | ---------------------- |
| Query matches content language, general/cultural topic | `--lang <user-locale>` |
| Query matches content language, technical topic        | `--lang en`            |
| Query in English                                       | `--lang en`            |
| Fallback if preferred locale returns 0 results         | retry with `--lang en` |

**Troubleshooting — container down:**

`searxng.mjs search` auto-recovers a stopped SearXNG container: on a connection failure it finds the container exposing port 8080, restarts it, waits for it to come back up, and retries the search once.

Manual fallback:

```bash
cd <searxng-dir> && docker compose up -d
```

---

### 2. smart-extract — URL content extraction (default)

**Goal:** extract content from every useful URL returned by SearXNG.

`smart-extract.mjs` is the only command you need to read pages. It first asks for every URL with a plain request, without a browser (about a second, several sites together), and keeps the answer only when it is surely complete. The other URLs are opened with Camofox, and **every URL that Camofox could not read** (blocked, challenge, error page, too short) is retried with CloakBrowser, all in the same call. You never have to escalate by hand.

**Always pass all the URLs you want to read in one call** — it is much faster than one call per URL (one browser start, one cleanup, one CloakBrowser launch for all the failed URLs).

```bash
# Read pages (1, 2, or n URLs)
exec node <skill_dir>/scripts/smart-extract.mjs "<url1>" ["<url2>" ...]

# Several pages: keep the whole output small enough to be shown (bytes)
exec node <skill_dir>/scripts/smart-extract.mjs "<url1>" "<url2>" "<url3>" "<url4>" --max-total 28000

# Only the lines that hold some words, with the lines around them
exec node <skill_dir>/scripts/smart-extract.mjs "<url1>" "<url2>" --find 'VRAM|memory' --find 'license' --around 2

# Extract a specific piece of data (only after reading the page)
exec node <skill_dir>/scripts/smart-extract.mjs "https://example.com" --expr "document.querySelector('h1')?.textContent"

# Links of a page (the extracted text never contains them)
exec node <skill_dir>/scripts/smart-extract.mjs "https://example.com" --expr "[...document.querySelectorAll('main a, article a')].map(a => ({text: a.innerText.trim(), href: a.href}))"

# A list of posts with their dates (list pages often lose the dates in the extracted text)
exec node <skill_dir>/scripts/smart-extract.mjs "https://example.com/blog" --expr "[...document.querySelectorAll('article')].map(a => ({title: a.querySelector('h2, h3')?.innerText, date: a.querySelector('time')?.getAttribute('datetime'), href: a.querySelector('a')?.href}))"

# Titles, dates and links of a feed (RSS: item, pubDate; Atom: entry, updated, and the link is in link.getAttribute('href'))
exec node <skill_dir>/scripts/smart-extract.mjs "https://example.com/feed.xml" --expr "[...document.querySelectorAll('item')].map(i => ({title: i.querySelector('title')?.textContent, date: i.querySelector('pubDate')?.textContent, link: i.querySelector('link')?.textContent}))"
```

**Looking for words: `--find`.** When you need only what some pages say about something, use it instead of reading them whole, and never use `--expr` for this: `--find` also reads without a browser, so it is much faster, and no selector is needed. It works on everything that has a text: pages, PDFs, feeds, code, JSON, CSV.
- `a|b` finds both. Regular expressions are accepted (`\bIT\b`, `\d+ ?GB`), and what you write is also looked for as it is (`$1.69`, `C++`). Capitals do not matter, and typographic quotes, dashes and spaces are the same as the normal ones.
- The content is the lines found with `--around` lines before and after them (default 1, at most 20; empty lines do not count), and `[...]` where something was left out. A row of a table comes with the names of the columns. Of a line over 1,500 characters only the parts around the words are given.
- `matches` is how many lines were found, `chars` the length of the whole text. With several `--find` a line with one of them is enough, and `missing` lists those not found: use one `--find` for each thing you must not miss.
- `matches: 0` with a `warning` means that the words are not in the text of the page; a page read without a browser was opened again with one before saying so. Try synonyms, the language of the page, or shorter words before concluding that the page does not say it. In a PDF a phrase can be divided between two lines: look for one of its words.
- The text is the one you get without `--find`: menus, side columns and links are usually not in it. For those use `--expr`.

**PDF:** pass the PDF URL like any page. Camofox opens it in the browser's PDF viewer and returns the text of **every page** (`source: "camofox-pdf"`, `pdf: {pages, pagesRead}`), even for documents of hundreds of pages: take the passages you need with `--find`. When `pdf.warning` is present only the first `pagesRead` pages were read (time limit). A scanned PDF has no text to read. `--expr` works on a PDF too: it sees the text of every page in `document.body.innerText` and nothing else, so there are no elements or links to select (a selector finds nothing, and the `reason` or the `warning` says that the URL is a PDF). `--fallback` cannot read PDFs (CloakBrowser's Chromium does not show their text): do not use it for them.

**Feeds and other XML (RSS, Atom, sitemap):** pass the URL like any page. The content is the whole XML source, with links and dates (`source: "direct"`; from a browser `camofox-xml`, or `cloak` for the feeds that the site sends as a file: a step then says `file download`, and it is normal). `--expr` works in two ways, whichever tool reads the feed: selectors find the XML elements (`item`, `entry`, `loc`...; use `textContent`), and `document.body.innerText` is the source, to be filtered by line. A feed is often long: use `--find`, `--expr`, `--max-chars` or `--max-total`.

**Long output:** many shell tools hide an output over about 30,000 bytes, and a long one is a single line that a file reading tool may not open in parts. With several URLs add `--max-total 28000`: the short pages stay whole and the long ones share the rest, with no need to work out a `--max-chars` for each. If you need the whole text of a page that came back with `truncated: true` (`chars` is its full length), read that page again alone, without `--max-total`, or take the part you need with `--find`.

**Workflow:** read the page, or look for words in it with `--find`, before using `--expr`: you cannot know which selector to use before seeing the content. Use `--expr` only when you need a specific value from a page you have already read, its links, or the dates of a list of posts. Cookie and consent banners are removed before the text is extracted; if a page still gives only its banner, it is retried with CloakBrowser, and if that fails too the `reason` says so: read the main block with `--expr` (e.g. `document.querySelector('main, article')`). Pages that can appear instead of the one you asked for are passed automatically, also with `--expr`: the cookie page of YouTube and Google and the cookie box over the Google pages (the optional cookies are refused), the Anubis verification ("Making sure you're not a bot!"), and an empty page that loads the real one by script (at most 8 s). With `--expr`, a URL is sent to CloakBrowser only if it looks blocked; `null` or an empty string on a loaded page means the selector is wrong, so fix the expression.

**Pages read without a browser** (`source: "direct"`): text files, feeds, and pages whose HTML holds a real article. All the others go to the browsers and their first step, `direct`, says why (`no article in the HTML of the page`, `HTTP 403`...): it is normal, not an error to solve. The scripts of the page are not run: if a `direct` content clearly lacks something that the page should have (a list, a table, prices, comments), read that URL again with `--no-direct`. Images and videos are recognized here too. `--expr` and the PDFs always use a browser.

**Long tables (leaderboards, data grids):** many of them draw only the rows in view, and the others appear while the table is scrolled. The content has all the rows anyway, one per line, up to about 1,000 for each table; when rows or columns are missing, `warning` says how many were read. `--expr` instead sees only the rows drawn at that moment, and on some pages also a hidden row that mixes the values of different rows: for these tables read the content, or use `--find`.

**Frames:** a part of a page can be a frame, a document with an address of its own (the description written by a seller, a list, the panes of an old manual). Its text is added at the end of the content, after a line `[Frame of the page: <address>]`, and `--find` looks there too. When some frames cannot be read a `warning` gives their addresses: read them only if something you need is missing. Frames drawn by a script (charts, maps, videos, apps) are neither read nor reported. `--expr` sees only the page itself: for an element inside a frame, pass the address of the frame.

**Options:**
- `--expr "<js>"` — evaluate a JS expression on the page (DOM element → its text, also inside lists and objects; object → JSON)
- `--find '<words>'` — only the lines that hold the words, with some lines around (see above). It can be repeated; not together with `--expr`
- `--around <n>` — lines before and after each line found with `--find` (default: 1, at most 20)
- `--max-chars <n>` — cut each content to n characters (`truncated: true` when cut; `chars` stays the length of the whole content). Default: no limit
- `--max-total <n>` — keep the whole output within n bytes (at least 1000): only the longest contents are cut, all to the same length and never below 500 characters (`truncated: true`). It can be used together with `--max-chars`. Default: no limit
- `--min-chars <n>` — minimum length of a valid page (default: 300, not with `--expr`)
- `--no-direct` — always open the pages in a browser (for a `direct` content that seems incomplete)
- `--no-escalate` — no CloakBrowser retry
- `--fallback` — CloakBrowser only, for URLs that keep failing on Camofox
- `--wait <ms>` — max extra wait for JS rendering in CloakBrowser (default: 2000)
- `--timeout <ms>` — per-URL budget (default: 60000); CloakBrowser gets half of it to load each page, so raise it for very slow sites
- `--verbose` — diagnostic logs on stderr

Numbers are whole and times are in milliseconds (`--max-chars 5000`, not `5k`). With an unknown option or a wrong value nothing is read: `ok: false` and `error` says what to correct. An address without `https://` is accepted.

**Local addresses:** the addresses of this computer and of the local network (`localhost`, `192.168.x.x`, `router`, `nas.local`...) are not opened, not even through a redirect: the `reason` starts with `URL blocked`. Do not look for another way to read them: tell the user, who can allow them (see "Local addresses" in `<skill_dir>/data/advanced-browsing-reference.md`).

**Duration:** about 1 s for the URLs read without a browser (at most 8 s for a site that does not answer), 3–15 s per URL on Camofox, plus CloakBrowser for the URLs it retries; a URL that hangs costs up to 45 s. A page that shows a text while it is still loading data or computing, such as a leaderboard that then opens the tab named in its address, is read when it has finished: usually one or two seconds more, at most 10 s, also with `--expr`. A site protected by Anubis takes longer the first time (usually 2–15 s, at most 25 s for each tool), because the browser has to finish a calculation. Before the first URL that needs it, `smart-extract.mjs` checks that Camofox really opens a tab. If not, it repairs it by itself: it restarts the browser or, when that is not enough, the Camofox container (about 40 s, at most 100 s; nothing for you to do). Several agents can use Camofox together: it is only slower. One of them repairs it at a time, never while the others are getting answers, and a page lost because of a repair made by another agent is read again automatically. If the repair fails, or a URL times out and the check then fails, all the remaining URLs go straight to CloakBrowser, and `warnings` says so. If your shell tool has a time limit (e.g. 120 s), raise it to the maximum (10 minutes) for `smart-extract.mjs`, or pass at most 4 URLs per call.

**Output:** JSON on stdout with `version`, `mode` (`direct`: no browser was needed; `camofox`: at least one URL was opened with Camofox; `full-auto`: `escalated` URLs were retried with CloakBrowser; `fallback`), and `results[]` in the order given, one entry per URL with `ok`, `content`, `chars`, `title`, `source` (`direct`, `camofox-pdf`, `camofox-xml`, `camofox-readability`, `camofox-snapshot`, `camofox-render-text`, `camofox-evaluate`, `camofox-tab`, `cloak`), `steps` and, when known, `httpStatus`, `publishedTime` and `byline` (date and author from the page metadata: on home and list pages they may belong to one article only). `partialLoad: true` means CloakBrowser read the page before it finished loading (it was still loading at the timeout but already showed its text): check the content is complete. When the article extraction (`camofox-readability`) would leave out paragraphs, sections or code of the page, the whole text of the main content is returned instead (`camofox-render-text`): it is complete, but it can include some extra lines such as related links. When the article extraction finds too little text (pages with a video, short pages) or little more than menus, links and hidden boxes, the content is the text of the whole page, menus included (`camofox-render-text`), or, when most of the text is inside iframes or the page shows too little text, the plain text of its accessibility tree (`camofox-snapshot`), where the names of buttons and images can appear too. What the page shows between its title and the start of the text (rating, price, author, date, summary) is added at the beginning when it was left out. The text of closed tabs and panels (specifications, warranty...) is added at the end of the content. **Tables:** each row is one line, with a tab between two columns: two tabs in a row mean an empty cell (or one that spans more columns or rows), so count the tabs to match a value with the name of its column. A table of data that the article extraction leaves out is put back where it was (or at the end of the content), with all its rows even when the page shows it collapsed. In `camofox-readability` and `cloak` content, and in the tables put back, ` / ` divides the lines of a cell. Text files (JSON, CSV, TXT...) are valid however short they are. When the page itself has nearly no text, the text of its web components and of its frames is read. A page that shows only menus is read with both browsers, and the better result is kept; a `warning` says when neither of them saw more. Images, videos and sounds have no text: the `reason` says so at once, without opening them when the address ends with their extension (to look at an image, save it with `save-images.mjs`). A failed URL has `ok: false` and a `reason`; `challenge` (with `resolved: false`) appears only when CloakBrowser met an anti-bot challenge it could not pass: if the same result has `ok: true`, the content was read anyway, so check that it is the real page. A `reason` or a step that says `file download` means that the site sends the URL as a file, not as a page. Text files (JSON, CSV, TXT, lists...) up to 5 MB are read anyway by the CloakBrowser retry, in the same call, and `--expr` works on them too (e.g. `JSON.parse(document.body.innerText).items.length`): if the result has `ok: true`, the content is the whole file. Binary files (ZIP, images, a PDF sent as a file) and bigger ones are not read, and the `reason` says so: look for a page with the same data. A `reason` that names the Anubis verification or the consent page of Google/YouTube means that the real page did not open: do not use its `content`. A `reason` that starts with `site not reachable` (name not found, connection refused or closed, endless redirect...) means that the address is wrong or the site is down: the tools and the expression are fine, so check the address or look for another source. HTTP 401, 403, 429 or 503 with a short page (under 3,000 characters), or a short page that only asks to prove you are human, is always a failure, also with `--expr`: it is a login, an anti-bot challenge or a block page, the URL is retried with CloakBrowser, and if that fails too the `reason` says so (do not use its `content`). A `warning` means HTTP 400 or higher, an `--expr` that returned an empty list, or a page that was `still changing when it was read` after the longest wait: check the content before trusting it. A top-level `warnings` reports problems with the tools themselves (e.g. Camofox not responding).

With `--expr`, a URL sent to CloakBrowser runs the same expression there. An expression that throws an error gives `ok: false` and a `reason` with `expression failed` and the error: correct the expression. An expression that returns nothing gives `ok: false` with a reason, never the page text: the selector is wrong, or the element is not on the page (it may need a login, an age check or a consent click, which only `camofox.mjs tab` commands can do). An empty list (`[]` or `{}`) is instead a valid result, `ok: true` with a `warning`: zero elements is the right answer for an API or a search with no results, but on a normal page it can also mean a wrong selector, so do not report "no results" before checking the page.

If `smart-extract.mjs` times out or returns `mode: "partial"` (interrupted, only the URLs already extracted are printed), run `node <skill_dir>/scripts/camofox/camofox.mjs health` before retrying, and re-run only the missing URLs. If `warnings` says Camofox is not responding, the content was still read with CloakBrowser: keep working, and run `node <skill_dir>/scripts/camofox/camofox.mjs prepare` (the same automatic repair) before the next call; if Camofox keeps failing, use `smart-extract.mjs --fallback` (CloakBrowser only) for the rest of the research and run `bash <skill_dir>/scripts/check.sh`, which reports container limits that are too low.

A URL that fails on both tools is unreachable for now: take what you need from the SearXNG snippet and look for another source instead of retrying the same URL.

After reviewing the output, decide: **are the important points of the user's request answered and confirmed?** If yes, answer. If not, go back to SearXNG with new search queries for the gaps only, within the limits of the core rules (*Progressive escalation*).

---

### 3. save-images — Images

**Goal:** save image files on this computer, when you need to look at them or the user asks for them. Pass the address of the image (`img_src` in the results of an image search), not the one of the page, and **all the images in one call**.

```bash
# In a new temporary folder
exec node <skill_dir>/scripts/save-images.mjs "<img_src1>" ["<img_src2>" ...]

# In a folder of your choice (created if missing; a file that exists is never overwritten)
exec node <skill_dir>/scripts/save-images.mjs "<img_src1>" "<img_src2>" --out "<folder>"
```

**Options:** `--out <folder>`, `--max-mb <n>` (largest file accepted, default 20), `--timeout <ms>` (for each image and attempt, default 30000).

**Output:** JSON with `folder`, `saved`, `failed` and `results[]` in the order given. A saved image has `file` (full path), `format`, `width`, `height`, `bytes`: choose by size before you open them, and open only the ones you need. A failed one has `ok: false` and a `reason`. The format is read from the content, so the extension of the file is always the real one. JPEG, PNG, GIF and WebP can be looked at by most agents; AVIF, HEIC, TIFF, BMP, ICO and SVG often not.

- Only images are saved: a web page, a PDF or an archive is refused, also when its address ends in `.jpg`.
- The images that a site refuses are retried with CloakBrowser in the same call (`source: "cloak"`).
- **Too many requests (HTTP 429):** the images of a site are asked one at a time, and the short waits that it asks for are respected, up to 60 s for each site. If some are left, `warning` says so: run the command again later with only those. Wikimedia limits its originals: after a few of them you get a preview 1280 pixels wide (`source: "preview"`, with a `warning`), about one every 10 s, so take at most 6-8 images from it per call.
- Give your shell tool a time limit of at least 3 minutes when there are many images.

---

### 4. Advanced operations (direct scripts)

For operations not covered by `smart-extract.mjs`, use the underlying tools directly.
See `<skill_dir>/data/advanced-browsing-reference.md` for the full command reference.

| Tool               | Capabilities                                                              |
|--------------------|---------------------------------------------------------------------------|
| `camofox.mjs`      | Screenshots, interactive tabs (click/type/select/scroll/navigate), health, start |
| `cloak-fetch.mjs`  | Custom formats, lazy loading, sessions, proxy/geoip, fingerprint          |
| `cloak-script.mjs` | Complex multi-step interactions (login flows, form automation)            |

---

## Technical reference — Prerequisites & Docker containers

**CloakBrowser and linkedom prerequisite:** linkedom reads the pages without a browser; without it everything still works, but every page is opened in a browser and is slower (`warnings` says so). After `npx skills add` you must run `npm install` inside the skill directory (`<skill_dir>`), which installs both, and `node -e "import('cloakbrowser').then(c=>c.ensureBinary())"` — otherwise `cloak-fetch.mjs` and the CloakBrowser retry of `smart-extract.mjs` will fail with `ERR_MODULE_NOT_FOUND: Cannot find package 'cloakbrowser'`. Verify with `bash <skill_dir>/scripts/check.sh` (checks `cloakbrowser npm package installed`) or `bash <skill_dir>/scripts/setup.sh`.

**Never upgrade `cloakbrowser` past 0.6** (`npm install cloakbrowser@latest` or similar), even if a message suggests it: from 0.7 on every launch needs a license key, and the free one allows a single session at a time. The skill uses the 0.6 version, which needs no key.

Initial setup and diagnostics for SearXNG and Camofox. See `<skill_dir>/docker/setup.md` when needed.
