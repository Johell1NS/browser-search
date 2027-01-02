// Tables that draw only the rows in view (leaderboards, data grids): the others appear while the table is scrolled, and
// nothing in the page says that they are missing. Here the table is scrolled and all its rows are collected.
// Some of them also keep a hidden row, made of the longest value of each column, only to know how wide the columns are:
// its values come from different rows, so it must never be read as data.

const MAX_MS = 5000;
// A page that is still drawing its charts can stop for seconds: that time is not taken from the one for the tables.
const CALM_MS = 8000;
// A grid can be there before its rows, which come from elsewhere.
const EMPTY_MS = 4000;
const MAX_ROWS = 1000;

// Runs in the page. replace: each of these tables becomes a real <table> with all its rows, and the hidden rows are removed
// (for a tab that is only read and then closed). Otherwise the page stays as it was, scrolled where it was.
// Returns { tables, hidden, empty }. tables: { at, names, rows, total, complete, columns }, where "at" is the position of its <table>
// in the page (-1 without one), and "columns" how many it has when only some are drawn. hidden: [position of the table,
// position of the row in its body] of the rows that only measure. empty: how many grids still have no rows after emptyMs.
async function readVirtualTables({ replace, maxMs, calmMs, emptyMs, maxRows }) {
  const out = { tables: [], hidden: [], empty: 0 };
  const GRID = 'table, [role="grid"], [role="treegrid"], [role="table"]';
  if (!document.querySelector(GRID)) return out;
  const last = Date.now() + emptyMs + calmMs + maxMs;
  let end = last;
  // The time in which the page was stopped is given back, but never beyond the last moment.
  const pause = async (ms) => {
    const start = Date.now();
    await new Promise((r) => setTimeout(r, ms));
    const late = Date.now() - start - ms;
    if (late > 100) end = Math.min(last, end + late);
  };
  const shown = (el) => (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
  const say = (el) => (el.innerText || '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' / ');
  const byLeft = (a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left;

  // A row that only measures: hidden from screen readers and without height, but part of the layout. The rows closed by the
  // page (display: none) are content, and so are several hidden rows together.
  const measures = (tr, table) => {
    const mark = tr.closest('[aria-hidden="true"]');
    if (!mark || mark === table || !table.contains(mark)) return false;
    const style = getComputedStyle(tr);
    if (style.display === 'none' || getComputedStyle(tr.parentElement).display === 'none') return false;
    return style.visibility !== 'visible' || /^0(px)?$/.test(style.height);
  };
  const tablesNow = [...document.querySelectorAll('table')];
  const ghosts = new Set();
  tablesNow.forEach((table, at) => {
    const all = [...table.querySelectorAll('tbody tr')];
    const wide = [...table.rows].reduce((n, tr) => Math.max(n, tr.cells.length), 0);
    for (const body of table.tBodies) {
      const found = [...body.rows].filter((tr) => tr.cells.length === wide && measures(tr, table));
      if (found.length !== 1) continue;
      ghosts.add(found[0]);
      out.hidden.push([at, all.indexOf(found[0])]);
    }
  });

  const CELL = '[role="gridcell"], [role="cell"], [role="rowheader"], td, th';
  const HEAD = '[role="columnheader"], thead th';
  const ROW = '[role="row"], tr';
  // The names of the columns: in the box that scrolls, or just around it.
  const namesOf = (box) => {
    for (let el = box, n = 0; el && el !== document.body && n < 6; el = el.parentElement, n++) {
      const heads = [...el.querySelectorAll(HEAD)].filter(shown).sort(byLeft);
      if (!heads.length) continue;
      // Above the names of the columns there can be those of groups of columns.
      const low = heads.reduce((m, h) => Math.max(m, h.getBoundingClientRect().bottom), -Infinity);
      const own = heads.filter((h) => low - h.getBoundingClientRect().bottom < 3);
      return { names: own.map(say), lines: new Set(heads.map((h) => h.closest(ROW))).size, inside: el === box };
    }
    return { names: [], lines: 0, inside: false };
  };
  // The rows drawn now, from the top: { key, top, bottom, cells }. key: the number that the page gives to the row, or null when
  // it does not number them. Without roles or <tr>, the rows are the brothers with as many children as the columns.
  const rowsOf = (box, columns) => {
    const base = box.getBoundingClientRect().top - box.scrollTop;
    let found = [...box.querySelectorAll(ROW)].filter((r) => !ghosts.has(r) && !r.querySelector(HEAD))
      .map((el) => ({ el, cells: [...el.querySelectorAll(CELL)].filter((c) => c.parentElement.closest(ROW) === el) }));
    if (!found.some((r) => r.cells.length) && columns > 1) {
      let best = [];
      for (const el of box.querySelectorAll('*')) {
        if (el.children.length < 3 || el.children.length <= best.length || el.closest('table')) continue;
        const like = [...el.children].filter((c) => c.children.length === columns);
        if (like.length > best.length && like.length >= el.children.length * 0.6) best = like;
      }
      found = best.map((el) => ({ el, cells: [...el.children] }));
    }
    const lines = new Map();
    for (const { el, cells } of found) {
      if (!shown(el)) continue;
      // An empty line beside the names of the columns holds the boxes of the filters.
      if (!el.innerText.trim() && [...el.parentElement.children].some((c) => c !== el && c.querySelector(HEAD))) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.height) continue;
      const top = Math.round(rect.top - base);
      // A grid with fixed columns draws each row in pieces, at the same height.
      const near = [top, top - 1, top + 1].find((t) => lines.has(t)) ?? top;
      const line = lines.get(near) || { el, top, bottom: rect.bottom - base, cells: [], key: null };
      line.key ||= ['aria-rowindex', 'data-index', 'data-rowindex', 'row-index', 'data-item-index'].map((a) => el.getAttribute(a)).find((v) => v !== null && v !== '') ?? null;
      line.cells.push(...cells);
      lines.set(near, line);
    }
    const rows = [...lines.values()].filter((r) => r.cells.length > 1).sort((a, b) => a.top - b.top);
    const keyed = rows.every((r) => r.key !== null) && new Set(rows.map((r) => r.key)).size === rows.length;
    for (const r of rows) {
      if (!keyed) r.key = null;
      r.cells = r.cells.filter(shown).sort(byLeft).map(say);
    }
    return rows;
  };
  const textOf = (r) => r.cells.join('\t');
  const size = (t) => t.replace(/\s+/g, '').length;
  // The grids that show only the names of their columns, or a few words ("Loading").
  const emptyNow = () => [...document.querySelectorAll('[role="grid"], [role="treegrid"]')]
    .filter((g) => g.clientHeight >= 100 && shown(g) && size(g.innerText) - size([...g.querySelectorAll(HEAD)].map((h) => h.innerText).join('')) < 30)
    .filter((g, i, all) => !all.some((o) => o !== g && o.contains(g))).length;
  // Where the table begins and ends in the box: the largest element around its rows with no other text than theirs and the
  // names of the columns. It is as high as all the rows, also those not drawn; the box can hold other things too.
  const edges = (box, rows, names) => {
    const most = size(rows.map(textOf).join('')) * 1.2 + size(names.join('')) * 3 + 50;
    let around = rows[0].el.parentElement;
    while (around !== box && size(around.parentElement.innerText || '') <= most) around = around.parentElement;
    if (around === box) return { start: 0, stop: box.scrollHeight };
    const rect = around.getBoundingClientRect(), base = box.getBoundingClientRect().top - box.scrollTop;
    return { start: rect.top - base, stop: rect.bottom - base };
  };
  // Scrolls to a point and waits for the rows in view to be drawn and filled: a row can be there before its values.
  const go = async (box, top, names) => {
    box.scrollTop = top;
    let before = null;
    for (let n = 1; ; n++) {
      await pause(20);
      const rows = rowsOf(box, names.length);
      const high = rows.length ? rows[0].bottom - rows[0].top : 0;
      const { start, stop } = rows.length ? edges(box, rows, names) : {};
      // The names of the columns can be above the first row, up to 200 px.
      const full = rows.length && rows[0].top <= Math.max(box.scrollTop, start) + high + 200
        && rows[rows.length - 1].bottom >= Math.min(box.scrollTop + box.clientHeight, stop) - high && rows.every((r) => r.cells.some(Boolean));
      const now = rows.map(textOf).join('\n');
      if ((full && now === before) || n === 50 || Date.now() > end) return rows;
      before = now;
    }
  };
  // Adds to "all" the rows that are not there yet. The point where they begin is not taken from their position, which moves
  // when the page finds out how high the rows really are. met: some were there already, so none was skipped.
  const add = (all, byKey, now) => {
    if (!all.length || now.every((r) => r.key !== null && byKey.size)) {
      let met = !all.length, fresh = 0;
      for (const r of now) {
        const old = r.key === null ? null : byKey.get(r.key);
        if (old) { met = true; if (!old.cells.some(Boolean)) old.cells = r.cells; continue; }
        if (r.key !== null) byKey.set(r.key, r);
        all.push(r);
        fresh++;
      }
      return { met, fresh };
    }
    const texts = all.map(textOf), mine = now.map(textOf);
    let at = -1;
    const far = (p) => Math.abs(all[p].top - now[0].top);
    for (let p = 0; p < all.length; p++) {
      if (mine.every((t, j) => p + j >= all.length || texts[p + j] === t) && (at < 0 || far(p) < far(at))) at = p;
    }
    const fresh = at < 0 ? now.filter((r) => r.top > all[all.length - 1].top) : now.slice(all.length - at);
    all.push(...fresh);
    return { met: at >= 0, fresh: fresh.length };
  };

  const read = async (box) => {
    const { names, lines, inside } = namesOf(box);
    const first = rowsOf(box, names.length);
    if (first.length < 3) return null;
    // All the rows of a normal table are there from the start, up to its end.
    const { start, stop } = edges(box, first, names);
    if (Math.max(stop - first[first.length - 1].bottom, first[0].top - start) < (first[0].bottom - first[0].top) * 3) return null;
    const home = box.scrollTop;
    const all = [];
    const byKey = new Map();
    let complete = true;
    let tall = stop - start;
    // At the end of what can be scrolled. A box that the page has hidden meanwhile is not.
    const bottom = () => box.clientHeight > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    let now = await go(box, start, names);
    for (let step = 0; ; step++) {
      const { met, fresh } = add(all, byKey, now);
      if (!met) complete = false;
      const high = now.length ? now[now.length - 1].bottom - now[now.length - 1].top : 0;
      if (now.length) {
        const edge = edges(box, now, names);
        tall = Math.max(tall, edge.stop - edge.start);
        if (now[now.length - 1].bottom >= edge.stop - high / 2 - 2) break;
      }
      // Nothing taken away: a normal table, or a list that only grows.
      if (step >= 3 && now.length >= all.length) break;
      // The page does not give other rows.
      if (step && !fresh) { complete &&= bottom(); break; }
      // Never before the second step: one is not enough to see that rows are missing, and nothing would say so.
      if ((step && Date.now() > end) || all.length >= maxRows) { complete = false; break; }
      const next = now.length ? now[now.length - 1].bottom - high * 2 : 0;
      const from = box.scrollTop;
      now = await go(box, next > from + high ? next : from + box.clientHeight * 0.8, names);
      if (box.scrollTop <= from) { add(all, byKey, now); complete &&= bottom(); break; }
    }
    // The page has closed it while it was read, for example to open another tab: it shows something else now.
    if (!shown(box)) return null;
    const virtual = all.length > now.length;
    if (!virtual || !replace) { box.scrollTop = home; await pause(50); }
    if (!virtual) return null;
    const rows = all.map((r) => r.cells);
    const high = all.reduce((n, r) => n + r.bottom - r.top, 0) / all.length;
    const said = (name) => Number(box.closest(`[${name}]`)?.getAttribute(name)) || 0;
    // The lines with the names of the columns are counted too, and so are the rows of the other pages of the table.
    const count = said('aria-rowcount') - lines;
    if (count > rows.length + 2) complete = false;
    const wide = rows.reduce((n, r) => Math.max(n, r.length), 0);
    return {
      at: tablesNow.findIndex((t) => box.contains(t) || t.contains(box)),
      names: names.length === wide ? names : [],
      // Names that do not match the columns are not put above them, but they are not lost.
      others: names.length !== wide && inside ? names : [],
      rows,
      total: complete ? rows.length : Math.max(rows.length, count > 0 ? count : Math.round(tall / high)),
      complete,
      ...(said('aria-colcount') > wide ? { columns: said('aria-colcount') } : {}),
    };
  };

  // The innermost boxes first: one that holds a table already read has nothing else to give.
  const boxesNow = () => [...document.querySelectorAll('body *')].filter((el) => el.clientHeight >= 60 && el.scrollHeight > el.clientHeight + 40
    && /auto|scroll|overlay/.test(getComputedStyle(el).overflowY) && (el.matches(GRID) || el.closest(GRID) || el.querySelector(GRID))).reverse();
  for (const until = Date.now() + emptyMs; (out.empty = emptyNow()) && Date.now() < until;) await pause(100);
  let boxes = boxesNow();
  if (boxes.length) {
    const until = Date.now() + calmMs;
    for (let calm = 0, tick = Date.now(); calm < 3 && tick < until;) {
      await pause(20);
      calm = Date.now() - tick < 120 ? calm + 1 : 0;
      tick = Date.now();
    }
    boxes = boxesNow();
  }
  end = Math.min(last, Date.now() + maxMs);
  const done = [];
  for (const box of boxes) {
    if (Date.now() > last) break;
    if (done.some((d) => box.contains(d)) || !shown(box)) continue;
    let table = null;
    try { table = await read(box); } catch (e) { /* the page changed meanwhile: it stays as it is */ }
    if (!table) continue;
    done.push(box);
    out.tables.unshift(table);
    if (!replace) continue;
    const real = document.createElement('table');
    const line = (parent, tag, cells) => {
      const tr = parent.appendChild(document.createElement('tr'));
      for (const text of cells) tr.appendChild(document.createElement(tag)).textContent = text;
    };
    if (table.others.length) real.appendChild(document.createElement('caption')).textContent = table.others.join(' | ');
    if (table.names.length) line(real.appendChild(document.createElement('thead')), 'th', table.names);
    const body = real.appendChild(document.createElement('tbody'));
    for (const r of table.rows) line(body, 'td', r);
    // A button can hold the whole table (to drop a file on it), and what is in a button is not read as content.
    const place = box.closest('button') || box;
    place.replaceWith(real);
    done[done.length - 1] = real;
  }
  if (replace) for (const tr of ghosts) tr.remove();
  return out;
}

const call = (options) => `(${readVirtualTables})(${JSON.stringify({ maxMs: MAX_MS, calmMs: CALM_MS, emptyMs: 0, maxRows: MAX_ROWS, ...options })})`;

export const READ_TABLES_EXPR = call({ replace: false });

// For a page whose text is going to be read. evaluate(expression) gives the value of an expression in the page, or null.
//   draw(leftMs)   makes the tables whole, in at most leftMs. True when something has changed: a text read before is old. It
//                  is called again after the reading, because a page that is still drawing itself can add a table meanwhile.
//   missing()      what could not be read, as a list of texts, or null
export function tableReader(evaluate) {
  const cut = [];
  let empty = 0, calls = 0;
  return {
    async draw(leftMs = Infinity) {
      if (leftMs < 1000) return false;
      const emptyMs = calls++ ? 0 : Math.min(EMPTY_MS, leftMs / 4);
      const maxMs = Math.min(MAX_MS, (leftMs - emptyMs) / 2);
      const found = await evaluate(call({ replace: true, emptyMs, maxMs, calmMs: Math.min(CALM_MS, leftMs - emptyMs - maxMs) }));
      if (!found) return false;
      const filled = found.empty < empty;
      empty = found.empty;
      cut.push(...(cutTables(found) || []));
      return filled || found.tables.length + found.hidden.length > 0;
    },
    missing() {
      const list = [...cut, ...(empty ? ['no rows at all (it is empty, or the page had not filled it yet)'] : [])];
      return list.length ? list : null;
    },
  };
}

// What is missing from the tables that were not read whole, as text, or null.
export function cutTables(found) {
  const cut = (found?.tables || []).flatMap((t) => [
    ...(t.complete ? [] : [`${t.rows.length} rows read, of about ${t.total}`]),
    ...(t.columns ? [`${Math.max(...t.rows.map((r) => r.length))} columns read, of ${t.columns}`] : []),
  ]);
  return cut.length ? cut : null;
}

// Corrects the "structure" that Camofox adds to a snapshot, made of the rows that are in the page: without the rows that only
// measure, and with all the rows of the tables that draw only some of them.
export function fixStructure(structure, found) {
  if (!structure || !found || !(found.hidden.length || found.tables.length)) return structure;
  const tables = structure.tables ||= [];
  const limits = structure.evidenceLimits ||= [];
  const say = (table, rowCount, rowsTruncated) => {
    Object.assign(table, { rowCount, rowsTruncated });
    const limit = limits.find((l) => l.tableId === table.tableId);
    if (limit) Object.assign(limit, { availableDimensions: table.headers, visibleRowCount: rowCount, rowsTruncated });
  };
  for (const [at, row] of [...found.hidden].reverse()) {
    const table = tables[at];
    if (!table) continue;
    if (row < table.rows.length) table.rows.splice(row, 1);
    // No other row: the real ones are elsewhere in the page, or not drawn (a closed tab).
    say(table, table.rowCount - 1, table.rowsTruncated || table.rowCount === 1);
  }
  found.tables.forEach((t, i) => {
    let table = tables[t.at];
    if (!table) {
      table = { tableId: `virtual-${i + 1}`, headers: [] };
      tables.push(table);
      limits.push({ source: 'table', tableId: table.tableId });
    }
    const names = t.names.length ? t.names : t.others.length ? t.others : table.headers;
    Object.assign(table, { headers: names, columns: names, rows: t.rows });
    say(table, t.total, !t.complete);
    if (t.columns) Object.assign(table, { columnCount: t.columns, columnsTruncated: true });
  });
  return structure;
}
