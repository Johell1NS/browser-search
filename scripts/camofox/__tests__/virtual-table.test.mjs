// Tables that draw only the rows in view: how they are read for "snapshot" and "tab snapshot", in a real browser, and what is
// corrected in the structure that Camofox gives. The page must stay as it was. That their text is read as a page is in the
// matrix test. It needs the CloakBrowser binary (no network).
// Run: node scripts/camofox/__tests__/virtual-table.test.mjs

import assert from 'node:assert';
import { launch } from 'cloakbrowser';
import { PAGES } from '../../__tests__/pages.mjs';
import { cutTables, fixStructure, READ_TABLES_EXPR, tableReader } from '../virtual-table.mjs';

process.env.CLOAKBROWSER_AUTO_UPDATE ??= 'false';
const browser = await launch({ headless: true });
const open = (tab, html) => tab.goto('data:text/html;charset=utf-8,' + encodeURIComponent(html), { timeout: 15000 });
const page = (body) => `<!doctype html><meta charset="utf-8"><title>T</title>${body}`;

// The part of the structure of Camofox (lib/page-structure.js) that is about the tables.
const STRUCTURE = `(() => {
  const say = (el) => el.textContent.replace(/\\s+/g, ' ').trim();
  const tables = [...document.querySelectorAll('table')].map((t, i) => {
    const headers = [...t.querySelectorAll('thead th')].map(say), rows = [...t.querySelectorAll('tbody tr')];
    return { tableId: 'table-' + (i + 1), headers, columns: headers, rowCount: rows.length, rows: rows.slice(0, 50).map((r) => [...r.cells].map(say)), rowsTruncated: rows.length > 50 };
  });
  return { tables, evidenceLimits: tables.map((t) => ({ source: 'table', tableId: t.tableId, visibleRowCount: t.rowCount, rowsTruncated: t.rowsTruncated })) };
})()`;

// moves: the page changes by itself while it is read.
async function read(html, before = '0', { moves = false } = {}) {
  const tab = await browser.newPage();
  try {
    await open(tab, html);
    await tab.evaluate(before);
    await tab.waitForTimeout(100);
    const state = () => tab.evaluate("[document.getElementById('box')?.scrollTop, document.body.innerText, document.querySelectorAll('*').length]");
    const was = await state();
    const found = await tab.evaluate(READ_TABLES_EXPR);
    await tab.waitForTimeout(100);
    if (!moves) assert.deepEqual(await state(), was, 'the page has changed');
    const structure = await tab.evaluate(STRUCTURE);
    return { found, structure: fixStructure(structure, found) };
  } finally { await tab.close(); }
}

const row = (i) => [{ 0: 'ALPHA', 30: 'BRAVO', 59: 'CHARLIE' }[i] || `town ${i}`, String(i + 1), String(i * 7)];
const ALL = Array.from({ length: 60 }, (_, i) => row(i));
const NAMES = ['City', 'Rank', 'Area'];

const TESTS = {
  'every row once and in order, from wherever the table was scrolled': async () => {
    for (const name of ['table_drawn_brothers', 'table_drawn_roles', 'table_drawn_spacers']) {
      for (const top of [0, 777, 99999]) {
        const { found } = await read(PAGES[name].body, `document.getElementById('box').scrollTop = ${top}`);
        assert.equal(found.tables.length, 1, `${name} ${top}`);
        assert.deepEqual(found.tables[0].names, NAMES);
        assert.deepEqual(found.tables[0].rows, ALL, `${name} ${top}`);
        assert.equal(found.tables[0].complete, true);
        assert.equal(cutTables(found), null);
      }
    }
  },
  'the structure has the real rows, not the one that measures': async () => {
    const { structure } = await read(PAGES.table_drawn_brothers.body);
    assert.equal(structure.tables.length, 1);
    assert.deepEqual(structure.tables[0].rows, ALL);
    assert.deepEqual([structure.tables[0].rowCount, structure.tables[0].rowsTruncated], [60, false]);
    assert.deepEqual(structure.evidenceLimits[0], { source: 'table', tableId: 'table-1', visibleRowCount: 60, rowsTruncated: false, availableDimensions: NAMES });
  },
  'a grid without a <table> is added to the structure': async () => {
    const { structure } = await read(PAGES.table_drawn_roles.body);
    assert.deepEqual(structure.tables.map((t) => [t.tableId, t.rowCount, t.rows.length, t.rowsTruncated]), [['virtual-1', 60, 60, false]]);
    assert.deepEqual(structure.tables[0].headers, NAMES);
  },
  'a table in a closed tab: its row that measures is not a row, and others are missing': async () => {
    const { found, structure } = await read(`${PAGES.table_drawn_brothers.body}<style>main { display: none }</style>`);
    assert.deepEqual([found.tables.length, found.hidden.length], [0, 1]);
    assert.deepEqual([structure.tables[0].rowCount, structure.tables[0].rows, structure.tables[0].rowsTruncated], [0, [], true]);
  },
  'a table too long to be read says how many rows it has': async () => {
    const { found, structure } = await read(PAGES.table_drawn_long.body);
    const { length } = found.tables[0].rows;
    assert.ok(length >= 300 && length < 1100, `${length} rows`);
    assert.deepEqual(cutTables(found), [`${length} rows read, of about 20000`]);
    assert.deepEqual([structure.tables[0].rowCount, structure.tables[0].rowsTruncated], [20000, true]);
  },
  'fixed columns: the pieces of a row are one row': async () => {
    const piece = (side, cells) => `<div class="${side}" style="position:relative;height:1800px;width:200px;float:left">${cells}</div>`;
    const html = page(`<div role="grid"><div role="row">${NAMES.map((n) => `<span role="columnheader" style="display:inline-block;width:100px">${n}</span>`).join('')}</div>
      <div id="box" style="height:300px;overflow-y:auto">${piece('left', '')}${piece('center', '')}</div></div><script>
      const box = document.getElementById('box');
      const draw = () => { const from = Math.max(0, Math.floor(box.scrollTop / 30) - 2); for (const [side, pick] of [['center', [1, 2]], ['left', [0]]]) { box.querySelector('.' + side).innerHTML = Array.from({ length: Math.min(60 - from, 15) }, (_, k) => { const i = from + k; const v = ['town ' + i, i + 1, i * 7]; return '<div role="row" row-index="' + i + '" style="position:absolute;height:30px;display:flex;top:' + i * 30 + 'px">' + pick.map((n) => '<div role="gridcell" style="width:100px">' + v[n] + '</div>').join('') + '</div>'; }).join(''); } };
      box.addEventListener('scroll', draw); draw();</script>`);
    const { found } = await read(html);
    assert.deepEqual(found.tables[0].names, NAMES);
    assert.deepEqual(found.tables[0].rows, Array.from({ length: 60 }, (_, i) => [`town ${i}`, String(i + 1), String(i * 7)]));
  },
  'rows of unknown height, that move while the table is scrolled: none is lost or read twice': async () => {
    // Without numbers on the rows. A row is 20 px high until it is drawn, then 20 to 60; many have the same text.
    const html = page(`<div id="box" style="height:300px;overflow-y:auto"><table style="border-spacing:0"><thead><tr><th>A</th><th>B</th></tr></thead><tbody></tbody></table></div><script>
      const box = document.getElementById('box'), body = box.querySelector('tbody'), high = Array(300).fill(20), seen = new Set();
      const draw = () => {
        let from = 0, above = 0; while (above + high[from] < box.scrollTop - 60 && from < 285) above += high[from++];
        const to = Math.min(300, from + 20);
        for (let i = from; i < to; i++) { seen.add(i); high[i] = 20 + (i * 7) % 41; }
        const sum = (a, b) => high.slice(a, b).reduce((x, y) => x + y, 0), space = (h) => '<tr><td colspan="2" style="padding:0;height:' + h + 'px"></td></tr>';
        body.innerHTML = space(above) + Array.from({ length: to - from }, (_, k) => '<tr style="height:' + high[from + k] + 'px"><td style="padding:0">' + ((from + k) % 5 ? 'same' : 'n' + (from + k)) + '</td><td style="padding:0">x</td></tr>').join('') + space(sum(to, 300));
      };
      box.addEventListener('scroll', () => requestAnimationFrame(draw)); draw();</script>`);
    const tab = await browser.newPage();
    await open(tab, html);
    const { tables } = await tab.evaluate(READ_TABLES_EXPR);
    await tab.close();
    assert.deepEqual(tables[0].rows, Array.from({ length: 300 }, (_, i) => [i % 5 ? 'same' : `n${i}`, 'x']));
    assert.equal(tables[0].complete, true);
  },
  'rows filled after they are drawn, groups of columns, columns that are not drawn': async () => {
    const html = page(`<div role="grid" aria-rowcount="62" aria-colcount="9"><div role="row"><span role="columnheader" style="display:inline-block;width:200px">GROUP</span></div><div role="row">${NAMES.map((n) => `<span role="columnheader" style="display:inline-block;width:100px">${n}</span>`).join('')}</div>
      <div id="box" style="height:300px;overflow-y:auto"><div id="rows" style="position:relative;height:1800px"></div></div></div><script>
      const box = document.getElementById('box'), rows = document.getElementById('rows');
      const draw = () => { const from = Math.max(0, Math.floor(box.scrollTop / 30) - 2); rows.innerHTML = Array.from({ length: Math.min(60 - from, 15) }, (_, k) => '<div role="row" aria-rowindex="' + (from + k + 3) + '" style="position:absolute;height:30px;top:' + (from + k) * 30 + 'px">' + '<span role="gridcell" style="display:inline-block;width:100px"></span>'.repeat(3) + '</div>').join('');
        setTimeout(() => [...rows.children].forEach((r) => { const i = r.getAttribute('aria-rowindex') - 3; [...r.children].forEach((c, n) => { c.textContent = ['town ' + i, i + 1, i * 7][n]; }); }), 90); };
      box.addEventListener('scroll', draw); draw();</script>`);
    const { found, structure } = await read(html, 'new Promise((r) => setTimeout(r, 200))');
    assert.deepEqual(found.tables[0].names, NAMES);
    assert.deepEqual(found.tables[0].rows, Array.from({ length: 60 }, (_, i) => [`town ${i}`, String(i + 1), String(i * 7)]));
    assert.deepEqual(cutTables(found), ['3 columns read, of 9']);
    assert.deepEqual([structure.tables[0].rowsTruncated, structure.tables[0].columnCount, structure.tables[0].columnsTruncated], [false, 9, true]);
  },
  'a table with other things above and under it, in the same box that scrolls': async () => {
    const long = (word) => `<p style="height:700px">${`${word} is not a row of the table. `.repeat(20)}</p>`;
    const html = PAGES.table_drawn_roles.body.replace('<div id="rows"', `${long('Above')}<div id="rows"`).replace(/(<div id="rows"[^>]*><\/div>)/, `$1${long('Under')}`)
      .replaceAll('box.scrollTop / 30', '(box.scrollTop - 750) / 30');
    const { found } = await read(html);
    assert.deepEqual(found.tables[0].rows, ALL);
    assert.equal(found.tables[0].complete, true);
  },
  'rows that stop coming: the table is not called complete': async () => {
    const { found } = await read(PAGES.table_drawn_spacers.body.replace('const draw = () => {', 'const draw = () => { if (box.scrollTop > 700) return;'));
    const [table] = found.tables;
    assert.equal(table.complete, false);
    assert.ok(table.rows.length > 20 && table.rows.length < 60, String(table.rows.length));
    assert.deepEqual(table.rows, ALL.slice(0, table.rows.length));
  },
  'a table that the page closes while it is read is not given in part': async () => {
    const { found } = await read(PAGES.table_drawn_spacers.body.replace('const draw = () => {', 'const draw = () => { if (box.scrollTop > 700) box.parentElement.style.display = "none";').replace(/<div id="box"/, '<div><div id="box"').replace('</table></div>', '</table></div></div>'), '0', { moves: true });
    assert.deepEqual(found.tables, []);
  },
  'a grid without rows: they are waited for, and their lack is said': async () => {
    const names = `<div role="row">${NAMES.map((n) => `<span role="columnheader">${n}</span>`).join(' ')}</div>`;
    const grid = (ms) => page(`<div role="grid" id="grid" style="height:300px">${names}<div>Loading...</div></div><script>if (${ms}) setTimeout(() => { document.getElementById('grid').innerHTML += Array.from({ length: 9 }, (_, i) => '<div role="row"><span role="gridcell">town number ' + i + '</span> <span role="gridcell">' + i + '</span></div>').join(''); }, ${ms})</script>`);
    const run = async (html, wait) => {
      const tab = await browser.newPage();
      await open(tab, html);
      const tables = tableReader((e) => tab.evaluate(e));
      const said = [await tables.draw(), tables.missing()];
      await tab.waitForTimeout(wait);
      said.push(await tables.draw(), tables.missing());
      await tab.close();
      return said;
    };
    const lack = ['no rows at all (it is empty, or the page had not filled it yet)'];
    const [soon, late, never] = await Promise.all([run(grid(1500), 0), run(grid(6000), 3500), run(grid(0), 0)]);
    assert.deepEqual(soon, [false, null, false, null]);
    assert.deepEqual(late, [false, lack, true, null], 'filled after the page was read: to be read again');
    assert.deepEqual(never, [false, lack, false, lack]);
  },
  'normal tables, closed rows and lists that only grow are left alone': async () => {
    const more = page('<div id="box" style="height:200px;overflow-y:auto"><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody></tbody></table><div style="height:900px"></div></div><script>const body = document.querySelector("tbody"), box = document.getElementById("box"); const add = () => { if (body.rows.length < 400) for (let i = 0; i < 20; i++) body.insertRow().innerHTML = "<td>a</td><td>" + body.rows.length + "</td>"; }; add(); </script>');
    for (const html of [PAGES.table_in_box.body, PAGES.table_closed_rows.body, PAGES.table.body, PAGES.article.body, more]) {
      const start = Date.now();
      const { found } = await read(html);
      assert.deepEqual(found, { tables: [], hidden: [], empty: 0 });
      assert.ok(Date.now() - start < 3000);
    }
  },
  'without an answer from the page the structure stays as it is': async () => {
    const structure = { tables: [{ tableId: 'table-1', rowCount: 1, rows: [['a']] }] };
    assert.deepEqual(fixStructure(structuredClone(structure), undefined), structure);
    assert.equal(fixStructure(null, { tables: [], hidden: [[0, 0]] }), null);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(TESTS)) {
  try { await fn(); console.log(`✓ ${name}`); } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
await browser.close();
console.log(`\n${Object.keys(TESTS).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
