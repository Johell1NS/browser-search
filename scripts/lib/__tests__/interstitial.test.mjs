// Intermediate pages (Anubis, Google/YouTube cookie page, empty page that loads the real one): recognized, passed, never confused with real pages.
// They need the CloakBrowser binary (no network: every address is answered by the test).
// Run: node scripts/lib/__tests__/interstitial.test.mjs

import assert from 'node:assert';
import { launch } from 'cloakbrowser';
import { INCOMPLETE, interstitialReason, passInterstitial } from '../interstitial.mjs';
import { PAGE_TEXT_EXPR } from '../../camofox/page-clone.mjs';

const VIDEO = 'https://www.youtube.com/watch?v=test';
const FORUM = 'https://forum.example.org/viewtopic.php?t=1';
const html = (title, body) => `<!doctype html><title>${title}</title><body>${body}</body>`;
const goto = (url, ms) => `<script>setTimeout(() => location.replace('${url}'), ${ms})</script>`;
// The first page of a case changes only once it has been looked at: on a busy computer the first look can come late.
const later = (js, ms) => `<script>window.change = () => { setTimeout(() => { ${js} }, ${ms}); }</script>`;
const leave = (url, ms) => later(`location.replace('${url}')`, ms);
const form = (eom) => `<form action="https://consent.youtube.com/save" method="post"><input type="hidden" name="set_eom" value="${eom}"><button>x</button></form>`;
const anubis = '<script id="anubis_challenge" type="application/json">{}</script><h1>Un momento</h1><p>Verifica in corso</p>';

process.env.CLOAKBROWSER_AUTO_UPDATE ??= 'false'; // no "Update available" notice: from 0.7 on cloakbrowser needs a license key
const browser = await launch({ headless: true });
try {
  // Loads "url" from "pages" and tries to pass what it shows. Each case has its own context, so they run together.
  const run = async (url, pages, maxMs = 8000) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const posted = [];
    await page.route('**/*', (route) => {
      const req = route.request();
      if (req.method() === 'POST') posted.push(req.postData());
      const body = pages[req.url()];
      return body ? route.fulfill({ contentType: 'text/html; charset=utf-8', body }) : route.fulfill({ status: 404, body: '' });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    let looked = false;
    const evaluate = async (e) => {
      const value = await page.evaluate(e);
      if (!looked) { looked = true; await page.evaluate('window.change?.()'); }
      return value;
    };
    const res = await passInterstitial(evaluate, () => new Promise((r) => setTimeout(r, 300)), maxMs);
    const title = await page.title();
    await context.close();
    return { res, title, posted };
  };

  const consent = 'https://consent.youtube.com/m?continue=x';
  const challenge = 'https://forum.example.org/app.php/anubis/api/make_challenge?redir=x';
  const [refused, noForm, passed, phpbb, endless, article, video] = await Promise.all([
    // The accept form comes first: only the one that refuses must be sent.
    run(consent, { [consent]: html('Prima di continuare', form('false') + form('true')), 'https://consent.youtube.com/save': html('', goto(VIDEO, 0)), [VIDEO]: html('Video', 'The video') }),
    run(consent, { [consent]: html('Prima di continuare', 'No form here') }, 1500),
    run(FORUM + '&a', { [FORUM + '&a']: html('Un momento', anubis + leave(FORUM, 1000)), [FORUM]: html('Topic', 'The topic') }),
    run(FORUM + '&b', {
      [FORUM + '&b']: html('Loading...', '<noscript><a href="/app.php/anubis/pages/nojs">x</a></noscript>' + leave(challenge, 500)),
      [challenge]: html('Un momento', 'Calculating...' + goto(FORUM, 1000)),
      [FORUM]: html('Topic', 'The topic'),
    }),
    run(FORUM, { [FORUM]: html('Un momento', anubis) }, 1500),
    run(FORUM, { [FORUM]: html("Making sure you're not a bot!", 'How Anubis works: "Making sure you\'re not a bot!" is the title of its page. Before you continue to YouTube, read this.') }),
    run(VIDEO, { [VIDEO]: html('Video', 'The video') }),
  ]);

  assert.deepEqual([refused.res.type, refused.res.passed, refused.title], ['google-consent', true, 'Video']);
  assert.equal(refused.posted.length, 1);
  assert.match(refused.posted[0], /set_eom=true/);
  assert.deepEqual([noForm.res.type, noForm.res.passed], ['google-consent', false]);
  assert.deepEqual([passed.res.type, passed.res.passed, passed.title], ['anubis', true, 'Topic']);
  assert.equal(passed.res.httpStatus, 200);
  assert.deepEqual([phpbb.res.type, phpbb.res.passed, phpbb.title], ['anubis', true, 'Topic']);
  assert.deepEqual([endless.res.type, endless.res.passed], ['anubis', false]);
  // Real pages, even when they quote the words of the intermediate ones.
  assert.equal(article.res, null);
  assert.equal(video.res, null);

  // YouTube can also show the choice as a box over the video: its text is not the text of the page.
  const page = await browser.newPage();
  const box = '<ytd-consent-bump-v2-lightbox><div style="position:fixed">Prima di continuare su YouTube. ' + 'Utilizziamo cookie e dati. '.repeat(20) + '</div></ytd-consent-bump-v2-lightbox>';
  await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(html('Video', '<p>The video</p>' + box)), { timeout: 10000 });
  const text = await page.evaluate(PAGE_TEXT_EXPR);
  assert.equal(text.text.trim(), 'The video');
  assert.match(text.banner, /Prima di continuare/);

  // The box over the pages of Google (accept comes first), and the empty page Google Search shows before the real one.
  const HOME = 'https://www.google.com/?hl=it';
  const SEARCH = 'https://www.google.com/search?q=x&udm=2';
  const box2 = (onReject) => `<div id="CXQnmb"><p>${'Usiamo cookie e dati. '.repeat(20)}</p><button id="L2AGLb" onclick="document.title='accepted'">x</button><button id="W0wltc" onclick="${onReject}">x</button></div>`;
  const reject = "document.title='refused'; document.getElementById('CXQnmb').style.display='none'";
  const draw = "<div id=root></div>" + later("document.getElementById('root').textContent = 'Drawn'; document.title = 'App';", 800);
  const [home, stuck, other, search, app, empty, noScript, image] = await Promise.all([
    run(HOME, { [HOME]: html('Google', '<p>Page</p>' + box2(reject)) }),
    run(HOME, { [HOME]: html('Google', '<p>Page</p>' + box2('')) }, 1500),
    run(FORUM, { [FORUM]: html('Topic', '<p>Page</p>' + box2(reject)) }),
    run(SEARCH, { [SEARCH]: html('Google Search', leave(SEARCH + '&sei=1', 800)), [SEARCH + '&sei=1']: html('x', '<p>Results</p>' + box2(reject)) }),
    run(FORUM, { [FORUM]: html('', draw) }),
    run(FORUM, { [FORUM]: html('Empty', '<script>1</script>') }, 1500),
    run(FORUM, { [FORUM]: html('Empty', '') }),
    run(FORUM, { [FORUM]: html('Image', '<script>1</script><svg width="50" height="50"></svg>') }),
  ]);
  assert.deepEqual([home.res.type, home.res.passed, home.title], ['google-box', true, 'refused']);
  assert.deepEqual([stuck.res.type, stuck.res.passed, stuck.title], ['google-box', false, 'Google']);
  assert.deepEqual([other.res, other.title], [null, 'Topic']);
  assert.deepEqual([search.res.type, search.res.passed, search.res.httpStatus, search.title], ['blank', true, 200, 'refused']);
  assert.deepEqual([app.res.type, app.res.passed, app.title], ['blank', true, 'App']);
  assert.deepEqual([empty.res.type, empty.res.passed], ['blank', false]);
  assert.equal(noScript.res, null);
  assert.equal(image.res, null);
  // They do not replace the content: the page is read even when they stay.
  assert.ok(INCOMPLETE['google-box'] && INCOMPLETE.blank);

  assert.equal(interstitialReason(null), null);
  assert.match(interstitialReason('anubis'), /Anubis/);

  console.log('interstitial: all tests passed');
} finally {
  await browser.close();
}
