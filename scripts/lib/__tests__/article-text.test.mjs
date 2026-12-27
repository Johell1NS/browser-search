// Article text tests: Readability's result turned into text, and the wrong block recognized.
// They need the CloakBrowser binary (no network).
// Run: node scripts/lib/__tests__/article-text.test.mjs

import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { launch } from 'cloakbrowser';
import { ADD_LEAD_FN, ARTICLE_TEXT_FN, CLEAN_CLONE_EXPR, FULLER_TEXT_FN, PAGE_TEXT_EXPR, RESTORE_TABLES_FN } from '../../camofox/page-clone.mjs';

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

  // Every value stays in its column: empty cells, also the first one of the text, and cells with blocks inside.
  const table = (rows, tag = 'table') => articleText(`<div id="root"><${tag}>${rows}</${tag}></div>`).then((x) => x.text);
  const months = '<tr><th></th><th>New</th><th>Change</th><th>Used</th></tr><tr><td>May</td><td></td><td>&nbsp;</td><td>$30</td></tr><tr><td>June</td><td>$50</td><td>+1</td><td></td></tr>';
  assert.equal(await table(months), '\tNew\tChange\tUsed\nMay\t\t\t$30\nJune\t$50\t+1');
  assert.equal(await table(months.replace(/<td>([^<]+)</g, '<td>\n <div><p>$1</p></div>\n<')), '\tNew\tChange\tUsed\nMay\t\t\t$30\nJune\t$50\t+1');
  // The lines of a cell do not break the row, unless the cell is alone in it.
  assert.equal(await table('<tr><td>A<br>B</td><td><ul><li>C</li><li>D</li></ul></td></tr><tr><td colspan="2">E<br>F</td></tr>'), 'A / B\tC / D\nE\nF');
  // Cells that span more columns or rows. The next table body starts again.
  assert.equal(await table('<tr><th rowspan="2">Year</th><th colspan="2">Price</th><th>Note</th></tr><tr><th>New</th><th>Used</th><th>n</th></tr><tr><td rowspan="2">2026</td><td></td><td>1</td><td>x</td></tr><tr><td>2</td><td>3</td><td>y</td></tr>'),
    'Year\tPrice\t\tNote\n\tNew\tUsed\tn\n2026\t\t1\tx\n\t2\t3\ty');
  // Columns without any text (icons, spaces) leave nothing, and neither do empty rows.
  assert.equal(await table('<tr><td>1.</td><td><i></i></td><td>Title</td></tr><tr><td></td><td></td><td></td></tr><tr><td colspan="2"></td><td>3 points</td></tr>'), '1.\tTitle\n\t3 points');
  // Rows without their table (Readability can return only its body): all the columns stay, whatever the width of each group.
  await load('<div id="root"></div><table><tbody><tr><td>May</td><td></td><td>$30</td><td>+1</td></tr></tbody><tbody><tr><td>June</td><td>$50</td></tr></tbody></table>');
  r = await page.evaluate(`(() => { const root = document.querySelector('#root'); document.querySelectorAll('tbody').forEach((b) => { const d = document.createElement('div'); d.append(...b.children); root.append(d); }); return ${ARTICLE_TEXT_FN}(root); })()`);
  assert.equal(r.text, 'May\t\t$30\t+1\nJune\t$50');
  // A table used for the layout of the page is read as before, and the one inside it by columns.
  assert.equal(await table('<tr><td><p>Home</p></td><td></td><td><p>Text</p><table><tr><th>A</th><th>B</th><th>C</th></tr><tr><td>1</td><td></td><td>3</td></tr></table></td></tr>'), 'Home\n\nText\n\nA\tB\tC\n1\t\t3');
  const layout = await table(`<tr><td>Menu</td><td></td><td>${prose(14)}</td></tr>`);
  assert.ok(!layout.includes('\t') && layout.split('\n\n').length === 15, layout.slice(0, 200));

  // Menus before the article are left out; the date beside them, and the links after it, stay.
  r = await articleText(`<div id="root"><div><ul>${links(20)}</ul></div><div>12 February 2013</div><div><div>${prose(12)}</div></div><div>See also<ul>${links(20)}</ul></div></div>`);
  assert.ok(r.text.startsWith('12 February 2013\n'), r.text.slice(0, 80));
  assert.ok(r.text.includes('See also\n\nSection number 0\nSection number 1\n'));

  // The names of the columns are not a menu, even when they are links.
  const columns = Array.from({ length: 8 }, (_, i) => `Name of column ${i}`);
  r = await articleText(`<div id="root"><table><thead><tr>${columns.map((c) => `<th><a href="/">${c}</a></th>`).join('')}</tr></thead><tbody>${`<tr><td>${'A long description of the row, written as real prose. '.repeat(3)}</td>${'<td>1</td>'.repeat(7)}</tr>`.repeat(6)}</tbody></table></div>`);
  assert.ok(r.text.startsWith(columns.join('\t')), r.text.slice(0, 200));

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

  // Cells that Readability would drop: the next ones do not move.
  await load(`<main><article><h1>Test</h1>${prose(6)}<table><tr><th>Book</th><th>By</th><th>Rank</th><th>Price</th></tr><tr><td>One</td><td class="author">Smith</td><td aria-hidden="true">-</td><td>$5</td></tr><tr><td>Two</td><td class="author">Jones</td><td style="visibility: hidden">HIDDEN</td><td>$6</td></tr></table></article></main>`);
  r = await page.evaluate(`${readabilityJs};(() => { const a = new Readability(${CLEAN_CLONE_EXPR}, { serializer: (el) => el }).parse(); return ${ARTICLE_TEXT_FN}(a.content); })()`);
  assert.ok(r.text.endsWith('Book\tBy\tRank\tPrice\nOne\tSmith\t-\t$5\nTwo\tJones\t\t$6'), r.text.slice(-120));

  // Tables of data that Readability leaves out: they come back where they were, once, and the rest does not change.
  const restored = async (html) => {
    await load(html);
    return page.evaluate(`${readabilityJs};(() => {
      const a = new Readability(${CLEAN_CLONE_EXPR}, { serializer: (el) => el }).parse();
      const before = ${ARTICLE_TEXT_FN}(a.content);
      const after = ${ARTICLE_TEXT_FN}(${RESTORE_TABLES_FN}(a.content));
      const fuller = ${FULLER_TEXT_FN}(a.content);
      return { before: before.text, text: after.text, own: [before.own, after.own], tables: [...a.content.querySelectorAll('[data-bs-table]')].map((x) => x.getAttribute('data-bs-table')), fuller: fuller && fuller.text };
    })()`);
  };
  const teas = (attrs = 'class="sticky-header"', body = '') => `<table ${attrs}><tr><th>Tea</th><th>Price</th></tr><tr><td>Green</td><td>3</td></tr><tr><td>Black</td><td>4</td></tr>${body}</table>`;
  const TEAS = 'Tea\tPrice\nGreen\t3\nBlack\t4';
  const count = (whole, part) => whole.split(part).length - 1;
  r = await restored(`<main><article><h1>Test</h1>${prose(6)}<h3>Teas</h3>${teas()}<p>After the table. ${'Words of the article that go on for a while. '.repeat(3)}</p>${prose(6)}</article></main>`);
  assert.ok(!r.before.includes('Green'));
  assert.ok(r.text.includes(`Teas\n\n${TEAS}\n\nAfter the table.`), r.text);
  assert.equal(r.text.replace(`${TEAS}\n\n`, ''), r.before);
  assert.equal(r.own[0], r.own[1]); // a table put back does not make a wrong block look right
  // Two in a row, in their order, each one with its title when that was lost too.
  r = await restored(`<main><div class="text">${prose(12)}</div><div class="data no-footer"><h2>First</h2>${teas()}<h2>Second</h2>${teas('', '<tr><td>White</td><td>5</td></tr>')}</div></main>`);
  assert.ok(r.text.endsWith(`First\n\n${TEAS}\n\nSecond\n\n${TEAS}\nWhite\t5`), r.text.slice(-200));
  // One that Readability kept, or whose rows are already in the text, is not added again.
  r = await restored(`<main><article><h1>Test</h1>${prose(12)}${teas('')}</article></main>`);
  assert.ok(r.text === r.before && count(r.text, TEAS) === 1 && !r.tables.length);
  r = await restored(`<main><article><h1>Test</h1>${prose(12)}${teas('')}${teas()}</article></main>`);
  assert.ok(r.text === r.before && count(r.text, TEAS) === 1);
  // Hidden ones, those of a sidebar and those used for the layout stay out.
  for (const html of [`<div hidden>${teas()}</div>`, `<aside>${teas()}</aside>`, `<div class="related-items">${teas()}</div>`, teas('class="sticky-header" role="presentation"'), `<table class="sticky-header">${'<tr><td><a href="/">Green tea</a></td><td><a href="/">Black tea</a></td></tr>'.repeat(3)}</table>`]) {
    r = await restored(`<main><div class="text">${prose(12)}</div>${html}</main>`);
    assert.ok(r.text === r.before && !r.tables.length, html);
  }
  // The text of the whole content has the table once: as the page shows it, or at the end when it is collapsed.
  const parts = [0, 1, 2].map((i) => `<div class="sect"><h2>Part ${i}</h2><div class="body">${prose(4).replaceAll('Paragraph', `Part ${i}, with words of its own, paragraph`).replaceAll('of the article', `about ${['water', 'fire', 'stone'][i]}`)}<pre>command ${i}</pre></div></div>`);
  for (const closed of [false, true]) {
    r = await restored(`<style>.closed tr + tr { display: none }</style><div class="doc">${parts[0]}${teas(`class="sticky-header${closed ? ' closed' : ''}"`)}${parts[1]}${parts[2]}</div>`);
    assert.ok(r.fuller, 'the whole content is expected here');
    const whole = r.fuller;
    assert.ok(count(whole, 'Green\t3') === 1 && count(whole, 'Black\t4') === 1 && [0, 1, 2].every((i) => whole.includes(`command ${i}`)), whole.slice(-300));
  }

  // The beginning of the content, left out of the text that was read, is added; menus, buttons and hidden boxes are not.
  const withLead = async (html, read) => { await load(html); return page.evaluate(`${ADD_LEAD_FN}(${JSON.stringify(read)})`); };
  const text = 'The body of the page starts here, with words that are easy to find again.';
  const hero = '<div><b>8.3</b> <span>647 votes</span></div><nav>NAVLINKS</nav><button>BUTTON</button><div hidden>HIDDEN</div><p>A short summary.</p>';
  const top = '<header><h1><a href="https://example.com/">Test</a></h1><p>The motto of the site, not of this page</p></header>';
  assert.equal(await withLead(`${top}<main><section><h1>Blue kettle</h1>${hero}</section><section><p>${text}</p></section></main>`, text), `Blue kettle\n8.3 647 votes\nA short summary.\n\n${text}`);
  // The same when the first lines of the text are not in a row in the page: they are not repeated.
  assert.equal(await withLead(`<h1>Blue kettle</h1>${hero}<div><h2>Units:</h2><i>Metric</i><i>US</i><p>${text}</p></div>`, `Units:\n\n${text}`), `Blue kettle\n8.3 647 votes\nA short summary.\n\nUnits:\n\n${text}`);
  // Nothing changes when the text already has it, with nothing in between, without a sure title or a sure start.
  for (const [html, read] of [
    [`<h1>Blue kettle</h1>${hero}<p>${text}</p>`, `Blue kettle\n8.3 647 votes\nA short summary.\n${text}`],
    [`<h1>Blue kettle</h1><p>5 min</p><p>${text}</p>`, text],
    [`<h1>Popular</h1>${hero}<h1>Latest</h1><p>${text}</p>`, text],
    [`${top}<p>${text}</p>`, text],
    [`<h1>Blue kettle</h1>${hero}<p>${text}</p>`, 'Words that this page does not have, read from somewhere else.'],
    [`<h1>Blue kettle</h1><ul>${links(12)}</ul><p>${text}</p>`, text],
    [`<h1>Blue kettle</h1>${prose(50)}<p>${text}</p>`, text],
  ]) assert.equal(await withLead(html, read), read, html.slice(0, 80));
} finally {
  await browser.close();
}

console.log('article-text: all tests passed');
