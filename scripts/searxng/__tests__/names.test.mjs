// Engine and category names of searxng.mjs — the real script against a small fake SearXNG.
// Run: node scripts/searxng/__tests__/names.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../searxng.mjs', import.meta.url));
const ENGINES = [
  ['duckduckgo', ['general'], true],
  ['wikipedia', ['general'], true],
  ['github', ['it'], true],
  ['google', ['general'], false],
  ['google images', ['images'], false],
  ['bing', ['general'], true],
  ['bing images', ['images'], true],
  ['brave.images', ['images'], true],
  ['pexels', ['stock images'], true],
].map(([name, categories, enabled]) => ({ name, categories, enabled }));
const CATEGORIES = [...new Set(ENGINES.flatMap((e) => e.categories)), 'social media'];

// Same choice as SearXNG: unknown names are ignored, the engines of "categories" are added to "engines",
// and with neither it searches everywhere.
function chosen(params) {
  const list = (k) => (params.get(k) || '').split(',').map((x) => x.trim());
  const engines = ENGINES.filter((e) => list('engines').includes(e.name)).map((e) => e.name);
  let cats = list('categories').filter((c) => CATEGORIES.includes(c));
  if (!engines.length && !cats.length) cats = ['general'];
  const fromCats = ENGINES.filter((e) => e.enabled && e.categories.some((c) => cats.includes(c))).map((e) => e.name);
  return [...new Set([...engines, ...fromCats])];
}

async function run(args, { withConfig = true } = {}) {
  let searches = 0;
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const json = (body) => res.setHeader('content-type', 'application/json').end(JSON.stringify(body));
    if (url.pathname === '/config') {
      if (withConfig) return json({ engines: ENGINES, categories: CATEGORIES });
      res.statusCode = 404;
      return res.end('no');
    }
    searches++;
    json({ results: chosen(url.searchParams).map((e) => ({ title: e, url: `https://example.com/${encodeURIComponent(e)}`, content: '', engine: e, engines: [e] })) });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env, SEARXNG_URL: `http://127.0.0.1:${server.address().port}`, SEARXNG_QUERY_DELAY: '0' };
  const child = spawn(process.execPath, [SCRIPT, 'search', ...args], { env });
  let stdout = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.resume();
  await new Promise((r) => child.on('close', r));
  server.close();
  const out = JSON.parse(stdout);
  return { ...out, searches: out.searches, sent: searches, engines: (out.results || []).map((r) => r.engine).sort() };
}

const TESTS = {
  'no names: nothing changes': async () => {
    const r = await run(['q']);
    assert.deepEqual(r.engines, ['duckduckgo', 'wikipedia']);
    assert.equal(r.warning, undefined);
  },
  'an engine with its category gives only that engine': async () => {
    const r = await run(['q', '--categories', 'images', '--engines', 'google images']);
    assert.deepEqual(r.engines, ['google images']);
    assert.equal(r.warning, undefined);
  },
  'capitals and separators do not matter': async () => {
    const r = await run(['q', '--engines', 'Wikipedia, Brave Images']);
    assert.deepEqual(r.engines, ['brave.images', 'wikipedia']);
    assert.equal(r.parameters.engines, 'wikipedia,brave.images');
  },
  'only unknown engines: error, no search sent': async () => {
    const r = await run(['--query', 'good', '--query', 'q', '--engines', 'google photos']);
    assert.equal(r.ok, false);
    assert.equal(r.sent, 0);
    assert.match(r.error, /"google photos".*similar names: .*google images/);
  },
  'unknown engine with no similar name: the available ones are listed, without bing': async () => {
    const r = await run(['q', '--engines', 'foo']);
    assert.equal(r.ok, false);
    assert.match(r.error, /available: duckduckgo\. Correct/);
  },
  'one unknown engine among good ones: left out with a warning': async () => {
    const r = await run(['q', '--engines', 'wikipedia,foo']);
    assert.deepEqual(r.engines, ['wikipedia']);
    assert.match(r.warning, /"foo" left out/);
  },
  'unknown category: error with the right name': async () => {
    const image = await run(['q', '--categories', 'image']);
    assert.equal(image.ok, false);
    assert.equal(image.sent, 0);
    assert.match(image.error, /similar names: .*images/);
    assert.match((await run(['q', '--categories', 'social'])).error, /similar names: social media/);
  },
  'engine of another category: warning with the right engine': async () => {
    const r = await run(['q', '--categories', 'images', '--engines', 'google']);
    assert.deepEqual(r.engines, ['google']);
    assert.match(r.warning, /google is not in the category images.*google images/);
    assert.equal((await run(['q', '--categories', 'general', '--engines', 'github'])).warning, undefined);
  },
  'bing: removed among others, alone with a warning': async () => {
    const r = await run(['q', '--engines', 'Bing,wikipedia']);
    assert.deepEqual(r.engines, ['wikipedia']);
    assert.match(r.warning, /bing was left out/);
    const alone = await run(['q', '--engines', 'bing']);
    assert.deepEqual(alone.engines, ['bing']);
    assert.match(alone.warning, /do not trust/);
  },
  'without GET /config: a warning when the search was not restricted': async () => {
    const bad = await run(['q', '--engines', 'foo'], { withConfig: false });
    assert.equal(bad.ok, true);
    assert.match(bad.warning, /did not restrict the search to foo/);
    const good = await run(['q', '--engines', 'wikipedia'], { withConfig: false });
    assert.deepEqual(good.engines, ['wikipedia']);
    assert.equal(good.warning, undefined);
  },
};

const results = await Promise.all(
  Object.entries(TESTS).map(([name, fn]) => fn().then(() => [name], (err) => [name, err]))
);
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? '✗' : '✓'} ${name}${err ? `\n  ${err.message}` : ''}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
