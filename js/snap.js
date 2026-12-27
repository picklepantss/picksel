'use strict';
/* Picksel — Smart snapping for lines and shapes.
   Ends lock onto the ends/corners of things already drawn; line angles lock to clean pixel-art ratios
   (flat, upright, 45°, 2:1, 1:2, 3:1, 1:3) so every step of the staircase is even. */
let snapMarks = [], snapHint = null, snapBase = null;
const SNAP_RATIOS = [[1, 0, '—'], [0, 1, '|'], [1, 1, '45°'], [2, 1, '2:1'], [1, 2, '1:2'], [3, 1, '3:1'], [1, 3, '1:3']];
function addSnapPts(pts) {
  if (!doc) return;
  for (const [x, y] of pts) snapMarks.push({ aid: doc.id, x, y });
  if (snapMarks.length > 400) snapMarks = snapMarks.slice(-400);
}
// Art as it was before the current edit (so a line never snaps to its own moving end).
function snapBaseFor(layer, before) {
  const f = cur.frame, saved = layer ? layer.cels[f] : null;
  if (layer) layer.cels[f] = before;
  snapBase = composite(f, { float: false });
  if (layer) layer.cels[f] = saved;
}
function snapPoint(x, y, exclude) {
  if (S.snap === false) return null;
  // A window can be narrower than a fingertip at scene scale, and its pane sits only two pixels inside the frame.
  const r = S.tool === 'line' ? Math.min(12, Math.max(1.5, 14 / view.zoom)) : Math.min(5, Math.max(1, 5 / view.zoom)); let best = null, bd = r;
  const consider = (px, py, w) => { if (exclude && exclude[0] === px && exclude[1] === py) return; const d = Math.hypot(px + .5 - x, py + .5 - y) * w; if (d < bd) { bd = d; best = [px, py]; } };
  for (const m of snapMarks) if (m.aid === doc.id) consider(m.x, m.y, 0.8);
  if (!snapBase) { ensureComp(); }
  const a = snapBase || compArr, W = doc.w, H = doc.h, R = Math.ceil(r);
  const x0 = Math.max(0, Math.floor(x) - R), x1 = Math.min(W - 1, Math.floor(x) + R), y0 = Math.max(0, Math.floor(y) - R), y1 = Math.min(H - 1, Math.floor(y) + R);
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    if (!(a[yy * W + xx] >>> 24)) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = xx + dx, Y = yy + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && (a[Y * W + X] >>> 24)) n++; }
    if (n <= 1) consider(xx, yy, 1);
  }
  return best;
}
// End of a line from (sx,sy) toward the finger at (x,y): an existing end if close, else a clean angle, else free.
function snapLineEnd(sx, sy, x, y) {
  snapHint = null;
  if (S.snap === false) return [Math.floor(x), Math.floor(y)];
  const p = snapPoint(x, y, [sx, sy]);
  if (p) { snapHint = { x: p[0], y: p[1], label: 'end' }; return p; }
  const vx = x - (sx + .5), vy = y - (sy + .5), L = Math.hypot(vx, vy);
  if (L < 3) return [Math.floor(x), Math.floor(y)];
  const ang = Math.atan2(vy, vx); let best = null, bd = 4.5 * Math.PI / 180;
  for (const [a, b, label] of SNAP_RATIOS) for (const sa of a ? [1, -1] : [1]) for (const sb of b ? [1, -1] : [1]) {
    const dx = a * sa, dy = b * sb, d = Math.abs(Math.atan2(Math.sin(ang - Math.atan2(dy, dx)), Math.cos(ang - Math.atan2(dy, dx))));
    if (d < bd) { bd = d; best = [dx, dy, label]; }
  }
  if (!best) return [Math.floor(x), Math.floor(y)];
  const [dx, dy, label] = best, n = Math.max(1, Math.round((vx * dx + vy * dy) / (dx * dx + dy * dy)));
  const e = [sx + dx * n, sy + dy * n]; snapHint = { x: e[0], y: e[1], label }; return e;
}
function drawSnapHint(ctx) {
  if (!snapHint || !stroke) return;
  const z = view.zoom, X = view.ox + (snapHint.x + .5) * z, Y = view.oy + (snapHint.y + .5) * z;
  ctx.beginPath(); ctx.arc(X, Y, Math.max(9, z * .9), 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = '#9bd35a'; ctx.stroke(); ctx.lineWidth = 1;
  if (snapHint.label) {
    ctx.font = '600 12px -apple-system,system-ui,sans-serif'; const w = ctx.measureText(snapHint.label).width + 12;
    ctx.fillStyle = '#000c'; ctx.fillRect(X + 14, Y - 26, w, 20); ctx.fillStyle = '#9bd35a'; ctx.fillText(snapHint.label, X + 20, Y - 12);
  }
}
