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

// A copy of the document without the banners, for Readability.
export const CLEAN_CLONE_EXPR = `(() => {
  const clone = document.cloneNode(true);
  try {
    const copy = clone.querySelectorAll('body *');
    if (copy.length === document.querySelectorAll('body *').length) {
      for (const b of ${FIND_BANNERS}) copy[b.index].remove();
    }
  } catch (e) {}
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

// Readability keeps the block with the highest score and drops the ones beside it: sections of a manual, parts
// of an article split by ads, code samples. Nothing in its result says so. This function takes the text it
// returned and looks for the paragraphs of the page that are missing from it. When they matter it returns the
// text of the smallest element that holds them all, otherwise null.
// Not counted as missing: short or mostly linked texts (menus, lists of titles), what is hidden, the banners,
// and the parts that are not the article (navigation, sidebars, comments, related articles...), unless
// Readability itself kept something of them.
export const FULLER_TEXT_FN = `((article) => {
  try {
    const flat = (t) => (t || '').replace(/\\s+/g, '');
    const kept = flat(article);
    if (!kept) return null;
    const inline = /^(A|ABBR|B|BDI|CITE|CODE|DATA|DEL|DFN|EM|FONT|I|INS|KBD|LABEL|MARK|Q|S|SAMP|SMALL|SPAN|STRONG|SUB|SUP|TIME|TT|U|VAR|WBR)$/i;
    const apartTags = 'nav, aside, footer, header, dialog, form, button, select, noscript, script, style, template, [role="navigation"], [role="complementary"], [role="banner"], [role="contentinfo"], [role="dialog"], [aria-hidden="true"]';
    const apartNames = /comment|related|recommend|promo|newsletter|subscribe|sponsor|sidebar|share|social|outbrain|taboola|cookie|consent|gdpr|advert|breadcrumb|feedback|footer|(^|[-_ ])(ads?|menu|toc|tags?)([-_ ]|$)/i;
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
    return { text: text.replace(/\\n{3,}/g, '\\n\\n').trim(), lost };
  } catch (e) { return null; }
})`;

// A user expression (--expr) wrapped so that DOM elements come back as their text, alone or in a list:
// a DOM node cannot leave the page (Camofox returns "ref: <Node>" for it). Code that is not a single
// expression (statements, top-level await, a syntax error) is returned as given. It is only parsed here,
// never run.
export function domToText(expr) {
  const code = String(expr).replace(/[;\s]+$/, '');
  try { new Function(`return (${code}\n)`); } catch { return expr; }
  return `(() => {
  const text = (n) => (n && n.nodeType === 1 ? (n.innerText || n.textContent || '').trim() : n);
  const convert = (v) => {
    if (!v || typeof v !== 'object') return v;
    if (v.nodeType === 1) return text(v);
    if (Array.isArray(v) || /NodeList|HTMLCollection/.test(Object.prototype.toString.call(v))) return Array.from(v, text);
    return v;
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

// The text of the article found by Readability (its element, not its textContent, which keeps the layout of
// the HTML source: thousands of spaces and empty lines, and words of different blocks stuck together).
// Returns { text, own }. own is how much of it says something: text outside links that is visible on the page
// or long enough to be a paragraph (a closed panel). Menus, lists of tags and hidden boxes do not count, so a
// low value means that Readability picked the wrong block.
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
    if (!t || !el || skipped.test(el.tagName)) continue;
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
        if (n >= 100 && !inside.get(p) && (links.get(p) || 0) >= n * 0.7) drop.add(p);
      }
    }
  }
  // Breaks are marked first and written at the end, so that two blocks in a row do not add up to an empty line:
  // \\x01 new line, \\x02 empty line, \\x03 <br>. Code keeps its spaces and line breaks.
  const code = [];
  const out = [];
  const walk = (node) => {
    if (node.nodeType === 3) { out.push(node.data.replace(/\\s+/g, ' ')); return; }
    if (node.nodeType !== 1 || drop.has(node) || skipped.test(node.tagName)) return;
    const tag = node.tagName;
    if (tag === 'BR') { out.push('\\x03'); return; }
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
    .replace(/\\0(\\d+)\\0/g, (m, i) => code[i]);
  return { text, own };
})`;
