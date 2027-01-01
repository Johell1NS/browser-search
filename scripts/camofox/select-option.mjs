// tab select: chooses an option of a menu, native (<select>) or built by the page (ARIA listbox, Gradio, Radix, MUI...).
// The snapshot gives no ref to the options, and the server can only select those of a native menu: for the others
// the menu is opened with its ref, the option is found in the page and marked, and the server does a real click on it.

const OPEN_MS = 5000;
const RETRY_MS = 1000;
const CLOSE_MS = 1500;
const POLL_MS = 250;
const MARK = { option: "data-bs-option", seen: "data-bs-seen", trigger: "data-bs-trigger" };

// Runs in the page. Steps: "native" looks in the <select> menus; "before" marks what is visible before the click that
// opens the menu; "find" looks for the option and marks it; "point" gives the place of a marked element; "events" sends
// it a click by script; "check" says if the option was chosen; "clean" removes the marks.
function inPage(MARK, step, wanted, mark) {
  const all = [];
  const visit = (root) => { for (const el of root.querySelectorAll("*")) { all.push(el); if (el.shadowRoot) visit(el.shadowRoot); } };
  visit(document);

  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const want = clean(wanted);
  const same = (name) => name === want;
  // The same name apart from capitals and from the symbols around it (flags, check marks, asterisks). Nothing else:
  // "C" is not "C++", "5" is not "-5".
  const symbols = /^[\s\p{So}\p{Sk}\p{M}\p{Cf}*:•·]*$/u;
  const similar = (name) => {
    const at = name.toLowerCase().indexOf(want.toLowerCase());
    return at >= 0 && symbols.test(name.slice(0, at)) && symbols.test(name.slice(at + want.length));
  };
  const shown = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 1 && box.height > 1 && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true }));
  };
  const frames = all.filter((el) => /^I?FRAME$/.test(el.tagName) && shown(el)).map((el) => el.src).filter((src) => /^https?:/.test(src));

  if (step === "native") {
    const options = all.filter((el) => el.tagName === "SELECT").flatMap((s) => [...s.options]);
    const off = (o) => o.disabled || (o.parentElement.tagName === "OPTGROUP" && o.parentElement.disabled);
    for (const match of [(o) => same(clean(o.label)), (o) => o.value === wanted, (o) => similar(clean(o.label))]) {
      const found = options.filter(match);
      const usable = found.find((o) => !off(o));
      if (found.length) return usable ? { label: usable.label, frames } : { disabled: clean(found[0].label), frames };
    }
    return { frames };
  }

  const namesOf = (el) => [clean(el.getAttribute("aria-label")), clean(el.innerText)].filter(Boolean);
  const options = all.filter((el) => el.matches('[role="option"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="menuitem"], [role="treeitem"]') && shown(el));
  // Some libraries keep the options for screen readers in a box of zero size, and show others without a role.
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const box = p.getBoundingClientRect();
      if ((box.width < 2 || box.height < 2) && getComputedStyle(p).overflow !== "visible") return true;
    }
    return false;
  };
  // Elements with only that text. The length is checked first: innerText is slow on big elements.
  const texts = () => all.filter((el) => el.childElementCount < 6 && el.textContent.length < want.length + 200
    && !/^(SCRIPT|STYLE|OPTION|SELECT|TITLE)$/.test(el.tagName) && namesOf(el).some((n) => same(n) || similar(n)) && shown(el));
  let focus = document.activeElement;
  while (focus?.shadowRoot?.activeElement) focus = focus.shadowRoot.activeElement;
  const trigger = focus?.closest('[aria-expanded], [role="combobox"], [aria-haspopup]') || null;
  // The options of the menu where the focus is, when it is open. Other lists of options can be always visible.
  const ids = trigger?.getAttribute("aria-expanded") === "true" ? `${trigger.getAttribute("aria-controls") || ""} ${trigger.getAttribute("aria-owns") || ""}`.split(/\s+/).filter(Boolean) : [];
  const own = options.filter((el) => ids.some((id) => el.closest(`[id="${CSS.escape(id)}"]`)));

  if (step === "before") {
    for (const el of [...options, ...texts()]) el.setAttribute(MARK.seen, "");
    return { open: own.length > 0 };
  }

  if (step === "find") {
    if (trigger) trigger.setAttribute(MARK.trigger, "");
    if (focus?.tagName === "SELECT") return { names: [...focus.options].map((o) => clean(o.label)), native: true };
    for (const el of all) if (el.hasAttribute(MARK.seen) && !shown(el)) el.removeAttribute(MARK.seen); // new, if it comes back
    const fresh = options.filter((el) => !el.hasAttribute(MARK.seen));
    const menu = fresh.length ? fresh : own;
    const real = menu.filter((el) => !clipped(el));
    let found = real.filter((el) => namesOf(el).some(same));
    if (!found.length) found = real.filter((el) => namesOf(el).some(similar));
    // Without roles: the text that appeared with the click, in its innermost element.
    if (!real.length) {
      found = texts().filter((el) => !el.hasAttribute(MARK.seen) && !clipped(el));
      found = found.filter((el) => !found.some((other) => other !== el && el.contains(other)));
      if (found.some((el) => namesOf(el).some(same))) found = found.filter((el) => namesOf(el).some(same));
    }
    const names = [...new Set(menu.map((el) => namesOf(el)[0]).filter(Boolean))];
    const state = { names, closed: Boolean(trigger) && trigger.getAttribute("aria-expanded") !== "true", frames };
    if (!found.length || new Set(found.map((el) => namesOf(el)[0])).size > 1) return state;
    if (found[0].closest('[aria-disabled="true"], [disabled]')) return { ...state, disabled: namesOf(found[0])[0] };
    found[0].setAttribute(MARK.option, "");
    return { ...state, found: namesOf(found[0])[0] };
  }

  const marked = (name) => all.find((el) => el.hasAttribute(name));
  if (step === "point") {
    const el = marked(mark);
    if (!el) return {};
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    const box = el.getBoundingClientRect();
    const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2);
    const hit = el.getRootNode().elementFromPoint(x, y);
    return { at: { x, y }, free: Boolean(hit) && (el.contains(hit) || hit.contains(el)) };
  }
  if (step === "events") {
    const el = marked(mark);
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) el?.dispatchEvent(new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, { bubbles: true, cancelable: true, composed: true, button: 0 }));
    return {};
  }
  if (step === "check") {
    const el = marked(MARK.option);
    return { open: Boolean(el) && shown(el) && !["aria-selected", "aria-checked"].some((a) => el.closest(`[${a}]`)?.getAttribute(a) === "true") };
  }

  for (const el of all) for (const mark of Object.values(MARK)) el.removeAttribute(mark);
  return {};
}

const listed = (names) => `${names.slice(0, 60).join(" | ")}${names.length > 60 ? ` | ... (${names.length} in all)` : ""}`;

// Returns { selected }, the name of the option chosen, with a warning when it does not look chosen. When nothing can be
// chosen it throws an error that says why.
async function selectOption(client, tabId, ref, wanted) {
  const run = async (...args) => (await client.evaluate(tabId, `(${inPage})(${[MARK, ...args].map((a) => JSON.stringify(a)).join(", ")})`))?.result || {};
  const pause = () => new Promise((r) => setTimeout(r, POLL_MS));
  // One click at the place of the element. With a selector the server would repeat a click that closes the menu before
  // it ends, then look for the vanished option for 30 s and close the tab.
  const clickMark = async (mark) => {
    let last;
    for (let i = 0; i < 8; i++) { // still and not covered: a menu can open with an animation
      const now = await run("point", wanted, mark);
      if (now.free && last?.free && now.at.x === last.at.x && now.at.y === last.at.y) {
        return client.request("POST", `/tabs/${tabId}/click`, { body: { userId: client.USER_ID, coordinates: now.at } });
      }
      last = now;
      await pause();
    }
    return run("events", wanted, mark);
  };

  // With a name that is not in a native menu the server waits 30 s, so it is looked up first. The menus in the frames
  // cannot be seen from here: there the server tries with the name as it is.
  const native = await run("native", wanted);
  if (native.label || native.frames?.length) {
    try {
      await client.select(tabId, ref, native.label ?? wanted);
      return { selected: native.label ?? wanted };
    } catch (err) {
      if (err.status !== 500) throw err; // 500: it is not a native menu
    }
  }

  let state = {};
  let open = false;
  try {
    const before = await run("before", wanted);
    if (before.open) state = await run("find", wanted);
    if (!state.found && !state.disabled) {
      await client.click(tabId, ref);
      // Some menus open when the button goes down: the server takes the click for failed, and the second one closes
      // them. Others were already open. They are opened with the keyboard, or else with one more click.
      const others = [() => client.press(tabId, "ArrowDown"), () => clickMark(MARK.trigger)];
      const start = Date.now();
      let tried = start;
      for (;;) {
        state = await run("find", wanted);
        if (state.found || state.disabled || state.native || Date.now() - start > OPEN_MS) break;
        if (state.closed && !state.names.length && others.length && Date.now() - tried > RETRY_MS) {
          await others.shift()().catch(() => {});
          tried = Date.now();
        }
        await pause();
      }
    }
    if (state.found) {
      await clickMark(MARK.option);
      const end = Date.now() + CLOSE_MS;
      // Without an answer the choice has opened another page.
      while ((open = Boolean((await run("check", wanted).catch(() => ({}))).open)) && Date.now() < end) await pause();
    } else if (state.names?.length && !state.native) {
      await client.press(tabId, "Escape").catch(() => {}); // open, it can hide the rest of the page from the next snapshot
    }
  } finally {
    await run("clean", wanted).catch(() => {});
  }
  if (state.found) return { selected: state.found, ...(open ? { warning: "The menu is still open and the option does not look selected: check with a snapshot." } : {}) };

  const off = state.disabled || ((state.native || !state.names?.length) && native.disabled);
  if (off) throw new Error(`The option "${off}" is disabled.`);
  if (state.names?.length) throw new Error(`No option "${wanted}" in this menu. Its options: ${listed(state.names)}.${state.native ? "" : ' A long menu can show only a part of them: type some letters of the name in its field with "tab type", then repeat "tab select".'}`);
  const inFrame = state.frames?.length ? ` If the menu is inside a frame, open the address of the frame with "tab open": ${state.frames.slice(0, 3).join(" ")}` : "";
  throw new Error(`No menu with the option "${wanted}" opened from ${ref}: take a new snapshot and check the ref.${inFrame}`);
}

export { selectOption };
