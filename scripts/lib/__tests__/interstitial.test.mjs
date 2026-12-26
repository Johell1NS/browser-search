// Intermediate pages (Anubis, Google/YouTube cookie page): recognized, passed, never confused with real pages.
// They need the CloakBrowser binary (no network: every address is answered by the test).
// Run: node scripts/lib/__tests__/interstitial.test.mjs

import assert from 'node:assert';
import { launch } from 'cloakbrowser';
import { interstitialReason, passInterstitial } from '../interstitial.mjs';
import { PAGE_TEXT_EXPR } from '../../camofox/page-clone.mjs';

const VIDEO = 'https://www.youtube.com/watch?v=test';
const FORUM = 'https://forum.example.org/viewtopic.php?t=1';
const html = (title, body) => `<!doctype html><title>${title}</title><body>${body}</body>`;
const goto = (url, ms) => `<script>setTimeout(() => location.replace('${url}'), ${ms})</script>`;
const form = (eom) => `<form action="https://consent.youtube.com/save" method="post"><input type="hidden" name="set_eom" value="${eom}"><button>x</button></form>`;
const anubis = '<script id="anubis_challenge" type="application/json">{}</script><h1>Un momento</h1><p>Verifica in corso</p>';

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
    const res = await passInterstitial((e) => page.evaluate(e), () => new Promise((r) => setTimeout(r, 300)), maxMs);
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
    run(FORUM + '&a', { [FORUM + '&a']: html('Un momento', anubis + goto(FORUM, 1000)), [FORUM]: html('Topic', 'The topic') }),
    run(FORUM + '&b', {
      [FORUM + '&b']: html('Loading...', '<noscript><a href="/app.php/anubis/pages/nojs">x</a></noscript>' + goto(challenge, 500)),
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

  assert.equal(interstitialReason(null), null);
  assert.match(interstitialReason('anubis'), /Anubis/);

  console.log('interstitial: all tests passed');
} finally {
  await browser.close();
}
