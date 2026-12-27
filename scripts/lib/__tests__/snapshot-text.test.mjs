// Snapshot to plain text tests.
// Run: node scripts/lib/__tests__/snapshot-text.test.mjs

import assert from 'node:assert';
import { snapshotToText } from '../snapshot-text.mjs';

const text = (s) => snapshotToText(s).text;

// Markup, references and addresses are left out; a name repeated by its content appears once.
assert.equal(text([
  '- banner:',
  '  - heading "Site" [level=1]:',
  '    - link "Site" [e1]:',
  '      - /url: /',
  '  - list:',
  '    - listitem [e2]:',
  '      - link "About us" [e3]:',
  '        - /url: /about/',
].join('\n')), 'Site\nAbout us');

// The pieces of a paragraph become one line.
assert.equal(text([
  '- paragraph:',
  '  - text: "A play: \\"Christmas\\", by"',
  '  - emphasis: Ben Jonson',
  '  - text: ", 1616."',
].join('\n')), 'A play: "Christmas", by Ben Jonson, 1616.');

// Keys between single quotes, table rows on one line.
assert.equal(text([
  '- table:',
  "  - 'row \"Price: 10 It''s new\"':",
  "    - 'cell \"Price: 10\"'",
  '    - cell "It\'s new"',
].join('\n')), "Price: 10\tIt's new");

// Every value stays in its column: empty cells, cells with more lines.
assert.equal(text([
  '- table:',
  '  - row "Month New Used Note":',
  ...['Month', 'New', 'Used', 'Note'].map((t) => `    - columnheader "${t}"`),
  '  - row "May $30 One Two":',
  '    - cell "May"',
  '    - cell',
  '    - cell "$30"',
  '    - cell "One Two":',
  '      - paragraph: One',
  '      - paragraph: Two',
  '  - row "June $50":',
  '    - cell "June"',
  '    - cell "$50"',
  '    - cell',
  '    - cell',
].join('\n')), 'Month\tNew\tUsed\tNote\nMay\t\t$30\tOne / Two\nJune\t$50');

// Values next to the name, dashes and brackets inside the text.
assert.equal(text('- button "Time" [e5]: 0:00 / 0:22\n- paragraph: one - two [note] - three'), 'Time\n0:00 / 0:22\none - two [note] - three');

// Text that comes from the iframes is measured apart.
assert.deepEqual(snapshotToText('- paragraph: Outside\n- iframe "frame-name":\n  - paragraph: Inside'), { text: 'Outside\nInside', iframeChars: 6 });

// An iframe with a consent box is left out, one with a text on privacy is not.
assert.deepEqual(snapshotToText('- paragraph: Outside\n- iframe:\n  - paragraph: We use cookies\n  - button "Accept" [e1]'), { text: 'Outside', iframeChars: 0 });
assert.equal(text('- paragraph: Outside\n- iframe:\n  - paragraph: Our privacy policy'), 'Outside\nOur privacy policy');

// Icons alone are not text.
assert.equal(text('- link "\uE80C" [e1]:\n  - /url: /\n- paragraph: Text'), 'Text');

for (const empty of [null, '', '- iframe', '{"url":"x"}']) assert.equal(text(empty), '');

console.log('snapshot-text: all tests passed');
