'use strict';
/* Picksel — Drawing assists: precision loupe, quick ring, smart shapes, layer finding, pixel lint, custom brushes. */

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

/* ---------- quick ring: hold two fingers still, or long-press the color swatch ---------- */
function openRing(x, y) {
  const ring = $('ring'); ring.innerHTML = '';
  const used = Object.entries(S.toolUse || {}).sort((a, b) => b[1] - a[1]).map(e => e[0]).filter(t => TOOLS.some(T => T[0] === t) && (doc.kind === 'map' || !['tiles', 'objects'].includes(t)));
  const tools = [...new Set([...used, 'pencil', 'eraser', 'fill', 'picker', 'select', 'move', 'line', 'shade'])].slice(0, 8);
  const cols = [...new Set([...S.recent, ...project.palette])].slice(0, 8);
  const W = innerWidth, H = innerHeight, R1 = 100, R2 = 52;
  x = clamp(x, R1 + 30, W - R1 - 30); y = clamp(y, R1 + 30, H - (H >= 326 ? 184 : 130));
  const close = () => { ring.classList.remove('show'); };
  ring.append(h('div', { class: 'ring-bg', style: `left:${x - R1 - 34}px;top:${y - R1 - 34}px;width:${2 * R1 + 68}px;height:${2 * R1 + 68}px` }));
  tools.forEach((t, i) => {
    const a = -Math.PI / 2 + i * 2 * Math.PI / tools.length;
    const b = h('button', { class: 'ring-it' + (t === S.tool ? ' on' : ''), style: `left:${x + Math.cos(a) * R1 - 25}px;top:${y + Math.sin(a) * R1 - 25}px`, html: I(t) });
    b.onclick = e => { e.stopPropagation(); setTool(t); close(); }; ring.append(b);
  });
  cols.forEach((c, i) => {
    const a = -Math.PI / 2 + (i + .5) * 2 * Math.PI / cols.length;
    const b = h('button', { class: 'ring-sw', style: `left:${x + Math.cos(a) * R2 - 16}px;top:${y + Math.sin(a) * R2 - 16}px;background:${css(shown(c))}` });
    b.onclick = e => { e.stopPropagation(); setFG(c); close(); }; ring.append(b);
  });
  const mid = h('button', { class: 'ring-mid', style: `left:${x - 22}px;top:${y - 22}px;background:${css(shown(S.fg))}` });
  mid.onclick = e => { e.stopPropagation(); close(); openSheet('color', 'Color', colorSheet); };
  ring.append(mid);
  if (H >= 326) {
    const top = y + 180 <= H ? y + 132 : y - 176;
    const mode = h('button', {
      style: `position:absolute;left:${x - 78}px;top:${top}px;width:156px;height:44px;border-radius:22px;background:var(--panel2);border:1px solid var(--line);box-shadow:0 4px 14px #000a`
    }, S.cursorMode ? 'Direct touch' : 'Precision cursor');
    mode.onclick = () => {
      close(); S.cursorMode = !S.cursorMode; saveS(); applyCursorMode(); locateCursor();
      toast(S.cursorMode ? 'Drag to aim · drag DRAW to paint' : 'Draw directly on the canvas');
    };
    ring.append(mode);
  }
  ring.onclick = close;
  ring.classList.add('show');
}

/* ---------- smart shapes: hold still at the end of a stroke to snap it ---------- */
let snapT = 0;
function noteStrokePoint(x, y) {
  const s = stroke; if (!s || !s.path || s.snapped) return;
  const last = s.path.at(-1);
  if (last && Math.hypot(x - last[0], y - last[1]) < 0.35) return;
  s.path.push([x, y]); clearTimeout(snapT);
  if (S.smartSnap && (s.tool === 'pencil' || s.tool === 'dither')) snapT = setTimeout(trySnap, 520);
}
function trySnap() {
  const s = stroke; if (!s || s.snapped || !s.path || s.path.length < 3) return;
  const P = s.path; let len = 0, minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (let i = 0; i < P.length; i++) { const [x, y] = P[i]; if (i) len += Math.hypot(x - P[i - 1][0], y - P[i - 1][1]); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  if (len < 4) return;
  const [x0, y0] = P[0], [x1, y1] = P.at(-1), diag = Math.hypot(maxx - minx, maxy - miny);
  const closed = diag > 4 && Math.hypot(x1 - x0, y1 - y0) < Math.max(2, diag * 0.28) && len > diag * 1.6;
  s.snapped = true; s.noFill = true; pattern = null;
  if (!closed) { s.tool = 'line'; s.sx = Math.floor(x0); s.sy = Math.floor(y0); shapeTo(Math.floor(x1), Math.floor(y1)); toast('Snapped to a line — keep dragging to adjust'); }
  else {
    const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, rx = Math.max(.5, (maxx - minx) / 2), ry = Math.max(.5, (maxy - miny) / 2);
    let eE = 0, eR = 0;
    for (const [x, y] of P) {
      eE += Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1);
      eR += Math.min(Math.abs(x - minx) / rx, Math.abs(x - maxx) / rx, Math.abs(y - miny) / ry, Math.abs(y - maxy) / ry);
    }
    s.tool = eR < eE ? 'rect' : 'ellipse'; s.sx = Math.floor(minx); s.sy = Math.floor(miny);
    shapeTo(Math.floor(maxx), Math.floor(maxy)); toast(`Snapped to ${s.tool === 'rect' ? 'a rectangle' : 'an ellipse'} — drag to resize`);
  }
  if (s.via) propagateTiles(s);
  dirty(true);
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

/* ---------- pixel lint ---------- */
// A stair-step corner: exactly two perpendicular same-color orthogonal neighbors, the diagonal between them empty,
// and the line continuing on another diagonal. (Rectangle corners have no continuing diagonal, so they are left alone.)
function isCorner(c, W, H, x, y) {
  const v = c[y * W + x]; if (!(v >>> 24)) return false;
  const at = (X, Y) => X < 0 || Y < 0 || X >= W || Y >= H ? 0 : c[Y * W + X];
  const o = [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)].map(u => u === v);
  const dg = [at(x + 1, y - 1), at(x + 1, y + 1), at(x - 1, y + 1), at(x - 1, y - 1)].map(u => u === v);
  if (o.filter(Boolean).length !== 2) return false;
  for (let k = 0; k < 4; k++) if (o[k] && o[(k + 1) % 4] && !dg[k] && dg.some((u, j) => u && j !== k)) return true;
  return false;
}
let lintCache = { key: '', marks: [], counts: { corner: 0, stray: 0, off: 0 } };
function computeLint() {
  const key = doc.id + ':' + docVer + ':' + cur.layer + ':' + cur.frame + ':' + moodVer;
  if (lintCache.key === key) return lintCache;
  const W = doc.w, H = doc.h, c = L().cels[cur.frame], marks = [], counts = { corner: 0, stray: 0, off: 0 };
  if (c) {
    const pal = new Set(project.palette.map(rgbKey));
    const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : c[y * W + x];
    const flagged = new Set();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = c[y * W + x]; if (!(v >>> 24)) continue;
      const n = [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)], d = [at(x + 1, y - 1), at(x + 1, y + 1), at(x - 1, y + 1), at(x - 1, y - 1)];
      if (isCorner(c, W, H, x, y) && !flagged.has((y - 1) * W + x) && !flagged.has(y * W + x - 1) && !flagged.has(y * W + x + 1)) { flagged.add(y * W + x); marks.push([x, y, 'corner']); counts.corner++; }
      else if (![...n, ...d].some(u => u >>> 24)) { marks.push([x, y, 'stray']); counts.stray++; }
      if (pal.size && !pal.has(rgbKey(v))) { marks.push([x, y, 'off']); counts.off++; }
      if (marks.length > 4000) break;
    }
  }
  lintCache = { key, marks, counts }; return lintCache;
}
function drawLint(ctx) {
  const p = $('lintPill');
  if (!S.lint || stroke) { if (p && !S.lint) p.style.display = 'none'; return; }
  const L0 = computeLint(), z = view.zoom, ox = view.ox, oy = view.oy, { corner, stray, off } = L0.counts;
  p.style.display = 'block';
  p.textContent = corner + stray + off ? `Lint · ${[corner && corner + ' corner' + (corner > 1 ? 's' : ''), stray && stray + ' stray', off && off + ' off-palette'].filter(Boolean).join(' · ')}` : 'Lint · clean ✓';
  if (z < 3) return;
  const r = Math.max(2, z * 0.18);
  for (const [x, y, k] of L0.marks) {
    const X = ox + x * z, Y = oy + y * z;
    if (k === 'corner') { ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(X + z / 2, Y + z / 2, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.stroke(); }
    else if (k === 'stray') { ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.strokeRect(X + 1, Y + 1, z - 2, z - 2); ctx.lineWidth = 1; }
    else { ctx.fillStyle = '#e040fb'; ctx.beginPath(); ctx.moveTo(X + z, Y); ctx.lineTo(X + z - Math.max(3, z * .35), Y); ctx.lineTo(X + z, Y + Math.max(3, z * .35)); ctx.fill(); }
  }
}
function lintFix(kind) {
  if (!canEdit()) return;
  const l = L(), c = l.cels[cur.frame]; if (!c) return;
  const W = doc.w, H = doc.h, before = c.slice(), marks = computeLint().marks.filter(m => m[2] === kind);
  if (kind === 'off') { const p = project.palette; for (const [x, y] of marks) { const i = y * W + x, v = c[i]; let best = 0, bd = Infinity; for (let k = 0; k < p.length; k++) { const dd = (R(v) - R(p[k])) ** 2 * 3 + (G(v) - G(p[k])) ** 2 * 4 + (B(v) - B(p[k])) ** 2 * 2; if (dd < bd) { bd = dd; best = k; } } c[i] = ((p[best] & 0xFFFFFF) | (v & 0xFF000000)) >>> 0; } }
  else for (const [x, y] of marks) {
    if (kind === 'corner' && !isCorner(c, W, H, x, y)) continue;
    const v = before[y * W + x], tally = new Map();
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const X = x + dx, Y = y + dy, u = X < 0 || Y < 0 || X >= W || Y >= H ? 0 : before[Y * W + X];
      if (u !== v) { const k = (u >>> 24) ? u : 0; tally.set(k, (tally.get(k) || 0) + 1); }
    }
    let best = 0, bn = -1; for (const [k, n] of tally) if (n > bn) { bn = n; best = k; }
    c[y * W + x] = best;
  }
  celUndo(l, cur.frame, before, 'Lint fix'); dirty();
  toast(`Fixed ${marks.length} pixel${marks.length === 1 ? '' : 's'}`);
}
function lintMenu() {
  const { corner, stray, off } = computeLint().counts;
  menu('Pixel lint · this layer', [
    corner ? { label: `Remove ${corner} corner pixel${corner > 1 ? 's' : ''} (pixel-perfect lines)`, fn: () => lintFix('corner') } : null,
    stray ? { label: `Clean ${stray} stray pixel${stray > 1 ? 's' : ''}`, fn: () => lintFix('stray') } : null,
    off ? { label: `Snap ${off} off-palette pixel${off > 1 ? 's' : ''} to the palette`, fn: () => lintFix('off') } : null,
    { label: 'Turn lint off', fn: () => { S.lint = false; saveS(); req(); } },
  ]);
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
