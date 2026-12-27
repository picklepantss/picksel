'use strict';
/* Picksel — Kit: what is drawn on a Board becomes things of the project, and things are put where they belong.
   The scene page, the person page, the starters and a script all go through here, so everything ends up as ordinary sprites and rooms. */

const Kit = {
  // One picture or several → a sprite, cut to what is on it. foot: the place on the drawing that stands on the ground; put() uses it.
  film(name, boards, { role = { k: 'scenery' }, durs = 100, tags = [], foot = [0, 0], box = null, under = null } = {}) {
    boards = Array.isArray(boards) ? boards : [boards]; let [x0, y0, x1, y1] = box || boards.reduce((m, { box: b }) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])], [1e9, 1e9, 0, 0]); if (under) { x0 = Math.min(x0, under[0]); x1 = Math.max(x1, under[1]); y1 = Math.max(y1, foot[1] + 2); }
    const a = mkAsset(Math.max(1, x1 - x0), Math.max(1, y1 - y0), name); a.frames = boards.map((_, i) => ({ dur: Array.isArray(durs) ? durs[i % durs.length] : durs })); a.layers[0].name = name; a.layers[0].cels = boards.map(b => b.cut([x0, y0, a.w, a.h]).pixels()); a.tags = tags.map(([name, from, to]) => ({ name, from, to })); a.role = clone(role); a.foot = [foot[0] - x0, foot[1] - y0]; return under ? Kit.under(a, under[0] - x0, under[1] - x0, foot[1] - y0) : a;
  },
  // Draws on a board of this size and makes a sprite of it.
  piece(name, w, hh, draw, o = {}) { const b = new Board(w, hh); draw(b); return Kit.film(name, b, { box: o.whole ? [0, 0, w, hh] : null, ...o }); },
  // Clips: [[name, [boards], milliseconds or a list of them]] → a sprite with these animations.
  clips(name, list, o = {}) { const boards = [], durs = [], tags = []; for (const [n, l, d = 100] of list) { tags.push([n, boards.length, boards.length + l.length - 1]); l.forEach((b, i) => { boards.push(b); durs.push(Array.isArray(d) ? d[i % d.length] : d); }); } return Kit.film(name, boards, { ...o, durs, tags }); },
  // Ground that is not seen, for pictures that already show it: the first tile is solid, the second only carries, the third hurts.
  ground(name = 'Ground, not seen', T = 16) { const a = mkAsset(T * 4, T, name, 'tileset'); a.tile = { w: T, h: T }; a.tileProps = { 0: 'solid', 1: 'oneway', 2: 'hurt' }; return a; },
  // An empty room in such a ground: whoever stands in it stands at `floor`.
  room(name, ts, w, hh, floor, game = {}) { const T = ts.tile.w, cols = Math.ceil(w / T), rows = Math.ceil(hh / T), a = mkAsset(cols * T, rows * T, name, 'map'); Object.assign(a, { tilesetId: ts.id, tile: { ...ts.tile }, cols, rows, tiles: new Int16Array(cols * rows).fill(-1), objects: [], game }); a.layers[0].name = 'Details'; Kit.fill(a, 0, floor, a.w, a.h - floor, 0); return a; },
  // Tiles from here to there, in pixels: 0 solid, 1 to stand on and jump through, 2 hurts, -1 nothing.
  fill(room, x, y, w, hh, tile) { const T = room.tile.w; for (let r = Math.max(0, Math.round(y / T)); r < Math.min(room.rows, Math.round((y + hh) / T)); r++) for (let c = Math.max(0, Math.round(x / T)); c < Math.min(room.cols, Math.round((x + w) / T)); c++) room.tiles[r * room.cols + c] = tile; return room; },
  ledge: (room, x, y, w) => Kit.fill(room, x, y, w, room.tile.w, 1),
  // The dark patch right under something that stands on the ground: half as wide as x to x1, flat, at the height y.
  under(a, x, x1, y, t = .34) { const c = ((fromHex('1f1726') & 0xFFFFFF) | Math.round(t * 255) << 24) >>> 0, m = (x + x1) / 2, r = (x1 - x) / 2; for (const l of a.layers) for (const px of l.cels) if (px) for (let v = y - 2; v < y + 2; v++) for (let u = Math.floor(x); u < x1; u++) { const i = v * a.w + u; if (v >= 0 && v < a.h && u >= 0 && u < a.w && !px[i] && ((u + .5 - m) / r) ** 2 + ((v + .5 - y) / 2) ** 2 <= 1) px[i] = c; } return a; },
  // Puts a sprite into a room, its foot at x, y. More: { back, flip, p: own behavior, r: own rules, id }
  put(room, a, x, y, { back = false, flip = false, p = null, r = null, id = nid() } = {}) { const [fx, fy] = a.foot || [0, 0], o = { id, src: a.id, x: Math.round(x - (flip ? a.w - fx : fx)), y: Math.round(y - fy), flip: !!flip, back: !!back }; if (p) o.p = p; if (r) o.r = r; room.objects.push(o); return o; },
  // A little of the air between here and there: everything leans to one color.
  haze(a, color, t) { const c = fromHex(color); for (const l of a.layers) for (const px of l.cels) if (px) for (let i = 0; i < px.length; i++) if (px[i] >>> 24) px[i] = mixed(px[i], c, t); return a; },
  // A see-through shadow that can lie on anything: what is drawn becomes one dark, half transparent color.
  shade(a, t = .3, color = '2a2238') { const c = ((fromHex(color) & 0xFFFFFF) | Math.round(t * 255) << 24) >>> 0; for (const l of a.layers) for (const px of l.cels) if (px) for (let i = 0; i < px.length; i++) if (px[i] >>> 24) px[i] = c; return a; },
};
