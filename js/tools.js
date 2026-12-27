'use strict';
/* Picksel — Drawing primitives, strokes, color picking, selection & floating pixels. Files share one global scope; load order is set in index.html. */
/* ---------------- drawing primitives ---------------- */
let pattern = null;
const PATTERNS = { 25: (x, y) => !(x & 1) && !(y & 1), 50: (x, y) => !((x + y) & 1), 75: (x, y) => !((x & 1) && (y & 1)) };
function putPx(c, x, y, fn) {
  const W = doc.w, H = doc.h, r = doc.seam; if (r) { x = ((x % W) + W) % W; if (r > 1) y = ((y % H) + H) % H; } // a picture that repeats goes on at its other edge
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  if (sel && !sel.mask[i]) return;
  if (pattern && !pattern(x, y)) return;
  const lockA = stroke && stroke.l && stroke.l.alphaLock;
  if (lockA && !(c[i] >>> 24)) return;
  const v = fn(i, c[i]); if (v !== undefined) c[i] = lockA ? ((((v >>> 24) ? v : c[i]) & 0xFFFFFF) | (c[i] & 0xFF000000)) >>> 0 : v;
}
function plot(c, x, y, fn) {
  putPx(c, x, y, fn);
  if (S.mirrorX) putPx(c, doc.w - 1 - x, y, fn);
  if (S.mirrorY) putPx(c, x, doc.h - 1 - y, fn);
  if (S.mirrorX && S.mirrorY) putPx(c, doc.w - 1 - x, doc.h - 1 - y, fn);
}
let brushCache = { key: '', o: [] };
function brushOffsets(size) {
  const key = size + ':' + S.round; if (brushCache.key === key) return brushCache.o;
  const o = [], c = (size - 1) / 2, f = Math.floor(c);
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
    if (S.round && size > 2 && (dx - c) ** 2 + (dy - c) ** 2 > (size / 2) ** 2 + 0.01) continue;
    o.push([dx - f, dy - f]);
  }
  brushCache = { key, o }; return o;
}
function stamp(c, x, y, fn, size) {
  if (size == null && stroke && BRUSH_TOOLS.includes(stroke.tool) && stroke.tool !== 'shade' && customBrush()) return stampCustom(c, x, y, fn);
  const sz = size ?? ((stroke && stroke.dyn) || S.size);
  for (const [dx, dy] of brushOffsets(sz)) plot(c, x + dx, y + dy, fn);
}
function linePts(x0, y0, x1, y1) {
  const pts = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) { pts.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  return pts;
}
function ellipsePts(x0, y0, x1, y1) {
  const pts = [];
  let a = Math.abs(x1 - x0), b = Math.abs(y1 - y0), b1 = b & 1;
  let dx = 4 * (1 - a) * b * b, dy = 4 * (b1 + 1) * a * a, err = dx + dy + b1 * a * a, e2;
  if (x0 > x1) { x0 = x1; x1 += a; } if (y0 > y1) y0 = y1;
  y0 += (b + 1) >> 1; y1 = y0 - b1; a *= 8 * a; b1 = 8 * b * b;
  do {
    pts.push([x1, y0], [x0, y0], [x0, y1], [x1, y1]);
    e2 = 2 * err; if (e2 <= dy) { y0++; y1--; err += dy += a; } if (e2 >= dx || 2 * err > dy) { x0++; x1--; err += dx += b1; }
  } while (x0 <= x1);
  while (y0 - y1 <= b) { pts.push([x0 - 1, y0], [x1 + 1, y0++], [x0 - 1, y1], [x1 + 1, y1--]); }
  return pts;
}
function sameColor(a, b) { return a === b || (!(a >>> 24) && !(b >>> 24)); }
function flood(c, x, y, col, look = c) { // look: the picture that says where the area ends
  const W = doc.w, H = doc.h; if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i0 = y * W + x, target = look[i0];
  const limit=doc.kind==='tileset' && S.tileFill!==false;
  const inside=i=>!limit || (Math.floor(i%W/doc.tile.w)===Math.floor(x/doc.tile.w) &&
    Math.floor(Math.floor(i/W)/doc.tile.h)===Math.floor(y/doc.tile.h));
  if (sel && !sel.mask[i0]) return;
  const lockA = stroke && stroke.l && stroke.l.alphaLock;
  const fill = i => { if (lockA && !(c[i] >>> 24)) return; if (!pattern || pattern(i % W, (i / W) | 0)) c[i] = lockA ? (((col & 0xFFFFFF) | (c[i] & 0xFF000000)) >>> 0) : col; };
  if (!S.contiguous) { for (let i = 0; i < c.length; i++) if (inside(i) && sameColor(look[i], target) && (!sel || sel.mask[i])) fill(i); return; }
  if (look === c && sameColor(target, col) && !pattern) return;
  const seen = new Uint8Array(W * H), st = [i0];
  while (st.length) {
    const i = st.pop(); if (seen[i]) continue; seen[i] = 1;
    if (!inside(i) || !sameColor(look[i], target) || (sel && !sel.mask[i])) continue;
    fill(i);
    const px = i % W, py = (i / W) | 0;
    if (px > 0) st.push(i - 1); else if (doc.seam) st.push(i + W - 1);
    if (px < W - 1) st.push(i + 1); else if (doc.seam) st.push(i - W + 1);
    if (py > 0) st.push(i - W); else if (doc.seam > 1) st.push(i + W * (H - 1));
    if (py < H - 1) st.push(i + W); else if (doc.seam > 1) st.push(i - W * (H - 1));
  }
}
// Tapped where this layer is empty, with nothing around to hold the color in: then what you see decides, so lines on another layer do. It still goes onto this layer.
function fillLook(c, x, y) {
  const W = doc.w, H = doc.h, i0 = y * W + x; if (doc.layers.length < 2 || !S.contiguous || doc.seam || x < 0 || y < 0 || x >= W || y >= H || c[i0] >>> 24) return c;
  const seen = new Uint8Array(W * H), todo = [i0]; let open = false; seen[i0] = 1;
  while (todo.length && !open) { const i = todo.pop(), px = i % W, py = (i / W) | 0; if (!px || !py || px === W - 1 || py === H - 1) open = true; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < seen.length && !seen[j] && !(c[j] >>> 24) && (!sel || sel.mask[j])) { seen[j] = 1; todo.push(j); } }
  return open ? composite(cur.frame, { float: false }) : c;
}
function palIndex(c) { for (let i = 0; i < doc.palette.length; i++) if ((doc.palette[i] & 0xFFFFFF) === (c & 0xFFFFFF)) return i; return -1; }

/* ---------------- strokes ---------------- */
function canEdit() {
  if (playing) stopPlay(); // you change the picture you see, not the one that comes next
  const l = L();
  if (!l.visible) { toast('Layer is hidden'); return false; }
  if (l.locked) { toast('Layer is locked 🔒'); return false; }
  return true;
}
function toolFn(t) {
  if (t === 'eraser') return () => 0;
  if (t === 'shade') return (i, old) => {
    if (stroke.mask[i]) return; stroke.mask[i] = 1;
    if (!(old >>> 24)) return; return shadeStep(old, S.shadeDir);
  };
  const col = S.fg; return () => col;
}
function strokeBegin(x, y, e) {
  if (playing) stopPlay();
  const t = S.tool, px = Math.floor(x), py = Math.floor(y);
  let committedLive = false;
  if (live && t !== 'picker') { const r = liveBegin(x, y); if (r === true) return; committedLive = !!r; }
  if (pickLayerNext) { pickLayerNext = false; stroke = { tool: 'none' }; if (!pickLayerAt(px, py)) toast('No layer has pixels there'); return; }
  if (t === 'picker') { stroke = { tool: t, t0: now() }; pickDoc(px, py); return; }
  if (t === 'select' && overRepeat(x, y) && startRepeat(true)) { liveBegin(...repCorners(live)); stroke.start.x = x; stroke.start.y = y; return; }
  if (t === 'select' && overSelection({ x, y })) { // no tool change needed to move what you just selected
    if (!onThings() && !canEdit()) { stroke = { tool: 'none' }; return; }
    stroke = { tool: 'selmove', sx: x, sy: y, t0: now(), moved: false }; return;
  }
  if (t === 'select') {
    commitFloat();
    stroke = { tool: t, sx: px, sy: py, ex: px, ey: py, t0: now(), moved: false };
    if (S.selMode === 'lasso' || S.selMode === 'thing') stroke.lasso = [[x, y]];
    if (S.selMode === 'wand') { wandSelect(px, py); stroke.done = true; }
    return;
  }
  if (t === 'text') { commitFloat(); stroke = { tool: t, x, y, t0: now(), done: committedLive }; return; }
  if (t === 'move') {
    if (!canEdit()) { stroke = { tool: 'none' }; return; }
    if (sel || float) { liftSelection(); stroke = { tool: t, mode: 'float', sx: x, sy: y, fx: float.x, fy: float.y, t0: now() }; }
    else { const l = L(), wasNull = !l.cels[cur.frame], c = cel(); stroke = { tool: t, mode: 'cel', l, f: cur.frame, c, before: wasNull ? null : c.slice(), base: c.slice(), sx: x, sy: y, dx: 0, dy: 0, t0: now() }; }
    return;
  }
  if (t === 'objects') { if (doc.kind !== 'map') { stroke = { tool: 'none' }; return; } commitFloat(); return objBegin(x, y); }
  if (t === 'tiles') { if (doc.kind !== 'map') { stroke = { tool: 'none' }; return; } commitFloat(); return tilesBegin(x, y); }
  if (sel && !float && t !== 'gradient' && farOutside(x, y)) { sel = null; toast('Selection ended: this is outside it'); buildOpts(); }
  let pt = null;
  if (doc.kind === 'map' && S.paintTiles !== false) { pt = paintThroughBegin(); if (!pt) { stroke = { tool: 'none' }; return; } }
  else if (!canEdit()) { stroke = { tool: 'none' }; return; }
  commitFloat();
  const l = pt ? null : L(), wasNull = pt ? false : !l.cels[cur.frame], c = pt ? pt.c : cel();
  stroke = { tool: t, committedLive, l, via: pt ? pt.via : null, lazy: { x, y }, f: cur.frame, c, before: c.slice(), wasNull, sx: px, sy: py, lx: px, ly: py, ex: px, ey: py, ppts: [], path: [[x, y]], mask: new Uint8Array(doc.w * doc.h), t0: now(), moved: false, fn: toolFn(t) };
  pattern = t === 'dither' || (t === 'fill' && S.ditherFill) ? PATTERNS[S.dither] : null;
  applyPressure(stroke, e);
  if (SHAPE_TOOLS.includes(t) && S.snap !== false) { snapBaseFor(pt ? null : l, stroke.before); const sp = snapPoint(x, y); if (sp) { stroke.sx = sp[0]; stroke.sy = sp[1]; snapHint = { x: sp[0], y: sp[1], label: 'end' }; } }
  if (t === 'fill') flood(c, px, py, S.fg, pt ? c : fillLook(c, px, py));
  else if (t === 'spray') { sprayAt(stroke, x, y); const s0 = stroke; s0.sp = [x, y]; s0.sprayT = setInterval(() => { if (stroke !== s0) return clearInterval(s0.sprayT); sprayAt(s0, s0.sp[0], s0.sp[1]); if (s0.via) propagateTiles(s0); dirty(true); }, 60); }
  else if (t === 'gradient') { stroke.region = regionAt(c, px, py); applyGradient(stroke, x, y); }
  else if (BRUSH_TOOLS.includes(t)) brushTo(px, py, true);
  else shapeTo(px, py, e && e.shiftKey);
  pattern = null;
  if (stroke.via) propagateTiles(stroke);
  dirty(true);
}
function ppAdd(x, y) {
  const s = stroke, P = s.ppts, last = P[P.length - 1];
  if (last && last[0] === x && last[1] === y) return;
  P.push([x, y]); stamp(s.c, x, y, s.fn, 1);
  if (P.length >= 3) {
    const a = P[P.length - 3], b = P[P.length - 2], c = P[P.length - 1];
    if ((a[0] === b[0] || a[1] === b[1]) && (c[0] === b[0] || c[1] === b[1]) && a[0] !== c[0] && a[1] !== c[1]) {
      plot(s.c, b[0], b[1], i => s.before[i]); P.splice(P.length - 2, 1);
    }
  }
}
function brushTo(x, y, first) {
  const s = stroke, pts = first ? [[x, y]] : linePts(s.lx, s.ly, x, y).slice(1);
  const pp = s.tool === 'pencil' && S.pp && S.size === 1 && !customBrush();
  for (const [px, py] of pts) { if (pp) ppAdd(px, py); else stamp(s.c, px, py, s.fn); }
  s.lx = x; s.ly = y;
}
function shapeTo(x, y, shift) {
  const s = stroke; s.c.set(s.before); s.ex = x; s.ey = y;
  let x0 = s.sx, y0 = s.sy, x1 = x, y1 = y;
  const dx = x1 - x0, dy = y1 - y0;
  if (shift) {
    if (s.tool === 'line') {
      if (Math.abs(dx) > 2 * Math.abs(dy)) y1 = y0; else if (Math.abs(dy) > 2 * Math.abs(dx)) x1 = x0;
      else { const m = Math.max(Math.abs(dx), Math.abs(dy)); x1 = x0 + Math.sign(dx) * m; y1 = y0 + Math.sign(dy) * m; }
    } else { const m = Math.max(Math.abs(dx), Math.abs(dy)); x1 = x0 + (Math.sign(dx) || 1) * m; y1 = y0 + (Math.sign(dy) || 1) * m; }
  }
  s.shape = [x0, y0, x1, y1];
  rasterShape(s.c, s.tool, x0, y0, x1, y1, s.fn, S.filled);
}
// Draw a line / rect / ellipse between two pixel corners into cel c.
function rasterShape(c, kind, x0, y0, x1, y1, fn, filled) {
  if (kind === 'line') { for (const [px, py] of linePts(x0, y0, x1, y1)) stamp(c, px, py, fn); return; }
  const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
  if (kind === 'rect') {
    if (filled) { for (let yy = ay; yy <= by; yy++) for (let xx = ax; xx <= bx; xx++) plot(c, xx, yy, fn); }
    else for (const [p, q] of [...linePts(ax, ay, bx, ay), ...linePts(ax, by, bx, by), ...linePts(ax, ay, ax, by), ...linePts(bx, ay, bx, by)]) stamp(c, p, q, fn);
    return;
  }
  const pts = ellipsePts(ax, ay, bx, by);
  if (filled) {
    const rows = new Map(); for (const [p, q] of pts) { const r = rows.get(q); if (!r) rows.set(q, [p, p]); else { r[0] = Math.min(r[0], p); r[1] = Math.max(r[1], p); } }
    for (const [q, [a2, b2]] of rows) for (let p = a2; p <= b2; p++) plot(c, p, q, fn);
  } else for (const [p, q] of pts) stamp(c, p, q, fn);
}
const trace = (s, x, y) => { const q = s.path.at(-1); if (Math.hypot(x - q[0], y - q[1]) >= .35) s.path.push([x, y]); }; // where the stroke went
function strokeMove(x, y, e) {
  const s = stroke; if (!s) return;
  const px = Math.floor(x), py = Math.floor(y);
  switch (s.tool) {
    case 'picker': pickDoc(px, py); return;
    case 'selmove': if (onThings()) { liftDrag(s); return strokeMove(x, y, e); } liftSelection(); stroke = { tool: 'move', mode: 'float', sx: s.sx, sy: s.sy, fx: float.x, fy: float.y, t0: s.t0, moved: true }; buildOpts(); return strokeMove(x, y, e);
    case 'liveh': liveDrag(s.hit, x, y, s.start); s.moved = true; return;
    case 'livepend': {
      if (s.armed) { stroke = { tool: 'liveh', hit: s.hit, start: { x: s.x, y: s.y, a: live.a.slice(), b: live.b.slice(), bend: live.bend && live.bend.map(p => p.slice()) }, t0: s.t0, moved: true }; snapBaseFor(live.l, live.before); liveDrag(stroke.hit, x, y, stroke.start); return; }
      if (Math.hypot(x - s.x, y - s.y) * view.zoom < 6) return;
      const p = live[s.hit.id].slice(); commitLive(); stroke = null; strokeBegin(p[0] + .5, p[1] + .5, e); strokeMove(x, y, e); return;
    }
    case 'select': if (s.done) return;
      if (s.lasso) { const lp = s.lasso.at(-1); if (Math.hypot(x - lp[0], y - lp[1]) > 0.4) { s.lasso.push([x, y]); s.moved = true; req(); } return; }
      if (px !== s.ex || py !== s.ey) { s.ex = px; s.ey = py; s.moved = s.moved || px !== s.sx || py !== s.sy; req(); } return;
    case 'move': {
      const dx = Math.round(x - s.sx), dy = Math.round(y - s.sy);
      if (s.mode === 'float') { if (float.x !== s.fx + dx || float.y !== s.fy + dy) { float.x = s.fx + dx; float.y = s.fy + dy; dirty(true); } }
      else if (dx !== s.dx || dy !== s.dy) { s.dx = dx; s.dy = dy; shiftCel(s.c, s.base, dx, dy, doc.seam); dirty(true); }
      return;
    }
    case 'none': case 'fill': return;
    case 'look': s.far = true; view.ox += (x - s.x) * view.zoom; view.oy += (y - s.y) * view.zoom; req(); return; // the finger holds the picture
    case 'text': s.x = x; s.y = y; return;
    case 'tiles': tilesMove(x, y); return;
    case 'objects': objMove(x, y); return;
  }
  if (s.tool === 'spray') { s.sp = [x, y]; sprayAt(s, x, y); s.moved = true; if (s.via) propagateTiles(s); dirty(true); return; }
  if (s.tool === 'gradient') { applyGradient(s, x, y); s.moved = true; if (s.via) propagateTiles(s); dirty(true); return; }
  if (BRUSH_TOOLS.includes(s.tool)) { [x, y] = stabilize(s, x, y); const qx = Math.floor(x), qy = Math.floor(y); applyPressure(s, e); trace(s, x, y);
    if (qx === s.lx && qy === s.ly) { req(); return; } s.moved = true; pattern = s.tool === 'dither' ? PATTERNS[S.dither] : null; brushTo(qx, qy); pattern = null; }
  else {
    let tx = px, ty = py;
    if (!(e && e.shiftKey)) { if (s.tool === 'line') [tx, ty] = snapLineEnd(s.sx, s.sy, x, y); else { const sp = snapPoint(x, y); if (sp) { [tx, ty] = sp; snapHint = { x: tx, y: ty, label: 'corner' }; } else snapHint = null; } }
    if (tx === s.ex && ty === s.ey && !(e && e.shiftKey)) return; s.moved = true; shapeTo(tx, ty, e && e.shiftKey);
  }
  if (s.via) propagateTiles(s);
  dirty(true);
}
function shiftCel(c, base, dx, dy, seam) {
  const W = doc.w, H = doc.h;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sx = x - dx, sy = y - dy; if (seam) sx = ((sx % W) + W) % W; if (seam > 1) sy = ((sy % H) + H) % H;
    c[y * W + x] = sx < 0 || sy < 0 || sx >= W || sy >= H ? 0 : base[sy * W + sx];
  }
}
const TOOL_LABEL = { spray: 'Spray', gradient: 'Gradient', pencil: 'Pencil', eraser: 'Eraser', dither: 'Dither', shade: 'Shade', fill: 'Fill', line: 'Line', rect: 'Rectangle', ellipse: 'Ellipse', text: 'Text' };
function strokeEnd() {
  snapHint = null; snapBase = null; const s = stroke; stroke = null; if (!s) return;
  if (s.path && s.path.length > 1 && BRUSH_TOOLS.includes(s.tool)) addSnapPts([s.path[0], s.path.at(-1)].map(p => [Math.floor(p[0]), Math.floor(p[1])]));
  if (s.sprayT) clearInterval(s.sprayT);
  switch (s.tool) {
    case 'liveh': if (!s.moved && live && live.kind === 'repeat' && live.X.n * live.Y.n === 1) { live = null; startRepeat(); } buildOpts(); req(); if (!s.moved && live && live.kind === 'text') textAgain(); return; // only tapped: a second one to begin with, or other words
    case 'livepend': if (!s.armed) commitLive(); return;
    case 'select':
      if (s.lasso) { if (s.moved && s.lasso.length > 2) { const m = polyMask(s.lasso); applyMaskSel(S.selMode === 'thing' && findThing(m) || m); } else if (!S.selAdd && !S.selLess) sel = null; buildOpts(); req(); return; }
      if (!s.done) { if (!s.moved) { sel = null; } else rectSelect(s.sx, s.sy, s.ex, s.ey); }
      buildOpts(); req(); return;
    case 'move': if (s.mode === 'cel') celUndo(s.l, s.f, s.before, 'Move layer'); buildOpts(); dirty(); return;
    case 'look': if (s.pick && !s.far) { objSel = s.pick; buildOpts(); req(); } return;
    case 'picker': case 'none': case 'selmove': return;
    case 'text': if (!s.done) textAt(s.x, s.y); return;
    case 'tiles': tilesEnd(s); return;
    case 'objects': objEnd(s); return;
  }
  if (SHAPE_TOOLS.includes(s.tool) && !s.via && s.shape) {
    if (!s.moved && s.committedLive) { s.c.set(s.before); if (s.wasNull) s.l.cels[s.f] = null; dirty(); return; }
    makeLive(s); dirty(); return;
  }
  if (s.via) paintThroughEnd(s);
  else { if ((s.tool === 'eraser' || s.tool === 'shade') && doc.layers.length > 1 && eqArr(s.before, s.c)) otherLayer(s); celUndo(s.l, s.f, s.wasNull ? null : s.before, TOOL_LABEL[s.tool]); }
  if (s.tool !== 'eraser' && s.tool !== 'shade') addRecent(S.fg);
  dirty();
}
// Rubbed where this layer has nothing: what is seen there lies on another one. The next stroke works on that.
function otherLayer(s) {
  const n = new Map(); for (const [x, y] of s.path) { const i = Math.floor(y) * doc.w + Math.floor(x); if (x < 0 || y < 0 || x >= doc.w || y >= doc.h) continue; const l = doc.layers.findLast(l => l.visible && l.cels[s.f] && l.cels[s.f][i] >>> 24); if (l && l !== s.l && !l.locked) n.set(l, (n.get(l) || 0) + 1); }
  const [l] = [...n].sort((a, b) => b[1] - a[1])[0] || []; if (!l) return; cur.layer = doc.layers.indexOf(l); compDirty = true; toast(`That is on “${l.name}”. Now you are on it too.`); if (sheetName === 'layers') renderSheet();
}
function strokeCancel() {
  snapHint = null; snapBase = null; const s = stroke; stroke = null; if (!s) return;
  if (s.tool === 'livepend' || s.tool === 'selmove') return;
  if (s.sprayT) clearInterval(s.sprayT);
  if (s.tool === 'liveh') { Object.assign(live, { a: s.start.a, b: s.start.b, bend: s.start.bend }, live.kind === 'repeat' ? { X: s.start.X, Y: s.start.Y } : null); liveDraw(); buildOpts(); return; }
  if (s.tool === 'move') { if (s.mode === 'float') { float.x = s.fx; float.y = s.fy; } else s.c.set(s.base); }
  else if (s.tool === 'tiles') doc.tiles.set(s.before);
  else if (s.tool === 'objects') objCancel(s);
  else if (s.via) s.via.tl.cels[0].set(s.via.tsBefore);
  else if (s.c && s.before) { s.c.set(s.before); if (s.wasNull) s.l.cels[s.f] = null; }
  dirty(true);
}
function addRecent(c) { if (S.recent[0] === c) return; S.recent = [c, ...S.recent.filter(x => x !== c)].slice(0, 16); saveS(); }

/* ---------------- color picking ---------------- */
function pickDoc(px, py) {
  if (px < 0 || py < 0 || px >= doc.w || py >= doc.h) return;
  ensureComp(); const c = compArr[py * doc.w + px];
  if (c >>> 24) setFG(c);
}
function pickAt(cx, cy) { const d = screenToDoc(cx, cy); pickDoc(Math.floor(d.x), Math.floor(d.y)); }

/* ---------------- selection ---------------- */
// A selection keeps paint inside it. Whoever begins well away from it has moved on: drawing would do nothing there, and not say why.
function farOutside(x, y) {
  const r = 20 / view.zoom, x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r); if (x1 < sel.x0 || y1 < sel.y0 || x0 > sel.x1 || y0 > sel.y1) return true;
  for (let j = Math.max(0, y0); j <= Math.min(doc.h - 1, y1); j++) for (let i = Math.max(0, x0); i <= Math.min(doc.w - 1, x1); i++) if (sel.mask[j * doc.w + i]) return false; return true;
}
// Is this point on the selected or floating pixels? Forgiving by a few points, because the finger covers the edge.
function overSelection(p) {
  if (S.selAdd || S.selLess || !(sel || float)) return false;
  const m = 6 / view.zoom, x = p.x, y = p.y;
  if (float) return x >= float.x - m && y >= float.y - m && x < float.x + float.w + m && y < float.y + float.h + m;
  if (x < sel.x0 - m || y < sel.y0 - m || x > sel.x1 + 1 + m || y > sel.y1 + 1 + m) return false;
  if (sel.x0 === 0 && sel.y0 === 0 && sel.x1 === doc.w - 1 && sel.y1 === doc.h - 1) return false; // everything selected: start a new box
  const r = Math.max(0, Math.ceil(m));
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.floor(x) + i, Y = Math.floor(y) + j; if (X >= 0 && Y >= 0 && X < doc.w && Y < doc.h && sel.mask[Y * doc.w + X]) return true; }
  return false;
}
function boundsOf(mask, W, H) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}
function setSel(mask) { const b = mask && boundsOf(mask, doc.w, doc.h); sel = b ? { mask, ...b } : null; buildOpts(); req(); }
// What has been marked now is the selection, comes to it, or goes from it.
function applyMaskSel(m, how = S.selAdd ? 'add' : S.selLess ? 'less' : '') { if (how && sel) for (let i = 0; i < m.length; i++) m[i] = how === 'less' ? (sel.mask[i] && !m[i] ? 1 : 0) : sel.mask[i] || m[i]; setSel(m); }
function rectSelect(ax, ay, bx, by) {
  const W = doc.w, H = doc.h, mask = new Uint8Array(W * H);
  const x0 = clamp(Math.min(ax, bx), 0, W - 1), x1 = clamp(Math.max(ax, bx), 0, W - 1), y0 = clamp(Math.min(ay, by), 0, H - 1), y1 = clamp(Math.max(ay, by), 0, H - 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mask[y * W + x] = 1;
  applyMaskSel(mask);
}
function wandSelect(x, y) {
  const W = doc.w, H = doc.h; if (x < 0 || y < 0 || x >= W || y >= H) return;
  const c = (doc.kind === 'map' ? composite(cur.frame, { float: false }) : L().cels[cur.frame]) || new Uint32Array(W * H), target = c[y * W + x];
  const mask = new Uint8Array(W * H);
  if (!S.contiguous) { for (let i = 0; i < c.length; i++) if (sameColor(c[i], target)) mask[i] = 1; }
  else {
    const seen = new Uint8Array(W * H), st = [y * W + x];
    while (st.length) {
      const i = st.pop(); if (seen[i]) continue; seen[i] = 1; if (!sameColor(c[i], target)) continue; mask[i] = 1;
      const px = i % W, py = (i / W) | 0;
      if (px > 0) st.push(i - 1); if (px < W - 1) st.push(i + 1); if (py > 0) st.push(i - W); if (py < H - 1) st.push(i + W);
    }
  }
  applyMaskSel(mask);
}
function selectAll() { commitFloat(); setSel(new Uint8Array(doc.w * doc.h).fill(1)); }
function deselect() { commitFloat(); sel = null; buildOpts(); req(); }
function invertSel() { commitFloat(); const m = sel ? sel.mask.map(v => v ? 0 : 1) : new Uint8Array(doc.w * doc.h).fill(1); setSel(m); }
function liftSelection() {
  if (float) return;
  if (!sel) selectAll();
  const l = L(), wasNull = !l.cels[cur.frame], c = cel(), W = doc.w;
  const { x0, y0, x1, y1 } = sel, fw = x1 - x0 + 1, fh = y1 - y0 + 1;
  const data = new Uint32Array(fw * fh), mask = new Uint8Array(fw * fh), before = wasNull ? null : c.slice();
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const i = (y0 + y) * W + x0 + x; if (!sel.mask[i]) continue;
    const k = y * fw + x; data[k] = c[i]; mask[k] = 1; c[i] = 0;
  }
  float = { lid: l.id, frame: cur.frame, x: x0, y: y0, w: fw, h: fh, data, mask, before };
  dirty(true);
}
function commitFloat() {
  if (live && !(stroke && stroke.tool === 'liveh')) commitLive();
  if (!float || stroke) return;
  const f = float; float = null;
  const li = doc.layers.findIndex(l => l.id === f.lid); if (li < 0) { sel = null; return; }
  const l = doc.layers[li], W = doc.w, H = doc.h;
  const c = l.cels[f.frame] || (l.cels[f.frame] = new Uint32Array(W * H));
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const k = y * f.w + x; if (!f.mask[k]) continue;
    const X = f.x + x, Y = f.y + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const i = Y * W + X; mask[i] = 1; if (f.data[k] >>> 24) c[i] = f.data[k];
  }
  celUndo(l, f.frame, f.before, f.label || 'Move selection');
  const b = boundsOf(mask, W, H); sel = b ? { mask, ...b } : null;
  dirty(); buildOpts();
}
function discardFloatPixels() {
  if (!float) return; const f = float; float = null;
  const l = doc.layers.find(l => l.id === f.lid); if (l) celUndo(l, f.frame, f.before, 'Delete selection');
  sel = null; dirty(); buildOpts();
}
function copySel(cut) {
  if (float) { clip = { w: float.w, h: float.h, data: float.data.slice(), mask: float.mask.slice() }; if (cut) discardFloatPixels(); toast(cut ? 'Cut' : 'Copied'); return; }
  const c = L().cels[cur.frame]; const W = doc.w;
  const s = sel || { mask: new Uint8Array(doc.w * doc.h).fill(1), x0: 0, y0: 0, x1: doc.w - 1, y1: doc.h - 1 };
  const fw = s.x1 - s.x0 + 1, fh = s.y1 - s.y0 + 1, data = new Uint32Array(fw * fh), mask = new Uint8Array(fw * fh);
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const i = (s.y0 + y) * W + s.x0 + x; if (!s.mask[i]) continue; mask[y * fw + x] = 1; data[y * fw + x] = c ? c[i] : 0; }
  clip = { w: fw, h: fh, data, mask };
  if (cut) deleteSel(); toast(cut ? 'Cut' : 'Copied');
}
function deleteSel() {
  if (float) return discardFloatPixels();
  if (!canEdit()) return;
  const l = L(), c = l.cels[cur.frame]; if (!c) return;
  const before = c.slice();
  for (let i = 0; i < c.length; i++) if (!sel || sel.mask[i]) c[i] = 0;
  celUndo(l, cur.frame, before, 'Delete'); dirty();
}
function paste() {
  if (!clip) return toast('Clipboard is empty');
  if (!canEdit()) return;
  commitFloat();
  const l = L(), wasNull = !l.cels[cur.frame], c = cel();
  let x, y;
  if (sel) { x = sel.x0; y = sel.y0; }
  else { const r = stageRect(), d = screenToDoc(r.left + r.width / 2, r.top + r.height / 2); x = clamp(Math.round(d.x - clip.w / 2), 0, Math.max(0, doc.w - clip.w)); y = clamp(Math.round(d.y - clip.h / 2), 0, Math.max(0, doc.h - clip.h)); }
  float = { lid: l.id, frame: cur.frame, x, y, w: clip.w, h: clip.h, data: clip.data.slice(), mask: clip.mask.slice(), before: wasNull ? null : c.slice(), label: 'Paste' };
  sel = null; setTool('move', true); dirty(true); toast('Pasted — drag to place');
}
function transformFloat(kind) {
  if (!canEdit()) return;
  if (!float) liftSelection();
  const f = float, { w, h } = f;
  let nw = w, nh = h; const nd = new Uint32Array(w * h), nm = new Uint8Array(w * h);
  if (kind === 'rot') { nw = h; nh = w; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let X = x, Y = y;
    if (kind === 'fh') X = w - 1 - x; else if (kind === 'fv') Y = h - 1 - y; else { X = h - 1 - y; Y = x; }
    nd[Y * nw + X] = f.data[y * w + x]; nm[Y * nw + X] = f.mask[y * w + x];
  }
  if (kind === 'rot') { f.x += Math.floor((w - h) / 2); f.y += Math.floor((h - w) / 2); }
  f.w = nw; f.h = nh; f.data = nd; f.mask = nm; dirty(true); buildOpts();
}

