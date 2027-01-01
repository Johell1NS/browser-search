// Page expressions shared by Camofox and CloakBrowser: text without the cookie/consent banner, and --expr.
// A banner can hold more text than the page around it, and Readability then returns the banner as if it
// were the article. The page itself is never modified.
// Banners: the containers of the common consent tools, and other boxes only when everything says so
// (named after consent, fixed/sticky, consent mentioned in the opening words, something to click, not too
// long, no page content inside). When in doubt nothing is removed: a banner left in the text is a
// nuisance, page content removed by mistake is a loss.
const FIND_BANNERS = `(() => {
  const known = '#onetrust-consent-sdk, #fides-overlay, #CybotCookiebotDialog, #didomi-host, #usercentrics-root, #iubenda-cs-banner, #cl-consent, #cmpbox, #cmpbox2, #qc-cmp2-container, .qc-cmp2-container, .fc-consent-root, .cky-consent-container, .osano-cm-window, .cmplz-cookiebanner, #BorlabsCookieBox, #tarteaucitronRoot, #axeptio_overlay, #cookiescript_injected, #cookie-law-info-bar, #truste-consent-track, ytd-consent-bump-v2-lightbox, #CXQnmb, [id^="sp_message_container"]';
  const named = /consent|cookie|gdpr|(^|[-_ ])cmp([-_ ]|$)/i;
  const namedPrivacy = /privacy/i;
  const words = /cookie|consent|privacy|gdpr|datenschutz|einwillig/i;
  const size = (t) => (t || '').replace(/\\s+/g, ' ').trim().length;
  const found = [];
  let guessed = 0;
  document.querySelectorAll('body *').forEach((el, index) => {
    if (found.some((b) => b.el.contains(el))) return;
    let banner = el.matches(known);
    let guess = 0;
    if (!banner) {
      const name = el.id + ' ' + (el.getAttribute('class') || '');
      const strong = named.test(name);
      if (!strong && !namedPrivacy.test(name)) return;
      const pos = getComputedStyle(el).position;
      if (pos !== 'fixed' && pos !== 'sticky') return;
      if (!el.querySelector(strong ? 'button, [role="button"], input, a' : 'button, [role="button"], input')) return;
      if (el.querySelector('main, [role="main"], article, h1')) return;
      const text = (el.innerText || '').trim();
      guess = size(text);
      banner = guess <= 6000 && words.test(text.slice(0, 300));
    }
    if (banner) { found.push({ el, index, guess }); guessed += guess; }
  });
  // Guessed boxes that hold nearly all the text of the page may be the page itself: keep them.
  if (guessed && size(document.body.innerText) - guessed < 200) return found.filter((b) => !b.guess);
  return found;
})()`;

// A copy of the document without the banners, for Readability. When the page has tables, each element of the copy has its
// position in the page (data-bs-n): RESTORE_TABLES_FN needs it.
export const CLEAN_CLONE_EXPR = `(() => {
  const clone = document.cloneNode(true);
  try {
    const copy = clone.querySelectorAll('body *');
    if (copy.length === document.querySelectorAll('body *').length) {
      if (document.querySelector('table')) copy.forEach((el, i) => el.setAttribute('data-bs-n', i));
      for (const b of ${FIND_BANNERS}) copy[b.index].remove();
    }
  } catch (e) {}
  // Readability drops the cells with these marks, and the ones after them would move to another column.
  for (const cell of clone.querySelectorAll('td, th')) {
    if (/visibility:\\s*hidden/i.test(cell.getAttribute('style') || '')) { cell.textContent = ''; cell.removeAttribute('style'); }
    cell.removeAttribute('aria-hidden');
    if (/byline|author|dateline|writtenby/i.test(cell.className + ' ' + cell.id)) { cell.removeAttribute('class'); cell.removeAttribute('id'); }
  }
  return clone;
})()`;

// The rendered text of an element without the text of the banners: { text, banner }, banner being the text left out.
// Very short banner texts are kept: the same words could be somewhere else in the page.
const TEXT_OF_FN = `((root, found) => {
  let text = root ? root.innerText : '';
  let banner = '';
  try {
    for (const b of found || ${FIND_BANNERS}) {
      const t = (b.el.innerText || '').trim();
      const i = t.length < 40 ? -1 : text.lastIndexOf(t);
      if (i >= 0) { text = text.slice(0, i) + text.slice(i + t.length); banner += t + '\\n'; }
    }
  } catch (e) {}
  return { text, banner };
})`;

// The rendered text of the whole page without the banners. Runs of empty lines become one, except in a text
// file (the browser shows it as a single <pre>), which stays as it is.
export const PAGE_TEXT_EXPR = `((r) => {
  if (!document.querySelector('body > pre:only-child')) r.text = r.text.replace(/\\n(?:[^\\S\\n]*\\n){2,}/g, '\\n\\n');
  return r;
})(${TEXT_OF_FN}(document.body))`;

// What the page holds when it is not a page: { media: 'image/png' } for an image, a video or a sound (there is no text to
// read), { text: true } for a text file (JSON, CSV, plain text), which can really be short. JSON is often sent as HTML.
export const PAGE_KIND_EXPR = `(() => {
  const type = document.contentType || '';
  if (/^(image|video|audio)\\/(?!svg)/.test(type)) return { media: type };
  if (!/html|xml|pdf/.test(type)) return { text: true };
  const body = document.body;
  if (!body || body.localName !== 'body' || body.querySelector(':not(pre):not(style)')) return null;
  const t = body.textContent.trim();
  try { return /^[[{]/.test(t) && t.length < 5e6 && JSON.parse(t) ? { text: true } : null; } catch (e) { return null; }
})()`;

// The text that document.body.innerText does not see: web components (open shadow roots) and the documents of the
// frames of the same site. Frames that are not visible, or that hold a consent box, are left out.
export const EMBEDDED_TEXT_EXPR = `(() => {
  const parts = [];
  // innerText of an element that is not shown gives also its hidden text.
  const shown = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
  const visit = (root, depth) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) {
        for (const c of el.shadowRoot.children) if (!/^(STYLE|SCRIPT|TEMPLATE|LINK|SLOT)$/.test(c.tagName) && shown(c) && c.innerText) parts.push(c.innerText.trim());
        visit(el.shadowRoot, depth);
      }
      if (/^I?FRAME$/.test(el.tagName) && depth < 3) {
        let doc = null;
        try { doc = el.contentDocument; } catch (e) {}
        const box = el.getBoundingClientRect();
        if (!doc?.body || box.width * box.height < 20000) continue;
        const text = (doc.body.innerText || '').trim();
        if (/cookie|consent|privacy/i.test(text.slice(0, 300)) && text.length <= 6000 && doc.querySelector('button, [role="button"], input')) continue;
        if (text) parts.push(text);
        visit(doc, depth + 1);
      }
    }
  };
  try { visit(document, 0); } catch (e) {}
  return parts.filter(Boolean).join('\\n\\n');
})()`;

// Addresses of the frames that are never content: consent boxes, captchas, advertising.
export const APART_FRAME = /consent|cookie|privacy|cmp|captcha|turnstile|challenge|doubleclick|googlesyndication|adservice/i;
// The addresses of the frames that can hold a part of the page: many sites put there what comes from somebody else (the
// description written by a seller, a list, a table). The page cannot read the ones of other sites: see lib/frames.mjs.
// size(el) gives [width, height] without the border, or null for a frame that is not shown. Small frames, side boxes and the standard sizes of
// the advertising banners are left out. The height is often low at first, and grows when the frame has loaded. The largest
// comes first: where a page is made of frames only, the others are its menus.
export const FRAMES_FN = `((size, base) => {
  const banner = /^(300x(50|100|250|600|1050)|320x(50|100|480)|336x280|(120|160)x600|250x250|468x60|728x90|930x180|970x(90|250)|980x120)$/;
  const found = new Map();
  for (const el of document.querySelectorAll('iframe[src], frame[src]')) {
    try {
      if (el.closest('nav, aside, footer, dialog, noscript, template, [role="navigation"], [role="complementary"], [role="contentinfo"], [role="dialog"]')) continue;
      const box = size(el);
      if (!box || box[0] * box[1] < 20000 || banner.test(box.map(Math.round).join('x'))) continue;
      const url = new URL(el.getAttribute('src'), base);
      url.hash = '';
      if (/^https?:$/.test(url.protocol) && !${APART_FRAME}.test(url.href) && url.href !== base.split('#')[0] && !found.has(url.href)) found.set(url.href, box[0] * box[1]);
    } catch (e) {}
  }
  return [...found].sort((a, b) => b[1] - a[1]).map(([url]) => url);
})`;
export const FRAMES_EXPR = `${FRAMES_FN}((el) => (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }) ? null : [el.clientWidth, el.clientHeight]), document.baseURI)`;

// How much text the page shows apart from its menus, header, footer and banners, and whether more can still come
// (grows: it has scripts, or it is about to open another page). A page that draws its content by script shows for some
// seconds only its menu, which is long enough to look like the content.
export const MAIN_TEXT_EXPR = `(() => {
  if (!/html/.test(document.contentType)) return null;
  const parts = [...document.querySelectorAll('nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"]')]
    .filter((el) => !el.closest('main, article, [role="main"]') && !el.querySelector('main, article, [role="main"]') && !el.parentElement?.closest('nav, header, footer'));
  const text = ${TEXT_OF_FN}(document.body, [...${FIND_BANNERS}, ...parts.map((el) => ({ el }))]).text;
  const chars = (text + ${EMBEDDED_TEXT_EXPR}).replace(/\\s+/g, ' ').trim().length;
  return { chars, grows: document.scripts.length > 0 || !!document.querySelector('meta[http-equiv="refresh" i]') };
})()`;
// Under this the page is still waited for; under the second one its content is nothing but a menu.
export const MAIN_MIN_CHARS = 300;
export const ONLY_MENU_CHARS = 100;
export const MAIN_WAIT_MS = 7000;

// The parts of a page that are not its article.
const APART_TAGS = `'nav, aside, footer, header, dialog, form, button, select, noscript, script, style, template, [role="navigation"], [role="complementary"], [role="banner"], [role="contentinfo"], [role="dialog"], [aria-hidden="true"]'`;
const APART_NAMES = `/comment|related|recommend|promo|newsletter|subscribe|sponsor|sidebar|share|social|outbrain|taboola|cookie|consent|gdpr|advert|breadcrumb|feedback|footer|(^|[-_ ])(ads?|menu|toc|tags?)([-_ ]|$)/i`;

// The text of the article found by Readability (its element, not its textContent, which keeps the layout of
// the HTML source: thousands of spaces and empty lines, and words of different blocks stuck together).
// Returns { text, own }. own is how much of it says something: text outside links that is visible on the page
// or long enough to be a paragraph (a closed panel). Menus, lists of tags, hidden boxes and the tables put back by
// RESTORE_TABLES_FN do not count, so a low value means that Readability picked the wrong block.
export const ARTICLE_TEXT_FN = `((root) => {
  const flat = (t) => (t || '').replace(/\\s+/g, '');
  const blockTag = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|CAPTION|DD|DETAILS|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|SUMMARY|TABLE|TBODY|TFOOT|THEAD|TR|UL)$/;
  const spaced = /^(BLOCKQUOTE|DL|FIGURE|H[1-6]|OL|P|PRE|SECTION|TABLE|UL)$/;
  const skipped = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/i;
  const seen = flat(document.body.innerText);
  const blocks = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = flat(walker.currentNode.data);
    let el = walker.currentNode.parentElement;
    if (!t || !el || skipped.test(el.tagName) || (root.tagName !== 'TABLE' && el.closest('[data-bs-table="new"]'))) continue;
    const link = el.closest('a');
    while (el !== root && !blockTag.test(el.tagName) && el.parentElement) el = el.parentElement;
    const b = blocks.get(el) || { el, size: 0, links: 0, shown: 0 };
    b.size += t.length;
    if (link) b.links += t.length;
    else if (seen.includes(t)) b.shown += t.length;
    blocks.set(el, b);
  }
  const all = [...blocks.values()];
  const isProse = (b) => b.size >= 60 && b.links * 2 <= b.size;
  const own = all.reduce((n, b) => n + (isProse(b) ? b.size - b.links : b.shown), 0);
  // Menus before the article: boxes made of links that come before the first paragraph, outside the smallest
  // element that holds nearly all the paragraphs.
  const drop = new Set();
  // The rows of a table with names of columns (which are often links) are not a menu.
  const inTable = (el) => [...(el.parentElement?.closest('table')?.rows || [])].some((tr) => [...tr.cells].some((c) => c.tagName === 'TH'));
  const prose = all.filter(isProse);
  const total = prose.reduce((n, b) => n + b.size, 0);
  if (total >= 500) {
    const inside = new Map(), size = new Map(), links = new Map();
    const add = (map, el, n) => { for (let e = el; e; e = e.parentElement) map.set(e, (map.get(e) || 0) + n); };
    for (const b of all) { add(size, b.el, b.size); add(links, b.el, b.links); }
    for (const b of prose) add(inside, b.el, b.size);
    let box = root;
    for (let next = box; next;) { box = next; next = [...box.children].find((c) => (inside.get(c) || 0) >= total * 0.95); }
    for (let e = box; e !== root && e.parentElement; e = e.parentElement) {
      for (let p = e.previousElementSibling; p; p = p.previousElementSibling) {
        const n = size.get(p) || 0;
        if (n >= 100 && !inside.get(p) && !p.querySelector('[data-bs-table]') && !inTable(p) && (links.get(p) || 0) >= n * 0.7) drop.add(p);
      }
    }
  }
  // Breaks are marked first and written at the end, so that two blocks in a row do not add up to an empty line:
  // \\x01 new line, \\x02 empty line, \\x03 <br>, \\x04 next column. Code keeps its spaces and line breaks.
  const code = [];
  const out = [];
  // Tables: one line per row, and every value in its column, also after an empty cell or one that spans more columns or
  // rows. Columns without any text are left out. The lines of a short cell are divided by " / "; a long cell, or one that is
  // alone in its row, keeps them.
  const cellText = (cell) => {
    if (drop.has(cell)) return '';
    const start = out.length;
    cell.childNodes.forEach(walk);
    return out.splice(start).join('').replace(/^[\\s\\x01-\\x03]+|[\\s\\x01-\\x03]+$/g, '');
  };
  const oneLine = (t) => (t.length > 300 || [...t.matchAll(/\\0(\\d+)\\0/g)].some((m) => code[m[1]].includes('\\n')) ? t
    : t.replace(/[\\s\\x01-\\x03]+/g, (m) => (/[\\x01-\\x03]/.test(m) ? ' / ' : ' ')));
  const tableOf = (tr) => tr.closest('table') || root; // Readability can return rows without their table
  const tables = new Map();
  const rowsOf = (table) => {
    if (tables.has(table)) return tables.get(table);
    const lines = new Map();
    tables.set(table, lines);
    const rows = [...table.querySelectorAll('tr')].filter((tr) => tableOf(tr) === table);
    const cells = rows.map((tr) => [...tr.children].filter((c) => /^T[DH]$/.test(c.tagName)));
    // A table that only gives the page its layout: it holds other tables, or most of its text is in one cell.
    const sizes = cells.flat().map((c) => (c.querySelector('table') ? Infinity : flat(c.textContent).length));
    const most = sizes.reduce((a, b) => Math.max(a, b), 0);
    if (most > 1000 && most * 2 >= sizes.reduce((a, b) => a + b, 0)) return lines;
    let taken = []; // for each column, the rows still covered by a cell above
    const grid = cells.map((list, i) => {
      if (rows[i].parentElement !== rows[i - 1]?.parentElement) taken = [];
      let col = 0;
      const line = list.map((cell) => {
        while (taken[col] > 0) col++;
        const at = { col, wide: cell.colSpan || 1, text: cellText(cell) };
        for (; col < at.col + at.wide; col++) taken[col] = cell.rowSpan || Infinity;
        return at;
      });
      taken = taken.map((n) => n - 1);
      return line.filter((c) => c.text);
    });
    // Without their table, the row with the names of the columns can be elsewhere: every column stays.
    const alone = table === root && root.tagName !== 'TABLE';
    const columns = new Set(grid.flatMap((line) => line.flatMap((c) => (alone ? Array.from({ length: c.col + c.wide }, (_, i) => i) : c.wide === 1 ? [c.col] : []))));
    for (const c of grid.flat().filter((c) => c.wide > 1)) {
      const own = Array.from({ length: c.wide }, (_, i) => c.col + i).find((n) => columns.has(n));
      if (own === undefined) columns.add(c.col); else c.col = own;
    }
    const place = new Map([...columns].sort((a, b) => a - b).map((n, i) => [n, i]));
    grid.forEach((line, i) => {
      const values = [];
      for (const c of line) values[place.get(c.col)] = [values[place.get(c.col)], line.length > 1 ? oneLine(c.text) : c.text].filter(Boolean).join(' ');
      if (cells[i].length) lines.set(rows[i], Array.from(values, (v) => v || '').join('\\x04'));
    });
    return lines;
  };
  const walk = (node) => {
    if (node.nodeType === 3) { out.push(node.data.replace(/\\s+/g, ' ')); return; }
    if (node.nodeType !== 1 || drop.has(node) || skipped.test(node.tagName)) return;
    const tag = node.tagName;
    if (tag === 'BR') { out.push('\\x03'); return; }
    const row = tag === 'TR' ? rowsOf(tableOf(node)).get(node) : undefined;
    if (row !== undefined) { out.push('\\x01' + row + '\\x01'); return; }
    const edge = spaced.test(tag) ? '\\x02' : blockTag.test(tag) ? '\\x01' : '';
    if (tag === 'PRE' || (tag === 'CODE' && node.textContent.trim().includes('\\n'))) {
      const copy = node.cloneNode(true);
      copy.querySelectorAll('br').forEach((br) => br.replaceWith('\\n'));
      code.push(copy.textContent.replace(/^\\s*\\n|\\s+$/g, ''));
      out.push('\\x02\\0' + (code.length - 1) + '\\0\\x02');
      return;
    }
    out.push(edge);
    node.childNodes.forEach(walk);
    out.push(tag === 'TD' || tag === 'TH' ? '\\t' : edge);
  };
  walk(root);
  const text = out.join('').replace(/[ \\t\\x01-\\x03]+/g, (m) => (/\\x02|\\x03[^\\x03]*\\x03/.test(m) ? '\\n\\n' : /[\\x01\\x03]/.test(m) ? '\\n' : m.includes('\\t') ? '\\t' : ' ')).trim()
    .replace(/\\x04/g, '\\t')
    .replace(/\\0(\\d+)\\0/g, (m, i) => code[i]);
  return { text, own };
})`;

// Readability can leave out a whole table of data and say nothing: a name such as "sticky-header" is enough to take it for
// the header of the page, and a table in a box of its own, beside the one with the paragraphs, is not in the block it picks.
// When only the body of a table was picked, the names of the columns are lost. This function puts these tables back in the
// element that Readability returned, where they were in the page, with the title just above them, and returns that element.
// Only tables of data that the page shows: not the ones used for the layout, calendars, tables of links, and those in the
// parts that are not the article (navigation, sidebars, footer...), unless Readability itself kept something of them.
// A table put back has data-bs-table: "new", or "rows" when Readability had kept some of its rows. Its title has data-bs-title.
export const RESTORE_TABLES_FN = `((content) => {
  try {
    const marks = content ? [...content.querySelectorAll('[data-bs-n]')].map((el) => ({ el, n: +el.getAttribute('data-bs-n') })) : [];
    if (!marks.length) return content;
    const flat = (t) => (t || '').replace(/\\s+/g, '');
    const visible = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
    const live = document.querySelectorAll('body *');
    const at = new Map();
    live.forEach((el, i) => at.set(el, i));
    const kept = new Set(marks.map((m) => m.n));
    const controls = 'select, textarea, input, datalist, script, style, template, noscript';
    const say = (el) => {
      if (!el.querySelector(controls)) return flat(el.textContent);
      const copy = el.cloneNode(true);
      copy.querySelectorAll(controls).forEach((x) => x.remove());
      return flat(copy.textContent);
    };
    const sum = (list) => list.reduce((a, b) => a + b, 0);
    const isData = (table) => {
      if (/^(presentation|none)$/.test(table.getAttribute('role') || '') || table.querySelector('table')) return false;
      const rows = [...table.rows].map((tr) => [...tr.cells].map((el) => ({ el, size: say(el).length })).filter((c) => c.size)).filter((r) => r.length > 1);
      if (rows.length < 2) return false;
      const head = (r) => r.every((c) => c.el.tagName === 'TH') || r[0].el.closest('thead');
      const header = rows.slice(0, 3).some(head);
      const cells = rows.filter((r) => !head(r)).flat();
      if (!cells.length || (!header && rows.length < 3)) return false;
      for (const c of cells) c.links = sum([...c.el.querySelectorAll('a')].map((a) => flat(a.textContent).length));
      const size = sum(cells.map((c) => c.size)), most = cells.reduce((n, c) => Math.max(n, c.size), 0);
      if (most > 1000 && most * 2 >= size) return false;
      const wide = rows.reduce((n, r) => Math.max(n, r.length), 0);
      if ((wide === 7 || wide === 8) && cells.filter((c) => /^\\d{1,2}$/.test(say(c.el))).length >= cells.length * 0.8) return false;
      return header || (sum(cells.map((c) => c.links)) < size * 0.7 && cells.filter((c) => c.links * 2 <= c.size).length * 3 >= cells.length);
    };
    const apartTags = ${APART_TAGS}.replace('form, button, select, ', '');
    const apartNames = ${APART_NAMES};
    // "no-footer", "has-sidebar", "table--with-menu" say what is around the element or missing from it, not what it is, and the
    // footer in the name of a table is its own.
    const nameOf = (el, table) => {
      const name = (el.id + ' ' + (el.getAttribute('class') || '')).replace(/(^|[\\s_-])(no|not|non|with|without|has|hide|show)([-_]|(?=[A-Z]))[\\w-]*/g, ' ');
      return el === table ? name.replace(/footer/gi, '') : name;
    };
    let banners = null;
    let around = null; // the elements of the page around something that Readability kept
    const isApart = (el) => {
      banners ||= ${FIND_BANNERS};
      if (!around) {
        around = new Set();
        for (const n of kept) for (let e = live[n]; e && !around.has(e); e = e.parentElement) around.add(e);
      }
      if (banners.some((b) => b.el.contains(el))) return true;
      for (let e = el; e && e !== document.body && !around.has(e); e = e.parentElement) {
        if (e.matches(apartTags) || apartNames.test(nameOf(e, el))) return true;
      }
      return false;
    };
    // A copy without what the cells do not show (values used only to sort, notes, form fields). A hidden cell stays, empty,
    // so that the next ones do not move. The rows of a collapsed table stay.
    const copyOf = (table) => {
      const copy = table.cloneNode(true);
      const to = copy.querySelectorAll('*');
      table.querySelectorAll('*').forEach((el, i) => {
        if (/^(TR|TBODY|THEAD|TFOOT|CAPTION|COL|COLGROUP)$/.test(el.tagName)) return;
        const cell = /^T[DH]$/.test(el.tagName);
        const style = getComputedStyle(el);
        const hidden = style.display === 'none' || style.visibility === 'hidden';
        if (cell && hidden) to[i].textContent = '';
        else if (!cell && (hidden || el.getAttribute('aria-hidden') === 'true' || el.matches(controls))) to[i].remove();
      });
      return copy;
    };
    let have = null;
    const read = (t) => (have ||= flat(content.textContent)).includes(t);
    for (const table of document.querySelectorAll('body table')) {
      const k = at.get(table);
      if (kept.has(k) || !visible(table) || !isData(table)) continue;
      const end = k + table.querySelectorAll('*').length;
      const rows = [...table.rows].filter((tr) => flat(tr.textContent));
      const parts = marks.filter((m) => m.n > k && m.n <= end);
      const missing = rows.filter((tr) => !kept.has(at.get(tr)) && !read(flat(tr.textContent)));
      if (parts.length) {
        // Some rows are there without their table.
        if (!missing.length || !parts.some((m) => live[m.n].tagName === 'TR')) continue;
        const tops = parts.filter((m) => !parts.some((o) => o !== m && o.el.contains(m.el)));
        const copy = copyOf(table);
        copy.setAttribute('data-bs-table', 'rows');
        copy.setAttribute('data-bs-n', k);
        tops[0].el.replaceWith(copy);
        tops.slice(1).forEach((m) => m.el.remove());
        for (const m of parts) marks.splice(marks.indexOf(m), 1);
        marks.push({ el: copy, n: k });
        have = null;
        continue;
      }
      if (missing.length * 5 <= rows.length || isApart(table)) continue;
      const above = new Set();
      for (let e = table.parentElement; e; e = e.parentElement) above.add(at.get(e));
      let last = null, box = null; // the last element before the table, and the smallest one that held it
      for (const m of marks) {
        if (m.n > k) continue;
        if (above.has(m.n)) { if (!box || m.n > box.n) box = m; } else if (!last || m.n > last.n) last = m;
      }
      const added = [];
      const start = Math.max(last ? last.n : -1, box ? box.n : -1);
      const title = [...document.querySelectorAll('h2, h3, h4, h5, h6')].filter((h) => at.get(h) > start && at.get(h) < k && visible(h)).pop();
      if (title && !read(flat(title.textContent)) && !isApart(title)) {
        added.push(title.cloneNode(true));
        added[0].setAttribute('data-bs-title', '');
        marks.push({ el: added[0], n: at.get(title) });
      }
      const copy = copyOf(table);
      copy.setAttribute('data-bs-table', 'new');
      added.push(copy);
      const later = (el) => [el, ...el.querySelectorAll('[data-bs-n]')].some((x) => x.hasAttribute('data-bs-n') && +x.getAttribute('data-bs-n') > k);
      if (last && last.n === start) {
        let spot = last.el;
        for (let up = spot.parentElement; up && up !== content && !(up.hasAttribute('data-bs-n') && above.has(+up.getAttribute('data-bs-n'))) && !later(up); up = spot.parentElement) spot = up;
        spot.after(...added);
      } else {
        const to = box ? box.el : content.firstElementChild || content;
        to.insertBefore(copy, [...to.children].find(later) || null);
        if (added.length > 1) copy.before(added[0]);
      }
      added.forEach((el, i) => el.setAttribute('data-bs-n', i < added.length - 1 ? at.get(title) : k));
      marks.push({ el: copy, n: k });
      have = null;
    }
  } catch (e) {}
  return content;
})`;

// Readability keeps the block with the highest score and drops the ones beside it: sections of a manual, parts
// of an article split by ads, code samples. Nothing in its result says so. This function takes the element
// it returned and looks for the paragraphs of the page that are missing from it. When they matter it returns the
// text of the smallest element that holds them all, otherwise null. The tables that RESTORE_TABLES_FN put back do not
// count as read, and in that text they are written by columns (at its end when it does not have them: they are elsewhere
// in the page, or collapsed).
// Not counted as missing: short or mostly linked texts (menus, lists of titles), what is hidden, the banners,
// and the parts that are not the article (navigation, sidebars, comments, related articles...), unless
// Readability itself kept something of them.
export const FULLER_TEXT_FN = `((article) => {
  try {
    const flat = (t) => (t || '').replace(/\\s+/g, '');
    const tables = [...(article?.querySelectorAll('[data-bs-table]') || [])];
    const own = tables.length ? article.cloneNode(true) : article;
    if (tables.length) own.querySelectorAll('[data-bs-table="new"], [data-bs-title]').forEach((el) => el.remove());
    const kept = flat(own?.textContent);
    if (!kept) return null;
    const inline = /^(A|ABBR|B|BDI|CITE|CODE|DATA|DEL|DFN|EM|FONT|I|INS|KBD|LABEL|MARK|Q|S|SAMP|SMALL|SPAN|STRONG|SUB|SUP|TIME|TT|U|VAR|WBR)$/i;
    const apartTags = ${APART_TAGS};
    const apartNames = ${APART_NAMES};
    const banners = ${FIND_BANNERS};
    const visible = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
    // The paragraphs: the text of each block element, without the blocks inside it.
    const blocks = new Map();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const t = flat(walker.currentNode.data);
      if (!t) continue;
      let el = walker.currentNode.parentElement;
      const link = el.closest('a');
      while (inline.test(el.tagName) && el.parentElement) el = el.parentElement;
      const b = blocks.get(el) || { el, text: '', links: 0, parts: [] };
      b.text += t;
      b.parts.push(t);
      if (link) b.links += t.length;
      blocks.set(el, b);
    }
    // Readability also drops notes and tooltips inside a paragraph: it was read if most of it was.
    // The search starts from the last match, because both texts follow the order of the page.
    let pos = 0;
    const wasKept = (b) => {
      let found = 0, missing = 0;
      for (const t of b.parts) {
        if (t.length < 15 && b.parts.length > 1) continue;
        let i = kept.indexOf(t, pos);
        if (i < 0) i = kept.indexOf(t);
        if (i < 0) missing += t.length; else { found += t.length; pos = i; }
      }
      return found || missing ? found >= missing : kept.includes(b.text);
    };
    let prose = [...blocks.values()].filter((b) => b.text.length >= 60 && b.links * 2 <= b.text.length);
    const holdsKept = new Set();
    for (const b of prose) {
      b.kept = wasKept(b);
      if (b.kept) for (let e = b.el; e; e = e.parentElement) holdsKept.add(e);
    }
    const apart = (el) => {
      if (banners.some((b) => b.el.contains(el))) return true;
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        if (!holdsKept.has(e) && (e.matches(apartTags) || apartNames.test(e.id + ' ' + (e.getAttribute('class') || '')))) return true;
      }
      return false;
    };
    prose = prose.filter((b) => visible(b.el) && (b.kept || !apart(b.el)));
    const sum = (list) => list.reduce((n, b) => n + b.text.length, 0);
    const all = sum(prose), lost = sum(prose.filter((b) => !b.kept));
    if (lost < 150) return null;
    // The smallest element with nearly all the paragraphs.
    const inside = new Map();
    for (const b of prose) for (let e = b.el; e; e = e.parentElement) inside.set(e, (inside.get(e) || 0) + b.text.length);
    let box = document.body;
    for (let next = box; next;) { box = next; next = [...box.children].find((c) => (inside.get(c) || 0) >= all * 0.95); }
    // Menus and page footers inside it are left out like the banners.
    const aside = [...box.querySelectorAll('nav, footer, [role="navigation"], [role="contentinfo"]')].filter((el) => !holdsKept.has(el)).map((el) => ({ el }));
    let text = ${TEXT_OF_FN}(box, [...banners, ...aside]).text;
    let now = flat(text);
    // A few lines missing are not worth a text full of other things.
    if (lost < all * 0.1 && lost * 4 < now.length - kept.length) return null;
    // Collapsed panels and tabs that Readability had read: the rendered text does not show them.
    const hidden = [...blocks.values()].filter((b) => !now.includes(b.text) && kept.includes(b.text) && !visible(b.el));
    if (hidden.length) text += '\\n\\n' + hidden.map((b) => b.el.textContent.replace(/\\s+/g, ' ').trim()).join('\\n');
    now = flat(text);
    // It must really hold more than what Readability had read.
    if (now.length < kept.length + lost / 2) return null;
    const live = tables.length ? document.querySelectorAll('body *') : [];
    for (const table of tables) {
      const byColumns = ${ARTICLE_TEXT_FN}(table).text;
      const shown = (live[table.getAttribute('data-bs-n')]?.innerText || '').trim();
      const i = shown ? text.lastIndexOf(shown) : -1;
      text = i < 0 ? text + '\\n\\n' + byColumns : text.slice(0, i) + '\\n' + byColumns + '\\n' + text.slice(i + shown.length);
    }
    return { text: text.replace(/\\n{3,}/g, '\\n\\n').trim(), lost };
  } catch (e) { return null; }
})`;

// Adds to a text of the page the beginning of the content when it is missing: what is between the main title and the point
// where the text starts (rating, price, author, date, summary). It is often a box of its own, made of short lines, and
// both Readability and FULLER_TEXT_FN leave it out. Nothing is added when the title or that point are not certain, or
// when what is between them is too long to be only the beginning.
// content is the element with the tables put back by RESTORE_TABLES_FN: when the text starts with some of them, its start is
// looked for after them, so that nothing between them and the rest is lost.
export const ADD_LEAD_FN = `((all, content) => {
  try {
    let read = all;
    const back = [...(content?.querySelectorAll('[data-bs-table="new"]') || [])];
    const live = back.length ? document.querySelectorAll('body *') : [];
    const tables = back.map((copy) => ({ copy, el: live[copy.getAttribute('data-bs-n')] }));
    const first = [];
    for (const t of tables) {
      const above = t.copy.previousElementSibling;
      const title = above?.hasAttribute('data-bs-title') ? ${ARTICLE_TEXT_FN}(above).text : '';
      const rest = (read.startsWith(title) ? read.slice(title.length) : read).replace(/^\\n+/, '');
      t.text = ${ARTICLE_TEXT_FN}(t.copy).text;
      if (!t.text || !rest.startsWith(t.text)) break;
      first.push(t);
      read = rest.slice(t.text.length).replace(/^\\n+/, '');
    }
    if (!read) { read = all; first.length = 0; }
    const flat = (t) => (t || '').replace(/\\s+/g, '').toLowerCase();
    const visible = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
    const banners = ${FIND_BANNERS};
    const apartTags = ${APART_TAGS};
    const apartNames = ${APART_NAMES};
    const named = (el) => apartNames.test(el.id + ' ' + (el.getAttribute('class') || ''));
    const isApart = (el) => el.matches(apartTags.replace('header, ', '')) || named(el) || banners.some((b) => b.el === el);
    // The main title: the one that the title of the page repeats, or the only one. Not the name of the site, which is a
    // link to its home page.
    const outside = 'nav, aside, footer, dialog, [role="navigation"], [role="complementary"], [role="contentinfo"], [role="dialog"]';
    const logo = (h) => { const a = h.closest('a') || h.querySelector('a'); return !!a && /^\\/([a-z]{2}([-_][a-z]{2})?\\/?)?$/i.test(a.pathname); };
    const titles = (sel) => [...document.querySelectorAll(sel)].filter((h) => flat(h.innerText).length > 2 && visible(h) && !h.closest(outside) && !logo(h) && !banners.some((b) => b.el.contains(h)));
    const inTitle = (list) => list.filter((h) => flat(document.title).includes(flat(h.innerText))).sort((a, b) => flat(b.innerText).length - flat(a.innerText).length)[0];
    const h1 = titles('h1');
    const title = inTitle(h1) || (h1.length === 1 ? h1[0] : h1.length ? null : inTitle(titles('h2, [role="heading"], [itemprop="name"], [itemprop="headline"]')));
    if (!title) return all;
    // Where the text starts in the page: its first characters are looked for among the texts of the page.
    const nodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode, t = flat(node.data);
      if (t && !node.parentElement.closest('script, style, template, noscript')) nodes.push({ node, t });
    }
    const kept = flat(read);
    const joined = (list) => ({ list, all: list.map((n) => n.t).join('') });
    // The hidden texts can break the sequence: without them only when needed, because it takes longer.
    let every = null, shown = null;
    const sources = [() => (every ||= joined(nodes)), () => (shown ||= joined(nodes.filter((n) => visible(n.node.parentElement))))];
    // When the first line is not found (a word left out in the middle is enough), the next ones are tried.
    let found = null, before = 0;
    for (const line of read.split('\\n').map(flat).filter(Boolean).slice(0, 15)) {
      for (const size of [120, 60, 30]) for (const source of sources) {
        const at = found || kept.length - before < size ? -1 : source().all.indexOf(kept.slice(before, before + size));
        if (at < 0) continue;
        let sum = 0;
        found = { list: source().list, i: source().list.findIndex((n) => (sum += n.t.length) > at) };
      }
      if (found) break;
      before += line.length;
    }
    if (!found) return all;
    // The lines passed over are already in the text: the start is where they begin.
    let start = found.list[found.i].node;
    for (let i = found.i - 1, gap = 0; before && i >= 0 && gap < 100; i--) {
      const { node, t } = found.list[i];
      if (t.length > 3 && kept.slice(0, before).includes(t)) { start = node; gap = 0; } else gap += t.length;
      if (title.contains(node)) break;
    }
    if (title.contains(start) || !(title.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING)) return all;
    // What is between them, without menus, sidebars, buttons and lists of links. The tables put back are written by columns.
    const added = [];
    const hasTable = (n) => tables.some((t) => n.contains(t.el));
    const text = (n) => {
      if (n.nodeType === 3) return n.data.replace(/\\s+/g, ' ').trim();
      const table = tables.find((t) => t.el === n);
      if (table) { if (first.includes(table)) added.push(table); return first.includes(table) ? table.text : ''; }
      if (n.nodeType !== 1 || (isApart(n) && !hasTable(n))) return '';
      const noBox = getComputedStyle(n).display === 'contents'; // not visible by itself, but its children are
      if (!noBox && !visible(n)) return '';
      const inner = noBox || hasTable(n) || [...n.querySelectorAll('*')].some(isApart);
      return inner ? [...n.childNodes].map(text).filter(Boolean).join('\\n') : (n.innerText || '').trim();
    };
    const isLinks = (n) => {
      const size = flat(n.textContent).length;
      return n.nodeType === 1 && size >= 100 && [...n.querySelectorAll('a')].reduce((sum, a) => sum + flat(a.textContent).length, 0) >= size * 0.7;
    };
    const parts = [];
    const add = (n) => { const t = isLinks(n) && !hasTable(n) ? '' : text(n); if (t) parts.push(t); };
    let at = title;
    for (;;) {
      while (!at.nextSibling) at = at.parentNode;
      at = at.nextSibling;
      if (at.contains(start)) break;
      add(at);
    }
    while (at !== start) for (const c of at.childNodes) { if (c.contains(start)) { at = c; break; } add(c); }
    const lead = parts.join('\\n').replace(/\\n{3,}/g, '\\n\\n');
    const size = flat(lead).length - added.reduce((n, t) => n + flat(t.text).length, 0);
    // A few characters are not worth it, unless they are the names of the columns of a table.
    if (!size || (size < 20 && !start.parentElement.closest('tbody')) || size > 3000) return all;
    const others = first.filter((t) => !added.includes(t)).map((t) => t.text + '\\n\\n').join('');
    return title.innerText.trim() + '\\n' + lead + '\\n\\n' + others + read;
  } catch (e) { return all; }
})`;

// A user expression (--expr) wrapped so that DOM elements come back as their text, wherever they are in the
// value (alone, in a list, in an object): a DOM node cannot leave the page ("ref: <Node>" comes out instead), and
// neither can a Set or a Map ("{}"), returned as a list and as an object. Code that is not a single
// expression (statements, top-level await, a syntax error) is returned as given. It is only parsed here,
// never run.
export function domToText(expr) {
  const code = String(expr).replace(/[;\s]+$/, '');
  try { new Function(`return (${code}\n)`); } catch { return expr; }
  return `(() => {
  const seen = new Map();
  const convert = (v) => {
    if (!v || typeof v !== 'object') return v;
    if (v.nodeType === 1) return (v.innerText || v.textContent || '').trim();
    if (v.nodeType === 2 || v.nodeType === 3) return v.nodeValue;
    if (seen.has(v)) return seen.get(v);
    const kind = Object.prototype.toString.call(v).slice(8, -1);
    if (/^(Array|Set|NodeList|HTMLCollection|RadioNodeList|HTMLOptionsCollection)$/.test(kind)) {
      const list = [];
      seen.set(v, list);
      for (const x of Array.from(v)) list.push(convert(x));
      return list;
    }
    if (kind !== 'Map' && (kind !== 'Object' || typeof v.toJSON === 'function')) return v;
    const copy = {};
    seen.set(v, copy);
    for (const [k, x] of kind === 'Map' ? Array.from(v) : Object.entries(v)) copy[convert(k)] = convert(x);
    return copy;
  };
  const v = (${code}\n);
  return v && typeof v.then === 'function' ? v.then(convert) : convert(v);
})()`;
}

// The same expression, with its error returned as { __bsExprError } instead of thrown: Camofox answers a bare
// "500 Internal Server Error" to any exception. Code that does not parse stays as given.
export function withExprError(expr) {
  const code = domToText(expr);
  if (code === expr) {
    // Several statements: the value of the last one is also the value of the try block.
    try { new Function(expr); } catch { return expr; }
    return `try {\n${expr}\n} catch (e) { ({ __bsExprError: String(e) }) }`;
  }
  return `(() => {
  const failed = (e) => ({ __bsExprError: String(e) });
  try {
    const v = ${code};
    return v && typeof v.then === 'function' ? v.then((x) => x, failed) : v;
  } catch (e) { return failed(e); }
})()`;
}

// Page function for XML opened as such: feeds (RSS, Atom), sitemaps, SVG. These documents have no <body>, so
// everything that reads a page fails on them. Returns null when the page is not XML, otherwise { text, title }:
// text is the source, and from then on document.body.innerText holds it too, while the selectors find the XML
// elements (item, entry, loc...). It can be called again on the same page.
// Three cases: Firefox, and Chromium with XML it does not display, have the bare XML document; Chromium shows the
// others in a viewer that keeps the elements in a hidden box; a feed sent as application/rss+xml or atom+xml is
// plain text in Chromium, so its elements are added in a hidden box.
// XML written on one line (or nearly) gets a line break between its tags, so that it can be filtered by line.
// XML with a syntax error gives { malformed: true }: the browser drops what follows the error. When the caller has
// the source from elsewhere it passes it as raw.
export const XML_PAGE_FN = `((raw) => {
  if (document.__bsXml) return document.__bsXml;
  const broken = (doc) => doc.getElementsByTagNameNS('*', 'parsererror').length > 0;
  const inLines = (t) => (t.length / t.split('\\n').length < 1000 ? t
    : t.split(/(<!\\[CDATA\\[[^]*?\\]\\]>|<!--[^]*?-->)/).map((part, i) => (i % 2 ? part : part.replace(/>\\s*</g, '>\\n<'))).join(''));
  const viewer = document.getElementById('webkit-xml-viewer-source-xml');
  const pre = document.contentType === 'text/plain' ? document.querySelector('body > pre:only-child') : null;
  let top = null;
  let text = null;
  if (pre) {
    const source = pre.textContent.trim();
    if (!/^<[?!a-z]/i.test(source)) return null;
    let doc = null;
    try { doc = new DOMParser().parseFromString(source, 'text/xml'); } catch (e) {}
    if (!doc || broken(doc)) return null;
    const box = document.createElement('div');
    box.hidden = true;
    box.append(document.importNode(doc.documentElement, true));
    top = doc.documentElement;
    text = inLines(pre.textContent);
    if (text !== pre.textContent) pre.textContent = text;
    document.body.append(box);
  } else {
    if (!viewer && (document.body || !/[\\/+]xml$/.test(document.contentType))) return null;
    if (!viewer && broken(document)) {
      if (typeof raw !== 'string') return { malformed: true };
      text = raw;
    }
    const root = viewer || document;
    top = viewer ? viewer.firstElementChild : document.documentElement;
    if (text === null) text = [...root.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('\\n').trim();
    text = inLines(text);
    const html = (tag) => document.createElementNS('http://www.w3.org/1999/xhtml', tag);
    const body = html('body');
    body.append(html('pre'));
    body.firstChild.textContent = text;
    Object.defineProperty(document, 'body', { configurable: true, value: body });
  }
  const child = (el, name) => [...(el?.children || [])].find((c) => c.localName === name);
  const title = child(top, 'title') || child(child(top, 'channel'), 'title');
  return (document.__bsXml = { text, title: title ? title.textContent.trim() : '' });
})`;

// Adds to a text the closed tabs and panels of the page (specifications, warranty...) that are not in it. The browser does
// not show them and Readability drops them, but they are content. Only elements that say what they are (role="tabpanel" or
// their name), closed by themselves and not inside a dialog, a menu or another hidden box, and made of text, not links.
export const ADD_PANELS_FN = `((read) => {
  try {
    const flat = (t) => (t || '').replace(/\\s+/g, '');
    const visible = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
    const words = (el) => (el.id + ' ' + (el.getAttribute('class') || '')).replace(/([a-z])([A-Z])/g, '$1-$2');
    const panel = /(^|[-_ ])(tabs?|tabpanels?|panels?|panes?|accordions?|collaps(e|ed|ible))([-_ ]|$)/i;
    const other = /modal|popup|overlay|dialog|drawer|offcanvas|menu|navbar|sidenav|search|login|cart|cookie|consent|share|social|comment|newsletter|tooltip|filter/i;
    const have = flat(read);
    const done = [];
    const out = [];
    for (const el of document.body.querySelectorAll('[role="tabpanel"], [id*="tab" i], [class*="tab" i], [id*="pane" i], [class*="pane" i], [class*="accordion" i], [class*="collaps" i]')) {
      if (done.some((d) => d.contains(el)) || visible(el) || !el.parentElement || !visible(el.parentElement)) continue;
      const name = words(el);
      if (other.test(name) || (el.getAttribute('role') !== 'tabpanel' && !panel.test(name))) continue;
      if (el.closest('nav, aside, footer, header, dialog, form, template, [role="navigation"], [role="complementary"], [role="dialog"], [role="menu"], [aria-modal="true"]')) continue;
      const { text } = ${ARTICLE_TEXT_FN}(el);
      const links = [...el.querySelectorAll('a')].reduce((n, a) => n + flat(a.textContent).length, 0);
      const size = flat(text).length;
      const lost = text.split('\\n').map(flat).filter((l) => l && !have.includes(l)).join('').length;
      if (size < 100 || links * 2 > size || lost * 2 < size) continue;
      done.push(el);
      out.push(text);
    }
    return out.length ? read.trimEnd() + '\\n\\n' + out.join('\\n\\n') : read;
  } catch (e) { return read; }
})`;
