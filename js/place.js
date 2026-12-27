'use strict';
/* Picksel — Place: pieces in a room, by thumb.
   Drag a box and a house of that size stands there, tap and it has its usual one, drag again for the next. It stands on the street by itself, behind what
   belongs in front of it. A corner pulls it larger, and what hangs on a wall or is set into it goes with the wall. */

let hand = null; // the piece in hand ({ by, o }) while stampSource is 'piece'
const isMade = A => !!(A && A.made && Array.isArray(A.foot) && Object.hasOwn(PIECES, A.made.by)), pieceOf = A => PIECES[A.made.by], fixedSize = A => !!pieceOf(A).fixed;
// The box a piece fills in the room, without what sticks out of it.
function pieceBox(o, A) { if (fixedSize(A)) return [o.x, o.y, A.w, A.h]; const { w, h } = A.made, [fx, fy] = A.foot; return [o.flip ? o.x + A.w - fx - w : o.x + fx, o.y + fy - h, w, h]; }
const boxTo = (o, A, x, bottom) => { const [fx, fy] = A.foot, w = A.made.w; o.x = Math.round(fixedSize(A) ? x - (o.flip ? A.w - fx : fx) : o.flip ? x - A.w + fx + w : x - fx); o.y = Math.round(bottom - fy); return o; }; // its left edge (its middle, for people) and its foot

/* ---------- where it stands ---------- */
const roomPieces = r => (r.objects || []).map(o => ({ o, A: objSrc(o) })).filter(t => isMade(t.A));
const streetLine = r => { const t = roomPieces(r).find(t => t.A.made.by === 'street'); return t ? pieceBox(t.o, t.A)[1] : null; }; // where houses meet the street
function floorBelow(r, x, y) { // the ground in this column: from here down, or up when this is inside of it
  const ts = tsOf(r), T = r.tile, props = ts && ts.tileProps || {}, c = clamp(Math.floor(x / T.w), 0, r.cols - 1), full = q => { if (q < 0 || q >= r.rows || !ts || !r.tiles) return false; const v = r.tiles[q * r.cols + c], k = v < 0 ? '' : props[tileBase(ts, v)]; return k === 'solid' || k === 'oneway'; };
  let q = clamp(Math.floor(y / T.h), 0, r.rows - 1); if (full(q)) { while (full(q - 1)) q--; return q * T.h; } while (q < r.rows && !full(q)) q++; return q * T.h;
}
function landing(r, P, x, y, tap) { // the height its foot comes to
  if (P.at === 'pitch') return r.h; if (seenFrom(r) !== 'side' || P.at === 'hang' || P.at === 'air') return Math.round(y); const line = streetLine(r), floor = floorBelow(r, x, Math.min(y, r.h - 1));
  if (P.at === 'wall') { const to = line ?? floor; return tap || Math.abs(y - to) < Math.max(24, r.h * .14) ? to : Math.round(y); }
  if (line != null && y > line + 3 && y < r.h) return Math.abs(y - floor) < 7 ? floor : Math.round(y); return floor; // on the street people stand where they are put
}
const covers = (o, A, r) => objLoops(o, A) || paramsOf(A, o).far > 0 || (A.w >= r.w * .8 && A.h >= r.h * .5); // sky, hills, the street: what fills the room and is not in the way of a finger
// What stands in front of what: a tree before a wall, a wall before a house. Things without a recipe keep their places, and what hangs on something comes right after it.
const rankOf = o => { const A = objSrc(o); return isMade(A) ? pieceOf(A).rank : null; };
// The wall a sign hangs on, and the one a gate or a door is set into.
function hostOf(r, o, A) {
  if (!isMade(A)) return null; const P = pieceOf(A), hang = P.at === 'hang'; if (!hang && !P.set) return null; const [x, y, w, h] = pieceBox(o, A), X = x + w / 2, Y = hang ? y + h / 2 : y + h;
  return (r.objects || []).findLast(q => { const B = q !== o && q.id !== o.id && objSrc(q), k = isMade(B) ? pieceOf(B).rank : 0; if (k < 4 || k > 6 || k >= P.rank) return false; const [a, b, c, d] = pieceBox(q, B); return X >= a && X < a + c && (hang ? Y >= b && Y < b + d : Math.abs(Y - b - d) < 9); }) || null;
}
const standsAlone = o => { const A = objSrc(o); return isMade(A) && pieceOf(A).at !== 'hang'; };
// All that goes with a thing: what hangs on it, and what hangs on that. fall: only what cannot stay without it.
function hangers(list, id, fall) { const got = new Set([id]); for (let n = 0; n !== got.size;) { n = got.size; for (const o of list) if (o.on && got.has(o.on) && !(fall && standsAlone(o))) got.add(o.id); } got.delete(id); return list.filter(o => got.has(o.id)); }
function withoutIt(list, o) { const gone = [o, ...hangers(list, o.id, true)], ids = new Set(gone.map(q => q.id)), left = list.filter(q => !ids.has(q.id)); for (const q of left) if (q.on && ids.has(q.on)) delete q.on; return [left, gone]; } // without a wall its signs are gone and its gate stands alone
function stackIn(list, o, host, r_ = doc) {
  if (host) { o.on = host.id; const all = new Set([host, ...hangers(list, host.id)]), i = list.reduce((m, q, i) => all.has(q) ? i : m, 0); list.splice(i + 1, 0, o); return; } delete o.on;
  const r = rankOf(o); if (r == null || !o.back) return void list.push(o); let at = -1; list.forEach((q, i) => { const k = rankOf(q); if (q.back && k != null && k <= r) at = i; }); if (at < 0) at = r > 3 ? list.reduce((m, q, i) => q.back && covers(q, objSrc(q) || {}, r_) ? i : m, -1) : -1;
  while (at >= 0 && at + 1 < list.length && list[at + 1].on && list.findIndex(q => q.id === list[at + 1].on) <= at) at++; list.splice(at + 1, 0, o); // never between a wall and what hangs on it
}
// It has been moved: now it belongs to whatever it is on.
function belong(r, o) { const A = objSrc(o), l = r.objects; if (!isMade(A) || !(pieceOf(A).at === 'hang' || pieceOf(A).set)) return; const host = hostOf(r, o, A); if ((host ? host.id : undefined) === o.on) return; const tail = hangers(l, o.id); for (const q of [o, ...tail]) l.splice(l.indexOf(q), 1); stackIn(l, o, host, r); l.splice(l.indexOf(o) + 1, 0, ...tail); }
// A wall put behind a sign or a gate that is there already: from now on they belong to it.
function adopt(r, o) { for (const q of r.objects.filter(q => !q.on && q !== o)) if (hostOf(r, q, objSrc(q)) === o) belong(r, q); }
const freeName = name => { const had = new Set(project.assets.map(a => a.name)); if (!had.has(name)) return name; let n = 2; while (had.has(name + ' ' + n)) n++; return name + ' ' + n; };

/* ---------- as it was made, and what a hand has added ---------- */
const pieceSum = a => { let s = 0; for (const c of a.layers[0].cels) if (c) s = Math.imul(s, 31) + Formats.crc32(new Uint8Array(c.buffer, c.byteOffset, c.byteLength)) >>> 0; return s + ':' + a.w + 'x' + a.h; };
const freshOnes = new Map(); // the last few, because a page asks for the same one again and again
function freshPiece(made) { const key = JSON.stringify([made.by, made.w, made.h, made.o]); let a = freshOnes.get(key); if (!a) { a = makePiece(made); freshOnes.set(key, a); if (freshOnes.size > 6) freshOnes.delete(freshOnes.keys().next().value); } return a; }
const asMade = A => A.layers.length === 1 && pieceSum(A) === A.made.sum; // the sum was taken when it was made, so this holds even when a later version draws walls differently
// The pixels that are not from the recipe: painted over it, or rubbed out. They come along to its next size and look, measured from the foot. Null: too much is different to tell.
function handWork(A) {
  if (asMade(A)) return []; const old = freshPiece(A.made); if (old.made.sum !== A.made.sum || A.frames.length !== old.frames.length || A.layers.length < 1) return null; const dx = A.foot[0] - old.foot[0], dy = A.foot[1] - old.foot[1], out = []; let n = 0, all = 0;
  for (let f = 0; f < A.frames.length; f++) { const c = A.layers[0].cels[f], q = old.layers[0].cels[f], list = []; for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { const v = c ? c[y * A.w + x] : 0, X = x - dx, Y = y - dy, w = X >= 0 && Y >= 0 && X < old.w && Y < old.h && q ? q[Y * old.w + X] : 0; if (w >>> 24) all++; if (v !== w) { list.push(x - A.foot[0], y - A.foot[1], v); n++; } } out.push(list); }
  return n > all * .5 ? null : out;
}
// The sprite as another recipe makes it, with the same id, name, behavior and handwork.
function remadeAs(A, next, work = handWork(A)) {
  const old = freshPiece(A.made), B = makePiece(next, A.name); B.id = A.id; B.layers[0].id = A.layers[0].id; for (const k of ['rules', 'seam', 'ref', 'game']) if (A[k] != null) B[k] = clone(A[k]); B.tile = { ...A.tile };
  const own = clone(A.role) || {}; if (!same(own, old.role) && !(own.k !== B.role.k && old.role.k !== B.role.k)) { if (own.area && old.role.area && same(own.area, old.role.area)) own.area = B.role.area; else if (own.area && canStand(A) && same(own.area, standRole(A).area)) own.area = standRole(B).area; B.role = own; }
  if (!work || !(work.some(l => l.length) || A.layers.length > 1)) return B; const [fx, fy] = B.foot; let l = 0, t = 0, r = 0, b = 0; for (const q of work) for (let i = 0; i < q.length; i += 3) if (q[i + 2] >>> 24) { const x = q[i] + fx, y = q[i + 1] + fy; l = Math.max(l, -x); t = Math.max(t, -y); r = Math.max(r, x + 1 - B.w); b = Math.max(b, y + 1 - B.h); }
  if (l || t || r || b) { growArt(B, [l, t, r, b]); B.foot = [fx + l, fy + t]; if (B.role && B.role.area) B.role.area = [B.role.area[0] + l, B.role.area[1] + t, B.role.area[2], B.role.area[3]]; } work.forEach((q, f) => { const c = B.layers[0].cels[f]; if (c) for (let i = 0; i < q.length; i += 3) { const x = q[i] + B.foot[0], y = q[i + 1] + B.foot[1]; if (x >= 0 && y >= 0 && x < B.w && y < B.h) c[y * B.w + x] = q[i + 2]; } });
  const dx = B.foot[0] - A.foot[0], dy = B.foot[1] - A.foot[1]; for (const y of A.layers.slice(1)) B.layers.push({ ...y, cels: y.cels.map(c => { if (!c) return null; const o = new Uint32Array(B.w * B.h); for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) { const X = i + dx, Y = j + dy, v = c[j * A.w + i]; if (v >>> 24 && X >= 0 && Y >= 0 && X < B.w && Y < B.h) o[Y * B.w + X] = v; } return o; }) }); return B;
}
const PIECE_KEYS = ['made', 'foot', 'role'];

/* ---------- changing one that stands somewhere ---------- */
// Quick changes of the same kind on a page are one step back.
let lastRemake = null;
function pushRemake(entries, label, key) {
  if (bundle) { for (const e of entries) pushUndo(e); return; } const n = H && hn(H.cur), e = n && n.entry, m = lastRemake; if (!entries.length) return;
  if (m && key && m.key === key && m.node === H.cur && now() - m.t < 1500 && !n.children.length && e && e.type === 'multi') { for (const q of entries) { const had = e.entries.find(x => x.type === q.type && x.aid === q.aid); if (had && q.type !== 'asset') had.after = q.after; else if (!had) e.entries.push(q); } n.t = Date.now(); m.t = now(); scheduleHistSave(); }
  else { pushUndo({ type: 'multi', aid: null, entries }, label); lastRemake = key ? { key, node: H.cur, t: now() } : null; } updTop(); scheduleSave();
}
// change: { w, h, o }. ids: which things in this room (they show the same sprite). anchor: 'r' keeps the right side of the box where it is.
// all: everything that shows this sprite. Otherwise only these, which get a sprite of their own if others show it too. Without a room: the sprite `a`, wherever it is.
function remake(room, ids, change, { label = 'Look', all = false, anchor = 'l', key = '', a = null, replace = false } = {}) { // replace: change.o is everything that was chosen
 
  ids = [ids].flat(); const mine = room ? room.objects.filter(q => ids.includes(q.id)) : [], A = mine[0] ? objSrc(mine[0]) : a; if (!isMade(A)) return null; const next = cleanMade({ by: A.made.by, w: change.w ?? A.made.w, h: change.h ?? A.made.h, o: replace ? change.o : { ...A.made.o, ...change.o } });
  if (sameRecipe(A.made, next)) return A; const alone = all || usesOf(A.id) <= mine.length, twin = !alone && project.assets.find(q => isMade(q) && sameRecipe(q.made, next) && same(q.role, A.role) && same(q.rules, A.rules) && asMade(q)), B = twin || remadeAs(A, next), list = [];
  const put = (q, keep) => { const [x, y, w, hh] = pieceBox(q, A), mid = fixedSize(A); boxTo(q, B, mid ? q.x + (q.flip ? A.w - A.foot[0] : A.foot[0]) : keep === 'r' ? x + w - B.made.w : x, mid ? q.y + A.foot[1] : y + hh); if (q.p && canStand(A) && same(q.p, standRole(A))) q.p = standRole(B); };
  if (alone) {
    const before = snap(A), meta = grabMeta(A), rooms = roomsOf().filter(r => (r.objects || []).some(q => q.src === A.id)).map(r => [r, cloneObjs(r.objects)]); for (const [r] of rooms) for (const q of r.objects) if (q.src === A.id) put(q, ids.includes(q.id) ? anchor : 'l');
    putPicture(A, B); list.push({ type: 'doc', aid: A.id, stay: true, before, after: snap(A) }); if (!same(meta, grabMeta(A))) list.push({ type: 'meta', aid: A.id, stay: true, before: meta, after: grabMeta(A) }); for (const [r, before] of rooms) list.push({ type: 'objs', aid: r.id, stay: true, before, after: cloneObjs(r.objects) });
  } else { const before = cloneObjs(room.objects); if (!twin) { B.id = nid(); B.name = freeName(A.name.replace(/ \d+$/, '')); project.assets.splice(project.assets.indexOf(A) + 1, 0, B); list.push({ type: 'asset', aid: null, id: B.id, add: 1, at: project.assets.indexOf(B), a: null, from: doc.id, open: 0 }); } for (const q of mine) { put(q, anchor); q.src = B.id; } list.push({ type: 'objs', aid: room.id, stay: true, before, after: cloneObjs(room.objects) }); }
  pushRemake(list, label, key && key + ':' + (alone ? A.id : B.id)); compDirty = true; docVer++; if (A === doc) { refreshAll(); fit(); } req(); return alone ? A : B;
}
function putPicture(A, B) { A.w = B.w; A.h = B.h; A.layers = B.layers; A.frames = B.frames; A.tags = B.tags; A.made = clone(B.made); A.foot = B.foot.slice(); A.role = clone(B.role); if (A === doc) { cur = { layer: 0, frame: 0 }; sel = null; } }

/* ---------- the finger in the room ---------- */
const handSeed = () => { const q = PIECES[hand.by]; if (hand.any) return { look: anyBody(hand.any + hand.n * 7919) }; return q.vary && hand.n ? { seed: ((hand.o.seed ?? q.o.seed ?? 1) * 31 + 17) % 9973 + 1 } : {}; }; // every house has its own windows and cracks
function takePiece(by, o = {}, name = '') { hand = { by, o: clone(o), n: 0, name, any: by === 'person' && name === SOMEBODY ? Date.now() % 1e6 : 0 }; S.lately = [{ by, o: clone(o), name }, ...latePieces().filter(q => q.by !== by || q.name !== name)].slice(0, 9); saveS(); stampSource = 'piece'; objSel = null; setTool('objects'); buildPalette(); buildOpts(); req(); }
const latePieces = () => (S.lately || []).filter(q => q && Object.hasOwn(PIECES, q.by)); // what was placed last is one tap away
const handNote = () => { const P = PIECES[hand.by]; return P.fixed ? `Tap where ${/^(Person|Cat|Pigeon)$/.test(P.name) ? 'to put it' : 'it goes'}` : 'Drag a box, or tap'; };
function usePiece(by, o, name = PIECES[by].name) { // from the shelf
  const P = PIECES[by]; closeSheet(); if (doc.kind !== 'map') { const a = makePiece({ by, o }, freeName(name)); addAssets([a], a); setTool('pencil'); return a; }
  if (P.at === 'room') return roomPiece(by, o); takePiece(by, o, name); toast(name + ' · ' + handNote().toLowerCase());
}
// Sky, street, far houses: one tap, and the room has it. What is there already is shown with its page.
function roomPiece(by, o = {}) {
  const had = roomPieces(doc).find(t => t.A.made.by === by); setTool('objects'); stampSource = null; if (had) { objSel = had.o.id; buildPalette(); buildOpts(); req(); openLook(doc, had.o.id); return had.A; }
  const [a, q] = pieceForRoom(doc, by, o); a.name = freeName(a.name); addPiece(a, q, PIECES[by].name); return a;
}
function pieceForRoom(r, by, o = {}, twin = null, at = null) {
  const P = PIECES[by], floor = floorBelow(r, r.w / 2, 0), line = at ?? streetLine(r) ?? Math.max(0, (floor < r.h ? floor : r.h - r.tile.h) - 36), [w] = P.size, tall = { street: r.h - line, sky: r.h, city: r.h }[by] || P.size[1], a = twin && twin.made.h === tall ? twin : makePiece({ by, w, h: tall, o }), q = { id: nid(), src: a.id, x: 0, y: 0, flip: false, back: true };
  boxTo(q, a, 0, by === 'faraway' ? line + 12 : by === 'clouds' ? 206 : by === 'street' ? line + tall : r.h); return [a, q];
}
function addPiece(a, o, label, before = cloneObjs(doc.objects)) {
  const list = objsOf(doc), twin = !PIECES[a.made.by].vary && project.assets.find(q => q !== a && isMade(q) && sameRecipe(q.made, a.made) && same(q.role, a.role) && !(q.rules || []).length && asMade(q)); if (twin) { o.src = twin.id; a = twin; } // the same lamp again is the same sprite
  together(label, () => { if (!twin) addAssets([a]); if (!list.includes(o)) stackIn(list, o, hostOf(doc, o, a)); adopt(doc, o); pushUndo({ type: 'objs', before, after: cloneObjs(doc.objects) }); }); objSel = o.id; dirty(); buildPalette(); buildOpts(); return o;
}
const GRIP = 26, gripsOf = (o, A) => { if (!isMade(A) || fixedSize(A) || pieceOf(A).at === 'room') return []; const [x, y, w, h] = pieceBox(o, A), low = pieceOf(A).at === 'hang' || pieceOf(A).at === 'air'; return [[0, 0, x, y], [1, low ? 1 : 0, x + w, low ? y + h : y]]; }; // two corners to pull; whatever stands on the ground keeps its foot there
const gripAt = (g, z) => [view.ox + g[2] * z + (g[0] ? 9 : -9), view.oy + g[3] * z + (g[1] ? 9 : -9)];
function pieceBegin(x, y) { // answers whether the touch was for a piece
  const o = objsOf(doc).find(q => q.id === objSel), A = o && objSrc(o), before = cloneObjs(doc.objects), z = view.zoom, X = view.ox + x * z, Y = view.oy + y * z;
  if (isMade(A)) {
    const near = gripsOf(o, A).map(g => [g, Math.hypot(gripAt(g, z)[0] - X, gripAt(g, z)[1] - Y)]).sort((a, b) => a[1] - b[1])[0]; if (near && near[1] < GRIP) { const [g] = near, box = pieceBox(o, A); stroke = { tool: 'objects', grip: g, o, A, box, work: handWork(A), before, dx: x - g[2], dy: y - g[3], t0: now(), moved: false, label: 'Size of ' + A.name }; req(); return true; }
  }
  if (stampSource !== 'piece' || !hand) return false; const P = PIECES[hand.by];
  if (A && A.made && A.made.by === hand.by) { const [bx, by, w, h] = pieceBox(o, A); if (x >= bx && y >= by && x < bx + w && y < by + h) return false; } // what was just made is moved, not covered by another one
  stroke = { tool: 'objects', piece: P, before, x0: x, y0: y, dx: 0, dy: 0, t0: now(), moved: false, label: hand.name || P.name }; objSel = null; if (P.fixed) pieceShow(stroke, x, y); buildOpts(); req(); return true;
}
// Under the finger there is always the real thing, drawn anew when its size has changed, at most once for every picture on the screen.
function pieceMove(x, y) {
  const s = stroke; if (!s.piece && !s.grip) return false; s.moved = true; s.at = [x, y]; if (s.due) return true; s.due = requestAnimationFrame(() => { s.due = 0; if (stroke === s) { if (s.grip) gripShow(s); else pieceShow(s, ...s.at); } }); return true;
}
function pieceShow(s, x, y, tap) {
  const P = s.piece, r = doc, base = { ...hand.o, ...handSeed(), ...(P.at === 'pitch' && streetLine(r) != null ? { ground: r.h - streetLine(r) } : {}) }; let w, h, left, foot;
  if (P.fixed) { [w, h] = P.size; left = x - s.dx; foot = landing(r, P, x, y, false); }
  else if (tap) { [w, h] = fitPiece(hand.by, ...P.size); left = Math.round(x - w / 2); foot = P.at === 'hang' || P.at === 'air' ? Math.round(y + h / 2) : landing(r, P, x, y, true); }
  else { const top = Math.min(s.y0, y), low = Math.max(s.y0, y); foot = landing(r, P, (s.x0 + x) / 2, low, false); const flat = P.wide || Math.abs(y - s.y0) < 3; [w, h] = fitPiece(hand.by, Math.abs(x - s.x0), flat ? P.size[1] * Math.abs(x - s.x0) / P.size[0] : foot - top); left = x < s.x0 ? s.x0 - w : s.x0; if (P.ratio) left = Math.round((s.x0 + x) / 2 - w / 2); if (P.at === 'hang' || P.at === 'air') foot = y < s.y0 && !flat ? s.y0 : Math.round((flat ? s.y0 : top) + h); }
  const list = objsOf(doc), old = s.A; if (!old || old.made.w !== w || old.made.h !== h) { const a = makePiece({ by: hand.by, w, h, o: base }, old ? old.name : freeName(hand.name || P.name)); a.id = old ? old.id : nid(); if (old) project.assets[project.assets.indexOf(old)] = a; else project.assets.push(a); s.A = a; }
  if (!s.o) s.o = { id: nid(), src: s.A.id, x: 0, y: 0, flip: false, back: !P.front }; boxTo(s.o, s.A, left, foot); if (list.includes(s.o)) list.splice(list.indexOf(s.o), 1); stackIn(list, s.o, hostOf(doc, s.o, s.A)); sizeNote(P, w, h); dirty(true);
}
function sizeNote(P, w, h) { const n = $('opts').querySelector('.note'); if (n && !P.fixed) n.textContent = `${w} × ${h}`; }
function gripShow(s) {
  const [gx, gy] = s.grip, [bx, by, bw, bh] = s.box, [x, y] = s.at, X = x - s.dx, Y = y - s.dy, P = pieceOf(s.A), now_ = objSrc(s.o); let w = gx ? X - bx : bx + bw - X, h = gy ? Y - by : by + bh - Y; [w, h] = fitPiece(s.A.made.by, w, h);
  if (now_.made.w !== w || now_.made.h !== h) { const B = remadeAs(s.A, { ...s.A.made, w, h }, s.work); if (s.own == null && usesOf(s.A.id) > 1) { s.own = nid(); project.assets.push(B); } if (s.own) { B.id = s.own; const i = project.assets.findIndex(a => a.id === s.own); project.assets[i] = B; s.o.src = s.own; } else project.assets[project.assets.findIndex(a => a.id === s.A.id)] = B; }
  const B = objSrc(s.o); boxTo(s.o, B, gx ? bx : bx + bw - w, gy ? by + h : by + bh); sizeNote(P, w, h); dirty(true);
}
function pieceTakeBack(s) { // as if the finger had never been here
  if (s.due) cancelAnimationFrame(s.due); s.due = 0; doc.objects = s.before; if (s.grip) { if (s.own) project.assets = project.assets.filter(a => a.id !== s.own); else { const i = project.assets.findIndex(a => a.id === s.A.id); project.assets[i] = s.A; } } else if (s.A) project.assets = project.assets.filter(a => a.id !== s.A.id); docVer++; dirty(true);
}
function pieceEnd(s) {
  if (s.grip) { if (s.due) { cancelAnimationFrame(s.due); s.due = 0; gripShow(s); } const B = s.moved && objSrc(s.o); if (!B || (B.made.w === s.A.made.w && B.made.h === s.A.made.h)) { pieceTakeBack(s); objSel = s.o.id; buildOpts(); return; } const { w, h } = B.made; pieceTakeBack(s); remake(doc, s.o.id, { w, h }, { label: s.label, anchor: s.grip[0] ? 'l' : 'r' }); if (s.grip[1]) { const o = doc.objects.find(q => q.id === s.o.id), A = objSrc(o), [bx, by] = s.box; if (pieceBox(o, A)[1] !== by) { boxTo(o, A, pieceBox(o, A)[0], by + h); fixLast(); } } objSel = s.o.id; dirty(); buildPalette(); buildOpts(); return; }
  if (s.due) { cancelAnimationFrame(s.due); s.due = 0; } pieceShow(s, ...(s.moved ? s.at : [s.x0, s.y0]), !s.moved); const { A, o } = s; project.assets = project.assets.filter(a => a.id !== A.id); doc.objects = s.before; hand.o = clone(A.made.o); hand.n++; addPiece(A, o, A.name, cloneObjs(s.before));
}
const fixLast = () => { const e = hn(H.cur).entry, q = (e.entries || [e]).findLast(q => q.type === 'objs' && q.aid === doc.id); if (q) q.after = cloneObjs(doc.objects); };
function drawGrips(ctx, o, A) { for (const g of gripsOf(o, A)) { const [x, y] = gripAt(g, view.zoom); ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#14200a'; ctx.stroke(); } }
