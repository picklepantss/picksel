'use strict';
/* Picksel — Pointer, touch, Pencil, gesture & keyboard input. Files share one global scope; load order is set in index.html. */
/* ---------------- input ---------------- */
const ptrs = new Map();
let gmode = null, gest = null, lpTimer = 0, strokePtr = null, lastScreen = null, spaceDown = false, penSeen = !!S.penSeen, autoPanOn = false;
const penOnly = () => S.penOnly === 'on' || (S.penOnly === 'auto' && penSeen);
const touches = () => [...ptrs.values()].filter(p => p.type === 'touch');

/* ---------- settling: one tap is one pixel ----------
   A fingertip rolls 3–9pt while it presses, which is often further than the pixel it is aiming at.
   For the first AIM ms nobody has had time to react to the loupe, so any movement is skin, not intent: the dot stays
   exactly where the finger landed. After that, movement is a correction and nudges the dot, relative to where the
   finger came to rest: a finger that is still under way has not rested, it is drawing a short line. Past SETTLE points
   it is a stroke, drawn from the dot. Lifting drags the contact point one last time, so the final PEEL ms never move anything. */
const SETTLE = 10, AIM = 220, PEEL = 50, STILL = 100;
let settle = null;
const SLOP_TOOLS = ['select', 'move', 'objects', 'line', 'rect', 'ellipse', 'gradient', 'text'];
function settleBegin(e, dot) {
  settle = { x: e.clientX, y: e.clientY, t0: now(), rest: null, dx: 0, dy: 0, dot, aimed: false, cell: '', pts: [{ x: e.clientX, y: e.clientY, t: now() }] };
}
const restAt = (s, t) => { let p = s.pts[0]; for (const q of s.pts) { if (q.t > t) break; p = q; } return p; };
function settleTrack(e) { // returns the finger's distance from where it is resting
  const s = settle, t = now();
  if (!s.rest && t - s.t0 >= AIM) { const p = s.pts.at(-1), q = restAt(s, t - STILL); if (Math.hypot(p.x - q.x, p.y - q.y) < 2) { s.rest = p; s.dx = s.x - p.x; s.dy = s.y - p.y; } }
  s.pts.push({ x: e.clientX, y: e.clientY, t }); if (s.pts.length > 240) s.pts.splice(1, 80);
  const o = s.rest || s.pts[0]; return Math.hypot(e.clientX - o.x, e.clientY - o.y);
}
// Where the settled dot belongs, in client coordinates. Without a rest point yet, that is where the finger landed.
const settledPt = (s, p) => s.rest ? { x: p.x + s.dx, y: p.y + s.dy } : { x: s.x, y: s.y };
const dotCell = d => S.tool === 'tiles' ? cellXY(d.x, d.y).join() : Math.floor(d.x) + ',' + Math.floor(d.y);
function aimDot(q, e) {
  const d = screenToDoc(q.x, q.y), cell = dotCell(d);
  loupePt = q; req();
  if (cell === settle.cell || !stroke) return;
  if (settle.cell) { settle.aimed = true; clearTimeout(lpTimer); }
  settle.cell = cell;
  const t0 = stroke.t0; strokeCancel(); strokeBegin(d.x, d.y, e); if (stroke) stroke.t0 = t0;
}
function settleBreak(e) { // the finger means to draw or drag
  const s = settle, from = s.rest || s.pts[0]; settle = null; clearTimeout(lpTimer);
  drawShift = s.rest ? { x: s.dx, y: s.dy } : null;
  if (!stroke) return;
  if (s.dot) for (const q of s.pts) { if (s.rest && q.t <= s.rest.t) continue; const d = screenToDoc(q.x + s.dx, q.y + s.dy); strokeMove(d.x, d.y, e); }
  else if (['objects', 'move', 'selmove'].includes(stroke.tool)) { // pick it up without a jump, and never fall further behind the finger than that
    const dx = e.clientX - from.x, dy = e.clientY - from.y, k = Math.min(1, SETTLE / (Math.hypot(dx, dy) || 1)) / view.zoom, jx = dx * k, jy = dy * k;
    if (stroke.tool === 'objects') { stroke.dx += jx; stroke.dy += jy; } else { stroke.sx += jx; stroke.sy += jy; }
  }
}
let drawShift = null; // constant offset of this stroke from the fingertip, left over from aiming

function beginAt(e) {
  const d = screenToDoc(e.clientX, e.clientY);
  lastScreen = { x: e.clientX, y: e.clientY, type: e.pointerType }; drawShift = null; settle = null; zoomFocus = d;
  if (e.pointerType === 'touch') {
    loupePt = { x: e.clientX, y: e.clientY }; req();
    const dot = BRUSH_TOOLS.includes(S.tool) || (S.tool === 'tiles' && S.tileMode !== 'rect');
    if (dot || SLOP_TOOLS.includes(S.tool)) { settleBegin(e, dot); settle.cell = dotCell(d); }
  }
  strokeBegin(d.x, d.y, e); startAutoPan();
}
function startLP(id) {
  clearTimeout(lpTimer);
  if (!S.longPress) return;
  if (!['pencil', 'eraser', 'dither', 'shade', 'fill', 'picker'].includes(S.tool) && !penOnly()) return;
  lpTimer = setTimeout(() => {
    const p = ptrs.get(id); if (!p || Math.hypot(p.x - p.sx, p.y - p.sy) > 8) return;
    if (gmode === 'draw' && stroke) strokeCancel();
    settle = null; drawShift = null;
    strokePtr = null; gmode = 'pick'; pickAt(p.x, p.y); if (p.type === 'touch') { loupePt = { x: p.x, y: p.y }; req(); } toast('Eyedropper — slide to pick');
  }, 500);
}
function gestureBase() {
  const t = touches(); if (t.length < 2) return;
  const r = stageRect();
  gest.c0 = { x: (t[0].x + t[1].x) / 2 - r.left, y: (t[0].y + t[1].y) / 2 - r.top };
  gest.d0 = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1;
  gest.z0 = view.zoom; gest.ox0 = view.ox; gest.oy0 = view.oy;
}
function gestureMove() {
  const t = touches(); if (t.length < 2 || !gest.c0) return;
  const r = stageRect();
  const c = { x: (t[0].x + t[1].x) / 2 - r.left, y: (t[0].y + t[1].y) / 2 - r.top }, d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1;
  if (Math.hypot(c.x - gest.c0.x, c.y - gest.c0.y) > 12 || Math.abs(d - gest.d0) > 14) gest.moved = true;
  if (!gest.moved) return;
  const z = clamp(gest.z0 * d / gest.d0, 0.25, 96), px = (gest.c0.x - gest.ox0) / gest.z0, py = (gest.c0.y - gest.oy0) / gest.z0;
  view.zoom = z; view.ox = c.x - px * z; view.oy = c.y - py * z; gest.lc = c; showZoom(); req();
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); springUse();
  try { cv.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'pen' && !penSeen) { penSeen = true; S.penSeen = true; saveS(); if (S.penOnly === 'auto') toast('Pencil detected ✏️ fingers now pan & zoom'); }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, t: now() });
  if (e.pointerType === 'touch') {
    if (strokePtr != null && ptrs.get(strokePtr) && ptrs.get(strokePtr).type !== 'touch') { ptrs.delete(e.pointerId); return; } // palm rejection
    // The hand holding the phone wraps onto the glass. While another finger draws, a touch on the very edge is grip.
    if (gmode === 'draw' && touches().length > 1 && (e.clientX < 14 || e.clientX > innerWidth - 14)) { ptrs.delete(e.pointerId); return; }
    if (drawHeld) {
      // DRAW may be held before the steering finger lands.
      if (touches().length === 1) gmode = 'cursor';
      else ptrs.delete(e.pointerId);
      return;
    }
    const t = touches();
    if (t.length === 1) {
      if (S.cursorMode) { locateCursor(); gmode = 'cursor'; return; }
      // One-shot actions: aim with the loupe, slide to correct, lift to apply.
      if (!penOnly() && (pickLayerNext || S.tool === 'fill' || (S.tool === 'tiles' && ['pick','collide','fill'].includes(S.tileMode)) ||
          (S.tool === 'select' && ['wand','poly'].includes(S.selMode) && !overSelection(screenToDoc(e.clientX, e.clientY))))) {
        gmode = 'tap'; settleBegin(e, false); loupePt = { x: e.clientX, y: e.clientY }; req(); startLP(e.pointerId); return;
      }
      if (penOnly()) { gmode = 'pan'; startLP(e.pointerId); return; }
      gmode = 'draw'; strokePtr = e.pointerId; beginAt(e); startLP(e.pointerId); return;
    }
    clearTimeout(lpTimer);
    if (gmode === 'draw' && stroke) { if (settle || now() - stroke.t0 < 400 || !stroke.moved) strokeCancel(); else strokeEnd(); }
    strokePtr = null; lastScreen = null; loupePt = null; settle = null; drawShift = null;
    if (gmode !== 'gesture') gest = { n: t.length, t0: now(), moved: false };
    else gest.n = Math.max(gest.n, t.length);
    gmode = 'gesture';
    if (t.length >= 3 && !gest.scrub) scrubStart(); else if (!gest.scrub) gestureBase();
    if (t.length === 2) { clearTimeout(gest.holdT); const g = gest; g.holdT = setTimeout(() => { if (gmode === 'gesture' && gest === g && !g.moved && !g.scrub && touches().length === 2) { g.ringed = true; g.moved = true; const q = touches(); openRing((q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2); } }, 480); }
    return;
  }
  if (drawHeld || touches().length) { ptrs.delete(e.pointerId); return; }
  if (e.pointerType === 'mouse' && (e.button === 1 || spaceDown)) { gmode = 'pan'; return; }
  if (e.pointerType === 'mouse' && e.button === 2) { gmode = 'pick'; pickAt(e.clientX, e.clientY); return; }
  if (stroke) return;
  gmode = 'draw'; strokePtr = e.pointerId; beginAt(e);
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) { if (e.pointerType !== 'touch') { hover = screenToDoc(e.clientX, e.clientY); req(); } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) clearTimeout(lpTimer);
  if (e.pointerType !== 'touch') hover = screenToDoc(e.clientX, e.clientY);
  switch (gmode) {
    case 'draw': {
      if (e.pointerId !== strokePtr) return;
      lastScreen = { x: e.clientX, y: e.clientY, type: e.pointerType };
      if (settle) {
        const far = settleTrack(e);
        if (far < (stroke && stroke.tool === 'liveh' ? 3 : SETTLE)) { if (settle.dot && settle.rest) aimDot(settledPt(settle, { x: e.clientX, y: e.clientY }), e); return; }
        const dot = settle.dot; settleBreak(e);
        if (dot) { loupePt = { x: e.clientX, y: e.clientY }; req(); break; }
      }
      const sx = drawShift ? drawShift.x : 0, sy = drawShift ? drawShift.y : 0;
      if (e.pointerType === 'touch') loupePt = { x: e.clientX + sx, y: e.clientY + sy };
      const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      for (const ev of (evs.length ? evs : [e])) { const d = screenToDoc(ev.clientX + sx, ev.clientY + sy); strokeMove(d.x, d.y, e); }
      if (e.pointerType !== 'touch') req();
      break;
    }
    case 'pan': view.ox += dx; view.oy += dy; req(); break;
    case 'tap': if (settle) { settleTrack(e); loupePt = settledPt(settle, { x: e.clientX, y: e.clientY }); if (Math.hypot(p.x - p.sx, p.y - p.sy) > SETTLE) { settle.rest = settle.rest || settle.pts[0]; loupePt = { x: e.clientX, y: e.clientY }; } req(); } break;
    case 'cursor':
      steerCursor(dx, dy, e); break;
    case 'gesture': if (gest.scrub) scrubMove(); else gestureMove(); break;
    case 'pick': (p.trail = p.trail || []).push({ x: e.clientX, y: e.clientY, t: now() }); pickAt(e.clientX, e.clientY); if (e.pointerType === 'touch') { loupePt = { x: e.clientX, y: e.clientY }; req(); } break;
    case 'gestureEnd': break; // remaining fingers no longer share the scrub origin
  }
});
function pointerUp(e) {
  const p = ptrs.get(e.pointerId); if (!p) return;
  ptrs.delete(e.pointerId); clearTimeout(lpTimer); if (loupePt) { loupePt = null; req(); }
  const cancelled = e.type !== 'pointerup', t = now();
  if (gmode === 'tap' && !cancelled) {
    const s = settle, q = s ? restAt(s, t - PEEL) : p, moved = s && Math.hypot(q.x - s.x, q.y - s.y) > SETTLE;
    const at = !s || moved ? q : settledPt(s, q), d = screenToDoc(at.x, at.y);
    settle = null; strokeBegin(d.x, d.y, e); strokeEnd();
  }
  if (gmode === 'pick' && !cancelled && p.trail) { const q = restAt({ pts: p.trail }, t - PEEL); pickAt(q.x, q.y); }
  if (gmode === 'draw') {
    if (e.pointerId === strokePtr) {
      if (settle && settle.dot && settle.rest && !cancelled) { const q = restAt(settle, t - PEEL); aimDot(settledPt(settle, q.t >= settle.rest.t ? q : settle.rest), e); loupePt = null; }
      const dot = !!settle; settle = null; drawShift = null;
      // iOS takes a touch away for calls, alerts and system swipes. A stroke that was really drawn is kept.
      const real = stroke && stroke.moved && t - stroke.t0 > 350;
      cancelled && (dot || !real) ? strokeCancel() : strokeEnd();
      strokePtr = null; lastScreen = null; gmode = null;
    }
  }
  else if (gmode === 'gesture' || gmode === 'gestureEnd') {
    if (cancelled) gest.cancelled = true;
    clearTimeout(gest.holdT);
    const rem = touches().length;
    if (rem >= 2 && !gest.scrub) gestureBase();
    else if (rem >= 1) gmode = 'gestureEnd';
    else {
      if (gest.scrub) { if (gest.moved) { scrubEnd(); gmode = null; gest = null; return; } gest.scrub = null; $('hud').classList.remove('show'); }
      if (!gest.cancelled && !gest.moved && now() - gest.t0 < 380) { if (gest.n === 2) undo(); else if (gest.n >= 3) redo(); }
      else if (gest.lc) { const r = stageRect(); snapZoom(gest.lc.x + r.left, gest.lc.y + r.top); locateCursor(); }
      gmode = null; gest = null;
    }
  } else if (!ptrs.size) gmode = null;
  if (!ptrs.size && gmode !== 'draw') gmode = null;
  req();
}
cv.addEventListener('pointerup', pointerUp);
cv.addEventListener('pointercancel', pointerUp);
cv.addEventListener('lostpointercapture', pointerUp);
cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !ptrs.has(e.pointerId)) { hover = null; req(); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey || !e.shiftKey) {
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.metaKey) { view.ox -= e.deltaX; req(); return; }
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)); zoomAt(e.clientX, e.clientY, view.zoom * f);
  } else { view.ox -= e.deltaY; req(); }
}, { passive: false });
// iOS Safari pinch on canvas fallback, and its swipe-from-the-edge "back", which would leave the drawing.
document.addEventListener('gesturestart', e => e.preventDefault());
cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

// auto-pan when drawing near the edge
function startAutoPan() { if (autoPanOn || !S.autoPan) return; autoPanOn = true; requestAnimationFrame(autoPanTick); }
function autoPanTick() {
  if (!stroke || stroke.tool === 'look' || !S.autoPan || S.cursorMode || !lastScreen || lastScreen.type === 'mouse') { autoPanOn = false; return; }
  // A stationary touch at the rim must still be a dot or an eyedropper.
  const pointer = ptrs.get(strokePtr);
  if (!pointer || settle || Math.hypot(pointer.x - pointer.sx, pointer.y - pointer.sy) < 4) { requestAnimationFrame(autoPanTick); return; }
  const r = stageRect(), m = Math.min(48, r.height / 4, r.width / 4), x = lastScreen.x - r.left, y = lastScreen.y - r.top;
  const dw = doc.w * view.zoom, dh = doc.h * view.zoom;
  let vx = 0, vy = 0;
  if (x < m && view.ox < 0) vx = (m - x) / m * 9; else if (x > r.width - m && view.ox + dw > r.width) vx = -(x - (r.width - m)) / m * 9;
  if (y < m && view.oy < 0) vy = (m - y) / m * 9; else if (y > r.height - m && view.oy + dh > r.height) vy = -(y - (r.height - m)) / m * 9;
  vx = clamp(vx, -9, 9); vy = clamp(vy, -9, 9);
  if (vx || vy) { view.ox += vx; view.oy += vy; const d = screenToDoc(lastScreen.x + (drawShift ? drawShift.x : 0), lastScreen.y + (drawShift ? drawShift.y : 0)); strokeMove(d.x, d.y); req(); }
  requestAnimationFrame(autoPanTick);
}
// After a pan, zoom or asset change never paint with an off-screen cursor.
function locateCursor() {
  if (!S.cursorMode || drawHeld) return;
  const r = stageRect(), p = docToScreen(cursorPos);
  if (p.x < r.left || p.x >= r.right || p.y < r.top || p.y >= r.bottom ||
      cursorPos.x >= doc.w || cursorPos.y >= doc.h) {
    const d = screenToDoc(r.left + r.width / 2, r.top + r.height / 2);
    cursorPos = { x: clamp(Math.floor(d.x), 0, doc.w - 1) + .5, y: clamp(Math.floor(d.y), 0, doc.h - 1) + .5 };
    keepCursorVisible(); req();
  }
}
function keepCursorVisible() {
  const r = stageRect(), sx = view.ox + cursorPos.x * view.zoom, sy = view.oy + cursorPos.y * view.zoom;
  const mx = Math.min(60, r.width / 4), my = Math.min(60, r.height / 4);
  // Reserve thumb space only near DRAW, especially in landscape.
  const bottom = sx > r.width - 108 ? Math.min(116, r.height / 2) : my;
  view.ox += clamp(sx, mx, r.width - mx) - sx;
  view.oy += clamp(sy, my, r.height - bottom) - sy;
}
function steerCursor(dx, dy, e) {
  // Slow motion gives each pixel at least 8pt of travel. Swipes can cross a room.
  const fine = Math.max(view.zoom, 8);
  const gain = 1 / fine + (1 / view.zoom - 1 / fine) * clamp((Math.hypot(dx, dy) - 3) / 10, 0, 1);
  cursorPos.x = clamp(cursorPos.x + dx * gain, 0, doc.w - .01);
  cursorPos.y = clamp(cursorPos.y + dy * gain, 0, doc.h - .01);
  keepCursorVisible();
  if (drawHeld) strokeMove(cursorPos.x, cursorPos.y, e);
  req();
}
// DRAW also acts as a one-thumb trackpad. With two thumbs, the canvas steers.
const drawBtn = $('drawBtn');
let drawTouch = null;
drawBtn.setAttribute('aria-label', 'Draw at cursor. Drag to paint.');
ownTouch(drawBtn).addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation();
  if (stroke || drawHeld || (gmode && gmode !== 'cursor')) return;
  try { drawBtn.setPointerCapture(e.pointerId); } catch {}
  locateCursor(); keepCursorVisible();
  drawTouch = { id: e.pointerId, x: e.clientX, y: e.clientY, moving: false };
  drawHeld = true; drawBtn.classList.add('held'); strokeBegin(cursorPos.x, cursorPos.y, e);
});
drawBtn.addEventListener('pointermove', e => {
  if (!drawTouch || e.pointerId !== drawTouch.id) return;
  const dx = e.clientX - drawTouch.x, dy = e.clientY - drawTouch.y;
  if (!drawTouch.moving && Math.hypot(dx, dy) < 4) return;
  drawTouch.moving = true; drawTouch.x = e.clientX; drawTouch.y = e.clientY;
  if (!touches().length) steerCursor(dx, dy, e);
});
function dbUp(e) {
  if (!drawTouch || e.pointerId !== drawTouch.id) return;
  drawTouch = null; drawHeld = false; drawBtn.classList.remove('held'); req();
  e.type === 'pointerup' ? strokeEnd() : strokeCancel();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) drawBtn.addEventListener(type, dbUp);
window.addEventListener('blur', () => {
  spaceDown = false;
  if (drawTouch) dbUp({ pointerId: drawTouch.id });
  for (const pointerId of ptrs.keys()) pointerUp({ pointerId });
});

// keyboard
window.addEventListener('keydown', e => {
  if ($('scene') || $('pkGame') || $('dlg').classList.contains('show')) return;
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (k === ' ') { spaceDown = true; e.preventDefault(); return; }
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 'c') { e.preventDefault(); copySel(false); return; }
  if (mod && k === 'x') { e.preventDefault(); copySel(true); return; }
  if (mod && k === 'v') { e.preventDefault(); paste(); return; }
  if (mod && k === 'a') { e.preventDefault(); selectAll(); return; }
  if (mod && k === 'd') { e.preventDefault(); deselect(); return; }
  if (mod && k === 's') { e.preventDefault(); saveNow(true); return; }
  if (mod) return;
  const t = TOOLS.find(t => t[2] === k); if (t && ((t[0] !== 'tiles' && t[0] !== 'objects') || doc.kind === 'map')) { setTool(t[0]); return; }
  if (k === 'x') swapColors();
  else if (k === '[') setSize(S.size - 1); else if (k === ']') setSize(S.size + 1);
  else if (k === 'delete' || k === 'backspace') deleteSel();
  else if (k === 'escape' || k === 'enter') deselect();
  else if (k === ',') setFrame(cur.frame - 1); else if (k === '.') setFrame(cur.frame + 1);
  else if (k === '+' || k === '=') { const r = stageRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, view.zoom * 2); snapZoom(r.left + r.width / 2, r.top + r.height / 2); }
  else if (k === '-') { const r = stageRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, view.zoom / 2); snapZoom(r.left + r.width / 2, r.top + r.height / 2); }
  else if (k === '0') fit();
  else if (k === 'p') togglePlay();
  else if (k === 'h') openHistory();
});
window.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });

