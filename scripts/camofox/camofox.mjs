#!/usr/bin/env node

import { writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { tmpdir, homedir } from "node:os";
import { execSync } from "node:child_process";
import * as client from "./camofox-client.mjs";
import { CALM_MAX_MS } from "../lib/calm.mjs";
import { MAIN_WAIT_MS, ONLY_MENU_CHARS, withExprError, XML_PAGE_FN } from "./page-clone.mjs";
import { netError } from "./net-error.mjs";
import { selectOption } from "./select-option.mjs";
import { fixStructure, READ_TABLES_EXPR, tableReader } from "./virtual-table.mjs";
import { isEmptyList, isEmptyResult } from "../lib/expr-result.mjs";
import { INCOMPLETE, PAGE_STATUS_EXPR, passInterstitial } from "../lib/interstitial.mjs";
import { acquireLock, eventSince, lastSeen, lockedByOthers, markEvent } from "../lib/coordination.mjs";
import { blockedRedirect } from "../cloak/lib/url-validation.mjs";

const subcommand = process.argv[2];
// Container restarted when the browser cannot recover by itself.
const CONTAINER = process.env.CAMOFOX_CONTAINER || "camofox-browser";

// Tab create da questo processo e non ancora chiuse: se il processo viene interrotto
// (segnale o scadenza interna) vengono chiuse prima di uscire, cosi' non restano orfane.
const openTabs = new Set();
const pendingCreates = new Set();
let aborting = false;

async function createTrackedTab(url, opts) {
  const p = client.createTab(url, opts);
  pendingCreates.add(p);
  try {
    const tab = await p;
    openTabs.add(tab.tabId);
    return tab;
  } finally {
    pendingCreates.delete(p);
  }
}

async function closeTrackedTab(tabId) {
  try { await client.closeTab(tabId); } finally { openTabs.delete(tabId); }
}

async function abortAndExit(reason, code, pendingGraceMs = 20000) {
  if (aborting) return;
  aborting = true;
  const grace = (ms) => new Promise((r) => setTimeout(r, ms).unref?.());
  try {
    if (pendingCreates.size) await Promise.race([Promise.allSettled([...pendingCreates]), grace(pendingGraceMs)]); // il server crea la tab anche se noi abbandoniamo la richiesta
    await Promise.race([
      Promise.allSettled([...openTabs].map((id) => client.closeTab(id))),
      grace(3000),
    ]);
  } catch {}
  process.stderr.write(`${reason}\n`);
  process.stdout.write(JSON.stringify({ ok: false, error: reason }) + "\n");
  process.exit(code);
}

process.on("SIGTERM", () => abortAndExit("interrupted (SIGTERM)", 143));
process.on("SIGINT", () => abortAndExit("interrupted (SIGINT)", 130));
const deadlineMs = parseInt(process.env.CAMOFOX_DEADLINE_MS, 10);
// The caller kills the process soon after the deadline: the wait for a pending tab must fit in that margin.
if (deadlineMs > 0) {
  const graceMs = Math.max(0, parseInt(process.env.CAMOFOX_DEADLINE_GRACE_MS, 10) || 20000);
  setTimeout(() => abortAndExit(`timeout after ${deadlineMs} ms`, 1, graceMs), deadlineMs).unref();
}

// Lo storage persistito (cookie + localStorage di ogni sito) cresce senza limite e il server lo
// rilegge a ogni ricreazione della sessione: oltre qualche MB manda in OOM l'heap di default.
// Lo si azzera periodicamente, solo se nessuna sessione e' attiva. Best-effort: non blocca mai il comando.
async function maybeResetStorage() {
  try {
    const days = process.env.CAMOFOX_STORAGE_MAX_AGE_DAYS === undefined ? 7 : Number(process.env.CAMOFOX_STORAGE_MAX_AGE_DAYS);
    if (!(days > 0)) return;
    const marker = process.env.CAMOFOX_STORAGE_MARKER || join(homedir(), ".cache", "browser-search", "camofox-storage-reset");
    try {
      if (Date.now() - statSync(marker).mtimeMs < days * 86400000) return;
    } catch {}
    // Mai mentre un altro processo avvia o ripara il browser: la sessione starebbe rileggendo quel file.
    const lock = await acquireLock(REPAIR_LOCK);
    if (!lock.ok) return;
    try {
      const h = await client.health();
      if (h.activeSessions > 0) return;
      await client.resetStorageState();
      client.logStep("storage persistito azzerato (pulizia periodica)");
      mkdirSync(dirname(marker), { recursive: true });
      writeFileSync(marker, new Date().toISOString());
    } finally {
      lock.release();
    }
  } catch (err) {
    client.logStep(`pulizia storage saltata: ${String(err.message || err).slice(0, 400)}`);
  }
}

function usage() {
  process.stderr.write(`Camofox deterministic script

Subcomandi:
  health                              Stato del browser
  prepare                             Pulizia storage periodica + browser pronto (prima di comandi in parallelo);
                                       apre una tab di prova; se non si apre riavvia il browser, e se non basta il container
  probe                               Il browser apre davvero una tab? ({"healthy": true|false}, ~25 s max; 35 s se altri processi stanno leggendo)
  start                               Avvia browser
  stop                                Ferma browser
  readability <url1> [url2 ...] [--min-chars N]
                                       Estrai articolo da 1+ URL (con --min-chars: se troppo corto, snapshot e testo nella stessa tab)
  evaluate <url> "<expression>"        Esegui JS su un URL (PDF: document.body.innerText e' il testo di tutte le pagine; XML: e' il sorgente)
  snapshot <url>                       Accessibility tree
  screenshot <url> [output-path] [--fullpage]
                                       Screenshot PNG (--fullpage: tutta la pagina, non solo la parte visibile)
  pdf <url> [output-path]              Salva il PDF aperto nel browser (file completo, richiede Camofox >= 1.16)

  tab open <url> [--wait]              Apre tab persistente, torna tabId (--wait: attende readyState)
  tab evaluate <tabId> "<expr>"        Esegui JS su tab esistente
  tab snapshot <tabId>                 Snapshot su tab esistente
  tab click <tabId> <ref>              Click su tab esistente
  tab type <tabId> <ref> <text> [--submit] [--clear]
                                       Digita su tab esistente (--submit: Invio finale, --clear: svuota prima)
  tab select <tabId> <ref> "<opzione>" Sceglie un'opzione di un menu, nativo o costruito dalla pagina (lo apre da solo)
  tab press <tabId> <key>              Premi un tasto (Enter, Escape, Tab...)
  tab scroll <tabId> [dir] [px]        Scroll su tab esistente
  tab navigate <tabId> <url>           Naviga su tab esistente
  tab screenshot <tabId> [path] [--fullpage]
                                       Screenshot su tab esistente
  tab extract <tabId> '<schema>'       Estrai dati strutturati
  tab close <tabId>                    Chiude tab
  tab close-all                        Chiude tutti i tab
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

function ok(data) {
  process.stdout.write(JSON.stringify({ ok: true, ...data }) + "\n");
}

// ── Several processes on the same Camofox ──
// Starting, stopping and restarting the browser or the container is done by one process at a time: it closes
// the tabs of all the others. Who waited checks again before doing the same.
const REPAIR_LOCK = `${client.SERVICE}-repair`;
const REPAIR_WAIT_MS = 120_000;
let repairLock = null;
// When this process last closed everybody's tabs: the answers given before say nothing on the browser of now.
let repairedAt = 0;

async function waitForRepair() {
  if (repairLock || !lockedByOthers(REPAIR_LOCK)) return;
  client.logStep("un altro processo sta avviando o riparando Camofox: attendo...");
  const deadline = Date.now() + REPAIR_WAIT_MS;
  while (Date.now() < deadline && lockedByOthers(REPAIR_LOCK)) await new Promise((r) => setTimeout(r, 500));
}

// since: when this process began to see the problem. If somebody else worked on Camofox after it,
// stillNeeded() decides whether there is still something to do.
async function underRepairLock(since, stillNeeded, fn) {
  if (repairLock) return fn();
  const lock = await acquireLock(REPAIR_LOCK, {
    waitMs: REPAIR_WAIT_MS,
    onWait: () => client.logStep("un altro processo sta avviando o riparando Camofox: attendo..."),
  });
  if (!lock.ok) throw new Error("another process has been repairing Camofox for too long");
  repairLock = lock;
  try {
    if ((lock.waited || eventSince(`${client.SERVICE}-repair-end`, since, { othersOnly: true })) && !(await stillNeeded())) return;
    return await fn();
  } finally {
    markEvent(`${client.SERVICE}-repair-end`);
    repairLock = null;
    lock.release();
  }
}

// To be called just before closing the tabs of every process: who loses its page knows why (smart-extract reads it again).
function markRepair() {
  repairedAt = Date.now();
  markEvent(`${client.SERVICE}-repair-start`);
}

// True when the server answers /health within 5s, even with an error status (e.g. 503 while recovering).
async function serverReachable() {
  try {
    await client.request("GET", "/health", { timeoutMs: 5000, quiet: true });
    return true;
  } catch (err) {
    return err?.status !== undefined;
  }
}

async function waitForServer(maxMs) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    if (await serverReachable()) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function docker(args) {
  return execSync(`docker ${args}`, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true, timeout: 40000 }).toString().trim();
}

// docker start/restart failed because the host port is taken: say what to check on each system.
function portHint(msg) {
  if (!/ports are not available|port is already allocated|address already in use|bind:/i.test(msg)) return "";
  const port = new URL(client.BASE_URL).port || "9377";
  const hint = process.platform === "win32"
    ? ` Port ${port} is held by another process or reserved by Windows (Hyper-V/WinNAT): check 'netsh interface ipv4 show excludedportrange protocol=tcp'; if ${port} is in a range, run 'net stop winnat' then 'net start winnat' as administrator, or recreate the container on another port and set CAMOFOX_URL.`
    : ` Port ${port} is held by another process (check with '${process.platform === "darwin" ? `lsof -i :${port}` : `ss -ltnp | grep ${port}`}'): stop it, or recreate the container on another port and set CAMOFOX_URL.`;
  return " —" + hint;
}

// Server not reachable (connection refused, network error): for a local Camofox, start the
// container when it is stopped, or restart it when it is running but does not answer.
// Remote Camofox and parallel processes (CAMOFOX_NO_RECOVERY) only get a clear error.
async function ensureServerReachable() {
  if (await serverReachable()) return;
  if (!client.IS_LOCAL) throw new Error(`Camofox not reachable at ${client.BASE_URL} (remote: start it on its host)`);
  if (NO_RECOVERY) throw new Error(`Camofox not reachable at ${client.BASE_URL}`);
  let running;
  try {
    running = docker(`inspect -f "{{.State.Running}}" ${CONTAINER}`) === "true";
  } catch {
    throw new Error(`Camofox not reachable at ${client.BASE_URL} and no "${CONTAINER}" container found (set CAMOFOX_CONTAINER)`);
  }
  try {
    if (!running) {
      client.logStep(`Camofox not reachable: container ${CONTAINER} is stopped, docker start...`);
      docker(`start ${CONTAINER}`);
    } else {
      // Running but silent: it may still be booting, give it a moment before restarting it.
      if (await waitForServer(15_000)) return;
      // Overloaded: other processes are still getting answers.
      if (lastSeen(client.SERVICE) > Date.now() - 15_000 && await waitForServer(20_000)) return;
      client.logStep(`Camofox not reachable: container ${CONTAINER} does not answer, docker restart...`);
      markRepair();
      docker(`restart ${CONTAINER}`);
    }
  } catch (err) {
    const msg = (String(err.stderr || "").trim() || String(err.message || err)).replace(/\s+/g, " ").trim();
    throw new Error(`Camofox not reachable and container ${CONTAINER} could not be started: ${msg.slice(0, 400)}${portHint(msg)}`);
  }
  if (!(await waitForServer(45_000))) throw new Error(`Camofox container ${CONTAINER} started but the server does not answer at ${client.BASE_URL}`);
  client.logStep("Camofox server reachable again");
}

async function browserReady() {
  try {
    const h = await client.request("GET", "/health", { timeoutMs: 5000 });
    return !!(h.browserRunning && h.browserConnected && (h.consecutiveFailures || 0) <= 5);
  } catch {
    return false;
  }
}

async function ensureBrowser({ forceVerify = false } = {}) {
  await waitForRepair();
  if (!forceVerify && await browserReady()) return;
  await underRepairLock(Date.now(), async () => !(await browserReady()), () => startBrowser({ forceVerify }));
}

async function startBrowser({ forceVerify }) {
  await ensureServerReachable();
  if (!forceVerify) {
    try {
      const h = await client.health();
      if (h.browserRunning && h.browserConnected && (h.consecutiveFailures || 0) <= 5) return;
    } catch {
      // 503 (recovering): handled below
    }
  } else {
    client.logStep("ensureBrowser: forceVerify=true, salto short-circuit e faccio smoke test");
  }

  try {
    const h = await client.health();
    if (h.status === 503 || (h.consecutiveFailures || 0) > 5) {
      client.logStep("Browser in stato recovering, provo client.start()...");
      try {
        await client.start();
        const deadline = Date.now() + 15_000;
        while (Date.now() < deadline) {
          const h2 = await client.health();
          if (h2.browserRunning && h2.browserConnected) break;
          await new Promise((r) => setTimeout(r, 1000));
        }
        const h3 = await client.health();
        if (h3.browserRunning && h3.browserConnected) return;
      } catch (startErr) {
        client.logStep(`client.start() fallito (${startErr.message}), fallback a docker restart...`);
      }
      // Camofox remoto: niente docker restart, si passa al flow di (re)start qui sotto.
      if (!client.IS_LOCAL) {
        client.logStep(`Camofox remoto (${client.BASE_URL}): salto il riavvio del container`);
        throw new Error("remote camofox");
      }
      client.logStep("Recupero via client.start() non riuscito, riavvio container...");
      markRepair();
      try {
        execSync(`docker restart ${CONTAINER}`, { stdio: "pipe", windowsHide: true });
      } catch (restartErr) {
        throw new Error("Riavvio container fallito: " + restartErr.message);
      }
      const deadline = Date.now() + 30_000;
      while (Date.now() < deadline) {
        try {
          const h2 = await client.health();
          if (h2.browserRunning) return;
        } catch {
          // server still starting, keep polling
        }
        await new Promise((r) => setTimeout(r, 1000));
      }
      throw new Error("Browser non disponibile dopo riavvio container (30s timeout)");
    }
  } catch {
    // health fallita, passo al flow legacy di (re)start
  }

  client.logStep("Browser non in esecuzione, avvio...");
  await client.start();

  const BACKOFFS = [3, 5, 8, 12, 18];
  let hung = 0;
  for (const delay of BACKOFFS) {
    await new Promise((r) => setTimeout(r, delay * 1000));
    client.logStep(`Smoke test browser (attesa ${delay}s)...`);
    try {
      const tab = await openTestTab(COLD_TAB_MS);
      if (!tab) return; // lento, ma altri processi stanno leggendo
      try {
        await client.evaluate(tab.tabId, "document.readyState === 'complete' || document.readyState === 'interactive' ? 'ok' : 'loading'");
        client.logStep("Smoke test superato, browser operativo");
        return;
      } finally {
        try { await closeTrackedTab(tab.tabId); } catch {}
      }
    } catch (e) {
      client.logStep(`Smoke test fallito: ${e.message}`);
      if (e.name !== "TimeoutError") continue;
      // Nessuna risposta: la creazione della sessione e' appesa e ogni nuova tab si accoda a quella.
      // Riprovare o riavviare il browser non serve, solo il riavvio del container la libera.
      hung++;
      if (canRestartContainer()) {
        await restartContainer("le tab non si aprono");
        await client.start();
      } else if (hung >= 2) {
        throw new Error(containerRestarted
          ? `tabs do not open even after the restart of container ${CONTAINER}`
          : `tabs do not open at ${client.BASE_URL}: restart the Camofox container${client.IS_LOCAL ? "" : " on its host"}`);
      }
    }
  }
  throw new Error("Browser non operativo dopo " + BACKOFFS.length + " tentativi di smoke test");
}

// Tempo per una tab di prova. Se la sessione non e' aperta il server prima la ricrea, ricaricando cookie e
// localStorage salvati: con qualche MB servono anche piu' di 8 s. Dichiararlo bloccato prima e mandare /stop a
// meta' lascia la creazione appesa per sempre (Camofox 1.19): da li' si esce solo riavviando il container.
const WARM_TAB_MS = 8000;
const COLD_TAB_MS = 20000;

// Oltre questo tempo una tab di prova non si aspetta piu', anche se altri processi ricevono risposte.
const TEST_TAB_MAX_MS = 35000;

// Tab di prova. Si aspetta finche' Camofox risponde a qualcuno: con piu' agenti insieme puo' essere solo lento,
// e una riparazione chiuderebbe le tab di tutti. E' bloccato quando per windowMs nessun processo riceve risposte:
// allora lancia TimeoutError (o l'errore del server). null: non aperta in TEST_TAB_MAX_MS, ma altri lavorano.
async function openTestTab(windowMs) {
  const start = Date.now();
  const lastAnswer = (opts) => {
    const at = lastSeen(client.SERVICE, opts);
    return at > repairedAt ? at : 0;
  };
  for (;;) {
    const ctrl = new AbortController();
    let settled = null;
    // Il timeout piu' lungo dell'attesa serve a chiudere la tab se si apre dopo che si e' smesso di aspettarla.
    const create = createTrackedTab("http://example.com", { timeoutMs: TEST_TAB_MAX_MS + 10000, signal: ctrl.signal, trusted: true })
      .then((tab) => (settled = { tab }), (err) => (settled = { err }));
    const attemptStart = Date.now();
    while (!settled) {
      const quietSince = Math.max(attemptStart, lastAnswer());
      const left = Math.min(quietSince + windowMs, start + TEST_TAB_MAX_MS) - Date.now();
      if (left <= 0) break;
      await Promise.race([create, new Promise((r) => setTimeout(r, Math.min(left, 500)))]);
    }
    if (settled?.tab) return settled.tab;
    const now = Date.now();
    const othersWork = lastAnswer({ othersOnly: true }) > now - windowMs;
    if (!settled) {
      if (now - start >= TEST_TAB_MAX_MS && othersWork) {
        client.logStep("tab di prova non aperta, ma altri processi ricevono risposte: Camofox e' lento, non bloccato");
        create.then(() => { if (settled.tab) closeTrackedTab(settled.tab.tabId).catch(() => {}); });
        return null;
      }
      ctrl.abort();
      throw Object.assign(new Error(`a test tab did not open and no process got an answer for ${windowMs} ms`), { name: "TimeoutError" });
    }
    if (!othersWork) throw settled.err;
    if (now - start >= TEST_TAB_MAX_MS) return null;
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function hasOpenSession() {
  try {
    return (await client.request("GET", "/health", { timeoutMs: 5000, quiet: true })).activeSessions > 0;
  } catch {
    return false;
  }
}

// Una volta sola per processo: se non basta, un altro riavvio non cambia niente.
let containerRestarted = false;

function canRestartContainer() {
  return client.IS_LOCAL && !NO_RECOVERY && !containerRestarted;
}

// -t 5: un server bloccato non esce da solo col SIGTERM, inutile aspettare i 10 s di default.
async function restartContainer(why) {
  containerRestarted = true;
  client.logStep(`Camofox bloccato (${why}): docker restart ${CONTAINER}...`);
  markRepair();
  try {
    docker(`restart -t 5 ${CONTAINER}`);
  } catch (err) {
    const msg = (String(err.stderr || "").trim() || String(err.message || err)).replace(/\s+/g, " ").trim();
    throw new Error(`container ${CONTAINER} could not be restarted: ${msg.slice(0, 300)}${portHint(msg)}`);
  }
  if (!(await waitForServer(45_000))) throw new Error(`container ${CONTAINER} restarted but the server does not answer at ${client.BASE_URL}`);
}

// Dopo un destroy_session il server puo' restare bloccato: ogni POST /tabs finisce in
// "tab create timed out" (500) mentre /health continua a dire ok. Serve fermare il browser.
// Il server nasconde il motivo nel corpo del 500 ("Internal server error"): si riconosce dal solo 500 su POST /tabs.
// Lo stesso 500 (a volte 409) arriva pero' anche per un URL morto o lento: per questo serve isBrowserStuck().
function isStuckTabError(err) {
  return [409, 500].includes(err?.status) && /^POST \/tabs /.test(err.message || "");
}

// Il browser funziona e il motivo non si e' trovato: si dice almeno che e' la pagina a non essersi aperta.
function notOpened(err) {
  if (!isStuckTabError(err)) return err;
  return Object.assign(new Error(`Camofox could not open the page, and its browser gave no reason (${err.message})`), { status: err.status });
}

// Un download fa fallire la tab subito; dopo un errore lento (sito che non risponde) non vale la pena riprovare l'URL.
const failedFast = (startedAt) => Date.now() - startedAt < 10000;

// Sonda: se una tab su una pagina banale si apre, il browser e' sano e il problema e' l'URL.
// Con urlToCheck, nella stessa tab si cerca anche perche' quell'URL non si apre: il motivo diventa l'errore.
async function isBrowserStuck(urlToCheck = null, triesLeft = 2) {
  let tab;
  try {
    tab = await openTestTab((await hasOpenSession()) ? WARM_TAB_MS : COLD_TAB_MS);
  } catch {
    return true;
  }
  if (!tab) return false;
  let why = null;
  try {
    if (urlToCheck) why = await whyNotOpened(tab.tabId, urlToCheck);
  } finally {
    try { await closeTrackedTab(tab.tabId); } catch {}
  }
  // La tab di prova e' stata chiusa con le altre dal server (vedi isTabGone): si controlla di nuovo con una nuova.
  if (why === TAB_GONE) return triesLeft > 0 ? isBrowserStuck(urlToCheck, triesLeft - 1) : false;
  if (why) throw new Error(why);
  return false;
}

// Dopo 3 aperture fallite di fila (file da scaricare, siti morti), anche di processi diversi, il server chiude la sessione
// con tutte le sue tab: chi ne stava usando una riceve 404, 410 o 503, e non dice niente sull'URL.
const TAB_GONE = Symbol("tab gone");
const isTabGone = (err) => [404, 410, 503].includes(err?.status);

// Errore mostrato da Firefox nella tab al posto della pagina, o null. Se un redirect ha portato a un indirizzo
// di questo computer o della rete locale, conta quello.
async function shownError(tabId, url) {
  const res = await client.evaluate(tabId, "document.documentURI").catch((err) => {
    if (isTabGone(err)) throw err;
    return null; // la tab sta ancora passando alla pagina d'errore
  });
  const error = netError(res?.result);
  return error && ((await blockedRedirect(url, error.url)) || error.reason);
}

// Il server risponde col solito 500 senza motivo sia a un sito che non si apre sia a un file: Firefox scarica i tipi
// di contenuto che non sa mostrare (es. application/vnd.api+json). Navigando da una tab gia' aperta il motivo resta
// invece nella tab: la pagina d'errore di Firefox, o il download.
async function whyNotOpened(tabId, url) {
  try {
    await client.request("POST", `/tabs/${tabId}/navigate`, { body: { userId: client.USER_ID, url }, timeoutMs: 8000 });
    return null;
  } catch (err) {
    if (isTabGone(err)) return TAB_GONE;
    if (![409, 500].includes(err.status)) return null;
  }
  // La pagina d'errore compare un attimo dopo la risposta, il download solo a salvataggio finito.
  for (let i = 0; i < 5; i++) {
    try {
      const error = await shownError(tabId, url);
      if (error) return error;
      const file = (await client.downloads(tabId))?.downloads?.[0];
      if (file) return `file download: the site sends this URL as a file that Firefox does not show (${file.filename}, ${file.bytes} bytes), so Camofox cannot read it`;
    } catch (err) { return isTabGone(err) ? TAB_GONE : null; }
    await new Promise((r) => setTimeout(r, 400));
  }
  return null;
}

// Se il riavvio non riesce l'errore porta il marcatore "camofox_stuck": smart-extract salta Camofox per gli URL restanti.
// Con la sessione aperta basta di solito fermare il browser (/stop) e riavviarlo; se /stop non risponde (8 s), o se
// la sessione non si e' mai aperta (creazione appesa, vedi COLD_TAB_MS), si riavvia subito il container.
// since: quando questo processo ha iniziato a vedere il problema (vedi underRepairLock).
async function recoverStuckBrowser(since) {
  try {
    await underRepairLock(since, async () => {
      if (!(await serverReachable())) await waitForServer(30_000);
      return isBrowserStuck();
    }, repairBrowser);
  } catch (err) {
    if (err.status === 500 && /^camofox_stuck/.test(err.message)) throw err;
    throw Object.assign(new Error(`camofox_stuck: ${err.message}`), { status: 500 });
  }
}

async function repairBrowser() {
  client.logStep("Creazione tab bloccata, provo a ripristinare Camofox...");
  try {
    let restartError = null;
    let restarted = false;
    if (canRestartContainer() && !(await hasOpenSession())) {
      try {
        await restartContainer("la sessione non si apre");
        restarted = true;
      } catch (err) {
        restartError = err;
        client.logStep(`${err.message}: provo a riavviare solo il browser`);
      }
    }
    if (!restarted) {
      markRepair();
      try {
        await client.request("POST", "/stop", { body: {}, timeoutMs: 8000 });
      } catch (err) {
        if (restartError) throw restartError;
        if (!client.IS_LOCAL) throw new Error(`Camofox at ${client.BASE_URL} does not answer /stop (remote: restart it on its host)`);
        if (!canRestartContainer()) throw new Error(`Camofox at ${client.BASE_URL} does not answer /stop: restart container ${CONTAINER}`);
        await restartContainer(`/stop fallito: ${err.message.slice(0, 300)}`);
      }
    }
    await new Promise((r) => setTimeout(r, 2000));
    try {
      await ensureBrowser({ forceVerify: true });
    } catch (err) {
      throw restartError || err;
    }
  } catch (err) {
    throw Object.assign(new Error(`camofox_stuck: ${err.message}`), { status: 500 });
  }
}

// 410 "page_crashed" / "browser_restarted": the server marks them retryable, a new tab usually works.
function isRetryableGone(err) {
  return err?.status === 410 && /page_crashed|browser_restarted|retryable":true/.test(err.message || "");
}

// CAMOFOX_NO_RECOVERY=1 (several camofox.mjs running in parallel): never stop the browser,
// it would kill the other processes' tabs. The URL fails and the caller handles it.
const NO_RECOVERY = !!process.env.CAMOFOX_NO_RECOVERY;

// Pagina intermedia (verifica Anubis, consenso ai cookie di Google/YouTube, pagina ancora vuota) al posto di
// quella chiesta: si aspetta quella vera, lasciando 5 s della scadenza interna per leggerla. Se non arriva,
// tab.interstitial dice a chi chiama che il contenuto non e' quello della pagina; tab.warning che la pagina
// e' quella giusta ma vuota o coperta dal riquadro dei cookie.
async function passInterstitialTab(tab) {
  const left = deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 5000 : Infinity;
  const evaluate = async (expression) => (await client.evaluate(tab.tabId, expression))?.result;
  const res = await passInterstitial(
    evaluate,
    () => client.waitForSettle(tab.tabId, 2000),
    Math.min(25000, left),
  );
  if (!res) {
    // Durante l'attesa la prima pagina puo' averne caricata un'altra da sola: vale lo stato di quella aperta ora.
    const status = await evaluate(PAGE_STATUS_EXPR).catch(() => 0);
    if (status > 0 && status !== tab.httpStatus) Object.assign(tab, { httpStatus: status, navigationOk: status < 400 });
    return;
  }
  client.logStep(`Pagina intermedia (${res.type}): ${res.passed ? "superata" : "non superata"}`);
  // Lo stato HTTP era quello della pagina intermedia (per i tipi INCOMPLETE puo' essere rimasta la stessa pagina).
  if (res.passed) {
    tab.httpStatus = res.httpStatus ?? (INCOMPLETE[res.type] ? tab.httpStatus : undefined);
    if (res.httpStatus) tab.navigationOk = res.httpStatus < 400;
  } else if (INCOMPLETE[res.type]) tab.warning = INCOMPLETE[res.type];
  else tab.interstitial = res.type;
}

async function withRecoverableTab(url, fn, { waitMs = 0, maxRetries = 1 } = {}) {
  let tab;
  let retried = false;
  let recovered = false;
  let goneRetried = false;
  for (let attempt = 0; attempt <= maxRetries + 2; attempt++) {
    const startedAt = Date.now();
    try {
      tab = await createTrackedTab(url);
      break;
    } catch (err) {
      if (isRetryableGone(err) && !goneRetried) {
        goneRetried = true;
        client.logStep(`withRecoverableTab: ${err.message.slice(0, 80)}, nuovo tentativo con una tab nuova...`);
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      if (err.status === 503 && !retried) {
        client.logStep(`withRecoverableTab: 503 su createTab (${err.message.slice(0,80)}), retry con forceVerify...`);
        retried = true;
        await ensureBrowser({ forceVerify: true });
        continue;
      }
      if (isStuckTabError(err) && !recovered && !NO_RECOVERY && await isBrowserStuck(failedFast(startedAt) ? url : null)) {
        recovered = true;
        await recoverStuckBrowser(startedAt);
        continue;
      }
      throw notOpened(err);
    }
  }
  try {
    if (waitMs > 0) await client.waitForSettle(tab.tabId, waitMs);
    // Una risposta che il browser non riesce a leggere e' per il server una pagina aperta, con il suo stato HTTP.
    const error = await shownError(tab.tabId, url);
    if (error) throw new Error(error);
    await passInterstitialTab(tab);
    return await fn(tab.tabId, tab);
  } finally {
    try { await closeTrackedTab(tab.tabId); } catch {}
  }
}

// httpStatus/navigationOk sono presenti solo da Camofox 1.15+: con server piu' vecchi si omettono.
function navStatus(tab) {
  const out = {};
  if (tab?.httpStatus !== undefined) out.httpStatus = tab.httpStatus;
  if (tab?.navigationOk !== undefined) out.navigationOk = tab.navigationOk;
  if (tab?.interstitial) out.interstitial = tab.interstitial;
  if (tab?.warning) out.warning = tab.warning;
  return out;
}

async function cmdHealth() {
  const h = await client.health();
  ok(h);
}

async function cmdStart() {
  await client.start();
  ok({ started: true });
}

async function cmdStop() {
  await client.stop();
  ok({ stopped: true });
}

// PDF aperto nel visualizzatore di Firefox (PDF.js): Readability e il testo della pagina vedono solo
// le pagine gia' disegnate (le prime), quindi il testo si legge da PDF.js pagina per pagina.
// PDFViewerApplication sta nel contesto della pagina: dal contesto isolato dell'evaluate si arriva
// con wrappedJSObject, e il lavoro asincrono gira li' dentro (le Promise della pagina non si
// possono attendere da qui). Restituisce null se la pagina non e' un PDF.
// Budget sotto i 30 s di default dell'evaluate su Camofox: oltre, si restituiscono le pagine lette.
// firefoxOnly: solo il visualizzatore di Firefox, non quello che un sito mette dentro una sua pagina.
const pdfTextExpr = (budgetMs, firefoxOnly) => `(async () => {
  const w = window.wrappedJSObject;
  if (${firefoxOnly} && document.contentType !== 'application/pdf') return null;
  if (!w || typeof w.PDFViewerApplication !== 'object' || !w.PDFViewerApplication) return null;
  w.__bsPdf = null;
  w.eval(\`(async () => {
    const app = PDFViewerApplication;
    const t0 = Date.now();
    while (!app.pdfDocument && Date.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 200));
    const doc = app.pdfDocument;
    if (!doc) { window.__bsPdf = JSON.stringify({ error: 'PDF not loaded (it may be password-protected)' }); return; }
    const pages = [];
    let i = 1;
    for (; i <= doc.numPages && Date.now() - t0 < ${budgetMs}; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      pages.push(tc.items.map((it) => it.str + (it.hasEOL ? '\\\\n' : '')).join('').replace(/[ \\\\t]+\\\\n/g, '\\\\n').trim());
    }
    let title = '';
    try { title = (await doc.getMetadata())?.info?.Title || ''; } catch {}
    window.__bsPdf = JSON.stringify({ pages: doc.numPages, pagesRead: i - 1, title, text: pages.join('\\\\n\\\\n') });
  })().catch((e) => { window.__bsPdf = JSON.stringify({ error: String(e) }); })\`);
  const t0 = Date.now();
  while (!w.__bsPdf && Date.now() - t0 < ${budgetMs + 4000}) await new Promise((r) => setTimeout(r, 200));
  return w.__bsPdf ? String(w.__bsPdf) : JSON.stringify({ error: 'PDF text extraction timed out' });
})()`;

// Il testo appena letto prende il posto del visualizzatore nella pagina, come un file di testo aperto nel
// browser: un'espressione trova cosi' tutto il documento in document.body.innerText, non le pagine disegnate.
const PDF_TO_PAGE_EXPR = `(() => {
  const pdf = JSON.parse(String(window.wrappedJSObject.__bsPdf));
  const pre = document.createElement('pre');
  pre.textContent = pdf.text;
  document.body.replaceChildren(pre);
  document.title = pdf.title || '';
  return true;
})()`;

async function readPdfText(tabId, { budgetMs = 20000, firefoxOnly = false } = {}) {
  try {
    const res = await client.evaluate(tabId, pdfTextExpr(budgetMs, firefoxOnly));
    if (!res?.result) return null;
    const pdf = JSON.parse(res.result);
    // Un PDF scansionato ha pagine senza testo: restano solo i separatori.
    if (typeof pdf.text === "string" && !pdf.text.trim()) pdf.text = "";
    return pdf;
  } catch (err) {
    if (isTabGone(err)) throw err;
    client.logStep(`Lettura PDF fallita: ${err.message.slice(0, 120)}`);
    return null;
  }
}

// Una pagina di blocco o di verifica e' piu' corta di cosi'.
const SHORT_PAGE_CHARS = 3000;
const NO_PDF_TEXT = "no text in the PDF: it may be a scan";
const BAD_XML = "the XML of this URL has a syntax error, so Firefox shows only the error";

// Feed, sitemap e altri XML: { text, title }, { malformed: true }, oppure null se la pagina non e' un XML.
async function readXml(tabId) {
  try {
    return (await client.evaluate(tabId, `${XML_PAGE_FN}()`))?.result || null;
  } catch (err) {
    if (isTabGone(err)) throw err;
    client.logStep(`Non si e' potuto controllare se la pagina e' un XML: ${err.message.slice(0, 120)}`);
    return null;
  }
}

// Le eccezioni si raccolgono nella pagina: un 400 e' codice che non si compila, un 500 un valore non restituibile.
function whyNotRun(status, code) {
  if (status === 500) return "its value cannot leave the page: return text, numbers, lists or plain objects";
  const AsyncFunction = (async () => {}).constructor;
  try { new AsyncFunction(code); } catch (e) { return String(e); }
  return "return and await work only inside a function: (() => { ...; return value; })() or (async () => { ... })()";
}

// Un'espressione durata di piu' ha gia' aspettato la pagina.
const OWN_WAIT_MS = 3000;

// Espressione di chi chiama: { result } oppure { result: null, exprError }. Il server risponde a ogni errore con
// un 500 (o 400) senza motivo, uguale a quello di un guasto: se la tab risponde ancora, l'errore e' dell'espressione.
// wait: attesa prima di ripetere, una volta sola, un'espressione che non ha trovato niente o e' fallita, perche' la pagina
// puo' non aver ancora disegnato cio' che cerca. Non serve se il codice e' sbagliato o se ha gia' aspettato da sola.
async function evaluateExpr(tabId, expression, wait = null) {
  const start = Date.now();
  let result;
  try {
    result = (await client.evaluate(tabId, withExprError(expression)))?.result ?? null;
  } catch (err) {
    if (![400, 500].includes(err.status)) throw err;
    const alive = await client.evaluate(tabId, "1").catch((e) => { if (isTabGone(e)) throw e; return null; });
    if (alive?.result !== 1) throw err;
    return { result: null, exprError: whyNotRun(err.status, expression) };
  }
  const failed = typeof result?.__bsExprError === "string";
  if (wait && (failed || isEmptyResult(result) || isEmptyList(result)) && Date.now() - start < OWN_WAIT_MS) {
    await wait();
    return evaluateExpr(tabId, expression);
  }
  return failed ? { result: null, exprError: result.__bsExprError.slice(0, 300) } : { result };
}

// Lo snapshot con tutte le righe delle tabelle che disegnano solo quelle in vista. Si leggono prima: i ref valgono per la
// pagina com'e' dopo.
async function snapshotWithTables(tabId) {
  const found = (await client.evaluate(tabId, READ_TABLES_EXPR).catch(() => null))?.result;
  const res = await client.snapshot(tabId);
  fixStructure(res?.structure, found);
  return res;
}

async function cmdReadability(urls, { minChars = 0 } = {}) {
  const results = [];
  for (const url of urls) {
    try {
      await ensureBrowser();
      let readabilityResult = null;
      let snapshotResult = null;
      let renderedText = null;
      let readabilityError = null;
      let snapshotError = null;
      let navInfo = {};
      let pdf = null;
      let xml = null;
      let pageChars = 0;
      let own = 0;
      let wrongBlock = false;
      let partial = false;
      let consentBanner = '';
      let kind = null;
      let mainChars = null;
      let calm = true;
      let frames = [];
      let cut = null;

      await withRecoverableTab(url, async (tabId, tab) => {
        navInfo = navStatus(tab);
        pdf = await readPdfText(tabId);
        if (pdf?.text) {
          client.logStep(`PDF: ${pdf.pagesRead}/${pdf.pages} pagine lette dal visualizzatore`);
          return;
        }
        if (pdf) client.logStep(`PDF senza testo leggibile (${pdf.error || "nessun testo"}), passo a Readability`);
        // Un XML non ha ne' articolo ne' accessibility tree (lo snapshot ci perderebbe 14 s): il contenuto e' il sorgente.
        xml = await readXml(tabId);
        if (xml) {
          client.logStep(xml.malformed ? "XML con errori di sintassi" : `XML: ${xml.text.length} caratteri`);
          pageChars = xml.text?.length || 0;
          return;
        }
        // Immagine, video o suono: non c'e' testo. File di testo: e' gia' il contenuto, senza menu ne' articolo da cercare.
        kind = await client.pageKind(tabId);
        if (kind?.media) return;
        if (kind?.text) {
          renderedText = (await client.pageText(tabId)).text;
          pageChars = renderedText?.trim().length || 0;
          return;
        }
        // Una pagina che si disegna con gli script per qualche secondo mostra solo il menu: si aspetta il resto,
        // lasciando 10 s della scadenza interna per leggerlo.
        if (!(navInfo.httpStatus >= 400)) {
          const left = deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 10000 : Infinity;
          mainChars = await client.waitForMain(tabId, Math.min(MAIN_WAIT_MS, left));
          // Cio' che si vede puo' essere provvisorio: si legge quando la pagina ha finito di lavorare.
          calm = await client.waitForCalm(tabId, Math.min(CALM_MAX_MS, deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 10000 : Infinity));
        }
        // Le tabelle che disegnano solo le righe in vista diventano tabelle intere, prima di leggere il testo. Si controlla
        // anche dopo: una pagina che si sta ancora disegnando puo' averne aggiunta una nel frattempo, e allora si rilegge.
        const tables = tableReader(async (e) => (await client.evaluate(tabId, e).catch(() => null))?.result);
        const drawTables = () => tables.draw(deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 10000 : Infinity);
        await drawTables();
        let rereads = 2;
        let fuller = null;
        const maxAttempts = 2;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          client.logStep(`Readability tentativo ${attempt}/${maxAttempts}...`);
          let res = null;
          try {
            res = await client.readability(tabId);
          } catch (err) {
            // un errore della pagina (es. CSP) non va perso con gli altri risultati: si passa ai fallback nella stessa tab
            readabilityError = err.message;
            client.logStep(`Readability fallita (${err.message.slice(0, 80)}), passo ai fallback nella stessa tab`);
            break;
          }
          let parsed = null;
          if (res?.result) {
            try { parsed = JSON.parse(res.result); } catch {
              client.logStep(`Readability: JSON.parse fallito, raw result: ${String(res.result).slice(0, 80)}`);
              parsed = null;
            }
          }
          if (parsed?.pageChars) pageChars = parsed.pageChars;
          if (parsed) fuller = parsed.fuller || null;
          if (parsed?.text) {
            own = parsed.own;
            readabilityResult = { title: parsed.title, text: parsed.text, excerpt: parsed.excerpt, length: parsed.length, publishedTime: parsed.publishedTime || null, byline: parsed.byline || null };
            if (rereads-- > 0 && await drawTables()) { attempt--; continue; }
            break;
          }
          if (attempt < maxAttempts) {
            client.logStep("Readability → null, attendo che la pagina si stabilizzi e riprovo...");
            await client.waitForSettle(tabId, 1500);
          }
        }

        cut = tables.missing();
        const tooShort = readabilityResult && minChars > 0 && readabilityResult.text.trim().length < minChars;
        // Meno di 1000 caratteri utili (senza link e testo nascosto) e meno di un terzo della pagina: di solito
        // Readability ha scelto il blocco sbagliato (riquadro laterale, menu). Stessa regola di cloak-fetch.mjs.
        if (readabilityResult && !tooShort) {
          wrongBlock = own < 1000 && own * 3 < pageChars;
        }
        if (!readabilityResult || tooShort || wrongBlock) {
          client.logStep(tooShort || wrongBlock
            ? `Readability troppo corta (${readabilityResult.text.trim().length} caratteri, ${own} utili, pagina ${pageChars}), fallback a snapshot e testo nella stessa tab...`
            : "Readability → null, fallback a snapshot e testo nella stessa tab...");
          try {
            const t = await client.pageText(tabId, { panels: true });
            renderedText = t.text;
            consentBanner = t.banner;
          } catch { /* il testo e' solo un ulteriore fallback */ }
          // Non letto prima, per esempio perche' la pagina stava cambiando.
          if (mainChars === null && !(navInfo.httpStatus >= 400)) mainChars = await client.waitForMain(tabId, 1000);
          // Il testo della pagina non vede i componenti web e i frame: se il contenuto e' li', lo snapshot (lento) non serve.
          const embedded = await client.embeddedText(tabId);
          const shown = renderedText?.trim().length || 0;
          if (embedded.length >= Math.max(minChars, 1) && (shown < minChars || embedded.length > shown)) {
            renderedText = [renderedText?.trim(), embedded].filter(Boolean).join("\n\n");
            pageChars = Math.max(pageChars, renderedText.length);
          } else {
            try {
              snapshotResult = await client.snapshot(tabId);
            } catch (err) {
              snapshotError = err.message;
            }
          }
        } else if (fuller) {
          // Readability ha perso dei paragrafi dell'articolo: vale il testo che li contiene tutti.
          client.logStep(`Readability incompleta (mancano ${fuller.lost} caratteri di testo), uso il testo del contenuto principale`);
          renderedText = fuller.text;
          partial = true;
        }
        // Il testo dei frame di altri siti non si vede da qui: lo legge smart-extract.mjs dal loro indirizzo.
        if (!(navInfo.httpStatus >= 400)) frames = await client.contentFrames(tabId);
      }, { waitMs: 2000 });

      const item = { url, readability: readabilityResult, snapshot: snapshotResult, ...navInfo };
      if (pdf?.text) item.pdf = pdf;
      else if (pdf) item.pdfError = pdf.error || NO_PDF_TEXT;
      if (xml?.text) item.xml = xml;
      else if (xml) item.error = BAD_XML;
      if (kind?.media) item.media = kind.media;
      if (kind?.text) item.textFile = true;
      if (frames.length) item.frames = frames;
      if (cut) item.cutTables = cut;
      if (!calm) item.changing = true;
      if (mainChars !== null && mainChars < ONLY_MENU_CHARS) item.onlyMenu = mainChars;
      if (renderedText) item.renderedText = renderedText;
      // Con un errore HTTP serve la lunghezza di tutta la pagina: una pagina corta e' il blocco, non il contenuto.
      if (navInfo.httpStatus >= 400 && pageChars) item.pageChars = pageChars;
      if (consentBanner) item.consentBanner = consentBanner;
      if ((wrongBlock || partial) && renderedText) item.partialReadability = true;
      if (snapshotError) item.snapshotError = snapshotError;
      if (readabilityError) item.readabilityError = readabilityError;
      if (!pdf?.text && !xml && !kind?.media && !readabilityResult && !snapshotResult && !renderedText) item.error = readabilityError || snapshotError || "no content";
      results.push(item);
    } catch (err) {
      results.push({ url, readability: null, snapshot: null, error: err.message });
    }
  }
  ok({ results });
}

async function cmdEvaluate(url, expression) {
  await ensureBrowser();
  const item = await withRecoverableTab(url, async (tabId, tab) => {
    // Prima della scadenza interna servono 4 s di margine della lettura e 2 s per l'espressione.
    const left = deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 6000 : Infinity;
    const pdf = await readPdfText(tabId, { budgetMs: Math.round(Math.max(2000, Math.min(20000, left))), firefoxOnly: true });
    if (pdf) {
      const item = { url, result: null, ...navStatus(tab) };
      if (!pdf.text) return { ...item, pdfError: pdf.error || NO_PDF_TEXT };
      client.logStep(`PDF: ${pdf.pagesRead}/${pdf.pages} pagine lette, espressione valutata sul testo`);
      item.pdf = { pages: pdf.pages, pagesRead: pdf.pagesRead };
      await client.evaluate(tabId, PDF_TO_PAGE_EXPR);
      return Object.assign(item, await evaluateExpr(tabId, expression));
    }
    const xml = await readXml(tabId);
    if (xml?.malformed) return { url, result: null, xmlError: BAD_XML, ...navStatus(tab) };
    const kind = await client.pageKind(tabId);
    if (kind?.media) return { url, result: null, media: kind.media, ...navStatus(tab) };
    // Un file di testo (JSON, CSV...) o un XML non cambia piu': aspettare non serve. Per le pagine restano 4 s della
    // scadenza interna per ripetere l'espressione e leggere il testo.
    const wait = xml || kind?.text ? null
      : () => client.waitForQuiet(tabId, 1000, Math.min(3000, deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 4000 : Infinity));
    // Restano 10 s della scadenza interna, perche' un'espressione puo' aspettare da sola.
    const calm = !wait || tab.httpStatus >= 400
      || await client.waitForCalm(tabId, Math.min(CALM_MAX_MS, deadlineMs > 0 ? deadlineMs - process.uptime() * 1000 - 10000 : Infinity));
    const item = { url, ...(await evaluateExpr(tabId, expression, wait)), ...navStatus(tab), ...(calm ? {} : { changing: true }) };
    // Il risultato non dice se la pagina e' quella giusta: un blocco si riconosce dal suo testo, che e' breve.
    try {
      const text = (await client.pageText(tabId)).text.trim();
      item.pageChars = text.length;
      if (text.length < SHORT_PAGE_CHARS) item.shortPage = text;
    } catch { /* solo un dato in piu' */ }
    return item;
  }, { waitMs: 1000 });
  ok(item);
}

async function cmdSnapshot(url) {
  await ensureBrowser();
  const item = await withRecoverableTab(url, async (tabId, tab) => {
    const res = await snapshotWithTables(tabId);
    return { url, snapshot: res, ...navStatus(tab) };
  }, { waitMs: 1000 });
  ok(item);
}

// <url|tabId> [file] e --fullpage in qualunque posizione. Un'opzione sbagliata non diventa il nome del file.
function screenshotArgs(args) {
  const isFull = (a) => /^--full-?page$/i.test(a);
  const unknown = args.find((a) => a.startsWith("--") && !isFull(a));
  if (unknown) fail(`unknown option ${unknown}: screenshot accepts only --fullpage`);
  const [target, out] = args.filter((a) => !isFull(a));
  if (!target) usage();
  return { target, out: out || join(tmpdir(), "camofox_screenshot.png"), fullPage: args.some(isFull) };
}

// Firefox non fa immagini piu' lunghe di cosi' (per lato): il server risponde solo "Internal server error".
const MAX_SHOT_PX = 32767;
const PAGE_SIZE_EXPR = "(() => { const d = document.documentElement, b = document.body; return [Math.max(d.scrollWidth, b?.scrollWidth || 0), Math.max(d.scrollHeight, b?.scrollHeight || 0)]; })()";
// Le immagini con loading=lazy fuori dalla parte visibile non sono mai state chieste: nella foto intera sarebbero vuote.
const LOAD_LAZY_EXPR = "[...document.querySelectorAll('img[loading=\"lazy\"], iframe[loading=\"lazy\"]')].map((el) => { el.loading = 'eager'; }).length";
const IMAGES_PENDING_EXPR = "[...document.images].filter((i) => !i.complete).length";
const IMAGES_WAIT_MS = 8000;

async function saveScreenshot(tabId, { out, fullPage }) {
  const evaluate = async (expression) => (await client.evaluate(tabId, expression))?.result;
  if (fullPage) {
    try {
      const end = Date.now() + IMAGES_WAIT_MS;
      if (await evaluate(LOAD_LAZY_EXPR)) {
        while (Date.now() < end && await evaluate(IMAGES_PENDING_EXPR)) await new Promise((r) => setTimeout(r, 300));
      }
    } catch { /* la foto si fa con le immagini che ci sono */ }
  }
  let res;
  try {
    res = await client.screenshotRaw(tabId, { fullPage });
  } catch (err) {
    const size = fullPage && err.status === 500 ? await evaluate(PAGE_SIZE_EXPR).catch(() => null) : null;
    if (!size?.some((px) => px > MAX_SHOT_PX)) throw err;
    throw new Error(`the page is ${size[0]}x${size[1]} px, too large for one picture (at most ${MAX_SHOT_PX} px per side): take it without --fullpage, or in parts with tab open, tab scroll and tab screenshot`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const dir = dirname(out);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(out, buf);
}

async function cmdScreenshot(args) {
  const { target: url, ...shot } = screenshotArgs(args);
  await ensureBrowser();
  let nav;
  try {
    nav = await withRecoverableTab(url, async (tabId, tab) => {
      await saveScreenshot(tabId, shot);
      return navStatus(tab);
    }, { waitMs: 2000 });
  } catch (err) {
    fail(err.message);
  }
  ok({ screenshot: shot.out, ...nav });
}

async function cmdPdf(url, outputPath) {
  await ensureBrowser();
  // fail() chiama process.exit: va fuori dal callback, altrimenti il finally di withRecoverableTab non chiude la tab
  const pdfError = (msg, details) => Object.assign(new Error(msg), { pdfError: true, details });
  let item;
  try {
  item = await withRecoverableTab(url, async (tabId, tab) => {
    let saved;
    try {
      saved = await client.fetchCurrentResource(tabId);
    } catch (err) {
      if (err.status === 415) throw pdfError("La risorsa aperta non e' un PDF", err.message);
      if (err.status === 413) throw pdfError("PDF troppo grande (limite Camofox 50 MB)", err.message);
      throw err;
    }
    const id = saved?.download?.id;
    const list = await client.downloads(tabId, { includeData: true, maxBytes: 50 * 1024 * 1024 });
    const items = Array.isArray(list?.downloads) ? list.downloads : [];
    const dl = items.find((d) => d.id === id) || items[items.length - 1];
    if (!dl?.dataBase64) throw pdfError("Dati del PDF non disponibili", dl?.dataSkipped || dl?.readError || "download vuoto");
    const buf = Buffer.from(dl.dataBase64, "base64");
    const name = basename(dl.suggestedFilename || "document.pdf").replace(/[^\w.-]/g, "_");
    const out = outputPath || join(tmpdir(), `camofox_${name.endsWith(".pdf") ? name : name + ".pdf"}`);
    const dir = dirname(out);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(out, buf);
    return { url, pdf: out, bytes: buf.length, ...navStatus(tab) };
  }, { waitMs: 1000 });
  } catch (err) {
    if (err.pdfError) fail(err.message, err.details);
    throw err;
  }
  ok(item);
}

async function cmdTab(sub, args) {
  switch (sub) {
    case "open": {
      if (args.length === 0) usage();
      const waitFlag = args.includes("--wait");
      const url = args.find((a) => !a.startsWith("--")) || args[0];
      const waitMs = waitFlag ? 2000 : 0;
      await ensureBrowser();
      let tab;
      let retried = false;
      let recovered = false;
      for (let attempt = 0; attempt <= 2; attempt++) {
        const startedAt = Date.now();
        try {
          tab = await createTrackedTab(url);
          break;
        } catch (err) {
          if (err.status === 503 && !retried) {
            client.logStep(`tab open: 503 su createTab, retry con forceVerify...`);
            retried = true;
            await ensureBrowser({ forceVerify: true });
            continue;
          }
          if (isStuckTabError(err) && !recovered && !NO_RECOVERY && await isBrowserStuck(failedFast(startedAt) ? url : null)) {
            recovered = true;
            await recoverStuckBrowser(startedAt);
            continue;
          }
          throw notOpened(err);
        }
      }
      if (waitMs > 0) {
        await client.waitForSettle(tab.tabId, waitMs);
        await passInterstitialTab(tab);
      }
      openTabs.delete(tab.tabId); // deve restare aperta per i comandi successivi
      ok({ tabId: tab.tabId, url: tab.url || url, ...navStatus(tab) });
      return;
    }
    case "evaluate": {
      if (args.length < 2) usage();
      const [tabId, ...exprParts] = args;
      await readXml(tabId);
      ok(await evaluateExpr(tabId, exprParts.join(" ")));
      return;
    }
    case "snapshot": {
      if (args.length === 0) usage();
      const res = await snapshotWithTables(args[0]);
      ok({ snapshot: res });
      return;
    }
    case "click": {
      if (args.length < 2) usage();
      const res = await client.click(args[0], args[1]);
      ok(res);
      return;
    }
    case "type": {
      if (args.length < 3) usage();
      const [tabId, ref, ...rest] = args;
      const submit = rest.includes("--submit");
      const clear = rest.includes("--clear");
      const textParts = rest.filter((a) => a !== "--submit" && a !== "--clear");
      const res = await client.type(tabId, ref, textParts.join(" "), { submit, clear });
      ok(res);
      return;
    }
    case "select": {
      if (args.length < 3) usage();
      const [tabId, ref, ...optParts] = args;
      ok(await selectOption(client, tabId, ref, optParts.join(" ")));
      return;
    }
    case "press": {
      if (args.length < 2) usage();
      const res = await client.press(args[0], args[1]);
      ok(res);
      return;
    }
    case "scroll": {
      if (args.length === 0) usage();
      const [tabId, direction = "down", amount] = args;
      const res = await client.scroll(tabId, direction, amount ? parseInt(amount) : undefined);
      ok(res);
      return;
    }
    case "navigate": {
      if (args.length < 2) usage();
      let res;
      try {
        res = await client.navigate(args[0], args[1]);
      } catch (err) {
        if (![409, 500].includes(err.status)) throw err;
        let error = null;
        for (let i = 0; i < 4 && !error; i++) { // la pagina d'errore compare un attimo dopo la risposta
          await new Promise((r) => setTimeout(r, 250));
          error = await shownError(args[0], args[1]).catch(() => null);
        }
        if (!error) throw err;
        fail(error);
      }
      ok(res);
      return;
    }
    case "screenshot": {
      const { target: tabId, ...shot } = screenshotArgs(args);
      await saveScreenshot(tabId, shot);
      ok({ screenshot: shot.out });
      return;
    }
    case "extract": {
      if (args.length < 2) usage();
      let schema;
      try {
        schema = JSON.parse(args[1]);
      } catch (err) {
        fail(`the schema is not valid JSON: ${err.message}`);
      }
      const res = await client.extract(args[0], schema);
      ok(res);
      return;
    }
    case "close": {
      if (args.length === 0) usage();
      await client.closeTab(args[0]);
      ok({ closed: true });
      return;
    }
    case "close-all": {
      let closed = 0;
      try {
        const tabsResp = await client.getTabs();
        const tabList = Array.isArray(tabsResp?.tabs) ? tabsResp.tabs : [];
        for (const t of tabList) {
          if (t?.tabId) {
            try { await client.closeTab(t.tabId); closed++; } catch (e) {
              client.logStep(`close-all: impossibile chiudere tab ${t.tabId}: ${e.message}`);
            }
          }
        }
        client.logStep(`close-all: ${closed} tab chiusi`);
      } catch (e) {
        client.logStep(`close-all: GET /tabs fallito (${e.message}), fallback a destroySession`);
        await client.destroySession();
        ok({ closed: -1, fallback: "destroySession" });
        return;
      }
      ok({ closed });
      return;
    }
    default:
      usage();
  }
}

const [,, , ...args] = process.argv;

// What the caller reads of an error that no command has handled.
function explain(err) {
  const msg = String(err?.message || err);
  const onOpenTab = subcommand === "tab" && args[0] !== "open";
  const reopen = 'open the page again with "tab open"';
  // The server closes the tabs by itself when its browser uses too much memory, crashes or opens 3 dead pages in a row.
  if (onOpenTab && isTabGone(err)) {
    return `the tab ${args[1]} is not open in Camofox: the server has closed it (it restarts its browser when it uses too much memory), or the tabId is wrong. To go on, ${reopen} and repeat the steps done on it: tabId and refs will be new (${msg})`;
  }
  if (msg === "fetch failed") {
    return `Camofox not reachable at ${client.BASE_URL} (${err.cause?.code || err.cause?.message || msg})${onOpenTab ? `: ${reopen}, which also starts Camofox when it is stopped` : ""}`;
  }
  if (err?.name === "TimeoutError") return `timeout: Camofox did not answer in time (${msg})`;
  return msg;
}

async function main() {
  if (!["health", "start", "stop", "tab"].includes(subcommand) || args[0] === "open") await waitForRepair();

  // CAMOFOX_SKIP_PREPARE=1: the caller (smart-extract) already ran "prepare" once, so parallel
  // processes neither check the storage age nor race to reset it while tabs are open.
  if (!process.env.CAMOFOX_SKIP_PREPARE && (["readability", "evaluate", "snapshot", "screenshot", "pdf"].includes(subcommand) || (subcommand === "tab" && args[0] === "open"))) {
    await maybeResetStorage();
  }

  switch (subcommand) {
    case "health":
      await cmdHealth();
      break;
    case "prepare": {
      // periodic storage cleanup + browser ready: run once before several commands in parallel.
      // /health can report a running browser that no longer opens tabs: a test tab is opened,
      // and the browser is restarted if it does not open.
      let recovered = false;
      try {
        await maybeResetStorage();
        await ensureBrowser();
        const since = Date.now();
        if (await isBrowserStuck()) {
          if (NO_RECOVERY) throw new Error("camofox_stuck: tabs do not open");
          await recoverStuckBrowser(since);
          recovered = true;
          if (await isBrowserStuck()) throw new Error("camofox_stuck: tabs still do not open after the browser restart");
        }
      } catch (err) {
        fail(String(err.message || err));
      }
      ok({ ready: true, ...(recovered ? { recovered: true } : {}) });
      break;
    }
    case "probe":
      ok({ healthy: !(await isBrowserStuck()) });
      break;
    case "start":
      await cmdStart();
      break;
    case "stop":
      await cmdStop();
      break;
    case "readability": {
      const mcIdx = args.indexOf("--min-chars");
      const minChars = mcIdx >= 0 ? parseInt(args[mcIdx + 1], 10) || 0 : 0;
      const urls = args.filter((a, i) => !(a === "--min-chars" || (mcIdx >= 0 && i === mcIdx + 1)));
      if (urls.length === 0) usage();
      await cmdReadability(urls, { minChars });
      break;
    }
    case "evaluate": {
      if (args.length < 2) usage();
      const [url, ...exprParts] = args;
      await cmdEvaluate(url, exprParts.join(" "));
      break;
    }
    case "snapshot": {
      if (args.length === 0) usage();
      await cmdSnapshot(args[0]);
      break;
    }
    case "screenshot": {
      await cmdScreenshot(args);
      break;
    }
    case "pdf": {
      if (args.length === 0) usage();
      await cmdPdf(args[0], args[1] || null);
      break;
    }
    case "tab": {
      const [sub, ...tabArgs] = args;
      if (!sub) usage();
      await cmdTab(sub, tabArgs);
      break;
    }
    default:
      usage();
  }
}

// Every command ends with a JSON, also when it fails.
try {
  await main();
} catch (err) {
  // While abortAndExit closes the tabs, the command on them fails: the reason to report is that of the abort.
  if (!aborting) {
    await Promise.allSettled([...openTabs].map(closeTrackedTab)); // e.g. "tab open" that failed after opening it
    fail(explain(err));
  }
}
