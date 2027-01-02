import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { markSeen, serviceKey } from "../lib/coordination.mjs";
import { waitForCalm as waitCalm } from "../lib/calm.mjs";
import { blockedRedirect, blockedUrl } from "../cloak/lib/url-validation.mjs";
import { ADD_LEAD_FN, ADD_PANELS_FN, ARTICLE_TEXT_FN, CLEAN_CLONE_EXPR, EMBEDDED_TEXT_EXPR, FRAMES_EXPR, FULLER_TEXT_FN, MAIN_MIN_CHARS, MAIN_TEXT_EXPR, PAGE_KIND_EXPR, PAGE_TEXT_EXPR, RESTORE_TABLES_FN } from "./page-clone.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));

const USER_ID = "opencode-bot";
const SESSION_KEY = "default";
// Override with CAMOFOX_URL when Camofox runs on another host or port.
const BASE_URL = (process.env.CAMOFOX_URL || "http://localhost:9377").replace(/\/+$/, "");
// Docker recovery (container restart) only makes sense when Camofox runs on this machine.
const IS_LOCAL = /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\])$/.test(new URL(BASE_URL).hostname);
const SERVICE = serviceKey("camofox", BASE_URL);
const API_KEY = (process.env.CAMOFOX_API_KEY || "").trim();
const ADMIN_KEY = (process.env.CAMOFOX_ADMIN_KEY || "").trim();
// CAMOFOX_ACCESS_KEY gates every route except /health on the server, and is also
// accepted wherever CAMOFOX_API_KEY is: when set, it is sent on every request.
const ACCESS_KEY = (process.env.CAMOFOX_ACCESS_KEY || "").trim();
const REQUEST_TIMEOUT_MS = 60000;

function logStep(msg) {
  process.stderr.write(`[camofox-client] ${msg}\n`);
}

// The server refused the key: its answer ("Forbidden") does not say which one, nor where to set it.
function keyHint(path, status, text) {
  let name;
  if (status === 401) name = "CAMOFOX_ACCESS_KEY";
  else if (status === 403 && /"error":"(Forbidden"|This endpoint requires CAMOFOX_API_KEY)/.test(text)) {
    name = path === "/stop" ? "CAMOFOX_ADMIN_KEY" : ACCESS_KEY ? "CAMOFOX_ACCESS_KEY" : "CAMOFOX_API_KEY";
  } else return "";
  const set = { CAMOFOX_ACCESS_KEY: ACCESS_KEY, CAMOFOX_ADMIN_KEY: ADMIN_KEY, CAMOFOX_API_KEY: API_KEY }[name];
  return ` — ${name} is ${set ? "different from the one of the Camofox container" : "not set in the environment of this script"} (see "API keys" in docker/setup.md)`;
}

async function request(method, path, { body, headers: extraHeaders = {}, rawOutput, timeoutMs = REQUEST_TIMEOUT_MS, signal, quiet = false } = {}) {
  const url = `${BASE_URL}${path}`;
  const urlObj = new URL(url);

  if (method === "GET" && body) {
    urlObj.searchParams.set("userId", USER_ID);
    for (const [k, v] of Object.entries(body)) {
      if (k !== "userId") urlObj.searchParams.set(k, v);
    }
  }

  const finalUrl = urlObj.toString();
  const headers = { ...extraHeaders };

  if (body && method !== "GET") {
    headers["Content-Type"] = "application/json";
  }

  if (ACCESS_KEY) {
    headers["Authorization"] = `Bearer ${ACCESS_KEY}`;
  } else if (API_KEY && (
    (path.startsWith("/tabs") && method === "POST") ||
    path.startsWith("/sessions") ||
    path.startsWith("/pressure")
  )) {
    headers["Authorization"] = `Bearer ${API_KEY}`;
  }
  if (ADMIN_KEY && path === "/stop") {
    headers["x-admin-key"] = ADMIN_KEY;
  }

  const timeout = AbortSignal.timeout(timeoutMs);
  const opts = { method, headers, signal: signal ? AbortSignal.any([timeout, signal]) : timeout };
  if (body && method !== "GET") {
    opts.body = JSON.stringify(body);
  }

  if (!quiet) logStep(`${method} ${path}`);

  const res = await fetch(finalUrl, opts);
  // The browser did something on a tab: the other processes see that Camofox is slow, not stuck.
  if (res.ok && path.startsWith("/tabs/") && method !== "DELETE" && !path.endsWith("/downloads")) markSeen(SERVICE);
  if (res.ok && path === "/tabs" && method === "POST") markSeen(SERVICE);

  // An error is JSON also here: it must not be taken for the file.
  if (rawOutput && res.ok) {
    return res;
  }

  const text = await res.text();
  if (!res.ok) {
    const err = new Error(`${method} ${path} → ${res.status} ${res.statusText}: ${text}${keyHint(path, res.status, text)}`);
    err.status = res.status;
    throw err;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function health() {
  return request("GET", "/health");
}

async function getTabs() {
  return request("GET", "/tabs", { body: { userId: USER_ID } });
}

async function start() {
  return request("POST", "/start");
}

async function stop() {
  return request("POST", "/stop", { body: {} });
}

// The Camofox server opens any address: those of this computer and of the local network are refused here.
async function refuseLocal(url) {
  const why = await blockedUrl(url);
  if (why) throw new Error(why);
}

// The tab is closed: it shows a page that must not be read.
async function refuseLocalRedirect(url, tabId, finalUrl) {
  const why = await blockedRedirect(url, finalUrl);
  if (!why) return;
  await closeTab(tabId).catch(() => {});
  throw new Error(why);
}

// trusted: a fixed address, not to be checked (the test tab, whose times are measured).
async function createTab(url, { timeoutMs, signal, trusted = false } = {}) {
  if (!trusted) await refuseLocal(url);
  const tab = await request("POST", "/tabs", {
    body: { userId: USER_ID, sessionKey: SESSION_KEY, url },
    ...(timeoutMs ? { timeoutMs } : {}),
    ...(signal ? { signal } : {}),
  });
  if (!trusted) await refuseLocalRedirect(url, tab.tabId, tab.url);
  return tab;
}

async function closeTab(tabId) {
  return request("DELETE", `/tabs/${tabId}`, { body: { userId: USER_ID } });
}

async function snapshot(tabId, offset) {
  const params = offset ? { offset } : {};
  return request("GET", `/tabs/${tabId}/snapshot`, { body: { userId: USER_ID, ...params } });
}

async function evaluate(tabId, expression) {
  const result = await request("POST", `/tabs/${tabId}/evaluate`, {
    body: { userId: USER_ID, expression },
  });
  return result;
}

async function click(tabId, ref) {
  return request("POST", `/tabs/${tabId}/click`, {
    body: { userId: USER_ID, ref },
  });
}

async function type(tabId, ref, text, { submit, clear } = {}) {
  return request("POST", `/tabs/${tabId}/type`, {
    body: { userId: USER_ID, ref, text, ...(submit ? { submit: true } : {}), ...(clear ? { clear: true } : {}) },
  });
}

async function select(tabId, ref, option) {
  return request("POST", `/tabs/${tabId}/select`, {
    body: { userId: USER_ID, ref, option },
  });
}

async function press(tabId, key) {
  return request("POST", `/tabs/${tabId}/press`, {
    body: { userId: USER_ID, key },
  });
}

async function fetchCurrentResource(tabId) {
  return request("POST", `/tabs/${tabId}/fetch-current-resource`, {
    body: { userId: USER_ID },
  });
}

async function downloads(tabId, { includeData = false, maxBytes } = {}) {
  const params = {};
  if (includeData) params.includeData = "true";
  if (maxBytes) params.maxBytes = maxBytes;
  return request("GET", `/tabs/${tabId}/downloads`, { body: { userId: USER_ID, ...params } });
}

async function scroll(tabId, direction, amount) {
  return request("POST", `/tabs/${tabId}/scroll`, {
    body: { userId: USER_ID, direction, ...(amount ? { amount } : {}) },
  });
}

async function navigate(tabId, url) {
  await refuseLocal(url);
  const res = await request("POST", `/tabs/${tabId}/navigate`, {
    body: { userId: USER_ID, url },
  });
  await refuseLocalRedirect(url, tabId, res?.url);
  return res;
}

async function extract(tabId, schema) {
  return request("POST", `/tabs/${tabId}/extract`, {
    body: { userId: USER_ID, schema },
  });
}

async function wait(tabId, selector) {
  return request("POST", `/tabs/${tabId}/wait`, {
    body: { userId: USER_ID, selector },
  });
}

async function screenshotRaw(tabId, { fullPage = false } = {}) {
  return request("GET", `/tabs/${tabId}/screenshot`, { body: { userId: USER_ID, ...(fullPage ? { fullPage: "true" } : {}) }, rawOutput: true });
}

async function destroySession() {
  return request("DELETE", `/sessions/${USER_ID}`);
}

// Cancella lo storage persistito (cookie + localStorage) dell'utente; richiede il plugin persistence.
async function resetStorageState() {
  return request("DELETE", `/sessions/${USER_ID}/storage_state`);
}

// Waits up to maxMs for the tab to settle: document complete and body text unchanged
// between two readings. Replaces a fixed sleep: static pages are done in a few hundred ms,
// pages still rendering get the whole budget.
async function waitForSettle(tabId, maxMs = 2000) {
  if (!(maxMs > 0)) return;
  const deadline = Date.now() + maxMs;
  let prev = null;
  while (Date.now() < deadline) {
    let cur = null;
    try {
      const r = await request("POST", `/tabs/${tabId}/evaluate`, {
        body: { userId: USER_ID, expression: "document.readyState + ':' + (document.body ? document.body.innerText : document.documentElement?.textContent || '').length" },
        timeoutMs: Math.max(1000, deadline - Date.now()),
        quiet: true,
      });
      cur = r?.result ?? null;
    } catch { /* page busy or navigating: try again */ }
    // settled: complete, text present, and grown by less than 2% since the last reading
    // (live pages such as news homepages keep changing by a few chars forever)
    if (cur && prev && cur.startsWith("complete:") && prev.startsWith("complete:")) {
      const a = Number(prev.slice(9)), b = Number(cur.slice(9));
      if (b > 0 && Math.abs(b - a) <= b * 0.02) return;
    }
    prev = cur;
    await new Promise((r) => setTimeout(r, Math.min(250, Math.max(0, deadline - Date.now()))));
  }
}

// Waits until the page has stopped working (lib/calm.mjs). Returns false when it was still changing after maxMs.
async function waitForCalm(tabId, maxMs) {
  const deadline = Date.now() + Math.round(maxMs); // a timeout with decimals is refused by Node
  return waitCalm(async (expression) => (await request("POST", `/tabs/${tabId}/evaluate`, {
    body: { userId: USER_ID, expression },
    timeoutMs: Math.max(1000, deadline - Date.now()),
    quiet: true,
  }))?.result, maxMs);
}

// Waits until the page (its elements and its text) has not changed for quietMs, at most maxMs: the time for what a
// page that already shows some text draws later.
async function waitForQuiet(tabId, quietMs, maxMs) {
  const size = async () => (await evaluate(tabId, "document.querySelectorAll('*').length + ':' + (document.body?.textContent || '').length").catch(() => null))?.result;
  const deadline = Date.now() + maxMs;
  let since = Date.now();
  let prev = await size();
  while (Date.now() < deadline && Date.now() - since < quietMs) {
    await new Promise((r) => setTimeout(r, 200));
    const cur = await size();
    if (cur !== prev) since = Date.now();
    prev = cur;
  }
}

let _readabilityJs = null;

function getReadabilityJs() {
  if (!_readabilityJs) {
    _readabilityJs = readFileSync(join(__dirname, "Readability.js"), "utf-8");
  }
  return _readabilityJs;
}

async function readability(tabId) {
  const js = getReadabilityJs();
  // Su siti con CSP Trusted Types (es. YouTube) Readability va in errore sull'innerHTML: una policy 'default'
  // permissiva, creata solo in questa tab di estrazione, lo evita. Se la CSP vieta il nome, il try la ignora.
  const trustedTypesPolicy =
    "try { if (window.trustedTypes && !trustedTypes.defaultPolicy) trustedTypes.createPolicy('default', { createHTML: (s) => s }); } catch (e) {}\n";
  const expression =
    trustedTypesPolicy +
    js +
    `; var a = new Readability(${CLEAN_CLONE_EXPR}, { serializer: (el) => el }).parse();` +
    `var article = a?.content ? ${ARTICLE_TEXT_FN}(${RESTORE_TABLES_FN}(a.content)) : null;` +
    `var pageChars = ${PAGE_TEXT_EXPR}.text` + ".replace(/\\s+/g, ' ').trim().length;" +
    `var fuller = ${FULLER_TEXT_FN}(a?.content);` +
    `var complete = (t) => ${ADD_PANELS_FN}(${ADD_LEAD_FN}(t, a?.content));` +
    'if (fuller) fuller.text = complete(fuller.text); else if (article?.text) article.text = complete(article.text);' +
    'JSON.stringify({pageChars: pageChars, fuller: fuller, title: a?.title || null, text: article?.text || null, own: article?.own || 0, excerpt: a?.excerpt || null, length: a?.length || 0, publishedTime: a?.publishedTime || null, byline: a?.byline || null})';
  return evaluate(tabId, expression);
}

// Rendered text of the page without the consent banner: { text, banner }. With panels, the text has the closed tabs too.
async function pageText(tabId, { panels = false } = {}) {
  const res = await evaluate(tabId, panels
    ? `JSON.stringify(((r) => { r.text = ${ADD_PANELS_FN}(r.text); return r; })(${PAGE_TEXT_EXPR}))`
    : `JSON.stringify(${PAGE_TEXT_EXPR})`);
  return res?.result ? JSON.parse(res.result) : { text: null, banner: '' };
}

// { media } for an image, a video or a sound, { text: true } for a text file, null for a page.
async function pageKind(tabId) {
  return (await evaluate(tabId, PAGE_KIND_EXPR).catch(() => null))?.result || null;
}

// Text of the web components and of the frames of the same site.
async function embeddedText(tabId) {
  return (await evaluate(tabId, EMBEDDED_TEXT_EXPR).catch(() => null))?.result || "";
}

// Addresses of the frames that can hold a part of the page.
async function contentFrames(tabId) {
  return (await evaluate(tabId, FRAMES_EXPR).catch(() => null))?.result || [];
}

// Waits up to maxMs for the content of a page that for now shows only its menus or nearly nothing, when scripts can
// still bring it. Returns the characters shown apart from the menus, or null when they could not be read.
async function waitForMain(tabId, maxMs) {
  const deadline = Date.now() + maxMs;
  let waited = false;
  let chars = null;
  for (;;) {
    const main = (await evaluate(tabId, MAIN_TEXT_EXPR).catch(() => undefined))?.result;
    if (main === null) return null;
    if (main) {
      chars = main.chars;
      if (chars >= MAIN_MIN_CHARS || !main.grows) break;
    }
    if (Date.now() + 400 >= deadline) return chars;
    waited = true;
    await new Promise((r) => setTimeout(r, 400));
  }
  if (waited) await waitForSettle(tabId, 1500);
  return chars;
}

export {
  USER_ID,
  SESSION_KEY,
  BASE_URL,
  IS_LOCAL,
  SERVICE,
  logStep,
  request,
  health,
  start,
  stop,
  createTab,
  closeTab,
  snapshot,
  evaluate,
  click,
  type,
  select,
  press,
  fetchCurrentResource,
  downloads,
  scroll,
  navigate,
  extract,
  wait,
  screenshotRaw,
  destroySession,
  resetStorageState,
  getTabs,
  readability,
  pageText,
  pageKind,
  embeddedText,
  contentFrames,
  waitForMain,
  getReadabilityJs,
  waitForSettle,
  waitForCalm,
  waitForQuiet,
};
