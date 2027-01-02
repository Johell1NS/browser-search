// A page can show a text and then replace it: it waits for the answer of its site, or it computes, and in the meantime
// nothing changes on it. It is ready when for a while it has given no sign of work. Shared by Camofox and CloakBrowser:
// the signs are only read, nothing is changed in the page that an anti-bot could notice.
//   new data    a request of its scripts has just ended
//   slow answer the page was busy computing
//   changes     its text or its elements grew or shrank by more than 2% (live pages change by a few characters forever)
// A request still open cannot be seen: with an answer slower than CALM_MS, on a page that does nothing else, the wait ends.

export const CALM_MAX_MS = 10000;
const CALM_MS = 1000;
const SLOW_MS = 300;
// What the page did before the first look is not known, and a short look can fall between two pieces of work.
const LOOK_MS = 600;
// New data alone, with no change on the page, are the requests that some pages send forever.
const DATA_ONLY_MS = 4000;
// Short, or a page that computes in pieces would seem to answer in time: a look comes late only by what is left of a piece.
const STEP_MS = 100;

// Page expression. open and data: ms since the page was opened and since the last data came (null: none). null when the
// page cannot change: not HTML, or without scripts.
export const CALM_EXPR = `(() => {
  if (!/html/.test(document.contentType) || !document.scripts.length) return null;
  const now = performance.now();
  const ends = performance.getEntriesByType('resource').filter((e) => /^(fetch|xmlhttprequest)$/.test(e.initiatorType)).map((e) => e.responseEnd);
  try { performance.setResourceTimingBufferSize(5000); } catch {}
  return {
    open: now - (performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd || 0),
    data: ends.length ? now - ends.reduce((a, b) => Math.max(a, b)) : null,
    chars: (document.body?.innerText || '').length,
    elements: document.querySelectorAll('*').length,
  };
})()`;

// evaluate(expression) runs in the page and returns its value. Returns true when the page is calm, false when after maxMs
// its content was still changing.
export async function waitForCalm(evaluate, maxMs = CALM_MAX_MS) {
  const start = Date.now();
  const moved = (a, b) => Math.abs(a - b) > Math.max(a, b) * 0.02;
  let prev = null;
  let work = -Infinity;
  let changed = -Infinity;
  while (Date.now() - start < maxMs) {
    const asked = Date.now();
    let gone = false;
    // An error: the page is changing, unless its tab is no longer there.
    const now = await evaluate(CALM_EXPR).catch((err) => { gone = [404, 410, 503].includes(err?.status); });
    const end = Date.now();
    if (gone || now === null || (now !== undefined && typeof now?.chars !== 'number')) return true;
    if (!now || end - asked > SLOW_MS) work = end;
    if (now) {
      work = Math.max(work, end - now.open);
      if (prev && (moved(now.chars, prev.chars) || moved(now.elements, prev.elements))) work = changed = end;
      prev = now;
      const data = now.data === null ? -Infinity : end - now.data;
      const last = data - Math.max(work, start) <= DATA_ONLY_MS ? Math.max(work, data) : work;
      if (end - last >= CALM_MS && end - start >= LOOK_MS) return true;
    }
    await new Promise((r) => setTimeout(r, STEP_MS));
  }
  return Date.now() - changed > CALM_MS * 2;
}
