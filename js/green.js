'use strict';
/* Picksel — Green: what grows and what floats above it. Every function fills the box it is given: x, y, width, height, the ground at its bottom. */

const Green = (() => {
  const LEAF = ['16222b', '1c2f36', '263f3f', '32533f', '45693a', '5f7a33', '7e8b2e', '9c9a2d', 'b9a935', 'd3bd4c', 'e8d678'], BARK = '7d4a36', DRY = ['2c2430', '4a3437', '6b4c3c', '8d6a44', 'b08c50', 'cfae68', 'e8cf94'];
  const LEAVES = ['.##.|####|.##.', '..#..|.###.|#####|.#.#.', '.#..|###.|.###|..#.', '.##..|#####|.###.|..#..', '#.#|###|.#.', '..##.|#####|####.|.#...', '.#.#.|#####|.###.|.#.#.'].map(s => s.split('|').map(r => [...r].map(c => c === '#')));
  function leaf(b, q, x, y, c, t) { const s = q.one(LEAVES), f = q.yes(.5); s.forEach((r, j) => r.forEach((on, i) => { if (on) b.set(Math.round(x) - (r.length >> 1) + (f ? r.length - 1 - i : i), Math.round(y) - (s.length >> 1) + j, c, t); })); }
  // Leaves in clumps, each lit from above and from the left, the dark ones first.
  function clumps(b, q, list, c, { thin = 1, light = 0 } = {}) {
    const each = (k, fn) => { for (const [cx, cy, r, d = 0] of list) for (let n = Math.round(r * r * k * thin); n > 0; n--) { const a = q() * 6.283, m = Math.sqrt(q()); fn(cx + Math.cos(a) * m * r * 1.12, cy + Math.sin(a) * m * r * .86, r, cx, cy, d); } };
    each(.19, (x, y, r, cx, cy, d) => leaf(b, q, x, y, c, q.int(-5, -4) + d)); return {
      over() {
        each(.15, (x, y, r, cx, cy, d) => leaf(b, q, x - r * .05, y - r * .1, c, (y > cy + r * .3 ? -4 : q.int(-3, -2)) + d));
        each(.1, (x, y, r, cx, cy, d) => { if ((y - cy) * .9 + (x - cx) * .45 < r * .3) leaf(b, q, x - r * .07, y - r * .16, c, q.int(-1, 0) + d + light); });
        each(.062, (x, y, r, cx, cy, d) => { if ((y - cy) + (x - cx) * .5 < -r * .08) leaf(b, q, x - r * .08, y - r * .2, c, q.int(1, 2) + d + light); });
        each(.03, (x, y, r, cx, cy, d) => { if ((y - cy) + (x - cx) * .5 < -r * .34) leaf(b, q, x - r * .08, y - r * .2, c, q.int(2, 3) + d + light); });
      },
    };
  }
  function tree(b, x, y, w, hh, { seed = 1, leaves = LEAF, bark = BARK, trunk = 0 } = {}) {
    const q = dice(seed), c = b.color(leaves), cx = x + w / 2, foot = y + hh, ch = hh * (trunk || .74), r = Math.max(5, Math.min(w, ch * 1.25) * .165), list = [], mid = y + ch * .52, tw = Math.max(2, Math.min(w, hh) * .075);
    for (let i = 0, n = Math.max(6, Math.round(w * ch / (r * r) * .62)); i < n; i++) { const a = i / n * 6.283 + q() * .5, m = i % 3 ? .74 + q() * .2 : .15 + q() * .4, X = cx + Math.cos(a) * m * (w / 2 - r * .8), Y = mid + Math.sin(a) * m * (ch / 2 - r * .65); list.push([X, Y, r * (.8 + q() * .4), Math.round(clamp((Y - mid) / ch * 1.7 + (X - cx) / w * .7, -.9, 1) * -1)]); }
    list.sort((m, n) => (n[1] - m[1]) * .3 + (Math.hypot(n[0] - cx, n[1] - mid) - Math.hypot(m[0] - cx, m[1] - mid)) * .5);
    const fork = y + ch * .84, ground = Uint8Array.from({ length: b.w * b.h }, (_, i) => i < Math.round(foot) * b.w ? 1 : 0), wood = (pts, t) => b.within(ground, () => b.stroke(pts, bark, t)), arms = [[-.33, .42, .5], [.34, .38, .55], [-.12, .3, .62], [.15, .24, .6], [-.24, .62, .4], [.27, .6, .4]].filter((_, i) => i < 3 || w > 50), top = clumps(b, q, list, c);
    const lean = (q() - .5) * w * .05, limbs = off => { for (const [dx, at, k] of arms) { const X = cx + dx * w + q() * 3, Y = y + ch * at; wood([[cx + lean + off, fork + (foot - fork) * .12, tw * k], [cx + dx * w * .4 + off, (fork + Y) / 2 + ch * .04, tw * k * .75], [X + off, Y, Math.max(1, tw * .22)]], off ? 1 : -1); } };
    limbs(0); wood([[cx, foot, tw * 1.5], [cx + lean * .6, foot - (foot - fork) * .25, tw * 1.05], [cx + lean, fork, tw]], -1); b.poly([[cx - tw, foot], [cx - tw * .4, foot - tw * .9], [cx + tw * .5, foot - tw * .9], [cx + tw * 1.1, foot]], bark, -2);
    for (let v = Math.round(fork - 4); v < foot; v++) { let l = 0, e = 0; const k = b.color(bark); for (let u = Math.round(cx - tw * 1.6); u < cx + tw * 1.7; u++) if (u >= 0 && u < b.w && v >= 0 && v < b.h && b.ink[v * b.w + u] === k) { l = l || u + 1; e = u; } if (l) { b.shift(l - 1, v, Math.max(1, (e - l + 2) * .3), 1, 1 + (speck(3, v >> 1, seed) > .6 ? 1 : 0)); b.shift(Math.round(l + (e - l) * .66), v, e - Math.round(l + (e - l) * .66) + 1, 1, -1 - (speck(7, v >> 1, seed) > .6 ? 1 : 0)); } }
    top.over(); return b;
  }
  function bush(b, x, y, w, hh, { seed = 1, leaves = LEAF, light = 0 } = {}) {
    const q = dice(seed), c = b.color(leaves), r = Math.max(3, Math.min(hh * .42, 15)), list = [], foot = y + hh; for (let i = 0, n = Math.max(2, Math.round(w / r * 1.25)); i <= n; i++) { const X = x + r * .8 + (w - r * 1.6) * i / n, top = hh * (.62 + q() * .38) * (i === 0 || i === n ? .7 : 1); for (let Y = foot - r * .5; Y > foot - top + r * .7; Y -= r * .9) list.push([X + (q() - .5) * r * .6, Y, r * (.75 + q() * .35)]); if (top < r * 1.4) list.push([X, foot - r * .45, r * .7]); }
    list.sort((m, n) => m[1] - n[1]); const floor = Math.round(foot), keep = Uint8Array.from({ length: b.w * b.h }, (_, i) => i < floor * b.w ? 1 : 0); b.within(keep, () => clumps(b, q, list, c, { light }).over()); return b;
  }
  function palm(b, x, y, w, hh, { seed = 1, leaves = LEAF, bark = '8a6142' } = {}) {
    const q = dice(seed), cx = x + w / 2, foot = y + hh, top = y + Math.min(hh * .36, w * .36), tw = Math.max(2, Math.min(w * .1, hh * .07)), bend = (q() - .5) * w * .16, at = k => cx + bend * (1 - k) ** 2;
    for (let v = Math.round(foot) - 1; v >= top; v--) { const k = (v - top) / (foot - top), X = at(k), half = tw * (.42 + .16 * k) + (k > .93 ? tw * .25 : 0), ring = Math.floor((foot - v) / 3); b.rect(X - half, v, half * 2, 1, bark, (foot - v) % 3 === 0 ? -3 : ring % 2 ? -1 : 0); b.shift(X - half, v, Math.max(1, half * .5), 1, 1); b.shift(X + half * .4, v, half * .7, 1, -1); }
    const c = b.color(leaves), hx = at(0), R_ = w / 2, fronds = []; for (let i = 0; i < 17; i++) { const a = -Math.PI * (i / 16) * 1.3 + Math.PI * .15, up = -Math.sin(a); fronds.push([a + (q() - .5) * .14, .82 + q() * .2, up > .35 ? 1 : 0, up]); } fronds.sort((m, n) => m[2] - n[2] || n[3] - m[3]);
    for (const [a, l, front, up] of fronds) { // a rib that bends down under its own weight, leaflets on both sides
      const n = Math.round(R_ * l), dir = Math.cos(a), P = k => [hx + dir * n * k * (1 - .1 * k), top + Math.sin(a) * n * .78 * k + R_ * (.3 + .42 * Math.abs(dir)) * k ** 2.1], tone = front ? 0 : -3;
      for (let i = Math.round(n * .1); i <= n; i += 2) { const k = i / n, [X, Y] = P(k), len = R_ * (.36 * Math.sin(Math.min(3, k * 2.4 + .5)) + .03), out = dir * .55 + (q() - .5) * .12; for (let j = 0; j <= len; j++) { const t = tone + (j > len * .7 ? -3 : j > len * .35 ? -1 : 0) - (i % 4 ? 1 : 0); b.set(Math.round(X + out * j), Math.round(Y + j), c, t); b.set(Math.round(X + out * j) + (dir < 0 ? -1 : 1), Math.round(Y + j), c, t - 1); if (j < len * .42) b.set(Math.round(X + dir * j * .9), Math.round(Y - j * .5), c, tone + 1); } }
      for (let i = 0; i <= n; i++) { const [X, Y] = P(i / n); b.set(Math.round(X), Math.round(Y), c, tone + (front ? 3 : 1)); }
    }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.oval(hx + s * (tw * .75 + (i % 2) * 2), top + 4 + i * 2, Math.max(1, tw * .3), Math.max(1, tw * .36), 'b5662c', i % 2 ? -2 : 1); return b;
  }
  function weeds(b, x, y, w, hh, { seed = 1, leaves = LEAF } = {}) { const q = dice(seed), c = b.color(leaves), foot = Math.round(y + hh) - 1; for (let n = Math.max(2, Math.round(w / 2.2)); n > 0; n--) { let u = x + w * (.25 + q() * .5), l = hh * (.45 + q() * .55), d = (q() - .5) * w * .11; for (let v = 0; v < l; v++) { b.set(Math.round(u), foot - v, c, v < l * .35 ? -3 : v > l * .75 ? 2 : -1); if (v % 3 === 2) b.set(Math.round(u + (d < 0 ? -1 : 1)), foot - v, c, 0); u += d; } } return b; }
  // What has fallen: small dry leaves, thicker in the middle.
  function litter(b, x, y, w, hh, { seed = 1, thick = 1, leaves = DRY } = {}) { const q = dice(seed), tint = ['b9a935', 'c87a34', 'a9562a', '9c9a2d', 'd9a24a']; for (let n = Math.round(w * hh / 190 * thick); n > 0; n--) { const k = (q() + q()) / 2, u = Math.round(x + k * w), v = Math.round(y + q() * hh), c = q.one(tint), l = q.int(2, 3); b.shift(u, v + 1, l + 1, 1, -2); b.rect(u, v, l, 1, c, q.int(-2, 1)); if (q.yes(.5)) b.rect(u + q.int(0, 1), v - 1, 1, 1, c, 1); } return b; }
  const DAY = ['4f86c9', '6399d8', '78abe2', '92bfe9', 'b4d3ee', 'd3e2ec'], DUSK = ['35306b', '5b4386', '8f558e', 'c96f7c', 'ee9a6c', 'fbca83'], NIGHT = ['070b1d', '0b1129', '111a39', '1a254b', '28345e', '3d4470'];
  // The sky in quiet bands, their borders broken up by a pattern.
  function sky(b, x, y, w, hh, { colors = DAY, stars = 0, seed = 1 } = {}) { const q = dice(seed), n = colors.length * 2 - 1, l = Array.from({ length: n }, (_, i) => i % 2 ? hex(mixed(fromHex(colors[i >> 1]), fromHex(colors[(i >> 1) + 1]), .5)) : colors[i / 2]), c = l.map(k => b.color(k)), M = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let v = 0; v < hh; v++) { const f = v / hh * n - .5, i = Math.floor(f), k = clamp((f - i - .5) * 4 + .5, 0, 1); for (let u = 0; u < w; u++) b.set(x + u, y + v, c[clamp(i + (k > (M[(v & 3) * 4 + (u & 3)] + .5) / 16 ? 1 : 0), 0, n - 1)]); } for (let i = Math.round(w * hh / 900 * stars); i > 0; i--) { const u = x + q.int(0, w - 1), v = y + Math.floor(q() * q() * hh * .8), s = b.color('c9d2ee'); b.set(u, v, s, q.int(-5, -1)); if (q.yes(.07)) { b.set(u, v, s, 4); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(u + i, v + j, s, -4); } } return b; }
  function cloud(b, x, y, w, hh, { seed = 1, color = 'ead0c2' } = {}) {
    const q = dice(seed), c = b.color(color), foot = y + hh, puffs = [], peak = .3 + q() * .4; for (let i = 0, n = Math.max(5, Math.round(w / hh * 3.4)); i < n; i++) { const k = (i + .5) / n, bell = Math.max(0, 1 - Math.abs(k - peak) / (k < peak ? peak : 1 - peak)) ** .8, r = hh * (.14 + .36 * bell * (.55 + q() * .6)); puffs.push([x + w * (.05 + .9 * k), foot - r * .55 - bell * hh * .3 * q(), r * 1.25, r]); if (bell > .3) puffs.push([x + w * (.05 + .9 * k) + (q() - .5) * r, foot - r * .5, r * 1.5, r * .8]); }
    const lay = (dx, dy, k, t) => { for (const [X, Y, a, r] of puffs) for (let v = Math.floor(Y - r); v < foot; v++) for (let u = Math.floor(X - a); u <= X + a; u++) if (((u + .5 - X - dx * r) / (a * k)) ** 2 + ((v + .5 - Y - dy * r) / (r * k)) ** 2 < 1 + (speck(u >> 1, v, seed) - .5) * .16) b.set(u, v, c, t); };
    lay(0, 0, 1, -2); lay(-.06, -.1, .94, -1); lay(-.14, -.26, .78, 0); lay(-.22, -.44, .52, 2); for (let i = 0; i < w / 7; i++) { const l = q.int(3, Math.max(4, w * .16)), u = x + q() * (w - l); b.rect(u, foot - q.int(0, 2), l, 1, color, -1); } return b;
  }
  return { tree, bush, palm, weeds, litter, sky, cloud, LEAF, DRY, BARK, DAY, DUSK, NIGHT };
})();
