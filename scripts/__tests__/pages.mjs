// Pages of the matrix test: one for every kind of page that has been read badly at least once, and the similar ones.
// Each page says what every mode must give. When a defect is fixed, its page is added here: the matrix then checks it
// in every mode and with both browsers, not only where it was found.
//
//   has / hasNot   words that the content must (not) have
//   want           'text' (default): ok true and all the words; 'fail': ok false; 'warn': 'text' with a warning
//   reason         pattern of the reason, for 'fail'
//   camofox, cloak, camofoxExpr, cloakExpr   what changes in that mode (null: the page is not tried in it)
//   auto           the page is tried also with both browsers, Camofox first and then CloakBrowser when needed
//   agent          the page is tried also with the command as an agent runs it: a plain request first, then the browsers
//   find           the page is tried also with --find ALPHA --find CHARLIE: whatever read it, only their lines are given
//   direct         true: the plain request is enough, without a browser. All the others must be left to the browsers, or
//                  refused: direct.test.mjs checks every page, and wants the same words
//   once           true: one step is enough, the page must not be read again
//   delayMs        the server answers after this time
//   expr           expression to use instead of document.body.innerText (false: page not tried with --expr)

const S = 'Regular maintenance of the tank needs care and patience, with frequent checks of the level and of the temperature. ';
const p = (word, n = 3) => `<p>${word} ${S.repeat(n)}</p>`;
const HTML = 'text/html; charset=utf-8';
const page = (body, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Test page</title>${head}</head><body>${body}</body></html>`;
const article = (h1 = 'Title') => `<h1>${h1}</h1>${p('ALPHA')}${p('BRAVO')}${p('CHARLIE')}`;
const ABC = ['ALPHA', 'BRAVO', 'CHARLIE'];
const menu = (n) => `<nav><ul>${Array.from({ length: n }, (_, i) => `<li><a href="/s${i}">Menu entry number ${i}</a></li>`).join('')}</ul></nav>`;
// A table with a cell on more rows, one on more columns and an empty one, and its rows as they must be read.
const cities = (attrs, rows = 3, name = 'Rome') => `<table ${attrs}><thead><tr><th>City</th><th>Country</th><th>Rank</th><th>Area</th></tr></thead><tbody><tr><td>${name}</td><td rowspan="2">Italy</td><td><span style="display:none">SORTKEY</span>1</td><td>1285</td></tr><tr><td>Milan</td><td></td><td>182</td></tr><tr><td><a href="/paris">Paris</a></td><td>France</td><td>2</td><td>105</td></tr>${Array.from({ length: rows - 3 }, (_, i) => `<tr><td>Town ${i + 3}</td><td>Nowhere</td><td>${i + 3}</td><td>${(i + 3) * 10}</td></tr>`).join('')}</tbody></table>`;
const CITIES = ['City\tCountry\tRank\tArea', 'Rome\tItaly\t1\t1285', 'Milan\t\t\t182', 'Paris\tFrance\t2\t105'];
const late = (html, ms, id = 'root') => `<script>setTimeout(() => { document.getElementById('${id}').innerHTML = ${JSON.stringify(html)}; }, ${ms})</script>`;
// A table that draws only the rows in view, and the others while it is scrolled. kind: how its rows are made.
//   brothers   <div> without roles under a <table> with the names of the columns, and a hidden row that measures them (Gradio)
//   roles      role="row" and "gridcell", with the names outside the box that scrolls (the data grids)
//   spacers    a real <table>, with an empty row in place of the ones above and below
const drawn = (kind, rows = 60) => {
  const names = ['City', 'Rank', 'Area'];
  const box = (inner) => `<div id="box" style="height:300px;overflow-y:auto;position:relative">${inner}</div>`;
  const html = {
    brothers: box(`<table style="position:sticky;top:0"><thead><tr>${names.map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody aria-hidden="true"><tr style="visibility:collapse"><td>LONGESTNAME</td><td>FAKERANK</td><td>FAKEAREA</td></tr></tbody></table><div id="rows" style="position:relative;height:${rows * 30}px"></div>`),
    roles: `<div role="grid" aria-rowcount="${rows + 1}"><div role="row" style="display:flex">${names.map((n) => `<div role="columnheader" style="width:150px">${n}</div>`).join('')}</div>${box(`<div id="rows" style="position:relative;height:${rows * 30}px"></div>`)}</div>`,
    spacers: box(`<table><thead><tr>${names.map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody id="rows"></tbody></table>`),
  }[kind];
  return `${html}<script>(() => {
    const box = document.getElementById('box'), rows = document.getElementById('rows'), n = ${rows}, kind = '${kind}';
    const word = (i) => ({ 0: 'ALPHA', [n / 2]: 'BRAVO', [n - 1]: 'CHARLIE' })[i] || 'town ' + i;
    const draw = () => {
      const from = Math.max(0, Math.floor(box.scrollTop / 30) - 3), to = Math.min(n, from + 17);
      let html = '';
      for (let i = from; i < to; i++) {
        const cells = [word(i), i + 1, i * 7];
        html += kind === 'spacers' ? '<tr style="height:30px">' + cells.map((c) => '<td style="padding:0">' + c + '</td>').join('') + '</tr>'
          : '<div ' + (kind === 'roles' ? 'role="row" aria-rowindex="' + (i + 2) + '" ' : '') + 'style="position:absolute;display:flex;height:30px;top:' + i * 30 + 'px">' + cells.map((c) => '<div ' + (kind === 'roles' ? 'role="gridcell" ' : '') + 'style="width:150px">' + c + '</div>').join('') + '</div>';
      }
      const space = (k) => '<tr><td colspan="3" style="padding:0;height:' + k * 30 + 'px"></td></tr>';
      rows.innerHTML = kind === 'spacers' ? space(from) + html + space(n - to) : html;
    };
    box.addEventListener('scroll', () => requestAnimationFrame(draw));
    draw();
  })()</script>`;
};
const DRAWN = { has: ['City\tRank\tArea\nALPHA\t1\t0\ntown 1\t2\t7', 'town 29\t30\t203\nBRAVO\t31\t210\ntown 31\t32\t217', 'town 58\t59\t406\nCHARLIE\t60\t413'], hasNot: ['LONGESTNAME', 'FAKERANK'], expr: false };
const DOWNLOAD = { want: 'fail', reason: /^file download: / };

// A PDF with one line of text per page.
function pdf(lines) {
  const kids = lines.map((_, i) => `${4 + i * 2} 0 R`).join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kids}] /Count ${lines.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...lines.flatMap((text, i) => {
      const stream = `BT /F1 9 Tf 20 700 Td (${text}) Tj ET`;
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      ];
    }),
  ];
  let out = '%PDF-1.4\n';
  const at = objects.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${out}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`, 'latin1');
}
const PDF = pdf(['ALPHA', 'BRAVO', 'CHARLIE'].map((w) => `${w} ${S.trim()}`));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const rss = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>News</title>${ABC.map((w) => `<item><title>${w}</title><link>https://example.com/${w}</link></item>`).join('\n')}</channel></rss>`;
const XML_EXPR = "[...document.querySelectorAll('item')].map((i) => i.querySelector('title').textContent)";

export const PAGES = {
  // ── Articles: nothing lost, nothing added ──
  article: { find: { has: ['ALPHA', 'CHARLIE'], hasNot: ['BRAVO'] }, agent: {}, body: page(`${menu(12)}<main><article>${article()}</article></main>`), has: ABC },
  layout_spaces: { body: page(`<main>\n${' '.repeat(400)}\n${article().replaceAll('<p>', `\n\n\n${' '.repeat(300)}<p>`)}</main>`), has: ABC, hasNot: ['   '], expr: false },
  equal_sections: { body: page(`${menu(12)}<div class="doc">${ABC.map((w) => `<div class="sect1"><h2>Section ${w}</h2><div class="sectionbody">${p(w, 4)}<pre>command ${w}</pre></div></div>`).join('')}</div>`), has: ABC.flatMap((w) => [w, `command ${w}`]), expr: false },
  hidden_cards: { body: page(`<div style="display:none">${Array.from({ length: 40 }, (_, i) => `<div><div>Drama - film ${i}</div><div>HIDDENCARD</div></div>`).join('')}</div><main><article>${article()}</article></main>`), has: ABC, hasNot: ['HIDDENCARD'], expr: false },
  hidden_dialog: { body: page(`<main><article>${article()}</article></main><div role="dialog" class="modal panel" style="display:none">${p('HIDDENDIALOG')}</div>`), has: ABC, hasNot: ['HIDDENDIALOG'], expr: false },
  hidden_menus: { body: page(`<main><article>${article()}</article><div class="panel mega" hidden>${menu(20).replaceAll('nav>', 'div>')}</div><div class="collapse" id="navbar-side" hidden>${p('HIDDENBAR')}</div><aside><div class="tab" hidden>${p('HIDDENSIDE')}</div></aside></main>`), has: ABC, hasNot: ['Menu entry', 'HIDDENBAR', 'HIDDENSIDE'], expr: false },
  table: { body: page(`<h1>Prices</h1><table>${Array.from({ length: 60 }, (_, i) => `<tr><td>${{ 0: 'ALPHA', 30: 'BRAVO', 59: 'CHARLIE' }[i] || `row ${i}`}</td><td>${i * 7}</td><td>value ${i}</td></tr>`).join('')}</table>`), has: ABC, expr: false },
  table_empty_cells: { body: page(`<main><article>${article()}<table><tr><th>Month</th><th>New</th><th>Used</th><th>Change</th></tr><tr><td>May</td><td></td><td>$30</td><td>+1</td></tr><tr><td>June</td><td aria-hidden="true"></td><td><p>$40</p><p>net</p></td><td></td></tr></table></article></main>`), has: [...ABC, 'Month\tNew\tUsed\tChange', 'May\t\t$30\t+1', 'June\t\t$40 / net'], expr: false },
  // Tables of data that the extraction of the article leaves out: for a word in their name, because they are in a box of
  // their own, because they are collapsed. They come back where they were, with their columns.
  table_named_header: { direct: true, body: page(`${menu(12)}<main><article><h1>Title</h1>${p('ALPHA', 5)}${cities('class="sortable sticky-header-multi"')}${p('BRAVO', 5)}${p('CHARLIE', 5)}</article></main>`), has: [...ABC, ...CITIES], expr: false },
  table_box: { direct: true, agent: {}, body: page(`${menu(12)}<main><div class="text"><h1>Title</h1>${ABC.map((w) => p(w, 5)).join('')}</div><div class="table-wrapper no-footer"><div><h2>Largest cities</h2><div>${cities('class="datatable no-footer"')}</div></div></div></main>`), has: [...ABC, `Largest cities\n\n${CITIES[0]}`, ...CITIES], expr: false },
  table_collapsed: { direct: true, body: page(`<main><article><h1>Title</h1>${p('ALPHA', 5)}${cities('class="sticky-header closed"')}${p('BRAVO', 5)}${p('CHARLIE', 5)}</article></main>`, '<style>.closed tbody { display: none }</style>'), has: [...ABC, ...CITIES], expr: false },
  // Tables that draw only the rows in view: all their rows, in order, once, and never the hidden row that only measures.
  table_drawn_brothers: { agent: {}, find: { has: ['ALPHA\t1\t0', 'CHARLIE\t60\t413'], hasNot: ['LONGESTNAME', 'town 5'] }, body: page(`${menu(12)}<main><h1>Towns</h1>${p('DELTA', 5)}<button>${drawn('brothers')}</button></main>`), ...DRAWN },
  table_drawn_roles: { agent: {}, body: page(`<main><article><h1>Towns</h1>${p('DELTA', 5)}${drawn('roles')}${p('ECHO', 5)}</article></main>`), ...DRAWN, has: [...DRAWN.has, 'DELTA', 'ECHO'] },
  table_drawn_spacers: { body: page(`<main><article><h1>Towns</h1>${p('DELTA', 5)}${drawn('spacers')}${p('ECHO', 5)}</article></main>`), ...DRAWN, has: [...DRAWN.has, 'DELTA', 'ECHO'] },
  table_drawn_alone: { body: page(drawn('roles')), ...DRAWN },
  // The page stops for longer than the time given to the tables, just while they are read. Only with CloakBrowser: in Firefox
  // the tabs of a site are one process, and the other pages of this test would stop too.
  table_drawn_busy: { camofox: null, body: page(`<main><h1>Towns</h1>${p('DELTA', 5)}${drawn('brothers')}</main><script>(() => { const wait = (ms) => { const end = Date.now() + ms; while (Date.now() < end); }; document.getElementById('box').addEventListener('scroll', () => { if (!window.stopped) { window.stopped = true; wait(6000); } }); })()</script>`), ...DRAWN },
  // The second table is added when the first one has already been collected, as by a page that is still drawing itself.
  table_drawn_late: { body: page(`<main><h1>Towns</h1>${p('DELTA', 5)}<div id="first">${drawn('spacers', 40)}</div><div id="late"></div></main><template id="second">${drawn('brothers')}</template><script>new MutationObserver((list, seen) => { if (document.getElementById('box')) return; seen.disconnect(); const late = document.getElementById('late'); late.append(document.getElementById('second').content.cloneNode(true)); }).observe(document.getElementById('first'), { childList: true, subtree: true })</script>`), ...DRAWN },
  table_drawn_long: { want: 'warn', body: page(`<main><h1>Towns</h1>${p('DELTA', 5)}${drawn('roles', 20000)}</main>`), has: ['ALPHA\t1\t0\ntown 1\t2\t7', 'town 300\t301\t2100'], expr: false },
  table_measure: { agent: {}, body: page(`<main><article>${article()}<table class="sticky-header"><thead><tr><th>City</th><th>Rank</th></tr></thead><tbody aria-hidden="true"><tr style="visibility:collapse"><td>LONGESTNAME</td><td>FAKERANK</td></tr></tbody><tbody><tr><td>Rome</td><td>1</td></tr><tr><td>Milan</td><td>2</td></tr><tr><td>Paris</td><td>3</td></tr></tbody></table></article></main>`), has: [...ABC, 'City\tRank\nRome\t1\nMilan\t2\nParis\t3'], hasNot: ['LONGESTNAME', 'FAKERANK'], expr: false },
  // These stay as they are: rows closed by the page, and a normal table in a box that scrolls with other things.
  table_closed_rows: { body: page(`<main><article>${article()}<table class="sticky-header"><thead><tr><th>City</th><th>Rank</th></tr></thead><tbody><tr><td>Rome</td><td>1</td></tr><tr><td>Milan</td><td>2</td></tr></tbody><tbody aria-hidden="true" style="display:none"><tr><td>Paris</td><td>3</td></tr></tbody></table></article></main>`), has: [...ABC, 'City\tRank\nRome\t1\nMilan\t2\nParis\t3'], expr: false },
  table_in_box: { direct: true, body: page(`<div style="height:400px;overflow-y:auto"><main><article><h1>Title</h1>${p('ALPHA', 5)}${cities('class="sortable"')}${p('BRAVO', 9)}${p('CHARLIE', 9)}</article></main></div>`), has: [...ABC, ...CITIES], expr: false },
  // The table is above the text, with short lines before and after it: they stay too, and in this order.
  table_first: { direct: true, body: page(`${menu(12)}<main><h1>Kettle</h1><div>Rating 8.3 of 10, 64 votes</div><div class="card no-footer">${cities('class="sticky-header"')}</div><div>Price $49, delivery in two days</div><div class="text">${ABC.map((w) => p(w, 5)).join('')}</div></main>`), has: [...ABC, `Kettle\nRating 8.3 of 10, 64 votes\n${CITIES[0]}`, 'Paris\tFrance\t2\t105\nPrice $49, delivery in two days', ...CITIES], hasNot: ['Menu entry'], expr: false },
  // Nearly only a table: its body alone was read, without the names of the columns.
  table_alone: { direct: true, body: page(`${menu(12)}<div class="list"><table><thead><tr><th>Code</th><th>Meaning</th><th>Since</th></tr></thead><tbody>${Array.from({ length: 40 }, (_, i) => `<tr><td>E${i}</td><td>Error number ${i}, with its cause, its effects and the remedy</td><td>${1980 + i}</td></tr>`).join('')}</tbody></table></div>`), has: ['Code\tMeaning\tSince\nE0\tError number 0,', 'remedy\t2019'], hasNot: ['Menu entry'], expr: false },
  // Tables that are not data, or not of the article, stay out: layout, links, calendar, sidebar, form.
  table_not_data: { direct: true, body: page(`<main><div class="text"><h1>Title</h1>${ABC.map((w) => p(w, 5)).join('')}</div><div class="tools"><table class="sticky-header"><tr><td><a href="/a">LINKONE</a></td><td><a href="/b">LINKTWO</a></td></tr><tr><td><a href="/c">LINKTHREE</a></td><td><a href="/d">LINKFOUR</a></td></tr><tr><td><a href="/e">LINKFIVE</a></td><td><a href="/f">LINKSIX</a></td></tr></table></div><div class="dates"><table><tr>${['MONDAY', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<th>${d}</th>`).join('')}</tr>${[0, 1, 2, 3].map((w) => `<tr>${[1, 2, 3, 4, 5, 6, 7].map((d) => `<td>${w * 7 + d}</td>`).join('')}</tr>`).join('')}</table></div><div class="search"><table><tr><td>FIELDNAME</td><td><select><option>First</option><option>Second</option></select></td></tr><tr><td>FIELDCITY</td><td><input></td></tr><tr><td>FIELDDATE</td><td><input></td></tr></table></div></main><div class="sidebar">${cities('', 3, 'SIDECITY')}</div>`), has: ABC, hasNot: ['LINKONE', 'MONDAY', 'FIELDNAME', 'SIDECITY'], expr: false },
  // The title, the rating and the price are a box of their own, beside the one with the text.
  lead_box: { direct: true, body: page(`${menu(12)}<main><section class="top"><h1>Kettle</h1><div>Rating 8.3</div><div>Price $49</div><ul><li>Steel</li></ul></section><div class="wrap"><div class="content">${ABC.map((w) => p(w, 6)).join('')}</div><div class="more"><h2>Care</h2>${p('DELTA', 6)}</div></div></main>`), has: [...ABC, 'DELTA', 'Kettle', 'Rating 8.3', 'Price $49', 'Steel'], hasNot: ['Menu entry'], expr: false },
  lead_sections: { body: page(`${menu(12)}<main><section class="top"><h1>Kettle</h1><div>Rating 8.3</div><div>Price $49</div><ul><li>Steel</li></ul></section><div class="doc">${ABC.map((w) => `<div class="sect1"><h2>Section ${w}</h2><div class="sectionbody">${p(w, 12)}<pre>command ${w}</pre></div></div>`).join('')}</div></main>`), has: [...ABC, 'command BRAVO', 'Kettle', 'Rating 8.3', 'Price $49', 'Steel'], hasNot: ['Menu entry'], expr: false },
  closed_details: { direct: true, body: page(`<main><h1>FAQ</h1>${ABC.map((w) => `<details><summary>Question ${w}?</summary>${p(`answer-${w}`)}</details>`).join('')}${p('End', 6)}</main>`), has: ABC.map((w) => `answer-${w}`), expr: false },
  hidden_tabs: { body: page(`<main><h1>Product</h1><div class="tab-pane active">${p('ALPHA', 5)}</div><div class="tab-pane" style="display:none"><h2>Specifications</h2>${p('BRAVO', 5)}</div><div role="tabpanel" hidden><h2>Warranty</h2>${p('CHARLIE', 5)}</div></main>`), has: ABC, expr: false },
  forum: { direct: true, body: page(`<h1>Thread</h1>${['ALPHA', 'x', 'BRAVO', 'y', 'CHARLIE'].map((w, i) => `<div class="post comment"><b>user${i}</b>${p(w, 2)}</div>`).join('')}`), has: ABC, expr: false },
  shadow: { body: page(`<x-a></x-a><script>customElements.define('x-a', class extends HTMLElement { connectedCallback() { this.attachShadow({ mode: 'open' }).innerHTML = ${JSON.stringify(`${article()}<div style="display:none">OFFLINE</div>`)}; } })</script>`), has: ABC, hasNot: ['OFFLINE'], expr: false },
  latin1: { type: 'text/html; charset=iso-8859-1', body: Buffer.from(`<html><body><h1>T</h1>${p('ALPHA perch\u00e9')}${p('BRAVO')}${p('CHARLIE')}</body></html>`, 'latin1'), has: [...ABC, 'perch\u00e9'] },
  long: { direct: true, body: page(`<main><article><h1>Long</h1>${p('ALPHA')}${p('x', 1).repeat(1800)}${p('CHARLIE')}</article></main>`), has: ['ALPHA', 'CHARLIE'], expr: false },
  dialog_alert: { body: page(`<script>alert('hi')</script><article>${article()}</article>`), has: ABC },

  // ── Consent banners ──
  banner_known: { body: page(`<main><article>${article()}</article></main><div id="onetrust-consent-sdk" style="position:fixed;bottom:0"><p>We value your privacy. ${'BANNER cookies partners consent. '.repeat(40)}</p><button>Accept</button></div>`), has: ABC, hasNot: ['BANNER'], expr: false },
  banner_unknown: { body: page(`<main><article>${article()}</article></main><div class="my-cookie-box" style="position:fixed;bottom:0"><p>This site uses cookies. ${'BANNER cookies partners consent. '.repeat(40)}</p><button>Accept</button></div>`), has: ABC, hasNot: ['BANNER'], expr: false },

  // ── Content that comes late or from another document ──
  late_3s: { find: { has: ['ALPHA', 'CHARLIE'], hasNot: ['BRAVO'] }, body: page(`<div id="root">Loading…</div>${late(article(), 3000)}`), has: ABC, expr: false },
  late_6s_menu: { body: page(`<header>${menu(25)}</header><div id="root">Loading…</div>${late(article(), 6000)}`), has: ABC, expr: false },
  iframe_same: { body: page('<h1>Box</h1><iframe src="/article" width="900" height="900"></iframe>'), has: ABC, expr: false },
  iframe_other: { body: page('<h1>Box</h1><iframe src="{OTHER}/article" width="900" height="900"></iframe>'), has: ABC, expr: false },
  iframe_small: { body: page(`<main><article>${article()}</article></main><iframe src="/ad" width="300" height="250"></iframe>`), has: ABC, hasNot: ['ADVERT'], expr: false },
  iframe_consent: { body: page('<h1>Box</h1><iframe src="/consent" width="900" height="900"></iframe>'), want: 'fail', expr: false },
  iframe_privacy: { body: page('<h1>Box</h1><iframe src="/policy" width="900" height="900"></iframe>'), has: ABC, expr: false },
  // A long page with a part of it in a frame of another site, low at first and far from the top; the frames that are not its
  // content stay out; for one that cannot be read there is a warning.
  iframe_part: { agent: {}, find: { has: ['ALPHA', 'CHARLIE2 does not start'], hasNot: ['BRAVO'] }, body: page(`${menu(12)}<main><article>${article()}</article><div style="height:4000px"></div><section><h2>Description</h2><iframe src="{OTHER}/part?id=1" title="Description" width="100%" height="100" loading="lazy"></iframe></section></main>`), has: [...ABC, 'CHARLIE2 does not start, for spare parts'], expr: false },
  iframe_apart: { agent: {}, body: page(`<main><article>${article()}</article><iframe src="{OTHER}/part" width="900" height="400" style="display:none"></iframe><iframe src="{OTHER}/part" width="100" height="100"></iframe><iframe src="{OTHER}/consent" width="900" height="400"></iframe></main><aside><iframe src="{OTHER}/part" width="300" height="400"></iframe></aside>`), has: ABC, hasNot: ['CHARLIE2', 'We use cookies', 'Frame of the page'], expr: false },
  iframe_refused: { agent: {}, body: page(`<main><article>${article()}</article><iframe src="{OTHER}/part_403" width="900" height="400"></iframe></main>`), want: 'warn', has: ABC, expr: false },
  frameset: { body: '<html><head><title>F</title></head><frameset cols="20%,80%"><frame src="/short_html"><frame src="/article"></frameset></html>', has: ABC, expr: false },
  // A part is in the HTML and looks like a page, the rest is drawn by script: the plain request must not be enough.
  // Drawn at once: Camofox takes a page that already shows some text as ready after about 250 ms, and does not see what comes later.
  half_script: { find: { has: ['ALPHA', 'CHARLIE'], hasNot: ['BRAVO'] }, agent: {}, body: page(`<main><article><h1>Title</h1>${p('ALPHA', 5)}<div id="rest"></div></article></main>${late(p('BRAVO', 5) + p('CHARLIE', 5), 50, 'rest')}`), has: ABC, expr: false },
  list_script: { agent: {}, body: page(`${menu(200)}<div class="about"><h1>Issues</h1>${p('ALPHA', 7)}${p('BRAVO', 7)}</div><div id="items"></div>${late(Array.from({ length: 30 }, (_, i) => `<p>CHARLIE${i} does not start when the level of the tank is low, and the lamp on the front stays red</p>`).join(''), 50, 'items')}`), has: ['CHARLIE7'], expr: false },
  root_script: { agent: {}, body: page(`<div class="intro"><h1>Title</h1>${p('ALPHA', 15)}${p('BRAVO', 15)}</div><div id="root"></div>${late(p('CHARLIE', 15), 50)}`), has: ABC, expr: false },

  // ── Pages that still work after they have shown a text ──
  // late_tab: the first tab is replaced by the one of the address when the site answers and the page has done its sums, as
  // the apps made with Gradio do. While it computes, the page shows no change and asks for nothing.
  late_tab: { body: page(`<main id="root"><h1>First tab</h1>${p('WRONGTAB', 5)}</main><script>
    const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
    const work = (n) => { busy(500); if (n) setTimeout(work, 60, n - 1); else document.getElementById('root').innerHTML = ${JSON.stringify(article())}; };
    fetch('/slow_data').then((r) => r.json()).then(() => setTimeout(work, 60, 4));
  </script>`), has: ABC, hasNot: ['WRONGTAB'], maxMs: 9000 },
  // Nothing to wait for, in every mode.
  still: { body: page(`<main>${article()}</main><script>1</script>`), has: ABC, maxMs: 6000 },
  // It asks the site for news forever, and nothing changes: it must not cost the whole wait.
  polling: { body: page(`<main>${article()}</main><script>setInterval(() => fetch('/data'), 300)</script>`), has: ABC, maxMs: 15000 },
  // It never stops: it is read as it is, with a warning.
  never_still: { body: page(`<main>${article()}<div id="root"></div></main><script>let n = 0; setInterval(() => { document.getElementById('root').innerHTML = ${JSON.stringify(p('More', 2))}.repeat(++n % 2 * 3); }, 400)</script>`), want: 'warn', has: ABC },
  redirect: { status: 302, headers: { location: '/article' }, body: '', has: ABC },
  meta_refresh: { body: page('<p>Redirecting…</p>', '<meta http-equiv="refresh" content="1;url=/article">'), has: ABC, expr: false },

  // ── Pages that do not open: the reason is the one of the browser ──
  redirect_loop: { status: 302, headers: { location: '/redirect_loop' }, body: '', want: 'fail', reason: /^site not reachable: .*redirects without end/, cloak: { reason: /ERR_TOO_MANY_REDIRECTS/ }, cloakExpr: { reason: /ERR_TOO_MANY_REDIRECTS/ } },

  // ── Text files: short ones are just short ──
  json_short: { direct: true, type: 'application/json', body: '{"price":12,"name":"ALPHA"}', has: ['ALPHA'], jsonExpr: true, expr: 'JSON.parse(document.body.innerText).name' },
  json_empty: { direct: true, type: 'application/json', body: '[]', has: ['[]'], expr: false },
  json_as_html: { direct: true, body: '{"price":12,"name":"ALPHA"}', has: ['ALPHA'], expr: 'JSON.parse(document.body.innerText).name' },
  json_api: { direct: true, type: 'application/vnd.api+json', body: '{"data":["ALPHA"]}', has: ['ALPHA'], expr: 'JSON.parse(document.body.innerText).data', camofox: DOWNLOAD, camofoxExpr: DOWNLOAD },
  connection_closed: { reset: true, want: 'fail', reason: /^site not reachable: .*closed the connection/, cloak: { reason: /ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE/ }, cloakExpr: { reason: /ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE/ }, auto: { reason: /^site not reachable: .*; cloak: / } },
  text_short: { direct: true, type: 'text/plain', body: 'ALPHA 1.2.3\n', has: ['ALPHA'] },
  text_404: { type: 'text/plain', status: 404, body: '404: Not Found', want: 'fail', expr: false },
  markdown: { direct: true, type: 'text/markdown; charset=utf-8', body: `# T\n\n${ABC.map((w) => `${w} ${S}`).join('\n\n')}`, has: ABC, expr: false },
  csv: { direct: true, agent: {}, type: 'text/csv', body: 'a,b\nALPHA,1\nBRAVO,2\n', has: ['ALPHA', 'BRAVO'], expr: false, camofox: DOWNLOAD, auto: {} },
  octet: { find: { has: ['ALPHA'], hasNot: ['BRAVO'] }, type: 'application/octet-stream', body: 'ALPHA list\nBRAVO list\n', has: ['ALPHA', 'BRAVO'], camofox: DOWNLOAD, camofoxExpr: DOWNLOAD },
  zip: { type: 'application/zip', body: Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0, 1, 2, 255]), want: 'fail', reason: /^file download: /, expr: false },

  // ── PDF and XML ──
  pdf: { find: { has: ['ALPHA', 'CHARLIE'], hasNot: ['BRAVO'] }, type: 'application/pdf', body: PDF, has: ABC, expr: "document.body.innerText.split('\\n').filter((l) => /ALPHA|BRAVO|CHARLIE/.test(l))", cloak: { want: 'fail', reason: /PDF/ }, cloakExpr: { want: 'fail', reason: /PDF/ } },
  feed_xml: { direct: true, type: 'text/xml', body: rss, has: ABC, expr: XML_EXPR },
  feed_rss: { find: { has: ['ALPHA', 'CHARLIE'], hasNot: ['BRAVO'] }, direct: true, type: 'application/rss+xml', body: rss, has: ABC, expr: XML_EXPR, camofox: DOWNLOAD, camofoxExpr: DOWNLOAD },
  xml_broken: { direct: true, agent: {}, type: 'text/xml', body: rss.replace('</channel>', '</wrong>'), has: ABC, auto: {}, camofox: { want: 'fail', reason: /XML/ }, camofoxExpr: { want: 'fail', reason: /XML/ } },

  // ── Images and videos: no text, said at once ──
  picture: { type: 'image/png', body: PNG, want: 'fail', reason: /image/, maxMs: 6000 },
  'photo.png': { type: 'image/png', body: PNG, want: 'fail', reason: /image/, maxMs: 3000 },
  'video.mp4': { type: 'video/mp4', body: Buffer.alloc(2000), want: 'fail', reason: /video/, maxMs: 3000 },
  'page.png': { body: page(`<main><article>${article()}</article></main>`), has: ABC, expr: false },

  // ── Block pages and pages that only talk about them ──
  block_403: { status: 403, body: page(`<h1>Nur für Menschen</h1><p>${'Bitte warten Sie einen Moment und versuchen Sie es erneut. '.repeat(10)}</p>`), want: 'fail', reason: /HTTP 403/, expr: "document.querySelector('h1')" },
  block_429: { status: 429, body: page('<h1>429 Too Many Requests</h1>'), want: 'fail', reason: /HTTP 429/, expr: "document.querySelector('h1')", auto: {} },
  block_200: { body: page('<h1>example.com</h1><p>Performing security verification. This website uses a security service to protect against malicious bots. This page is displayed while the website verifies you are not a bot.</p><p>Ray ID: 8f2a</p><p>Performance and security by Cloudflare</p>'), want: 'fail', reason: /challenge/, expr: "document.querySelector('h1')" },
  block_200_js: { body: page('<p>Please enable JavaScript to view the page content. Your support ID is: 1234567890.</p>'), want: 'fail', expr: "document.querySelector('p')" },
  block_200_reddit: { body: page("<h1>Whoa there, pardner!</h1><p>Our site is for people, but not for bots. You've been blocked by network security. To continue, log in to your account or use your developer token.</p>"), want: 'fail', reason: /challenge/, expr: "document.querySelector('p')" },
  real_403_long: { status: 403, body: page(`<main><article>${article()}${p('DELTA', 30)}</article></main>`), want: 'warn', has: [...ABC, 'DELTA'] },
  status_doc: { direct: true, body: page(`<main><article>${article('429 Too Many Requests')}${p('DELTA', 6)}</article></main>`), has: [...ABC, '429 Too Many Requests'], expr: "document.querySelector('h1')", exprHas: ['429 Too Many Requests'] },
  captcha_article: { body: page(`<article><h1>How a CAPTCHA works</h1><p>ALPHA The words "verify you are human" are often seen. ${S.repeat(2)}</p><p>BRAVO Other times it is "are you a robot". ${S.repeat(2)}</p><p>CHARLIE End.</p></article>`), has: ABC },

  // ── Errors and empty pages ──
  error_500: { status: 500, body: page('<h1>Internal error</h1><p>Try again.</p>'), want: 'fail', expr: false },
  soft_404: { status: 404, body: page(`<h1>Page not found</h1><p>${S.repeat(4)}</p>`), want: 'warn', expr: false },
  empty: { body: page(''), want: 'fail' },
  empty_shell: { body: page('<noscript>Enable JavaScript</noscript><div id="root"></div>'), want: 'fail' },
  only_menu: { find: {}, body: page(`${menu(30)}<div id="root">Loading…</div><script>1</script>`), want: 'warn', expr: false, auto: {} },
  menu_in_firefox: { body: page(`${menu(30)}<div id="root">Loading…</div><script>if (!/Firefox/.test(navigator.userAgent)) document.getElementById('root').innerHTML = ${JSON.stringify(article())};</script>`), has: ABC, expr: false, camofox: { want: 'warn', has: [] }, auto: {} },
  short_html: { body: page('<h1>Opening hours</h1><p>ALPHA Mon-Fri 9-18.</p>'), want: 'fail', reason: /too short/, expr: false },
  wrong_encoding: { headers: { 'content-encoding': 'gzip' }, body: 'this is not gzip', want: 'fail', reason: /^site not reachable: .*compressed/, cloak: null, cloakExpr: null },
  password: { status: 401, headers: { 'www-authenticate': 'Basic realm="x"' }, body: page('<h1>401</h1>'), want: 'fail', cloak: { want: 'fail', reason: /user ?name and password/ } },

  // ── The value of an expression ──
  expr_values: {
    body: page(`<main><article>${article()}</article></main>`), camofox: null, cloak: null,
    expr: "({ el: document.querySelector('h1'), rows: [...document.querySelectorAll('p')].map((e) => [e, 1]), objects: [{ t: document.querySelector('h1') }], nodes: { all: document.querySelectorAll('h1') }, set: new Set(['SET1']), map: new Map([['key', 'MAP1']]), date: new Date(0), nothing: null })",
    has: ['"el":"Title"', '["ALPHA ', '[{"t":"Title"}]', '{"all":["Title"]}', '["SET1"]', '{"key":"MAP1"}', '1970-01-01', '"nothing":null'], hasNot: ['ref: <Node>'],
  },

  // An expression that finds nothing: the page is given a moment in the same tab, it is not opened again. A text file
  // cannot change. The late ones are drawn by a timer: CloakBrowser waits for the network to be quiet, not for timers.
  expr_json_empty: { direct: true, type: 'application/json', body: '{"items":[]}', camofox: null, cloak: null, expr: 'JSON.parse(document.body.innerText).items', want: 'warn', has: ['[]'], once: true },
  expr_list_empty: { body: page(`<main><article>${article()}</article></main><script>1</script>`), camofox: null, cloak: null, expr: "[...document.querySelectorAll('.none')]", want: 'warn', has: ['[]'], once: true },
  expr_nothing: { body: page(`<main><article>${article()}</article></main>`), camofox: null, cloak: null, expr: "document.querySelector('.none')", want: 'fail', reason: /^expression returned nothing/, once: true },
  expr_list_late: { body: page(`<h1>Title</h1>${p('BRAVO')}<ul id="root"></ul>${late('<li>ALPHA</li><li>CHARLIE</li>', 900)}`), camofox: null, cloak: null, cloakExpr: null, expr: "[...document.querySelectorAll('li')]", has: ['["ALPHA","CHARLIE"]'], once: true },
  expr_error_late: { body: page(`<h1>Title</h1>${p('BRAVO')}<div id="root"></div>${late('<h2>ALPHA</h2>', 900)}`), camofox: null, cloak: null, cloakExpr: null, expr: "document.querySelector('h2').textContent", has: ['ALPHA'], once: true },
};

// Parts of the pages above, never read alone.
export const PARTS = {
  data: { type: 'application/json', body: '{}' },
  slow_data: { type: 'application/json', body: '{}', delayMs: 500 },
  part: { body: page('<p>CHARLIE2 does not start, for spare parts.</p>') },
  part_403: { status: 403, body: page('<h1>Forbidden</h1>') },
  ad: { body: page(`<p>ADVERT ${S}</p>`) },
  policy: { body: page(`<h1>Privacy and cookies</h1>${p('ALPHA')}${p('BRAVO')}${p('CHARLIE')}`) },
  consent: { body: page(`<p>We use cookies.</p>${p('Partners', 6)}<button>Accept</button>`) },
};

export const contentType = (c) => c.type || HTML;
