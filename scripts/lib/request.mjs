// A plain request to a website, without a browser. Every redirect is checked before it is opened: none can lead to this
// computer or to the local network (see url-validation.mjs). The first address is checked by who calls.

import { blockedRedirect } from '../cloak/lib/url-validation.mjs';

const MAX_REDIRECTS = 5;

// Returns { res, url } with the last answer and its address, or { error, final }: final when nobody else must try either.
export async function openUrl(url, { headers, signal }) {
  let at = url;
  for (let hop = 0; ; hop++) {
    const res = await fetch(at, { headers, redirect: 'manual', signal });
    const to = res.status >= 300 && res.status < 400 && res.headers.get('location');
    if (!to) return { res, url: at };
    await res.body?.cancel();
    if (hop === MAX_REDIRECTS || !URL.canParse(to, at)) return { error: 'too many redirects, or a wrong one' };
    const next = new URL(to, at).href;
    const blocked = await blockedRedirect(at, next);
    if (blocked) return { error: blocked, final: true };
    if (!/^https?:/i.test(next)) return { error: `redirect to an address that is not of the web (${next.slice(0, 80)})`, final: true };
    at = next;
  }
}

// Why a request failed, in a few words.
export function requestError(err, timeoutMs) {
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return { code: 'TIMEOUT', text: `no complete answer in ${Math.round(timeoutMs / 1000)} s` };
  const code = err.cause?.code || err.cause?.message || err.message;
  return { code, text: code === 'ENOTFOUND' ? 'the site does not exist (ENOTFOUND)' : `connection failed (${code})` };
}
