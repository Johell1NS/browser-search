// Article text tests: Readability's result turned into text, and the wrong block recognized.
// They need the CloakBrowser binary (no network).
// Run: node scripts/lib/__tests__/article-text.test.mjs

import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { launch } from 'cloakbrowser';
import { ARTICLE_TEXT_FN, CLEAN_CLONE_EXPR, PAGE_TEXT_EXPR } from '../../camofox/page-clone.mjs';

const readabilityJs = readFileSync(new URL('../../camofox/Readability.js', import.meta.url), 'utf8');
process.env.CLOAKBROWSER_AUTO_UPDATE ??= 'false'; // no "Update available" notice: from 0.7 on cloakbrowser needs a license key
const browser = await launch({ headless: true });

try {
  const page = await browser.newPage();
  // setContent never ends with this Chromium: the page is loaded from a data: address.
  const load = (html) => page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><title>Test</title>${html}`), { timeout: 10000 });
  const articleText = async (html) => {
    await load(html);
    return page.evaluate(`${ARTICLE_TEXT_FN}(document.querySelector('#root'))`);
  };
  const prose = (n) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} of the article, long enough to be read as real prose by the extraction of the text.</p>`).join('\n      ');
  const links = (n) => Array.from({ length: n }, (_, i) => `<li><a href="/${i}">Section number ${i}</a></li>`).join('');

  // The layout of the source goes away, blocks do not stick together, words inside a paragraph stay on one line.
  let r = await articleText(`<div id="root">

      <div>
          <ul><li>One</li><li>Two</li></ul>
      </div>

      <p>A   text
         with <b>bold</b> and <a href="/">a link</a>.<br>Second line</p>


  </div>`);
  assert.equal(r.text, 'One\nTwo\n\nA text with bold and a link.\nSecond line');

  // Code keeps its indentation and empty lines, also outside <pre>.
  r = await articleText('<div id="root"><p>Example:</p><pre><code>def f():\n    if x:\n\n\n        return 1\n</code></pre><code>a:\n  b: 1</code></div>');
  assert.equal(r.text, 'Example:\n\ndef f():\n    if x:\n\n\n        return 1\n\na:\n  b: 1');

  // Table rows on one line.
  r = await articleText('<div id="root"><table><tr><th>Name</th><th>Price</th></tr><tr><td>Tea</td><td>3</td></tr></table></div>');
  assert.equal(r.text, 'Name\tPrice\nTea\t3');

  // Menus before the article are left out; the date beside them, and the links after it, stay.
  r = await articleText(`<div id="root"><div><ul>${links(20)}</ul></div><div>12 February 2013</div><div><div>${prose(12)}</div></div><div>See also<ul>${links(20)}</ul></div></div>`);
  assert.ok(r.text.startsWith('12 February 2013\n'), r.text.slice(0, 80));
  assert.ok(r.text.includes('See also\n\nSection number 0\nSection number 1\n'));

  // A page made of links keeps them all.
  r = await articleText(`<div id="root"><ul>${links(30)}</ul></div>`);
  assert.ok(r.text.includes('Section number 0\n') && r.text.endsWith('Section number 29'));
  assert.equal(r.own, 0);

  // Hidden boxes made of short lines do not count, closed panels with paragraphs do.
  r = await articleText('<div id="root"><div style="display:none"><div>Drama - France, 2024</div><div>Watch now</div></div></div>');
  assert.equal(r.own, 0);
  r = await articleText(`<div id="root"><h2>Question</h2><div style="display:none">${prose(5)}</div></div>`);
  assert.ok(r.own > 300);

  // Text of the whole page: one empty line at most, but a text file is not changed.
  await load('<div>One</div><br><br><div>&nbsp;</div><br><div>Two</div>');
  assert.equal((await page.evaluate(PAGE_TEXT_EXPR)).text.trim(), 'One\n\nTwo');
  await load('<pre>a\n\n\n\n  b</pre>');
  assert.equal((await page.evaluate(PAGE_TEXT_EXPR)).text, 'a\n\n\n\n  b');

  // Through Readability: its result is an element, as ARTICLE_TEXT_FN needs.
  await load(`<main><article><h1>Test</h1>${prose(10)}</article></main>`);
  r = await page.evaluate(`${readabilityJs};(() => { const a = new Readability(${CLEAN_CLONE_EXPR}, { serializer: (el) => el }).parse(); return ${ARTICLE_TEXT_FN}(a.content); })()`);
  assert.equal(r.text.split('\n\n').filter((l) => l.startsWith('Paragraph ')).length, 10);
} finally {
  await browser.close();
}

console.log('article-text: all tests passed');
