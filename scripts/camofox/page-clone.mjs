// Page expression shared by Camofox and CloakBrowser: a copy of the document without its cookie/consent
// banner, for Readability. A banner can hold more text than the page around it, and Readability then
// returns the banner as if it were the article. The page itself is never modified.
// Removed: the containers of the common consent tools, and the fixed/sticky boxes named after consent
// that talk about it, have something to click and do not contain the page content.
export const CLEAN_CLONE_EXPR = `(() => {
  const clone = document.cloneNode(true);
  try {
    const known = '#onetrust-consent-sdk, #CybotCookiebotDialog, #didomi-host, #usercentrics-root, #iubenda-cs-banner, #cl-consent, #cmpbox, #cmpbox2, #qc-cmp2-container, .qc-cmp2-container, .fc-consent-root, .cky-consent-container, .osano-cm-window, .cmplz-cookiebanner, #BorlabsCookieBox, #tarteaucitronRoot, #axeptio_overlay, #cookiescript_injected, #cookie-law-info-bar, #truste-consent-track, [id^="sp_message_container"]';
    const named = /consent|cookie|gdpr|privacy|(^|[-_ ])cmp([-_ ]|$)/i;
    const words = /cookie|consent|privacy|gdpr|datenschutz|einwillig/i;
    const live = document.querySelectorAll('body *');
    const copy = clone.querySelectorAll('body *');
    if (live.length !== copy.length) return clone;
    const drop = [];
    for (let i = 0; i < live.length; i++) {
      const el = live[i];
      let banner = el.matches(known);
      if (!banner && named.test(el.id + ' ' + (el.getAttribute('class') || ''))) {
        const pos = getComputedStyle(el).position;
        banner = (pos === 'fixed' || pos === 'sticky') && words.test(el.textContent)
          && !!el.querySelector('button, [role="button"], a, input') && !el.querySelector('main, article, h1');
      }
      if (banner) drop.push(copy[i]);
    }
    for (const el of drop) el.remove();
  } catch (e) {}
  return clone;
})()`;
