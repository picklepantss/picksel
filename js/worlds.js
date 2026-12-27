'use strict';
/* Picksel — Worlds: rooms (tile maps) built from tilesets.
   A room stores tile indices; its pixels are always rendered live from the tileset, so editing a tile anywhere
   updates every room. Pixel tools on a room draw THROUGH the map into the tileset. Collision is a tile property. */

const tsOf = a => a && a.kind === 'map' ? project.assets.find(x => x.id === a.tilesetId) || null : null;
const tsCols = ts => Math.max(1, Math.floor(ts.w / ts.tile.w));
const tsCount = ts => tsCols(ts) * Math.max(1, Math.floor(ts.h / ts.tile.h));
const COLL = [null, 'solid', 'oneway'];

function tilesArr(a) {
  const W = a.w, H = a.h, out = new Uint32Array(W * H), ts = tsOf(a);
  if (!ts || !a.tiles) return out;
  const src = composite(0, { float: false }, ts), tw = a.tile.w, th = a.tile.h, cols = tsCols(ts), n = tsCount(ts);
  for (let cy = 0; cy < a.rows; cy++) for (let cx = 0; cx < a.cols; cx++) {
    const t = a.tiles[cy * a.cols + cx]; if (t < 0 || t >= n) continue;
    const sx = (t % cols) * tw, sy = Math.floor(t / cols) * th;
    for (let y = 0; y < th; y++) {
      const Y = cy * th + y; if (Y >= H || sy + y >= ts.h) break;
      const so = (sy + y) * ts.w + sx, d = Y * W + cx * tw;
      for (let x = 0; x < tw && cx * tw + x < W; x++) out[d + x] = src[so + x];
    }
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
  if (S.tileMode === 'pick') { stroke = { tool: 'none' }; if (inside && doc.tiles[i] >= 0) { S.tileIdx = doc.tiles[i]; S.tileMode = 'paint'; saveS(); buildOpts(); buildPalette(); toast('Picked tile ' + (S.tileIdx + 1)); } return; }
  if (S.tileMode === 'fill') { stroke = { tool: 'none' }; if (inside) tilesFlood(cx, cy); return; }
  if (S.tileMode === 'collide') { stroke = { tool: 'none' }; if (inside && doc.tiles[i] >= 0) cycleCollision(ts, doc.tiles[i]); return; }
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
  const before = { ...(ts.tileProps || {}) }, cur0 = before[t] || null, next = COLL[(COLL.indexOf(cur0) + 1) % COLL.length];
  ts.tileProps = { ...before }; if (next) ts.tileProps[t] = next; else delete ts.tileProps[t];
  pushUndo({ type: 'tprops', aid: ts.id, stay: true, before, after: { ...ts.tileProps } }, 'Collision');
  toast(`Tile ${t + 1}: ${next === 'solid' ? 'solid' : next === 'oneway' ? 'one-way platform' : 'no collision'} (all copies)`);
  dirty();
}
function drawCollision(ctx) {
  const show = S.showColl || (S.tool === 'tiles' && S.tileMode === 'collide');
  if (!show || (doc.kind !== 'map' && doc.kind !== 'tileset')) return;
  const ts = doc.kind === 'map' ? tsOf(doc) : doc; if (!ts || !ts.tileProps) return;
  const z = view.zoom, tw = doc.tile.w * z, th = doc.tile.h * z;
  const mark = (X, Y, p) => {
    if (p === 'solid') { ctx.fillStyle = 'rgba(255,70,90,.32)'; ctx.fillRect(X, Y, tw, th); ctx.strokeStyle = 'rgba(255,70,90,.9)'; ctx.strokeRect(X + .5, Y + .5, tw - 1, th - 1); }
    else if (p === 'oneway') { ctx.fillStyle = 'rgba(70,160,255,.95)'; ctx.fillRect(X, Y, tw, Math.max(2, z * .6)); }
  };
  if (doc.kind === 'map') { for (let cy = 0; cy < doc.rows; cy++) for (let cx = 0; cx < doc.cols; cx++) { const t = doc.tiles[cy * doc.cols + cx]; if (t >= 0 && ts.tileProps[t]) mark(view.ox + cx * tw, view.oy + cy * th, ts.tileProps[t]); } }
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
  const { ts, tl } = s.via, tc = tl.cels[0], W = doc.w, tw = doc.tile.w, th = doc.tile.h, cols = tsCols(ts), prev = s.via.prev;
  for (let i = 0; i < s.c.length; i++) {
    if (s.c[i] === prev[i]) continue;
    const x = i % W, y = (i / W) | 0, cx = Math.floor(x / tw), cy = Math.floor(y / th);
    if (cx >= doc.cols || cy >= doc.rows) continue;
    const t = doc.tiles[cy * doc.cols + cx]; if (t < 0) continue;
    tc[(Math.floor(t / cols) * th + y % th) * ts.w + (t % cols) * tw + x % tw] = s.c[i];
  }
  const fresh = tilesArr(doc); s.c.set(fresh); s.via.prev = fresh;
}
function paintThroughEnd(s) {
  const after = s.via.tl.cels[0];
  if (!eqArr(after, s.via.tsBefore)) pushUndo({ type: 'cel', aid: s.via.ts.id, lid: s.via.tl.id, f: 0, before: s.via.tsBefore, after: after.slice(), stay: true }, 'Paint tiles');
}

/* ---------- tiles tool options bar ---------- */
function tilesOpts(o) {
  const ts = tsOf(doc);
  if (!ts) { o.append(h('span', { class: 'chip note' }, 'This room has no tileset')); return; }
  for (const [m, label] of [['paint', 'Paint'], ['erase', 'Erase'], ['rect', 'Box'], ['fill', 'Fill'], ['pick', 'Pick'], ['collide', 'Collision']]) o.append(chip(label, S.tileMode === m, () => { S.tileMode = m; saveS(); buildOpts(); req(); }));
  o.append(h('div', { class: 'sep' }), chip('Show collision', S.showColl, () => { S.showColl = !S.showColl; saveS(); buildOpts(); req(); }), chip('Edit tiles', false, () => switchAsset(ts.id)));
}
function tileTray(w) {
  const ts = tsOf(doc); if (!ts) return;
  const src = composite(0, { float: false }, ts), n = Math.min(tsCount(ts), 512);
  for (let t = 0; t < n; t++) {
    const { c, empty } = tileCanvas(ts, t, src); if (empty && t !== S.tileIdx) continue;
    c.style.width = c.style.height = '36px';
    const b = h('button', { class: 'tr' + (S.tileIdx === t ? ' on' : ''), title: 'Tile ' + (t + 1), 'aria-label': 'Tile ' + (t + 1) }, c);
    b.onclick = () => { S.tileIdx = t; if (!['paint', 'rect', 'fill'].includes(S.tileMode)) S.tileMode = 'paint'; saveS(); buildPalette(); buildOpts(); };
    w.append(b);
  }
}

/* ---------- new room ---------- */
async function newRoomDialog() {
  const sets = project.assets.filter(a => a.kind === 'tileset');
  if (!sets.length) { toast('Make a tileset first'); return newAssetDialog('tileset'); }
  const r = await ask('New room', [{ key: 'name', label: 'Name', value: 'Room ' + (project.assets.filter(a => a.kind === 'map').length + 1) },
    { key: 'ts', label: 'Tileset', type: 'select', value: sets[0].id, options: sets.map(s => [s.id, `${s.name} (${s.tile.w}×${s.tile.h})`]) },
    { key: 'cols', label: 'Width (tiles)', type: 'number', value: 20 }, { key: 'rows', label: 'Height (tiles)', type: 'number', value: 12 }], 'Create',
    'Rooms are drawn from the tileset. Draw on the room and the tile changes everywhere.');
  if (!r) return;
  const ts = project.assets.find(a => a.id === r.ts), cols = clamp(Math.round(r.cols) || 20, 1, 256), rows = clamp(Math.round(r.rows) || 12, 1, 256);
  if (cols * ts.tile.w > 4096 || rows * ts.tile.h > 4096) return toast('Room too large (max 4096px)');
  const a = mkAsset(cols * ts.tile.w, rows * ts.tile.h, r.name.trim() || 'Room', 'map');
  Object.assign(a, { tilesetId: ts.id, tile: { ...ts.tile }, cols, rows, tiles: new Int16Array(cols * rows).fill(-1) });
  a.layers[0].name = 'Details';
  addAsset(a); closeSheet(); S.tileMode = 'paint'; setTool('tiles');
  toast('Pick a tile below and paint the room');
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
  const used = [...new Set(Array.from(doc.tiles).filter(t => t >= 0))], { arr, coords } = tilesetCoords(ts, used), cols = tsCols(ts);
  const tsName = safeName(ts.name), roomName = safeName(doc.name), te = new TextEncoder();
  const cells = []; for (let cy = 0; cy < doc.rows; cy++) for (let cx = 0; cx < doc.cols; cx++) { const t = doc.tiles[cy * doc.cols + cx]; if (t >= 0) cells.push([cx, cy, t % cols, Math.floor(t / cols)]); }
  const files = [
    { name: tsName + '.png', data: await blobBytes(await canvasBlob(arrToCanvas(arr, ts.w, ts.h))) },
    { name: tsName + '.tres', data: te.encode(Formats.godotTileSet(dir + tsName + '.png', ts.tile.w, ts.tile.h, coords, tilePropsByCoord(ts))) },
  ];
  const ob = await objExportFiles(dir);
  files.push(...ob.files,
    { name: roomName + '.tscn', data: te.encode(Formats.godotRoom(dir + tsName + '.tres', roomName, cells, ob.nodes)) },
    { name: roomName + '_preview.png', data: await blobBytes(await canvasBlob(arrToCanvas(composite(0, { float: false }), doc.w, doc.h))) });
  deliver(Formats.zip(files), roomName + '_godot.zip');
}
