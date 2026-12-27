'use strict';
/* Picksel — Worlds: rooms (tile maps) built from tilesets.
   A room stores tile indices; its pixels are always rendered live from the tileset, so editing a tile anywhere
   updates every room. Pixel tools on a room draw THROUGH the map into the tileset. Collision is a tile property. */

const tsOf = a => a && a.kind === 'map' ? project.assets.find(x => x.id === a.tilesetId) || null : null;
const tsCols = ts => Math.max(1, Math.floor(ts.w / ts.tile.w));
const tsCount = ts => tsCols(ts) * Math.max(1, Math.floor(ts.h / ts.tile.h));
const COLL = [null, 'solid', 'oneway', 'hurt', 'ladder', 'water'];

function tilesArr(a) {
  const W = a.w, H = a.h, out = new Uint32Array(W * H), ts = tsOf(a);
  if (!ts || !a.tiles) return out;
  const src = composite(0, { float: false }, ts), tw = a.tile.w, th = a.tile.h, n = tsCount(ts);
  for (let cy = 0; cy < a.rows; cy++) for (let cx = 0; cx < a.cols; cx++) {
    const v = a.tiles[cy * a.cols + cx]; if (v < 0) continue;
    if (v < TERR) { if (v < n) copyCell(src, ts.w, ts, v, null, out, W, cx * tw, cy * th, H); }
    else if (terrainOk(ts, v - TERR)) copyCell(src, ts.w, ts, v - TERR, quarters(a, cx, cy, v), out, W, cx * tw, cy * th, H);
  }
  return out;
}
function tileCanvas(ts, t, src) {
  const tw = ts.tile.w, th = ts.tile.h, cols = tsCols(ts), sx = (t % cols) * tw, sy = Math.floor(t / cols) * th, a = new Uint32Array(tw * th);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) a[y * tw + x] = src[(sy + y) * ts.w + sx + x] || 0;
  const c = arrToCanvas(mapArr(a, displayFn()), tw, th); c.style.cssText = 'width:30px;height:30px;image-rendering:pixelated;display:block';
  return { c, empty: isEmpty(a) };
}

/* ---------- Tiles tool ---------- */
function cellXY(x, y) { return [Math.floor(x / doc.tile.w), Math.floor(y / doc.tile.h)]; }
function tilesBegin(x, y) {
  const ts = tsOf(doc); if (!ts) { toast('This room has no tileset'); stroke = { tool: 'none' }; return; }
  const [cx, cy] = cellXY(x, y), inside = cx >= 0 && cy >= 0 && cx < doc.cols && cy < doc.rows, i = cy * doc.cols + cx;
  if (S.tileMode === 'pick') { stroke = { tool: 'none' }; if (inside && doc.tiles[i] >= 0) { S.tileIdx = doc.tiles[i]; S.tileMode = 'paint'; saveS(); buildOpts(); buildPalette(); const g = terrainsOf(ts).find(q => TERR + q.t === S.tileIdx); toast('Picked ' + (g ? g.name.toLowerCase() : 'tile ' + (S.tileIdx + 1))); } return; }
  if (S.tileMode === 'fill') { stroke = { tool: 'none' }; if (inside) tilesFlood(cx, cy); return; }
  if (S.tileMode === 'collide') { stroke = { tool: 'none' }; if (inside && doc.tiles[i] >= 0) { const t = tileBase(ts, doc.tiles[i]), k = S.collKind === undefined ? 'solid' : S.collKind; setCollision(ts, t, k); toast('Every copy of this ' + (doc.tiles[i] >= TERR ? 'ground' : 'tile') + ': ' + COLL_NAMES[COLL.indexOf(k)].toLowerCase()); } return; }
  stroke = { tool: 'tiles', before: doc.tiles.slice(), sc: [cx, cy], lc: null, t0: now(), moved: false };
  tilesMove(x, y);
}
function tilesFlood(cx, cy) {
  const T = doc.tiles, C = doc.cols, before = T.slice(), from = T[cy * C + cx], st = [cy * C + cx]; if (from === S.tileIdx) return;
  while (st.length) { const i = st.pop(); if (T[i] !== from) continue; T[i] = S.tileIdx; const x = i % C; if (x > 0) st.push(i - 1); if (x < C - 1) st.push(i + 1); if (i >= C) st.push(i - C); if (i + C < T.length) st.push(i + C); }
  pushUndo({ type: 'tiles', before, after: T.slice() }, 'Fill tiles'); dirty();
}
function tilesMove(x, y) {
  const s = stroke, [cx, cy] = cellXY(x, y);
  if (s.lc && s.lc[0] === cx && s.lc[1] === cy) return;
  const v = S.tileMode === 'erase' ? -1 : S.tileIdx;
  const set = (X, Y) => { if (X >= 0 && Y >= 0 && X < doc.cols && Y < doc.rows) doc.tiles[Y * doc.cols + X] = v; };
  if (S.tileMode === 'rect') { doc.tiles.set(s.before); const [ax, ay] = s.sc; for (let Y = Math.min(ay, cy); Y <= Math.max(ay, cy); Y++) for (let X = Math.min(ax, cx); X <= Math.max(ax, cx); X++) set(X, Y); }
  else for (const [X, Y] of s.lc ? linePts(s.lc[0], s.lc[1], cx, cy) : [[cx, cy]]) set(X, Y);
  s.lc = [cx, cy]; s.moved = true; dirty(true);
}
function tilesEnd(s) {
  if (!eqArr(s.before, doc.tiles)) pushUndo({ type: 'tiles', before: s.before, after: doc.tiles.slice() }, S.tileMode === 'erase' ? 'Erase tiles' : 'Place tiles');
  dirty();
}

/* ---------- collision ---------- */
function cycleCollision(ts, t) {
  setCollision(ts, t, COLL[(COLL.indexOf((ts.tileProps || {})[t] || null) + 1) % COLL.length]);
}
const UNSEEN_TILES = { solid: 'Solid, not drawn', oneway: 'To stand on, not drawn', hurt: 'Hurts, not drawn', ladder: 'To climb, not drawn', water: 'Water, not drawn' };
// What a tile does, over its picture: red cannot be walked through, a blue edge carries, orange hurts.
function tileMark(ctx, X, Y, tw, th, z, p) {
  if (p === 'solid') { ctx.fillStyle = 'rgba(255,70,90,.32)'; ctx.fillRect(X, Y, tw, th); ctx.strokeStyle = 'rgba(255,70,90,.9)'; ctx.strokeRect(X + .5, Y + .5, tw - 1, th - 1); }
  else if (p === 'oneway') { ctx.fillStyle = 'rgba(70,160,255,.95)'; ctx.fillRect(X, Y, tw, Math.max(2, z * .6)); }
  else if (p === 'hurt') { ctx.fillStyle = 'rgba(255,176,32,.35)'; ctx.fillRect(X, Y, tw, th); ctx.strokeStyle = 'rgba(255,176,32,.95)'; ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = X + tw * i / 3; ctx.moveTo(x, Y + th); ctx.lineTo(x + tw / 6, Y + th * .35); ctx.lineTo(x + tw / 3, Y + th); } ctx.stroke(); }
  else if (p === 'water') { ctx.fillStyle = 'rgba(60,200,255,.28)'; ctx.fillRect(X, Y, tw, th); ctx.strokeStyle = 'rgba(120,225,255,.95)'; ctx.beginPath(); for (const y of [.3, .65]) { ctx.moveTo(X, Y + th * y); for (let i = 1; i <= 4; i++) ctx.quadraticCurveTo(X + tw * (i - .5) / 4, Y + th * (y + (i % 2 ? -.14 : .14)), X + tw * i / 4, Y + th * y); } ctx.stroke(); }
  else if (p === 'ladder') { ctx.strokeStyle = 'rgba(155,211,90,.95)'; ctx.beginPath(); for (const x of [.25, .75]) { ctx.moveTo(X + tw * x, Y); ctx.lineTo(X + tw * x, Y + th); } for (const y of [.2, .5, .8]) { ctx.moveTo(X + tw * .25, Y + th * y); ctx.lineTo(X + tw * .75, Y + th * y); } ctx.stroke(); }
}
function markTile(c, p) { c.width = c.height = 36; tileMark(c.getContext('2d'), 0, 0, 36, 36, 5, p); }
function drawCollision(ctx) {
  const show = S.showColl || (S.tool === 'tiles' && (S.tileMode === 'collide' || (doc.kind === 'map' && isUnseen(tsOf(doc))))); // ground that is not drawn is marked while one builds with it
  if (!show || (doc.kind !== 'map' && doc.kind !== 'tileset')) return;
  const ts = doc.kind === 'map' ? tsOf(doc) : doc; if (!ts || !ts.tileProps) return;
  const z = view.zoom, tw = doc.tile.w * z, th = doc.tile.h * z;
  const mark = (X, Y, p) => tileMark(ctx, X, Y, tw, th, z, p);
  if (doc.kind === 'map') { for (let cy = 0; cy < doc.rows; cy++) for (let cx = 0; cx < doc.cols; cx++) { const t = tileBase(ts, doc.tiles[cy * doc.cols + cx]); if (t >= 0 && ts.tileProps[t]) mark(view.ox + cx * tw, view.oy + cy * th, ts.tileProps[t]); } }
  else { const cols = tsCols(ts); for (const [t, p] of Object.entries(ts.tileProps)) mark(view.ox + (t % cols) * tw, view.oy + Math.floor(t / cols) * th, p); }
}

/* ---------- drawing THROUGH the room into the tileset ---------- */
function paintThroughBegin() {
  const ts = tsOf(doc); if (!ts) { toast('This room has no tileset'); return null; }
  const tl = [...ts.layers].reverse().find(l => l.visible && !l.locked);
  if (!tl) { toast('Tileset has no editable layer'); return null; }
  const tc = tl.cels[0] || (tl.cels[0] = new Uint32Array(ts.w * ts.h)), proxy = tilesArr(doc);
  return { c: proxy, via: { ts, tl, tsBefore: tc.slice(), prev: proxy.slice() } };
}
function propagateTiles(s) {
  const { ts, tl } = s.via, tc = tl.cels[0], W = doc.w, prev = s.via.prev, memo = new Map();
  for (let i = 0; i < s.c.length; i++) {
    if (s.c[i] === prev[i]) continue;
    const at = tileHome(doc, ts, i % W, (i / W) | 0, memo); if (at >= 0) tc[at] = s.c[i];
  }
  const fresh = tilesArr(doc); s.c.set(fresh); s.via.prev = fresh;
}
function paintThroughEnd(s) {
  const after = s.via.tl.cels[0];
  if (!eqArr(after, s.via.tsBefore)) pushUndo({ ...celStep({ lid: s.via.tl.id, f: 0, before: s.via.tsBefore, after }, s.via.ts.w), aid: s.via.ts.id, stay: true }, 'Paint tiles');
}

/* ---------- tiles tool options bar ---------- */
function tilesOpts(o) {
  const ts = tsOf(doc);
  if (!ts) { o.append(h('span', { class: 'chip note' }, 'This room has no tileset')); return; }
  if (S.tileMode === 'collide') { // choose what a tile does, then tap tiles in the room
    o.append(chip('Done', false, () => { S.tileMode = 'paint'; saveS(); buildOpts(); req(); }, 'back')); COLL.forEach((k, i) => o.append(chip(COLL_NAMES[i], (S.collKind === undefined ? 'solid' : S.collKind) === k, () => { S.collKind = k; saveS(); buildOpts(); }))); return;
  }
  for (const [m, label] of [['paint', 'Paint'], ['erase', 'Erase'], ['rect', 'Box'], ['fill', 'Fill'], ['pick', 'Pick']]) o.append(chip(label, S.tileMode === m, () => { S.tileMode = m; saveS(); buildOpts(); req(); }));
  const t = tileBase(ts, S.tileIdx), k = (ts.tileProps || {})[t] || null;
  o.append(h('div', { class: 'sep' }), chip(COLL_NAMES[COLL.indexOf(k)], !!k, () => menu(S.tileIdx >= TERR ? 'This ground is…' : 'Tile ' + (t + 1) + ' is…', COLL.map((q, i) => ({ label: (q === k ? '✓ ' : '') + ['Open: nothing stops you', 'Solid: walls and floors', 'Ledge: jump up through it, stand on it', 'Hurts: spikes and lava', 'Ladder: climb up and down', 'Water: swim in it'][i], fn: () => { setCollision(ts, t, q); buildOpts(); } }))), null, 'What this tile does'),
    chip('Edit it', false, () => editTile(ts, t)), chip('Collision', S.showColl, () => { S.showColl = !S.showColl; saveS(); buildOpts(); req(); }, null, 'Show what every tile does'), ...reachChips(), chip('Set by tapping', false, () => { S.tileMode = 'collide'; saveS(); buildOpts(); req(); }));
}
function tileTray(w) {
  const ts = tsOf(doc); if (!ts) return;
  const src = composite(0, { float: false }, ts), n = Math.min(tsCount(ts), 512), C = tsCols(ts), parts = new Set(terrainsOf(ts).flatMap(q => [0, 1].flatMap(i => [0, 1, 2].map(j => q.t + i + j * C)))), use = v => { S.tileIdx = v; if (!['paint', 'rect', 'fill'].includes(S.tileMode)) S.tileMode = 'paint'; saveS(); buildPalette(); buildOpts(); };
  for (const q of terrainsOf(ts)) {
    if (!terrainOk(ts, q.t)) continue; const c = terrainThumb(ts, q.t, ['##', '##'], src); c.style.cssText = 'width:36px;height:36px'; const b = h('button', { class: 'tr' + (S.tileIdx === TERR + q.t ? ' on' : ''), title: q.name, 'aria-label': 'Ground: ' + q.name }, c);
    longPress(b, () => terrainMenu(ts, q), () => use(TERR + q.t)); b.addEventListener('click', e => { if (!e.detail) use(TERR + q.t); }); w.append(b);
  }
  for (let t = 0; t < n; t++) {
    if (parts.has(t) && t !== S.tileIdx) continue;
    const { c, empty } = tileCanvas(ts, t, src), does = empty && (ts.tileProps || {})[t]; if (empty && !does && t !== S.tileIdx) continue; const name = does ? UNSEEN_TILES[does] : 'Tile ' + (t + 1); if (does) markTile(c, does);
    c.style.width = c.style.height = '36px';
    const b = h('button', { class: 'tr' + (S.tileIdx === t ? ' on' : ''), title: name, 'aria-label': name }, c);
    b.onclick = () => use(t);
    w.append(b);
  }
  const add = h('button', { class: 'tr', title: 'New tile or ground', 'aria-label': 'New tile or ground', html: I('plus') }); add.onclick = tileAdd; w.append(add);
}

/* ---------- Godot export: TileMap scene + TileSet with collision ---------- */
function tilePropsByCoord(ts) {
  const out = {}, cols = tsCols(ts);
  for (const [t, p] of Object.entries(ts.tileProps || {})) out[`${t % cols}:${Math.floor(t / cols)}`] = p;
  return out;
}
function tilesetCoords(ts, extra = []) {
  const arr = composite(0, { float: false }, ts), tw = ts.tile.w, th = ts.tile.h, cols = tsCols(ts), rows = Math.floor(ts.h / th), set = new Set(extra);
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    let any = false; for (let y = 0; y < th && !any; y++) for (let x = 0; x < tw; x++) if (arr[(ty * th + y) * ts.w + tx * tw + x] >>> 24) { any = true; break; }
    if (any) set.add(ty * cols + tx);
  }
  for (const t of Object.keys(ts.tileProps || {})) set.add(+t);
  return { arr, coords: [...set].sort((a, b) => a - b).map(t => [t % cols, Math.floor(t / cols)]) };
}
async function exportRoom() {
  const ts = tsOf(doc); if (!ts) return toast('This room has no tileset');
  const r = await ask('Godot room', [{ key: 'dir', label: 'Godot folder', value: S.godotDir || 'res://' }], 'Export',
    'A scene with the TileMap, its TileSet (.tres with collision), the tileset PNG, and every placed object as a Sprite2D. In Godot 4.3+, accept the offer to convert TileMap to TileMapLayer.');
  if (!r) return; const dir = godotDir(r.dir);
  const E = expandTiles(ts, [doc], false), cols = E.cols, T = E.at(doc), arr = E.arr, coords = [], seen = new Set(Array.from(T).filter(t => t >= 0)), solidOf = {};
  E.kinds.forEach((k, t) => { const at = [t % cols, Math.floor(t / cols)]; if (seen.has(t) || k || (t < tsCount(ts) && !tileCanvas(ts, t, arr).empty)) coords.push(at); if (k) solidOf[at.join(':')] = k; });
  const tsName = safeName(ts.name), roomName = safeName(doc.name), te = new TextEncoder();
  const cells = []; for (let cy = 0; cy < doc.rows; cy++) for (let cx = 0; cx < doc.cols; cx++) { const t = T[cy * doc.cols + cx]; if (t >= 0) cells.push([cx, cy, t % cols, Math.floor(t / cols)]); }
  const files = [
    { name: tsName + '.png', data: await Formats.png(arr, E.w, E.h) },
    { name: tsName + '.tres', data: te.encode(Formats.godotTileSet(dir + tsName + '.png', ts.tile.w, ts.tile.h, coords, solidOf)) },
  ];
  const ob = await objExportFiles(dir);
  files.push(...ob.files,
    { name: roomName + '.tscn', data: te.encode(Formats.godotRoom(dir + tsName + '.tres', roomName, cells, ob.nodes)) },
    { name: roomName + '_preview.png', data: await Formats.png(composite(0, { float: false }), doc.w, doc.h) });
  deliver(Formats.zip(files), roomName + '_godot.zip');
}
