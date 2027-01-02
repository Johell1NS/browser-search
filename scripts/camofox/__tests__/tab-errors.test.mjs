// camofox.mjs: a command that fails ends with one JSON that says why, never with a stack trace. Above all the tab
// commands, when the server has closed the tab. The real script against a small fake Camofox: no Docker, no network.
// Run: node scripts/camofox/__tests__/tab-errors.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../camofox.mjs', import.meta.url));

// The answers of the Camofox server for a tab that is not there any more.
const GONE = {
  404: { error: 'Tab not found' },
  410: { error: 'Tab no longer exists (browser was restarted). Create a new tab.', code: 'browser_restarted' },
  503: { error: 'Browser session expired. Retry to get a fresh session.', code: 'session_expired', retryable: true, recovery: 'retry' },
};

// Tabs of the fake server: "gone-<status>" is lost, "dying" answers 500 and then is lost, "busy" answers 500 and is
// still there, "slow" does not answer until it is closed, the others work.
const closed = [];
const waiting = [];
let dyingCalls = 0;
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const json = (status, data) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
  let raw = '';
  req.on('data', (d) => { raw += d; });
  req.on('end', () => {
    const [, , tabId, action] = pathname.split('/');
    const { expression = '', url } = raw ? JSON.parse(raw) : {};
    if (pathname === '/health') return json(200, { ok: true, browserRunning: true, browserConnected: true, activeSessions: 1, consecutiveFailures: 0 });
    if (pathname === '/stop') return json(403, { error: 'Forbidden' });
    if (pathname === '/tabs') return json(200, { tabId: url.includes('slow') ? 'slow' : url.includes('lost') ? 'gone-410' : 'page', url, httpStatus: 200 });
    if (req.method === 'DELETE') {
      closed.push(tabId);
      if (tabId === 'slow') for (const late of waiting.splice(0)) late(410, GONE[410]);
      return json(200, { ok: true });
    }
    const status = /^gone-(\d+)$/.exec(tabId)?.[1];
    if (status) return json(Number(status), GONE[status]);
    if (tabId === 'slow') return waiting.push(json);
    if (tabId === 'dying') return expression.includes('__bsXml') || dyingCalls++ === 0 ? json(500, { error: 'Internal server error' }) : json(410, GONE[410]);
    if (tabId === 'busy' && expression !== '1') return json(500, { error: 'Internal server error' });
    if (action === 'evaluate') return json(200, { result: expression === '1' ? 1 : expression.includes('__bsXml') ? null : 42 });
    return json(400, { error: 'bad ref' });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const home = mkdtempSync(join(tmpdir(), 'bs-tab-errors-'));

async function run(args, extraEnv = {}) {
  const env = {
    ...process.env, HOME: home, USERPROFILE: home, TMPDIR: home, TEMP: home, TMP: home,
    CAMOFOX_URL: `http://127.0.0.1:${server.address().port}`,
    // The fake server must never cause a restart of the real container.
    CAMOFOX_CONTAINER: 'browser-search-test-none', CAMOFOX_NO_RECOVERY: '1', CAMOFOX_SKIP_PREPARE: '1',
    BROWSER_SEARCH_ALLOW_LOCAL: '1', ...extraEnv,
  };
  const child = spawn(process.execPath, [SCRIPT, ...args], { env, windowsHide: true });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  const code = await new Promise((r) => child.on('close', r));
  assert.doesNotMatch(stderr, /^\s+at |Node\.js v/m, `stack trace from ${args.join(' ')}`);
  const lines = stdout.trim().split('\n');
  assert.equal(lines.length, 1, `one JSON expected from ${args.join(' ')}: ${stdout}`);
  return { code, out: JSON.parse(lines[0]), stderr };
}

async function failure(args, env) {
  const r = await run(args, env);
  assert.deepEqual([r.code, r.out.ok], [1, false], args.join(' '));
  return r;
}

const COMMANDS = [
  ['evaluate', 'document.title'], ['snapshot'], ['click', 'e1'], ['type', 'e1', 'text'], ['select', 'e1', 'Italian'], ['press', 'Enter'],
  ['scroll'], ['navigate', 'https://site.invalid/'], ['screenshot', join(home, 'a.png')], ['extract', '{"type":"object"}'],
];

const TESTS = {
  'every tab command on a lost tab says that it is lost and what to do': async () => {
    for (const status of Object.keys(GONE)) {
      for (const [sub, ...rest] of COMMANDS) {
        const { out, stderr } = await failure(['tab', sub, `gone-${status}`, ...rest]);
        assert.match(out.error, new RegExp(`^the tab gone-${status} is not open in Camofox: .*"tab open".* → ${status} `), sub);
        assert.doesNotMatch(stderr, /XML/, sub);
      }
    }
  },
  'a tab lost during the command, after a generic error': async () => {
    const { out } = await failure(['tab', 'evaluate', 'dying', '6 * 7']);
    assert.match(out.error, /^the tab dying is not open in Camofox: /);
  },
  'an error of the expression or of the command is not a lost tab': async () => {
    const { code, out } = await run(['tab', 'evaluate', 'busy', '6 * 7']);
    assert.equal(code, 0);
    assert.match(out.exprError, /cannot leave the page/);
    assert.match((await failure(['tab', 'click', 'page', 'e9'])).out.error, /^POST \/tabs\/page\/click → 400 .*bad ref/);
    assert.match((await failure(['tab', 'extract', 'page', '{bad'])).out.error, /^the schema is not valid JSON: /);
  },
  'a working tab answers as before': async () => {
    assert.deepEqual((await run(['tab', 'evaluate', 'page', '6 * 7'])).out, { ok: true, result: 42 });
  },
  'the other commands too: a lost page keeps the answer of the server, for smart-extract': async () => {
    const { out } = await failure(['evaluate', 'https://site.invalid/lost', '6 * 7']);
    assert.match(out.error, /^POST \/tabs\/gone-410\/evaluate → 410 /);
    assert.match((await failure(['stop'])).out.error, /→ 403 .*CAMOFOX_ADMIN_KEY/);
  },
  'Camofox not running': async () => {
    const free = createServer();
    await new Promise((r) => free.listen(0, '127.0.0.1', r));
    const env = { CAMOFOX_URL: `http://127.0.0.1:${free.address().port}` };
    await new Promise((r) => free.close(r));
    assert.match((await failure(['tab', 'evaluate', 'page', '1'], env)).out.error, /^Camofox not reachable at http:\S+ \(ECONNREFUSED\): .*"tab open"/);
    assert.match((await failure(['health'], env)).out.error, /^Camofox not reachable at http:\S+ \(ECONNREFUSED\)$/);
  },
  'when the time is up the reason is the time, not the tab that the script closes': async () => {
    const { out } = await failure(['evaluate', 'https://site.invalid/slow', '6 * 7'], { CAMOFOX_DEADLINE_MS: '1500' });
    assert.equal(out.error, 'timeout after 1500 ms');
    assert.ok(closed.includes('slow'));
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(TESTS)) {
  try { await fn(); console.log(`✓ ${name}`); } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
server.closeAllConnections();
server.close();
rmSync(home, { recursive: true, force: true });
console.log(`\n${Object.keys(TESTS).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
