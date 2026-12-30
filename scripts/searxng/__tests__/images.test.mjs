// Output of an image search in searxng.mjs — the real script against a small fake SearXNG.
// Run: node scripts/searxng/__tests__/images.test.mjs

import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../searxng.mjs', import.meta.url));
const LONG = `https://previews.example/${'a'.repeat(370)}`;
const image = (q, i) => ({
  title: `Picture ${i}`, url: `https://example.com/${q}/${i}`, content: 'A picture', engine: 'images one', category: 'images',
  img_src: `https://example.com/${q}/${i}-${'b'.repeat(60)}.jpg`, thumbnail_src: LONG, thumbnail: LONG, resolution: '1200x800',
});
const RESULTS = {
  noreal: [{ ...image('noreal', 1), img_src: '' }],
  video: [{ title: 'Clip', url: 'https://example.com/v', content: '', engine: 'videos one', category: 'videos', thumbnail: 'https://example.com/v.jpg', length: '1:20' }],
};

async function run(args) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/config') return res.writeHead(404).end('no');
    const q = url.searchParams.get('q');
    const results = RESULTS[q] || Array.from({ length: 30 }, (_, i) => image(q, i));
    res.setHeader('content-type', 'application/json').end(JSON.stringify({ results }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { ...process.env, SEARXNG_URL: `http://127.0.0.1:${server.address().port}`, SEARXNG_QUERY_DELAY: '0' };
  const child = spawn(process.execPath, [SCRIPT, 'search', ...args], { env });
  let stdout = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.resume();
  await new Promise((r) => child.on('close', r));
  server.close();
  return { bytes: Buffer.byteLength(stdout), out: JSON.parse(stdout) };
}

const TESTS = {
  'an image has its real address, not the preview': async () => {
    const [r] = (await run(['q', '--categories', 'images'])).out.results;
    assert.match(r.img_src, /^https:\/\/example\.com\/q\/0-/);
    assert.equal(r.resolution, '1200x800');
    assert.equal('thumbnail_src' in r, false);
    assert.equal('thumbnail' in r, false);
  },
  'without the real address the preview stays': async () => {
    const [r] = (await run(['noreal', '--categories', 'images'])).out.results;
    assert.equal(r.thumbnail_src, LONG);
  },
  'a video keeps its preview': async () => {
    const [r] = (await run(['video', '--categories', 'videos'])).out.results;
    assert.equal(r.thumbnail, 'https://example.com/v.jpg');
    assert.equal(r.length, '1:20');
  },
  'five queries with --limit 12 stay below what a shell tool shows': async () => {
    const { bytes, out } = await run(['--categories', 'images', '--limit', '12', ...['a', 'b', 'c', 'd', 'e'].flatMap((q) => ['--query', q])]);
    assert.deepEqual(out.searches.map((s) => s.results.length), [12, 12, 12, 12, 12]);
    assert.ok(bytes < 28000, `${bytes} bytes`);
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
