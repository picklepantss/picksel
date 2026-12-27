'use strict';
/* Picksel — Motion: small movements made from one picture. Whole pixels move; nothing is blurred and no color is added.
   A movement is a list of [milliseconds, step, step…]. The result is a map from every new pixel to an old one,
   so all layers of a drawing move alike and stay separate. */

// What the drawing is made of: where it stands, how tall it is, where legs would begin and where they part.
function bodyOf(arr, W, H) {
  const [x, y, w, hh] = opaqueBox(arr, W, H), n = Math.max(1, Math.round(hh * .3)), hip = y + hh - n; let sum = 0, k = 0;
  for (let j = hip; j < y + hh; j++) for (let i = x; i < x + w; i++) if (arr[j * W + i] >>> 24) { sum += i; k++; }
  return { arr, W, H, x, y, w, h: hh, hip, n, split: k ? Math.round(sum / k + .5) : x + (w >> 1), tall: hh > w * 1.1 };
}
const inkAt = (b, m, i) => m[i] >= 0 && b.arr[m[i]] >>> 24;
function mapBox(b, m) { let x0 = b.W, y0 = b.H, x1 = -1, y1 = -1; for (let i = 0; i < m.length; i++) if (inkAt(b, m, i)) { const x = i % b.W, y = (i / b.W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : [x0, y0, x1, y1]; }
const remap = (b, m, fn) => { const o = new Int32Array(m.length).fill(-1); for (let y = 0, i = 0; y < b.H; y++) for (let x = 0; x < b.W; x++, i++) { const q = fn(x, y); if (q && q[0] >= 0 && q[1] >= 0 && q[0] < b.W && q[1] < b.H) o[i] = m[q[1] * b.W + q[0]]; } return o; };

/* ---------- steps ---------- */
const STEPS = {
  // The whole thing goes up, as far as there is room.
  lift(b, m, n) { const q = mapBox(b, m); if (!q) return m; n = Math.min(n, q[1]); return n > 0 ? remap(b, m, (x, y) => [x, y + n]) : m; },
  slide(b, m, n) { const q = mapBox(b, m); if (!q) return m; n = clamp(n, -q[0], b.W - 1 - q[2]); return n ? remap(b, m, (x, y) => [x - n, y]) : m; },
  // Taller or flatter, with the feet on the ground. The rows that go are the ones nobody misses: those most like the next.
  rows(b, m, n, lo = .15, hi = .92) {
    let q = mapBox(b, m); if (!q || !n) return m; if (n > 0) n = Math.min(n, q[1]); const used = new Set();
    for (let t = Math.abs(n); t-- > 0;) {
      q = mapBox(b, m); const [x0, y0, x1, y1] = q, hh = y1 - y0 + 1; if (n < 0 && hh < 3) break; let best = 1e9, at = y0;
      for (let y = y0 + Math.floor(hh * lo); y < Math.min(y1, y0 + Math.ceil(hh * hi)); y++) { let d = used.has(y1 - y) ? 60 : 0; for (let x = x0; x <= x1; x++) d += unlike(b, m[y * b.W + x], m[(y + 1) * b.W + x]); if (d <= best) { best = d; at = y; } }
      used.add(y1 - at); m = n < 0 ? remap(b, m, (x, y) => [x, y <= at ? y - 1 : y]) : remap(b, m, (x, y) => [x, y < at ? y + 1 : y]);
    }
    return m;
  },
  // Wider or thinner around the middle.
  cols(b, m, n) {
    for (let t = Math.abs(n); t-- > 0;) {
      const q = mapBox(b, m); if (!q) return m; const [x0, y0, x1, y1] = q; if (n < 0 && x1 - x0 < 3) break; const right = t % 2 === 0; if (n > 0 && (right ? x1 >= b.W - 1 : x0 <= 0)) continue; let best = 1e9, at = (x0 + x1) >> 1; const mid = (x0 + x1) / 2;
      for (let x = x0 + 1; x < x1 - 1; x++) if (right ? x >= mid - 1 : x <= mid) { let d = Math.abs(x - mid) * .4; for (let y = y0; y <= y1; y++) d += unlike(b, m[y * b.W + x], m[y * b.W + x + 1]); if (d < best) { best = d; at = x; } }
      m = right ? remap(b, m, (x, y) => [x > at ? (n < 0 ? x + 1 : x - 1) : x, y]) : remap(b, m, (x, y) => [x <= at ? (n < 0 ? x - 1 : x + 1) : x, y]);
    }
    return m;
  },
  // The top goes forward (to the right), the feet stay. Without room in front the feet go back instead. Rows shift where it cuts through the least.
  lean(b, m, n) {
    const q = mapBox(b, m); if (!q || !n) return m; const [x0, y0, x1, y1] = q, hh = Math.max(1, y1 - y0), s = Math.sign(n), ends = []; for (let y = y0; y <= y1; y++) { let a = b.W, z = -1; for (let x = x0; x <= x1; x++) if (inkAt(b, m, y * b.W + x)) { if (a > x) a = x; z = x; } ends.push([a, z]); }
    const plan = k => { // how far each row goes: from k at the top to 0 at the feet
      const cut = [], near = Math.max(1, Math.round(hh / (k + 1) * .45)); for (let c = 1; c <= k; c++) { const want = y1 - Math.round(hh * (c - .5) / k); let best = 1e9, at = want; for (let y = Math.max(y0 + 1, want - near); y <= Math.min(y1, want + near); y++) { let d = Math.abs(y - want) * 1.5; for (let x = x0; x <= x1; x++) { const under = m[y * b.W + x]; d += Math.max(0, unlike(b, x - s >= 0 && x - s < b.W ? m[(y - 1) * b.W + x - s] : -1, under) - unlike(b, m[(y - 1) * b.W + x], under)); } if (d < best) { best = d; at = y; } } cut.push(at); }
      return ends.map((_, i) => cut.filter(y => y0 + i < y).length);
    };
    for (let k = Math.abs(n); k > 0; k--) { const by = plan(k); for (let back = 0; back <= k; back++) if (ends.every(([a, z], i) => z < 0 || (a + s * (by[i] - back) >= 0 && z + s * (by[i] - back) < b.W))) return remap(b, m, (x, y) => [x - s * ((by[clamp(y - y0, 0, hh)] ?? 0) - back), y]); } return m;
  },
  // Two legs: each goes sideways (more at the foot than at the hip) or is pulled up behind the body.
  legs(b, m, [ldx, lup], [rdx, rup], drop = 0) {
    const o = new Int32Array(m.length).fill(-1), { W, H, hip, n, split } = b; for (let y = 0; y < hip; y++) for (let x = 0; x < W; x++) if (inkAt(b, m, y * W + x) && y + drop < H) o[(y + drop) * W + x] = m[y * W + x];
    const put = (dx, up, side) => { for (let y = hip; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!inkAt(b, m, i) || (x < split) !== side) continue; const X = x + Math.round(dx * Math.min(1, (y - hip + 1) / n)), Y = y - up; if (X < 0 || X >= W || Y < 0) continue; const j = Y * W + X; if (!inkAt(b, o, j)) o[j] = m[i]; } };
    if (lup > rup) { put(rdx, rup, false); put(ldx, lup, true); } else { put(ldx, lup, true); put(rdx, rup, false); } return o;
  },
  // Like a coin: thinner, then its back.
  turn(b, m, k) { const q = mapBox(b, m); if (!q) return m; const c = (q[0] + q[2]) / 2, half = (q[2] - q[0] + 1) / 2; return remap(b, m, (x, y) => { const d = (x - c) / (Math.abs(k) || .01); return Math.abs(d) <= half - .5 + .01 ? [Math.round(c + (k < 0 ? -d : d)), y] : Math.abs(k) * half < 1 && Math.abs(x - c) <= .5 ? [Math.round(c), y] : null; }); },
  // Quarter turns, exact to the pixel, standing on the same ground.
  roll(b, m, k) { const q = mapBox(b, m); if (!q || !k) return m; const [x0, y0, x1, y1] = q, w = x1 - x0 + 1, hh = y1 - y0 + 1, nw = k % 2 ? hh : w, nh = k % 2 ? w : hh, X = clamp(Math.round((x0 + x1 + 1 - nw) / 2), 0, Math.max(0, b.W - nw)), Y = Math.max(0, y1 + 1 - nh); return remap(b, m, (x, y) => { const u = x - X, v = y - Y; if (u < 0 || v < 0 || u >= nw || v >= nh) return null; return k === 1 ? [x0 + v, y1 - u] : k === 2 ? [x1 - u, y1 - v] : [x1 - v, y0 + u]; }); },
  // Cloth in the wind: a wave runs through it, stronger the farther from where it is held.
  wave(b, m, n, t, flat) { const q = mapBox(b, m); if (!q) return m; const [x0, y0, x1, y1] = q, w = Math.max(1, x1 - x0), hh = Math.max(1, y1 - y0); return flat ? remap(b, m, (x, y) => [x, y - Math.round(n * Math.sin((x - x0) / Math.max(5, w * .55) * 6.283 / 1.6 - t * 6.283) * clamp((x - x0) / w * 1.4, 0, 1))]) : remap(b, m, (x, y) => [x - Math.round(n * Math.sin((y1 - y) / Math.max(5, hh * .6) * 6.283 / 1.6 - t * 6.283) * clamp((y1 - y) / hh * 1.4, 0, 1)), y]); },
  // Wings: the middle stays, the tips go up (or down).
  bend(b, m, n) { const q = mapBox(b, m); if (!q) return m; const c = (q[0] + q[2]) / 2, half = Math.max(1, (q[2] - q[0]) / 2); return remap(b, m, (x, y) => [x, y + Math.round(n * Math.min(1, Math.abs(x - c) / half))]); },
  // Goes up and out of its own frame, like a gate into the wall.
  out(b, m, k) { const n = Math.round(b.h * k); return remap(b, m, (x, y) => [x, y + n]); },
  // Falls apart into fewer and fewer pixels.
  dust(b, m, k) { const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; return remap(b, m, (x, y) => B4[(y & 3) * 4 + (x & 3)] / 16 >= k ? [x, y] : null); },
};
const unlike = (b, i, j) => { const p = i < 0 ? 0 : b.arr[i], q = j < 0 ? 0 : b.arr[j]; if (p === q) return 0; if (!(p >>> 24) !== !(q >>> 24)) return 9; return 1 + (Math.abs((p & 255) - (q & 255)) + Math.abs((p >> 8 & 255) - (q >> 8 & 255)) + Math.abs((p >> 16 & 255) - (q >> 16 & 255))) / 90; };

/* ---------- movements ----------
   b: the body, n: how far in pixels. */
const third = b => Math.max(1, Math.round(b.h * .3)), footUp = (b, n) => Math.max(1, Math.min(b.n - 1, n));
const legsOf = (b, ...a) => b.tall ? ['legs', ...a] : null; // a blob has none
const MOTIONS = {
  breathe: ['Breathes', (b, n) => [[560], [420, ['rows', -n, .4, .85]]]],
  walk: ['Walks', (b, n, front) => { const s = n + (b.h >= 14 ? 1 : 0), u = footUp(b, n); return front === 1 ? [[110], [130, ['legs', [0, footUp(b, n + 1)], [0, 0], 1]], [110], [130, ['legs', [0, 0], [0, footUp(b, n + 1)], 1]]] : front ? [[110], [110, ['legs', [-s, 0], [s, 0], 1]], [110, ['legs', [0, u], [0, 0]]], [110, ['legs', [-s, 0], [s, 0], 1]]] : [[100, ['legs', [-s, 0], [s, 0], 1]], [90, ['legs', [0, u], [0, 0]]], [100, ['legs', [-s, 0], [s, 0], 1]], [90, ['legs', [0, 0], [0, u]]]]; }],
  hop: ['Hops', (b, n) => [[130, ['rows', -n - 1], ['cols', n]], [90], [150, ['rows', n], ['cols', -n], ['lift', n + 1]], [90]]],
  sway: ['Sways', (b, n) => [[260], [220, ['lean', n]], [260], [220, ['lean', -n]]]],
  float: ['Floats', (b, n) => [[180], [140, ['lift', n]], [180, ['lift', n + 1]], [140, ['lift', n]]]],
  flap: ['Flaps', (b, n) => [[90, ['bend', n + 1]], [70], [90, ['bend', -n - 1], ['lift', n]], [70]]],
  wave: ['Waves', (b, n) => [0, .25, .5, .75].map(t => [130, ['wave', n, t, b.w > b.h * .9]])],
  spin: ['Spins', () => [1, .7, .25, -.7, -1, -.7, .25, .7].map(k => [90, ['turn', k]])],
  roll: ['Rolls', () => [0, 1, 2, 3].map(k => [90, ['roll', k]])],
  pulse: ['Beats', (b, n) => [[380], [120, ['rows', n], ['cols', n]], [160], [120, ['rows', -n], ['cols', -n]]]],
  shake: ['Shakes', (b, n) => [[50, ['slide', n]], [50, ['slide', -n]], [50, ['slide', n]], [50, ['slide', -n]]]],
  leap: ['Leaps', (b, n) => [[120, legsOf(b, [-1, 0], [1, footUp(b, n + 1)]), ['rows', b.tall ? n : n + 1], ['cols', b.tall ? 0 : -n], ['lean', b.tall ? n : 0]]]],
  drop: ['Drops', (b, n) => [[120, legsOf(b, [-n - 1, footUp(b, n)], [n + 1, 0]), ['rows', b.tall ? 0 : n]]]],
  climb: ['Climbs', (b, n) => [[150, ['legs', [0, footUp(b, n + 1)], [0, 0]], ['lean', n]], [150, ['legs', [0, 0], [0, footUp(b, n + 1)]], ['lean', -n]]]],
  paddle: ['Paddles', (b, n) => [[160, legsOf(b, [-n - 1, 0], [-1, footUp(b, n)]), ['lean', n + 1]], [120, ['lean', n], b.tall ? null : ['rows', -n]], [160, legsOf(b, [-n - 1, footUp(b, n)], [n, 0]), ['lean', n + 1], b.tall ? null : ['cols', n]], [120, ['lean', n]]]],
  cling: ['Holds on', (b, n) => [[120, legsOf(b, [n, 0], [n, footUp(b, n + 1)]), ['lean', -n]]]],
  shove: ['Shoves', (b, n) => MOTIONS.walk[1](b, n).map(f => [f[0] + 40, ...f.slice(1), ['lean', n + 1]])],
  strike: ['Strikes', (b, n) => [[70, ['lean', -n]], [130, legsOf(b, [-n - 1, 0], [n + 1, 0]), ['lean', n + 1], ['slide', b.tall ? 0 : n]], [90, ['lean', n]]]],
  rush: ['Rushes', (b, n) => [[120, legsOf(b, [-n - 2, footUp(b, n)], [n, 0]), ['rows', -n], ['cols', b.tall ? 0 : n], ['lean', n + 2]]]],
  flinch: ['Flinches', (b, n) => [[120, legsOf(b, [0, 0], [n + 1, footUp(b, n)]), ['rows', -n], ['lean', -n - 1]]]],
  flat: ['Sinks down', (b, n) => [[90, ['lean', -n]], [90, ['rows', -third(b)], ['cols', n]], [90, ['rows', -third(b) * 2], ['cols', n + 1]], [300, ['rows', -Math.max(1, b.h - 3)], ['cols', n + 1]]]],
  dust: ['Falls apart', () => [0, .25, .5, .75, .94].map((k, i) => [i ? 80 : 60, ['dust', k], ['lift', i]])],
  raise: ['Goes up', () => [.25, .5, .75, .9].map(k => [90, ['out', k]])],
  boing: ['Springs', (b, n) => [[60, ['rows', -n - 1]], [90, ['rows', n + 2]], [80]]],
  press: ['Goes down', (b, n) => [[100, ['rows', -Math.max(n + 1, Math.round(b.h * .4))]]]],
};
const reachOf = b => clamp(Math.round(b.h / 16), 1, 4); // how far by itself: a pixel for small things, more for big ones
const ROOMY = new Set(['float', 'sway', 'shake', 'wave', 'flap']); // these move the whole thing, so they may ask for a bigger canvas

// The pictures of a movement: [[ms, map], …]. Nothing to see (no room, or all alike) gives null.
function motionFrames(id, b, n = reachOf(b), front = 0) { // front: 0 seen from the side, 1 from the front or back, 2 sideways but from above; those two begin standing, since that picture also shows when it stops
  const base = Int32Array.from({ length: b.W * b.H }, (_, i) => i), list = MOTIONS[id][1](b, n, front).map(([ms, ...steps]) => [ms, steps.filter(Boolean).reduce((m, [k, ...a]) => STEPS[k](b, m, ...a), base)]);
  const same = m => { for (let i = 0; i < m.length; i++) if ((m[i] < 0 ? 0 : b.arr[m[i]]) !== b.arr[i]) return false; return true; }; return list.every(f => same(f[1])) ? null : list;
}
// How much bigger the canvas has to be for it: [left, top, right, bottom].
function motionRoom(id, b, n = reachOf(b)) {
  if (!ROOMY.has(id)) return [0, 0, 0, 0]; const p = n * 2 + 2, W = b.W + p * 2, H = b.H + p * 2, arr = new Uint32Array(W * H); for (let y = 0; y < b.H; y++) for (let x = 0; x < b.W; x++) arr[(y + p) * W + x + p] = b.arr[y * b.W + x];
  const big = bodyOf(arr, W, H), out = [0, 0, 0, 0]; for (const [, m] of motionFrames(id, big, n) || []) { const q = mapBox(big, m); if (q) { out[0] = Math.max(out[0], p - q[0]); out[1] = Math.max(out[1], p - q[1]); out[2] = Math.max(out[2], q[2] - p - b.W + 1); out[3] = Math.max(out[3], q[3] - p - b.H + 1); } } return out;
}
const movePixels = (px, map) => { const o = new Uint32Array(px.length); for (let i = 0; i < o.length; i++) if (map[i] >= 0) o[i] = px[map[i]]; return o; };
