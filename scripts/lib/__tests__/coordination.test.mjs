// Coordination tests — several real processes on a temporary home folder.
// Run: node scripts/lib/__tests__/coordination.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Child process: one role each.
if (process.argv[2]) {
  const c = await import('../coordination.mjs');
  const [, , role, log, n] = process.argv;
  if (role === 'turns') {
    for (let i = 0; i < Number(n); i++) {
      const at = await c.reserveTurn('t', 300);
      await sleep(Math.max(0, at - Date.now()));
      appendFileSync(log, `${at}\n`);
      await c.endTurn('t', 300);
    }
  } else if (role === 'lock') {
    for (let i = 0; i < Number(n); i++) {
      const lock = await c.acquireLock('l', { waitMs: 60000, pollMs: 20 });
      assert(lock.ok);
      appendFileSync(log, 'in\n');
      await sleep(5);
      appendFileSync(log, 'out\n');
      lock.release();
    }
  } else if (role === 'hold') {
    await c.acquireLock('h');
    process.stdout.write('held\n');
    await sleep(60000);
  }
  process.exit(0);
}

const home = mkdtempSync(join(tmpdir(), 'bs-coordination-'));
process.env.HOME = process.env.USERPROFILE = home;
const DIR = join(home, '.browser-search', 'coordination');
const c = await import('../coordination.mjs');

const child = (role, log = '', n = '') => spawn(process.execPath, [SELF, role, log, String(n)], { env: { ...process.env, BROWSER_SEARCH_RUN_ID: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
const ended = (p) => new Promise((r) => p.on('exit', (code) => r(code)));

let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    process.stderr.write(`  ok    ${name}\n`);
  } catch (err) {
    failed++;
    process.stderr.write(`  FAIL  ${name}: ${err.message}\n`);
  }
}

await test('the same service has the same key', () => {
  assert.equal(c.serviceKey('camofox', 'http://localhost:9377'), c.serviceKey('camofox', 'http://127.0.0.1:9377'));
  assert.notEqual(c.serviceKey('camofox', 'http://localhost:9377'), c.serviceKey('camofox', 'http://localhost:9378'));
});

await test('turns of 5 processes are never closer than the gap', async () => {
  const log = join(home, 'turns.log');
  const codes = await Promise.all(Array.from({ length: 5 }, () => ended(child('turns', log, 4))));
  assert.deepEqual(codes, [0, 0, 0, 0, 0]);
  const at = readFileSync(log, 'utf8').trim().split('\n').map(Number).sort((a, b) => a - b);
  assert.equal(at.length, 20);
  const min = Math.min(...at.slice(1).map((t, i) => t - at[i]));
  assert(min >= 300, `smallest gap ${min} ms`);
});

await test('a turn after "latest" is refused and not reserved', async () => {
  const first = await c.reserveTurn('r', 5000);
  assert.equal(await c.reserveTurn('r', 5000, Date.now() + 1000), null);
  assert.equal(await c.reserveTurn('r', 5000), first + 5000);
});

await test('one process at a time has the lock', async () => {
  const log = join(home, 'lock.log');
  const codes = await Promise.all(Array.from({ length: 6 }, () => ended(child('lock', log, 25))));
  assert(codes.every((x) => x === 0), `exit codes ${codes}`);
  const lines = readFileSync(log, 'utf8').trim().split('\n');
  assert.equal(lines.length, 300);
  assert(lines.every((l, i) => l === (i % 2 ? 'out' : 'in')), 'two processes were inside together');
});

await test('the lock of a killed process is taken at once', async () => {
  const p = child('hold');
  await new Promise((r) => p.stdout.once('data', r));
  assert.equal((await c.acquireLock('h', { waitMs: 300 })).ok, false);
  assert.equal(c.lockedByOthers('h'), true);
  p.kill('SIGKILL');
  await ended(p);
  assert.equal(c.lockedByOthers('h'), false);
  const t = Date.now();
  const lock = await c.acquireLock('h', { waitMs: 5000 });
  assert(lock.ok && Date.now() - t < 1000);
  lock.release();
});

await test('stale locks taken by many processes together', async () => {
  for (let round = 0; round < 10; round++) {
    writeFileSync(join(DIR, 'l.lock'), JSON.stringify({ token: 'x', pid: process.pid, host: 'elsewhere' }));
    const old = new Date(Date.now() - 600_000);
    utimesSync(join(DIR, 'l.lock'), old, old);
    const log = join(home, `stale${round}.log`);
    await Promise.all(Array.from({ length: 5 }, () => ended(child('lock', log, 3))));
    const lines = readFileSync(log, 'utf8').trim().split('\n');
    assert(lines.length === 30 && lines.every((l, i) => l === (i % 2 ? 'out' : 'in')), `round ${round}`);
  }
});

await test('signs of life and events tell the runs apart', () => {
  c.markSeen('s');
  assert(c.lastSeen('s') > 0);
  assert.equal(c.lastSeen('s', { othersOnly: true }), 0);
  writeFileSync(join(DIR, 's-seen-other'), '{}');
  assert(c.lastSeen('s', { othersOnly: true }) > 0);
  const t = Date.now();
  c.markEvent('e');
  assert.equal(c.eventSince('e', t), true);
  assert.equal(c.eventSince('e', t, { othersOnly: true }), false);
  assert.equal(c.eventSince('e', Date.now() + 1000), false);
});

await test('no lock file is left', () => {
  assert.deepEqual(readdirSync(DIR).filter((n) => /\.(lock|break)$/.test(n)), []);
});

// Last: from here on the module works as if alone.
await test('a folder that cannot be used does not stop anything', async () => {
  rmSync(join(home, '.browser-search'), { recursive: true, force: true });
  writeFileSync(join(home, '.browser-search'), 'a file, not a folder');
  assert.equal((await c.acquireLock('z')).ok, true);
  assert((await c.reserveTurn('z', 5000)) <= Date.now());
  c.markSeen('z');
  c.markEvent('z');
});

rmSync(home, { recursive: true, force: true });
process.stderr.write(failed ? `\n${failed} test(s) failed\n` : '\nAll passed\n');
process.exit(failed ? 1 : 0);
