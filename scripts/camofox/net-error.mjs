// Why a page did not open. To every failed navigation the Camofox server answers 500 (or 409) "Internal server error",
// the same as for a fault of its own. The tab, though, shows the error page of Firefox, and its address says the reason:
// about:neterror?e=dnsNotFound&u=<address that failed>&d=<text in the language of the browser>

const REASONS = {
  dnsNotFound: (host) => `the name ${host} was not found (DNS)`,
  connectionFailure: (host) => `${host} refuses the connection`,
  netReset: (host) => `${host} closed the connection without an answer`,
  netInterrupt: (host) => `the connection to ${host} was interrupted`,
  netTimeout: (host) => `${host} does not answer`,
  redirectLoop: (host) => `${host} redirects without end`,
  deniedPortAccess: (host) => `browsers do not open the port of ${host}`,
  contentEncodingError: (host) => `the answer of ${host} is compressed in a wrong way`,
  netOffline: () => 'the browser of Camofox is offline',
  proxyResolveFailure: () => 'the name of the proxy of Camofox was not found',
  proxyConnectFailure: () => 'the proxy of Camofox refuses the connection',
};

// uri: document.documentURI of the tab. Returns { url, reason }, or null when the tab does not show that page.
// url is the address that failed: after a redirect it is not the one that was asked.
export function netError(uri) {
  if (!/^about:neterror\?/.test(uri || '')) return null;
  const params = new URL(uri).searchParams;
  const code = params.get('e') || 'unknown';
  const url = params.get('u') || '';
  const host = URL.canParse(url) ? new URL(url).host : 'the site';
  const text = Object.hasOwn(REASONS, code) ? REASONS[code](host) : `the browser could not open ${host}`;
  return { url, reason: `site not reachable: ${text} [${code}]` };
}
