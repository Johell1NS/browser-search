// When a page is ready to be read: the signs of work it gives, and how long they are waited for. No browser is needed.
// Run: node scripts/lib/__tests__/calm.test.mjs

import assert from 'node:assert';
import { waitForCalm } from '../calm.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const OLD = { open: 60000, data: null, chars: 1000, elements: 100 };

// A page whose state is at(ms since the first look). Returns what the wait said and how long it lasted.
async function look(at, maxMs = 3000) {
  const start = Date.now();
  const calm = await waitForCalm(async () => at(Date.now() - start), maxMs);
  return { calm, ms: Date.now() - start };
}
const between = (ms, min, max) => assert.ok(ms >= min && ms <= max, `${ms} ms, not between ${min} and ${max}`);
const lost = (status) => () => { throw Object.assign(new Error('gone'), { status }); };

const cases = {
  'a page that does nothing is only looked at for a moment': async () => {
    const r = await look(() => OLD);
    assert.equal(r.calm, true); between(r.ms, 590, 1000);
  },
  'a page that cannot change, or an answer that is not a state': async () => {
    for (const v of [null, 42, 'x']) between((await look(() => v)).ms, 0, 190);
  },
  'a page just opened': async () => {
    const r = await look((ms) => ({ ...OLD, open: 200 + ms }));
    assert.equal(r.calm, true); between(r.ms, 700, 1600);
  },
  'data that has just come': async () => {
    const r = await look((ms) => ({ ...OLD, data: 100 + ms }));
    assert.equal(r.calm, true); between(r.ms, 800, 1700);
  },
  'a page that computes: it answers late': async () => {
    const r = await look(async (ms) => { if (ms < 100) await wait(600); return OLD; }, 5000);
    assert.equal(r.calm, true); between(r.ms, 1500, 2600);
  },
  'a page that computes in pieces of half a second': async () => {
    const until = Date.now() + 2000;
    const r = await look(async (ms) => { const t = Date.now() % 560; if (Date.now() < until && t < 500) await wait(500 - t); return { ...OLD, open: 200 + ms }; }, 6000);
    assert.equal(r.calm, true); between(r.ms, 2400, 3900);
  },
  'a change after the data': async () => {
    const r = await look((ms) => ({ ...OLD, data: 100 + ms, chars: ms > 700 ? 2000 : 1000 }), 5000);
    assert.equal(r.calm, true); between(r.ms, 1600, 2700);
  },
  'the first look falls between two pieces of work': async () => {
    let n = 0;
    const r = await look(async () => { if (++n > 1 && n < 5) await wait(400); return OLD; }, 6000);
    assert.equal(r.calm, true); between(r.ms, 2200, 3600);
  },
  'small changes do not count': async () => {
    const r = await look((ms) => ({ ...OLD, open: 200 + ms, chars: 1000 + ms % 10 }));
    assert.equal(r.calm, true); between(r.ms, 700, 1600);
  },
  'data that comes forever, with no change, does not cost the whole wait': async () => {
    const r = await look(() => ({ ...OLD, data: 50 }), 10000);
    assert.equal(r.calm, true); between(r.ms, 3900, 6500);
  },
  'a page that changes forever': async () => {
    let n = 0;
    const r = await look((ms) => ({ ...OLD, open: 200 + ms, chars: ++n % 2 ? 1000 : 2000 }));
    assert.equal(r.calm, false); between(r.ms, 2900, 3900);
  },
  'a page opened long ago that changes now and then': async () => {
    const r = await look((ms) => ({ ...OLD, chars: Math.floor(ms / 400) % 2 ? 1000 : 2000 }));
    assert.equal(r.calm, false); between(r.ms, 2900, 3900);
  },
  'a page that is being replaced gives an error, then it is there': async () => {
    const r = await look((ms) => (ms < 400 ? lost(500)() : OLD), 5000);
    assert.equal(r.calm, true); between(r.ms, 1200, 2400);
  },
  'a tab that is no longer there': async () => {
    for (const s of [404, 410, 503]) between((await look(lost(s))).ms, 0, 190);
  },
};

let failed = 0;
await Promise.all(Object.entries(cases).map(async ([name, test]) => {
  try { await test(); console.log(`✓ ${name}`); } catch (e) { failed++; console.log(`✗ ${name}: ${e.message}`); }
}));
console.log(`\n${Object.keys(cases).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
