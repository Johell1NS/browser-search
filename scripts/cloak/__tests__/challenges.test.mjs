// The rules that recognize an anti-bot challenge: a real one is found, the scripts that the same protections load on
// normal pages are not taken for one. No browser and no network.
// Run: node scripts/cloak/__tests__/challenges.test.mjs

import assert from 'node:assert';
import { detectChallenge, waitForChallenge } from '../challenges.mjs';

const URL_ = 'https://shop.example/';
const strategy = ({ url = URL_, headers = {}, resources = [], markers = [], cookies = [] }) => detectChallenge({
  url, responseUrl: url, responseHeaders: headers, resourceUrls: resources, markers, cookieNames: cookies,
})?.strategy ?? null;

const TAGS = 'https://js.datadome.co/tags.js';

const TESTS = {
  'DataDome: the script of the normal pages is not a challenge': () => {
    assert.equal(strategy({ resources: [TAGS] }), null);
    assert.equal(strategy({ resources: [`${TAGS}?id=1`], cookies: ['datadome'] }), null);
  },
  'DataDome: the page of the block is a challenge, also with the script of the normal pages': () => {
    const frame = 'https://geo.captcha-delivery.com/captcha/?initialCid=1';
    assert.equal(strategy({ resources: [frame] }), 'datadome-challenge');
    assert.equal(strategy({ resources: [TAGS, frame], cookies: ['datadome'] }), 'datadome-challenge');
  },
  'Cloudflare: the passive script of the normal pages is not a challenge': () => {
    assert.equal(strategy({ resources: ['/cdn-cgi/challenge-platform/scripts/jsd/main.js'] }), null);
  },
  'Cloudflare: the header and the resources of a challenge': () => {
    assert.equal(strategy({ headers: { 'cf-mitigated': 'challenge' } }), 'cloudflare-challenge');
    assert.equal(strategy({ resources: ['/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1'] }), 'cloudflare-challenge');
  },
  'a page without protections': () => {
    assert.equal(strategy({ resources: ['https://shop.example/app.js'], markers: ['id=main'], cookies: ['session'] }), null);
  },
  'a normal page with the DataDome script is read at once': async () => {
    const page = {
      url: () => URL_,
      evaluate: async () => ({ resourceUrls: [TAGS], markers: [], cookieNames: ['datadome'] }),
      waitForNavigation: () => new Promise((resolve) => { setTimeout(resolve, 50, null); }),
    };
    const { detected, timedOut } = await waitForChallenge(page, 200);
    assert.deepEqual({ detected, timedOut }, { detected: false, timedOut: false });
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(TESTS)) {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name}\n  ${err.message}`);
  }
}
console.log(`\n${Object.keys(TESTS).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
