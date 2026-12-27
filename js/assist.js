'use strict';
/* Picksel — Drawing assists: precision loupe, layer finding, custom brushes. */

/* ---------- precision loupe: a magnifier above the finger, like the iOS text loupe ---------- */
let loupePt = null; // {x,y} client coords while a finger is drawing or picking
function drawLoupe(ctx, src) {
  if (!S.loupe || !loupePt || view.zoom >= 44) return; // past this a pixel is bigger than a fingertip
  const r = stageRect(), d = screenToDoc(loupePt.x, loupePt.y), px = Math.floor(d.x), py = Math.floor(d.y);
  if (px < -2 || py < -2 || px > doc.w + 1 || py > doc.h + 1) return;
  const R = Math.min(58, r.height / 2 - 5, r.width / 2 - 5), N = view.zoom < 12 ? 11 : view.zoom < 22 ? 9 : 7, m = (2 * R) / N, half = (N - 1) / 2;
  if (R < 24) return;
  const tx = loupePt.x - r.left, ty = loupePt.y - r.top;
  let cx = tx, cy = ty - 112;
  if (cy - R < 4) cy = ty + 112;
  // In landscape there may only be space to the side of the finger.
  if (cy + R > r.height - 4) { cx += tx < r.width / 2 ? 112 : -112; cy = ty; }
  cy = clamp(cy, R + 4, r.height - R - 4);
  cx = clamp(cx, R + 4, r.width - R - 4);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.closePath();
  ctx.shadowColor = '#000a'; ctx.shadowBlur = 16; ctx.fillStyle = '#2c2f35'; ctx.fill(); ctx.shadowBlur = 0;
  ctx.clip();
  const x0 = cx - R, y0 = cy - R;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { ctx.fillStyle = (i + j) & 1 ? '#9a9ca3' : '#7d8087'; ctx.fillRect(x0 + i * m, y0 + j * m, m + .5, m + .5); }
  ctx.imageSmoothingEnabled = false;
  const sx = px - half, sy = py - half;
  const ix = Math.max(0, sx), iy = Math.max(0, sy), ex = Math.min(doc.w, sx + N), ey = Math.min(doc.h, sy + N);
  if (ex > ix && ey > iy) ctx.drawImage(src, ix, iy, ex - ix, ey - iy, x0 + (ix - sx) * m, y0 + (iy - sy) * m, (ex - ix) * m, (ey - iy) * m);
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let k = 1; k < N; k++) { ctx.moveTo(x0 + k * m, y0); ctx.lineTo(x0 + k * m, y0 + 2 * R); ctx.moveTo(x0, y0 + k * m); ctx.lineTo(x0 + 2 * R, y0 + k * m); }
  ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x0 + half * m, y0 + half * m, m, m);
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(x0 + half * m - 1.5, y0 + half * m - 1.5, m + 3, m + 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = gmode === 'pick' ? css(S.fg | 0xFF000000) : '#e8eaef'; ctx.stroke(); ctx.lineWidth = 1;
}

/* ---------- finding layers by touching the art ---------- */
let pickLayerNext = false;
function pickLayerAt(px, py) {
  if (px < 0 || py < 0 || px >= doc.w || py >= doc.h) return false;
  for (let li = doc.layers.length - 1; li >= 0; li--) {
    const l = doc.layers[li], c = l.cels[cur.frame];
    if (l.visible && c && (c[py * doc.w + px] >>> 24)) {
      if (li !== cur.layer) { commitFloat(); cur.layer = li; compDirty = true; req(); if (sheetName === 'layers') renderSheet(); toast('Layer: ' + l.name); }
      return true;
    }
  }
  return false;
}

/* ---------- custom brushes made from pixels ---------- */
const customBrush = () => (S.brushes || []).find(b => b.id === S.brush) || null;
function makeBrush() {
  let w, hh, px;
  if (float) { w = float.w; hh = float.h; px = Array.from(float.data, (v, i) => float.mask[i] ? v : 0); }
  else if (sel) {
    const c = L().cels[cur.frame]; if (!c) return toast('Nothing selected on this layer');
    w = sel.x1 - sel.x0 + 1; hh = sel.y1 - sel.y0 + 1; px = [];
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = (sel.y0 + y) * doc.w + sel.x0 + x; px.push(sel.mask[i] ? c[i] : 0); }
  } else return toast('Select some pixels first');
  if (w > 64 || hh > 64) return toast('Brushes can be up to 64×64');
  if (!px.some(v => v >>> 24)) return toast('Selection is empty');
  const b = { id: nid(), w, h: hh, px };
  S.brushes = [...(S.brushes || []), b].slice(-16); S.brush = b.id; saveS();
  setTool('pencil'); toast('Brush ready — paint with it');
}
function stampCustom(c, x, y, fn) {
  const b = customBrush(), ox = Math.floor(b.w / 2), oy = Math.floor(b.h / 2), own = S.brushColor && stroke && stroke.tool === 'pencil';
  for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) {
    const v = b.px[j * b.w + i]; if (!(v >>> 24)) continue;
    plot(c, x + i - ox, y + j - oy, own ? () => v >>> 0 : fn);
  }
}
function brushThumb(b) {
  const cnv = arrToCanvas(Uint32Array.from(b.px), b.w, b.h); cnv.style.cssText = 'width:22px;height:22px;image-rendering:pixelated';
  return cnv;
}
