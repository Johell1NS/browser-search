// Page expressions shared by Camofox and CloakBrowser that leave out the cookie/consent banner.
// A banner can hold more text than the page around it, and Readability then returns the banner as if it
// were the article. The page itself is never modified.
// Banners: the containers of the common consent tools, and the fixed/sticky boxes named after consent
// that talk about it, have something to click and do not contain the page content.
const FIND_BANNERS = `(() => {
  const known = '#onetrust-consent-sdk, #CybotCookiebotDialog, #didomi-host, #usercentrics-root, #iubenda-cs-banner, #cl-consent, #cmpbox, #cmpbox2, #qc-cmp2-container, .qc-cmp2-container, .fc-consent-root, .cky-consent-container, .osano-cm-window, .cmplz-cookiebanner, #BorlabsCookieBox, #tarteaucitronRoot, #axeptio_overlay, #cookiescript_injected, #cookie-law-info-bar, #truste-consent-track, [id^="sp_message_container"]';
  const named = /consent|cookie|gdpr|privacy|(^|[-_ ])cmp([-_ ]|$)/i;
  const words = /cookie|consent|privacy|gdpr|datenschutz|einwillig/i;
  const found = [];
  document.querySelectorAll('body *').forEach((el, index) => {
    if (found.some((b) => b.el.contains(el))) return;
    let banner = el.matches(known);
    if (!banner && named.test(el.id + ' ' + (el.getAttribute('class') || ''))) {
      const pos = getComputedStyle(el).position;
      banner = (pos === 'fixed' || pos === 'sticky') && words.test(el.textContent)
        && !!el.querySelector('button, [role="button"], a, input') && !el.querySelector('main, article, h1');
    }
    if (banner) found.push({ el, index });
  });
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

// The rendered text of the page without the text of the banners: { text, banner: true when one was left out }.
// Very short banner texts are kept: the same words could be somewhere else in the page.
export const PAGE_TEXT_EXPR = `(() => {
  let text = document.body ? document.body.innerText : '';
  let banner = false;
  try {
    for (const b of ${FIND_BANNERS}) {
      const t = (b.el.innerText || '').trim();
      const i = t.length < 40 ? -1 : text.lastIndexOf(t);
      if (i >= 0) { text = text.slice(0, i) + text.slice(i + t.length); banner = true; }
    }
  } catch (e) {}
  return { text, banner };
})()`;
