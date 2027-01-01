// tab select: native menus and menus built by the page, in a real browser. The server of Camofox is replaced by the same
// actions done on the page. It needs the CloakBrowser binary (no network).
// Run: node scripts/camofox/__tests__/select-option.test.mjs

import assert from 'node:assert';
import { launch } from 'cloakbrowser';
import { selectOption } from '../select-option.mjs';

const HTML = `<!doctype html><title>Menus</title><style>[hidden]{display:none}.pop{border:1px solid;width:200px}.back{position:fixed;inset:0}</style>
<ul role=listbox aria-label="Always visible"><li role=option>Italian</li><li role=option>Greek</li></ul><p>Italian</p>
<select id=native><option value=it>Italian*</option><option value=fr>French</option><option value=es disabled>Spanish</option></select>
<div><button id=down role=combobox aria-expanded=false aria-controls=down-l>All</button><div id=down-l role=listbox class=pop hidden></div></div>
<div><button id=plain>Plain</button><div id=plain-l class=pop hidden></div></div>
<div><input id=copy role=combobox aria-expanded=false aria-controls=copy-l readonly><div id=copy-p class=pop hidden><div role=listbox id=copy-l style="height:0;width:0;overflow:hidden"><div role=option>Italian</div><div role=option>Dutch</div></div><div id=copy-v></div></div></div>
<div><button id=multi aria-haspopup=listbox aria-expanded=false>Multi</button><div id=multi-l role=listbox class=pop hidden></div></div>
<div><button id=back role=combobox aria-expanded=false aria-controls=back-l>Backdrop</button><div id=back-p class=back hidden><div id=back-l role=listbox class=pop></div></div></div>
<button id=dead>Nothing</button><x-menu id=shadow></x-menu>
<script>
const $ = (i) => document.getElementById(i);
window.chosen = [];
const names = ['All', '🇮🇹 Italian', 'French*', 'C', 'C++', 'Spanish'];
const fill = (box, role, event, pick) => { box.replaceChildren(...names.map((n) => { const d = document.createElement('div'); if (role) d.setAttribute('role', role); d.textContent = n; if (n === 'Spanish') d.setAttribute('aria-disabled', 'true'); d.addEventListener(event, (e) => { e.stopPropagation(); chosen.push(n); pick(d, n); }); return d; })); };
const menu = (id, box, set) => { const show = (open) => { box.hidden = !open; $(id).setAttribute('aria-expanded', open); if (open) fill($(id + '-l'), 'option', set, () => show(false)); }; document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); if (e.key === 'ArrowDown' && document.activeElement === $(id)) show(true); }); return show; };
// Chooses only when the button goes down, as Gradio does. A second click closes it.
const down = menu('down', $('down-l'), 'mousedown');
$('down').onclick = () => down($('down-l').hidden);
// Opens when the button goes down, under a box that covers the page: a second click closes it (MUI).
const back = menu('back', $('back-p'), 'click');
$('back').onmousedown = () => setTimeout(() => back(true));
$('back-p').onclick = () => { back(false); $('back').focus(); };
// No roles, and it comes late.
$('plain').onclick = () => setTimeout(() => { $('plain-l').hidden = false; fill($('plain-l'), '', 'click', () => { $('plain-l').hidden = true; }); }, 500);
// The roles are only in a copy that nobody sees (Ant Design).
$('copy').onmousedown = () => { $('copy-p').hidden = false; $('copy').setAttribute('aria-expanded', true); $('copy-v').replaceChildren(...['Italian', 'Dutch'].map((n) => { const d = document.createElement('div'); d.innerHTML = '<span>' + n + '</span>'; d.onclick = () => { chosen.push(n); $('copy-p').hidden = true; }; return d; })); };
// It stays open. "C" does not say that it is selected.
$('multi').onclick = () => { $('multi-l').hidden = false; $('multi').setAttribute('aria-expanded', true); fill($('multi-l'), 'option', 'click', (d, n) => { if (n !== 'C') d.setAttribute('aria-selected', true); }); };
customElements.define('x-menu', class extends HTMLElement { connectedCallback() { const r = this.attachShadow({ mode: 'open' }); r.innerHTML = '<button aria-haspopup=listbox aria-expanded=false>Shadow</button><div hidden><div role=option>Italian</div><div role=option>Dutch</div></div>'; const [b, l] = r.children; b.onclick = () => { l.hidden = false; }; l.onclick = (e) => { chosen.push(e.target.textContent); l.hidden = true; }; } });
</script>`;

process.env.CLOAKBROWSER_AUTO_UPDATE ??= 'false';
const browser = await launch({ headless: true });

// One page for each test. ref is the id of the menu.
async function open() {
  const page = await browser.newPage();
  await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(HTML), { timeout: 15000 });
  const sent = []; // what was asked to select to the server
  const client = {
    USER_ID: 'test',
    evaluate: async (_, expression) => ({ result: await page.evaluate(expression) }),
    press: (_, key) => page.keyboard.press(key),
    request: (method, path, { body }) => page.mouse.click(body.coordinates.x, body.coordinates.y),
    click: async (_, ref) => {
      if (ref === 'gone') throw Object.assign(new Error('stale_refs'), { status: 422 });
      if (ref !== 'back') return page.click(`#${ref}`, { timeout: 5000 });
      const box = await page.locator('#back').boundingBox();
      for (let i = 0; i < 2; i++) { await page.mouse.click(box.x + 5, box.y + 5); await page.waitForTimeout(100); }
    },
    select: async (_, ref, option) => {
      sent.push(option);
      if (ref !== 'native') throw Object.assign(new Error('not a native menu'), { status: 500 });
      await page.selectOption('#native', { label: option }, { timeout: 2000 });
    },
  };
  return {
    page, sent,
    select: (ref, option) => selectOption(client, 'tab', ref, option),
    chosen: () => page.evaluate('chosen.join()'),
    marks: () => page.evaluate("document.querySelectorAll('[data-bs-option], [data-bs-seen], [data-bs-trigger]').length"),
  };
}

const TESTS = {
  'native menu: by name, by value, without the symbols around the name': async (t) => {
    for (const [option, label, value] of [['French', 'French', 'fr'], ['it', 'Italian*', 'it'], ['fr', 'French', 'fr'], ['italian', 'Italian*', 'it']]) {
      assert.deepEqual(await t.select('native', option), { selected: label });
      assert.equal(await t.page.inputValue('#native'), value);
    }
  },
  'native menu: a wrong name is refused at once, with the options': async (t) => {
    await assert.rejects(t.select('native', 'German'), /No option "German".*Italian\* \| French \| Spanish\.$/);
    await assert.rejects(t.select('native', 'es'), /"Spanish" is disabled/);
    assert.deepEqual(t.sent, []);
  },
  'menu of the page: the option is chosen with a real click, not in the list that is always visible': async (t) => {
    assert.deepEqual(await t.select('down', 'Italian'), { selected: '🇮🇹 Italian' });
    assert.equal(await t.chosen(), '🇮🇹 Italian');
  },
  'similar names are not confused': async (t) => {
    assert.equal((await t.select('down', 'C')).selected, 'C');
    assert.equal((await t.select('down', 'c++')).selected, 'C++');
    await assert.rejects(t.select('down', 'C#'), /No option "C#"/);
    assert.equal(await t.chosen(), 'C,C++');
  },
  'disabled or missing option: clear error, and the menu is closed': async (t) => {
    await assert.rejects(t.select('down', 'Spanish'), /"Spanish" is disabled/);
    assert.ok(await t.page.isHidden('#down-l'));
    await assert.rejects(t.select('down', 'German'), /No option "German" in this menu\. Its options: All \| 🇮🇹 Italian \| French\* \| C \| C\+\+ \| Spanish\./);
    assert.ok(await t.page.isHidden('#down-l'));
    assert.equal(await t.marks(), 0);
  },
  'menu already open': async (t) => {
    await t.page.click('#down');
    assert.equal((await t.select('down', 'French')).selected, 'French*');
    await t.page.click('#down');
    await t.page.evaluate('document.activeElement.blur()'); // the click closes it, and it is opened again
    assert.equal((await t.select('down', 'C')).selected, 'C');
    assert.equal(await t.chosen(), 'French*,C');
  },
  'menu that the second click of the server closes': async (t) => {
    assert.deepEqual(await t.select('back', 'Italian'), { selected: '🇮🇹 Italian' });
    assert.equal(await t.chosen(), '🇮🇹 Italian');
  },
  'menu without roles, or with the roles in a hidden copy': async (t) => {
    assert.equal((await t.select('plain', 'Italian')).selected, '🇮🇹 Italian');
    assert.equal((await t.select('copy', 'Dutch')).selected, 'Dutch');
    assert.equal(await t.chosen(), '🇮🇹 Italian,Dutch');
  },
  'menu that stays open: a warning only when the option does not look selected': async (t) => {
    assert.deepEqual(await t.select('multi', 'French'), { selected: 'French*' });
    assert.match((await t.select('multi', 'C')).warning, /does not look selected/);
  },
  'option covered by something else': async (t) => {
    await t.page.evaluate("document.querySelector('#multi').addEventListener('click', () => { const d = document.createElement('div'); d.style = 'position:fixed;inset:0'; document.body.append(d); })");
    assert.deepEqual(await t.select('multi', 'French'), { selected: 'French*' });
    assert.equal(await t.chosen(), 'French*');
  },
  'menu inside a web component': async (t) => {
    assert.equal((await t.select('shadow', 'Dutch')).selected, 'Dutch');
    assert.equal(await t.chosen(), 'Dutch');
  },
  'no menu, or a ref that is no longer valid: error, and nothing is left in the page': async (t) => {
    await assert.rejects(t.select('dead', 'Italian'), /No menu with the option "Italian" opened from dead/);
    await assert.rejects(t.select('gone', 'Italian'), /stale_refs/);
    assert.equal(await t.chosen(), '');
    assert.equal(await t.marks(), 0);
  },
};

let failed = 0;
const todo = Object.entries(TESTS);
await Promise.all([1, 2, 3].map(async () => {
  while (todo.length) {
    const [name, fn] = todo.shift();
    try {
      const t = await open();
      await fn(t);
      await t.page.close();
      console.log(`  ok    ${name}`);
    } catch (err) { failed++; console.log(`  FAIL  ${name}\n${err.message}`); }
  }
}));
await browser.close();
console.log(failed ? `\n${failed} failed` : '\nAll passed');
process.exit(failed ? 1 : 0);
