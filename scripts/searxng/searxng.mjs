#!/usr/bin/env node

import { execSync } from "node:child_process";
import { splitEquals, unknownOption, wholeNumber } from "../lib/args.mjs";
import { acquireLock, endTurn, reserveTurn, serviceKey } from "../lib/coordination.mjs";

const SEARXNG_BASE = (process.env.SEARXNG_URL || "http://127.0.0.1:8080")
  .replace(/\/+$/, "")
  .replace(/\/search$/, "");
const TIMEOUT_MS = Number(process.env.SEARXNG_TIMEOUT_MS) || 30000;
const SERVICE = serviceKey("searxng", SEARXNG_BASE);
// Time one command can spend waiting for the searches of other agents: beyond it, the queries already done
// are returned and the others are listed in "not_run". Many shell tools stop a command after 120 s, and all would be lost.
const MAX_OTHERS_WAIT_MS = 60000;
const DEFAULT_LIMIT = 20;
// Many shell tools hide or cut an output longer than about 30,000 bytes (not characters: a Chinese one
// takes 3): queries without an explicit --limit return fewer results (never below MIN_LIMIT) to keep the
// JSON below this size. The rest is room for the messages on stderr, which those tools add to the output.
const MAX_BYTES = 28000;
const MIN_LIMIT = 5;
// Bing web search answers automated requests with results of other queries, porn included
// (searxng/searxng#4964): it is left out of every search. Bing news, images and videos work.
const UNRELIABLE_ENGINES = ["bing"];
const isUnreliable = (name) => UNRELIABLE_ENGINES.includes(String(name).trim().toLowerCase());
const subcommand = process.argv[2];

function usage() {
  process.stderr.write(`SearXNG deterministic script

Subcomandi:
  search <query> [flags]     Esegue una ricerca
  search [flags] --query <q> [flags] [--query <q2> [flags] ...]
                             Esegue piu ricerche in serie (3s di distanza);
                             i flag prima del primo --query valgono per tutte
  health                     Health check del container

Flags per "search":
  --query <query>            Apre un nuovo gruppo di ricerca (modalita multi-query)
  --lang <code>              Lingua (es. it, en, fr, de...)
  --categories <csv>         Categorie (general, news, images, videos, files, social media, music,
                             it, science, map...)
  --time-range <range>       time_range (day, week, month, year)
  --engines <csv>            Solo questi motori, anche insieme a --categories (default: tutti
                             gli abilitati)
  --page <n>                 Numero pagina (default: 1)
  --limit <n>                Massimo risultati per query (0 = tutti; default: 20, o meno
                             se l'uscita supera 28000 byte)

Variabili d'ambiente:
  SEARXNG_URL <url>          Indirizzo di SearXNG (default: http://127.0.0.1:8080)
  SEARXNG_TIMEOUT_MS <ms>    Timeout di ogni richiesta (default: 30000)
  SEARXNG_QUERY_DELAY <ms>   Attesa tra query consecutive, comprese quelle di altri agenti e
                             comandi su questo computer (default: 3000, 0 per disattivare)

Esempi:
  searxng.mjs search "Sanremo 2026"
  searxng.mjs search "cronaca Roma" --lang it --categories news
  searxng.mjs search "CORS Next.js" --lang en --categories general --time-range month
  searxng.mjs search "mountain" --categories images --page 2
  searxng.mjs search "AI" --engines wikipedia
  searxng.mjs search --query "AI news" --time-range week --query "AI models" --lang en
  searxng.mjs search "AI" --limit 0
  searxng.mjs health
`);
  process.exit(2);
}

function fail(msg, details) {
  const out = { ok: false, error: msg };
  if (details !== undefined) out.details = details;
  process.stderr.write(`${msg}\n`);
  process.stdout.write(JSON.stringify(out) + "\n");
  process.exit(1);
}

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--lang":
      case "--categories":
      case "--time-range":
      case "--time_range":
      case "--engines":
      case "--limit":
      case "--page": {
        const key = args[i].replace(/^--/, "").replace(/-/g, "_");
        i++;
        if (i >= args.length) fail(`Flag ${args[i - 1]} requires a value`);
        flags[key] = args[i];
        break;
      }
      default:
        badFlag(args[i]);
    }
  }
  return flags;
}

const FLAGS = ["--query", "--lang", "--categories", "--time-range", "--engines", "--page", "--limit"];

function badFlag(arg) {
  fail(arg.startsWith("--")
    ? `No search was run: ${unknownOption(arg, FLAGS)}`
    : `No search was run: unexpected "${arg}": write the whole query between quotes`);
}

// Values that SearXNG refuses, or that would be read as something else: checked before the first query.
const TIME_RANGES = ["day", "week", "month", "year"];
function checkValues(groups) {
  for (const { query, flags } of groups) {
    const wrong = (msg) => fail(`No search was run: ${msg} (query "${query}")`);
    if (!String(query).trim()) fail("No search was run: a query is empty");
    for (const name of ["page", "limit"]) {
      if (flags[name] === undefined) continue;
      const { value, error } = wholeNumber(`--${name}`, flags[name]);
      if (error) wrong(error);
      flags[name] = String(value);
    }
    if (flags.page === "0") wrong("--page starts from 1");
    if (flags.time_range !== undefined) {
      const range = flags.time_range.trim().toLowerCase();
      if (!TIME_RANGES.includes(range)) wrong(`--time-range is one of ${TIME_RANGES.join(", ")}, not "${flags.time_range}"`);
      flags.time_range = range;
    }
  }
}

const FLAG_ALIASES = {
  "--lang": "--lang",
  "--categories": "--categories",
  "--time-range": "--time-range",
  "--time_range": "--time-range",
  "--engines": "--engines",
  "--page": "--page",
  "--limit": "--limit",
};

// Flags before the first --query apply to every query; a query's own flags override them.
function parseQueryGroups(args) {
  const groups = [];
  const shared = {};
  let current = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--query") {
      i++;
      if (i >= args.length) fail(`${arg} requires a value`);
      current = { query: args[i], flags: { ...shared } };
      groups.push(current);
    } else if (arg in FLAG_ALIASES) {
      const key = FLAG_ALIASES[arg].replace(/^--/, "").replace(/-/g, "_");
      i++;
      if (i >= args.length) fail(`Flag ${FLAG_ALIASES[arg]} requires a value`);
      (current ? current.flags : shared)[key] = args[i];
    } else {
      badFlag(arg);
    }
  }
  if (!groups.length) {
    fail(
      "Missing query. Usage: searxng.mjs search <query> [flags] or searxng.mjs search --query \"<q>\" ..."
    );
  }
  return groups;
}

const splitList = (csv) => (csv || "").split(",").map((e) => e.trim()).filter(Boolean);
const normName = (name) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// The name as SearXNG writes it: capitals and separators do not matter ("Brave Images" is "brave.images").
function findName(name, known) {
  const lower = name.toLowerCase();
  if (known.includes(lower)) return lower;
  const same = known.filter((k) => normName(k) === normName(name));
  return same.length === 1 ? same[0] : null;
}

// Known names that share a word, or the beginning of one, with a wrong name: the closest first.
function similarNames(name, known) {
  const words = normName(name).split(" ").filter((w) => w.length > 1);
  const score = (k) => {
    const other = normName(k).split(" ").filter((w) => w.length > 1);
    return words.reduce((sum, w) => {
      if (other.includes(w)) return sum + 2;
      return sum + (other.some((o) => Math.min(o.length, w.length) > 2 && (o.startsWith(w) || w.startsWith(o))) ? 1 : 0);
    }, 0);
  };
  return known
    .map((k) => ({ k, s: score(k) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 6)
    .map((x) => x.k);
}

// SearXNG ignores the engines and categories it does not know without saying it, and with none left it
// searches everywhere: the names are checked before the first query, so a wrong one costs no search.
async function checkNames(groups) {
  if (!groups.some(({ flags }) => splitList(flags.engines).length || splitList(flags.categories).length)) return;
  const cfg = await loadConfig({ recover: true });
  if (!cfg) return;
  // The order decides which similar names are suggested first: shorter categories, enabled engines.
  const categories = [...cfg.categories].sort((a, b) => a.length - b.length);
  const engines = [...cfg.engines].sort((a, b) => Number(b.enabled) - Number(a.enabled));
  const inCategories = (cats) => engines.filter((e) => (e.categories || []).some((c) => cats.includes(c))).map((e) => e.name);

  for (const { query, flags } of groups) {
    const notes = [];
    const resolve = (flag, what, known, available) => {
      const asked = splitList(flags[flag]);
      if (!asked.length || !known.length) return asked;
      const wrong = asked.filter((n) => !findName(n, known));
      if (wrong.length) {
        const hints = [...new Set(wrong.flatMap((n) => similarNames(n, known)))];
        const names = wrong.map((n) => `"${n}"`).join(", ");
        const instead = hints.length ? `similar names: ${hints.join(", ")}` : `available: ${available().join(", ")}`;
        if (wrong.length === asked.length) {
          fail(`No search was run: SearXNG has no ${what} called ${names} (query "${query}"); ${instead}. Correct --${flag} or leave it out.`);
        }
        notes.push(`${names} left out: SearXNG has no ${what} with this name (${instead}).`);
      }
      const found = [...new Set(asked.map((n) => findName(n, known)).filter(Boolean))];
      flags[flag] = found.join(",");
      return found;
    };
    const cats = resolve("categories", "category", categories, () => categories);
    const fit = inCategories(cats);
    const names = resolve("engines", "engine", [...new Set([...fit, ...engines.map((e) => e.name)])], () =>
      searchEngines(cfg, cats.length ? cats : ["general"]).slice(0, 15)
    );
    // "general" is the default, often written without meaning it.
    if (names.length && cats.length && !cats.includes("general")) {
      const others = names.filter((n) => !fit.includes(n));
      if (others.length) {
        const hints = [...new Set(others.flatMap((n) => similarNames(n, fit)))].slice(0, 5);
        notes.push(
          `${others.join(", ")} is not in the category ${cats.join(", ")}: its results may be of another kind${hints.length ? ` (in that category: ${hints.join(", ")})` : ""}.`
        );
      }
    }
    if (notes.length) flags.name_warning = notes.join(" ");
  }
}

// One query that fails does not cost the results of the others. stop: the next ones would fail in the same way.
class SearchError extends Error {
  constructor(message, { details, stop = false } = {}) {
    super(message);
    this.details = details;
    this.stop = stop;
  }
}

async function searchOne(query, flags) {
  const params = new URLSearchParams();
  params.set("q", query);
  params.set("format", "json");
  if (flags.lang) params.set("language", flags.lang);
  if (flags.time_range) params.set("time_range", flags.time_range);
  // Asked together with other engines, an unreliable one is removed; asked alone, it is used with a warning.
  const asked = splitList(flags.engines);
  const reliable = asked.filter((e) => !isUnreliable(e));
  const onlyUnreliable = asked.length > 0 && !reliable.length;
  const engines = (onlyUnreliable ? asked : reliable).join(",");
  // Never both: SearXNG adds to "engines" all the engines of the "categories" given.
  if (engines) params.set("engines", engines);
  else if (flags.categories) params.set("categories", flags.categories);
  // Also with "engines": if SearXNG knows none of them, it searches everywhere (see checkNames).
  if (!onlyUnreliable) params.set("disabled_engines", UNRELIABLE_ENGINES.map((e) => `${e}__general`).join(","));
  if (flags.page) params.set("pageno", flags.page);

  const url = `${SEARXNG_BASE}/search?${params.toString()}`;

  const get = () => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const isTimeout = (e) => e?.name === "TimeoutError" || e?.name === "AbortError";

  let res;
  try {
    res = await get();
  } catch (err) {
    if (isTimeout(err)) throw new SearchError(`SearXNG timeout after ${TIMEOUT_MS}ms`, { stop: true });
    if (!(await recoverOnce())) {
      throw new SearchError(`Connection to SearXNG failed: ${err.message}`, { stop: true });
    }
    try {
      res = await get();
    } catch (err2) {
      throw new SearchError(
        isTimeout(err2)
          ? `SearXNG timeout after ${TIMEOUT_MS}ms`
          : `Connection to SearXNG failed again after the recovery: ${err2.message}`,
        { stop: true }
      );
    }
  }
  if (!res.ok) {
    const hint =
      res.status === 403
        ? " — JSON output is probably disabled: add `json` to `search.formats` in SearXNG settings.yml (see README)"
        : "";
    const body = await res.text().catch(() => null);
    let why = "";
    try { why = `: ${JSON.parse(body).error}`; } catch {}
    // 400 is about the values of this query, the others about SearXNG itself.
    throw new SearchError(`SearXNG returned HTTP ${res.status}${hint || why}`, { details: body && body.slice(0, 500), stop: res.status !== 400 });
  }
  let data;
  try {
    data = await res.json();
  } catch (err) {
    throw new SearchError(
      isTimeout(err)
        ? `SearXNG timeout after ${TIMEOUT_MS}ms`
        : `SearXNG returned invalid JSON: ${err.message}`,
      { stop: isTimeout(err) }
    );
  }
  // Some engines hide the real address behind a relative redirect ("http:///go/..."): without a
  // host the URL cannot be opened, so the result is dropped and counted in "discarded_results".
  // SearXNG ignores "disabled_engines" for some categories (e.g. "web"): what is left is removed here.
  const all = (data.results || []).filter(
    (r) => onlyUnreliable || !enginesOf([r]).length || !enginesOf([r]).every(isUnreliable)
  );
  const usable = all.filter((r) => hasHost(r.url));
  const discarded = all.filter((r) => !hasHost(r.url));
  const out = {
    query: data.query || query,
    parameters: {
      lang: flags.lang || null,
      categories: flags.categories || "general",
      time_range: flags.time_range || null,
      engines: engines || null,
      page: flags.page || 1,
    },
    result_count: usable.length,
    results: usable.map(mapResult),
  };
  // Results come sorted by score: the top ones are enough in most cases and the rest only cost
  // tokens. result_count keeps the total; --limit 0 returns everything.
  const limit = flags.limit === undefined ? DEFAULT_LIMIT : parseInt(flags.limit, 10);
  if (limit > 0 && out.results.length > limit) out.results = out.results.slice(0, limit);

  const unresponsive = (data.unresponsive_engines || []).map(([engine, reason]) => ({
    engine,
    reason,
  }));
  if (unresponsive.length) out.unresponsive_engines = unresponsive;
  const discardedEngines = enginesOf(discarded);
  if (discarded.length) out.discarded_results = { count: discarded.length, engines: discardedEngines };
  // Engines that actually gave usable results: with only one, nothing is cross-checked.
  const answered = enginesOf(usable);
  const discardedNote = `${discarded.length} result(s) from ${discardedEngines.join(", ")} were discarded because the engine hides their real URL`;
  if (!usable.length && (unresponsive.length || discarded.length)) {
    out.warning = await noResultsWarning(unresponsive, flags, discardedEngines, discardedNote);
  } else if (answered.length === 1 && !flags.engines && (unresponsive.length || discarded.length)) {
    const why = [];
    if (unresponsive.length) why.push("the others failed (see unresponsive_engines)");
    if (discarded.length) why.push(discardedNote);
    out.warning = `all results come from one engine (${answered[0]}): ${why.join("; ")}. Cross-check with other queries, retry later, or try --engines with other engines enabled on the instance.`;
  } else if (discarded.length > usable.length) {
    out.warning = `partial results: ${discardedNote}. Use other engines with --engines.`;
  }
  const unreliableNote = "its web results usually do not match the query";
  if (onlyUnreliable) {
    out.warning = [`do not trust the results of ${engines}: ${unreliableNote}. Use other engines.`, out.warning].filter(Boolean).join(" ");
  } else if (reliable.length < asked.length) {
    out.warning = [`${asked.filter(isUnreliable).join(", ")} was left out: ${unreliableNote}.`, out.warning].filter(Boolean).join(" ");
  }
  // Only when the names could not be checked before the search (no GET /config).
  const notAsked = engines && !config ? enginesOf(all).filter((e) => !splitList(engines).includes(e)) : [];
  if (notAsked.length) {
    out.warning = [`SearXNG did not restrict the search to ${engines}: results also come from ${notAsked.join(", ")}. Check the names of the engines.`, out.warning].filter(Boolean).join(" ");
  }
  if (flags.name_warning) out.warning = [flags.name_warning, out.warning].filter(Boolean).join(" ");
  if (data.suggestions?.length) out.suggestions = data.suggestions;
  if (data.corrections?.length) out.corrections = data.corrections;
  const answers = (data.answers || [])
    .map((a) => (typeof a === "string" ? { answer: a } : { answer: a.answer, url: a.url }))
    .filter((a) => a.answer);
  if (answers.length) out.answers = answers;
  const infoboxes = (data.infoboxes || []).map((b) => ({
    infobox: b.infobox,
    content: b.content ? String(b.content).slice(0, 500) : undefined,
    url: b.id || b.urls?.[0]?.url,
  }));
  if (infoboxes.length) out.infoboxes = infoboxes;
  return out;
}

function enginesOf(results) {
  return [...new Set(results.flatMap((r) => (r.engines?.length ? r.engines : [r.engine])).filter(Boolean))];
}

// No usable results: the query may be fine, the engines failed or gave only URLs without a host.
// SearXNG suspends an engine after a CAPTCHA or "too many requests" (from minutes to a day,
// search.suspended_times in settings.yml): more queries in a row only extend the block.
async function noResultsWarning(unresponsive, flags, discardedEngines, discardedNote) {
  const failed = new Set(unresponsive.map((u) => u.engine));
  const suspended = unresponsive.some((u) => /suspended/i.test(u.reason || ""));
  let msg = "";
  if (discardedEngines.length) {
    msg = `no usable results: ${discardedNote}. Repeating the query on ${discardedEngines.join(", ")} will not help.`;
  }
  if (failed.size) {
    msg += msg ? ` Also, ${failed.size}` : `no results, and ${failed.size}`;
    msg += " engine(s) failed (see unresponsive_engines)";
    msg += suspended
      ? ": SearXNG suspended them after CAPTCHAs or too many requests, and they stay suspended for minutes to hours, so more queries now will not help."
      : ": the failure may be temporary.";
  }
  for (const e of discardedEngines) failed.add(e);
  const others = await otherEngines(failed, flags.categories || "general");
  if (others.length) {
    msg += flags.engines
      ? ` Retry without --engines, or with others, e.g. --engines "${others.slice(0, 5).join(",")}".`
      : ` Retry once with engines that did not fail, e.g. --engines "${others.slice(0, 5).join(",")}", or wait a few minutes; if the query is long, also try shorter wording.`;
  } else {
    msg += " Wait a few minutes before retrying; meanwhile work with the pages you already have.";
  }
  return msg;
}

// Engines enabled on the instance for these categories, minus the ones that just failed
// (GET /config; empty if the instance does not expose it).
// Reference and utility engines are left out of the suggestion: they rarely answer a web query.
const NON_SEARCH_ENGINES = /currency|lingva|mozhi|translat|dictzone|wolframalpha|^wiki|openlibrary|wiby/i;
// Full web indexes first.
const WEB_ENGINES = ["google", "startpage", "google cse", "mojeek", "yandex", "seznam", "presearch", "brave", "duckduckgo", "qwant", "yahoo"];
const webRank = (n) => (WEB_ENGINES.includes(n) ? WEB_ENGINES.indexOf(n) : WEB_ENGINES.length);
async function otherEngines(failed, categories) {
  const cfg = await loadConfig();
  return cfg ? searchEngines(cfg, splitList(categories)).filter((n) => !failed.has(n)) : [];
}

function searchEngines(cfg, cats) {
  return cfg.engines
    .filter((e) => e.enabled && !isUnreliable(e.name) && !NON_SEARCH_ENGINES.test(e.name))
    .filter((e) => (e.categories || []).some((c) => cats.includes(c)))
    .map((e) => e.name)
    .sort((a, b) => webRank(a) - webRank(b));
}

// GET /config of the instance, read once: every engine and category it knows, also the disabled ones
// ("engines" can use them). Null if the instance does not expose it.
let config;
async function loadConfig({ recover = false } = {}) {
  if (config !== undefined) return config;
  const get = async () => {
    const res = await fetch(`${SEARXNG_BASE}/config`, { signal: AbortSignal.timeout(5000) });
    const cfg = res.ok ? await res.json().catch(() => null) : null;
    return Array.isArray(cfg?.engines) ? { engines: cfg.engines, categories: cfg.categories || [] } : null;
  };
  try {
    config = await get();
  } catch (err) {
    config = null;
    // SearXNG is down (a timeout only means that it is slow): same recovery as a search.
    if (recover && err?.name !== "TimeoutError" && err?.name !== "AbortError") {
      if (!(await recoverOnce())) fail(`Connection to SearXNG failed: ${err.message}`);
      config = await get().catch(() => null);
    }
  }
  return config;
}

// Keeps the original keys and adds the ones SearXNG fills per result type.
// Empty values are skipped so the output stays compact.
function mapResult(r) {
  const out = {
    title: r.title,
    url: r.url,
    snippet: r.content,
    engine: r.engine,
  };
  const isMedia = /^(images|videos)$/.test(r.category || "") || r.iframe_src || r.length;
  const extra = {
    category: r.category === "general" ? undefined : r.category,
    publishedDate: r.publishedDate || r.pubdate,
    engines: r.engines?.length > 1 ? r.engines : undefined,
    img_src: r.img_src,
    // The preview of an image is a second long address (a fifth of the output): useless next to the real one.
    thumbnail_src: r.img_src ? undefined : r.thumbnail_src,
    resolution: r.resolution,
    thumbnail: isMedia && !r.img_src ? r.thumbnail : undefined,
    length: r.length,
    iframe_src: r.iframe_src,
    author: r.author,
  };
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return out;
}

async function cmdSearch() {
  const raw = splitEquals(process.argv.slice(3));
  let groups;
  // The --query form always prints "searches": one shape whether one or several queries are given.
  let queryForm = false;
  if (!raw.length || raw[0].startsWith("--")) {
    groups = parseQueryGroups(raw);
    queryForm = true;
  } else {
    if (!raw[0]) {
      fail("Missing query. Usage: searxng.mjs search <query> [flags]");
    }
    if (raw.some((a) => a === "--query")) {
      fail(
        'Cannot mix a positional query with --query groups. Use either: search "<query>" [flags] OR search --query "<q>" [flags] ...'
      );
    }
    groups = [{ query: raw[0], flags: parseFlags(raw.slice(1)) }];
  }

  checkValues(groups);
  await checkNames(groups);

  const delayMs = Number(process.env.SEARXNG_QUERY_DELAY ?? 3000);
  const results = [];
  let failure = null;
  let othersWait = 0;
  for (let i = 0; i < groups.length; i++) {
    if (delayMs > 0) {
      // Turns are shared with every other process that searches on this SearXNG. The gap after a query
      // of this command is not time spent waiting for others.
      const free = Date.now() + (i > 0 ? delayMs : 0);
      const at = await reserveTurn(SERVICE, delayMs, i > 0 ? free + MAX_OTHERS_WAIT_MS - othersWait : Infinity);
      if (at === null) break;
      othersWait += Math.max(0, at - free);
      const wait = Math.max(at, i > 0 ? free : 0) - Date.now();
      if (wait > 0) {
        process.stderr.write(`[rate-limit] waiting ${wait}ms before next query${at - free > 500 ? " (other searches are running)" : ""}\n`);
        await new Promise((r) => setTimeout(r, wait));
      }
    }
    try {
      results.push(await searchOne(groups[i].query, groups[i].flags));
    } catch (err) {
      if (!(err instanceof SearchError)) throw err;
      failure = err;
      results.push({ query: groups[i].query, error: err.message, results: [] });
    }
    if (delayMs > 0) await endTurn(SERVICE, delayMs);
    if (failure?.stop) break;
  }
  const failed = results.filter((r) => r.error);
  if (failed.length === results.length && failure) fail(failure.message, failure.details);
  const notRun = groups.slice(results.length).map((g) => g.query);

  const build = (limit) => {
    const list = applyLimit(results, groups, limit);
    if (!queryForm) return { ok: true, ...list[0] };
    const out = { ok: true, searches: list };
    const notes = [];
    if (failed.length) notes.push(`${failed.length} query(ies) failed, see their "error": the results of the others are complete.`);
    if (notRun.length) {
      out.not_run = notRun;
      notes.push(failure?.stop
        ? `${notRun.length} query(ies) not run (see not_run), because SearXNG stopped answering. Run only those, and the failed ones, in a new command.`
        : `${notRun.length} query(ies) not run (see not_run): other agents are searching on this computer and the wait was too long. Work with these results, then run only those queries in a new command.`);
    }
    if (notes.length) out.warning = notes.join(" ");
    return out;
  };
  let limit = DEFAULT_LIMIT;
  let out = build(limit);
  while (limit > MIN_LIMIT && Buffer.byteLength(JSON.stringify(out)) > MAX_BYTES) out = build(--limit);
  // Compact JSON: the indentation only cost tokens.
  process.stdout.write(JSON.stringify(out) + "\n");
}

// Cuts the queries without an explicit --limit to "limit" results ("limited_to" when it is below the
// default). Then a URL already returned by an earlier query is dropped from later ones (counted in
// "duplicates_removed"), so the same page is not read twice. In this order no URL is lost.
function applyLimit(searches, groups, limit) {
  const seen = new Set();
  return searches.map((search, i) => {
    const s = { ...search };
    if (groups[i].flags.limit === undefined && s.results.length > limit) {
      s.results = s.results.slice(0, limit);
      if (limit < DEFAULT_LIMIT) s.limited_to = limit;
    }
    if (searches.length < 2) return s;
    const before = s.results.length;
    s.results = s.results.filter((x) => {
      const key = normUrl(x.url);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (s.results.length < before) s.duplicates_removed = before - s.results.length;
    return s;
  });
}

// Checked on the raw string: the URL parser reads "http:///go/x" as host "go".
function hasHost(u) {
  return typeof u === "string" && /^[a-z][a-z0-9+.-]*:\/\/[^/?#\s]/i.test(u);
}

function normUrl(u) {
  try {
    const x = new URL(u);
    x.hash = "";
    return (x.host.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + x.search).toLowerCase();
  } catch {
    return String(u);
  }
}

// The server answers, whatever it says: no search is sent to the engines.
async function isUp() {
  try {
    return (await fetch(`${SEARXNG_BASE}/healthz`, { signal: AbortSignal.timeout(5000) })).status < 500;
  } catch {
    return false;
  }
}

// Several processes can find SearXNG down together: one restarts it, the others wait and find it running.
async function recoverOnce() {
  const lock = await acquireLock(`${SERVICE}-repair`, {
    waitMs: 80_000,
    onWait: () => process.stderr.write("[recovery] another process is restarting SearXNG, waiting...\n"),
  });
  try {
    if (await isUp()) return true;
    return lock.ok ? await tryRecover() : false;
  } finally {
    lock.release();
  }
}

async function tryRecover() {
  // With a custom SEARXNG_URL we cannot tell which container serves it: don't restart anything.
  if (process.env.SEARXNG_URL) {
    process.stderr.write("[recovery] skipped: SEARXNG_URL is set, restart the service manually\n");
    return false;
  }
  let ids = [];
  try {
    const out = execSync("docker ps -aq", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    ids = out.trim().split(/\s+/).filter(Boolean);
  } catch (err) {
    process.stderr.write(`[recovery] docker unavailable: ${err.message}\n`);
    return false;
  }
  let target = null;
  for (const id of ids) {
    try {
      const cfg = execSync(`docker inspect ${id} --format "{{json .Config.ExposedPorts}}"`, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
      const ports = JSON.parse(cfg.trim() || "{}");
      if (ports && "8080/tcp" in ports) {
        target = id;
        break;
      }
    } catch {}
  }
  if (!target) {
    process.stderr.write(
      "[recovery] no SearXNG container exposing :8080 found, manual restart required\n"
    );
    return false;
  }
  process.stderr.write(`[recovery] restarting SearXNG container (${target})...\n`);
  try {
    execSync(`docker restart ${target}`, { stdio: "pipe" });
  } catch (err) {
    process.stderr.write(`[recovery] docker restart failed: ${err.message}\n`);
    return false;
  }
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await isUp()) {
      process.stderr.write("[recovery] SearXNG is back up\n");
      return true;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  process.stderr.write("[recovery] SearXNG did not respond within 30s\n");
  return false;
}

async function cmdHealth() {
  try {
    const url = `${SEARXNG_BASE}/search?format=json&q=health`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const out = { ok: true, status: res.status };
    process.stdout.write(JSON.stringify(out, null, 2) + "\n");
  } catch (err) {
    fail(`SearXNG is down: ${err.message}`);
  }
}

async function main() {
  switch (subcommand) {
    case "search":
      await cmdSearch();
      break;
    case "health":
      await cmdHealth();
      break;
    case "--help":
    case "-h":
    case undefined:
      usage();
      break;
    default:
      fail(`Unknown subcommand: ${subcommand}. Use --help for usage.`);
  }
}

main();
