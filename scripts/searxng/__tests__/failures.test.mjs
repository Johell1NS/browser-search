// Searches that fail and values that SearXNG refuses — the real script against a small fake SearXNG.
// Run: node scripts/searxng/__tests__/failures.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../searxng.mjs', import.meta.url));

// The query decides the answer: "slow" never comes, "bad" is refused, "down" is an error of SearXNG,
// "zh-..." and "en-..." have snippets of the same number of characters, but of 3 bytes and of 1 byte each.
const TEXT = { zh: '中', en: 'a' };
async function run(...args) {
  const sent = [];
  const server = createServer((req, res) => {
    const q = new URL(req.url, 'http://x').searchParams.get('q');
    if (!req.url.startsWith('/search')) return res.writeHead(404).end();
    sent.push(q);
    if (q === 'slow') return;
    const json = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (q === 'bad') return json(400, { error: 'Invalid value xx for parameter language' });
    if (q === 'down') return json(500, { error: 'boom' });
    json(200, { results: Array.from({ length: 30 }, (_, i) => ({ title: q, url: `https://example.com/${q}/${i}`, content: (TEXT[q.split('-')[0]] || '').repeat(120), engine: 'e', engines: ['e', 'f'] })) });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env, SEARXNG_URL: `http://127.0.0.1:${server.address().port}`, SEARXNG_QUERY_DELAY: '0', SEARXNG_TIMEOUT_MS: '1500' };
  const child = spawn(process.execPath, [SCRIPT, 'search', ...args], { env });
  let stdout = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.resume();
  const code = await new Promise((r) => child.on('close', r));
  server.closeAllConnections();
  server.close();
  return { code, sent, out: JSON.parse(stdout) };
}
const queries = (...list) => list.flatMap((q) => ['--query', q]);

const TESTS = {
  'a refused query does not cost the others': async () => {
    const { code, sent, out } = await run(...queries('one', 'bad', 'two'));
    assert.equal(code, 0);
    assert.equal(out.ok, true);
    assert.deepEqual(sent, ['one', 'bad', 'two']);
    assert.deepEqual(out.searches.map((s) => s.results.length), [20, 0, 20]);
    assert.match(out.searches[1].error, /HTTP 400: Invalid value xx for parameter language/);
    assert.equal(out.searches[1].query, 'bad');
    assert.match(out.warning, /^1 query\(ies\) failed/);
    assert.equal(out.not_run, undefined);
  },
  'a timeout keeps the queries already done and lists the others': async () => {
    const { code, sent, out } = await run(...queries('one', 'slow', 'two'));
    assert.equal(code, 0);
    assert.deepEqual(sent, ['one', 'slow']);
    assert.equal(out.searches[0].results.length, 20);
    assert.match(out.searches[1].error, /timeout after 1500ms/);
    assert.deepEqual(out.not_run, ['two']);
    assert.match(out.warning, /SearXNG stopped answering/);
  },
  'when all of them fail it is an error, as with one query': async () => {
    for (const args of [queries('bad'), queries('bad', 'bad'), ['bad'], ['down'], queries('down', 'one')]) {
      const { code, out } = await run(...args);
      assert.equal(code, 1, args.join(' '));
      assert.equal(out.ok, false);
      assert.match(out.error, /SearXNG returned HTTP (400|500)/);
    }
  },
  'wrong values: an error before any search': async () => {
    for (const [args, reason] of [
      [['q', '--limit', 'ten'], /--limit needs a whole number, not "ten"/],
      [['q', '--page', 'two'], /--page needs a whole number/],
      [['q', '--page', '0'], /--page starts from 1/],
      [['q', '--time-range', '7d'], /--time-range is one of day, week, month, year, not "7d"/],
      [['q', '--max-results', '5'], /unknown option --max-results; the options are/],
      [['q', '--category', 'news'], /did you mean --categories\?/],
      [['raspberry', 'pi'], /unexpected "pi": write the whole query between quotes/],
      [[...queries('one', ' ')], /a query is empty/],
      [[...queries('one', 'two'), '--time-range', 'yesterday'], /not "yesterday"/],
    ]) {
      const { code, sent, out } = await run(...args);
      assert.equal(code, 1, args.join(' '));
      assert.deepEqual(sent, [], args.join(' '));
      assert.match(out.error, reason);
    }
  },
  'without --limit the output is measured in bytes, as the shell tools do': async () => {
    const zh = (await run(...queries('zh-1', 'zh-2', 'zh-3', 'zh-4'))).out;
    const size = Buffer.byteLength(JSON.stringify(zh));
    assert.ok(size <= 28000, `${size} bytes`);
    for (const s of zh.searches) {
      assert.ok(s.limited_to >= 5 && s.limited_to < 20, `limited_to ${s.limited_to}`);
      assert.equal(s.results.length, s.limited_to);
    }
    const en = (await run(...queries('en-1', 'en-2', 'en-3', 'en-4'))).out;
    assert.deepEqual(en.searches.map((s) => s.results.length), [20, 20, 20, 20]);
  },
  'good values are passed on': async () => {
    assert.equal((await run('q', '--limit', '0')).out.results.length, 30);
    assert.equal((await run('q', '--limit=3', '--time-range', 'Week')).out.results.length, 3);
    assert.equal((await run('q', '--time-range', 'Week')).out.parameters.time_range, 'week');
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
