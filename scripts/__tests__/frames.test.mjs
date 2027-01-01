// The frames of a page: which ones can hold a part of it, and how their text goes in the content. No browser and no website
// is used. Run: node scripts/__tests__/frames.test.mjs

import assert from 'node:assert';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

process.env.BROWSER_SEARCH_TEST_UNSAFE = '1';
const { closeReaders } = await import('../lib/direct.mjs');
const { addFrames } = await import('../lib/frames.mjs');
const { readHtml } = await import('../lib/static-page.mjs');

const SCRIPT = fileURLToPath(new URL('../smart-extract.mjs', import.meta.url));
const page = (body) => `<!doctype html><html><head><title>Test page</title></head><body>${body}</body></html>`;
const LONG = (word) => `<p>${word} ${'The level of the tank is checked every day, with care and patience. '.repeat(8)}</p>`;
const ARTICLE = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA'].map(LONG).join('');

const asked = [];
const html = (body, status = 200) => (res) => res.writeHead(status, { 'content-type': 'text/html' }).end(page(body));
const SITE = {
  '/short': html('<p>Not working, for spare parts.</p>'),
  '/label': html('<p>Subscribe</p>'),
  '/whole': html(`<nav><a href="/x">MENUWORD</a></nav><main><article><h1>Part</h1>${ARTICLE}${ARTICLE}</article></main>`),
  '/consent': html(`<p>Questo sito chiede il consenso per i dati.</p>${LONG('Partner')}<button>OK</button>`),
  '/forbidden': html('<h1>No</h1>', 403),
  '/missing': html('<h1>Not found, this page is not here</h1>', 404),
  '/empty': (res) => res.writeHead(200, { 'content-type': 'text/html' }).end(''),
  '/script': html('<div id="root"></div><script>1</script>'),
  '/picture': (res) => res.writeHead(200, { 'content-type': 'image/png' }).end('x'),
  '/pdf': (res) => res.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF-1.4'),
  '/never': () => {},
  '/page': (res) => html(`<main><article><h1>Title</h1>${ARTICLE}</article><iframe src="http://localhost:${port}/short?id=1" width="900" height="100"></iframe></main>`)(res),
};
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  asked.push({ path: pathname, referer: req.headers.referer });
  (SITE[pathname.replace(/\d+$/, '')] || ((r) => r.writeHead(404).end()))(res);
});
await new Promise((r) => server.listen(0, r));
const { port } = server.address();
const at = (path, host = '127.0.0.1') => `http://${host}:${port}${path}`;
const PAGE = 'https://shop.example/item/1';
const add = (...paths) => addFrames('CONTENT', paths.map((p) => at(p)), PAGE);
const framesOf = (body) => readHtml(page(body), PAGE).frames || [];

function command(...args) {
  const env = { ...process.env, CAMOFOX_URL: 'http://127.0.0.1:9', CAMOFOX_CONTAINER: 'browser-search-test-none' };
  return new Promise((resolve) => execFile(process.execPath, [SCRIPT, '--no-escalate', ...args], { env, windowsHide: true }, (err, stdout) => resolve(JSON.parse(stdout))));
}

const TESTS = {
  'the frames that can hold a part of the page, whatever way their size is written': () => {
    const good = ['width="900" height="100"', 'width="100%" height="400"', '', 'style="width:100%;height:600px"', 'width="10" height="10" style="width: 700px; height: 300px"', 'loading="lazy"'];
    for (const attrs of good) assert.deepEqual(framesOf(`<iframe src="https://other.example/a?b=1&amp;c=2#x" ${attrs}></iframe>`), ['https://other.example/a?b=1&c=2'], attrs);
    assert.deepEqual(framesOf('<iframe src="/part"></iframe><iframe src="//other.example/b"></iframe><iframe src="/part#2"></iframe>'), ['https://shop.example/part', 'https://other.example/b']);
  },
  'the largest comes first': () => {
    assert.deepEqual(framesOf('<iframe src="/menu" width="200" height="400"></iframe><iframe src="/main" width="900" height="400"></iframe>'), ['https://shop.example/main', 'https://shop.example/menu']);
  },
  'the frames that are not its content': () => {
    const src = 'src="https://other.example/a"';
    const wrong = [`<iframe ${src} width="1" height="1"></iframe>`, `<iframe ${src} width="300" height="250"></iframe>`, `<iframe ${src} width="728" height="90"></iframe>`,
      `<iframe ${src} style="display:none"></iframe>`, `<div hidden><iframe ${src}></iframe></div>`, `<aside><iframe ${src}></iframe></aside>`, `<footer><iframe ${src}></iframe></footer>`,
      `<noscript><iframe ${src}></iframe></noscript>`, `<div role="dialog"><iframe ${src}></iframe></div>`, '<iframe src="about:blank"></iframe>', '<iframe src="javascript:false"></iframe>', '<iframe></iframe>',
      '<iframe src="https://other.example/recaptcha/a"></iframe>', '<iframe src="#top"></iframe>', `<iframe src="${PAGE}"></iframe>`, '<iframe src="http://"></iframe>'];
    for (const body of wrong) assert.deepEqual(framesOf(body), [], body);
  },
  'the text goes at the end, after the address of the frame, also when it is short': async () => {
    const { content, warning } = await add('/short?id=1');
    assert.equal(content, `CONTENT\n\n[Frame of the page: ${at('/short')}]\nNot working, for spare parts.`);
    assert.equal(warning, undefined);
    assert.equal(asked.at(-1).referer, 'https://shop.example/');
  },
  'of a long frame with its own menus, only the article': async () => {
    const { content } = await add('/whole');
    assert.match(content, /ALPHA[^]*DELTA/);
    assert.doesNotMatch(content, /MENUWORD/);
  },
  'nothing to add and nothing to say': async () => {
    for (const path of ['/label', '/consent', '/missing', '/empty', '/script', '/picture']) assert.deepEqual(await add(path), { content: 'CONTENT' }, path);
  },
  'a text that the content already has is not repeated': async () => {
    const content = 'Title\nNot  working, for SPARE parts\nEnd';
    assert.deepEqual(await addFrames(content, [at('/short')], PAGE), { content });
  },
  'a frame that cannot be read is said, with its address': async () => {
    const { content, warning } = await add('/pdf?n=1', '/short');
    assert.match(content, /Not working/);
    assert.match(warning, /^the text of a frame of the page is not in the content \(.*application\/pdf.*\): .* http:\S+\/pdf\?n=1$/);
  },
  'not too many for a page: the others are said': async () => {
    asked.length = 0;
    const { warning } = await add(...Array.from({ length: 14 }, (_, i) => `/short${i}`));
    assert.equal(asked.length, 10);
    assert.match(warning, /^the text of 4 frames of the page is not in the content \(more than 10 frames\)/);
  },
  'after a refusal the other frames of that site are not asked for': async () => {
    const urls = [1, 2].map((n) => at(`/forbidden${n}`, 'localhost'));
    asked.length = 0;
    for (const url of urls) assert.match((await addFrames('CONTENT', [url], PAGE)).warning, /HTTP 403/);
    assert.equal(asked.length, 1);
  },
  'an address of this computer is never asked for': async () => {
    asked.length = 0;
    delete process.env.BROWSER_SEARCH_TEST_UNSAFE;
    try { assert.deepEqual(await add('/short'), { content: 'CONTENT' }); } finally { process.env.BROWSER_SEARCH_TEST_UNSAFE = '1'; }
    assert.equal(asked.length, 0);
  },
  'a site that does not answer does not hold the page for long': async () => {
    assert.match((await add('/never')).warning, /no complete answer in 5 s/);
  },
  'the command, without a browser: the whole text, and --find': async () => {
    const [all, found] = await Promise.all([command(at('/page')), command(at('/page'), '--find', 'spare parts', '--around', '0')]);
    assert.equal(all.mode, 'direct');
    const [r] = all.results;
    assert.match(r.content, /DELTA[^]*\n\[Frame of the page: http:\S+\/short\]\nNot working, for spare parts\.$/);
    assert.equal(r.chars, r.content.length);
    assert.equal(r.frames, undefined);
    assert.deepEqual([found.mode, found.results[0].content, found.results[0].matches], ['direct', 'Not working, for spare parts.', 1]);
  },
};

let failed = 0;
for (const [name, test] of Object.entries(TESTS)) {
  try { await test(); console.log(`✓ ${name}`); } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
await closeReaders();
server.closeAllConnections();
server.close();
console.log(`\nframes: ${Object.keys(TESTS).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
