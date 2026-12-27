'use strict';
/* Picksel — Real: from a picture to real pixels, and from a picture to things.
   A picture that only looks like pixel art, or a photo, becomes pixel art: one color for each pixel, and few colors. A thing in it is found by a loop drawn
   roughly around it, and the hole that it leaves is closed with what stands around it. Nothing here touches the page or the project. */

const Real = (() => {
  /* ---------- colors as the eye sees them (OKLab) ---------- */
  const lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const gam = v => { v = v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
  function lab(c, out, k) {
    const r = lin[c & 255], g = lin[c >> 8 & 255], b = lin[c >> 16 & 255], l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    out[k] = .2104542553 * l + .793617785 * m - .0040720468 * s; out[k + 1] = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s; out[k + 2] = .0259040371 * l + .7827717662 * m - .808675766 * s;
  }
  function unlab(L_, a, b) {
    const l = (L_ + .3963377774 * a + .2158037573 * b) ** 3, m = (L_ - .1055613458 * a - .0638541728 * b) ** 3, s = (L_ - .0894841775 * a - 1.291485548 * b) ** 3;
    return (255 << 24 | gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s) << 16 | gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s) << 8 | gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s)) >>> 0;
  }
  const bright = c => (c & 255) * .3 + (c >> 8 & 255) * .59 + (c >> 16 & 255) * .11, mean = l => { let r = 0, g = 0, b = 0; for (const c of l) { r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; } const n = l.length; return (255 << 24 | Math.round(b / n) << 16 | Math.round(g / n) << 8 | Math.round(r / n)) >>> 0; };
  const TINT = 5; // how much more a difference in hue counts than one in light: a yellow shirt stays yellow in front of a brown wall
  // The colors of a picture as numbers, with their places in OKLab. What is empty is a color far from all others.
  function indexed(px) { const known = new Map(), cols = [], id = new Int32Array(px.length); for (let i = 0; i < px.length; i++) { const c = px[i] >>> 24 ? px[i] : 0; let k = known.get(c); if (k === undefined) known.set(c, k = cols.push(c) - 1); id[i] = k; } const at = new Float32Array(cols.length * 3); cols.forEach((c, k) => { if (c) lab(c, at, k * 3); else at[k * 3] = -2; }); return { id, cols, at }; }

  /* ---------- how large a drawn pixel is ---------- */
  // Enlarged pixel art has all its edges on one grid. → { size, ox, oy } or null when there is none: a photo, or a picture that mixes sizes.
  function grid(px, w, h) {
    const along = across => { const n = across ? w : h, m = across ? h : w, step = Math.max(1, Math.floor(m / 400)), p = new Float64Array(n); for (let i = 1; i < n; i++) for (let j = 0; j < m; j += step) { const a = across ? px[j * w + i] : px[i * w + j], b = across ? px[j * w + i - 1] : px[(i - 1) * w + j]; if (a !== b) p[i] += Math.min(90, Math.abs((a & 255) - (b & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a >> 16 & 255) - (b >> 16 & 255)) + Math.abs((a >>> 24) - (b >>> 24))); } const floor = Float64Array.from(p.subarray(1)).sort()[Math.floor(n * .35)]; return p.map(v => Math.max(0, v - floor)); }; // what lies under all of it is noise
    const X = along(true), Y = along(false), clear = (p, f) => { let re = 0, im = 0, s = 0; for (let i = 1; i < p.length; i++) if (p[i]) { const a = 2 * Math.PI * f * i; re += p[i] * Math.cos(a); im += p[i] * Math.sin(a); s += p[i]; } return s ? [Math.hypot(re, im) / s, Math.atan2(im, re)] : [0, 0]; };
    const most = Math.min(64, w / 6, h / 6); let best = null; for (let f = .5; f > 1 / most; f -= .5 / Math.max(w, h)) { const a = clear(X, f); if (a[0] < .55) continue; const b = clear(Y, f); if (b[0] < .55) continue; const v = Math.min(a[0], b[0]); if (!best || v > best.v || (v > best.v * .86 && 1 / f > best.size * 1.4)) best = { v, size: 1 / f, ox: a[1] / (2 * Math.PI * f), oy: b[1] / (2 * Math.PI * f) }; }
    if (!best) return null; const whole = Math.round(best.size); if (Math.abs(best.size - whole) < whole / Math.max(w, h) * 1.5) best.size = whole; const from = o => { o = ((o % best.size) + best.size) % best.size; if (best.size === whole) o = Math.round(o) % whole; return o > best.size * .5 ? o - best.size : o; }; return { size: best.size, ox: from(best.ox), oy: from(best.oy) };
  }
  /* ---------- one color for each pixel ---------- */
  // Where an edge goes through a cell the side wins that has more of it, and the darker one when both have the same: straight lines stay straight and thin dark lines stay whole.
  const fits = (len, size, off = 0) => Math.max(1, Math.round((len - off) / size - .2)); // how many cells: the last one counts when most of it is there
  function cells(px, w, h, size, ox = 0, oy = 0) {
    if (size === 1 && !ox && !oy) return { px: px.slice(), w, h };
    const W = fits(w, size, ox), H = fits(h, size, oy), out = new Uint32Array(W * H), fit = (v, a, b) => v < a ? a : v > b ? b : v, one = [], dark = [], light = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = fit(Math.round(ox + x * size), 0, w - 1), x1 = fit(Math.round(ox + (x + 1) * size), x0 + 1, w), y0 = fit(Math.round(oy + y * size), 0, h - 1), y1 = fit(Math.round(oy + (y + 1) * size), y0 + 1, h), all = (x1 - x0) * (y1 - y0);
      one.length = 0; let lo = 999, hi = -1; for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const c = px[v * w + u]; if (c >>> 24 < 128) continue; one.push(c); const l = bright(c); if (l < lo) lo = l; if (l > hi) hi = l; }
      if (one.length * 2 < all) continue; if (hi - lo <= 20) { out[y * W + x] = mean(one); continue; }
      dark.length = light.length = 0; const mid = (lo + hi) / 2; for (const c of one) (bright(c) < mid ? dark : light).push(c); out[y * W + x] = mean(light.length > dark.length ? light : dark);
    }
    return { px: out, w: W, h: H };
  }

  /* ---------- few colors ---------- */
  // Begins with all of them and joins the two that are missed least, again and again. A small thing in a color of its own keeps it.
  function colors(px, n) {
    const bins = bits => { const m = new Map(), s = 8 - bits; for (const c of px) if (c >>> 24) { const k = (c & 255) >> s | (c >> 8 & 255) >> s << 8 | (c >> 16 & 255) >> s << 16; let q = m.get(k); if (!q) m.set(k, q = [0, 0, 0, 0, c]); q[0]++; q[1] += c & 255; q[2] += c >> 8 & 255; q[3] += c >> 16 & 255; if (c !== q[4]) q[4] = 0; } return m; };
    let many = bins(8); if (many.size <= n) return [...many.values()].map(q => q[4] >>> 0 || q[4]); many = bins(5); if (many.size > 3200) many = bins(4); if (many.size <= n) many = bins(6);
    const N = many.size, P = new Float64Array(N * 3), wt = new Float64Array(N), t = new Float32Array(3), k = Math.sqrt(TINT); let i = 0;
    for (const [c, r, g, b] of many.values()) { lab(255 << 24 | Math.round(b / c) << 16 | Math.round(g / c) << 8 | Math.round(r / c), t, 0); P[i * 3] = t[0]; P[i * 3 + 1] = t[1] * k; P[i * 3 + 2] = t[2] * k; wt[i++] = c ** .25; }
    const near = new Int32Array(N), cost = new Float64Array(N), gone = new Uint8Array(N), list = Array.from({ length: N }, (_, i) => i);
    const find = a => { let best = 1e9, at = -1; const x = P[a * 3], y = P[a * 3 + 1], z = P[a * 3 + 2], wa = wt[a]; for (const b of list) if (b !== a && !gone[b]) { const p = P[b * 3] - x, q = P[b * 3 + 1] - y, r = P[b * 3 + 2] - z, v = (p * p + q * q + r * r) * wa * wt[b] / (wa + wt[b]); if (v < best) { best = v; at = b; } } near[a] = at; cost[a] = best; };
    for (let a = 0; a < N; a++) find(a);
    for (let left = N; left > n;) {
      let a = -1, best = 1e9; for (const q of list) if (!gone[q] && cost[q] < best) { best = cost[q]; a = q; } const b = near[a], s = wt[a] + wt[b]; for (let j = 0; j < 3; j++) P[a * 3 + j] = (P[a * 3 + j] * wt[a] + P[b * 3 + j] * wt[b]) / s; wt[a] = s; gone[b] = 1; left--;
      if (left % 64 === 0) { let m = 0; for (const q of list) if (!gone[q]) list[m++] = q; list.length = m; } find(a); for (const q of list) if (!gone[q] && q !== a && (near[q] === b || near[q] === a)) find(q);
    }
    return [...new Set(list.filter(q => !gone[q]).map(q => unlab(P[q * 3], P[q * 3 + 1] / k, P[q * 3 + 2] / k)))];
  }
  // Every pixel in the color of the palette that is nearest. A single pixel that hardly differs from all around it takes their color: that is noise, not drawing.
  function paint(px, w, h, pal, calm = true) {
    const { id, cols, at } = indexed(px), P = new Float32Array(pal.length * 3), to = new Int32Array(cols.length), gap = (A_, a, B_, b) => { const x = A_[a * 3] - B_[b * 3], y = A_[a * 3 + 1] - B_[b * 3 + 1], z = A_[a * 3 + 2] - B_[b * 3 + 2]; return x * x + TINT * (y * y + z * z); }; pal.forEach((c, k) => lab(c, P, k * 3));
    cols.forEach((c, i) => { to[i] = -1; if (!c) return; const same = pal.indexOf(c); if (same >= 0) { to[i] = same; return; } let b = 1e9; for (let k = 0; k < pal.length; k++) { const v = gap(at, i, P, k); if (v < b) { b = v; to[i] = k; } } });
    const q = new Int32Array(id.length), out = new Uint32Array(id.length); for (let i = 0; i < id.length; i++) q[i] = to[id[i]];
    const cnt = new Int32Array(pal.length), nb = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, k = q[i]; if (k < 0) continue; out[i] = pal[k]; if (!calm || !x || !y || x === w - 1 || y === h - 1) continue; nb.length = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) if (u || v) { const j = q[i + v * w + u]; if (j >= 0) { cnt[j]++; nb.push(j); } } let best = -1; if (cnt[k] < 2) for (const j of nb) if (best < 0 || cnt[j] > cnt[best]) best = j; if (best >= 0 && cnt[best] >= 4 && gap(P, k, P, best) < .0045) out[i] = pal[best]; for (const j of nb) cnt[j] = 0; }
    return out;
  }

  /* ---------- the thing inside a loop ---------- */
  // The cheapest cut through a grid of pixels (Boykov and Kolmogorov). want > 0: rather the thing. cap: what it costs to cut between a pixel and each of its eight neighbors, k and k ^ 1 being opposite ones. → 1 for the thing
  function cheapest(w, h, want, cap) {
    const n = w * h, off = [1, -1, w, -w, w + 1, -w - 1, w - 1, 1 - w], END = 8, LOST = 9, rest = Float32Array.from(want), tree = new Int8Array(n), up = new Int8Array(n).fill(-1), seen = new Int32Array(n), far = new Int32Array(n), queue = new Int32Array(n + 1), on = new Uint8Array(n), lost = []; let from = 0, to = 0, time = 0;
    const push = i => { if (!on[i]) { on[i] = 1; queue[to++] = i; if (to > n) to = 0; } }, pop = () => { on[queue[from]] = 0; if (++from > n) from = 0; };
    for (let i = 0; i < n; i++) if (rest[i]) { tree[i] = rest[i] > 0 ? 1 : 2; up[i] = END; far[i] = 1; push(i); }
    for (;;) {
      let bridge = -1, s = 0; // both trees grow until they meet
      while (from !== to) { const i = queue[from], T = tree[i]; if (!T) { pop(); continue; } for (let k = 0; k < 8; k++) { const j = i + off[k]; if (j < 0 || j >= n || (T === 1 ? cap[i * 8 + k] : cap[j * 8 + (k ^ 1)]) <= 0) continue; if (!tree[j]) { tree[j] = T; up[j] = k ^ 1; seen[j] = seen[i]; far[j] = far[i] + 1; push(j); } else if (tree[j] !== T) { bridge = T === 1 ? i * 8 + k : j * 8 + (k ^ 1); s = T === 1 ? i : j; break; } else if (seen[j] <= seen[i] && far[j] > far[i] + 1) { up[j] = k ^ 1; seen[j] = seen[i]; far[j] = far[i] + 1; } } if (bridge >= 0) break; pop(); }
      if (bridge < 0) return tree; time++; const k0 = bridge & 7, t = s + off[k0]; let f = cap[bridge];
      for (let v = s; ;) { if (up[v] === END) { f = Math.min(f, rest[v]); break; } const p = v + off[up[v]]; f = Math.min(f, cap[p * 8 + (up[v] ^ 1)]); v = p; } for (let v = t; ;) { if (up[v] === END) { f = Math.min(f, -rest[v]); break; } f = Math.min(f, cap[v * 8 + up[v]]); v += off[up[v]]; }
      cap[bridge] -= f; cap[t * 8 + (k0 ^ 1)] += f; const cutOff = v => { up[v] = LOST; lost.push(v); };
      for (let v = s; ;) { if (up[v] === END) { rest[v] -= f; if (rest[v] <= 1e-6) { rest[v] = 0; cutOff(v); } break; } const k = up[v], p = v + off[k], a = p * 8 + (k ^ 1); cap[a] -= f; cap[v * 8 + k] += f; if (cap[a] <= 1e-6) { cap[a] = 0; cutOff(v); } v = p; }
      for (let v = t; ;) { if (up[v] === END) { rest[v] += f; if (rest[v] >= -1e-6) { rest[v] = 0; cutOff(v); } break; } const k = up[v], p = v + off[k], a = v * 8 + k; cap[a] -= f; cap[p * 8 + (k ^ 1)] += f; if (cap[a] <= 1e-6) { cap[a] = 0; cutOff(v); } v = p; }
      while (lost.length) { const v = lost.pop(), T = tree[v]; let best = 1e9, bk = -1; // what has lost its root looks for another way to one
        for (let k = 0; k < 8; k++) { const u = v + off[k]; if (u < 0 || u >= n || tree[u] !== T || (T === 1 ? cap[u * 8 + (k ^ 1)] : cap[v * 8 + k]) <= 0) continue; let d = 0, x = u; for (;;) { if (seen[x] === time) { d += far[x]; break; } if (up[x] === END) { seen[x] = time; far[x] = 1; d++; break; } if (up[x] === LOST || up[x] < 0) { d = 1e9; break; } d++; x += off[up[x]]; } if (d >= 1e9) continue; if (d < best) { best = d; bk = k; } for (let y = u, e = d; seen[y] !== time; y += off[up[y]]) { seen[y] = time; far[y] = e--; } }
        if (bk >= 0) { up[v] = bk; seen[v] = time; far[v] = best + 1; continue; } seen[v] = 0; for (let k = 0; k < 8; k++) { const u = v + off[k]; if (u < 0 || u >= n || tree[u] !== T) continue; if ((T === 1 ? cap[u * 8 + (k ^ 1)] : cap[v * 8 + k]) > 0) push(u); if (up[u] >= 0 && up[u] < 8 && u + off[up[u]] === v) { up[u] = LOST; lost.push(u); } } tree[v] = 0; up[v] = -1; }
    }
  }
  const boxOf = (m, w, h) => { let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : [x0, y0, x1, y1]; };
  // How far each marked pixel is from the nearest one that is not.
  function depth(m, w, h, rim = 0) { const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = m[i] ? 1e6 : 0; for (let p = 0; p < 2; p++) for (let q = 0; q < d.length; q++) { const i = p ? d.length - 1 - q : q; if (!d[i]) continue; const x = i % w, y = (i - x) / w, s = p ? 1 : -1, at = (u, v, c) => { d[i] = Math.min(d[i], u >= 0 && v >= 0 && u < w && v < h ? d[v * w + u] + c : rim ? 1e6 : c); }; at(x + s, y, 1); at(x, y + s, 1); at(x + s, y + s, 1.41); at(x - s, y + s, 1.41); } return d; }
  // The pieces that a mark falls into. of: for every pixel the number of its piece, -1 where nothing is marked. size: how large they are.
  function pieces(m, w, h) { const n = w * h, of = new Int32Array(n).fill(-1), size = []; for (let i = 0; i < n; i++) if (m[i] && of[i] < 0) { const k = size.length, l = [i]; of[i] = k; for (let q = 0; q < l.length; q++) { const j = l[q], x = j % w; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = j + v * w + u; if (x + u >= 0 && x + u < w && a >= 0 && a < n && m[a] && of[a] < 0) { of[a] = k; l.push(a); } } } size.push(l.length); } return { of, size }; }
  // Patches of about one color (after Felzenszwalb): two of them join when what parts them is no more than what each has in itself. gap: how far apart two colors are.
  function patches(id, K, gap, w, h) {
    const n = w * h, up = new Int32Array(n), size = new Int32Array(n).fill(1), inner = new Float32Array(n), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, start = new Int32Array(1026), at = new Int32Array(K * K); for (let k = 0; k < K * K; k++) at[k] = Math.min(1023, Math.sqrt(gap[k]) * 1000);
    for (let i = 0; i < n; i++) { up[i] = i; if (i % w < w - 1) start[at[id[i] * K + id[i + 1]] + 2]++; if (i + w < n) start[at[id[i] * K + id[i + w]] + 2]++; } for (let k = 2; k < 1026; k++) start[k] += start[k - 1]; const E = new Int32Array(start[1025]); for (let i = 0; i < n; i++) { if (i % w < w - 1) E[start[at[id[i] * K + id[i + 1]] + 1]++] = i * 2; if (i + w < n) E[start[at[id[i] * K + id[i + w]] + 1]++] = i * 2 + 1; }
    for (const e of E) { const i = e >> 1, j = e & 1 ? i + w : i + 1, v = Math.sqrt(gap[id[i] * K + id[j]]), x = root(i), y = root(j); if (x === y || v > Math.min(inner[x] + .3 / size[x], inner[y] + .3 / size[y])) continue; const [p, q] = size[x] < size[y] ? [y, x] : [x, y]; up[q] = p; size[p] += size[q]; inner[p] = v; }
    const of = new Int32Array(n), num = new Map(), list = []; for (let i = 0; i < n; i++) { const r = root(i); if (!num.has(r)) { num.set(r, list.length); list.push([]); } list[of[i] = num.get(r)].push(i); } return { of, list };
  }
  /* loop: what the finger went around, a little too much. The border runs where the colors change, and four things tell what is inside of it:
     - what is behind something goes on at both sides of it, above all at the same height. What is seen at one side only is a neighbor
     - a patch of color that goes on outside of the loop is behind it. One that lies in the loop as a whole and stands out belongs to it
     - the middle of the loop rather belongs to it than what is close to the line
     - a thing is in one piece: patches that join its parts belong to it, and small parts that the line cuts through belong to something else */
  function around(px, W, H, loop) {
    const b = boxOf(loop, W, H), out = new Uint8Array(W * H); if (!b) return out; const M = Math.max(12, Math.round(Math.max(b[2] - b[0], b[3] - b[1]) * .16)), x0 = Math.max(0, b[0] - M), y0 = Math.max(0, b[1] - M), w = Math.min(W - 1, b[2] + M) - x0 + 1, h = Math.min(H - 1, b[3] + M) - y0 + 1, n = w * h, part = new Uint32Array(n), inn = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { part[y * w + x] = px[(y0 + y) * W + x0 + x]; inn[y * w + x] = loop[(y0 + y) * W + x0 + x] ? 1 : 0; } if (!inn.includes(0)) { out.set(loop); return out; }
    let use = part, q = indexed(part); if (q.cols.length > 256) { use = paint(part, w, h, colors(part, 96), false); q = indexed(use); } const { id, cols, at } = q, K = cols.length, gap = new Float32Array(K * K), alike = new Float32Array(K * K); for (let a = 0; a < K; a++) for (let c = 0; c < K; c++) { const x = at[a * 3] - at[c * 3], y = at[a * 3 + 1] - at[c * 3 + 1], z = at[a * 3 + 2] - at[c * 3 + 2], g = x * x + 4 * (y * y + z * z); gap[a * K + c] = g; const v = Math.exp(-g / .00245); alike[a * K + c] = v < 1e-4 ? 0 : v; }
    const deep = depth(inn, w, h, 1); let most = 1; for (const v of deep) if (v < 1e5 && v > most) most = v; let sum = 0, cnt = 1; for (let i = 1; i < n; i++) if (i % w) { sum += gap[id[i] * K + id[i - 1]]; cnt++; } const beta = cnt / (2 * sum + 1e-9), cost = new Float32Array(n * 8), DX = [1, -1, 0, 0, 1, -1, -1, 1], DY = [0, 0, 1, -1, 1, -1, 1, -1], NEXT = [1, -1, w, -w], beside = (i, k) => k === 0 ? i % w < w - 1 : k === 1 ? i % w > 0 : k === 2 ? i + w < n : i >= w;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 8; k++) { const u = x + DX[k], v = y + DY[k]; if (u < 0 || v < 0 || u >= w || v >= h) continue; cost[(y * w + x) * 8 + k] = 18 * (.02 + Math.exp(-beta * gap[id[y * w + x] * K + id[v * w + u]])) / (k < 4 ? 1 : 1.41); }
    const { all, row } = behind(id, K, alike, inn, w, h), P = patches(id, K, gap, w, h), N = P.list.length, size = P.list.map(l => l.length), over = new Int32Array(N), edge = new Float32Array(N), len = new Float32Array(N), seen = new Float32Array(N), hint = new Float32Array(N); // what each patch says by itself
    for (let i = 0; i < n; i++) { const s = P.of[i]; if (!inn[i]) over[s]++; seen[s] += row[((i / w) | 0) * K + id[i]]; for (const k of [0, 2]) if (beside(i, k)) { const j = i + NEXT[k], t = P.of[j]; if (t === s) continue; const g = Math.sqrt(gap[id[i] * K + id[j]]); edge[s] += g; len[s]++; edge[t] += g; len[t]++; } }
    for (let s = 0; s < N; s++) hint[s] = !over[s] ? size[s] < 4 ? 0 : 2 * Math.min(1, edge[s] / (len[s] + 1e-9) / .3) * Math.max(0, 1 - seen[s] / size[s] / .08) : over[s] > 6 ? -5 * Math.min(1, Math.max(0, over[s] / size[s] - .4) / .2) : 0;
    let mine = Uint8Array.from(inn); const want = new Float32Array(n), sure = new Uint8Array(n); let first = true; const trim = turns => { for (let turn = 0; turn < turns; turn++) {
      const F = new Float32Array(K), pf = new Float32Array(K); let nf = 1e-9; for (let i = 0; i < n; i++) if (mine[i]) { const v = first ? Math.min(1, deep[i] / (most * .5)) : 1; F[id[i]] += v; nf += v; } first = false; for (let a = 0; a < K; a++) for (let c = 0; c < K; c++) pf[a] += alike[a * K + c] * F[c] / nf;
      for (let i = 0; i < n; i++) { const a = id[i]; want[i] = !inn[i] ? -1e4 : sure[i] ? 1e4 : 4 * (Math.log((pf[a] + 2e-4) / (.3 * all[a] + .7 * row[((i / w) | 0) * K + a] + 2e-4)) + hint[P.of[i]] + .25 * (1 + Math.log(Math.min(1, deep[i] / (most * .35)) + .05))) || 1e-3; }
      const got = cheapest(w, h, want, cost.slice()); let moved = 0; for (let i = 0; i < n; i++) { const v = got[i] === 1 ? 1 : 0; if (v !== mine[i]) { mine[i] = v; moved++; } } if (!moved) break;
    } }; trim(4);
    for (let round = 0; round < 3; round++) { // in one piece
      const c = pieces(mine, w, h); if (c.size.length < 2) break; const main = c.size.indexOf(Math.max(...c.size)), joins = new Set();
      c.size.forEach((large, k) => { if (k === main || large < 5) return; const far = new Map(), from = new Map(), todo = new Map(); let end = -1; for (let i = 0; i < n; i++) if (c.of[i] === k) for (let e = 0; e < 4; e++) { const j = i + NEXT[e]; if (beside(i, e) && inn[j] && !mine[j] && !over[P.of[j]]) todo.set(P.of[j], size[P.of[j]]); }
        while (todo.size && end < 0) { let s = -1, v = 1e9; for (const [a, d] of todo) if (d < v) { v = d; s = a; } todo.delete(s); if (far.has(s)) continue; far.set(s, v); if (v > 2.5 * large + 12 || v > .4 * c.size[main]) break;
          for (const i of P.list[s]) { for (let e = 0; e < 4 && end < 0; e++) if (beside(i, e)) { const j = i + NEXT[e], u = P.of[j]; if (c.of[j] === main) end = s; else if (!mine[j] && inn[j] && !over[u] && !far.has(u) && !(todo.get(u) <= v + size[u])) { todo.set(u, v + size[u]); from.set(u, s); } } if (end >= 0) break; } }
        for (let s = end; s >= 0; s = from.has(s) ? from.get(s) : -1) joins.add(s); });
      for (const s of joins) for (const i of P.list[s]) sure[i] = mine[i] = 1; const d = pieces(mine, w, h), top = d.size.indexOf(Math.max(...d.size)), cut = new Uint8Array(d.size.length); for (let i = 0; i < n; i++) if (mine[i]) for (let e = 0; e < 4; e++) if (beside(i, e) && !inn[i + NEXT[e]]) cut[d.of[i]] = 1;
      for (let i = 0; i < n; i++) if (mine[i] && d.of[i] !== top && cut[d.of[i]] && d.size[d.of[i]] < .2 * d.size[top]) mine[i] = 0; if (!joins.size) break; trim(2);
    }
    for (let round = 0; round < 3; round++) { // a patch whose colors speak for the thing and that touches it belongs to it, however long its outline is
      let some = false; for (let s = 0; s < N; s++) { let ins = 0, less = 0, v = 0, rim = 0, by = 0; if (size[s] < 4) continue; for (const i of P.list[s]) { if (inn[i]) { ins++; v += want[i]; if (!mine[i]) less++; } for (let e = 0; e < 4; e++) if (beside(i, e) && P.of[i + NEXT[e]] !== s) { rim++; if (mine[i + NEXT[e]]) by++; } } if (less < size[s] * .5 || ins < size[s] * .6 || v < ins || by < rim * .2) continue; for (const i of P.list[s]) if (inn[i]) mine[i] = 1; some = true; } if (!some) break;
    }
    mine = tidy(mine, w, h, want); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mine[y * w + x]) out[(y0 + y) * W + x0 + x] = 1; return out;
  }
  // What is behind the thing, as it is seen outside of the loop. all: how much of every color, counting what is seen at two of the four sides. row: the same for every height, seen to the left and to the right.
  function behind(id, K, alike, inn, w, h) {
    const side = new Float32Array(4 * K), sn = new Float32Array(4), LR = [new Float32Array(h * K), new Float32Array(h * K)], ln = [new Float32Array(h), new Float32Array(h)], [a0, b0, a1, b1] = boxOf(inn, w, h), mx = (a0 + a1) / 2, my = (b0 + b1) / 2, rx = (a1 - a0) / 2 + 1, ry = (b1 - b0) / 2 + 1;
    for (let y = 0; y < h; y++) { let a = -1, z = -1; for (let x = 0; x < w; x++) if (inn[y * w + x]) { if (a < 0) a = x; z = x; } for (let x = 0; x < w; x++) { const i = y * w + x; if (inn[i]) continue; const u = (x - mx) / rx, v = (y - my) / ry, k = Math.abs(u) > Math.abs(v) ? u < 0 ? 0 : 1 : v < 0 ? 2 : 3, l = a < 0 ? x < mx ? 0 : 1 : x < a ? 0 : x > z ? 1 : -1; side[k * K + id[i]]++; sn[k]++; if (l >= 0) { LR[l][y * K + id[i]]++; ln[l][y]++; } } }
    const soft = (q, wd) => { const d = .78, f = q.slice(), g = q.slice(); for (let i = wd; i < q.length; i++) f[i] += d * f[i - wd]; for (let i = q.length - wd - 1; i >= 0; i--) g[i] += d * g[i + wd]; return f.map((v, i) => v + g[i] - q[i]); }, S_ = LR.map(q => soft(q, K)), T_ = ln.map(q => soft(q, 1)), all = new Float32Array(K), row = new Float32Array(h * K), total = sn[0] + sn[1] + sn[2] + sn[3] + 1e-9, sides = [0, 1, 2, 3].filter(k => sn[k] > 20);
    for (let a = 0; a < K; a++) { const v = [0, 0, 0, 0], r = [new Float32Array(h), new Float32Array(h)]; for (let c = 0; c < K; c++) { const s = alike[a * K + c]; if (!s) continue; for (let k = 0; k < 4; k++) v[k] += s * side[k * K + c]; for (let y = 0; y < h; y++) { r[0][y] += s * S_[0][y * K + c]; r[1][y] += s * S_[1][y * K + c]; } }
      const by = sides.map(k => v[k] / sn[k]).sort((p, q) => q - p); all[a] = .8 * (by.length > 1 ? by[1] : by[0] || 0) + .2 * (v[0] + v[1] + v[2] + v[3]) / total; for (let y = 0; y < h; y++) { const p = T_[0][y] > 2 ? r[0][y] / T_[0][y] : -1, q = T_[1][y] > 2 ? r[1][y] / T_[1][y] : -1; row[y * K + a] = p < 0 ? q < 0 ? all[a] : q : q < 0 ? p : Math.min(p, q); } }
    return { all, row };
  }
  // Crumbs go and pinholes close: patches, and holes in the thing, that are tiny next to all of it. A hole through which one sees what is behind stays.
  function tidy(m, w, h, want) { const n = w * h; let all = 0; for (const v of m) all += v; const few = Math.max(3, all * .004), seen = new Uint8Array(n), o = m.slice(); for (let i = 0; i < n; i++) if (!seen[i]) { const v = m[i], l = [i]; seen[i] = 1; for (let k = 0; k < l.length; k++) { const j = l[k], x = j % w; for (const q of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) if (q >= 0 && q < n && !seen[q] && m[q] === v) { seen[q] = 1; l.push(q); } } if (l.length < few && (v || l.length < 3 || l.reduce((s, j) => s + want[j], 0) > -3 * l.length)) for (const j of l) o[j] = 1 - v; } return o; }

  /* ---------- what was behind it ---------- */
  const grow = (m, w, h, r = 1) => { const o = m.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) for (let v = Math.max(0, y - r); v <= Math.min(h - 1, y + r); v++) for (let u = Math.max(0, x - r); u <= Math.min(w - 1, x + r); u++) o[v * w + u] = 1; return o; };
  // Closes a hole: every pixel is a copy of one that is there, taken from where the surroundings look the same. Rather from the side than from above or below, because a street, a wall and a floor go on sideways.
  // From small to large: first a picture so small that the hole is only a few pixels wide, then twice as large, and so on. (Wexler, Shechtman and Irani; the search is PatchMatch.) → pixels, or null when there is nothing to copy from
  function close(px, W, H, hole) {
    const b = boxOf(hole, W, H); if (!b) return px.slice(); const bw = b[2] - b[0] + 1, bh = b[3] - b[1] + 1, mx = Math.max(200, bw * 3), my = Math.max(36, Math.round(bh * .6)), x0 = Math.max(0, b[0] - mx), y0 = Math.max(0, b[1] - my), w0 = Math.min(W, b[2] + 1 + mx) - x0, h0 = Math.min(H, b[3] + 1 + my) - y0, part = new Uint32Array(w0 * h0), m0 = new Uint8Array(w0 * h0);
    for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) { const i = (y0 + y) * W + x0 + x; part[y * w0 + x] = px[i]; m0[y * w0 + x] = hole[i] ? 1 : 0; } let s = 48271; const rnd = n => { s = s * 48271 % 2147483647; return s % n; }, R_ = 3;
    const { id, at } = indexed(part), top = { w: w0, h: h0, m: m0, c: new Float32Array(w0 * h0 * 3) }; for (let i = 0; i < id.length; i++) { top.c[i * 3] = at[id[i] * 3]; top.c[i * 3 + 1] = at[id[i] * 3 + 1] * 1.6; top.c[i * 3 + 2] = at[id[i] * 3 + 2] * 1.6; }
    const measure = q => { q.d = depth(q.m, q.w, q.h, 1); let v = 0; for (let i = 0; i < q.d.length; i++) if (q.m[i] && q.d[i] < 1e5 && q.d[i] > v) v = q.d[i]; return v; }, lv = [top];
    while (measure(lv.at(-1)) > R_ + 1 && lv.at(-1).w > 40 && lv.at(-1).h > 24 && lv.length < 6) { const a = lv.at(-1), w = a.w >> 1, h = a.h >> 1, q = { w, h, m: new Uint8Array(w * h), c: new Float32Array(w * h * 3) }; for (let i = 0; i < w * h; i++) { const x = i % w, y = (i - x) / w; let n = 0; for (let k = 0; k < 4; k++) { const j = (y * 2 + (k >> 1)) * a.w + x * 2 + (k & 1); if (!a.m[j]) { n++; for (let e = 0; e < 3; e++) q.c[i * 3 + e] += a.c[j * 3 + e]; } } if (n < 4) q.m[i] = 1; if (n) for (let e = 0; e < 3; e++) q.c[i * 3 + e] /= n; } lv.push(q); }
    let below = null; for (let z = lv.length - 1; z >= 0; z--) { const { w, h, m, c, d } = lv[z], n = w * h, list = [], near = grow(m, w, h, R_), fx = new Int32Array(n), fy = new Int32Array(n), cost = new Float32Array(n), sure = new Float32Array(n), ok = new Uint8Array(n); for (let i = 0; i < n; i++) { if (near[i]) list.push(i); sure[i] = m[i] ? 1.35 ** -Math.min(30, d[i]) : 1; }
      for (let y = R_; y < h - R_; y++) for (let x = R_; x < w - R_; x++) if (!near[y * w + x]) ok[y * w + x] = 1; const first = ok.indexOf(1); if (first < 0) { if (z) { lv.length = z; continue; } return null; }
      const good = (x, y) => x >= 0 && y >= 0 && x < w && y < h && ok[y * w + x] === 1, some = (x, y) => { for (let t = 0; t < 300; t++) { const r = Math.max(8, t), u = x + rnd(2 * r + 1) - r, v = y + (t < 60 ? 0 : t < 160 ? rnd(9) - 4 : rnd(2 * r + 1) - r); if (good(u, v)) return v * w + u; } return first; };
      if (!below) { for (const i of list) { const k = some(i % w, Math.floor(i / w)); fx[i] = k % w; fy[i] = Math.floor(k / w); } // the first guess is what stands left and right of the hole
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { let l = x, r = x; while (l >= 0 && m[y * w + l]) l--; while (r < w && m[y * w + r]) r++; const hasL = l >= 0, hasR = r < w, t = hasL && hasR ? (x - l) / (r - l) : hasL ? 0 : 1; if (hasL || hasR) for (let e = 0; e < 3; e++) c[(y * w + x) * 3 + e] = (hasL ? c[(y * w + l) * 3 + e] * (1 - t) : 0) + (hasR ? c[(y * w + r) * 3 + e] * t : 0); }
      } else { for (const i of list) { const x = i % w, y = (i - x) / w, a = Math.min(below.h - 1, y >> 1) * below.w + Math.min(below.w - 1, x >> 1); let u = below.fx[a] * 2 + (x & 1), v = below.fy[a] * 2 + (y & 1); if (!good(u, v)) { const k = some(x, y); u = k % w; v = Math.floor(k / w); } fx[i] = u; fy[i] = v; } for (let i = 0; i < n; i++) if (m[i]) for (let e = 0; e < 3; e++) c[i * 3 + e] = c[(fy[i] * w + fx[i]) * 3 + e]; }
      const differ = (x, y, u, v, most) => { const y1 = Math.max(-R_, -y), y2 = Math.min(R_, h - 1 - y), a1 = Math.max(-R_, -x), a2 = Math.min(R_, w - 1 - x); let sum = 0, ws = 0; const up = Math.abs(v - y) * (1 << z) * .0006 + Math.abs(u - x) * (1 << z) * .000006; for (let a = y1; a <= y2; a++) { let i = (y + a) * w + x + a1, k = (v + a) * w + u + a1; for (let q = a1; q <= a2; q++, i++, k++) { const e = c[i * 3] - c[k * 3], f = c[i * 3 + 1] - c[k * 3 + 1], g = c[i * 3 + 2] - c[k * 3 + 2], t = sure[i]; sum += t * (e * e + f * f + g * g); ws += t; } } return sum / ws + up; };
      for (let turn = 0, turns = z ? 5 : 3; turn < turns; turn++) { for (const i of list) { const x = i % w; cost[i] = differ(x, (i - x) / w, fx[i], fy[i]); }
        for (let pass = 0; pass < 3; pass++) { const back = pass & 1, e = back ? 1 : -1; for (let q = 0; q < list.length; q++) { const i = list[back ? list.length - 1 - q : q], x = i % w, y = (i - x) / w; let best = cost[i], bx = fx[i], by = fy[i]; const attempt = (u, v) => { if ((u === bx && v === by) || !good(u, v)) return; const k = differ(x, y, u, v); if (k < best) { best = k; bx = u; by = v; } };
          if (x + e >= 0 && x + e < w && near[i + e]) attempt(fx[i + e] - e, fy[i + e]); if (y + e >= 0 && y + e < h && near[i + e * w]) attempt(fx[i + e * w], fy[i + e * w] - e); for (let r = Math.max(w >> 1, 8); r >= 1; r >>= 1) { const v = Math.max(1, r >> 3); attempt(bx + rnd(2 * r + 1) - r, by + rnd(2 * v + 1) - v); } attempt(bx, y); cost[i] = best; fx[i] = bx; fy[i] = by; } }
        const next = new Float32Array(n * 3); let moved = 0; for (const i of list) { if (!m[i]) continue; const x = i % w, y = (i - x) / w; let a = 0, f = 0, g = 0, ws = 0; for (let p = Math.max(-R_, -y); p <= Math.min(R_, h - 1 - y); p++) for (let q = Math.max(-R_, -x); q <= Math.min(R_, w - 1 - x); q++) { const j = i + p * w + q, k = (fy[j] - p) * w + fx[j] - q, t = sure[j] * Math.exp(-cost[j] / .004); a += t * c[k * 3]; f += t * c[k * 3 + 1]; g += t * c[k * 3 + 2]; ws += t; } const k = (fy[i] * w + fx[i]) * 3; next[i * 3] = ws > 1e-12 ? a / ws : c[k]; next[i * 3 + 1] = ws > 1e-12 ? f / ws : c[k + 1]; next[i * 3 + 2] = ws > 1e-12 ? g / ws : c[k + 2]; }
        for (const i of list) if (m[i]) for (let e = 0; e < 3; e++) { moved += Math.abs(next[i * 3 + e] - c[i * 3 + e]); c[i * 3 + e] = next[i * 3 + e]; } if (moved / list.length < .002) break; }
      below = { fx, fy, w, h, near };
    }
    // in the end not the mixture, but of the pixels that were mixed the one that is nearest to it
    const out = px.slice(), { c, m } = top, w = w0, h = h0; for (let i = 0; i < w * h; i++) { if (!m[i]) continue; const x = i % w, y = (i - x) / w; let best = 1e9, k0 = below.fy[i] * w + below.fx[i]; for (let p = Math.max(-R_, -y); p <= Math.min(R_, h - 1 - y); p++) for (let q = Math.max(-R_, -x); q <= Math.min(R_, w - 1 - x); q++) { const j = i + p * w + q, k = (below.fy[j] - p) * w + below.fx[j] - q, e = Math.hypot(c[i * 3] - c[k * 3], c[i * 3 + 1] - c[k * 3 + 1], c[i * 3 + 2] - c[k * 3 + 2]) + (Math.abs(p) + Math.abs(q)) * .002; if (e < best) { best = e; k0 = k; } } out[(y0 + y) * W + x0 + x] = part[k0]; }
    return out;
  }
  return { grid, fits, cells, colors, paint, around, close, grow, boxOf };
})();
