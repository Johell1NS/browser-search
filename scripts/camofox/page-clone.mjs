// Page expressions shared by Camofox and CloakBrowser: text without the cookie/consent banner, and --expr.
// A banner can hold more text than the page around it, and Readability then returns the banner as if it
// were the article. The page itself is never modified.
// Banners: the containers of the common consent tools, and other boxes only when everything says so
// (named after consent, fixed/sticky, consent mentioned in the opening words, something to click, not too
// long, no page content inside). When in doubt nothing is removed: a banner left in the text is a
// nuisance, page content removed by mistake is a loss.
const FIND_BANNERS = `(() => {
  const known = '#onetrust-consent-sdk, #CybotCookiebotDialog, #didomi-host, #usercentrics-root, #iubenda-cs-banner, #cl-consent, #cmpbox, #cmpbox2, #qc-cmp2-container, .qc-cmp2-container, .fc-consent-root, .cky-consent-container, .osano-cm-window, .cmplz-cookiebanner, #BorlabsCookieBox, #tarteaucitronRoot, #axeptio_overlay, #cookiescript_injected, #cookie-law-info-bar, #truste-consent-track, [id^="sp_message_container"]';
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

// The rendered text of the page without the text of the banners: { text, banner }, banner being the text left out.
// Very short banner texts are kept: the same words could be somewhere else in the page.
export const PAGE_TEXT_EXPR = `(() => {
  let text = document.body ? document.body.innerText : '';
  let banner = '';
  try {
    for (const b of ${FIND_BANNERS}) {
      const t = (b.el.innerText || '').trim();
      const i = t.length < 40 ? -1 : text.lastIndexOf(t);
      if (i >= 0) { text = text.slice(0, i) + text.slice(i + t.length); banner += t + '\\n'; }
    }
  } catch (e) {}
  return { text, banner };
})()`;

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
