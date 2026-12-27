'use strict';
/* Picksel — Board: where detailed things are drawn, by the scene tools as well as by a script.
   A pixel here is a material and how bright it is, not yet a color. Shadow, dirt and light only move the brightness, so
   everything stays of one piece, and a whole street needs few colors: shadows lean to violet, light leans to cream. */

const SHADE = [.1, .2, .31, .43, .56, .7, .84], GLOW = [.14, .3, .48, .68, .88], DEEP = 7; // how far each step goes, and where the material's own color sits in its ramp
const mixed = (a, b, t) => pack(Math.round(R(a) + (R(b) - R(a)) * t), Math.round(G(a) + (G(b) - G(a)) * t), Math.round(B(a) + (B(b) - B(a)) * t));
// A color, or a list of colors from dark to light where the light should not simply get paler, like leaves: → its 13 steps.
const rampOf = (() => {
  const known = new Map(), dark = pack(42, 34, 56), pale = pack(255, 241, 208);
  return c => {
    const k = String(c); let r = known.get(k); if (r) return r;
    if (Array.isArray(c)) { const l = c.map(q => typeof q === 'string' ? fromHex(q) : q), m = (l.length - 1) >> 1, at = v => { const i = clamp(v, 0, l.length - 1), a = Math.floor(i), b = Math.min(l.length - 1, a + 1); return i === a ? l[a] : mixed(l[a], l[b], i - a); }; r = Array.from({ length: 13 }, (_, i) => at(m + (i - DEEP) * (l.length > 7 ? 1 : .75) | 0)); }
    else { const base = (typeof c === 'string' ? fromHex(c) : c) | 0xFF000000; r = Array.from({ length: 13 }, (_, i) => i === DEEP ? base >>> 0 : i < DEEP ? mixed(base, dark, SHADE[DEEP - 1 - i]) : mixed(base, pale, GLOW[i - DEEP - 1])); }
    known.set(k, r); return r;
  };
})();
// Chance that comes out the same every time.
const dice = (seed = 1) => { let s = seed >>> 0 || 1; const next = () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; next.int = (a, b) => a + Math.floor(next() * (b - a + 1)); next.one = l => l[Math.floor(next() * l.length)]; next.yes = p => next() < p; return next; };
const speck = (x, y, s = 0) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };

class Board {
  constructor(w, hh) { this.w = w = Math.max(1, Math.round(w)); this.h = hh = Math.max(1, Math.round(hh)); this.ink = new Uint16Array(w * hh); this.tone = new Int8Array(w * hh); this.inks = [null]; this.names = new Map(); this.only = null; this.box = [w, hh, 0, 0]; } // box: where anything has been drawn so far
  color(c) { const k = String(c); let i = this.names.get(k); if (!i) { i = this.inks.length; this.inks.push(rampOf(c)); this.names.set(k, i); } return i; }
  // What to paint with: a color, [color, step], or a function of the place that gives a step (or null for nothing).
  set(x, y, c, t = 0) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (this.only && !this.only[i]) return; if (typeof t === 'function') { t = t(x, y); if (t == null) return; } this.ink[i] = c; this.tone[i] = clamp(t, -DEEP, 5); const q = this.box; if (x < q[0]) q[0] = x; if (x >= q[2]) q[2] = x + 1; if (y < q[1]) q[1] = y; if (y >= q[3]) q[3] = y + 1; }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.ink[y * this.w + x] > 0; }
  rect(x, y, w, hh, c, t = 0) { const i = this.color(c); for (let v = Math.round(y); v < Math.round(y + hh); v++) for (let u = Math.round(x); u < Math.round(x + w); u++) this.set(u, v, i, t); return this; }
  line(x0, y0, x1, y1, c, t = 0) { const i = this.color(c), n = Math.max(1, Math.abs(Math.round(x1) - Math.round(x0)), Math.abs(Math.round(y1) - Math.round(y0))); for (let k = 0; k <= n; k++) this.set(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), i, t); return this; }
  poly(pts, c, t = 0) { // every pixel whose middle lies inside
    const i = this.color(c); let a = 1 / 0, b = -1 / 0; for (const p of pts) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
    for (let y = Math.max(0, Math.floor(a)); y < Math.min(this.h, Math.ceil(b)); y++) { const cut = [], Y = y + .5; for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length]; if ((p[1] <= Y) !== (q[1] <= Y)) cut.push(p[0] + (Y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); } cut.sort((m, n) => m - n); for (let k = 0; k + 1 < cut.length; k += 2) for (let x = Math.ceil(cut[k] - .5); x < cut[k + 1] - .5 + 1e-6; x++) this.set(x, y, i, t); } return this;
  }
  oval(cx, cy, rx, ry, c, t = 0) { const i = this.color(c); for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) this.set(x, y, i, t); return this; }
  // A stroke that may get thinner or thicker on its way: [x, y, width].
  stroke(pts, c, t = 0) {
    const i = this.color(c); for (let k = 0; k < pts.length - 1 || k === 0; k++) { const [ax, ay, aw = 1] = pts[k], [bx, by, bw = aw] = pts[Math.min(k + 1, pts.length - 1)], len = Math.hypot(bx - ax, by - ay) || 1e-6, m = Math.max(aw, bw) / 2 + 1; for (let y = Math.floor(Math.min(ay, by) - m); y <= Math.max(ay, by) + m; y++) for (let x = Math.floor(Math.min(ax, bx) - m); x <= Math.max(ax, bx) + m; x++) { const q = clamp(((x + .5 - ax) * (bx - ax) + (y + .5 - ay) * (by - ay)) / len / len, 0, 1), d = Math.hypot(x + .5 - ax - (bx - ax) * q, y + .5 - ay - (by - ay) * q); if (d <= (aw + (bw - aw) * q) / 2) this.set(x, y, i, t); } } return this;
  }
  // Pixels as they are written down: one letter each, and what every letter stands for ({ a: '#fff', b: ['#fff', -2] }); a dot or a space is nothing.
  grid(x, y, rows, key, flip) { rows.forEach((r, j) => { const l = [...r]; l.forEach((ch, i) => { const k = key[ch]; if (!k) return; const [c, t = 0] = Array.isArray(k) && (k.length === 1 || typeof k[1] === 'number') ? k : [k]; this.set(Math.round(x) + (flip ? l.length - 1 - i : i), Math.round(y) + j, this.color(c), t); }); }); return this; }
  // Brighter or darker, whatever is there: a step, or a function of the place.
  shift(x, y, w, hh, t) { for (let v = Math.max(0, Math.round(y)); v < Math.min(this.h, Math.round(y + hh)); v++) for (let u = Math.max(0, Math.round(x)); u < Math.min(this.w, Math.round(x + w)); u++) { const i = v * this.w + u; if (!this.ink[i] || (this.only && !this.only[i])) continue; const d = typeof t === 'function' ? t(u, v) : t; if (d) this.tone[i] = clamp(this.tone[i] + d, -DEEP, 5); } return this; }
  // Everything drawn inside fn stays within what is already there (or within a mask).
  within(mask, fn) { const was = this.only, m = mask || this.mask(); this.only = was ? m.map((v, i) => v && was[i] ? 1 : 0) : m; try { fn(this); } finally { this.only = was; } return this; }
  mask(fn) { const q = fn ? new Board(this.w, this.h) : this; if (fn) fn(q); const m = new Uint8Array(this.w * this.h), [a, b, c, d] = q.box; for (let y = b; y < d; y++) for (let i = y * this.w + a, e = y * this.w + c; i < e; i++) if (q.ink[i]) m[i] = 1; return m; }
  // A line around what is there: outside of it, or on its own last pixels.
  edge(c, t = 0, { inside = false, round = false, sides = 'lrud' } = {}) { const i = this.color(c), { w, h: hh } = this, [ax, ay, bx, by] = this.box, hit = [], full = (x, y) => this.has(x, y); for (let y = Math.max(0, ay - 1); y < Math.min(hh, by + 1); y++) for (let x = Math.max(0, ax - 1); x < Math.min(w, bx + 1); x++) { if (full(x, y) !== inside) continue; const f = (a, b) => inside ? !full(x + a, y + b) : full(x + a, y + b); if ((sides.includes('l') && f(inside ? -1 : 1, 0)) || (sides.includes('r') && f(inside ? 1 : -1, 0)) || (sides.includes('u') && f(0, inside ? -1 : 1)) || (sides.includes('d') && f(0, inside ? 1 : -1)) || (round && !inside && (f(1, 1) || f(-1, 1) || f(1, -1) || f(-1, -1)))) hit.push(x, y); } for (let k = 0; k < hit.length; k += 2) this.set(hit[k], hit[k + 1], i, t); return this; }
  stamp(b, x = 0, y = 0, { flip = false, under = false, dim = 0 } = {}) { x = Math.round(x); y = Math.round(y); const map = b.inks.map((r, i) => { if (!i) return 0; let k = this.inks.indexOf(r); if (k < 0) { k = this.inks.length; this.inks.push(r); } return k; }), [ax, ay, bx, by] = b.box; for (let v = ay; v < by; v++) for (let u = flip ? b.w - bx : ax, e = flip ? b.w - ax : bx; u < e; u++) { const i = v * b.w + (flip ? b.w - 1 - u : u); if (!b.ink[i] || (under && this.has(x + u, y + v))) continue; this.set(x + u, y + v, map[b.ink[i]], clamp(b.tone[i] + dim, -DEEP, 5)); } return this; }
  // Only the part that is drawn on, or the part [x, y, w, h].
  cut([x, y, w, hh] = [this.box[0], this.box[1], this.box[2] - this.box[0], this.box[3] - this.box[1]]) { const q = new Board(w, hh); q.stamp(this, -x, -y); return q; }
  turn(cx) { return new Board(this.w, this.h).stamp(this, 2 * cx - this.w + 1, 0, { flip: true }); } // mirrored around this column
  pixels(out = new Uint32Array(this.w * this.h)) { for (let i = 0; i < out.length; i++) if (this.ink[i]) out[i] = this.inks[this.ink[i]][this.tone[i] + DEEP]; return out; }
}

/* ---------- surfaces: how old, dirty or rough something is ---------- */
const Wear = {
  // Plaster and concrete: patches where the paint has faded, a few cracks, rain marks below edges and dirt near the ground.
  wall(b, x, y, w, hh, { seed = 1, patches = 1, cracks = 1, rain = 1, dirt = 1, size = 1 } = {}) {
    const q = dice(seed); x = Math.round(x); y = Math.round(y); w = Math.round(w); hh = Math.round(hh);
    for (let n = Math.round(w * hh / 95 * patches); n > 0; n--) { const a = q.int(1, 5) * size, c = q.int(1, 3) * size, t = q.yes(.72) ? -1 : 1, u = x + q.int(-1, w), v = y + q.int(0, hh); b.shift(clamp(u, x, x + w - 1), clamp(v, y, y + hh - 1), Math.min(a, x + w - u), Math.min(c, y + hh - v), t); if (q.yes(.4)) b.shift(clamp(u + a - 1, x, x + w - 1), clamp(v + c - 1, y, y + hh - 1), Math.max(0, Math.min(a, x + w - u - a + 1)), 1, t); }
    if (rain) for (let u = x + q.int(1, 9); u < x + w - 1; u += q.int(4, 17)) b.shift(u, y, q.int(1, 2), q.int(3, Math.max(4, Math.min(26, hh * .4 * rain))), -1);
    if (dirt) { let a = 0; for (let u = x; u < x + w; u++) { if (q.yes(.4)) a = clamp(a + q.int(-1, 1), -2, 3); const d = Math.round(Math.min(9, hh * .13) * dirt) + a; b.shift(u, y + hh - d, 1, d, -1); if (d > 4) b.shift(u, y + hh - (d >> 1), 1, d >> 1, -1); } }
    for (let n = Math.round(w * hh / 5200 * cracks); n > 0; n--) { let u = x + q.int(4, Math.max(5, w - 5)), v = y + (q.yes(.6) ? 0 : q.int(2, hh >> 1)), dx = q.yes(.5) ? 1 : -1; for (let k = q.int(7, Math.max(8, Math.min(34, hh * .45))); k > 0 && u > x && u < x + w - 1 && v < y + hh - 3; k--) { b.shift(u, v, 1, 1, -3); if (q.yes(.5)) b.shift(u + 1, v, 1, 1, 1); if (q.yes(.62)) v++; else u += dx; if (q.yes(.12)) dx = -dx; if (q.yes(.07)) { let r = u, s = v; for (let j = q.int(2, 6); j > 0; j--) { r -= dx; if (q.yes(.5)) s++; if (r > x && r < x + w - 1 && s < y + hh - 2) b.shift(r, s, 1, 1, -2); } } } }
    return b;
  },
  // Asphalt and bare ground: long flat marks, because it is seen from the side.
  ground(b, x, y, w, hh, { seed = 1, rough = 1 } = {}) { const q = dice(seed); for (let n = Math.round(w * hh / 42 * rough); n > 0; n--) { const a = q.int(1, 3) * q.int(1, 5), u = x + q.int(-3, w), t = q.yes(.55) ? -1 : 1; b.shift(Math.max(x, u), y + q.int(0, hh - 1), Math.min(a, x + w - u), 1, t); } return b; },
};
