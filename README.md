<p align="center">
  <img src="img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>Let your AI agent search the web and read the pages it finds, including many that block bots.</b><br>
  Free, self-hosted, no API keys.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  Works with OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw and other agents that support skills.
</p>

<p align="center"><b>English</b> · <a href="i18n/README.zh-CN.md">简体中文</a> · <a href="i18n/README.es.md">Español</a> · <a href="i18n/README.ja.md">日本語</a> · <a href="i18n/README.ko.md">한국어</a> · <a href="i18n/README.pt-BR.md">Português (Brasil)</a> · <a href="i18n/README.fr.md">Français</a> · <a href="i18n/README.de.md">Deutsch</a> · <a href="i18n/README.ru.md">Русский</a> · <a href="i18n/README.ar.md">العربية</a> · <a href="i18n/README.hi.md">हिन्दी</a> · <a href="i18n/README.it.md">Italiano</a></p>

## See it work

<p align="center">
  <img src="img/demo.gif" alt="Demo: the agent finds the IMDb rating of The Odyssey and the price of a used RTX 4090, including from pages that block a simple fetch" width="760">
</p>

<details>
<summary><b>What the script returns when a page is blocked</b></summary>

<br>

Britannica refused the plain request, so the script opened the page with a browser in the same call:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// real output, shortened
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

You never type these commands: you ask a question, and the agent runs them.

</details>

⭐ **Useful to you? A star helps other people find it.**

## Quick start

You need **Docker**, **Node.js** (22.20+ for `npx skills`, or 20.19+ [with a git clone](#install-without-npx-skills)) and about 5 GB of disk space.

**1. Add the skill to your agent:**

```bash
npx skills add Johell1NS/browser-search
```

**2. Paste this to your agent**, which adapts the setup to your system:

```text
Set up the browser-search skill on this computer. It is already installed as a skill: find its folder and work from there.

1. Read SKILL.md and docker/setup.md.
2. In the skill folder run `npm install`, then `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. Start SearXNG and Camofox with Docker as described in docker/setup.md, adapting the commands to my system. If they are already running, use them. Publish their ports on 127.0.0.1 only, and enable the JSON output in the settings.yml of SearXNG.
4. Generate random values for CAMOFOX_API_KEY and CAMOFOX_ADMIN_KEY. Give them to the container with an .env file, and set the same values as permanent environment variables for the scripts. Do not print them.
5. Run `bash scripts/check.sh` and fix what it reports, until all checks pass.
6. Test it: run a search with scripts/searxng/searxng.mjs, read one of the results with scripts/smart-extract.mjs, and tell me how it went.

Ask me before you change or remove a container that already exists.
```

**3. Ask something:**

> Search the web for the current limitations of PostgreSQL logical replication, and cite your sources.

There is no ready-made `docker-compose.yml` on purpose: your agent reads the guide and builds the setup that fits your operating system and hardware.

## What your agent gets

- **One command to read any page.** A plain request comes first, and its answer is kept only when it is surely complete. The other pages are opened with Camofox, and those it cannot read are retried with CloakBrowser, with no decision left to the agent.
- **More than web pages.** PDFs, RSS and Atom feeds, sitemaps, JSON and CSV files. The 194 pages of the [HTTP specification](https://www.rfc-editor.org/rfc/rfc9110.pdf) come back from a single call. It can also find images and save them, so that the agent can look at them.
- **Many search engines at once.** SearXNG queries them together, and results found by several engines are marked. If some engines fail, the output says so.
- **Clean text.** Menus, ads and cookie banners are left out where possible, so the agent spends fewer tokens on them.
- **Only the lines it needs.** The agent can look for some words in a page or in a long PDF, and get just the lines that contain them.
- **Failures you can see.** A page that stays blocked comes back as `ok: false` with the reason, so the agent does not mistake it for the content.
- **Automatic repair.** If Camofox or SearXNG stops responding on your machine, the scripts restart it and carry on.
- **Answers based on sources.** The skill tells the agent to search first, compare several sources and cite them. This reduces made-up answers, but no tool can rule them out.

## How it works

```text
question → SearXNG → plain request → Camofox   → CloakBrowser    → answer with sources
           search    no browser      if needed   only if blocked
```

| Tool | Job | Runs as |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | Finds pages by querying many search engines | Docker, port 8080 |
| Plain request | Reads text files and pages whose HTML is already complete, without a browser | Node.js, with the npm package [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | Reads the pages that need a browser, with a Firefox-based one that is always on | Docker, port 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | Retries blocked pages with a stealth Chromium, started only when needed | npm package |

Why two browsers? Camofox stays open and handles most sites. CloakBrowser starts from scratch each time, but gets through some protections that stop Camofox.

The rules the agent follows are in [SKILL.md](SKILL.md): plain text, yours to edit.

## How it compares

| | browser-search | Hosted search and scraping APIs | Simple page fetch |
|---|---|---|---|
| Cost | Free, on your hardware | Usually pay per use | Free |
| API key | No | Usually | No |
| Pages built with JavaScript | Yes | Usually | No |
| Blocked pages | Retried with a stealth browser | Depends on the service | Returns the error |
| Who sees your searches | The search engines and the sites | Also the provider | The site |
| Setup | Docker, Node.js, about 5 GB | None | None |

A hosted API is a better fit if you scrape at large scale or cannot run Docker.

## Limits

- **Some sites still say no.** The strictest protections can stop both browsers. The outcome depends on the site and on your IP address.
- **Search engines can slow you down.** There is no quota, but they may suspend an address that sends too many queries. The script spaces them out.
- **No social media.** Instagram, Facebook, TikTok, LinkedIn, X and Reddit need a login or block bots. The agent uses only what the search results show.
- **No paywalls, no logins.** The skill does not get around them.
- **Almost no downloads.** It reads pages and text files. The only files it saves for you are the images, screenshots and PDFs you ask for.

## Security

- **Keep it local.** Publish the Docker ports on `127.0.0.1` only, and keep the keys in environment variables or in an `.env` file, never on the command line.
- **Your network stays private.** Plain requests and both browsers refuse the addresses of your computer and of your local network, even when a website redirects to them. Links clicked in an open tab and custom scripts are not checked. To read your own local pages, set `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **Custom scripts.** `cloak-script.mjs` limits which browser functions a script can use, but not Node.js itself. Run only scripts you trust.
- **Prompt injection.** A web page can contain text written to mislead an agent. Be careful with agents that can also act on your files or accounts.
- **CloakBrowser's Chromium is proprietary.** It is free to use and its checksum is verified at download, but its source is not public.

`bash scripts/audit.sh` checks your installation.

## Reference

<details>
<summary id="install-without-npx-skills"><b>Install without <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

Then point your agent to `SKILL.md` and give it the prompt of the [Quick start](#quick-start).

</details>

<details>
<summary><b>Error <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` copies the files of the skill but does not install its packages. In the skill folder run:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>SearXNG configuration (required)</b></summary>

<br>

The JSON output of SearXNG is off by default, and without it the script fails with `HTTP 403`. In `settings.yml`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # or set SEARXNG_SECRET
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

Valkey/Redis is not needed. More engines, suspension times and container options are in [docker/setup.md](docker/setup.md).

</details>

<details>
<summary><b>Environment variables</b></summary>

<br>

| Variable | What it is for | Default |
|---|---|---|
| `SEARXNG_URL` | SearXNG on another host or port (base URL or `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox on another host or port | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Evaluate, session and cleanup in Camofox | none |
| `CAMOFOX_ADMIN_KEY` | Restart of the browser inside Camofox | none |
| `CAMOFOX_ACCESS_KEY` | Camofox started with an access key, which protects every route except `/health` | none |
| `CAMOFOX_CONTAINER` | Container to restart during a repair (local Camofox only) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` lets the agent open the pages of your computer and of your local network | none |

</details>

<details>
<summary><b>Why CloakBrowser stays at version 0.6</b></summary>

<br>

From 0.7 on, every launch needs a license key, and the free key allows one session at a time. Version 0.6 with its free browser (Chromium 146, 145 on macOS) needs no key. It is an older build, so newer protections may recognize it more easily. The skill hides the "Update available" notice, and `scripts/check.sh` warns you if a newer version is installed.

</details>

<details>
<summary><b>Why a skill and not an MCP server?</b></summary>

<br>

An MCP server often puts the description of all its tools in the agent's context from the start. A skill adds only its name and a short description: the full instructions are loaded when the agent needs them. It is also plain text that you can read and edit, with no extra server to run.

</details>

<details>
<summary><b>Files for your agent</b></summary>

<br>

| File | Content |
|---|---|
| [SKILL.md](SKILL.md) | Rules, commands and options |
| [docker/setup.md](docker/setup.md) | Docker setup, diagnostics and upgrades |
| [data/advanced-browsing-reference.md](data/advanced-browsing-reference.md) | Screenshots, clicks, sessions, proxies |
| [scripts/check.sh](scripts/check.sh) | Health check, exits with code 1 if something is not working |

The commands in `SKILL.md` start with `exec`, as in OpenCode. Other agents run the `node ...` part in their own shell tool.

</details>

## Get involved

[Open an issue](https://github.com/Johell1NS/browser-search/issues) for a bug or a site that does not work, ask in the [Discussions](https://github.com/Johell1NS/browser-search/discussions), or send a pull request. News on [X](https://x.com/Johell1NS).

## License

[MIT](LICENSE). SearXNG, Camofox and CloakBrowser have their own licenses.
