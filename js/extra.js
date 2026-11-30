'use strict';
/* Picksel — Catch-up tools: grouped toolbar, curve pen, stabilizer & pressure, lasso/polygon selection,
   free transform (RotSprite), gradient, spray, lock transparency, blend modes, color adjust. */

/* ---------- grouped toolbar: related tools share one button; tap the active one to switch ---------- */
const TOOL_GROUPS = [['pencil', 'spray'], ['eraser'], ['dither', 'shade'], ['fill', 'gradient'], ['line', 'curve'], ['rect', 'ellipse'], ['picker'], ['select'], ['move'], ['tiles']];
const toolName = t => (TOOLS.find(x => x[0] === t) || [t, t])[1];
function buildToolbar() {
  const tb = $('tools'); tb.innerHTML = ''; S.groupSel = S.groupSel || {};
  for (const g of TOOL_GROUPS) {
    const active = g.includes(S.tool), shownT = active ? S.tool : (g.includes(S.groupSel[g[0]]) ? S.groupSel[g[0]] : g[0]);
    const b = h('button', { class: 'ib' + (active ? ' on' : ''), id: 'tool-' + g[0], title: toolName(shownT) + (g.length > 1 ? ' · tap again for more' : ''), html: I(shownT) + (g.length > 1 ? '<i class="more-dot"></i>' : '') });
    longPress(b, () => g.length > 1 && openFlyout(g, b), () => { if (active && g.length > 1) openFlyout(g, b); else setTool(shownT); });
    tb.append(b);
  }
  if (doc) { const tt = $('tool-tiles'); if (tt) tt.style.display = doc.kind === 'map' ? '' : 'none'; }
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

/* ---------- curve pen ---------- */
let curve = null, lastCurveEnd = null;
const cen = (x, y) => [Math.floor(x) + .5, Math.floor(y) + .5];
function curvePts(P) {
  const [a, b, c2, d] = P, len = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c2[0] - b[0], c2[1] - b[1]) + Math.hypot(d[0] - c2[0], d[1] - c2[1]);
  const n = Math.max(8, Math.ceil(len * 3)), out = []; let last = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
    const px = Math.floor(k0 * a[0] + k1 * b[0] + k2 * c2[0] + k3 * d[0]), py = Math.floor(k0 * a[1] + k1 * b[1] + k2 * c2[1] + k3 * d[1]);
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
function drawCurve() {
  const k = curve; k.c.set(k.before); const col = S.fg, fn = () => col;
  let pts = curvePts(k.pts); if (S.size === 1) pts = ppFilter(pts);
  for (const [x, y] of pts) stamp(k.c, x, y, fn, S.size);
  dirty(true);
}
function curveHandleAt(x, y) { const r = 30 / view.zoom; let best = -1, bd = r; curve.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } }); return best; }
function curveBegin(x, y) {
  if (curve) { const hit = curveHandleAt(x, y); if (hit >= 0) { stroke = { tool: 'curveh', idx: hit, t0: now() }; return; } commitCurve(); }
  if (!canEdit()) { stroke = { tool: 'none' }; return; }
  const l = L(), wasNull = !l.cels[cur.frame], c = cel();
  const p = S.curveChain && lastCurveEnd && lastCurveEnd.l === l ? lastCurveEnd.p.slice() : cen(x, y);
  curve = { pts: [p, p.slice(), p.slice(), p.slice()], l, f: cur.frame, c, before: c.slice(), wasNull };
  stroke = { tool: 'curvenew', t0: now() }; curveMove(x, y);
}
function curveMove(x, y) {
  const p = cen(x, y);
  if (stroke.tool === 'curvenew') { const a = curve.pts[0]; curve.pts = [a, [a[0] + (p[0] - a[0]) / 3, a[1] + (p[1] - a[1]) / 3], [a[0] + 2 * (p[0] - a[0]) / 3, a[1] + 2 * (p[1] - a[1]) / 3], p]; }
  else {
    const i = stroke.idx, old = curve.pts[i]; curve.pts[i] = p;
    if (i === 0 || i === 3) { const ci = i === 0 ? 1 : 2; curve.pts[ci] = [curve.pts[ci][0] + p[0] - old[0], curve.pts[ci][1] + p[1] - old[1]]; }
  }
  drawCurve();
}
function curveEnd() { buildOpts(); req(); }
function commitCurve() {
  if (!curve) return; const k = curve; curve = null;
  lastCurveEnd = { p: k.pts[3].slice(), l: k.l };
  celUndo(k.l, k.f, k.wasNull ? null : k.before, 'Curve'); addRecent(S.fg); dirty(); buildOpts();
}
function cancelCurve() { if (!curve) return; curve.c.set(curve.before); if (curve.wasNull) curve.l.cels[curve.f] = null; curve = null; dirty(); buildOpts(); }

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
  const l = L(), c = l.cels[cur.frame]; if (!c) return toast('Nothing on this layer');
  const before = c.slice(), st = { hue: 0, sat: 100, bright: 0, contrast: 0, all: false }; let raf = 0;
  const apply = () => { raf = 0; for (let i = 0; i < c.length; i++) c[i] = (!sel || sel.mask[i]) ? adjustPixel(before[i], st) : before[i]; dirty(true); };
  const later = () => { if (!raf) raf = requestAnimationFrame(apply); };
  return dialog((box, close) => {
    const slider = (label, key, min, max, fmt) => { const v = h('b', { style: 'float:right;font-weight:500' }, fmt(st[key])); const inp = h('input', { type: 'range', min, max, step: 1, value: st[key] }); inp.oninput = () => { st[key] = +inp.value; v.textContent = fmt(st[key]); later(); }; return h('label', { class: 'f' }, h('span', {}, label, v), inp); };
    box.append(h('h3', {}, 'Adjust colors'), h('p', {}, sel ? 'Applies to the selection on this layer.' : 'Applies to this layer.'),
      slider('Hue', 'hue', -180, 180, v => v + '°'), slider('Saturation', 'sat', 0, 200, v => v + '%'), slider('Brightness', 'bright', -100, 100, v => v), slider('Contrast', 'contrast', -100, 100, v => v),
      toggleRow('All frames of this layer', null, () => st.all, v => { st.all = v; }),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { c.set(before); dirty(true); close(); } }, 'Cancel'),
        h('button', { class: 'btn pri', onclick: () => {
          if (raf) { cancelAnimationFrame(raf); apply(); }
          if (st.all) { c.set(before); structural(() => { for (const k of l.cels) if (k) for (let i = 0; i < k.length; i++) if (!sel || sel.mask[i]) k[i] = adjustPixel(k[i], st); }, 'Adjust colors'); }
          else { celUndo(l, cur.frame, before, 'Adjust colors'); dirty(); }
          close();
        } }, 'Apply')));
  });
}

/* ---------- overlays for these tools ---------- */
function drawExtras(ctx) {
  const z = view.zoom, ox = view.ox, oy = view.oy, P = p => [ox + p[0] * z, oy + p[1] * z];
  if (curve) {
    const q = curve.pts.map(P);
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(155,211,90,.9)'; ctx.beginPath(); ctx.moveTo(...q[0]); ctx.lineTo(...q[1]); ctx.moveTo(...q[3]); ctx.lineTo(...q[2]); ctx.stroke(); ctx.restore();
    q.forEach((p, i) => { ctx.beginPath(); ctx.arc(p[0], p[1], i === 0 || i === 3 ? 8 : 7, 0, 7); ctx.fillStyle = i === 0 || i === 3 ? '#fff' : '#9bd35a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke(); ctx.lineWidth = 1; });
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
