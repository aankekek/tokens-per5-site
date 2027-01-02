// Buttery 4. Made by add.mjs, don't edit. 7e4ea77086a9
// Buttery: smooth movement for the controls of any page. Goes with buttery.css. No dependencies. Don't edit this file.
// From the Buttery skill, https://buttery.jeddah.dev (MIT)
//
//   start()                      once: every bt- control on the page gets its movement, also those that come later
//
//   When you change something yourself (plain JavaScript):
//   change(box, el, { side })    new content takes the place of the old one. side: 1 forward, -1 back, 0 no direction. The box follows its height
//   enter(el, { x, y })          el fades in, from where it came
//   leave(el, { x, y })          el fades out and is removed
//   grow(box, change)            runs change(), then the box goes to its new height
//   glide(els, change)           runs change(), then each element slides over from where it was
//   show(el, on)                 opens or closes something that takes up space, with its hidden attribute
//   swap(el, text)               a number or word makes room for the next one
//   nudge(el)                    a small shake: this one is still missing
//   together(change, button)     the whole page takes its new look as one picture (light and dark)
//   toast(text, { action, run }) a message at the bottom
//
//   When something else changes it (a framework, HTMX, innerHTML). Each takes the element and gives back a function that stops it:
//   flow(list)                   what is added fades in, what is removed fades out, the rest slides to its new place
//   growing(box)                 the box follows the height of the one box inside it
//   marker(box)                  a marker slides to the chosen child
//   light(box)                   one highlight glides after the pointer, from row to row
//   select(box)                  a dropdown from the <select> inside, for one value or several

const EASE = 'cubic-bezier(.2, .7, .2, 1)';
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const pace = () => parseFloat(css('--bt-pace')) || 1;
/** Is there somebody to see it? */
const can = el => !!el?.isConnected && !document.hidden && pace() > .01 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const move = (el, frames, ms, more) => el.animate(frames, { duration: ms * pace(), easing: css('--bt-ease') || EASE, ...more });
const rtl = el => getComputedStyle(el).direction === 'rtl';
const make = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  el.append(...kids.filter(k => k !== null && k !== undefined)); return el;
};
let ids = 0;
/** Code and frameworks set value, checked and selected without an event. This runs after() then. Gives back a function that ends it. */
const hear = (el, proto, name, after) => {
  const own = Object.getOwnPropertyDescriptor(el, name), base = own || Object.getOwnPropertyDescriptor(proto, name); if (!base?.set) return () => {};      // own: React keeps track of the same property
  Object.defineProperty(el, name, { configurable: true, enumerable: base.enumerable, get() { return base.get.call(el); }, set(v) { base.set.call(el, v); after(); } });
  return () => { own ? Object.defineProperty(el, name, own) : delete el[name]; };
};

/* ---------- moving something yourself ---------- */
export function enter(el, { x = 0, y = 0, ms = 220 } = {}) {
  if (can(el)) move(el, [{ opacity: 0, translate: `${rtl(el) ? -x : x}px ${y}px` }, {}], ms);
  return el;
}
export function leave(el, { x = 0, y = 0, ms = 160 } = {}) {
  if (!can(el)) { el?.remove(); return Promise.resolve(); }
  el.inert = true;
  return move(el, [{}, { opacity: 0, translate: `${rtl(el) ? -x : x}px ${y}px` }], ms, { fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
}

const sizing = new WeakMap();
const resize = (box, from, ms) => {
  sizing.get(box)?.cancel(); const to = box.getBoundingClientRect().height;
  if (Math.abs(to - from) > 1.5) sizing.set(box, move(box, [{ height: from + 'px', overflow: 'clip', boxSizing: 'border-box' }, { height: to + 'px', overflow: 'clip', boxSizing: 'border-box' }], ms));
};
export function grow(box, change, ms = 240) {
  if (!can(box)) return change();
  const from = box.getBoundingClientRect().height, result = change(); resize(box, from, ms); return result;
}
export function change(box, content, { side = 0 } = {}) {
  grow(box, () => box.replaceChildren(...[content].flat())); for (const el of box.children) enter(el, side ? { x: side * 20 } : { y: 8 });
  return content;
}
export function glide(els, change, ms = 280) {
  const old = [...els].filter(can).map(el => [el, el.getBoundingClientRect()]), result = change();
  for (const [el, a] of old) {
    const b = el.getBoundingClientRect(); if (!b.width) continue;
    if (!a.width) enter(el); else if (Math.hypot(a.left - b.left, a.top - b.top) > 1) move(el, [{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: 'none' }], ms);
  }
  return result;
}
const showing = new WeakMap();
export function show(el, on = true) {
  const running = showing.get(el); if (running ? running.on === on : !el.hidden === on) return;
  // from how it looks now, also in the middle of opening
  const height = el.hidden ? 0 : el.getBoundingClientRect().height, opacity = el.hidden ? 0 : getComputedStyle(el).opacity;
  running?.move.cancel(); showing.delete(el); el.hidden = false;
  if (!can(el) || (!on && !height)) { el.hidden = !on; return; }
  const open = { height: el.getBoundingClientRect().height + 'px', opacity: 1, overflow: 'clip', boxSizing: 'border-box' }, now = { ...open, height: height + 'px', opacity }, shut = { ...open, height: 0, minHeight: 0, paddingBlock: 0, marginBlock: 0, borderBlockWidth: 0, opacity: 0 };
  const m = move(el, on ? [height ? now : shut, open] : [now, shut], 200);
  showing.set(el, { on, move: m }); m.onfinish = () => { showing.delete(el); el.hidden = !on; };
}
const words = new WeakMap();
export function swap(el, next, { way, ms = 220, y = 8 } = {}) {
  next = String(next); const old = words.get(el) ?? el.textContent; if (old === next) return;
  words.set(el, next);
  if (!can(el)) { el.textContent = next; return; }
  const from = el.getBoundingClientRect().width, look = getComputedStyle(el), number = s => parseFloat(s.replace(/[^\d.-]/g, '')), up = way ?? (number(next) < number(old) ? -1 : 1);
  if (look.position === 'static') el.style.position = 'relative'; if (look.display === 'inline') el.style.display = 'inline-block'; el.style.whiteSpace = 'nowrap';
  const now = make('span', { style: 'display:inline-block' }, next), gone = make('span', { 'aria-hidden': 'true', style: 'position:absolute;inset-inline-start:0;top:0;pointer-events:none' }, old);
  sizing.get(el)?.cancel(); el.replaceChildren(now, gone); const to = el.getBoundingClientRect().width;
  if (Math.abs(to - from) > .5) sizing.set(el, move(el, [{ width: from + 'px' }, { width: to + 'px' }], ms));
  move(now, [{ opacity: 0, translate: `0 ${y * up}px` }, {}], ms); move(gone, [{ opacity: 1 }, { opacity: 0, translate: `0 ${-y * up}px` }], ms * .8, { fill: 'forwards' }).onfinish = () => gone.remove();
}
export function nudge(el) {
  if (!el) return;
  el.scrollIntoView({ block: 'nearest', behavior: can(el) ? 'smooth' : 'auto' });
  if (can(el)) move(el, [{ translate: '0' }, { translate: '6px 0', offset: .25 }, { translate: '-4px 0', offset: .55 }, { translate: '2px 0', offset: .8 }, { translate: '0' }], 420);
}
let picture = null;
export function together(change, button) {
  const page = document.documentElement;
  if (!document.startViewTransition || !can(page)) return change();
  page.classList.add('bt-at-once'); button?.classList.add('bt-lifted');        // no separate colour fades underneath, but the pressed button stays live
  const now = picture = document.startViewTransition(change);
  now.ready.catch(() => {});                                                   // a second press skips the first fade, which is fine
  now.finished.catch(() => {}).finally(() => { if (picture === now) { page.classList.remove('bt-at-once'); button?.classList.remove('bt-lifted'); } });
}

/* ---------- keeping something moving ---------- */
const flows = new WeakMap();
export function flow(list, { ms = 280 } = {}) {
  if (!list || flows.has(list)) return flows.get(list);
  let places = new Map(), tall = 0, run = null;
  const seen = el => el.nodeType === 1 && !el.hasAttribute('data-bt-ghost') && (el.offsetWidth || el.offsetHeight);
  const note = () => { places = new Map([...list.children].filter(seen).map(el => [el, [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]])); tall = list.getBoundingClientRect().height; };
  const shift = el => (getComputedStyle(el).translate.match(/-?[\d.]+(?=px)/g) || []).map(Number);          // where a running slide has it right now
  const ghost = (el, [x, y, w, h], before) => {                                                             // a copy fades out where the real one was
    const g = el.cloneNode(true); for (const n of [g, ...g.querySelectorAll('[id]')]) n.removeAttribute('id');
    g.hidden = false; g.inert = true; g.setAttribute('data-bt-ghost', ''); g.setAttribute('aria-hidden', 'true');
    g.style.cssText += `;position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;margin:0;translate:none;pointer-events:none`;
    list.insertBefore(g, before?.parentNode === list ? before : null); move(g, [{ opacity: 1 }, { opacity: 0 }], ms * .6, { fill: 'forwards' }).onfinish = () => g.remove();
  };
  const look = new MutationObserver(records => {
    records = records.filter(r => (r.type === 'attributes' ? r.target.parentNode === list : [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && !n.hasAttribute('data-bt-ghost'))));
    if (!records.length) return;
    const old = places, from = tall; run?.cancel(); note(); watchSizes();
    if (!can(list) || old.size + places.size > 160) return;
    const gone = new Map(); for (const r of records) for (const n of r.type === 'attributes' ? [r.target] : r.removedNodes) if (old.has(n) && !places.has(n)) gone.set(n, r.type === 'attributes' ? n.nextSibling : r.nextSibling);
    for (const [el, before] of gone) ghost(el, old.get(el), before);
    for (const [el, [x, y]] of places) {
      const was = old.get(el); if (!was) { move(el, [{ opacity: 0, translate: '0 6px' }, {}], 220, { delay: old.size ? 50 * pace() : 0, fill: 'backwards' }); continue; }      // a moment later, when its neighbours have made room
      if (was[0] === x && was[1] === y) continue;
      const [ox = 0, oy = 0] = shift(el); move(el, [{ translate: `${was[0] + ox - x}px ${was[1] + oy - y}px` }, { translate: 'none' }], ms);
    }
    const to = list.getBoundingClientRect().height; if (Math.abs(to - from) > 1.5) run = move(list, [{ height: from + 'px', boxSizing: 'border-box' }, { height: to + 'px', boxSizing: 'border-box' }], ms);
  });
  const sizes = new ResizeObserver(() => { note(); }), watchSizes = () => { sizes.disconnect(); sizes.observe(list); for (const el of places.keys()) sizes.observe(el); };
  if (getComputedStyle(list).position === 'static') list.style.position = 'relative';
  note(); watchSizes(); look.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  const stop = () => { look.disconnect(); sizes.disconnect(); flows.delete(list); }; flows.set(list, stop); return stop;
}
export function growing(box, { ms = 240 } = {}) {
  const inside = box?.firstElementChild; if (!inside) return;
  let last = box.getBoundingClientRect().height, run = null;
  const watch = new ResizeObserver(() => {
    const from = run?.playState === 'running' ? box.getBoundingClientRect().height : last; run?.cancel(); const to = last = box.getBoundingClientRect().height;
    const itself = inside.getAnimations({ subtree: true }).some(a => /height|grid-template/.test(a.transitionProperty || '') || a.effect?.getKeyframes().some(k => 'height' in k));    // something inside already opens smoothly
    if (!itself && can(box) && Math.abs(to - from) > 1.5) run = move(box, [{ height: from + 'px', overflow: 'clip', boxSizing: 'border-box' }, { height: to + 'px', overflow: 'clip', boxSizing: 'border-box' }], ms);
  });
  watch.observe(inside); return () => watch.disconnect();
}
const CHOSEN = ':is([aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-checked="true"], [aria-pressed="true"], [data-on], label:has(input:checked))';
export function marker(box) {
  if (!box) return;
  const stop = new AbortController(), role = box.getAttribute('role'), keys = /^(tablist|radiogroup)$/.test(role) && !box.querySelector('input');
  if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  const place = slide => {
    const on = box.querySelector(CHOSEN);
    if (keys) for (const b of box.querySelectorAll('[role="tab"], [role="radio"]')) b.tabIndex = b === on || !on ? 0 : -1;
    if (!on?.offsetWidth) { box.removeAttribute('data-bt-marker'); return; }
    let x = 0, y = 0; for (let n = on; n && n !== box; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    // the first time it is simply there, and a new size is not a choice: only then it slides
    const to = slide && box.hasAttribute('data-bt-marker') ? 'moves' : 'still'; if (box.getAttribute('data-bt-marker') !== to) box.setAttribute('data-bt-marker', to);
    for (const [k, v] of Object.entries({ x, y, w: on.offsetWidth, h: on.offsetHeight })) box.style.setProperty('--bt-' + k, v + 'px');
    if (slide && box.scrollWidth > box.clientWidth) box.scrollTo({ left: x + on.offsetWidth / 2 - box.clientWidth / 2, behavior: can(box) ? 'smooth' : 'auto' });
  };
  let was = null; const check = () => { const on = box.querySelector(CHOSEN); if (on !== was) { was = on; place(true); } };
  box.addEventListener('change', check, { signal: stop.signal }); box.closest('form')?.addEventListener('reset', () => setTimeout(check), { signal: stop.signal });
  if (keys) box.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 1, End: 1 }[e.key], all = [...box.querySelectorAll(':is([role="tab"], [role="radio"]):not(:disabled, [aria-disabled="true"])')], at = all.indexOf(e.target); if (!d || at < 0) return;
    e.preventDefault(); const to = e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : all[(at + (/Left|Right/.test(e.key) && rtl(box) ? -d : d) + all.length) % all.length]; to.focus(); to.click();
  }, { signal: stop.signal });
  const hooked = new Map(), hooks = () => { for (const i of box.querySelectorAll('input')) if (!hooked.has(i)) hooked.set(i, hear(i, HTMLInputElement.prototype, 'checked', () => queueMicrotask(check))); }; hooks();
  const look = new MutationObserver(() => { hooks(); check(); }); look.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'aria-checked', 'aria-pressed', 'data-on'] });
  const sizes = new ResizeObserver(() => place(false)); sizes.observe(box); for (const el of box.children) sizes.observe(el);
  const turned = new MutationObserver(() => place(false)); turned.observe(document.documentElement, { attributes: true, attributeFilter: ['dir', 'lang'] });
  was = box.querySelector(CHOSEN); place(false);
  return () => { stop.abort(); look.disconnect(); turned.disconnect(); for (const end of hooked.values()) end(); sizes.disconnect(); box.removeAttribute('data-bt-marker'); };
}

/* ---------- the light: one highlight that glides after the pointer ---------- */
const ROWS = 'a, button, label, li, tr, summary, [role="option"], [role^="menuitem"], [role="tab"], [data-bt-row]', DEAD = '[role="presentation"], [role="separator"], [aria-disabled="true"], :disabled, .bt-group, hr', lit = new WeakMap();
// Where the light is concerns only the light. Without this, Chrome and Edge style every row of the box again for each step, and with a long list a slow laptop can't do that in time. Only there: in Safari the light would stand still.
if (globalThis.navigator?.userAgentData && globalThis.CSS?.registerProperty) for (const k of ['lx', 'ly', 'lw', 'lh']) try { CSS.registerProperty({ name: '--bt-' + k, syntax: '<length>', inherits: false, initialValue: '0px' }); } catch { /* the kit is on this page twice */ }
/** Tells the light where a row is. */
function lay(box, row) {
  let x = 0, y = 0; for (let n = row; n && n !== box; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  const c = rtl(box) && getComputedStyle(box), bar = c ? box.offsetWidth - box.clientWidth - parseFloat(c.borderLeftWidth) - parseFloat(c.borderRightWidth) : 0; if (bar > 4 && box.clientLeft < parseFloat(c.borderLeftWidth) + bar / 2) x -= bar;        // Safari: a scroll bar on the left counts for the rows, but not for the light
  for (const [k, v] of Object.entries({ lx: x, ly: y, lw: row.offsetWidth, lh: row.offsetHeight })) box.style.setProperty('--bt-' + k, v + 'px');
}
/** Moves the light of a box to one of its rows, or turns it off. It comes on where the row is. From then on it slides, always from where it is right now, also when it was just going out. `anew`: don't slide this time. */
export function shine(box, row = null, anew = false) {
  const was = lit.get(box) || null; if (was === row) return; was?.removeAttribute('data-active'); lit.set(box, row);
  if (row && !anew && !box.hasAttribute('data-bt-lit') && box.style.getPropertyValue('--bt-lw') && getComputedStyle(box, '::after').opacity > .05) box.setAttribute('data-bt-lit', '');
  if (!row) { box.removeAttribute('data-bt-lit'); return; }
  row.setAttribute('data-active', ''); lay(box, row);
  if (!box.hasAttribute('data-bt-lit')) { void getComputedStyle(box, '::after').translate; box.setAttribute('data-bt-lit', ''); }
}
export function light(box, { rows } = {}) {
  if (!box) return; const is = rows || box.dataset.btRows || ROWS, stop = new AbortController(), on = (type, run) => box.addEventListener(type, run, { signal: stop.signal });
  if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  const rowOf = target => { let row = null; for (let n = target; n && n !== box; n = n.parentElement) if (n.matches(is) && !n.matches(DEAD)) row = n; return row; };          // the outermost: <li><a> is one row
  on('pointermove', e => { const row = e.pointerType !== 'touch' && rowOf(e.target); if (row) shine(box, row); });        // between two rows it stays where it is
  on('pointerleave', () => shine(box)); on('focusin', e => { if (e.target.matches(':focus-visible')) shine(box, rowOf(e.target)); }); on('focusout', e => { if (!box.contains(e.relatedTarget)) shine(box); });
  const sizes = new ResizeObserver(() => { const row = lit.get(box); if (!row) return; shine(box); if (row.isConnected) { void box.offsetWidth; shine(box, row, true); } }); sizes.observe(box);
  const rowsChanged = new MutationObserver(() => { const row = lit.get(box); if (row) box.contains(row) ? lay(box, row) : shine(box); }); rowsChanged.observe(box, { childList: true, subtree: true });       // rows came or went, and the box kept its size
  return () => { stop.abort(); sizes.disconnect(); rowsChanged.disconnect(); shine(box); };
}

/* ---------- the dropdown ---------- */
/** Puts a menu at its button: below it, or above when there is more room, and always inside the window. It is measured: a guess that is a few pixels short gives a scroll bar for nothing. */
/** The button was scrolled away: out of the window, or out of the box it is in. */
function gone(button) {
  const at = button.getBoundingClientRect(); if (at.bottom < 0 || at.top > innerHeight) return true;
  for (let n = button.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).overflow !== 'visible') { const r = n.getBoundingClientRect(); if (at.bottom <= r.top || at.top >= r.bottom || at.right <= r.left || at.left >= r.right) return true; }
  return false;
}
function place(menu, button, most = 380, wide = true) {
  const at = button.getBoundingClientRect(), s = menu.style, gap = 6, edge = 8, width = document.documentElement.clientWidth, closed = getComputedStyle(menu).display === 'none', seen = menu.scrollTop;
  if (closed) s.display = 'block'; s.maxHeight = 'none'; s.maxWidth = ''; if (menu.offsetWidth > width - 2 * edge) s.maxWidth = width - 2 * edge + 'px'; if (wide) s.minWidth = Math.min(at.width, width - 2 * edge) + 'px';
  const all = menu.scrollHeight + menu.offsetHeight - menu.clientHeight, need = all <= most ? all : most - 60, below = innerHeight - at.bottom - gap - edge, above = at.top - gap - edge, up = below < need && above > below;
  s.maxHeight = Math.max(Math.min(120, innerHeight - 2 * edge), Math.min(need, up ? above : below)) + 'px';
  const w = menu.offsetWidth, last = innerHeight - edge - menu.offsetHeight, start = rtl(button) ? at.right - w : at.left, fits = start >= edge && start + w <= width - edge, other = rtl(button) ? at.left : at.right - w;
  s.left = Math.max(edge, Math.min(fits ? start : other, width - edge - w)) + 'px'; s.top = up ? 'auto' : Math.max(edge, Math.min(at.bottom + gap, last)) + 'px'; s.bottom = up ? Math.max(edge, Math.min(innerHeight - at.top + gap, last)) + 'px' : 'auto';      // in a very low window it lies over the button
  menu.toggleAttribute('data-up', up); if (closed) { menu.offsetWidth; s.display = ''; } else if (menu.scrollTop !== seen) menu.scrollTop = seen;          // measuring made it as tall as all its rows
}
/** The words beside a field, without what is in the field. */
const nameOf = field => field.getAttribute('aria-label') || [...(field.labels || [])].map(l => { const c = l.cloneNode(true); c.querySelectorAll('.bt-select, select, button').forEach(n => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }).join(' ') || field.title || field.name;

const selects = new WeakMap();
export function select(box) {
  const field = box?.matches?.('select') ? null : box?.querySelector?.('select'); if (!field) return;
  if (selects.has(box)) return selects.get(box);
  if (field.dataset.touch === 'native' && matchMedia('(pointer: coarse)').matches) return;       // the phone's own picker
  listen();
  const many = field.multiple, id = 'bt-list-' + ++ids, stop = new AbortController(), on = (el, type, run) => el.addEventListener(type, run, { signal: stop.signal });
  const text = make('span'), button = make('button', { type: 'button', class: 'bt-select-btn', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': id }, text, make('i', { class: 'bt-chevron', 'aria-hidden': 'true' }));
  const list = make('ul', { id, class: 'bt-menu', popover: 'manual', role: 'listbox', 'aria-multiselectable': many ? 'true' : null, 'data-bt-list': '' });
  let rows = [], open = null, active = -1, typed = '', typedAt = 0, soon = false;
  const options = () => [...field.options].filter(o => !o.hidden), picked = () => options().filter(o => o.selected), off = o => o.disabled || !!o.parentElement.disabled, free = () => options().filter(o => !off(o)), ticked = () => free().filter(o => o.selected);

  function build() {
    const { all, groups } = field.dataset, sets = [...field.querySelectorAll('optgroup')];
    const row = (label, hint, state, press, off) => {
      const i = rows.length, el = make('li', { role: 'option', id: `${id}-${i}`, 'aria-disabled': off ? 'true' : null }, many ? make('span', { class: 'bt-tick' }) : null, make('span', { dir: 'auto' }, label, hint ? make('small', {}, hint) : null));
      el.addEventListener('pointermove', () => { if (active !== i && !off) mark(i, false); }); el.addEventListener('click', () => choose(i)); rows.push({ el, label, state, press, off }); list.append(el);
    };
    const head = label => list.append(make('li', { class: 'bt-group', role: 'presentation' }, make('bdi', {}, label)));
    const one = o => { if (!o.hidden) row(o.label, o.dataset.hint, () => o.selected, () => { if (many) o.selected = !o.selected; else field.selectedIndex = o.index; }, off(o)); };
    shine(list); list.replaceChildren(); rows = [];
    if (many && all) row(all, null, () => { const n = ticked().length; return !n || n === free().length; }, () => { for (const o of field.options) if (!off(o)) o.selected = false; });
    if (many && groups && sets.length > 1) {                                                       // a whole group at once
      head(groups);
      for (const g of sets) { const own = () => [...g.children].filter(o => !o.hidden && !o.disabled), n = () => own().filter(o => o.selected).length; if (own().length) row(g.label, null, () => (n() === own().length ? true : n() ? 'mixed' : false), () => { const to = n() < own().length; for (const o of own()) o.selected = to; }, g.disabled); }
    }
    const { count, groupCount, placeholder } = field.dataset, most = many ? options().length : 0; text.dataset.wide = [all, placeholder, count?.replace('{n}', most), groupCount?.replace('{n}', sets.length), ...options().map(o => o.label), ...(groups ? sets.map(g => g.label) : [])].filter(Boolean).map(l => l.slice(0, 30)).join('\n');      // as wide as the longest of them, so nothing beside it moves
    for (const c of field.children) c.tagName === 'HR' ? list.append(make('li', { role: 'separator' }, make('hr'))) : c.tagName === 'OPTGROUP' ? (head(c.label), [...c.children].forEach(one)) : one(c);
  }
  /** What the closed button says: the name of one, "2 chapters", "5 topics", or what data-all says when nothing or everything is ticked. */
  function paint() {
    soon = false; button.disabled = field.disabled; for (const r of rows) r.el.setAttribute(many ? 'aria-checked' : 'aria-selected', String(r.state()));
    const { all, count, groupCount } = field.dataset, chosen = picked(), n = chosen.length, names = chosen.map(o => o.label).join(', ');
    const only = field.selectedOptions[0]; let say = many ? names : only?.label ?? '', unset = many ? !n : !only?.value;
    const mine = ticked().length; if (many && (!n || (all && (!mine || mine === free().length)))) { say = all || field.dataset.placeholder || ''; unset = !all; }
    else if (many && n > 1) {
      const full = [...field.querySelectorAll('optgroup')].filter(g => { const own = [...g.children].filter(o => !o.hidden && !off(o)); return own.length && own.every(o => o.selected); }), whole = field.dataset.groups && full.length && n === mine && full.reduce((sum, g) => sum + [...g.children].filter(o => !o.hidden && !off(o)).length, 0) === n;
      say = whole ? (full.length === 1 ? full[0].label : groupCount ? groupCount.replace('{n}', full.length) : full.map(g => g.label).join(', ')) : count ? count.replace('{n}', n) : names;
    }
    const label = nameOf(field); if (text.textContent !== say) text.textContent = say; text.dir = 'auto'; button.toggleAttribute('data-unset', unset); button.setAttribute('aria-label', label ? `${label}: ${say}` : say); list.setAttribute('aria-label', label); button.title = many && n > 1 && say !== names ? names : '';
  }
  const later = () => { if (!soon) { soon = true; queueMicrotask(() => { if (!stop.signal.aborted) paint(); }); } };
  function mark(i, scroll = true) { active = i; const r = rows[i]; if (!r) return; shine(list, r.el); button.setAttribute('aria-activedescendant', r.el.id); if (scroll) r.el.scrollIntoView({ block: 'nearest' }); }
  const step = (from, d) => { for (let i = from + d; i >= 0 && i < rows.length; i += d) if (!rows[i].off) return i; return from; };
  function show() {
    if (open || button.disabled || !rows.length) return;
    place(list, button, many ? 460 : 380); list.showPopover(); button.setAttribute('aria-expanded', 'true'); if (document.activeElement !== button) button.focus({ preventScroll: true });      // Safari doesn't focus a button that is clicked
    open = new AbortController();
    shine(list); const at = rows.findIndex(r => r.state() === true), more = { signal: open.signal, capture: true };
    mark(at < 0 ? step(-1, 1) : at); 
    document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) hide(); }, more); addEventListener('blur', hide, { signal: open.signal }); const wide = innerWidth; addEventListener('resize', () => { innerWidth !== wide || gone(button) ? hide() : place(list, button, many ? 460 : 380); }, { signal: open.signal });
    document.addEventListener('scroll', e => { if (e.target === list) return; gone(button) ? hide() : place(list, button, many ? 460 : 380); }, more);
  }
  function hide() { if (!open) return; open.abort(); open = null; if (list.matches(':popover-open')) list.hidePopover(); button.setAttribute('aria-expanded', 'false'); button.removeAttribute('aria-activedescendant'); }
  function choose(i) {
    const r = rows[i]; if (!r || r.off) return;
    if (many) mark(i, false); else hide(); button.focus({ preventScroll: true });
    const now = () => [...field.options].map(o => +o.selected).join(''), before = now(); r.press(); if (now() === before) return;
    paint(); for (const type of ['input', 'change']) field.dispatchEvent(new Event(type, { bubbles: true }));
  }
  on(button, 'click', e => { e.preventDefault(); open ? hide() : show(); });
  on(button, 'keydown', e => {
    if (e.key.length === 1 && (e.ctrlKey || e.metaKey || e.altKey)) return;                        // Ctrl+R and the like are for the browser
    const letter = e.key.length === 1 && e.key !== ' ';
    if (!open) { if (!letter && !['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return; e.preventDefault(); show(); if (!letter) return; }
    if (e.key === 'Tab') return hide();
    e.stopPropagation();
    if (e.key === 'ArrowDown') mark(step(active, 1)); else if (e.key === 'ArrowUp') mark(step(active, -1)); else if (e.key === 'Home') mark(step(-1, 1)); else if (e.key === 'End') mark(step(rows.length, -1));
    else if (e.key === 'Enter' || (e.key === ' ' && !(typed && Date.now() - typedAt < 700))) choose(active); else if (e.key === 'Escape') hide();
    else if (e.key.length === 1) {
      typed = Date.now() - typedAt < 700 ? typed + e.key.toLowerCase() : e.key.toLowerCase(); typedAt = Date.now();
      const from = typed.length === 1 ? active + 1 : active, order = [...rows.keys()].slice(from).concat([...rows.keys()].slice(0, from)), hit = order.find(i => !rows[i].off && rows[i].label.toLowerCase().startsWith(typed)); if (hit !== undefined) mark(hit);
    } else return;
    e.preventDefault();
  });
  on(list, 'pointerdown', e => { if (e.pointerType !== 'touch') e.preventDefault(); }); on(list, 'click', e => e.preventDefault());      // the button keeps the focus (not for a finger: Safari's engine would make no click of it), and a <label> around it stays out of this
  on(field, 'focus', () => button.focus()); on(field, 'change', later); if (field.form) on(field.form, 'reset', () => setTimeout(paint));
  // the value can also be set by code or by a framework: then the button says the new one
  const hooked = new Map([[field, [hear(field, HTMLSelectElement.prototype, 'value', later), hear(field, HTMLSelectElement.prototype, 'selectedIndex', later)]]]), hooks = () => { for (const o of field.options) if (!hooked.has(o)) hooked.set(o, [hear(o, HTMLOptionElement.prototype, 'selected', later)]); };
  const look = new MutationObserver(() => { hooks(); build(); paint(); }); look.observe(field, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'label', 'hidden', 'data-hint', 'data-all', 'data-groups', 'data-count', 'data-group-count'] });
  const tab = field.getAttribute('tabindex'); field.tabIndex = -1; field.setAttribute('aria-hidden', 'true');
  hooks(); build(); box.append(button, list); box.setAttribute('data-bt-on', ''); paint();
  const end = () => { hide(); stop.abort(); look.disconnect(); for (const ends of hooked.values()) for (const end of ends) end(); button.remove(); list.remove(); box.removeAttribute('data-bt-on'); field.removeAttribute('aria-hidden'); tab === null ? field.removeAttribute('tabindex') : field.setAttribute('tabindex', tab); selects.delete(box); };
  selects.set(box, end); return end;
}

/* ---------- messages ---------- */
let shelf = null;
const shelve = () => (shelf?.isConnected ? shelf : (shelf = document.body.appendChild(make('div', { class: 'bt-toasts', popover: 'manual', role: 'status', 'aria-live': 'polite' }))));
/** Nothing outside an open window can be pressed, so messages lie in the window that is on top, whatever its place in the page: the corner of the screen belongs to its backdrop. */
function house() {
  const all = [...document.querySelectorAll('dialog[open]')].filter(d => d.matches(':modal')), at = all.length > 1 && document.elementFromPoint(1, 1)?.closest('dialog'), over = all.includes(at) ? at : all.at(-1), host = over || document.body;
  if (!shelf || shelf.parentNode === host) return; const on = shelf.childElementCount; host.append(shelf); if (on) shelf.showPopover();
  over?.addEventListener('close', () => { if (shelf.parentNode === over) house(); }, { once: true });
}
/** One at a time: a new message takes the place of the old one. It stays while somebody points at it. */
export function toast(text, { action, run, bad = false, stay = action ? 6000 : 3200 } = {}) {
  shelve(); house();
  const el = make('div', { class: 'bt-toast', 'data-bad': bad }, make('span', { dir: 'auto' }, text), action ? make('button', { type: 'button' }, action) : null); let timer;
  const out = () => { clearTimeout(timer); el.setAttribute('data-out', ''); setTimeout(() => { el.remove(); if (!shelf.childElementCount && shelf.matches(':popover-open')) shelf.hidePopover(); }, 260 * pace()); }, wait = () => { clearTimeout(timer); timer = setTimeout(out, stay); };
  for (const old of shelf.children) old.dispatchEvent(new Event('bt-out')); el.addEventListener('bt-out', out, { once: true });
  el.addEventListener('pointerenter', () => clearTimeout(timer)); el.addEventListener('pointerleave', wait); el.addEventListener('focusin', () => clearTimeout(timer)); el.addEventListener('focusout', wait);
  el.querySelector('button')?.addEventListener('click', () => { out(); run?.(); });
  if (shelf.matches(':popover-open')) shelf.hidePopover(); shelf.showPopover(); shelf.append(el); wait();       // shown again, so it lies above a window that is open
  return out;
}

/* ---------- what works for the whole page at once ---------- */
let listening = false;
function listen() {
  if (listening) return; listening = true; const held = new WeakMap();
  const shut = '.bt-menu, .bt-tip, .bt-dialog', holds = CSS.supports('overlay', 'auto'); let pressed = null, tip = null, tipFor = null, tipTimer = 0, tipLast = -1000;
  const openers = el => [...document.querySelectorAll('[popovertarget], [commandfor]')].filter(b => el.id && (b.getAttribute('popovertarget') || b.getAttribute('commandfor')) === el.id);
  document.addEventListener('click', e => { pressed = e.target; }, true);
  // the light in menus. The row under the pointer also gets the focus, so the arrow keys go on from there
  const item = t => t.closest?.('.bt-menu:not([data-bt-list]) :is([role^="menuitem"], a, button)'), menuOf = t => t?.closest?.('.bt-menu:not([data-bt-list])');
  document.addEventListener('pointermove', e => { const row = e.pointerType !== 'touch' && item(e.target); if (row && !row.matches(DEAD) && lit.get(menuOf(row)) !== row) { shine(menuOf(row), row); row.focus({ preventScroll: true }); } });
  document.addEventListener('pointerout', e => { const m = menuOf(e.target); if (m && !m.contains(e.relatedTarget)) shine(m); }); document.addEventListener('focusin', e => { const row = item(e.target); if (row?.matches(':focus-visible')) shine(menuOf(row), row); });
  let menus = [];                                                               // the open menus and their buttons, a submenu after its menu. They go along when the page scrolls, and close when their place is gone
  const leave = (from = 0) => { for (const m of menus.splice(from).reverse()) if (m.el.matches(':popover-open')) m.el.hidePopover(); }, inMenu = t => t && menus.some(m => m.el.contains(t)), along = () => { menus.some((m, i) => { if (gone(m.by)) { leave(i); return true; } place(m.el, m.by, 460, false); return false; }); };
  document.addEventListener('scroll', e => { if (menus.length && !(menus.length === 1 && menus[0].el.contains(e.target))) along(); }, true); addEventListener('blur', () => leave());
  let wide = innerWidth; addEventListener('resize', () => { const turned = innerWidth !== wide; wide = innerWidth; if (menus.length) turned ? leave() : along(); });        // a phone's address bar that slides away only changes the height
  document.addEventListener('focusout', e => { if (inMenu(e.target) && e.relatedTarget && !inMenu(e.relatedTarget) && !menus.some(m => m.by.contains(e.relatedTarget))) leave(); });
  document.addEventListener('beforetoggle', e => {
    const el = e.target; if (!el.matches?.(shut)) return; if (e.newState === 'closed') menus = menus.filter(m => m.el !== el);
    if (e.newState === 'open') { const was = held.get(el); if (was) { was.move.cancel(); if (was.off) { el.inert = false; was.off = false; } } el.style.display = ''; if (el.matches('.bt-menu:not([data-bt-list])')) { shine(el); const all = openers(el), by = all.find(b => b.contains(pressed)) || all[0]; if (by) { place(el, by, 460, false); menus = [...menus.filter(m => m.el !== el), { el, by }]; } } return; }
    // Safari and Firefox take a closing popover or window away at once: hold it, and move it out with an animation of its own
    if (holds || !can(el)) return;
    const c = getComputedStyle(el), closed = (name, other) => c.getPropertyValue(name).trim() || other, shade = c.boxShadow; el.style.display = 'block';
    const out = held.get(el) || {}; out.move?.cancel(); held.set(el, out); if (!el.inert) { out.off = true; setTimeout(() => { if (out.off) el.inert = true; }); if (el.matches('.bt-menu')) el.inert = true; }          // it is only a picture now: Tab goes past it
    out.move = move(el, [{ opacity: c.opacity, translate: c.translate, scale: c.scale, boxShadow: shade }, { opacity: closed('--bt-gone', '0'), translate: closed('--bt-from', 'none'), scale: closed('--bt-small', '1'), boxShadow: closed('--bt-gone', '0') === '1' ? '0 0 0 200vmax transparent' : shade }], closed('--bt-gone', '0') === '1' ? 280 : 200, { fill: 'forwards' });
    out.move.onfinish = () => { if (out.off) { el.inert = false; out.off = false; } if (!el.matches(':popover-open, [open]')) el.style.display = ''; out.move.cancel(); };
  }, true);
  document.addEventListener('toggle', e => {
    const el = e.target; if (el.matches?.('dialog') && e.newState === 'open' && shelf?.childElementCount) house();
    if (!el.matches?.('.bt-menu:not([data-bt-list])')) return;
    for (const b of openers(el)) b.setAttribute('aria-expanded', String(e.newState === 'open'));
    if (e.newState === 'open' && el.getAttribute('role') === 'menu') el.querySelector('[role^="menuitem"]:not(:disabled, [aria-disabled="true"])')?.focus({ preventScroll: true });
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (tip && e.target.closest?.('dialog')) e.preventDefault(); return tipOff(); }                          // the first Escape is for the tip, the next one for the window
    if (e.key === 'Tab' && inMenu(e.target) && e.target.closest('[role="menu"]')) { menus[0].by.focus({ preventScroll: true }); return leave(); }                    // the focus goes back to the button, and on from there
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], inside = e.target.closest?.('.bt-menu[role="menu"]');
    if (d && !inside) { const own = document.getElementById(e.target.closest?.('[popovertarget]')?.getAttribute('popovertarget')); if (own?.matches('.bt-menu[role="menu"]:not(:popover-open)')) { e.preventDefault(); pressed = e.target; own.showPopover(); } return; }
    if (!inside || !(d || ['Home', 'End'].includes(e.key))) return;
    const all = [...inside.querySelectorAll('[role^="menuitem"]:not(:disabled, [aria-disabled="true"])')], at = all.indexOf(document.activeElement); e.preventDefault(); (e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : all[(at + d + all.length) % all.length])?.focus();
  });
  document.addEventListener('click', async e => {
    const item = e.target.closest?.('.bt-menu[role="menu"] [role^="menuitem"]'); if (item && !item.hasAttribute('data-bt-stay')) item.closest('.bt-menu').hidePopover();
    const b = e.target.closest?.('[data-bt-copy]');
    if (b) {
      const what = b.dataset.btCopy, from = /^#[\w-]+$/.test(what) && document.querySelector(what), words = from ? from.value ?? from.textContent.trim() : what;
      try { await navigator.clipboard.writeText(words); } catch { const t = make('textarea', { style: 'position:fixed;opacity:0' }); t.value = words; (b.closest('dialog') || document.body).append(t); t.select(); const done = document.execCommand('copy'); t.remove(); if (!done) return; }   // a page on plain http has no clipboard
      b.setAttribute('data-done', ''); clearTimeout(b.btTimer); b.btTimer = setTimeout(() => b.removeAttribute('data-done'), 1800);
    }
    // browsers from before 2025
    const c = !('commandForElement' in HTMLButtonElement.prototype) && e.target.closest?.('button[commandfor]'), d = c && document.getElementById(c.getAttribute('commandfor')); if (d) ({ 'show-modal': () => d.showModal(), close: () => d.close(), 'toggle-popover': () => d.togglePopover() })[c.getAttribute('command')]?.();
    if (!('closedBy' in HTMLDialogElement.prototype) && e.target.matches?.('dialog.bt-dialog[closedby="any"]')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); }
  });
  /* tips: after a moment for the first one, at once for its neighbours */
  const tipOn = (el, wait) => {
    if (tipFor === el) return; tipOff(); tipFor = el;
    tipTimer = setTimeout(() => {
      if (!el.isConnected || !el.dataset.btTip) return;
      const t = tip = document.body.appendChild(make('div', { class: 'bt-tip', role: 'tooltip', popover: 'manual', id: 'bt-tip-' + ++ids }, el.dataset.btTip)), at = el.getBoundingClientRect(); t.style.display = 'block';
      const w = t.offsetWidth, h = t.offsetHeight, up = at.top - h - 8 < 4; t.toggleAttribute('data-up', up); t.style.left = Math.max(8, Math.min(at.left + at.width / 2 - w / 2, document.documentElement.clientWidth - 8 - w)) + 'px'; t.style.top = (up ? at.bottom + 8 : at.top - h - 8) + 'px'; t.style.display = '';
      if (el.getAttribute('aria-label') !== el.dataset.btTip) el.setAttribute('aria-describedby', t.id); t.showPopover();
    }, performance.now() - tipLast < 400 ? 0 : wait);
  };
  function tipOff() { clearTimeout(tipTimer); if (tip) { const t = tip; tipLast = performance.now(); t.hidePopover(); setTimeout(() => t.remove(), 300 * pace()); if (tipFor?.getAttribute('aria-describedby') === t.id) tipFor.removeAttribute('aria-describedby'); tip = null; } tipFor = null; }
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const el = e.target.closest?.('[data-bt-tip]'); el ? tipOn(el, 450) : tipFor && !tipFor.contains(e.target) && tipOff(); });
  document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-bt-tip]'); if (el?.matches(':focus-visible')) tipOn(el, 0); }); document.addEventListener('focusout', tipOff); document.addEventListener('pointerdown', tipOff, true); document.addEventListener('scroll', tipOff, true);
}
/** An icon button with a tip and nothing else to call it by takes its name from the tip. */
const named = el => { if (!el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.textContent.trim()) el.setAttribute('aria-label', el.dataset.btTip); };
const opener = b => { if (!b.hasAttribute('aria-expanded') && document.getElementById(b.getAttribute('popovertarget'))?.matches('.bt-menu')) b.setAttribute('aria-expanded', 'false'); };
const KINDS = [['[popovertarget]', opener], ['.bt-select', select], ['.bt-segments, .bt-tabs, [data-bt~="marker"]', marker], ['[data-bt~="light"]', light], ['[data-bt~="flow"]', flow], ['[data-bt~="grow"]', growing], ['[data-bt-tip]', named]];
export function start(scope = document) {
  const found = new Map();
  const scan = node => KINDS.forEach(([is, run], k) => { for (const el of [...(node.matches?.(is) ? [node] : []), ...node.querySelectorAll(is)]) { const have = found.get(el) || {}; if (!(k in have)) { have[k] = run(el) || (() => {}); found.set(el, have); } } });
  const tidy = () => { for (const [el, have] of found) if (!el.isConnected) { for (const stop of Object.values(have)) stop(); found.delete(el); } };
  listen(); shelve(); scan(scope);
  const look = new MutationObserver(records => { let gone = false; for (const r of records) { for (const n of r.addedNodes) if (n.nodeType === 1 && !n.hasAttribute('data-bt-ghost')) scan(n); gone ||= r.removedNodes.length > 0; } if (gone) tidy(); });
  look.observe(scope === document ? document.documentElement : scope, { childList: true, subtree: true });
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.setAttribute('data-bt-live', '')));
  return () => { look.disconnect(); for (const have of found.values()) for (const stop of Object.values(have)) stop(); found.clear(); };
}
