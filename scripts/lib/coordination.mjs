// Coordination between separate processes that use the same SearXNG or Camofox on this machine:
// several agents, or several commands of one agent, do not know about each other.
// Only small files in ~/.browser-search/coordination, no configuration. Works on Windows, Linux and macOS.
// If the folder cannot be written the scripts work as if they were alone: nothing here makes a command fail.

import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, statSync, unlinkSync, utimesSync, writeFileSync, writeSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";

const DIR = join(homedir(), ".browser-search", "coordination");
// smart-extract gives its own id to the processes it starts: they count as one user of Camofox.
export const RUN_ID = (process.env.BROWSER_SEARCH_RUN_ID || String(process.pid)).replace(/[^\w-]/g, "").slice(0, 40);
const HEARTBEAT_MS = 10_000;
// A lock whose process is alive but silent for this long (computer suspended, process frozen) is taken over.
const LOCK_STALE_MS = 180_000;
const SEEN_KEEP_MS = 600_000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let disabled = false;
function unavailable(err) {
  if (disabled) return;
  disabled = true;
  process.stderr.write(`[coordination] not available (${err?.code || err?.message}): other agents using the skill now are not taken into account\n`);
}

// Same service, same key, whatever the way it is written (localhost, 127.0.0.1...).
export function serviceKey(name, url) {
  const u = new URL(url);
  const host = /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\])$/.test(u.hostname) ? "local" : u.hostname;
  const port = u.port || (u.protocol === "https:" ? "443" : "80");
  return `${name}-${host}-${port}`.toLowerCase().replace(/[^a-z0-9.-]+/g, "_");
}

const file = (name) => join(DIR, name);

function readJson(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; }
}

function mtime(path) {
  try { return statSync(path).mtimeMs; } catch { return 0; }
}

function writeState(name, data) {
  if (disabled) return;
  try {
    mkdirSync(DIR, { recursive: true, mode: 0o700 });
    writeFileSync(file(name), JSON.stringify(data));
  } catch (err) { unavailable(err); }
}

// ── Lock ─────────────────────────────────────────────────────────────────────

const held = new Map(); // path → { token, timer }

function processAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (err) { return err.code === "EPERM"; }
}

function isStale(path, owner) {
  const age = Date.now() - mtime(path);
  // Created and not written yet, or its process died in between.
  if (!owner) return age > 5000;
  // A process id means something only on its own host (the home folder can be shared with containers).
  if (owner.host === hostname() && !processAlive(owner.pid)) return true;
  return Math.abs(age) > LOCK_STALE_MS;
}

// Exclusive creation: only one process succeeds. Returns true, false (it exists) or throws.
function createExclusive(path, data) {
  let fd;
  try {
    fd = openSync(path, "wx", 0o600);
  } catch (err) {
    if (err.code === "EEXIST") return false;
    throw err;
  }
  try {
    writeSync(fd, data);
  } catch (err) {
    closeSync(fd);
    remove(path);
    throw err;
  }
  closeSync(fd);
  return true;
}

// On Windows a file that another process is reading can refuse the removal for a moment.
function remove(path) {
  for (let i = 0; i < 20; i++) {
    try { unlinkSync(path); return; } catch (err) {
      if (err.code === "ENOENT") return;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
}

// Two processes can see the same stale lock: without the second file the slower one would remove
// the new lock just taken by the faster one.
function breakStale(path, staleToken) {
  const guard = `${path}.break`;
  if (existsSync(guard) && Date.now() - mtime(guard) > 10_000) remove(guard);
  if (!createExclusive(guard, "")) return;
  try {
    const owner = readJson(path);
    if (owner?.token === staleToken && isStale(path, owner)) remove(path);
  } finally {
    remove(guard);
  }
}

function releasePath(path) {
  const mine = held.get(path);
  if (!mine) return;
  clearInterval(mine.timer);
  held.delete(path);
  if (readJson(path)?.token === mine.token) remove(path);
}

process.on("exit", () => { for (const path of [...held.keys()]) releasePath(path); });

/**
 * Takes the lock "name", waiting up to waitMs for the process that has it.
 * Returns { ok, waited, release() }. ok is false only when the time ran out: if the files cannot be
 * used at all the caller goes on alone (ok: true).
 */
export async function acquireLock(name, { waitMs = 0, pollMs = 250, onWait } = {}) {
  const path = file(`${name}.lock`);
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const start = Date.now();
  let waited = false;
  let deniedSince = 0;
  const alone = (err) => { unavailable(err); return { ok: true, waited, release() {} }; };
  if (disabled) return { ok: true, waited, release() {} };
  for (;;) {
    try {
      mkdirSync(DIR, { recursive: true, mode: 0o700 });
      if (createExclusive(path, JSON.stringify({ token, pid: process.pid, host: hostname(), run: RUN_ID }))) {
        const timer = setInterval(() => { try { utimesSync(path, new Date(), new Date()); } catch {} }, HEARTBEAT_MS);
        timer.unref();
        held.set(path, { token, timer });
        return { ok: true, waited, release: () => releasePath(path) };
      }
      deniedSince = 0;
      const owner = readJson(path);
      if (isStale(path, owner) && existsSync(path)) {
        breakStale(path, owner?.token);
        if (!existsSync(path)) continue;
      }
    } catch (err) {
      // Windows answers this for a file being removed: it lasts a moment. If it goes on, it is a real denial.
      if (process.platform !== "win32" || !["EPERM", "EACCES", "EBUSY"].includes(err.code)) return alone(err);
      deniedSince ||= Date.now();
      if (Date.now() - deniedSince > 2000) return alone(err);
    }
    if (Date.now() - start >= waitMs) return { ok: false, waited, release() {} };
    if (!waited && !deniedSince) { waited = true; onWait?.(); }
    await sleep(Math.min(pollMs, 100 + Math.random() * pollMs));
  }
}

// True while another run has the lock.
export function lockedByOthers(name) {
  const path = file(`${name}.lock`);
  if (held.has(path) || !existsSync(path)) return false;
  const owner = readJson(path);
  return owner?.run !== RUN_ID && !isStale(path, owner);
}

// ── Turns: a minimum gap between the operations of all the processes ─────────

const TURN_MAX_AHEAD_MS = 600_000; // further than this the clock was changed: the state is ignored

async function withTurns(key, fn) {
  const lock = await acquireLock(`${key}-turn`, { waitMs: 10_000, pollMs: 50 });
  try {
    const next = Number(readJson(file(`${key}-turn.json`))?.next) || 0;
    const now = Date.now();
    return fn(next > now + TURN_MAX_AHEAD_MS ? 0 : next, now);
  } finally {
    lock.release();
  }
}

/**
 * Reserves the first free turn, at least gapMs after the one before, and returns the time (ms) it starts:
 * the caller waits by itself, without holding anything. Returns null, reserving nothing, if it is after latest.
 */
export function reserveTurn(key, gapMs, latest = Infinity) {
  return withTurns(key, (next, now) => {
    const at = Math.max(now, next);
    if (at > latest) return null;
    writeState(`${key}-turn.json`, { next: at + gapMs });
    return at;
  });
}

// The operation is over: the next turn starts at least gapMs from now.
export function endTurn(key, gapMs) {
  return withTurns(key, (next, now) => writeState(`${key}-turn.json`, { next: Math.max(next, now + gapMs) }));
}

// ── Signs of life: when a service last answered, one file per run ────────────

let lastSeenWrite = 0;

export function markSeen(key) {
  const now = Date.now();
  if (now - lastSeenWrite < 500) return;
  const first = !lastSeenWrite;
  lastSeenWrite = now;
  const path = file(`${key}-seen-${RUN_ID}`);
  try {
    utimesSync(path, new Date(now), new Date(now));
  } catch {
    writeState(`${key}-seen-${RUN_ID}`, {});
  }
  if (first) {
    for (const name of seenFiles(key)) if (now - mtime(file(name)) > SEEN_KEEP_MS) { try { unlinkSync(file(name)); } catch {} }
  }
}

function seenFiles(key) {
  try { return readdirSync(DIR).filter((n) => n.startsWith(`${key}-seen-`)); } catch { return []; }
}

// Time (ms) of the last answer given to any run, or only to the other ones. 0 if none.
export function lastSeen(key, { othersOnly = false } = {}) {
  return Math.max(0, ...seenFiles(key).filter((n) => !othersOnly || n !== `${key}-seen-${RUN_ID}`).map((n) => mtime(file(n))));
}

// ── Events: when something last happened, and by which run ───────────────────

export function markEvent(name) {
  writeState(`${name}.json`, { at: Date.now(), run: RUN_ID });
}

export function eventSince(name, since, { othersOnly = false } = {}) {
  const e = readJson(file(`${name}.json`));
  return !!e && e.at >= since && (!othersOnly || e.run !== RUN_ID);
}
