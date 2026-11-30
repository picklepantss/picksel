'use strict';
/* Picksel — Pointer, touch, Pencil, gesture & keyboard input. Files share one global scope; load order is set in index.html. */
/* ---------------- input ---------------- */
const ptrs = new Map();
let gmode = null, gest = null, lpTimer = 0, strokePtr = null, lastScreen = null, spaceDown = false, penSeen = !!S.penSeen, autoPanOn = false;
const penOnly = () => S.penOnly === 'on' || (S.penOnly === 'auto' && penSeen);
const touches = () => [...ptrs.values()].filter(p => p.type === 'touch');

function beginAt(e) {
  const d = screenToDoc(e.clientX, e.clientY);
  lastScreen = { x: e.clientX, y: e.clientY, type: e.pointerType };
  if (e.pointerType === 'touch') loupePt = { x: e.clientX, y: e.clientY };
  strokeBegin(d.x, d.y, e); startAutoPan();
}
function startLP(id) {
  clearTimeout(lpTimer);
  if (!S.longPress) return;
  if (!['pencil', 'eraser', 'dither', 'shade', 'fill', 'picker'].includes(S.tool) && !penOnly()) return;
  lpTimer = setTimeout(() => {
    const p = ptrs.get(id); if (!p || Math.hypot(p.x - p.sx, p.y - p.sy) > 8) return;
    if (gmode === 'draw' && stroke) strokeCancel();
    strokePtr = null; gmode = 'pick'; pickAt(p.x, p.y); if (p.type === 'touch') { loupePt = { x: p.x, y: p.y }; req(); } toast('Eyedropper — slide to pick');
  }, 420);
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
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'pen' && !penSeen) { penSeen = true; S.penSeen = true; saveS(); if (S.penOnly === 'auto') toast('Pencil detected ✏️ fingers now pan & zoom'); }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, t: now() });
  if (e.pointerType === 'touch') {
    if (strokePtr != null && ptrs.get(strokePtr) && ptrs.get(strokePtr).type !== 'touch') { ptrs.delete(e.pointerId); return; } // palm rejection
    if (drawHeld) return;
    const t = touches();
    if (t.length === 1) {
      if (S.cursorMode) { gmode = 'cursor'; return; }
      if (penOnly()) { gmode = 'pan'; startLP(e.pointerId); return; }
      gmode = 'draw'; strokePtr = e.pointerId; beginAt(e); startLP(e.pointerId); return;
    }
    clearTimeout(lpTimer);
    if (gmode === 'draw' && stroke) { if (now() - stroke.t0 < 400 || !stroke.moved) strokeCancel(); else strokeEnd(); }
    strokePtr = null; lastScreen = null; loupePt = null;
    if (gmode !== 'gesture') gest = { n: t.length, t0: now(), moved: false };
    else gest.n = Math.max(gest.n, t.length);
    gmode = 'gesture';
    if (t.length >= 3 && !gest.scrub) scrubStart(); else if (!gest.scrub) gestureBase();
    if (t.length === 2) { clearTimeout(gest.holdT); const g = gest; g.holdT = setTimeout(() => { if (gmode === 'gesture' && gest === g && !g.moved && !g.scrub && touches().length === 2) { g.ringed = true; g.moved = true; const q = touches(); openRing((q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2); } }, 480); }
    return;
  }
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
      if (e.pointerType === 'touch') loupePt = { x: e.clientX, y: e.clientY };
      const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      for (const ev of (evs.length ? evs : [e])) { const d = screenToDoc(ev.clientX, ev.clientY); strokeMove(d.x, d.y, e); }
      if (e.pointerType !== 'touch') req();
      break;
    }
    case 'pan': view.ox += dx; view.oy += dy; req(); break;
    case 'cursor':
      cursorPos.x = clamp(cursorPos.x + dx / view.zoom, -0.5, doc.w - 0.01 + 0.5); cursorPos.y = clamp(cursorPos.y + dy / view.zoom, -0.5, doc.h - 0.01 + 0.5);
      keepCursorVisible();
      if (drawHeld) strokeMove(cursorPos.x, cursorPos.y, e);
      req(); break;
    case 'gesture': if (gest.scrub) scrubMove(); else gestureMove(); break;
    case 'pick': pickAt(e.clientX, e.clientY); if (e.pointerType === 'touch') { loupePt = { x: e.clientX, y: e.clientY }; req(); } break;
    case 'gestureEnd': if (gest && gest.scrub) scrubMove(); break;
  }
});
function pointerUp(e) {
  const p = ptrs.get(e.pointerId); if (!p) return;
  ptrs.delete(e.pointerId); clearTimeout(lpTimer); if (loupePt) { loupePt = null; req(); }
  if (gmode === 'draw') { if (e.pointerId === strokePtr) { strokeEnd(); strokePtr = null; lastScreen = null; gmode = null; } }
  else if (gmode === 'gesture' || gmode === 'gestureEnd') {
    const rem = touches().length;
    if (rem >= 2 && !gest.scrub) gestureBase();
    else if (rem >= 1) gmode = 'gestureEnd';
    else {
      if (gest.scrub) { if (gest.moved) { scrubEnd(); gmode = null; gest = null; return; } gest.scrub = null; $('hud').classList.remove('show'); }
      if (!gest.moved && now() - gest.t0 < 380) { if (gest.n === 2) undo(); else if (gest.n >= 3) redo(); }
      else if (gest.lc) { const r = stageRect(); snapZoom(gest.lc.x + r.left, gest.lc.y + r.top); }
      gmode = null; gest = null;
    }
  } else if (!ptrs.size) gmode = null;
  if (!ptrs.size && gmode !== 'draw') gmode = null;
}
cv.addEventListener('pointerup', pointerUp);
cv.addEventListener('pointercancel', pointerUp);
cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !ptrs.has(e.pointerId)) { hover = null; req(); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey || !e.shiftKey) {
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.metaKey) { view.ox -= e.deltaX; req(); return; }
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)); zoomAt(e.clientX, e.clientY, view.zoom * f);
  } else { view.ox -= e.deltaY; req(); }
}, { passive: false });
// iOS Safari pinch on canvas fallback
document.addEventListener('gesturestart', e => e.preventDefault());

// auto-pan when drawing near the edge
function startAutoPan() { if (autoPanOn || !S.autoPan) return; autoPanOn = true; requestAnimationFrame(autoPanTick); }
function autoPanTick() {
  if (!stroke || !S.autoPan || S.cursorMode || !lastScreen || lastScreen.type === 'mouse') { autoPanOn = false; return; }
  const r = stageRect(), m = 48, x = lastScreen.x - r.left, y = lastScreen.y - r.top;
  const dw = doc.w * view.zoom, dh = doc.h * view.zoom;
  let vx = 0, vy = 0;
  if (x < m && view.ox < 0) vx = (m - x) / m * 9; else if (x > r.width - m && view.ox + dw > r.width) vx = -(x - (r.width - m)) / m * 9;
  if (y < m && view.oy < 0) vy = (m - y) / m * 9; else if (y > r.height - m && view.oy + dh > r.height) vy = -(y - (r.height - m)) / m * 9;
  if (vx || vy) { view.ox += vx; view.oy += vy; const d = screenToDoc(lastScreen.x, lastScreen.y); strokeMove(d.x, d.y); req(); }
  requestAnimationFrame(autoPanTick);
}
function keepCursorVisible() {
  const r = stageRect(), m = 60, sx = view.ox + cursorPos.x * view.zoom, sy = view.oy + cursorPos.y * view.zoom;
  if (sx < m) view.ox += m - sx; else if (sx > r.width - m) view.ox -= sx - (r.width - m);
  if (sy < m) view.oy += m - sy; else if (sy > r.height - m - 90) view.oy -= sy - (r.height - m - 90);
}
// precision cursor DRAW button
const drawBtn = $('drawBtn');
drawBtn.addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation(); try { drawBtn.setPointerCapture(e.pointerId); } catch {}
  if (stroke) return;
  drawHeld = true; drawBtn.classList.add('held'); strokeBegin(cursorPos.x, cursorPos.y, e);
});
const dbUp = () => { if (!drawHeld) return; drawHeld = false; drawBtn.classList.remove('held'); strokeEnd(); };
drawBtn.addEventListener('pointerup', dbUp); drawBtn.addEventListener('pointercancel', dbUp);

// keyboard
window.addEventListener('keydown', e => {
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

