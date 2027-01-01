// Wrong options and addresses of smart-extract.mjs and cloak-fetch.mjs: an error before anything is read, never a result
// that looks right. No browser is opened.
// Run: node scripts/__tests__/args.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

// Nothing answers at these addresses: a browser that starts by mistake would be a failed test, not a page read.
// The images and videos of the last test are on this computer: its addresses are allowed (see local-address.test.mjs).
const env = { ...process.env, CAMOFOX_URL: 'http://127.0.0.1:9', CAMOFOX_NO_RECOVERY: '1', BROWSER_SEARCH_TEST_UNSAFE: '1' };
function run(script, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { env, windowsHide: true });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => resolve({ code, out: stdout ? JSON.parse(stdout) : null, stderr }));
  });
}
const smart = (...args) => run('../smart-extract.mjs', args);
const cloak = (...args) => run('../cloak/cloak-fetch.mjs', args);
const URL1 = 'https://example.invalid/a';

const TESTS = {
  'unknown option: error with the right name': async () => {
    const r = await smart(URL1, '--max-char', '100');
    assert.equal(r.code, 1);
    assert.equal(r.out.ok, false);
    assert.match(r.out.error, /unknown option --max-char; did you mean --max-chars\?/);
    assert.match((await smart(URL1, '--maxchars', '100')).out.error, /did you mean --max-chars\?/);
    assert.match((await smart(URL1, '--format', 'markdown')).out.error, /unknown option --format; the options are --expr/);
  },
  'a number that is not a number': async () => {
    for (const v of ['5k', 'ten', '-1', '1.5', '']) {
      assert.match((await smart(URL1, '--max-chars', v)).out.error, /--max-chars needs a whole number/, v);
    }
    assert.match((await smart(URL1, '--max-chars')).out.error, /--max-chars needs a whole number/);
    assert.match((await smart(URL1, '--max-total', '28k')).out.error, /--max-total needs a whole number of bytes, not "28k"/);
  },
  '--max-total given in thousands': async () => {
    assert.match((await smart(URL1, '--max-total', '28')).out.error, /in bytes, for all the pages together: 28 leave no room/);
  },
  '--timeout given in seconds': async () => {
    assert.match((await smart(URL1, '--timeout', '60')).out.error, /milliseconds: 60 seconds are 60000/);
  },
  '--expr without an expression': async () => {
    assert.match((await smart(URL1, '--expr')).out.error, /--expr needs an expression/);
  },
  '--find and --around': async () => {
    const error = async (...args) => (await smart(URL1, ...args)).out.error;
    assert.match(await error('--find'), /--find needs the words/);
    assert.match(await error('--find', ' '), /--find needs the words/);
    assert.match(await error('--find', 'x', '--expr', 'y'), /cannot be used together/);
    assert.match(await error('--around', '3'), /--around is the number of lines around those found with --find/);
    assert.match(await error('--find', 'x', '--around', '50'), /--around goes from 0 to 20/);
    assert.match(await error('--find', 'x|'), /finds every line/);
    // Words that look like an option of this command.
    const r = await smart('foo', '--find', '--timeout', '--find=--expr', '--no-escalate');
    assert.match(r.out.results[0].reason, /^invalid URL/);
  },
  'addresses: the scheme is added, what is not an address is reported in its place': async () => {
    const r = await smart('http:///go/x', 'foo', 'file:///etc/hosts', '--no-escalate');
    assert.equal(r.out.results.length, 3);
    for (const x of r.out.results) {
      assert.equal(x.ok, false);
      assert.match(x.reason, /^invalid URL/);
    }
    assert.deepEqual(r.out.results.map((x) => x.url), ['http:///go/x', 'foo', 'file:///etc/hosts']);
  },
  '"--name=value" is accepted': async () => {
    assert.match((await smart(URL1, '--max-chars=5k')).out.error, /not "5k"/);
    assert.equal((await smart('foo', '--max-chars=50')).out.results.length, 1);
  },
  'cloak-fetch: same checks': async () => {
    assert.match((await cloak(URL1, '--max-char', '5')).stderr, /did you mean --max-chars\?/);
    assert.match((await cloak(URL1, '--timeout', '30s')).stderr, /--timeout needs a whole number of milliseconds/);
    assert.match((await cloak(URL1, '--format', 'md')).stderr, /--format is one of text, readability, markdown, html/);
  },
  'image or video: known from its type, and a page with the same extension is not taken for one': async () => {
    const types = { '/a.png': 'image/png', '/b.mp4': 'video/mp4', '/c.svg': 'image/svg+xml' };
    const asked = [];
    const server = createServer((req, res) => { asked.push(`${req.method} ${req.url}`); res.writeHead(200, { 'content-type': types[req.url] || 'text/html' }).end(); });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const r = await smart(`${base}/a.png`, `${base}/b.mp4`, '--no-escalate');
    server.close();
    assert.match(r.out.results[0].reason, /^image file \(image\/png\)/);
    assert.match(r.out.results[1].reason, /^video file \(video\/mp4\)/);
    assert.deepEqual(asked.sort(), ['HEAD /a.png', 'HEAD /b.mp4']);
  },
};

const results = await Promise.all(Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err])));
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
