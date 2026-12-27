'use strict';
/* Picksel — Phone ergonomics: everything a mouse interface forgets.
   Steppers instead of number typing, dialogs that stay above the keyboard, sheets that swipe away, tools you can
   borrow while holding them, zoom with one thumb, and a guard against the browser's back swipe. */

/* ---------- one tap, one thing ---------- */
// A tap belongs to what the finger went down on. When lifting it already opened or closed something, some browsers still send the click, to whatever is under the finger by then:
// a page that just opened closes again, or a tool changes that nobody touched. Such a click goes nowhere.
{
  let down = null, there = false, up = 0; addEventListener('pointerdown', e => { if (e.isPrimary) down = e.target; }, true);
  addEventListener('pointerup', e => { if (e.isPrimary) { there = !!down && down.isConnected; up = now(); } }, true);
  addEventListener('click', e => { const t = e.target; if (!e.detail || !there || now() - up > 700 || t === down || t.contains(down) || down.contains(t)) return; e.stopImmediatePropagation(); e.preventDefault(); }, true);
}

/* ---------- controls ---------- */
// Tap for one step, hold to keep going, faster and faster. A swipe that begins here scrolls the page and changes nothing.
// A page is never rebuilt under the finger (renderSheet waits for held): a button that is taken away does not hear the finger lift, and would go on forever.
let held = null;
function holdBtn(label, fn, attrs = {}) {
  const b = h('button', { type: 'button', ...attrs }, label); let going = false;
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); if (held) held.stop(); let t = 0, n = 0; going = false;
    const me = held = { id: e.pointerId, x: e.clientX, y: e.clientY, late: false, stop(tap) { clearTimeout(t); if (held !== me) return; if (tap && !n) fn(); held = null; if (me.late) setTimeout(renderSheet, 20); } };
    const tick = () => { going = true; fn(); n++; if (held === me) t = setTimeout(tick, n === 1 ? 260 : Math.max(45, 130 - n * 6)); };
    t = setTimeout(tick, 170);
  });
  b.addEventListener('touchmove', e => { if (going && e.cancelable) e.preventDefault(); }, { passive: false }); // counting: a finger that rolls no longer scrolls
  for (const type of ['touchend', 'touchcancel']) b.addEventListener(type, () => { if (held && !b.isConnected) held.stop(); }); // taken away after all: Safari still tells the button, and nobody else
  b.addEventListener('click', e => { if (!e.detail) fn(); }); // keyboard and VoiceOver
  b.addEventListener('contextmenu', e => e.preventDefault());
  return b;
}
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (held && held.id === e.pointerId) held.stop(type === 'pointerup' && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 24); }, true);
for (const type of ['touchend', 'touchcancel']) addEventListener(type, e => { if (held && !e.touches.length) held.stop(); }, true);
for (const [on, type] of [[window, 'blur'], [document, 'visibilitychange']]) on.addEventListener(type, () => { if (held) held.stop(); });
// − value + . The value can still be typed, but it never has to be.
// iPhone's number pad has no minus: a field that goes below zero gets the keyboard that does.
function numField(v, { min = 0, max = 9999, step = 1, unit = '', on } = {}) {
  const inp = h('input', { type: 'number', ...(min < 0 ? {} : { inputmode: step % 1 ? 'decimal' : 'numeric' }), value: v, min, max, step, enterkeyhint: 'done' });
  const fix = x => +clamp(Math.round(x / step) * step, min, max).toFixed(3);
  const set = x => { inp.value = fix(x); if (on) on(+inp.value); };
  inp.onchange = () => set(+inp.value || 0);
  const el = h('div', { class: 'num' }, holdBtn('−', () => set((+inp.value || 0) - step), { 'aria-label': 'Less' }), inp, unit ? h('i', {}, unit) : null, holdBtn('+', () => set((+inp.value || 0) + step), { 'aria-label': 'More' }));
  Object.defineProperty(el, 'value', { get: () => String(fix(+inp.value || 0)), set: x => { inp.value = x; } });
  el.input = inp; return el;
}
// A number is there to be replaced: typing into it starts over.
document.addEventListener('focusin', e => { const i = e.target; if (i.matches && i.matches('input[type=number]')) setTimeout(() => { if (document.activeElement === i) i.select(); }, 60); });
// A few choices, all visible, one tap.
function segField(options, value, on) {
  let cur = String(value ?? options[0][0]);
  const el = h('div', { class: 'seg', role: 'radiogroup' });
  const paint = () => [...el.children].forEach(b => { const y = b.dataset.v === cur; b.classList.toggle('on', y); b.setAttribute('aria-checked', y); });
  for (const [v, label, icon] of options) el.append(h('button', { type: 'button', role: 'radio', 'data-v': String(v), onclick: () => { cur = String(v); paint(); if (on) on(v); } }, icon ? h('span', { class: 'si', html: icon }) : null, label));
  Object.defineProperty(el, 'value', { get: () => cur, set: v => { cur = String(v); paint(); } });
  paint(); queueMicrotask(() => evenRows(el)); return el;
}
function evenRows(el) { // more than one line holds: columns of the same width
  const a = el.firstChild, z = el.lastChild; if (el.isConnected && getComputedStyle(el).flexDirection === 'row' && z.offsetTop > a.offsetTop) el.style.cssText += `;display:grid;grid-template-columns:repeat(${el.children.length % 3 ? 2 : 3},1fr)`;
}

/* ---------- the options bar tells you when there is more of it ---------- */
function fadeOpts() {
  const o = $('opts'), max = o.scrollWidth - o.clientWidth;
  o.classList.toggle('fadeL', o.scrollLeft > 4); o.classList.toggle('fadeR', o.scrollLeft < max - 4);
}
$('opts').addEventListener('scroll', fadeOpts, { passive: true });
new ResizeObserver(fadeOpts).observe($('opts'));

/* ---------- keyboard: dialogs live in the space that is left ---------- */
if (window.visualViewport) {
  const vv = visualViewport, root = document.documentElement.style;
  const place = () => {
    root.setProperty('--vh', Math.round(vv.height) + 'px'); root.setProperty('--vt', Math.round(vv.offsetTop) + 'px');
    root.setProperty('--kb', Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + 'px');
    const a = document.activeElement; if (a && a.matches('#dlgBox input,#dlgBox textarea,#sheet input,#sheet textarea')) a.scrollIntoView({ block: 'nearest' }); // what is typed stays in sight
  };
  vv.addEventListener('resize', place); vv.addEventListener('scroll', place); place();
  // Safari can leave the whole page scrolled after the keyboard goes away.
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input,textarea,select')) scrollTo(0, 0); }, 60));
}

/* ---------- sheets swipe away ---------- */
{
  const s = $('sheet'); let d = null;
  const start = e => { if (wide() || e.target.closest('button')) return; d = { y: e.clientY, t: now(), dy: 0 }; try { s.setPointerCapture(e.pointerId); } catch {} s.style.transition = 'none'; };
  for (const el of [s.querySelector('header'), s.querySelector('.grab')]) ownTouch(el).addEventListener('pointerdown', start);
  s.addEventListener('pointermove', e => { if (!d) return; d.dy = Math.max(0, e.clientY - d.y); s.style.transform = `translateY(${d.dy}px)`; });
  const end = () => { if (!d) return; const fast = d.dy / Math.max(1, now() - d.t) > .5; s.style.transition = s.style.transform = ''; if (d.dy > 90 || (fast && d.dy > 24)) closeSheet(); d = null; };
  s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
}

/* ---------- borrow a tool: hold its button with one thumb, draw with the other hand, let go to return ---------- */
let spring = null; // {id, prev, pid, used}
function springHold(id, e) { spring = { id, prev: S.tool, pid: e.pointerId, used: false }; }
function springUse() { // the canvas was touched while a tool button is held
  if (!spring || spring.used) return;
  spring.used = true; closeFlyout();
  if (S.tool !== spring.id) { setTool(spring.id); toast(toolName(spring.id) + ' while you hold it'); }
}
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => {
  if (!spring || e.pointerId !== spring.pid) return;
  const s = spring; spring = null;
  if (!s.used) return;
  const back = () => { if (stroke) return setTimeout(back, 60); if (S.tool === s.id && s.prev !== s.id) setTool(s.prev, true); };
  back();
}, true);

/* ---------- one-thumb zoom: drag the lens up and down, tap it for the whole picture and back ---------- */
{
  const z = ownTouch($('zoomBtn')); let d = null;
  z.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); if (stroke || ptrs.size) return;
    try { z.setPointerCapture(e.pointerId); } catch {}
    const r = stageRect(), at = zoomFocus ? docToScreen(zoomFocus) : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    d = { id: e.pointerId, y: e.clientY, z: view.zoom, at: { x: clamp(at.x, r.left + 30, r.right - 30), y: clamp(at.y, r.top + 30, r.bottom - 30) }, moved: false };
  });
  z.addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId) return; const dy = d.y - e.clientY;
    if (!d.moved && Math.abs(dy) < 6) return;
    d.moved = true; z.classList.add('held'); zoomAt(d.at.x, d.at.y, d.z * 2 ** (dy / 64));
  });
  const up = e => {
    if (!d || d.id !== e.pointerId) return; const k = d; d = null; z.classList.remove('held');
    if (k.moved) { snapZoom(k.at.x, k.at.y); locateCursor(); } else if (e.type === 'pointerup') toggleZoomMemory();
  };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); z.innerHTML = I('zoom');
}
let zoomFocus = null; // the last place you drew: zooming goes there

/* ---------- leaving by accident ----------
   In a browser tab, a swipe from the screen edge means "back" and would close the drawing. One step of our own history
   absorbs it, and closes whatever is open instead. Installed on the Home Screen there is no such gesture. */
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function guardBack() {
  if (installed()) return;
  const arm = () => { try { if (!history.state || !history.state.pk) history.pushState({ pk: 1 }, ''); } catch {} };
  addEventListener('pointerup', arm, { once: true });
  addEventListener('popstate', () => {
    if ($('dlg').classList.contains('show')) $('dlg').click(); // whatever lies on top goes first
    else if (tn) closeTune();
    else if ($('scene')) $('scene').leave();
    else if ($('sheet').classList.contains('show')) popSheet();
    else if (!backHook()) toast('Still here · your work is saved');
    arm();
  });
}

/* ---------- handedness ---------- */
function applyHand() { document.body.classList.toggle('lefty', S.hand === 'left'); }
