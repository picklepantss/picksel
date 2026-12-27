'use strict';
/* Picksel — Terrain: ground that finishes its own edges.
   Six tiles in the tileset (2 across, 3 down) hold every edge, corner and inside. A room only remembers "this terrain is here";
   each cell is put together from quarters of those six, so painting ground is one stroke, and drawing on it still edits the tileset.
     surprise | inner corners      the first tile shows up now and then deep inside
     corner   | corner             the other four are a small island with all its edges
     corner   | corner                                                                          */
const TERR = 16384;
const tileBase = (ts, v) => v >= TERR ? v - TERR : v;
const terrainsOf = ts => (ts && ts.terrains) || [];
const COLL_NAMES = ['Open', 'Solid', 'Ledge', 'Hurts', 'Ladder', 'Water'];
const terrainOk = (ts, t) => { const c = tsCols(ts); return t >= 0 && t % c + 1 < c && t + 2 * c + 1 < tsCount(ts); };

// Which quarter of the template each corner of a cell shows, in half tiles. Beyond the room, ground goes on.
function quarters(a, cx, cy, v) {
  const T = a.tiles, C = a.cols, R = a.rows, s = (x, y) => { const X = cx + x, Y = cy + y; return X < 0 || Y < 0 || X >= C || Y >= R || T[Y * C + X] === v; };
  const l = s(-1, 0), r = s(1, 0), u = s(0, -1), d = s(0, 1), ul = s(-1, -1), ur = s(1, -1), dl = s(-1, 1), dr = s(1, 1);
  if (l && r && u && d && ul && ur && dl && dr && (Math.imul(cx * 73 + 11, cy * 151 + 7) >>> 3) % 7 === 0) return [0, 0, 1, 0, 0, 1, 1, 1];
  return [u && l ? 2 : u ? 0 : l ? 2 : 0, u && l ? (ul ? 4 : 0) : u ? 4 : 2, u && r ? (ur ? 1 : 3) : u ? 3 : r ? 1 : 3, u && r ? (ur ? 4 : 0) : u ? 4 : 2,
    d && l ? 2 : d ? 0 : l ? 2 : 0, d && l ? (dl ? 3 : 1) : d ? 3 : 5, d && r ? (dr ? 1 : 3) : d ? 3 : r ? 1 : 3, d && r ? (dr ? 3 : 1) : d ? 3 : 5];
}
// Where in the tileset picture a pixel of the room comes from, or -1.
function tileHome(a, ts, x, y, memo) {
  const tw = a.tile.w, th = a.tile.h, cx = Math.floor(x / tw), cy = Math.floor(y / th); if (cx < 0 || cy < 0 || cx >= a.cols || cy >= a.rows) return -1; const i = cy * a.cols + cx, v = a.tiles[i], cols = tsCols(ts); if (v < 0) return -1; const px = x - cx * tw, py = y - cy * th, t = tileBase(ts, v);
  if (v < TERR) return (Math.floor(t / cols) * th + py) * ts.w + (t % cols) * tw + px; if (!terrainOk(ts, t)) return -1; let q = memo && memo.get(i); if (!q) { q = quarters(a, cx, cy, v); if (memo) memo.set(i, q); }
  const hw = tw >> 1, hh = th >> 1, k = (px >= hw ? 1 : 0) + (py >= hh ? 2 : 0); return ((Math.floor(t / cols) + (q[k * 2 + 1] >> 1)) * th + py) * ts.w + (t % cols + (q[k * 2] >> 1)) * tw + px;
}
function copyCell(src, sw, ts, t, q, out, ow, X, Y, oh) { // one finished cell from the tileset picture into another
  const tw = ts.tile.w, th = ts.tile.h, cols = tsCols(ts), hw = tw >> 1, hh = th >> 1, put = (sx, sy, x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) { if (Y + y >= oh || sy + y >= ts.h) break; let s = (sy + y) * sw + sx + x0, d = (Y + y) * ow + X + x0; for (let x = x0; x < x1 && X + x < ow; x++) out[d++] = src[s++]; } };
  if (!q) return put((t % cols) * tw, Math.floor(t / cols) * th, 0, 0, tw, th);
  for (let k = 0; k < 4; k++) { const sx = (t % cols + (q[k * 2] >> 1)) * tw, sy = (Math.floor(t / cols) + (q[k * 2 + 1] >> 1)) * th; put(sx, sy, k & 1 ? hw : 0, k & 2 ? hh : 0, k & 1 ? tw : hw, k & 2 ? th : hh); }
}
/* Every look the cells of these rooms take, as a plain sheet of tiles. compact keeps only what is used (games);
   otherwise the tileset stays as it is and finished edges are added below it (Godot). */
function expandTiles(ts, rooms, compact) {
  const F = compact ? ts.frames.length : 1, tw = ts.tile.w, th = ts.tile.h, cols = tsCols(ts), n = tsCount(ts), pics = Array.from({ length: F }, (_, f) => composite(f, { float: false }, ts)), keys = new Map(), list = [], kind = ts.tileProps || {};
  const blank = t => { const X = (t % cols) * tw, Y = Math.floor(t / cols) * th; return !kind[t] && pics.every(p => { for (let y = 0; y < th && Y + y < ts.h; y++) for (let x = 0; x < tw; x++) if (p[(Y + y) * ts.w + X + x] >>> 24) return false; return true; }); };
  const add = (k, t, q) => { let i = keys.get(k); if (i === undefined) { i = !q && compact && blank(t) ? -1 : list.push({ t, q }) - 1; keys.set(k, i); } return i; }; if (!compact) for (let t = 0; t < n; t++) add(t, t, null);
  const flows = compact ? terrainsOf(ts).filter(q => q.flow && terrainOk(ts, q.t)) : [], INSIDE = [2, 4, 1, 4, 2, 3, 1, 3]; // the cell with the same ground all around
  const maps = new Map(rooms.map(a => [a.id, Int16Array.from(a.tiles, (v, i) => { if (v < 0) return -1; if (v < TERR) return v < n ? add(v, v, null) : -1; const t = v - TERR; if (!terrainOk(ts, t)) return -1; const q = quarters(a, i % a.cols, (i / a.cols) | 0, v); return add(v + ':' + q.join(''), t, q); })]));
  const flow = flows.flatMap(q => { const mine = list.flatMap((c, i) => c.q && c.t === q.t ? [i] : []); if (!mine.length) return []; const base = add(TERR + q.t + ':' + INSIDE.join(''), q.t, INSIDE); return [...new Set([...mine, base])].map(i => [i, base, q.flow]); });
  const C = compact ? clamp(list.length, 1, 16) : cols, W = compact ? C * tw : ts.w, Ht = Math.max(Math.ceil(list.length / C) * th, compact ? th : ts.h), arr = new Uint32Array(W * Ht * F); if (!compact) arr.set(pics[0]);
  for (let f = 0; f < F; f++) { const o = arr.subarray(f * W * Ht, (f + 1) * W * Ht); list.forEach((c, i) => copyCell(pics[f], ts.w, ts, c.t, c.q, o, W, (i % C) * tw, Math.floor(i / C) * th, Ht)); }
  return { arr, w: W, h: Ht, cols: C, n: list.length, kinds: list.map(c => kind[c.t] || null), at: a => maps.get(a.id), ...(flow.length ? { flow } : {}), ...(F > 1 ? { durs: ts.frames.map(f => Math.max(16, f.dur || 100)) } : {}) };
}
// A small patch of finished ground, for buttons and previews.
function terrainThumb(ts, t, shape = ['##', '##'], src) {
  const rows = shape.length, cols = shape[0].length, a = { cols, rows, tile: ts.tile, tiles: Int16Array.from(shape.join(''), c => c === '#' ? TERR + t : -1) }, W = cols * ts.tile.w, Ht = rows * ts.tile.h, out = new Uint32Array(W * Ht), pic = src || composite(0, { float: false }, ts);
  // an island: here the outside is empty, not more ground
  const b = { ...a, cols: cols + 2, rows: rows + 2, tiles: new Int16Array((cols + 2) * (rows + 2)).fill(-1) }; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) b.tiles[(y + 1) * b.cols + x + 1] = a.tiles[y * cols + x];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (a.tiles[y * cols + x] >= 0) copyCell(pic, ts.w, ts, t, quarters(b, x + 1, y + 1, TERR + t), out, W, x * ts.tile.w, y * ts.tile.h, Ht); return arrToCanvas(mapArr(out, displayFn()), W, Ht);
}

/* ---------- what a tile does ---------- */
function setCollision(ts, t, kind) {
  const before = { ...(ts.tileProps || {}) }; if ((before[t] || null) === kind) return; ts.tileProps = { ...before }; if (kind) ts.tileProps[t] = kind; else delete ts.tileProps[t];
  pushUndo({ type: 'tprops', aid: ts.id, stay: true, before, after: { ...ts.tileProps } }, 'Tile: ' + COLL_NAMES[COLL.indexOf(kind)]); dirty(); scheduleSave();
}
function editTile(ts, t) { // open the tileset with this tile filling the screen
  const big = terrainsOf(ts).some(q => q.t === t); studioJump(ts, 'pencil'); const c = tsCols(ts), w = ts.tile.w * (big ? 2 : 1), hh = ts.tile.h * (big ? 3 : 1), W = stage.clientWidth, Ht = stage.clientHeight, z = Math.max(1, Math.floor(Math.min(W / (w * 1.25), Ht / (hh * 1.25))));
  view.zoom = z; view.ox = Math.round(W / 2 - ((t % c) * ts.tile.w + w / 2) * z); view.oy = Math.round(Ht / 2 - (Math.floor(t / c) * ts.tile.h + hh / 2) * z); req();
}
function drawTerrainMarks(ctx) { // in the tileset: which six tiles belong together
  if (doc.kind !== 'tileset' || !terrainsOf(doc).length) return; const z = view.zoom, tw = doc.tile.w * z, th = doc.tile.h * z, c = tsCols(doc);
  for (const q of terrainsOf(doc)) { const X = view.ox + (q.t % c) * tw, Y = view.oy + Math.floor(q.t / c) * th; ctx.lineWidth = 2; ctx.strokeStyle = '#ffcf40'; ctx.strokeRect(X + 1, Y + 1, tw * 2 - 2, th * 3 - 2); if (tw > 40) { ctx.font = '600 11px -apple-system,system-ui,sans-serif'; const tag = (s, x, y) => { ctx.fillStyle = '#000b'; const w = ctx.measureText(s).width + 8; ctx.fillRect(x, y - 16, w, 15); ctx.fillStyle = '#ffcf40'; ctx.fillText(s, x + 4, y - 5); }; tag('now and then', X, Y); tag('inner corners', X + tw, Y); tag('edges and corners', X, Y + th * 3 + 17); } }
}

/* ---------- making ground ---------- */
const GROUNDS = {
  Grass: { edge: 'turf', body: 'soil', c: ['5fae4a', '8a5a3c'], solid: 1, behind: ['0a98da', '63c74d'] }, Rock: { edge: 'lip', body: 'cobble', c: ['a9b4cc', '6b7690'], solid: 1, behind: ['262b44', '5a6988'] }, Brick: { edge: 'cap', body: 'brick', c: ['d8956a', 'a8553c'], solid: 1, behind: ['3a4466', 'c28569'] }, Sand: { edge: 'lip', body: 'grain', c: ['f4dba0', 'dcae6c'], solid: 1, behind: ['0a98da', 'ead4aa'] },
  Snow: { edge: 'turf', body: 'cobble', c: ['f2f7ff', '7d90b8'], solid: 1, behind: ['8b9bb4', 'c0cbdc'] }, Wood: { edge: 'cap', body: 'plank', c: ['c98f56', '9a6239'], solid: 1, behind: ['3a4466', 'b86f50'] }, Metal: { edge: 'lip', body: 'panel', c: ['c3cede', '7a879e'], solid: 1, behind: ['262b44', '8b9bb4'] }, Path: { edge: 'soft', body: 'grain', c: ['d9b07a', 'c69a63'], solid: 0 }, Water: { edge: 'shore', body: 'wave', c: ['c8f0ff', '3f8fd4'], solid: 1, flow: 1, side: 'water', behind: ['0a98da', 'ead4aa'] }, Lava: { edge: 'shore', body: 'wave', c: ['ffd34d', 'e0432f'], solid: 0, kind: 'hurt', flow: 1 },
};
// What a ground does by itself. Water seen from the side is there to swim in; seen from above it is in the way.
const groundKind = (g, side) => side && g.side || g.kind || (g.solid ? 'solid' : null);
const nearest = (c, list) => list.reduce((b, p) => { const d = q => (R(q) - R(c)) ** 2 * 3 + (G(q) - G(c)) ** 2 * 4 + (B(q) - B(c)) ** 2 * 2; return d(p) < d(b) ? p : b; }, list[0]);
// Lighter and darker neighbors, taken from the project's own palette so the ground belongs to the picture.
function tones(c) {
  const pal = project.palette.filter(p => A(p) === 255), l = luma(c), [h0, s0] = rgb2hsl(c), far = (p, want) => { const [h1, s1] = rgb2hsl(p), dh = Math.min(Math.abs(h1 - h0), 360 - Math.abs(h1 - h0)); return Math.abs(luma(p) - want) + dh * .35 * Math.min(1, s0 + s1) + Math.abs(s1 - s0) * 30; };
  const find = (want, ok) => { const q = pal.filter(ok); return q.length ? q.reduce((b, p) => far(p, want) < far(b, want) ? p : b) : null; }; const dark = find(l * .66, p => luma(p) < l - 8) || pack(R(c) * .66 | 0, G(c) * .66 | 0, B(c) * .7 | 0), light = find(Math.min(250, l * 1.28 + 14), p => luma(p) > l + 8) || pack(Math.min(255, R(c) * 1.2 + 14) | 0, Math.min(255, G(c) * 1.2 + 14) | 0, Math.min(255, B(c) * 1.2 + 10) | 0);
  return { l: light, m: c, d: dark, x: find(l * .36, p => luma(p) < luma(dark) - 6) || dark };
}
function groundPixels(tw, th, style, top, body, seed = 1, side = false) { // the six tiles, as one picture 2 tiles wide and 3 high
  const W = tw * 2, out = new Uint32Array(W * th * 3), t = tones(top), b = tones(body), k = Math.max(1, Math.round(Math.min(tw, th) / 16)), S_ = side && GROUNDS[style].flow ? { ...GROUNDS[style], edge: 'surface' } : GROUNDS[style], n2 = (x, y, q = 0) => { let v = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(seed * 131 + q, 1274126177); v = Math.imul(v ^ v >>> 13, 1103515245); return ((v ^ v >>> 16) >>> 0) / 4294967296; }, mod = (a, m) => ((a % m) + m) % m;
  const seeds = Array.from({ length: Math.max(4, Math.round(tw * th / (k * k) / 34)) }, (_, i) => [n2(i, 3) * tw, n2(i, 4) * th, n2(i, 5)]), wrapD = (d, m) => { d = Math.abs(d) % m; return Math.min(d, m - d); };
  const inside = (x, y, odd) => { // the material itself, repeating every tile
    const X = mod(x, tw), Y = mod(y, th), u = Math.floor(X / k), v = Math.floor(Y / k), Wk = Math.max(1, Math.floor(tw / k)), Hk = Math.max(1, Math.floor(th / k));
    if (S_.body === 'cobble') { let a = 1e9, c = 1e9, id = 0; seeds.forEach(([sx, sy, r], i) => { const d = Math.hypot(wrapD(X - sx, tw), wrapD(Y - sy, th) * 1.25); if (d < a) { c = a; a = d; id = i; } else if (d < c) c = d; }); if (c - a < 1.15 * k) return b.x; const s = seeds[id], up = mod(Y - s[1] + th / 2, th) - th / 2; return up < -1.2 * k && c - a > 2 * k ? b.l : s[2] > .6 ? b.d : b.m; }
    if (S_.body === 'brick') { const rowH = Math.max(3, Math.round(Hk / 4)), r = Math.floor(v / rowH), q = v % rowH, len = Math.max(4, Math.round(Wk / 2)), p = mod(u + (r % 2 ? len >> 1 : 0), len); if (q === rowH - 1 || p === len - 1) return b.x; const id = Math.floor(mod(u + (r % 2 ? len >> 1 : 0), Wk) / len); return q === 0 || p === 0 ? b.l : n2(id, r, 9) > .7 || q === rowH - 2 ? b.d : b.m; }
    if (S_.body === 'plank') { const rowH = Math.max(3, Math.round(Hk / 3)), r = Math.floor(v / rowH), q = v % rowH; if (q === rowH - 1) return b.x; const cut = Math.floor(n2(r, 1) * Wk); if (u === cut) return b.x; return q === 0 ? b.l : n2(Math.floor(u / 3), r * 7 + q, 2) > .72 ? b.d : b.m; }
    if (S_.body === 'panel') { if (u === Wk - 1 || v === Hk - 1) return b.x; if (u === 0 || v === 0) return b.l; const c = [2, Wk - 4].includes(u) && [2, Hk - 4].includes(v); return c ? b.x : u + v > Wk + Hk - 6 ? b.d : (u + v) % 9 === 0 && n2(u, 8) > .5 ? b.l : b.m; }
    if (S_.body === 'wave') { const p = mod(u + (v >> 2) * 5, 8), q = v % 4; return q === 1 && (p === 1 || p === 2) || q === 0 && p === 0 || q === 0 && p === 3 ? b.l : q === 2 && p > 4 ? b.d : b.m; }
    if (odd) { const cx = Wk * .5, cy = Hk * .55, d = Math.hypot(u - cx, (v - cy) * 1.4); if (d < Wk * .2) return v < cy - 1 ? b.l : d > Wk * .13 ? b.x : b.d; }
    const r = n2(u, v, 1); return r > .94 ? b.l : r > .84 || (n2(u >> 1, v >> 1, 6) > .82) ? b.d : b.m;
  };
  const cell = (tx, ty, f) => { for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const c = f(x, y); if (c != null) out[(ty * th + y) * W + tx * tw + x] = c; } }, INF = 999;
  const paint = (x, y, dl, dr, dt, db, odd) => { // distances to the open air on each side, in pixels
    const e = S_.edge, round = (e === 'soft' || e === 'shore' ? 5 : e === 'cap' || e === 'surface' || S_.body === 'panel' ? 0 : 2) * k, sx = Math.min(dl, dr), c1 = (h_, v_) => h_ + v_ < round || (round > 3 * k && h_ < round && v_ < round && Math.hypot(round - h_ - .5, round - v_ - .5) > round); if (c1(sx, dt) || c1(sx, db)) return 0;
    if (e === 'surface') return dt < k ? t.l : dt < 2 * k ? t.m : inside(x, y, odd); // from the side only the top of it shows
    if (e === 'soft') { const d = Math.min(sx, dt, db) + (n2(x, y, 3) > .5 ? k : 0); return d < k ? (n2(x, y, 4) > .45 ? b.d : 0) : d < 2 * k ? b.d : inside(x, y, odd); }
    if (e === 'shore') { const d = Math.min(sx, dt, db) + (n2(Math.floor(x / k / 2), Math.floor(y / k / 2), 5) > .6 ? k : 0); return d < k ? t.d : d < 3 * k ? t.m : d < 4 * k ? b.l : inside(x, y, odd); }
    const tuft = e === 'turf' ? (3 + [0, 1, 2, 1, 0, 2, 3, 1][mod(Math.floor(x / k) + (n2(Math.floor(mod(x, tw) / k / 4), 1, 7) > .5 ? 1 : 0), 8)]) * k : e === 'cap' ? Math.max(3, Math.round(th / k / 5)) * k : 2 * k;
    if (dt < tuft) { if (sx < k) return t.x; return dt < k ? t.l : e === 'cap' && dt >= tuft - k ? b.x : e === 'turf' && dt >= tuft - k ? t.d : n2(Math.floor(x / k), Math.floor(y / k), 8) > .8 ? t.l : t.m; } if (dt < tuft + k && e === 'turf') return b.x;
    if (sx < k || db < k) return b.x; if (S_.body !== 'brick' && S_.body !== 'plank' && (dr < 2 * k || db < 3 * k)) return b.d; return inside(x, y, odd);
  };
  cell(0, 0, (x, y) => paint(x, y, INF, INF, INF, INF, 1));
  cell(1, 0, (x, y) => { const h_ = x < tw >> 1 ? x : tw - 1 - x, v_ = y < th >> 1 ? y : th - 1 - y, up = y < th >> 1; if (S_.edge === 'surface') return inside(x, y); if (S_.edge === 'shore') { const d = Math.hypot(h_, v_); return d < 1.5 * k ? t.d : d < 3.4 * k ? t.m : inside(x, y); } if (S_.edge === 'soft') return h_ + v_ < 2 * k ? b.d : inside(x, y); if (h_ < k && v_ < (up ? 3 : 1) * k) return b.x; if (up && S_.edge === 'turf' && h_ < 2 * k && v_ < 2 * k) return t.d; return inside(x, y); });
  for (const tx of [0, 1]) for (const ty of [0, 1]) cell(tx, ty + 1, (x, y) => paint(x, y, tx ? INF : x, tx ? tw - 1 - x : INF, ty ? INF : y, ty ? th - 1 - y : INF)); return out;
}
// Room for a block of new tiles: the first free spot, or new rows below. Undo gives everything back in one step.
function freeTiles(ts, w, hh) {
  const c = tsCols(ts), rows = Math.floor(ts.h / ts.tile.h), taken = new Set(terrainsOf(ts).flatMap(q => [0, 1].flatMap(i => [0, 1, 2].map(j => q.t + i + j * c)))), src = composite(0, { float: false }, ts), used = t => taken.has(t) || !tileCanvas(ts, t, src).empty || (ts.tileProps || {})[t] || roomsOf().some(r => r.tilesetId === ts.id && r.tiles.includes(t));
  for (let y = 0; y + hh <= rows; y++) for (let x = 0; x + w <= c; x++) { let ok = true; for (let j = 0; j < hh && ok; j++) for (let i = 0; i < w && ok; i++) if (used((y + j) * c + x + i)) ok = false; if (ok) return { t: y * c + x, grow: 0 }; } return c >= w ? { t: rows * c, grow: hh } : null;
}
function addTiles(ts, w, hh, px, fn, label) { // px: picture of w × hh tiles; fn(t) marks what they are
  const spot = freeTiles(ts, w, hh); if (!spot) { toast('This tileset is too narrow'); return -1; } const before = tsState(ts), T = ts.tile, c = tsCols(ts), F = ts.frames.length; if ((Math.floor(ts.h / T.h) + spot.grow) * T.h > 4096) { toast('This tileset is full'); return -1; }
  if (spot.grow) { const H1 = (Math.floor(ts.h / T.h) + spot.grow) * T.h; for (const l of ts.layers) l.cels = l.cels.map(q => { if (!q) return null; const o = new Uint32Array(ts.w * H1); o.set(q.subarray(0, Math.min(q.length, o.length))); return o; }); ts.h = H1; }
  const l = ts.layers.find(q => q.visible && !q.locked) || ts.layers[0], X = (spot.t % c) * T.w, Y = Math.floor(spot.t / c) * T.h; for (let f = 0; f < F; f++) { if (!px) break; const cel_ = l.cels[f] || (l.cels[f] = new Uint32Array(ts.w * ts.h)); for (let y = 0; y < hh * T.h; y++) for (let x = 0; x < w * T.w; x++) cel_[(Y + y) * ts.w + X + x] = px[y * w * T.w + x]; }
  if (fn) fn(spot.t); pushUndo({ type: 'ts', aid: ts.id, stay: true, before, after: tsState(ts) }, label); compDirty = true; docVer++; scheduleSave(); return spot.t;
}
const tsState = ts => ({ w: ts.w, h: ts.h, tile: { ...ts.tile }, layers: ts.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })), tileProps: { ...(ts.tileProps || {}) }, terrains: clone(ts.terrains) || [] });
function putTsState(ts, s) { ts.w = s.w; ts.h = s.h; ts.tile = { ...s.tile }; ts.layers = s.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })); ts.tileProps = { ...s.tileProps }; ts.terrains = clone(s.terrains); if (ts === doc) { cur.layer = clamp(cur.layer, 0, ts.layers.length - 1); sel = null; } }

// Seen from the side? By the open room, or else the rooms that use these tiles.
const tilesSide = ts => { const r = doc && doc.kind === 'map' && tsOf(doc) === ts ? [doc] : roomsOf().filter(r => r.tilesetId === ts.id); return r.length ? r.some(r => seenFrom(r) === 'side') : (gameOf().view || 'side') === 'side'; };
function terrainDialog(ts) {
  return dialog((box, close) => {
    const st = { style: 'Grass', seed: 1, top: 0, body: 0 }, pal = project.palette.filter(c => A(c) === 255), c = h('canvas', { class: 'groundView' }), shape = ['.........', '.####....', '.######..', '.#######.', '.##..###.', '.........'], tw = ts.tile.w, th = ts.tile.h;
    const reset = () => { const g = GROUNDS[st.style]; st.top = nearest(fromHex(g.c[0]), pal); st.body = nearest(fromHex(g.c[1]), pal); if (st.top === st.body) { const q = tones(st.body); st.top = q.l; } };
    const side = tilesSide(ts), show = () => { const px = groundPixels(tw, th, st.style, st.top, st.body, st.seed, side), fake = { tile: ts.tile, w: tw * 2, h: th * 3 }; arrToCanvas(null, shape[0].length * tw, shape.length * th, c); c.getContext('2d').drawImage(terrainThumb(fake, 0, shape, px), 0, 0); };
    const sws = key => h('div', { class: 'swRow' }, pal.map(p => { const b = h('button', { class: 'sw' + (st[key] === p ? ' cur' : ''), style: `background:${css(shown(p))}`, 'aria-label': hex(p) }); b.onclick = () => { st[key] = p; draw(); }; return b; }));
    const a = h('div', {}), draw = () => { a.innerHTML = ''; a.append(segField(Object.keys(GROUNDS).map(k => [k, k]), st.style, v => { st.style = v; reset(); draw(); }), h('div', { class: 'f' }, h('span', {}, 'Surface'), sws('top')), h('div', { class: 'f' }, h('span', {}, 'Inside'), sws('body'))); show(); requestAnimationFrame(() => a.querySelectorAll('.swRow').forEach(r => { const q = r.querySelector('.cur'); if (q) r.scrollLeft = q.offsetLeft - r.offsetLeft - r.clientWidth / 2 + q.offsetWidth / 2; })); }; reset(); draw();
    box.append(h('h3', {}, 'New ground'), h('p', {}, 'Paint it in a room and it finishes its own edges. Every pixel stays yours: draw on it in the room or in the tileset.'), c, a,
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn', onclick: () => { st.seed++; show(); } }, 'Vary'), h('button', { class: 'btn pri', onclick: () => close({ ...st, px: groundPixels(tw, th, st.style, st.top, st.body, st.seed, side) }) }, 'Add')));
  });
}
async function newTerrain(ts = tsOf(doc) || doc) {
  const r = await terrainDialog(ts); if (!r) return; const g = GROUNDS[r.style], t = addTiles(ts, 2, 3, r.px, t => { ts.terrains = [...terrainsOf(ts), { t, name: r.style, ...(g.flow ? { flow: g.flow } : {}) }]; ts.tileProps = { ...(ts.tileProps || {}) }; const k = groundKind(g, tilesSide(ts)); if (k) ts.tileProps[t] = k; }, 'New ground'); if (t < 0) return;
  if (doc.kind === 'map') { S.tileIdx = TERR + t; S.tileMode = 'paint'; saveS(); setTool('tiles'); toast('Drag across the room to paint it'); } else refreshAll(); dirty();
}
async function newTile(ts = tsOf(doc) || doc) { // an empty tile of your own, opened large
  const t = addTiles(ts, 1, 1, null, null, 'New tile'); if (t < 0) return; S.tileIdx = t; saveS(); editTile(ts, t); toast('Draw tile ' + (t + 1) + ', then tap the room to use it');
}
function tileAdd() { const ts = tsOf(doc); menu('Add to ' + ts.name, [{ label: 'Ground that finishes its own edges…', fn: () => newTerrain(ts) }, { label: 'A new tile to draw', fn: () => newTile(ts) }, { label: 'Open the whole tileset', fn: () => switchAsset(ts.id) }]); }

/* ---------- changing the size of tilesets and rooms without scrambling anything ---------- */
async function resizeTileset() {
  const ts = doc, T = ts.tile, c0 = tsCols(ts), r0 = Math.max(1, Math.floor(ts.h / T.h)), r = await ask('Tileset size', [{ key: 'c', label: 'Tiles across', type: 'number', value: c0, min: 1, max: 64 }, { key: 'r', label: 'Tiles down', type: 'number', value: r0, min: 1, max: 128 }], 'Resize', 'Rooms follow along: every tile keeps its place in them.'); if (!r) return;
  const c1 = clamp(r.c, 1, 64), r1 = clamp(r.r, 1, 128); if (c1 === c0 && r1 === r0) return; if (c1 * T.w > 4096 || r1 * T.h > 4096) return toast('Too large (max 4096px)');
  const to = t => { const x = t % c0, y = Math.floor(t / c0); return x < c1 && y < r1 ? y * c1 + x : -1; }, users = roomsOf().filter(q => q.tilesetId === ts.id), entries = [], b = tsState(ts), W1 = c1 * T.w, H1 = r1 * T.h;
  for (const l of ts.layers) l.cels = l.cels.map(q => { if (!q) return null; const o = new Uint32Array(W1 * H1); for (let y = 0; y < Math.min(H1, b.h); y++) for (let x = 0; x < Math.min(W1, b.w); x++) o[y * W1 + x] = q[y * b.w + x]; return o; }); ts.w = W1; ts.h = H1;
  ts.tileProps = Object.fromEntries(Object.entries(b.tileProps).map(([t, k]) => [to(+t), k]).filter(([t]) => t >= 0)); ts.terrains = b.terrains.map(q => ({ ...q, t: to(q.t) })).filter(q => q.t >= 0 && terrainOk(ts, q.t)); entries.push({ type: 'ts', aid: ts.id, stay: true, before: b, after: tsState(ts) });
  for (const q of users) { const before = q.tiles.slice(); q.tiles = Int16Array.from(before, v => { if (v < 0) return v; const t = to(tileBase(ts, v)); return t < 0 ? -1 : v >= TERR ? (terrainOk(ts, t) ? TERR + t : -1) : t; }); if (!eqArr(before, q.tiles)) entries.push({ type: 'rtiles', aid: q.id, stay: true, before, after: q.tiles.slice() }); }
  pushUndo({ type: 'multi', aid: ts.id, entries }, 'Resize tileset'); dirty(); fit(); refreshAll();
}
const roomState = a => ({ w: a.w, h: a.h, cols: a.cols, rows: a.rows, tiles: a.tiles.slice(), objects: cloneObjs(a.objects), layers: a.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })) });
function putRoomState(a, s) { Object.assign(a, { w: s.w, h: s.h, cols: s.cols, rows: s.rows, tiles: s.tiles.slice(), objects: cloneObjs(s.objects), layers: s.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })) }); cur.layer = clamp(cur.layer, 0, a.layers.length - 1); sel = null; objSel = null; }
function growRoom(a, l, t, r, b) { // tiles added (or taken away) on each side; everything keeps its place
  const T = a.tile, c1 = a.cols + l + r, r1 = a.rows + t + b, W1 = c1 * T.w, H1 = r1 * T.h; if (c1 < 1 || r1 < 1 || c1 > 256 || r1 > 256 || W1 > 4096 || H1 > 4096) return toast('That size does not fit (up to 256 tiles and 4096 px)'), false; const s = roomState(a), dx = l * T.w, dy = t * T.h, tiles = new Int16Array(c1 * r1).fill(-1);
  for (let y = 0; y < a.rows; y++) for (let x = 0; x < a.cols; x++) if (x + l >= 0 && y + t >= 0 && x + l < c1 && y + t < r1) tiles[(y + t) * c1 + x + l] = a.tiles[y * a.cols + x]; Object.assign(a, { w: W1, h: H1, cols: c1, rows: r1, tiles }); for (const o of a.objects || []) { o.x += dx; o.y += dy; }
  for (const q of a.layers) q.cels = q.cels.map(c => { if (!c) return null; const o = new Uint32Array(W1 * H1); for (let y = 0; y < s.h; y++) { const Y = y + dy; if (Y < 0 || Y >= H1) continue; for (let x = 0; x < s.w; x++) { const X = x + dx; if (X >= 0 && X < W1) o[Y * W1 + X] = c[y * s.w + x]; } } return o; });
  pushUndo({ type: 'room', aid: a.id, before: s, after: roomState(a) }, 'Room size'); dirty(); refreshAll(); return true;
}
async function resizeRoom() {
  const a = doc, r = await ask('Room size', [{ key: 'c', label: 'Tiles across', type: 'number', value: a.cols, min: 1, max: 256 }, { key: 'r', label: 'Tiles down', type: 'number', value: a.rows, min: 1, max: 256 }, { key: 'x', label: 'Add or remove at the', type: 'select', value: 'r', options: [['l', 'Left'], ['r', 'Right']] }, { key: 'y', label: 'And at the', type: 'select', value: 't', options: [['t', 'Top'], ['b', 'Bottom']] }], 'Resize'); if (!r) return;
  const dc = r.c - a.cols, dr = r.r - a.rows; if ((dc || dr) && growRoom(a, r.x === 'l' ? dc : 0, r.y === 't' ? dr : 0, r.x === 'r' ? dc : 0, r.y === 'b' ? dr : 0)) homeView();
}
const FLOWS = ['not at all', 'like waves', 'to the left', 'to the right', 'down, like a waterfall', 'up'];
function setFlow(ts, q, i) { // seen in the game: the shore stays, the inside travels
  if (i === (q.flow || 0)) return; const before = tsState(ts); ts.terrains = terrainsOf(ts).map(x => { if (x !== q) return x; const { flow, ...rest } = x; return i ? { ...rest, flow: i } : rest; }); pushUndo({ type: 'ts', aid: ts.id, stay: true, before, after: tsState(ts) }, q.name + ' moves ' + FLOWS[i]); dirty(); buildPalette(); scheduleSave(); toast(i ? q.name + ' moves ' + FLOWS[i] + '. Tap ▶ to see it.' : q.name + ' lies still');
}
function nameGround(ts, q, name) { const before = tsState(ts); ts.terrains = terrainsOf(ts).map(x => x === q ? { ...x, name } : x); pushUndo({ type: 'ts', aid: ts.id, stay: true, before, after: tsState(ts) }, 'Rename ground'); scheduleSave(); buildPalette(); }
function terrainMenu(ts, q) {
  menu(q.name, [{ label: 'Edit its six tiles', fn: () => editTile(ts, q.t) }, { label: 'What it does: ' + COLL_NAMES[COLL.indexOf((ts.tileProps || {})[q.t] || null)] + '…', fn: () => menu(q.name + ' is…', COLL.map((k, i) => ({ label: COLL_NAMES[i], fn: () => { setCollision(ts, q.t, k); buildOpts(); } }))) },
    { label: 'How it moves: ' + FLOWS[q.flow || 0] + '…', fn: () => menu(q.name + ' moves…', FLOWS.map((s, i) => ({ label: (i === (q.flow || 0) ? '✓ ' : '') + s, fn: () => setFlow(ts, q, i) }))) },
    { label: 'Rename…', fn: async () => { const r = await ask('Rename ground', [{ key: 'n', label: 'Name', value: q.name }]); if (r && r.n.trim()) nameGround(ts, q, r.n.trim()); } },
    { label: 'Use its tiles one by one instead', fn: () => { const before = tsState(ts); ts.terrains = terrainsOf(ts).filter(x => x !== q); for (const r of roomsOf()) if (r.tilesetId === ts.id && r.tiles.includes(TERR + q.t)) { toast('Rooms still use it. Erase it there first.'); putTsState(ts, before); return; } pushUndo({ type: 'ts', aid: ts.id, stay: true, before, after: tsState(ts) }, 'Split ground'); S.tileIdx = q.t; refreshAll(); scheduleSave(); } }]);
}
