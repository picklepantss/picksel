'use strict';
/* Picksel — View & rendering: canvas, onion skin, grids, selection outline, zoom. Files share one global scope; load order is set in index.html. */
/* ---------------- view & render ---------------- */
const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
const view = { zoom: 8, ox: 0, oy: 0 };
const compC = document.createElement('canvas'), dispC = document.createElement('canvas');
let compArr = null, compDirty = true, needRender = false, shownOf = {};
let hover = null, cursorPos = { x: 0, y: 0 }, drawHeld = false;
let checkerPat = null;
{ const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d');
  x.fillStyle = '#9a9ca3'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#7d8087'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
  checkerPat = ctx.createPattern(c, 'repeat'); }

function req() { if (!needRender) { needRender = true; requestAnimationFrame(render); } }
function dirty(local) { compDirty = true; if (!local) docVer++; req(); scheduleThumbs(); scheduleSave(); }
/* Layer-cached compositing: layers below and above the active one are blended once and reused,
   so a stroke only re-blends the layer being drawn on, however many layers the sprite has. */
const stack = { key: '', below: null, above: null };
function ensureComp() {
  if (!compDirty && compArr) return;
  if (doc.kind === 'map' || doc.layers.some(l => l.blend && l.blend !== 'normal')) { compArr = composite(cur.frame); arrToCanvas(compArr, doc.w, doc.h, compC); compDirty = false; return; }
  const n = doc.layers.length, li = cur.layer, key = doc.id + ':' + docVer + ':' + cur.frame + ':' + li + ':' + n;
  if (stack.key !== key) {
    stack.below = li > 0 ? composite(cur.frame, { from: 0, to: li - 1 }) : null;
    stack.above = li < n - 1 ? composite(cur.frame, { from: li + 1, to: n - 1 }) : null;
    stack.key = key;
  }
  const out = stack.below ? stack.below.slice() : new Uint32Array(doc.w * doc.h);
  const mid = composite(cur.frame, { from: li, to: li }), l = doc.layers[li];
  if (l && l.visible) for (let i = 0; i < mid.length; i++) if (mid[i] >>> 24) blendPx(out, i, mid[i], 255);
  if (stack.above) { const a = stack.above; for (let i = 0; i < a.length; i++) if (a[i] >>> 24) blendPx(out, i, a[i], 255); }
  compArr = out; arrToCanvas(compArr, doc.w, doc.h, compC); compDirty = false;
}
function moodDiff(now_, was, out, fn, w) { // recolors what is different, and answers where that is
  let x0 = w, y0 = -1, x1 = 0, y1 = 0; for (let i = 0, n = out.length; i < n; i++) { const c = now_[i]; if (c === was[i]) continue; out[i] = fn(c); const x = i % w, y = (i - x) / w; if (y0 < 0) y0 = y; y1 = y + 1; if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; } return [x0, Math.max(0, y0), x1, y1];
}
// What shines by itself keeps its own colors wherever it can be seen.
function ownColors(o, A, from, out, W, H, [l, t, r, b]) {
  const px = (roomKept && roomKept.a === doc && roomKept.pics.get(A)) || composite(0, { float: false }, A), w = A.w, loop = objLoops(o, A), x0 = loop ? l : Math.max(l, o.x), x1 = loop ? r : Math.min(r, o.x + w), at = new Int32Array(Math.max(0, x1 - x0)); for (let x = x0; x < x1; x++) { const u = ((x - o.x) % w + w) % w; at[x - x0] = o.flip ? w - 1 - u : u; }
  for (let y = Math.max(t, o.y), e = Math.min(b, o.y + A.h); y < e; y++) { const row = (y - o.y) * w, to = y * W + x0; for (let k = 0; k < at.length; k++) { const v = px[row + at[k]]; if (v >= 0xFF000000 && from[to + k] === v) out[to + k] = v; } }
}
// The same picture in the colors of a mood. Only what has changed since the last time is worked out again.
function inMood(fn) {
  const { w, h: hh } = doc, own = doc.kind === 'map' && moodOf(doc) ? roomLamps(doc).filter(q => q[2].shine === 'self') : [], key = [doc.id, w, hh, ...own.map(([o, A]) => [o.id, o.x, o.y, o.flip, A.id])].join(), s = shownOf; if (s.from === compArr && s.fn === fn && s.key === key) return dispC; let out, box = [0, 0, w, hh];
  if (s.fn === fn && s.key === key && s.from.length === compArr.length) { out = s.out; box = moodDiff(compArr, s.from, out, fn, w); } else out = mapArr(compArr, fn); if (out === compArr) out = out.slice(); for (const [o, A] of own) ownColors(o, A, compArr, out, w, hh, box);
  shownOf = { from: compArr, fn, key, out }; return arrToCanvas(out, w, hh, dispC);
}
const onionCache = new Map();
function onionCanvas(f, tint) {
  const key = f + ':' + docVer + ':' + tint;
  let c = onionCache.get(key); if (c) return c;
  if (onionCache.size > 12) onionCache.clear();
  c = arrToCanvas(composite(f, { float: false }), doc.w, doc.h);
  const x = c.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = tint; x.fillRect(0, 0, doc.w, doc.h);
  onionCache.set(key, c); return c;
}
let refImg = null, refSrc = null;
function render() {
  needRender = false;
  const dpr = window.devicePixelRatio || 1, W = stage.clientWidth, H = stage.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, W, H);
  if (!doc) return;
  ensureComp();
  const mapFn = displayFn(), shownC = mapFn ? inMood(mapFn) : compC, dark = mapFn && doc.kind === 'map' && moodOf(doc);
  const z = view.zoom, ox = view.ox, oy = view.oy, dw = doc.w * z, dh = doc.h * z;
  if (doc.seam) { // a picture that repeats, with its neighbors
    ctx.globalAlpha = 0.6; const v = doc.seam > 1 ? 1 : 0;
    for (let ty = -v; ty <= v; ty++) for (let tx = -1; tx <= 1; tx++) if (tx || ty) {
      ctx.save(); ctx.translate(ox + tx * dw, oy + ty * dh); ctx.fillStyle = checkerPat; ctx.fillRect(0, 0, dw, dh); ctx.restore();
      ctx.drawImage(shownC, ox + tx * dw, oy + ty * dh, dw, dh);
    }
    ctx.globalAlpha = 1;
  }
  const sky = doc.kind === 'map' ? fromHex(roomSky(doc)) : null; // a room looks the way it will in the game
  ctx.save(); ctx.translate(ox, oy); ctx.fillStyle = sky != null ? css(mapFn ? mapFn(sky) : sky) : checkerPat; ctx.fillRect(0, 0, dw, dh); ctx.restore();
  const drawRef = () => {
    if (!doc.ref || !doc.ref.visible) return;
    if (refSrc !== doc.ref.src) { refSrc = doc.ref.src; refImg = new Image(); refImg.onload = req; refImg.src = refSrc; }
    if (!refImg || !refImg.complete || !refImg.naturalWidth) return;
    const s = Math.min(dw / refImg.naturalWidth, dh / refImg.naturalHeight), rw = refImg.naturalWidth * s, rh = refImg.naturalHeight * s;
    ctx.save(); ctx.globalAlpha = doc.ref.opacity; ctx.imageSmoothingEnabled = true; ctx.drawImage(refImg, ox + (dw - rw) / 2, oy + (dh - rh) / 2, rw, rh); ctx.restore();
  };
  if (doc.ref && !doc.ref.front) drawRef();
  if (S.onion && doc.frames.length > 1 && !playing) {
    for (let k = S.onionN; k >= 1; k--) {
      const a = 0.42 / k;
      const back = neighborAt(cur.frame, -k), next = neighborAt(cur.frame, k); // within one animation, and around its end when it repeats
      if (back >= 0) { ctx.globalAlpha = a; ctx.drawImage(onionCanvas(back, 'rgba(255,70,90,.55)'), ox, oy, dw, dh); }
      if (next >= 0) { ctx.globalAlpha = a; ctx.drawImage(onionCanvas(next, 'rgba(70,150,255,.55)'), ox, oy, dw, dh); }
    }
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(shownC, ox, oy, dw, dh); if (dark) drawLights(ctx);
  if (doc.ref && doc.ref.front) drawRef();
  // grids
  const x0 = Math.max(0, Math.floor(-ox / z)), x1 = Math.min(doc.w, Math.ceil((W - ox) / z));
  const y0 = Math.max(0, Math.floor(-oy / z)), y1 = Math.min(doc.h, Math.ceil((H - oy) / z));
  ctx.lineWidth = 1;
  if (S.grid && z >= 8) {
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.beginPath();
    for (let x = x0; x <= x1; x++) { const X = Math.round(ox + x * z) + .5; ctx.moveTo(X, oy + y0 * z); ctx.lineTo(X, oy + y1 * z); }
    for (let y = y0; y <= y1; y++) { const Y = Math.round(oy + y * z) + .5; ctx.moveTo(ox + x0 * z, Y); ctx.lineTo(ox + x1 * z, Y); }
    ctx.stroke();
  }
  if ((doc.kind === 'sprite' ? S.tileGrid : S.grid && (S.tool === 'tiles' || S.objGrid || !isUnseen(tsOf(doc)))) && doc.tile.w * z > 5 && doc.tile.h * z > 5) {
    ctx.strokeStyle = `rgba(155,211,90,${doc.kind === 'map' ? .32 : .6})`; ctx.beginPath();
    for (let x = 0; x <= doc.w; x += doc.tile.w) { const X = Math.round(ox + x * z) + .5; ctx.moveTo(X, oy); ctx.lineTo(X, oy + dh); }
    for (let y = 0; y <= doc.h; y += doc.tile.h) { const Y = Math.round(oy + y * z) + .5; ctx.moveTo(ox, Y); ctx.lineTo(ox + dw, Y); }
    ctx.stroke();
  }
  ctx.strokeStyle = '#000'; ctx.strokeRect(Math.round(ox) - .5, Math.round(oy) - .5, Math.round(dw) + 1, Math.round(dh) + 1);
  // mirror axes
  if ((S.mirrorX || S.mirrorY) && ['pencil', 'eraser', 'dither', 'shade', 'line', 'rect', 'ellipse'].includes(S.tool)) {
    ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = 'rgba(155,211,90,.8)'; ctx.beginPath();
    if (S.mirrorX) { ctx.moveTo(ox + dw / 2, oy - 8); ctx.lineTo(ox + dw / 2, oy + dh + 8); }
    if (S.mirrorY) { ctx.moveTo(ox - 8, oy + dh / 2); ctx.lineTo(ox + dw + 8, oy + dh / 2); }
    ctx.stroke(); ctx.restore();
  }
  // selection
  if (stroke && stroke.tool === 'select' && !stroke.done && stroke.moved) {
    const a = Math.min(stroke.sx, stroke.ex), b = Math.min(stroke.sy, stroke.ey), c = Math.max(stroke.sx, stroke.ex), d = Math.max(stroke.sy, stroke.ey);
    ants(ctx => ctx.rect(ox + a * z, oy + b * z, (c - a + 1) * z, (d - b + 1) * z));
  }
  if (float) drawMaskOutline(float.mask, float.w, float.h, float.x, float.y);
  else if (sel) drawMaskOutline(sel.mask, doc.w, doc.h, 0, 0, sel);
  drawExtras(ctx);
  drawSnapHint(ctx);
  drawCollision(ctx); drawReach(ctx);
  drawTerrainMarks(ctx);
  drawObjSel(ctx);
  // brush preview / cursor
  const bp = S.cursorMode ? cursorPos : hover;
  if (bp && (BRUSH_TOOLS.includes(S.tool) || SHAPE_TOOLS.includes(S.tool) || S.tool === 'fill' || S.tool === 'picker')) {
    const cb = BRUSH_TOOLS.includes(S.tool) && S.tool !== 'shade' ? customBrush() : null;
    const s = BRUSH_TOOLS.includes(S.tool) || S.tool === 'line' ? S.size : 1, bw = cb ? cb.w : s, bh = cb ? cb.h : s;
    const px = Math.floor(bp.x) - (cb ? Math.floor(cb.w / 2) : Math.floor((s - 1) / 2)), py = Math.floor(bp.y) - (cb ? Math.floor(cb.h / 2) : Math.floor((s - 1) / 2));
    ctx.strokeStyle = '#fff'; ctx.strokeRect(ox + px * z - .5, oy + py * z - .5, bw * z + 1, bh * z + 1);
    ctx.strokeStyle = '#000'; ctx.strokeRect(ox + px * z - 1.5, oy + py * z - 1.5, bw * z + 3, bh * z + 3);
  }
  if (S.cursorMode) {
    const sx = ox + cursorPos.x * z, sy = oy + cursorPos.y * z;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(sx - 14, sy); ctx.lineTo(sx - 5, sy); ctx.moveTo(sx + 5, sy); ctx.lineTo(sx + 14, sy);
    ctx.moveTo(sx, sy - 14); ctx.lineTo(sx, sy - 5); ctx.moveTo(sx, sy + 5); ctx.lineTo(sx, sy + 14); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.lineWidth = 1;
  }
  stage.classList.toggle('busy', !!(loupePt || drawHeld));
  drawLoupe(ctx, shownC);
  drawNav(shownC);
  if (S.preview && doc.frames.length === 1) drawPreview(compArr);
}
function ants(pathFn) {
  ctx.save(); ctx.beginPath(); pathFn(ctx); ctx.lineWidth = 1;
  ctx.strokeStyle = '#000'; ctx.setLineDash([]); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -(now() / 60 % 8); ctx.stroke(); ctx.restore();
}
function drawMaskOutline(mask, mw, mh, offX, offY, bounds) {
  const z = view.zoom, ox = view.ox + offX * z, oy = view.oy + offY * z;
  const bx0 = bounds ? bounds.x0 : 0, by0 = bounds ? bounds.y0 : 0, bx1 = bounds ? bounds.x1 : mw - 1, by1 = bounds ? bounds.y1 : mh - 1;
  const at = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && mask[y * mw + x];
  ants(c => {
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      if (!at(x, y)) continue;
      const X = ox + x * z, Y = oy + y * z;
      if (!at(x, y - 1)) { c.moveTo(X, Y); c.lineTo(X + z, Y); }
      if (!at(x, y + 1)) { c.moveTo(X, Y + z); c.lineTo(X + z, Y + z); }
      if (!at(x - 1, y)) { c.moveTo(X, Y); c.lineTo(X, Y + z); }
      if (!at(x + 1, y)) { c.moveTo(X + z, Y); c.lineTo(X + z, Y + z); }
    }
  });
  if (!antsTimer) antsTimer = setTimeout(() => { antsTimer = 0; if (sel || float) req(); }, 120);
}
let antsTimer = 0;

function stageRect() { return stage.getBoundingClientRect(); }
function screenToDoc(cx, cy) { const r = stageRect(); return { x: (cx - r.left - view.ox) / view.zoom, y: (cy - r.top - view.oy) / view.zoom }; }
function docToScreen(p) { const r = stageRect(); return { x: r.left + view.ox + p.x * view.zoom, y: r.top + view.oy + p.y * view.zoom }; }
let zoomLblT = 0;
function showZoom() { const z = $('zoomLbl'); z.textContent = Math.round(view.zoom * 100) + '%'; z.style.opacity = 1; clearTimeout(zoomLblT); zoomLblT = setTimeout(() => z.style.opacity = 0, 900); }
function zoomAt(sx, sy, nz) {
  nz = clamp(nz, 0.25, 96); const r = stageRect(); sx -= r.left; sy -= r.top;
  const dx = (sx - view.ox) / view.zoom, dy = (sy - view.oy) / view.zoom;
  view.zoom = nz; view.ox = sx - dx * nz; view.oy = sy - dy * nz; showZoom(); req();
}
function snapZoom(cx, cy) {
  let z = view.zoom; if (z >= 1.5) z = Math.round(z); else if (z > 0.75) z = 1;
  if (z !== view.zoom) zoomAt(cx, cy, z);
  view.ox = Math.round(view.ox); view.oy = Math.round(view.oy); req();
}
// Rooms open close enough to build in: a tile is never smaller than a fingertip can hit. The lens button shows it all.
function homeView() {
  if (doc.kind !== 'map') return fit();
  const W = stage.clientWidth, H = stage.clientHeight, whole = Math.min((W - 16) / doc.w, (H - 16) / doc.h), near = Math.max(1, Math.ceil(30 / Math.min(doc.tile.w, doc.tile.h))), z = streetLine(doc) == null ? near : Math.min(near, (H - 8) / doc.h); // a street is seen from the sky to the curb
  if (!W || !H) return; if (whole >= z) return fit();
  const p = roomFocus(), at = (len, room, c) => room * z <= len ? Math.round((len - room * z) / 2) : Math.round(clamp(len / 2 - c * z, len - room * z - 12, 12));
  view.zoom = z; view.ox = at(W, doc.w, p.x); view.oy = at(H, doc.h, p.y); cursorPos = { x: p.x, y: p.y }; showZoom(); req();
}
// Where to look first: at the player, else where one would begin.
function roomFocus() {
  const os = (doc.objects || []).map(o => [o, objSrc(o)]).filter(q => q[1]), q = os.find(([o, A]) => paramsOf(A, o).k === 'player') || os.find(([o]) => !o.back);
  return q ? { x: q[0].x + q[1].w / 2, y: q[0].y + q[1].h / 2 } : seenFrom(doc) === 'side' ? { x: Math.min(40, doc.w / 2), y: doc.h - Math.min(40, doc.h / 2) } : { x: doc.w / 2, y: doc.h / 2 };
}
function zoomBox(x, y, w, hh) { // the view goes to one part of the picture
  const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return; let z = Math.min((W - 40) / w, (H - 40) / hh); z = z >= 1 ? Math.min(40, Math.floor(z)) : Math.max(.25, z);
  view.zoom = z; view.ox = Math.round(W / 2 - (x + w / 2) * z); view.oy = Math.round(H / 2 - (y + hh / 2) * z); cursorPos = { x: x + w / 2, y: y + hh / 2 }; showZoom(); req();
}
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
  let z = Math.min((W - 40) / doc.w, (H - 40) / doc.h); z = z >= 1 ? Math.floor(z) : Math.max(0.25, z);
  view.zoom = z; view.ox = Math.round((W - doc.w * z) / 2); view.oy = Math.round((H - doc.h * z) / 2);
  cursorPos = { x: doc.w / 2, y: doc.h / 2 }; showZoom(); req();
}
// A phone rotation can leave the previous canvas entirely outside the stage.
let stageWidth = window.innerWidth;
new ResizeObserver(() => {
  const width = window.innerWidth;
  if (doc && width && width !== stageWidth) {
    for (const saved of assetViews.values()) saved.view = null;
    homeView();
  }
  stageWidth = width;
  req();
}).observe(stage);

