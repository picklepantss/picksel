'use strict';
/* Picksel — Catch-up tools: grouped toolbar, curve pen, stabilizer & pressure, lasso/polygon selection,
   free transform (RotSprite), gradient, spray, lock transparency, blend modes, color adjust. */

/* ---------- grouped toolbar: related tools share one button; tap the active one to switch ---------- */
const ART_GROUPS = [['pencil', 'spray'], ['eraser'], ['dither', 'shade'], ['fill', 'gradient'], ['line', 'rect', 'ellipse', 'text'], ['picker'], ['select'], ['move']];
const ROOM_GROUPS = [['objects'], ['tiles'], ['pencil', 'spray', 'dither', 'shade'], ['eraser'], ['fill', 'gradient', 'picker'], ['line', 'rect', 'ellipse', 'text'], ['select', 'move']];
const toolGroups = () => doc && doc.kind === 'map' ? ROOM_GROUPS : ART_GROUPS;
const toolName = t => (TOOLS.find(x => x[0] === t) || [t, t])[1];
const groupTool = g => g.includes(S.tool) ? S.tool : g.includes((S.groupSel || {})[g[0]]) ? S.groupSel[g[0]] : g[0];
function buildToolbar() { // buttons are updated in place: one of them may be under a thumb right now
  const tb = $('tools'), groups = toolGroups(), key = groups.map(g => g[0]).join();
  if (tb.dataset.key !== key) {
    tb.innerHTML = ''; tb.dataset.key = key;
    for (const g of groups) {
      const b = h('button', { class: 'ib', id: 'tool-' + g[0] });
      b.addEventListener('pointerdown', e => springHold(groupTool(g), e));
      longPress(b, () => { if (g.length > 1 && !(spring && spring.used)) openFlyout(g, b); }, () => { if (spring && spring.used) return; const t = groupTool(g); if (t === S.tool && g.length > 1) openFlyout(g, b); else setTool(t); });
      b.addEventListener('click', e => { if (!e.detail) setTool(groupTool(g)); });
      tb.append(b);
    }
  }
  groups.forEach((g, i) => {
    const b = tb.children[i], t = groupTool(g), on = g.includes(S.tool);
    b.classList.toggle('on', on); b.title = toolName(t) + (g.length > 1 ? ' · tap again for more' : ''); b.setAttribute('aria-label', toolName(t)); b.setAttribute('aria-pressed', on);
    if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = I(t) + (g.length > 1 ? '<i class="more-dot"></i>' : ''); }
  });
}
function openFlyout(g, anchor) {
  const f = $('flyout'); f.innerHTML = '';
  for (const t of g) { const row = h('button', { class: 'fly-it' + (t === S.tool ? ' on' : '') }, h('span', { class: 'fi', html: I(t) }), h('span', {}, toolName(t))); row.onclick = e => { e.stopPropagation(); setTool(t); closeFlyout(); }; f.append(row); }
  f.style.display = 'block';
  const r = anchor.getBoundingClientRect(), fw = f.offsetWidth, fh = f.offsetHeight;
  let x = r.left + r.width / 2 - fw / 2, y = r.top - fh - 8;
  if (wide()) { x = r.right + 8; y = r.top; }
  f.style.left = clamp(x, 6, innerWidth - fw - 6) + 'px'; f.style.top = clamp(y, 6, innerHeight - fh - 6) + 'px';
  setTimeout(() => document.addEventListener('pointerdown', flyOutside, { capture: true }), 0);
}
function flyOutside(e) { if (!$('flyout').contains(e.target)) closeFlyout(); }
function closeFlyout() { $('flyout').style.display = 'none'; document.removeEventListener('pointerdown', flyOutside, { capture: true }); }

/* ---------- stabilizer (lazy string) & Pencil pressure ---------- */
function stabilize(s, x, y) {
  if (!S.smooth || !s.lazy) return [x, y];
  const R = S.smooth * 5 / view.zoom, dx = x - s.lazy.x, dy = y - s.lazy.y, d = Math.hypot(dx, dy);
  if (d > R) { s.lazy.x += dx * (d - R) / d; s.lazy.y += dy * (d - R) / d; }
  s.raw = [x, y]; return [s.lazy.x, s.lazy.y];
}
function applyPressure(s, e) {
  if (!S.pressure || !e || e.pointerType !== 'pen' || S.size < 2 || !e.pressure) { s.dyn = 0; return; }
  s.dyn = clamp(Math.round(S.size * Math.min(1, e.pressure * 1.25)), 1, S.size);
}

/* ---------- live shapes: lines, rectangles and ellipses stay editable after you lift ----------
   Drag an end to move it, drag the middle of a line to bend it into a curve, drag corners or the center of a
   rectangle/ellipse. Tap anywhere else to accept (and start the next shape). Undo or Cancel removes it. */
let live = null, lastLineEnd = null;
const cen = (x, y) => [Math.floor(x) + .5, Math.floor(y) + .5];
const cenP = p => [p[0] + .5, p[1] + .5];
const bez = (a, b, c, d, t) => { const u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; };
function curvePts(P) {
  const [a, b, c2, d] = P, len = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c2[0] - b[0], c2[1] - b[1]) + Math.hypot(d[0] - c2[0], d[1] - c2[1]);
  const n = Math.max(8, Math.ceil(len * 3)), out = []; let last = null;
  for (let i = 0; i <= n; i++) {
    const [fx, fy] = bez(a, b, c2, d, i / n), px = Math.floor(fx), py = Math.floor(fy);
    if (last && last[0] === px && last[1] === py) continue;
    if (last) for (const q of linePts(last[0], last[1], px, py).slice(1)) out.push(q); else out.push([px, py]);
    last = [px, py];
  }
  return out;
}
function ppFilter(pts) {
  const r = [];
  for (const p of pts) { r.push(p); while (r.length >= 3) { const a = r.at(-3), b = r.at(-2), c = r.at(-1); if ((a[0] === b[0] || a[1] === b[1]) && (c[0] === b[0] || c[1] === b[1]) && a[0] !== c[0] && a[1] !== c[1]) r.splice(r.length - 2, 1); else break; } }
  return r;
}
function makeLive(s) {
  const [x0, y0, x1, y1] = s.shape;
  live = { kind: s.tool, l: s.l, f: s.f, c: s.c, before: s.before, wasNull: s.wasNull, col: S.fg, filled: S.filled && !s.noFill, a: [x0, y0], b: [x1, y1], bend: null };
  buildOpts(); req();
}
function liveDraw() {
  const k = live; k.c.set(k.before); if (k.kind === 'repeat' || k.kind === 'text') { k.kind === 'text' ? textDraw(k) : repDraw(k); return dirty(true); } const col = k.col, fn = () => col;
  if (k.kind === 'line' && k.bend) { let pts = curvePts([cenP(k.a), k.bend[0], k.bend[1], cenP(k.b)]); if (S.size === 1) pts = ppFilter(pts); for (const [x, y] of pts) stamp(k.c, x, y, fn, S.size); }
  else rasterShape(k.c, k.kind, k.a[0], k.a[1], k.b[0], k.b[1], fn, k.filled);
  dirty(true);
}
function liveHandles() {
  if (live.kind === 'repeat') return [{ id: 'end', p: repCorners(live), kind: 'end' }];
  const k = live, A = cenP(k.a), Bp = cenP(k.b);
  if (k.kind === 'line') {
    const mid = k.bend ? bez(A, k.bend[0], k.bend[1], Bp, .5) : [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2];
    const hs = [{ id: 'a', p: A }, { id: 'b', p: Bp }, { id: 'mid', p: mid, kind: 'mid' }];
    if (k.bend) hs.push({ id: 'c1', p: k.bend[0], kind: 'ctl' }, { id: 'c2', p: k.bend[1], kind: 'ctl' });
    return hs;
  }
  const x0 = Math.min(k.a[0], k.b[0]), x1 = Math.max(k.a[0], k.b[0]) + 1, y0 = Math.min(k.a[1], k.b[1]), y1 = Math.max(k.a[1], k.b[1]) + 1;
  return [{ id: 'tl', p: [x0, y0] }, { id: 'tr', p: [x1, y0] }, { id: 'bl', p: [x0, y1] }, { id: 'br', p: [x1, y1] }, { id: 'move', p: [(x0 + x1) / 2, (y0 + y1) / 2], kind: 'mid' }];
}
// A corner answers mostly on its outside: inside begins the next shape, like the pane in a window frame.
function liveHit(x, y) {
  if (live.kind === 'text') return textOver(x, y) ? liveHandles().at(-1) : null;
  const z = view.zoom, box = live.kind !== 'line' && live.kind !== 'repeat'; let best = null, bd = 30;
  for (const q of liveHandles()) { const out = box && !q.kind, ox = out ? (q.id[1] === 'l' ? -10 : 10) / z : 0, oy = out ? (q.id[0] === 't' ? -10 : 10) / z : 0, d = Math.hypot(q.p[0] + ox - x, q.p[1] + oy - y) * z * (out ? 30 / 26 : q.kind === 'mid' ? 1.1 : 1); if (d < bd) { bd = d; best = q; } }
  return best;
}
// Called at the start of any stroke while a live shape exists. true = a handle drag began; otherwise the shape is accepted.
function liveBegin(x, y) {
  if (!live) return false;
  const hit = liveHit(x, y);
  if (hit && live.kind === 'line' && (hit.id === 'a' || hit.id === 'b')) {
    const st = stroke = { tool: 'livepend', hit, x, y, t0: now() };
    setTimeout(() => { if (stroke === st) { st.armed = true; req(); toast('Moving this end — drag it'); } }, 260);
    return true;
  }
  if (hit) { snapBaseFor(live.l, live.before); stroke = { tool: 'liveh', hit, start: { x, y, a: live.a.slice(), b: live.b.slice(), bend: live.bend && live.bend.map(p => p.slice()), X: live.X, Y: live.Y }, t0: now(), moved: false }; return true; }
  commitLive(); return 'committed';
}
function liveDrag(hit, x, y, st) {
  const k = live; x += hit.p[0] - st.x; y += hit.p[1] - st.y; // the handle moves with the finger, it does not jump under it
  if (k.kind === 'repeat') return repDrag(x - (st.X.dir * REP_OUT) / view.zoom, y - (st.Y.dir * REP_OUT) / view.zoom, st);
  if (k.kind === 'line') {
    if (hit.id === 'a' || hit.id === 'b') {
      const other = hit.id === 'a' ? k.b : k.a, p = k.bend ? (snapPoint(x, y, other) || [Math.floor(x), Math.floor(y)]) : snapLineEnd(other[0], other[1], x, y); k[hit.id] = p;
      if (k.bend) { const ci = hit.id === 'a' ? 0 : 1, o = st[hit.id]; k.bend[ci] = [st.bend[ci][0] + p[0] - o[0], st.bend[ci][1] + p[1] - o[1]]; }
    } else if (hit.id === 'mid') {
      const A = cenP(k.a), Bp = cenP(k.b), Q = [2 * x - (A[0] + Bp[0]) / 2, 2 * y - (A[1] + Bp[1]) / 2];
      k.bend = [[A[0] + 2 / 3 * (Q[0] - A[0]), A[1] + 2 / 3 * (Q[1] - A[1])], [Bp[0] + 2 / 3 * (Q[0] - Bp[0]), Bp[1] + 2 / 3 * (Q[1] - Bp[1])]];
    } else k.bend[hit.id === 'c1' ? 0 : 1] = [x, y];
  } else if (hit.id === 'move') {
    const rx = Math.round(x - hit.p[0]), ry = Math.round(y - hit.p[1]); k.a = [st.a[0] + rx, st.a[1] + ry]; k.b = [st.b[0] + rx, st.b[1] + ry];
  } else {
    let x0 = Math.min(st.a[0], st.b[0]), x1 = Math.max(st.a[0], st.b[0]), y0 = Math.min(st.a[1], st.b[1]), y1 = Math.max(st.a[1], st.b[1]);
    if (hit.id.includes('l')) x0 = Math.round(x); else x1 = Math.round(x) - 1;
    if (hit.id.includes('t')) y0 = Math.round(y); else y1 = Math.round(y) - 1;
    k.a = [Math.min(x0, x1), Math.min(y0, y1)]; k.b = [Math.max(x0, x1), Math.max(y0, y1)];
  }
  liveDraw();
}
function commitLive() {
  if (!live) return; const k = live; live = null;
  if (k.kind === 'repeat') { if (k.X.n * k.Y.n > 1) { repDone(k); celUndo(k.l, k.f, k.before, 'Repeat'); } dirty(); buildOpts(); return; }
  lastLineEnd = k.kind === 'line' ? { p: k.b.slice(), l: k.l } : null;
  addSnapPts(k.kind === 'line' ? [k.a, k.b] : [k.a, k.b, [k.a[0], k.b[1]], [k.b[0], k.a[1]]]);
  celUndo(k.l, k.f, k.wasNull ? null : k.before, k.kind === 'line' ? (k.bend ? 'Curve' : 'Line') : TOOL_LABEL[k.kind]);
  addRecent(k.col); dirty(); buildOpts();
}
function cancelLive() { if (!live) return; live.c.set(live.before); if (live.wasNull) live.l.cels[live.f] = null; live = null; dirty(); buildOpts(); }
function liveOpts(o) {
  if (live.kind === 'repeat') return repOpts(o); if (live.kind === 'text') return textOpts(o);
  o.append(chip('✓ Apply', true, commitLive), chip('Cancel', false, cancelLive));
  if (live.kind !== 'line') o.append(chip('Filled', live.filled, () => { live.filled = !live.filled; liveDraw(); buildOpts(); }));
  o.append(h('span', { class: 'chip note' }, live.kind === 'line' ? 'Drag ends · drag middle to bend · tap away to accept' : 'Drag corners or center · tap away to accept'), h('div', { class: 'sep' }));
}

/* ---------- lasso & polygon selection ---------- */
let polySel = null;
function polyMask(pts) {
  const W = doc.w, H = doc.h, m = new Uint8Array(W * H); if (pts.length < 2) return m;
  let y0 = H, y1 = 0; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
    const cy = y + .5, xs = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= cy && b[1] > cy) || (b[1] <= cy && a[1] > cy)) xs.push(a[0] + (cy - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - .5)); x <= Math.min(W - 1, Math.floor(xs[k + 1] - .5)); x++) m[y * W + x] = 1;
  }
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; for (const [x, y] of linePts(Math.floor(a[0]), Math.floor(a[1]), Math.floor(b[0]), Math.floor(b[1]))) if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = 1; }
  return m;
}
function applyMaskSel(m, add) { if (add && sel) for (let i = 0; i < m.length; i++) if (sel.mask[i]) m[i] = 1; setSel(m); }
function polyTap(x, y) {
  if (!polySel) polySel = [];
  const p = cen(x, y);
  if (polySel.length >= 3 && Math.hypot(p[0] - polySel[0][0], p[1] - polySel[0][1]) * view.zoom < 26) return closePoly();
  polySel.push(p); buildOpts(); req();
}
function closePoly() { if (polySel && polySel.length >= 3) applyMaskSel(polyMask(polySel), S.selAdd); polySel = null; buildOpts(); req(); }

/* ---------- free transform with RotSprite ---------- */
function scale2x(src, w, h) {
  const W2 = w * 2, o = new Uint32Array(W2 * h * 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = src[y * w + x], A0 = y > 0 ? src[(y - 1) * w + x] : P, B0 = x < w - 1 ? src[y * w + x + 1] : P, C0 = x > 0 ? src[y * w + x - 1] : P, D0 = y < h - 1 ? src[(y + 1) * w + x] : P;
    const i = 2 * y * W2 + 2 * x;
    o[i] = C0 === A0 && C0 !== D0 && A0 !== B0 ? A0 : P; o[i + 1] = A0 === B0 && A0 !== C0 && B0 !== D0 ? B0 : P;
    o[i + W2] = D0 === C0 && D0 !== B0 && C0 !== A0 ? C0 : P; o[i + W2 + 1] = B0 === D0 && B0 !== A0 && D0 !== C0 ? D0 : P;
  }
  return o;
}
function transformPixels(o, sx, sy, deg, smooth) {
  let src = o.data.map((v, i) => o.mask[i] ? v : 0), sw = o.w, sh = o.h, k = 1;
  if (smooth && deg % 90 !== 0) { for (let i = 0; i < 3; i++) { src = scale2x(src, sw, sh); sw *= 2; sh *= 2; } k = 8; }
  const rad = deg * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad), ow = o.w * sx, oh = o.h * sy;
  const bw = Math.max(1, Math.round(Math.abs(ow * cs) + Math.abs(oh * sn))), bh = Math.max(1, Math.round(Math.abs(ow * sn) + Math.abs(oh * cs)));
  const data = new Uint32Array(bw * bh), mask = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const dx = x + .5 - bw / 2, dy = y + .5 - bh / 2, ux = dx * cs + dy * sn, uy = -dx * sn + dy * cs;
    const tx = (ux + ow / 2) / sx, ty = (uy + oh / 2) / sy;
    if (tx < 0 || ty < 0 || tx >= o.w || ty >= o.h) continue;
    const v = src[Math.floor(ty * k) * sw + Math.floor(tx * k)];
    if (v >>> 24) { data[y * bw + x] = v; mask[y * bw + x] = 1; }
  }
  return { w: bw, h: bh, data, mask };
}
async function transformDialog() {
  if (!canEdit()) return;
  if (!float) liftSelection(); if (!float) return;
  const o = { w: float.w, h: float.h, data: float.data.slice(), mask: float.mask.slice(), cx: float.x + float.w / 2, cy: float.y + float.h / 2 };
  const st = { sx: 100, sy: 100, deg: 0, lock: true, smooth: true }; let raf = 0;
  const apply = () => { raf = 0; const r = transformPixels(o, st.sx / 100, st.sy / 100, st.deg, st.smooth); Object.assign(float, { w: r.w, h: r.h, data: r.data, mask: r.mask, x: Math.round(o.cx - r.w / 2), y: Math.round(o.cy - r.h / 2) }); dirty(true); };
  const later = () => { if (!raf) raf = requestAnimationFrame(apply); };
  return dialog((box, close) => {
    const vals = {};
    const slider = (label, key, min, max, step, fmt) => {
      vals[key] = h('b', { style: 'float:right;font-weight:500' }, fmt(st[key]));
      const inp = h('input', { type: 'range', min, max, step, value: st[key] });
      inp.oninput = () => { st[key] = +inp.value; if (st.lock && key === 'sx') { st.sy = st.sx; syI.value = st.sy; vals.sy.textContent = st.sy + '%'; } vals[key].textContent = fmt(st[key]); later(); };
      if (key === 'sy') syI = inp;
      return h('label', { class: 'f' }, h('span', {}, label, vals[key]), inp);
    };
    let syI;
    const sxL = slider('Width', 'sx', 10, 400, 5, v => v + '%'), syL = slider('Height', 'sy', 10, 400, 5, v => v + '%');
    box.append(h('h3', {}, 'Transform selection'), h('p', {}, 'Scale and rotate with crisp pixels. RotSprite keeps lines clean at odd angles.'),
      sxL, syL, toggleRow('Keep proportions', null, () => st.lock, v => { st.lock = v; }),
      slider('Rotate', 'deg', -180, 180, 1, v => v + '°'),
      h('div', { class: 'row' }, ...[-90, -45, -15, 15, 45, 90].map(d => h('button', { class: 'chip', onclick: () => { st.deg = d; vals.deg.textContent = d + '°'; box.querySelectorAll('input[type=range]')[2].value = d; later(); } }, (d > 0 ? '+' : '') + d + '°'))),
      toggleRow('Smooth edges (RotSprite)', 'Best for art; off = raw nearest-neighbor', () => st.smooth, v => { st.smooth = v; later(); }),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { Object.assign(float, { w: o.w, h: o.h, data: o.data, mask: o.mask, x: Math.round(o.cx - o.w / 2), y: Math.round(o.cy - o.h / 2) }); dirty(true); close(); } }, 'Cancel'),
        h('button', { class: 'btn pri', onclick: () => { if (raf) { cancelAnimationFrame(raf); apply(); } close(); setTool('move', true); toast('Drag to place · ✓ Done to apply'); } }, 'Apply')));
  });
}

/* ---------- gradient ---------- */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function regionAt(c, x, y) {
  const W = doc.w, H = doc.h, m = new Uint8Array(W * H);
  if (sel) { m.set(sel.mask); return m; }
  if (x < 0 || y < 0 || x >= W || y >= H) return m;
  const target = c[y * W + x], seen = new Uint8Array(W * H), st = [y * W + x];
  while (st.length) { const i = st.pop(); if (seen[i]) continue; seen[i] = 1; if (!sameColor(c[i], target)) continue; m[i] = 1; const px = i % W, py = (i / W) | 0; if (px > 0) st.push(i - 1); if (px < W - 1) st.push(i + 1); if (py > 0) st.push(i - W); if (py < H - 1) st.push(i + W); }
  return m;
}
function rampFrom(fg) {
  const k = palIndex(fg); if (k < 0) return [fg, S.bg];
  const [a, b] = rampOfIndex(k), idx = []; for (let i = a; i < b; i++) idx.push(i);
  idx.sort((x, y) => luma(project.palette[y]) - luma(project.palette[x]));
  const p = idx.indexOf(k); let seq = idx.slice(p); if (seq.length < 2) seq = idx.slice(0, p + 1).reverse();
  return seq.length < 2 ? [fg, S.bg] : seq.map(i => project.palette[i]);
}
function applyGradient(s, x1, y1) {
  const c = s.c; c.set(s.before);
  const W = doc.w, ax = s.sx + .5, ay = s.sy + .5, dx = x1 - ax, dy = y1 - ay, L2 = dx * dx + dy * dy || 1, fg = S.fg, bg = S.bg;
  const ramp = S.gradMode === 'ramp' ? rampFrom(fg) : null, lock = s.l && s.l.alphaLock;
  for (let i = 0; i < c.length; i++) {
    if (!s.region[i]) continue; if (lock && !(c[i] >>> 24)) continue;
    const x = i % W, y = (i / W) | 0, t = clamp(((x + .5 - ax) * dx + (y + .5 - ay) * dy) / L2, 0, 1), th = (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;
    let col;
    if (S.gradMode === 'smooth') col = pack(Math.round(R(fg) + (R(bg) - R(fg)) * t), Math.round(G(fg) + (G(bg) - G(fg)) * t), Math.round(B(fg) + (B(bg) - B(fg)) * t), Math.round(A(fg) + (A(bg) - A(fg)) * t));
    else if (ramp) { const pos = t * (ramp.length - 1), k = Math.min(ramp.length - 2, Math.floor(pos)); col = th < pos - k ? ramp[k + 1] : ramp[k]; }
    else col = th < t ? bg : fg;
    c[i] = lock ? (((col & 0xFFFFFF) | (c[i] & 0xFF000000)) >>> 0) : col;
  }
}

/* ---------- spray ---------- */
function sprayAt(s, x, y) {
  const r = Math.max(2, S.size * 2), n = Math.max(2, Math.round(r * r * 0.25 * (S.sprayDensity || 1))), col = S.fg, fn = () => col;
  for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r; plot(s.c, Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d), fn); }
}

/* ---------- blend modes ---------- */
const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'add'];
const BLEND_FN = { multiply: (b, s) => b * s / 255, screen: (b, s) => 255 - (255 - b) * (255 - s) / 255, overlay: (b, s) => b < 128 ? 2 * b * s / 255 : 255 - 2 * (255 - b) * (255 - s) / 255, darken: Math.min, lighten: Math.max, add: (b, s) => Math.min(255, b + s) };
function blendColor(d, s, mode) {
  const f = BLEND_FN[mode], da = (d >>> 24) / 255; if (!f || !da) return s;
  return pack(Math.round(R(s) * (1 - da) + f(R(d), R(s)) * da), Math.round(G(s) * (1 - da) + f(G(d), G(s)) * da), Math.round(B(s) * (1 - da) + f(B(d), B(s)) * da), A(s));
}

/* ---------- adjust colors ---------- */
function adjustPixel(v, st) {
  if (!(v >>> 24)) return v;
  let [hh, s, l] = rgb2hsl(v); s = clamp(s * st.sat / 100, 0, 1); l = clamp(l + st.bright / 200, 0, 1);
  let c = hsl2rgb(hh + st.hue, s, l);
  if (st.contrast) { const C = st.contrast * 2.55, k = (259 * (C + 255)) / (255 * (259 - C)), f = x => clamp(Math.round((x - 128) * k + 128), 0, 255); c = pack(f(R(c)), f(G(c)), f(B(c))); }
  return ((c & 0xFFFFFF) | (v & 0xFF000000)) >>> 0;
}
async function adjustDialog() {
  if (!canEdit()) return; commitFloat();
  const l = L(), f = cur.frame, c = l.cels[f]; if (!c) return toast('Nothing on this layer');
  const before = c.slice(), st = { hue: 0, sat: 100, bright: 0, contrast: 0, all: false }; let raf = 0;
  const apply = () => { raf = 0; for (let i = 0; i < c.length; i++) c[i] = (!sel || sel.mask[i]) ? adjustPixel(before[i], st) : before[i]; dirty(true); };
  const later = () => { if (!raf) raf = requestAnimationFrame(apply); };
  return dialog((box, close) => {
    const slider = (label, key, min, max, fmt) => { const v = h('b', { style: 'float:right;font-weight:500' }, fmt(st[key])); const inp = h('input', { type: 'range', min, max, step: 1, value: st[key] }); inp.oninput = () => { st[key] = +inp.value; v.textContent = fmt(st[key]); later(); }; return h('label', { class: 'f' }, h('span', {}, label, v), inp); };
    box.append(h('h3', {}, 'Adjust colors'), h('p', {}, sel ? 'Applies to the selection on this layer.' : 'Applies to this layer.'),
      slider('Hue', 'hue', -180, 180, v => v + '°'), slider('Saturation', 'sat', 0, 200, v => v + '%'), slider('Brightness', 'bright', -100, 100, v => v), slider('Contrast', 'contrast', -100, 100, v => v),
      toggleRow('All frames of this layer', null, () => st.all, v => { st.all = v; }),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close('back') }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => close('keep') }, 'Apply')));
  }).then(how => { // a tap beside the box keeps what you see, as a step of its own: only Cancel puts it back
    cancelAnimationFrame(raf); c.set(before); if (how === 'back' || (!st.hue && st.sat === 100 && !st.bright && !st.contrast)) return dirty(true);
    if (st.all) structural(() => { for (const k of l.cels) if (k) for (let i = 0; i < k.length; i++) if (!sel || sel.mask[i]) k[i] = adjustPixel(k[i], st); }, 'Adjust colors'); else { apply(); celUndo(l, f, before, 'Adjust colors'); dirty(); }
  });
}

/* ---------- overlays for these tools ---------- */
function drawExtras(ctx) {
  const z = view.zoom, ox = view.ox, oy = view.oy, P = p => [ox + p[0] * z, oy + p[1] * z];
  drawRepeat(ctx);
  if (live && live.kind !== 'repeat') {
    const hs = liveHandles(), q = p => P(p);
    if (live.bend) { const A = q(cenP(live.a)), Bq = q(cenP(live.b)), c1 = q(live.bend[0]), c2 = q(live.bend[1]); ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(155,211,90,.9)'; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...c1); ctx.moveTo(...Bq); ctx.lineTo(...c2); ctx.stroke(); ctx.restore(); }
    else if (live.kind !== 'line') { const t = hs; ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(155,211,90,.9)'; const a = q(t[0].p), d = q(t[3].p); ctx.strokeRect(a[0], a[1], d[0] - a[0], d[1] - a[1]); ctx.restore(); }
    const armed = stroke && (stroke.tool === 'liveh' || (stroke.tool === 'livepend' && stroke.armed)) ? stroke.hit.id : null;
    if (live.kind !== 'text') for (const hh of hs) { const p = q(hh.p); ctx.beginPath(); ctx.arc(p[0], p[1], hh.id === armed ? 13 : hh.kind === 'ctl' ? 6 : hh.kind === 'mid' ? 8 : 9, 0, 7); ctx.fillStyle = hh.kind ? '#9bd35a' : '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke(); ctx.lineWidth = 1; }
  }
  if (polySel && polySel.length) {
    const q = polySel.map(P); ctx.save(); ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(...q[0]); for (const p of q.slice(1)) ctx.lineTo(...p); ctx.stroke(); ctx.restore();
    q.forEach((p, i) => { ctx.beginPath(); ctx.arc(p[0], p[1], i === 0 ? 9 : 5, 0, 7); ctx.fillStyle = i === 0 ? 'rgba(155,211,90,.9)' : '#fff'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.stroke(); });
  }
  if (stroke && stroke.lasso && stroke.lasso.length > 1) ants(c => { c.moveTo(...P(stroke.lasso[0])); for (const p of stroke.lasso.slice(1)) c.lineTo(...P(p)); });
  if (stroke && stroke.lazy && S.smooth && stroke.raw) {
    const a = P([stroke.lazy.x, stroke.lazy.y]), b = P(stroke.raw);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.beginPath(); ctx.arc(b[0], b[1], S.smooth * 5, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.stroke(); ctx.restore();
  }
}
