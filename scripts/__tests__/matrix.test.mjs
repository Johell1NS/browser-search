// Matrix test: every kind of page (pages.mjs) read by smart-extract.mjs in every mode, with both browsers.
// It needs Camofox running and the CloakBrowser binary; the pages are served by this computer, no website is used.
// Run: node scripts/__tests__/matrix.test.mjs [--only page1,page2] [--skip page3]
//      [--mode camofox|camofoxExpr|cloak|cloakExpr|auto|agent|find] [--verbose]
// BROWSER_SEARCH_TEST_HOST: address of this computer as seen by Camofox, when it is not found automatically.

import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { PAGES, PARTS, contentType } from './pages.mjs';

const SCRIPT = fileURLToPath(new URL('../smart-extract.mjs', import.meta.url));
const args = process.argv.slice(2);
const value = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : '');
const only = value('--only').split(',').filter(Boolean);
const skip = value('--skip').split(',').filter(Boolean);
const onlyMode = value('--mode');
const verbose = args.includes('--verbose');

// ── The pages ──
const listen = (port, host) => new Promise((resolve, reject) => {
  const server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1));
    const c = PAGES[name] || PARTS[name];
    if (!c) { res.writeHead(404); return res.end(); }
    if (c.reset) return req.socket.resetAndDestroy();
    const other = `http://${req.headers.host.split(':')[0]}:${otherPort}`;
    setTimeout(() => {
      res.writeHead(c.status || 200, { 'content-type': contentType(c), ...c.headers });
      res.end(typeof c.body === 'string' ? c.body.replaceAll('{OTHER}', other) : c.body);
    }, c.delayMs || 0);
  });
  server.once('error', reject);
  server.listen(port, host, () => { server.unref(); resolve(server.address().port); });
});

// Camofox runs in a container: on Linux it reaches this computer at the gateway of its network, with Docker
// Desktop (Windows, macOS) at host.docker.internal. The pages are never offered to the local network.
function gateway() {
  try {
    const name = process.env.CAMOFOX_CONTAINER || 'camofox-browser';
    return execFileSync('docker', ['inspect', name, '-f', '{{range .NetworkSettings.Networks}}{{.Gateway}} {{end}}'], { encoding: 'utf8', timeout: 10000 }).trim().split(' ')[0];
  } catch { return ''; }
}

let otherPort = 0;
const port = await listen(0, '127.0.0.1');
otherPort = await listen(0, '127.0.0.1');
let camofoxHost = process.env.BROWSER_SEARCH_TEST_HOST || '';
if (!camofoxHost) {
  const ip = process.platform === 'linux' ? gateway() : '';
  camofoxHost = ip && await Promise.all([listen(port, ip), listen(otherPort, ip)]).then(() => true, () => false) ? ip : 'host.docker.internal';
}

// smart-extract.mjs and CloakBrowser run on this computer, where that name may not work: see local-host.mjs.
const byName = !/^[\d.]+$/.test(camofoxHost);
const env = {
  ...process.env,
  BROWSER_SEARCH_TEST_UNSAFE: '1',
  ...(byName ? {
    BROWSER_SEARCH_TEST_LOCAL_NAME: camofoxHost,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --import ${new URL('./local-host.mjs', import.meta.url).href}`.trim(),
  } : {}),
};

// ── The modes ──
const DEFAULT_EXPR = 'document.body.innerText';
const MODES = {
  camofox: { host: camofoxHost, args: ['--no-direct', '--no-escalate'] },
  camofoxExpr: { host: camofoxHost, args: ['--no-escalate'], expr: true },
  cloak: { host: '127.0.0.1', args: ['--fallback'] },
  cloakExpr: { host: '127.0.0.1', args: ['--fallback'], expr: true },
  auto: { host: camofoxHost, args: ['--no-direct'], chosen: true },
  agent: { host: camofoxHost, args: [], chosen: true },
  find: { host: camofoxHost, args: ['--find', 'ALPHA', '--find', 'CHARLIE', '--around', '0'], chosen: true },
};

function pagesOf(mode) {
  const { expr, chosen } = MODES[mode];
  return Object.entries(PAGES)
    .filter(([name, c]) => (!only.length || only.includes(name)) && !skip.includes(name) && c[mode] !== null && !(chosen && !c[mode]) && !(expr && c.expr === false))
    .map(([name, c]) => ({ name, ...c, ...(expr && c.exprHas ? { has: c.exprHas } : {}), ...c[mode] }));
}

function run(mode, pages) {
  const { host, args: flags, expr } = MODES[mode];
  const argv = [SCRIPT, ...pages.map((c) => `http://${host}:${port}/${c.name}`), ...flags];
  // One expression for all the pages: each one finds its own from its address.
  if (expr) argv.push('--expr', `({ ${pages.map((c) => `'/${c.name}': () => (${c.expr || DEFAULT_EXPR})`).join(', ')} }[location.pathname] || (() => ${DEFAULT_EXPR}))()`);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, argv, { env, windowsHide: true });
    let stdout = '';
    child.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
    child.stderr.resume();
    child.on('close', () => {
      let out;
      try { out = JSON.parse(stdout); } catch { out = { error: `no JSON: ${stdout.slice(0, 200)}` }; }
      resolve(pages.map((c, i) => ({ mode, name: c.name, result: out.results?.[i], problem: judge(c, out.results?.[i], out) })));
    });
  });
}

// What is wrong with a result, or null.
function judge(c, r, out) {
  if (!r) return out.error || 'no result';
  const want = c.want || 'text';
  if (c.once && r.steps.length > 1) return `read ${r.steps.length} times, once is enough`;
  const slow = c.maxMs && r.steps.reduce((n, s) => n + (s.elapsedMs || 0), 0) > c.maxMs ? `slower than ${c.maxMs} ms` : null;
  if (want === 'fail') {
    if (r.ok) return `should fail, but it is ok: ${JSON.stringify((r.content || '').slice(0, 80))}`;
    if (c.reason && !c.reason.test(r.reason || '')) return `wrong reason: ${r.reason}`;
    return slow;
  }
  if (!r.ok) return `failed: ${r.reason}`;
  const content = r.content || '';
  const missing = (c.has || []).filter((w) => !content.includes(w));
  if (missing.length) return `ok, but without ${missing.join(', ')}: ${JSON.stringify(content.slice(0, 80))}`;
  const extra = (c.hasNot || []).filter((w) => content.includes(w));
  if (extra.length) return `it should not have ${JSON.stringify(extra)}`;
  if (want === 'warn' && !r.warning) return 'a warning is missing';
  return slow;
}

function show({ mode, name, result: r, problem }) {
  const times = verbose && r ? ` [${r.source} ${r.chars} chars ${r.steps.map((s) => s.elapsedMs).join('+')} ms]` : '';
  if (problem || verbose) console.log(`${problem ? '✗' : '✓'} ${mode.padEnd(11)} ${name.padEnd(16)} ${problem || ''}${times}`);
}

// Several pages per command, as an agent does, but not all: the results are shown while the test goes on.
const PER_RUN = 20;
const start = Date.now();
const wanted = (mode) => !onlyMode || onlyMode === mode;
const groups = (modes) => modes.filter(wanted).flatMap((mode) => {
  const pages = pagesOf(mode);
  return Array.from({ length: Math.ceil(pages.length / PER_RUN) }, (_, i) => [mode, pages.slice(i * PER_RUN, (i + 1) * PER_RUN)]);
});
// Camofox never gets more than two pages at once: two lanes take its groups in turn. CloakBrowser loads two by itself.
const camofox = groups(['camofox', 'camofoxExpr', 'auto', 'agent', 'find']);
const lanes = [['camofox 1', camofox], ['camofox 2', camofox], ['cloak', groups(['cloak', 'cloakExpr'])]].map(async ([lane, todo]) => {
  const all = [];
  while (todo.length) {
    const [mode, pages] = todo.shift();
    const done = await run(mode, pages);
    // The server of Camofox can restart its browser in the middle of a page, when it takes too much memory: a page that is
    // too slow is measured once more, alone. A real defect is slow again.
    for (const [i, r] of done.entries()) {
      if (!/^slower than/.test(r.problem || '')) continue;
      console.log(`… ${mode} ${r.name}: ${r.problem}, measured again`);
      [done[i]] = await run(mode, [pages[i]]);
    }
    done.forEach(show);
    all.push(...done);
  }
  if (verbose) console.log(`  ${lane}: ${Math.round((Date.now() - start) / 1000)} s`);
  return all;
});
const results = (await Promise.all(lanes)).flat();
const failed = results.filter((r) => r.problem).length;
console.log(`\nmatrix: ${results.length - failed} passed, ${failed} failed (${Math.round((Date.now() - start) / 1000)} s)`);
process.exit(failed || !results.length ? 1 : 0);
