'use strict';
/* Picksel — Repeat in place: one window becomes a row of windows, one brick a wall.
   Pull the green corner of a selection: evenly spaced copies follow, and the last one lands under the finger. */
const REP_OUT = 12; // the corner sits this far outside the selection, so that the selection itself stays free to be moved
const canRepeat = () => S.tool === 'select' && sel && !float && !live && !polySel && doc.kind !== 'map' && !(sel.x0 === 0 && sel.y0 === 0 && sel.x1 === doc.w - 1 && sel.y1 === doc.h - 1);
const repCorner = () => [sel.x1 + 1 + REP_OUT / view.zoom, sel.y1 + 1 + REP_OUT / view.zoom];
const overRepeat = (x, y) => { if (!canRepeat()) return false; const p = repCorner(); return Math.hypot(p[0] - x, p[1] - y) * view.zoom < 22; };
// Copies along one direction: as many as fit without coming closer than they are now, spread so that the last one ends at the finger.
function repLine(size, reach, near, count) {
  const len = Math.max(size, Math.abs(reach)), n = count || Math.max(1, Math.floor((len + near) / (size + near))), gap = n > 1 ? Math.max(0, Math.floor((len - n * size) / (n - 1))) : near;
  return { n, gap, dir: reach < 0 ? -1 : 1, len: n * size + (n - 1) * gap };
}
function startRepeat(begin) {
  if (float) commitFloat(); if (!sel || !canEdit()) return false; const l = L(), src = l.cels[cur.frame], { x0, y0, x1, y1, mask } = sel, w = x1 - x0 + 1, hh = y1 - y0 + 1, px = new Uint32Array(w * hh);
  if (src) for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = (y0 + y) * doc.w + x0 + x; if (mask[i]) px[y * w + x] = src[i]; }
  if (!src || isEmpty(px)) { toast('Nothing on this layer is selected'); return false; }
  const near = s => Math.max(1, Math.round(s * .4)); live = { kind: 'repeat', l, f: cur.frame, c: cel(), before: src.slice(), wasNull: false, col: S.fg, a: [x0, y0], b: [x1, y1], motif: { px, w, h: hh }, X: repLine(w, w, near(w)), Y: repLine(hh, hh, near(hh)) };
  if (!begin) { const room = doc.w - x0; if (room >= w * 2 + 1) live.X = repLine(w, Math.min(room, w * 2 + near(w)), 1, 2); else if (doc.h - y0 >= hh * 2 + 1) live.Y = repLine(hh, Math.min(doc.h - y0, hh * 2 + near(hh)), 1, 2); liveDraw(); buildOpts(); }
  return true;
}
function repBox(k = live) { const { X, Y, a, motif: m } = k, x0 = X.dir > 0 ? a[0] : a[0] + m.w - X.len, y0 = Y.dir > 0 ? a[1] : a[1] + m.h - Y.len; return [x0, y0, x0 + X.len, y0 + Y.len]; }
function repEach(k, fn) { const { X, Y, a, motif: m } = k; for (let j = 0; j < Y.n; j++) for (let i = 0; i < X.n; i++) fn(a[0] + i * (m.w + X.gap) * X.dir, a[1] + j * (m.h + Y.gap) * Y.dir); }
function repDraw(k) {
  const W = doc.w, Ht = doc.h, m = k.motif; repEach(k, (ox, oy) => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const v = m.px[y * m.w + x], p = ox + x, q = oy + y; if (v >>> 24 && p >= 0 && q >= 0 && p < W && q < Ht) k.c[q * W + p] = v; } });
}
function repDrag(x, y, st) { // x, y: where the corner is pulled to
  const k = live, m = k.motif, go = (v, o, size, max, was) => { const far = clamp(Math.round(v), 0, max), reach = far >= o + size / 2 ? far - o : -(o + size - far); return repLine(size, reach, was.gap); };
  k.X = go(x, k.a[0], m.w, doc.w, st.X); k.Y = go(y, k.a[1], m.h, doc.h, st.Y); liveDraw();
  const s = `${k.X.n * k.Y.n}`; if (s !== k.shown) { k.shown = s; repCount(); }
}
const repCorners = k => { const [x0, y0, x1, y1] = repBox(k), z = REP_OUT / view.zoom; return [k.X.dir > 0 ? x1 + z : x0 - z, k.Y.dir > 0 ? y1 + z : y0 - z]; };
function repSet(axis, n) { const k = live, L_ = k[axis], size = axis === 'X' ? k.motif.w : k.motif.h, room = axis === 'X' ? (L_.dir > 0 ? doc.w - k.a[0] : k.a[0] + size) : (L_.dir > 0 ? doc.h - k.a[1] : k.a[1] + size), max = Math.floor(room / size); n = clamp(n, 1, Math.max(1, max)); const len = Math.min(room, Math.max(L_.len, n * size + (n - 1) * (L_.n > 1 ? 0 : L_.gap))); k[axis] = { ...repLine(size, len * L_.dir, L_.gap, n) }; if (n === 1) k[axis].gap = L_.gap; liveDraw(); repCount(); }
function repCount() { const k = live, t = $('opts').querySelectorAll('.rep b'); if (!k || k.kind !== 'repeat' || t.length < 2) return; t[0].textContent = k.X.n + ' across'; t[1].textContent = k.Y.n + ' down'; const g = $('opts').querySelector('.repGap'); if (g) g.textContent = [k.X.n > 1 ? k.X.gap : null, k.Y.n > 1 ? k.Y.gap : null].filter(v => v !== null).join(' and ') + ' px apart'; }
function repOpts(o) {
  const dial = (axis, less, more) => h('div', { class: 'stepper rep' }, holdBtn('−', () => repSet(axis, live[axis].n - 1), { 'aria-label': less }), h('b', { style: 'min-width:66px' }), holdBtn('+', () => repSet(axis, live[axis].n + 1), { 'aria-label': more }));
  o.append(chip('✓ Apply', true, commitLive), dial('X', 'Fewer across', 'More across'), dial('Y', 'Fewer down', 'More down'), h('span', { class: 'chip note repGap' }), chip('Cancel', false, cancelLive)); repCount();
}
// Everything that was made is selected afterwards: a row of windows can be repeated downwards.
function repDone(k) { const mask = new Uint8Array(doc.w * doc.h), m = k.motif, [x0, y0, x1, y1] = repBox(k); repEach(k, (ox, oy) => { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const p = ox + x, q = oy + y; if (m.px[y * m.w + x] >>> 24 && p >= 0 && q >= 0 && p < doc.w && q < doc.h) mask[q * doc.w + p] = 1; } }); sel = { x0: Math.max(0, x0), y0: Math.max(0, y0), x1: Math.min(doc.w, x1) - 1, y1: Math.min(doc.h, y1) - 1, mask }; }
function drawRepeat(ctx) {
  const at = live && live.kind === 'repeat' ? repCorners(live) : canRepeat() && !stroke ? repCorner() : null; if (!at) return; const x = view.ox + at[0] * view.zoom, y = view.oy + at[1] * view.zoom, on = stroke && stroke.tool === 'liveh';
  if (live) { const [a, b, c, d] = repBox(); ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(155,211,90,.9)'; ctx.strokeRect(view.ox + a * view.zoom - .5, view.oy + b * view.zoom - .5, (c - a) * view.zoom + 1, (d - b) * view.zoom + 1); ctx.restore(); }
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, on ? 14 : 11, 0, 7); ctx.fillStyle = '#9bd35a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.fillStyle = '#1b2412'; for (const [i, j] of [[-5, -5], [1, -5], [-5, 1], [1, 1]]) ctx.fillRect(x + i, y + j, 4, 4); ctx.restore(); // four small tiles: it repeats
}
