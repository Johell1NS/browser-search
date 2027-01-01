// --find: which lines are found, what is given around them, and the expressions that cannot be used. No page is read: the
// command is tried in direct.test.mjs, and with the real browsers in the mode "find" of the matrix.
// Run: node scripts/__tests__/find.test.mjs

import assert from 'node:assert';
import { finder } from '../lib/find.mjs';

const look = (text, words, around = 0, options = {}) => {
  const { find, error } = finder([words].flat(), around);
  assert.equal(error, undefined, error);
  return find(text, options);
};
const lines = (text, words, around) => look(text, words, around).content.split('\n').filter((l) => l && l !== '[...]');

const TESTS = {
  'words, alternatives and expressions, in capitals or not': () => {
    const text = 'Needs 8 GB of VRAM\nThe Italian model\nit\t4.5\nWith patience\nMEMORY: low';
    assert.deepEqual(lines(text, 'vram|memory'), ['Needs 8 GB of VRAM', 'MEMORY: low']);
    assert.deepEqual(lines(text, '^it\\b'), ['it\t4.5']);
    assert.deepEqual(lines(text, '\\d ?GB'), ['Needs 8 GB of VRAM']);
  },
  'signs that mean something else in an expression are found as they are written': () => {
    assert.deepEqual(lines('It costs $1.69 today\nnothing', '$1.69'), ['It costs $1.69 today']);
    assert.deepEqual(lines('func (h *Hosts) Add()\nnothing', 'func (h *Hosts)|absent'), ['func (h *Hosts) Add()']);
    assert.deepEqual(lines('Use a[0] here\nnothing like that', 'a[0]'), ['Use a[0] here']);
    const { find, notes } = finder(['C++|Rust'], 0);
    assert.match(notes[0], /not a valid regular expression \(Nothing to repeat\)/);
    assert.equal(find('In C++ and C\nIn Rust\nIn C').content, 'In C++ and C\nIn Rust');
  },
  'typographic quotes, spaces and dashes, accents written in two parts, invisible hyphens': () => {
    assert.deepEqual(lines('I don\u2019t know\nother', "don't"), ['I don\u2019t know']);
    assert.deepEqual(lines('16\u00a0GB\nother', '16 GB'), ['16\u00a0GB']);
    assert.deepEqual(lines('2020\u20132024\nother', '2020-2024'), ['2020\u20132024']);
    assert.equal(look('perche\u0301 no\nother', 'perch\u00e9').matches, 1);
    assert.equal(look('recog\u00adnition\nother', 'recognition').matches, 1);
    assert.deepEqual(lines("don't\nother", 'don\u2019t'), ["don't"]);
  },
  '\\b is the end of a word also after an accented letter': () => {
    assert.deepEqual(lines('ecco perch\u00e9 no\nperch\u00e9s', '\\bperch\u00e9\\b'), ['ecco perch\u00e9 no']);
    assert.deepEqual(lines('an IT team\nitalian', '\\bIT\\b'), ['an IT team']);
  },
  'lines around: the empty ones do not count, near groups are one, far ones are divided': () => {
    const text = 'a\n\nb\n\nKEY one\n\nc\n\nd\ne\nf\nKEY two\ng\nKEY three\nh\ni';
    assert.equal(look(text, 'key', 1).content, 'b\nKEY one\nc\n[...]\nf\nKEY two\ng\nKEY three\nh');
    assert.equal(look(text, 'key', 0).content, 'KEY one\n[...]\nKEY two\n[...]\nKEY three');
    assert.equal(look(text, 'key', 20).content, text.replace(/\n+/g, '\n'));
    assert.equal(look(text, 'key', 1).matches, 3);
  },
  'several --find: a line with one of them is enough, and the ones not found are listed': () => {
    const r = look('one\ntwo\nthree', ['one', 'four', 'three']);
    assert.deepEqual([r.matches, r.missing], [2, ['four']]);
    assert.equal(look('one', ['one']).missing, undefined);
    assert.deepEqual(look('one\ntwo', ['four', 'five']), { content: '', matches: 0 });
  },
  'a row of a table comes with the names of the columns': () => {
    const table = 'Text before\n\nCity\tArea\nRome\t1285\nMilan\t182\nParis\t105\n\nText after';
    assert.equal(look(table, 'paris').content, 'City\tArea\n[...]\nParis\t105');
    assert.equal(look(table, 'city').content, 'City\tArea');
    // Parts with a title of their own: the title and the row after it say which part, or which table, it is.
    const parts = 'Model\tWER\nA1\t1\nA2\t2\nSmall models\nB1\t3\nB2\t4\nB3\t5';
    assert.equal(look(parts, 'B3').content, 'Model\tWER\n[...]\nSmall models\nB1\t3\n[...]\nB3\t5');
    assert.equal(look(parts, 'A2').content, 'Model\tWER\n[...]\nA2\t2');
    // Other columns: another table.
    assert.equal(look('Model\tWER\nA1\t1\nPrices\nName\tUSD\tEUR\nB1\t3\t4\nB2\t5\t6', 'B2').content, 'Name\tUSD\tEUR\n[...]\nB2\t5\t6');
    assert.equal(look('\tRead\t\tSpoken\nModel\tclean\tnoisy\tall\nA\t1\t2\t3\nB\t4\t5\t6', '^B\\b').content, '\tRead\t\tSpoken\nModel\tclean\tnoisy\tall\n[...]\nB\t4\t5\t6');
  },
  'code with tabs is not a table, and a CSV has the names in its first line': () => {
    assert.equal(look('func a() {\n\tone()\n\ttwo()\n\tthree()\n}', 'three').content, '\tthree()');
    assert.equal(look('name,price\na,1\nb,2\nc,3', '^c', 0, { csv: true }).content, 'name,price\n[...]\nc,3');
  },
  'a very long line: only the parts around the words, and every place counts': () => {
    const text = `{"a":"${'x'.repeat(5000)}","price":12,"b":"${'y'.repeat(5000)}","price":15,"c":"${'z'.repeat(5000)}"}`;
    const r = look(text, 'price');
    assert.equal(r.matches, 2);
    assert.match(r.content, /^…x+","price":12,"b":"y+ … y+","price":15,"c":"z+…$/);
    assert.ok(r.content.length < 1300, `${r.content.length}`);
    // The last words of the line, and a long line that is only near.
    assert.match(look(`${'x'.repeat(3000)} end`, 'end').content, /^…x+ end$/);
    assert.equal(look(`${'x'.repeat(3000)}\nKEY`, 'key', 1).content, `${'x'.repeat(300)}…\nKEY`);
    assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(look(`${'😀'.repeat(2000)}a KEY${'😀'.repeat(2000)}`, 'key').content), 'half of an emoji');
  },
  'an expression that finds every line, or that never ends': () => {
    for (const words of ['a|', 'x*', '.*', '^', '|']) assert.match(finder([words], 1).error, /finds every line/, words);
    const start = Date.now();
    assert.match(look(`${'a'.repeat(60)}!`, '(a+)+$').error, /took more than 1 s.*simpler expression/);
    assert.ok(Date.now() - start < 5000);
  },
  'lines of Windows, and a text without the words': () => {
    assert.deepEqual(lines('one\r\ntwo\r\nthree', 'two$'), ['two']);
    assert.deepEqual(look('', 'x'), { content: '', matches: 0 });
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(TESTS)) {
  try { fn(); console.log(`✓ ${name}`); } catch (err) { failed++; console.log(`✗ ${name}\n  ${err.message}`); }
}
console.log(`\n${Object.keys(TESTS).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
