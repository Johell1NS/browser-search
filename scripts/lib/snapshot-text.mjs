// Plain text of an accessibility snapshot. The snapshot is a YAML-like tree ("- link "Home" [e3]:"):
// markup, references and link addresses are left out, the words stay in the order of the page.

const INLINE = new Set(['text', 'link', 'emphasis', 'strong', 'code', 'superscript', 'subscript', 'insertion', 'deletion', 'mark', 'time', 'generic', 'img', 'button']);
// Elements whose content is one line of text, when it holds nothing but inline elements.
const ONE_LINE = new Set(['paragraph', 'heading', 'listitem', 'cell', 'gridcell', 'columnheader', 'rowheader', 'link', 'button', 'term', 'definition', 'caption', 'option', 'tab', 'menuitem', 'emphasis', 'strong']);

function unquote(s) {
  const t = s.trim();
  if (t.length > 1 && t[0] === '"' && t.endsWith('"')) {
    try { return JSON.parse(t); } catch { return t.slice(1, -1).replace(/\\(["\\])/g, '$1'); }
  }
  if (t.length > 1 && t[0] === "'" && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  return t;
}

// "- role "name" [attr]: value", also when the whole key is between single or double quotes.
function parseLine(line) {
  const m = line.match(/^(\s*)- (.*)$/);
  if (!m) return null;
  let rest = m[2];
  const quoted = rest.match(/^'((?:[^']|'')*)'(?=:|$)/) || rest.match(/^"((?:[^"\\]|\\.)*)"(?=:|$)/);
  let after = null;
  if (quoted) {
    after = rest.slice(quoted[0].length);
    rest = unquote(quoted[0]);
  }
  const node = rest.match(/^(\/?[\w-]+)(?: ("(?:[^"\\]|\\.)*"))?((?: \[[^\]]*\])*)/);
  if (!node) return { indent: m[1].length, role: 'text', name: '', value: rest, children: [] };
  if (after === null) after = rest.slice(node[0].length);
  return {
    indent: m[1].length,
    role: node[1],
    name: node[2] ? unquote(node[2]) : '',
    value: after.startsWith(':') ? unquote(after.slice(1)) : '',
    children: [],
  };
}

const CELL = new Set(['cell', 'gridcell', 'columnheader', 'rowheader']);

const flat = (t) => t.replace(/\s+/g, '').toLowerCase();

function lines(node) {
  if (node.role.startsWith('/')) return [];
  const parts = node.children.map(lines);
  let inner = parts.flat();
  if (node.value) inner.unshift(node.value);
  const words = flat(inner.join(''));
  // A row is one line. An empty cell counts too, or the next values would move to another column; the lines of a short
  // cell are divided by " / ".
  if (node.role === 'row' && inner.length && node.children.some((c) => CELL.has(c.role))) {
    const values = parts.filter((cell, i) => cell.length || CELL.has(node.children[i].role))
      .map((cell) => cell.join(cell.join('').length > 300 ? '\n' : ' / '));
    if (node.value) values.unshift(node.value);
    inner = [values.join('\t').replace(/\t+$/, '')];
  } else if (node.role === 'row' && inner.length) inner = [inner.join('\t')];
  else if (ONE_LINE.has(node.role) && node.children.every((c) => INLINE.has(c.role) || c.role.startsWith('/'))) {
    const text = inner.join(' ').replace(/ ([,.;:!?)])/g, '$1');
    inner = text ? [text] : [];
  }
  // The name of an element is usually the text of what it contains: it is not repeated. The name of an
  // iframe is only its technical name or its host.
  if (node.name && node.role !== 'iframe' && !words.includes(flat(node.name))) inner.unshift(node.name);
  return inner;
}

// An iframe with a consent box: it speaks of cookies from the start, it is not long and it has something to press.
function isConsentFrame(node) {
  const has = (n) => n.role === 'button' || n.role === 'checkbox' || n.children.some(has);
  const text = lines(node).join(' ');
  return /cookie|consent|privacy/i.test(text.slice(0, 300)) && text.length <= 6000 && has(node);
}

function withoutConsentFrames(node) {
  node.children = node.children.filter((c) => c.role !== 'iframe' || !isConsentFrame(c));
  node.children.forEach(withoutConsentFrames);
}

function iframeLines(node) {
  return node.role === 'iframe' ? lines(node) : node.children.flatMap(iframeLines);
}

// { text, iframeChars }: iframeChars is the length of the text that comes from the iframes.
export function snapshotToText(snapshot) {
  const root = { indent: -1, role: 'root', name: '', value: '', children: [] };
  const path = [root];
  for (const line of String(snapshot || '').split('\n')) {
    const node = parseLine(line);
    if (!node) continue;
    while (path[path.length - 1].indent >= node.indent) path.pop();
    path[path.length - 1].children.push(node);
    path.push(node);
  }
  withoutConsentFrames(root);
  // Lines with only spaces or icon-font characters (the private use area) say nothing.
  const join = (list) => list.filter((t) => /[^\s\u200B\uE000-\uF8FF]/.test(t)).join('\n').trim();
  return { text: join(lines(root)), iframeChars: join(iframeLines(root)).length };
}
