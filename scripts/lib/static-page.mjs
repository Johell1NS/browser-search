// Reads the HTML of a page without a browser: linkedom builds the document, then the same extraction used in the browsers
// (Readability.js and page-clone.mjs) runs on it. The scripts of the page are never run.
// There is no layout here: what the extraction asks to the browser (rendered text, what is visible) is worked out from the
// tags, the hidden attribute and the inline styles. The style sheets are not known, so this text is used only when the
// page has a real article: see incompleteReason() in direct.mjs.

import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { ADD_LEAD_FN, ADD_PANELS_FN, ARTICLE_TEXT_FN, CLEAN_CLONE_EXPR, FRAMES_FN, FULLER_TEXT_FN, PAGE_TEXT_EXPR, RESTORE_TABLES_FN } from '../camofox/page-clone.mjs';
import { INTERSTITIAL_EXPR } from './interstitial.mjs';

const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|CAPTION|DD|DETAILS|DIALOG|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FOOTER|FORM|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|SUMMARY|TABLE|TBODY|TFOOT|THEAD|TR|UL)$/;
// Never text of the page, for a browser with scripts.
const NO_TEXT = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|HEAD|TITLE|SVG|SELECT|DATALIST|TEXTAREA|IFRAME|OBJECT|AUDIO|VIDEO|CANVAS)$/i;

function hidden(el) {
  const style = el.getAttribute('style') || '';
  return el.hasAttribute('hidden') || el.hasAttribute('popover') || (el.tagName === 'DIALOG' && !el.hasAttribute('open'))
    || /(^|[;\s])(display:\s*none|visibility:\s*hidden)/i.test(style);
}

function visible(el) {
  for (let e = el; e?.nodeType === 1; e = e.parentElement) if (hidden(e) || NO_TEXT.test(e.tagName)) return false;
  return true;
}

// As innerText: a line for each block, a tab between two cells. The text of something hidden is all its text.
function innerText(root) {
  if (!visible(root)) return root.textContent;
  const out = [];
  const walk = (node, pre) => {
    if (node.nodeType === 3) { out.push(pre ? node.data : node.data.replace(/\s+/g, ' ')); return; }
    if (node.nodeType !== 1 || NO_TEXT.test(node.tagName) || hidden(node)) return;
    if (node.tagName === 'BR') { out.push('\n'); return; }
    const edge = /^(P|H[1-6]|UL|OL|TABLE|BLOCKQUOTE|PRE)$/.test(node.tagName) ? '\n\n' : BLOCK.test(node.tagName) ? '\n' : '';
    out.push(edge);
    for (let c = node.firstChild; c; c = c.nextSibling) walk(c, pre || node.tagName === 'PRE');
    out.push(/^T[DH]$/.test(node.tagName) ? '\t' : edge);
  };
  walk(root, false);
  return out.join('').replace(/[ \t]*\n[ \n]*/g, (m) => (m.split('\n').length > 2 ? '\n\n' : '\n')).trim();
}

// linkedom answers wrongly to these two when a text is involved: a loop that looks for it would never end.
function contains(other) {
  for (let n = other; n; n = n.parentNode) if (n === this) return true;
  return false;
}

// 2: the other node comes before, 4: after, 8 and 16: it holds this one, or is inside it.
function compareDocumentPosition(other) {
  if (other === this) return 0;
  const path = (node) => { const list = []; for (let n = node; n; n = n.parentNode) list.unshift(n); return list; };
  const mine = path(this), its = path(other);
  if (mine[0] !== its[0]) return 1;
  let i = 0;
  while (mine[i] && mine[i] === its[i]) i++;
  if (!mine[i]) return 20;
  if (!its[i]) return 10;
  for (let n = mine[i].nextSibling; n; n = n.nextSibling) if (n === its[i]) return 4;
  return 2;
}

const number = (el, name) => { const n = parseInt(el.getAttribute(name), 10); return n >= 0 ? n : 1; };

// What linkedom does not have, or has without the rules of a browser.
function complete(window, url) {
  const getters = {
    innerText() { return innerText(this); },
    rows() { return this.tagName === 'TABLE' ? [...this.querySelectorAll('tr')].filter((tr) => tr.closest('table') === this) : undefined; },
    cells() { return this.tagName === 'TR' ? [...this.children].filter((c) => /^T[DH]$/.test(c.tagName)) : undefined; },
    colSpan() { return number(this, 'colspan') || 1; },
    rowSpan() { return number(this, 'rowspan'); },
    pathname() { const href = this.getAttribute('href'); return href && URL.canParse(href, url) ? new URL(href, url).pathname : ''; },
  };
  const text = Object.getPrototypeOf(window.document.createTextNode(''));
  for (const proto of [text, window.Element.prototype, window.HTMLElement.prototype]) {
    for (const fn of [contains, compareDocumentPosition]) Object.defineProperty(proto, fn.name, { configurable: true, writable: true, value: fn });
  }
  for (const proto of [window.Element.prototype, window.HTMLElement.prototype]) {
    for (const [name, get] of Object.entries(getters)) Object.defineProperty(proto, name, { configurable: true, get });
    Object.defineProperty(proto, 'checkVisibility', { configurable: true, writable: true, value() { return visible(this); } });
    Object.defineProperty(proto, 'getClientRects', { configurable: true, writable: true, value() { return visible(this) ? [{}] : []; } });
    Object.defineProperty(proto, 'getBoundingClientRect', { configurable: true, writable: true, value() { const size = visible(this) && innerText(this) ? 100 : 0; return { width: size, height: size }; } });
  }
}

const styleOf = (el) => {
  const style = el.getAttribute('style') || '';
  return {
    position: /(?:^|[;\s])position:\s*([a-z]+)/i.exec(style)?.[1].toLowerCase() || 'static',
    display: /(?:^|[;\s])display:\s*([a-z-]+)/i.exec(style)?.[1].toLowerCase() || (hidden(el) ? 'none' : 'block'),
    visibility: /(?:^|[;\s])visibility:\s*([a-z]+)/i.exec(style)?.[1].toLowerCase() || 'visible',
  };
};

// The same steps as readability() in camofox-client.mjs. own: how much of the article says something (see ARTICLE_TEXT_FN);
// 0 when there is no article.
let extract = null;
function extractor() {
  const readability = readFileSync(new URL('../camofox/Readability.js', import.meta.url), 'utf8');
  return new Function('document', 'window', 'location', 'NodeFilter', 'Node', 'getComputedStyle', `${readability};
    const between = ${INTERSTITIAL_EXPR};
    if (between) return { interstitial: between };
    const a = new Readability(${CLEAN_CLONE_EXPR}, { serializer: (el) => el }).parse();
    const article = a?.content ? ${ARTICLE_TEXT_FN}(${RESTORE_TABLES_FN}(a.content)) : null;
    const whole = ${PAGE_TEXT_EXPR}.text;
    const pageChars = whole.replace(/\\s+/g, ' ').trim().length;
    const fuller = ${FULLER_TEXT_FN}(a?.content);
    const text = fuller?.text || article?.text;
    return { text: text ? ${ADD_PANELS_FN}(${ADD_LEAD_FN}(text, a.content)) : '', own: text ? article?.own || 0 : 0, pageChars, whole,
      title: a?.title || '', publishedTime: a?.publishedTime || null, byline: a?.byline || null };`);
}

// Seconds after which the page opens another one (<meta http-equiv="refresh">), or null.
function refreshAfter(document) {
  for (const meta of document.querySelectorAll('meta[http-equiv]')) {
    const m = /^refresh$/i.test(meta.getAttribute('http-equiv')) && !meta.closest('noscript') && /^\s*(\d+)[^;,]*[;,]\s*url\s*=/i.exec(meta.getAttribute('content') || '');
    if (m) return Number(m[1]);
  }
  return null;
}

// The box where a script draws the page, still empty: "#root", or the name of the element, or null.
function emptyBox(document) {
  const el = [...document.querySelectorAll('main, [role="main"], #root, #app, #__next, #__nuxt')].find((x) => !x.firstElementChild && !x.textContent.trim());
  return el ? (el.id ? `#${el.id}` : `<${el.localName}>`) : null;
}

// A table whose rows in the HTML are not its rows: some are missing (the page draws only those in view), or one is there only
// to know how wide the columns are (see virtual-table.mjs).
function partialTable(document) {
  return [...document.querySelectorAll('[aria-rowcount]')].some((el) => Number(el.getAttribute('aria-rowcount')) > el.querySelectorAll('tr, [role="row"]').length)
    || [...document.querySelectorAll('table tbody[aria-hidden="true"], table tr[aria-hidden="true"]')].some((el) => el.textContent.trim());
}

// [width, height] of a frame as its tag says, or null when it is not shown. Without numbers it can be of any size.
function frameSize(el) {
  if (hidden(el) || (el.parentElement && !visible(el.parentElement))) return null;
  const style = el.getAttribute('style') || '';
  const side = (name, other) => {
    const value = new RegExp(`(?:^|[;\\s])${name}:\\s*([^;]+)`, 'i').exec(style)?.[1] || el.getAttribute(name) || '';
    return /^\s*[\d.]+\s*(px)?\s*$/.test(value) ? parseFloat(value) : other;
  };
  return [side('width', 600), side('height', 150)];
}

const framesOf = new Function('document', 'size', 'base', `return ${FRAMES_FN}(size, base);`);

// A box that asks for a choice on cookies, as in EMBEDDED_TEXT_EXPR.
function isConsent(document, text) {
  return /cookie|consen[st]|privacy|gdpr|datenschutz|einwillig/i.test(text.slice(0, 300)) && text.length <= 6000 && !!document.querySelector('button, [role="button"], input');
}

// frame: the page is a frame of another one. Then "whole" is all its text, and "consent" says that it is only a cookie box.
export function readHtml(html, url, { frame = false } = {}) {
  // The <body> tag is optional in HTML, but linkedom wants it.
  const head = /<body[\s>]/i.test(html) ? null : /<\/head\s*>/i.exec(html);
  const window = parseHTML(head ? `${html.slice(0, head.index + head[0].length)}<body>${html.slice(head.index + head[0].length)}` : html);
  const { document } = window;
  complete(window, url);
  Object.defineProperty(document, 'contentType', { configurable: true, value: 'text/html' });
  const refresh = refreshAfter(document);
  if (refresh !== null && refresh <= 10) return { refresh };
  const empty = emptyBox(document); // before the extraction, that can change the page
  const partial = partialTable(document);
  const href = document.querySelector('base[href]')?.getAttribute('href');
  const frames = frame ? [] : framesOf(document, frameSize, href && URL.canParse(href, url) ? new URL(href, url).href : url);
  const consent = frame && isConsent(document, innerText(document.body));
  extract ||= extractor();
  const { whole, ...page } = extract(document, window, new URL(url), { SHOW_TEXT: 4 }, { DOCUMENT_POSITION_FOLLOWING: 4 }, styleOf);
  return { empty, partial, ...page, ...(frames.length ? { frames } : {}), ...(frame ? { whole, consent } : {}) };
}
