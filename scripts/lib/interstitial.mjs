// Pages shown in place of the requested one, with HTTP 200 and enough text to look like real content.
// Shared by Camofox and CloakBrowser. They are recognized from the structure of the page, never from its
// words, so the language does not matter and an article that talks about them is not mistaken for one.
//   anubis          "Making sure you're not a bot!": the browser computes a proof of work, then the site opens
//                   the real page by itself. It only takes time (seconds, more on slow computers).
//   google-consent  the cookie page of YouTube and Google (consent.youtube.com): the real page opens after a
//                   choice. The skill always refuses the optional cookies ("Reject all").
//   google-box      the same choice as a box over the pages of www.google.com, refused in the same way.
//   blank           an empty page with only scripts, which then load the real one or draw it: Google Search
//                   does it on the first visit. A screenshot taken at once is a white image.

export const INTERSTITIALS = {
  anubis: 'the Anubis verification page (proof of work) was still running, the real page did not open',
  'google-consent': 'only the cookie/consent page of Google/YouTube was read, not the page',
};

// These two do not replace the content: when they stay, the page can still be read, but a screenshot shows them.
export const INCOMPLETE = {
  'google-box': 'the cookie box of Google was still open over the page',
  blank: 'the page was still empty, nothing to see on it',
};

// An empty page usually fills up within a second or two; one that is really empty must not cost the whole wait.
const BLANK_MS = 8000;

export function interstitialReason(type) {
  return type ? (INTERSTITIALS[type] || `intermediate page (${type}), not the content`) : null;
}

// Page expression: the name of the intermediate page, or null. The three Anubis cases are the original
// program, its phpBB version, and the "Loading..." page the phpBB version shows first.
export const INTERSTITIAL_EXPR = `(() => {
  if (/^consent\\.(youtube|google)\\.[a-z.]+$/.test(location.hostname)) return 'google-consent';
  if (document.querySelector('script#anubis_challenge, script#anubis_version')) return 'anubis';
  if (/\\/anubis\\/api\\/make_challenge$/.test(location.pathname)) return 'anubis';
  if ([...document.querySelectorAll('noscript')].some((n) => /\\/anubis\\/pages\\/nojs/.test(n.textContent))) return 'anubis';
  if (/^(www\\.)?google\\.[a-z.]+$/.test(location.hostname) && document.querySelector('button#W0wltc')?.getClientRects().length) return 'google-box';
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  if (document.contentType === 'text/html' && document.body?.localName === 'body' && document.querySelector('script')
    && !document.body.innerText.trim() && ![...document.body.querySelectorAll('*')].some(seen)) return 'blank';
  return null;
})()`;

// Page expression: presses "Reject all" in the Google box, or sends the "Reject all" form of the Google consent
// page (set_eom is true only in that one). Both are the same in every language. Returns false when neither is there.
export const REJECT_CONSENT_EXPR = `(() => {
  const button = document.querySelector('button#W0wltc');
  if (button) { button.click(); return true; }
  const form = [...document.forms].find((f) => f.querySelector('input[name="set_eom"]')?.value === 'true');
  if (!form) return false;
  HTMLFormElement.prototype.submit.call(form);
  return true;
})()`;

// Page expression: HTTP status of the page now open (0 when the browser does not tell).
export const PAGE_STATUS_EXPR = "performance.getEntriesByType('navigation')[0]?.responseStatus || 0";

// Waits for the real page. evaluate(expression) runs in the page and returns its value; settle() waits until
// the page stops changing. Returns { type, passed, httpStatus }, or null when there was nothing to pass:
// a normal page costs one short evaluation.
export async function passInterstitial(evaluate, settle, maxMs) {
  // undefined: the page could not answer, usually because it is changing.
  const look = () => evaluate(INTERSTITIAL_EXPR).then((v) => v ?? null, () => undefined);
  const start = Date.now();
  const type = await look();
  if (!type) return null;
  let now = type;
  let sent = null;
  let blankSince = null;
  while (Date.now() - start < maxMs) {
    if (now !== 'blank') blankSince = null;
    else if (Date.now() - (blankSince ??= Date.now()) >= BLANK_MS) break;
    if (/^google-/.test(now || '') && sent !== now && (await evaluate(REJECT_CONSENT_EXPR).catch(() => false)) === true) sent = now;
    await new Promise((r) => setTimeout(r, 400));
    now = await look();
    if (now !== null) continue;
    // One page can lead to another one: it is passed only if the page is still the real one once settled.
    await settle();
    now = await look();
    if (now === null) {
      const status = await evaluate(PAGE_STATUS_EXPR).catch(() => 0);
      return { type, passed: true, httpStatus: status > 0 ? status : null };
    }
  }
  return { type: now || type, passed: false, httpStatus: null };
}
