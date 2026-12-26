// camofox.mjs screenshot: --fullpage in any position, wrong options and server errors never end up in a file.
// The real script against a small fake Camofox: no Docker, no network.
// Run: node scripts/camofox/__tests__/screenshot.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'camofox.mjs');
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

// Tabs of the fake server: "tall" is too long for one picture, "broken" fails for another reason, "lazy" has images still to load.
const seen = [];
let pending = 0;
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const [, , tabId, action] = url.pathname.split('/');
    if (url.pathname === '/health') return json(200, { ok: true, engine: 'camoufox', browserConnected: true, browserRunning: true });
    if (url.pathname === '/tabs' && req.method === 'POST') return json(200, { tabId: 'page', url: JSON.parse(body).url, httpStatus: 200, navigationOk: true });
    if (req.method === 'DELETE') return json(200, { ok: true });
    if (action === 'evaluate') {
      const { expression } = JSON.parse(body);
      if (expression.includes("el.loading = 'eager'")) { pending = tabId === 'lazy' ? 2 : 0; seen.push('lazy'); return json(200, { ok: true, result: pending }); }
      if (expression.includes('!i.complete')) return json(200, { ok: true, result: pending > 0 ? pending-- : 0 });
      if (expression.includes('scrollHeight')) return json(200, { ok: true, result: [1280, tabId === 'tall' ? 90000 : 2000] });
      if (expression.includes('document.readyState')) return json(200, { ok: true, result: 'complete:500' });
      return json(200, { ok: true, result: null });
    }
    if (action === 'screenshot') {
      const full = url.searchParams.get('fullPage') === 'true';
      seen.push(`${full ? 'full' : 'visible'}${pending ? ' images missing' : ''}`);
      if (tabId === 'gone') return json(404, { error: 'Tab not found' });
      if (tabId === 'broken' || (tabId === 'tall' && full)) return json(500, { error: 'Internal server error', retryable: false });
      res.writeHead(200, { 'content-type': 'image/png' });
      return res.end(PNG);
    }
    json(404, { error: 'not found' });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const dir = mkdtempSync(join(tmpdir(), 'camofox-shot-'));
const env = {
  ...process.env,
  CAMOFOX_URL: `http://127.0.0.1:${server.address().port}`,
  // The fake server must never cause a restart of the real container.
  CAMOFOX_CONTAINER: 'no-such-container', CAMOFOX_NO_RECOVERY: '1', CAMOFOX_SKIP_PREPARE: '1',
  // Default output file and coordination files: only in the folder of the test.
  TMPDIR: dir, TEMP: dir, TMP: dir, HOME: dir, USERPROFILE: dir,
};

async function run(...args) {
  seen.length = 0;
  pending = 0;
  const child = spawn(process.execPath, [SCRIPT, ...args], { cwd: dir, env });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  const code = await new Promise((r) => child.on('close', r));
  return { code, out: stdout ? JSON.parse(stdout) : null, seen: [...seen] };
}
const isPng = (name) => readFileSync(join(dir, name)).equals(PNG);

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`  ok    ${name}`); } catch (err) { failed++; console.log(`  FAIL  ${name}\n${err.message}`); }
}

await test('without the option: only the visible part', async () => {
  const r = await run('screenshot', 'https://example.com/', 'a.png');
  assert.deepEqual([r.code, r.out.screenshot, r.seen], [0, 'a.png', ['visible']]);
  assert.ok(isPng('a.png'));
});
await test('--fullpage after the file, before the URL, without a file', async () => {
  let r = await run('screenshot', 'https://example.com/', 'b.png', '--fullpage');
  assert.deepEqual([r.code, r.out.screenshot, r.seen], [0, 'b.png', ['lazy', 'full']]);
  r = await run('screenshot', '--fullPage', 'https://example.com/', 'c.png');
  assert.deepEqual([r.code, r.out.screenshot, r.seen], [0, 'c.png', ['lazy', 'full']]);
  r = await run('screenshot', 'https://example.com/', '--fullpage');
  assert.deepEqual([r.code, r.seen], [0, ['lazy', 'full']]);
  assert.match(r.out.screenshot, /camofox_screenshot\.png$/);
});
await test('tab screenshot: same option', async () => {
  const r = await run('tab', 'screenshot', 'page', '--full-page', 'd.png');
  assert.deepEqual([r.code, r.out.screenshot, r.seen], [0, 'd.png', ['lazy', 'full']]);
});
await test('the picture is taken when the late images have arrived', async () => {
  const r = await run('tab', 'screenshot', 'lazy', 'e.png', '--fullpage');
  assert.deepEqual([r.code, r.seen], [0, ['lazy', 'full']]);
});
await test('a page too long for one picture: clear error, no file', async () => {
  const r = await run('tab', 'screenshot', 'tall', 'f.png', '--fullpage');
  assert.equal(r.code, 1);
  assert.equal(r.out.ok, false);
  assert.match(r.out.error, /1280x90000 px, too large/);
  assert.ok(!existsSync(join(dir, 'f.png')));
});
await test('other server errors are not saved as a picture', async () => {
  for (const [tab, status] of [['gone', 404], ['broken', 500]]) {
    const r = await run('tab', 'screenshot', tab, 'g.png');
    assert.deepEqual([r.code, r.out.ok], [1, false]);
    assert.match(r.out.error, new RegExp(String(status)));
    assert.ok(!existsSync(join(dir, 'g.png')));
  }
});
await test('an unknown option is an error, not the name of the file', async () => {
  const r = await run('screenshot', 'https://example.com/', '--full');
  assert.deepEqual([r.code, r.out.ok, r.seen], [1, false, []]);
  assert.match(r.out.error, /--full/);
  assert.deepEqual(readdirSync(dir).filter((f) => f.startsWith('-')), []);
});

server.close();
rmSync(dir, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed` : '\nAll passed');
process.exit(failed ? 1 : 0);
