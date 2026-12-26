// XML pages (feeds, sitemaps) and errors of --expr: source and elements of the document, reason of the failure.
// They need the CloakBrowser binary (no network).
// Run: node scripts/lib/__tests__/xml-page.test.mjs

import assert from 'node:assert';
import { launch } from 'cloakbrowser';
import { domToText, withExprError, XML_PAGE_FN } from '../../camofox/page-clone.mjs';

process.env.CLOAKBROWSER_AUTO_UPDATE ??= 'false'; // no "Update available" notice: from 0.7 on cloakbrowser needs a license key
const browser = await launch({ headless: true });

try {
  const page = await browser.newPage();
  const load = (type, text) => page.goto(`data:${type};charset=utf-8,${encodeURIComponent(text)}`, { timeout: 10000 });
  const readXml = (raw) => page.evaluate(`${XML_PAGE_FN}(${raw === undefined ? '' : JSON.stringify(raw)})`);
  const expr = (code) => page.evaluate(withExprError(code));

  const item = (n) => `<item>\n<title><![CDATA[News <b>${n}</b>]]></title>\n<link>https://example.com/${n}</link>\n<pubDate>Sat, 26 Dec 2026 10:0${n}:00 +0100</pubDate>\n</item>`;
  const rss = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n<title>Città news</title>\n${item(1)}\n${item(2)}\n</channel>\n</rss>`;
  const list = "[...document.querySelectorAll('item')].map((i) => [i.querySelector('title').textContent, i.querySelector('pubDate').textContent, i.querySelector('link').textContent])";

  // A feed, as XML and as plain text (how Chromium shows application/rss+xml): same source, same elements.
  for (const type of ['text/xml', 'application/xml', 'text/plain']) {
    await load(type, rss);
    const xml = await readXml();
    assert.equal(xml.title, 'Città news', type);
    assert.ok(xml.text.includes('<title><![CDATA[News <b>1</b>]]></title>\n<link>https://example.com/1</link>'), type);
    assert.ok(xml.text.trim().endsWith('</rss>'), type);
    assert.deepEqual(await readXml(), xml, `${type}: a second call gives the same`);
    const items = await expr(list);
    assert.deepEqual(items[1], ['News <b>2</b>', 'Sat, 26 Dec 2026 10:02:00 +0100', 'https://example.com/2'], type);
    assert.equal(items.length, 2, type);
    assert.equal(await expr("document.body.innerText.split('\\n').filter((l) => l.includes('<link>')).length"), 2, type);
    assert.equal((await expr('document.body')).trim(), xml.text.trim(), type);
    assert.deepEqual(await expr("document.querySelectorAll('item > link')"), ['https://example.com/1', 'https://example.com/2'], type);
  }

  // XML on one line: a line break between the tags, never inside CDATA and comments.
  for (const type of ['text/xml', 'text/plain']) {
    const long = Array.from({ length: 30 }, (_, i) => `<item><title>Title ${i}</title><description><![CDATA[<p>a</p><p>${'x'.repeat(40)}</p>]]></description><!--<i></i><i></i>--></item>`).join('');
    await load(type, `<rss><channel>${long}</channel></rss>`);
    const { text } = await readXml();
    assert.ok(text.includes('<item>\n<title>Title 7</title>\n<description><![CDATA[<p>a</p><p>x'), type);
    assert.ok(text.includes('<!--<i></i><i></i>-->'), type);
    assert.equal(await expr("document.body.innerText.split('\\n').filter((l) => /Title 7</.test(l)).join()"), '<title>Title 7</title>', type);
  }

  // Atom and sitemap.
  await load('text/xml', '<feed xmlns="http://www.w3.org/2005/Atom"><title>Releases</title><entry><title>v1</title></entry></feed>');
  assert.equal((await readXml()).title, 'Releases');
  assert.deepEqual(await expr("document.querySelectorAll('entry > title')"), ['v1']);
  await load('text/xml', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/a</loc></url></urlset>');
  assert.equal((await readXml()).title, '');
  assert.deepEqual(await expr("document.querySelectorAll('loc')"), ['https://example.com/a']);

  // A syntax error: the page has only what precedes it, the whole source comes from the caller.
  const bad = '<rss><channel><title>A</title><item>one</item></wrong><item>two</item></channel></rss>';
  await load('text/xml', bad);
  assert.deepEqual(await readXml(), { malformed: true });
  assert.equal((await readXml(bad)).text, bad);
  assert.equal(await expr('document.body.innerText'), bad);

  // Not XML: nothing changes.
  for (const [type, text] of [
    ['text/html', '<!doctype html><title>T</title><p>One</p>'],
    ['application/xhtml+xml', '<html xmlns="http://www.w3.org/1999/xhtml"><body><p>One</p></body></html>'],
    ['text/plain', 'One\n<b>two'], ['text/plain', '<not xml'], ['application/json', '{"a":"<b/>"}'],
  ]) {
    await load(type, text);
    const before = await page.evaluate('document.body.innerHTML');
    assert.equal(await readXml(), null, type);
    assert.equal(await page.evaluate('document.body.innerHTML'), before, type);
  }

  // Errors of an expression: returned with their reason, alone, in a promise and among statements.
  await load('text/html', '<!doctype html><title>T</title><p>One</p>');
  for (const code of ["document.querySelector('.x').textContent", "const e = document.querySelector('.x'); e.textContent", "(async () => document.querySelector('.x').textContent)()"]) {
    assert.match((await expr(code)).__bsExprError, /^TypeError: /, code);
  }
  for (const [code, value] of [["document.querySelector('p')", 'One'], ["const e = document.querySelector('p'); e.textContent", 'One'], ["Promise.resolve(document.querySelectorAll('p'))", ['One']], ['1 + 1; // sum', 2], ["document.querySelector('.x')", null], ['[]', []]]) {
    assert.deepEqual(await expr(code), value, code);
    assert.deepEqual(await page.evaluate(domToText(code)), value, code);
  }
  assert.equal(withExprError("document.querySelector('p'"), "document.querySelector('p'");

  console.log('xml-page: all tests passed');
} finally {
  await browser.close();
}
