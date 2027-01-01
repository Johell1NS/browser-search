// --find: of a text only the lines that hold some words, with a few lines around them.

import vm from 'node:vm';

// For a page: an expression can be written so that it never ends.
const TIME_MS = 1000;
// Of a longer line (JSON without line breaks) only the parts around the words are given.
const LONG_LINE = 1500;
const PART = 300;
const SPECIAL = /[\\^$.*+?()[\]{}]/;
// \b does not know the accented letters: after "perché" it finds no end of a word.
const LETTER = '[\\w\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u024f\\u0370-\\u1fff]';
const WORD_EDGE = `(?:(?<!${LETTER})(?=${LETTER})|(?<=${LETTER})(?!${LETTER}))`;

// Typographic quotes, dashes and spaces are the same as those of the keyboard. The length does not change.
const plain = (text) => text.replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"')
  .replace(/[\u2010-\u2013\u2212]/g, '-').replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ');

// Each part between two "|" is looked for also as it is written: "$1.69" and "C++" mean something else in an expression.
function toExpression(words) {
  const source = plain(words.normalize('NFC'));
  let error = null;
  try {
    if (new RegExp(source).test('')) return { everything: true };
  } catch (err) { error = err.message.replace(/^.*: /, ''); }
  const parts = source.split(/(?<!\\)\|/).filter((s) => s.trim() && (error || SPECIAL.test(s))).map((s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'));
  if (!error) parts.unshift(`(?:${source.replace(/\\[^]|\[(?:\\[^]|[^\]\\])*\]/g, (m) => (m === '\\b' ? WORD_EDGE : m))})`);
  return { re: new RegExp(parts.join('|'), 'gi'), error };
}

const whole = (text) => text.replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g, ''); // no half of an emoji

function shorten(line, places) {
  if (line.length <= LONG_LINE) return line.trimEnd();
  if (!places) return `${whole(line.slice(0, PART))}…`;
  const parts = [];
  for (const [start, end] of places.sort((a, b) => a[0] - b[0])) {
    const last = parts.at(-1);
    const to = Math.min(line.length, end + PART);
    if (last && start - PART <= last[1]) last[1] = Math.max(last[1], to);
    else parts.push([Math.max(0, start - PART), to]);
  }
  return `${parts[0][0] ? '…' : ''}${parts.map(([from, to]) => whole(line.slice(from, to))).join(' … ')}${parts.at(-1)[1] < line.length ? '…' : ''}`;
}

// A row of a table says little without the names of its columns. For each row, the lines to give with it: the first of the
// table, and when rows of a single cell divide the table ("Models below 1B") also the nearest of them with the row that
// follows: two tables with only a title between them look the same, and that row has the names of the second one.
function tableHeads(lines) {
  const isRow = (n) => n >= 0 && lines[n].includes('\t') && lines[n].trim() !== '';
  const columns = (n) => lines[n].split('\t').length;
  const heads = []; // of each line, the same list for all the rows of a part
  lines.forEach((line, n) => {
    if (!isRow(n)) return;
    if (isRow(n - 1)) { heads[n] = heads[n - 1]; return; }
    let d = n - 1;
    while (d >= 0 && n - d <= 2 && lines[d].trim() && !isRow(d)) d--;
    const divided = d < n - 1 && isRow(d) && columns(d) === columns(n);
    // A cell on more columns leaves the next ones empty: the names go on in the second row.
    const first = divided ? heads[d].first : line.includes('\t\t') && isRow(n + 1) ? [n, n + 1] : [n];
    heads[n] = { first, all: divided ? [...first, ...Array.from({ length: n - d }, (_, i) => d + 1 + i)] : first };
  });
  return heads;
}

// list: the values of --find, a line is good when it has one of them. Returns { error } when they cannot be used, or
// { find, notes }. find(text, { csv }) gives { content, matches, missing }, or { error }.
export function finder(list, around) {
  const notes = [];
  const expressions = [];
  for (const words of list) {
    const { re, error, everything } = toExpression(words);
    if (everything) return { error: `--find "${words}" finds every line: take away the empty alternative ("a|") or what can be repeated zero times ("x*"); to read the whole page leave --find out` };
    if (error) notes.push(`--find "${words}" is not a valid regular expression (${error}): its words were looked for as they are written`);
    expressions.push(re);
  }

  const find = (text, { csv = false } = {}) => {
    const lines = text.normalize('NFC').replace(/[\u00ad\u200b\u2060\ufeff]/g, '').split(/\r\n?|\n/);
    const found = new Map(); // number of the line → where the words are, in a long one
    const missing = new Set(list);
    let matches = 0;
    const look = () => lines.forEach((line, n) => {
      if (!line.trim()) return;
      const t = plain(line);
      const places = new Map();
      let good = false;
      expressions.forEach((re, i) => {
        re.lastIndex = 0;
        if (!re.test(t)) return;
        good = true;
        missing.delete(list[i]);
        re.lastIndex = 0;
        if (t.length > LONG_LINE) for (const m of t.matchAll(re)) places.set(m.index, [m.index, m.index + Math.min(m[0].length, LONG_LINE)]);
      });
      if (!good) return;
      matches += places.size || 1;
      found.set(n, [...places.values()]);
    });
    try {
      vm.runInNewContext('look()', { look }, { timeout: TIME_MS });
    } catch (err) {
      return { error: err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT'
        ? `--find took more than ${TIME_MS / 1000} s on this page: use a simpler expression, without repetitions inside others such as (a+)+ or (.*)*`
        : `--find failed on this page: ${err.message}` };
    }

    // The lines around are counted without the empty ones.
    const full = lines.flatMap((line, n) => (line.trim() ? [n] : []));
    const order = new Map(full.map((n, i) => [n, i]));
    const heads = tableHeads(lines);
    const keep = new Set();
    for (const n of found.keys()) {
      const i = order.get(n);
      for (let k = Math.max(0, i - around); k <= Math.min(full.length - 1, i + around); k++) keep.add(k);
      if (csv) keep.add(0);
      else if (/\S *\t/.test(lines[n])) heads[n].all.forEach((h) => keep.add(order.get(h))); // not a line of code
    }
    const out = [];
    let before = null;
    for (const k of [...keep].sort((a, b) => a - b)) {
      if (before !== null && k > before + 1) out.push('[...]');
      out.push(shorten(lines[full[k]], found.get(full[k])));
      before = k;
    }
    return { content: out.join('\n'), matches, ...(matches && missing.size ? { missing: [...missing] } : {}) };
  };
  return { find, notes };
}
