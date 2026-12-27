'use strict';
/* Picksel — Objects: sprites placed freely in a room, off the tile grid.
   Every placed object is a LINK to its sprite: edit the sprite once and every copy, in every room, updates.
   Objects sit in front of the tiles, or behind them (show through empty tile pixels — backdrops, skylines). */

let stampSource = null;
let objSel = null; // id of the selected object in the active room
const objsOf = a => a.objects || (a.objects = []);
const objSrc = o => project.assets.find(a => a.id === o.src && a.kind === 'sprite') || null;
const cloneObjs = os => (os || []).map(o => { const c = { ...o }; if (o.p) c.p = clone(o.p); if (o.r) c.r = clone(o.r); return c; });
const partSources = () => project.assets.filter(a => a.kind === 'sprite' && !(isMade(a) && !fixedSize(a))); // walls and trees come in every size, so they are taken from the shelf again

/* ---------- a room as one picture ----------
   Back things, tiles over them, then front things. A room can be large and full: what was drawn last is kept, and while something in the open room
   is dragged or painted only the places that have changed are drawn again. */
const roomThings = a => (a.objects || []).map(o => { const A = objSrc(o); return A && { A, x: o.x, y: o.y, flip: !!o.flip, back: !!o.back, loop: objLoops(o, A) }; }).filter(Boolean); // hills that repeat in the game repeat here too
function drawThings(out, W, list, back, [X0, Y0, X1, Y1], pics = new Map()) {
  for (const t of list) {
    const { A, flip } = t, w = A.w, y0 = Math.max(Y0, t.y), y1 = Math.min(Y1, t.y + A.h); if (t.back !== back || y0 >= y1 || (!t.loop && (t.x >= X1 || t.x + w <= X0))) continue;
    let px = pics.get(A); if (!px) pics.set(A, px = composite(0, { float: false }, A));
    for (let left = t.loop ? t.x - Math.ceil((t.x - X0) / w) * w : t.x; left < X1; left += w) {
      const x0 = Math.max(X0, left), x1 = Math.min(X1, left + w);
      for (let y = y0; y < y1; y++) { const row = (y - t.y) * w, to = y * W; for (let x = x0; x < x1; x++) { const s = px[row + (flip ? w - 1 - x + left : x - left)]; if (s >= 0xFF000000) out[to + x] = s; else if (s >>> 24) blendPx(out, to + x, s, 255); } }
      if (!t.loop) break;
    }
  }
}
let roomKept = null;
function roomArr(a) {
  const { w: W, h: H } = a, ts = tsOf(a), src = ts && a.tiles ? composite(0, { float: false }, ts) : new Uint32Array(0), things = roomThings(a), open = a === doc, was = open && roomKept && roomKept.a === a && roomKept.ver === docVer && roomKept.W === W && roomKept.H === H && eqArr(roomKept.src, src) ? roomKept : null;
  const cells = a.tiles || new Int16Array(0), T = was && eqArr(was.cells, cells) ? was.T : tilesArr(a), out = was ? was.out : new Uint32Array(W * H), pics = was ? was.pics : new Map(); let parts = was ? changedParts(was, things, cells, a) : null;
  if (!parts || parts.reduce((n, [x0, y0, x1, y1]) => n + (x1 - x0) * (y1 - y0), 0) > W * H * .7) parts = [[0, 0, W, H]];
  for (const p of parts) {
    const [x0, y0, x1, y1] = p; if (was) for (let y = y0; y < y1; y++) out.fill(0, y * W + x0, y * W + x1); drawThings(out, W, things, true, p, pics);
    for (let y = y0; y < y1; y++) for (let i = y * W + x0, e = y * W + x1; i < e; i++) { const s = T[i]; if (s >= 0xFF000000) out[i] = s; else if (s >>> 24) blendPx(out, i, s, 255); } drawThings(out, W, things, false, p, pics);
  }
  if (!open) return out; roomKept = { a, ver: docVer, W, H, src, things, cells: cells.slice(), T, out, pics }; if (pics.size > things.length + 12) { const seen = new Set(things.map(t => t.A)); for (const A of pics.keys()) if (!seen.has(A)) pics.delete(A); } return out.slice();
}
// Where the room looks different now: the places things have left and reached, and the tiles that are others.
function changedParts(was, things, cells, a) {
  const { W, H, things: old } = was, parts = [], same_ = (p, q) => p.A === q.A && p.x === q.x && p.y === q.y && p.flip === q.flip && p.back === q.back && p.loop === q.loop, add = (x0, y0, x1, y1) => { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); if (x0 >= x1 || y0 >= y1) return; const area = p => (p[2] - p[0]) * (p[3] - p[1]); for (const p of parts) { const u = [Math.min(p[0], x0), Math.min(p[1], y0), Math.max(p[2], x1), Math.max(p[3], y1)]; if (area(u) <= area(p) + (x1 - x0) * (y1 - y0)) { p.splice(0, 4, ...u); return; } } parts.push([x0, y0, x1, y1]); };
  let i = 0, j = 0; const n = Math.min(old.length, things.length); while (i < n && same_(old[i], things[i])) i++; while (j < n - i && same_(old[old.length - 1 - j], things[things.length - 1 - j])) j++;
  for (const l of [old, things]) for (const t of l.slice(i, l.length - j)) if (t.loop) add(0, t.y, W, t.y + t.A.h); else add(t.x, t.y, t.x + t.A.w, t.y + t.A.h);
  if (!eqArr(was.cells, cells)) { if (was.cells.length !== cells.length) return null; const { cols, tile: q } = a; let c0 = 1e9, r0 = 1e9, c1 = -1, r1 = -1; for (let k = 0; k < cells.length; k++) if (cells[k] !== was.cells[k]) { const c = k % cols, r = (k / cols) | 0; c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); } add((c0 - 1) * q.w, (r0 - 1) * q.h, (c1 + 2) * q.w, (r1 + 2) * q.h); } // ground looks at its neighbors for its edges
  return parts;
}

// The same for other programs, one layer for each: what stands behind, the tiles, what stands in front, and what is drawn over the room.
function roomLayers(a) {
  const layer = (name, px) => ({ ...mkLayer(name, a.frames.length), cels: a.frames.map(() => px) }), some = back => { const px = new Uint32Array(a.w * a.h); drawThings(px, a.w, roomThings(a), back, [0, 0, a.w, a.h]); return px; };
  return [layer('Behind', some(true)), layer('Tiles', tilesArr(a)), layer('In front', some(false))].filter(l => !isEmpty(l.cels[0])).concat(a.layers);
}

/* ---------- Objects tool ---------- */
// A finger means what can be seen under it, as in the game. Something small also answers from close by, because something large can be touched anywhere.
// Last comes the dashed frame, for what is empty or see-through at that place.
function objHit(x, y) {
  const m = 10 / view.zoom, r = Math.ceil(m), X = Math.floor(x), Y = Math.floor(y), free = o => { const A = objSrc(o); return !!A && (!o.back || S.moveBackdrop || o.id === objSel || !covers(o, A, doc)); }, all = objsOf(doc).filter(free), T = all.some(o => o.back) ? roomKept && roomKept.a === doc && !stroke ? roomKept.T : tilesArr(doc) : null, order = [...all.filter(o => !o.back).reverse(), ...all.filter(o => o.back).reverse()];
  const near = order.filter(o => { const A = objSrc(o); return objLoops(o, A) || (x >= o.x - m && x < o.x + A.w + m && y >= o.y - m && y < o.y + A.h + m); }).map(o => { const A = objSrc(o), b = pictureBox(A), loop = objLoops(o, A); return { o, A, px: composite(0, { float: false }, A), loop, small: !loop && Math.max(b[2], b[3]) * view.zoom <= 56, b: [o.x + (o.flip ? A.w - b[0] - b[2] : b[0]), o.y + b[1], b[2], b[3]], d: Infinity }; });
  const at = (X, Y) => near.find(({ o, A, px, loop }) => { let u = X - o.x; const v = Y - o.y; if (loop) u = ((u % A.w) + A.w) % A.w; return u >= 0 && v >= 0 && u < A.w && v < A.h && px[v * A.w + (o.flip ? A.w - 1 - u : u)] >>> 24 && !(o.back && X >= 0 && Y >= 0 && X < doc.w && Y < doc.h && T[Y * doc.w + X] >>> 24); });
  const here = at(X, Y); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j), q = d <= m && at(X + i, Y + j); if (q && d < q.d) q.d = d; }
  for (const q of near) if (q.small) { const [a, b, c, h] = q.b, d = Math.hypot(Math.max(a - X, 0, X - a - c + 1), Math.max(b - Y, 0, Y - b - h + 1)); if (d > m || d >= q.d) continue; let see = false; for (let v = 0; v < h && !see; v++) for (let u = 0; u < c && !see; u++) see = at(a + u, b + v) === q; if (see) q.d = d; }
  const by = near.filter(q => q.d < Infinity).sort((a, b) => a.d - b.d), tiny = by.find(q => q.small && (!here || q.d <= m * .6)), q = here && here.small ? here : tiny || here || by[0]; if (q) return q.o;
  const inside = (o, m) => { const A = objSrc(o); return x >= o.x - m && y >= o.y - m && x < o.x + A.w + m && y < o.y + A.h + m; }; return order.find(o => inside(o, 0)) || order.find(o => inside(o, m)) || null;
}
const objLoops = (o, A) => roleOf(A).k === 'scenery' && !!paramsOf(A, o).loop;
function objPlaceAt(o, A, x, y) {
  let nx = Math.round(x), ny = Math.round(y);
  if (S.objGrid) { const tw = doc.tile.w, th = doc.tile.h; nx = Math.round(nx / tw) * tw; ny = Math.round((ny + A.h) / th) * th - A.h; } // sits on the tile line
  else if (isMade(A)) { const P = pieceOf(A), [bx, by, w, h] = pieceBox({ ...o, x: nx, y: ny }, A), foot = by + (fixedSize(A) ? A.foot[1] : h); if (S.stand !== false && P.at !== 'room') ny += landing(doc, P, bx + w / 2, foot, false) - foot; }
  else { const g = standAt(doc, A, nx, ny, o.id); if (g != null) ny = g; }
  o.x = nx; o.y = ny;
}
// Seen from the side, whatever is let go close to a floor stands on it: on ground, a platform or a crate. Answers where its picture goes then.
function standAt(r, A, x, y, id) {
  if (S.stand === false || seenFrom(r) !== 'side') return null; const ts = tsOf(r), T = r.tile, [bx, by, bw, bh] = pictureBox(A), l = x + bx, foot = y + by + bh, slack = Math.max(3, Math.round(T.h * .4)), props = ts && ts.tileProps || {}; let best = null, d = slack + 1;
  const kind = (c, w) => { if (!ts || !r.tiles || c < 0 || w < 0 || c >= r.cols || w >= r.rows) return null; const v = r.tiles[w * r.cols + c]; return v < 0 ? null : props[tileBase(ts, v)]; }, floor = top => { const q = Math.abs(top - foot); if (q < d) { d = q; best = top - by - bh; } };
  const c0 = Math.floor((l + bw * .3) / T.w), c1 = Math.floor((l + bw * .7) / T.w); for (let w = Math.floor((foot - slack) / T.h); w * T.h <= foot + slack; w++) for (let c = c0; c <= c1; c++) { const k = kind(c, w); if ((k === 'solid' || k === 'oneway') && kind(c, w - 1) !== 'solid') floor(w * T.h); }
  for (const o of r.objects || []) { const q = o.id !== id && objSrc(o); if (!q || paramsOf(q, o).k !== 'block') continue; const b = paramsOf(q, o).area || pictureBox(q), X = o.x + b[0]; if (l + bw * .7 > X && l + bw * .3 < X + b[2]) floor(o.y + b[1]); }
  return best;
}
function objBegin(x, y) {
  if (pieceBegin(x, y)) return;
  const same_ = stampSource && objsOf(doc).findLast(o => { const A = o.src === stampSource && objSrc(o); return A && Math.abs(x - o.x - A.w / 2) < A.w * .3 && Math.abs(y - o.y - A.h / 2) < A.h * .3; }); // nobody wants two in the same place
  const before = cloneObjs(doc.objects), hit = stampSource ? same_ : objHit(x, y), was = !stampSource && objsOf(doc).find(o => o.id === objSel), W = was && objSrc(was), m = 10 / view.zoom;
  // what is chosen can be dragged even where something else lies over it. A tap there chooses the other one
  const keep = W && x >= was.x - m && y >= was.y - m && x < was.x + W.w + m && y < was.y + W.h + m && (!hit || W.w * W.h <= objSrc(hit).w * objSrc(hit).h * 4) ? was : null, o_ = keep || hit;
  if (o_) {
    const again = objSel === o_.id, size = objSrc(o_); if (!again && o_.back && Math.max(size.w, size.h) * view.zoom > 90 && !S.cursorMode) { stroke = { tool: 'look', x, y, pick: o_.id, t0: now() }; return; } // something large behind: a tap chooses it, before that a finger that pulls looks around
    objSel = o_.id;
    stroke = { tool: 'objects', o: o_, other: hit && hit !== o_ ? hit.id : null, before, dx: x - o_.x, dy: y - o_.y, t0: now(), moved: false, again, tail: hangers(objsOf(doc), o_.id), label: 'Move ' + (isMade(size) ? size.name : 'object') };
    buildOpts(); req(); return;
  }
  const A = project.assets.find(a => a.id === stampSource && a.kind === 'sprite');
  if (!A) { objSel = null; stroke = S.cursorMode ? { tool: 'none' } : { tool: 'look', x, y }; buildOpts(); req(); if (!partSources().length) newThing(); return; } // nothing there: the finger moves the view
  const o = { id: nid(), src: A.id, x: 0, y: 0, flip: false, back: false };
  objPlaceAt(o, A, x - A.w / 2, y - A.h / 2); objsOf(doc).push(o); objSel = o.id;
  stroke = { tool: 'objects', o, before, dx: A.w / 2, dy: A.h / 2, t0: now(), moved: true, label: 'Place ' + A.name };
  dirty(true); buildOpts();
}
function objMove(x, y) {
  if (pieceMove(x, y)) return; const s = stroke, A = objSrc(s.o); if (!A) return;
  const px = s.o.x, py = s.o.y; objPlaceAt(s.o, A, x - s.dx, y - s.dy);
  if (px !== s.o.x || py !== s.o.y) { s.moved = true; for (const q of s.tail || []) { q.x += s.o.x - px; q.y += s.o.y - py; } dirty(true); } // what hangs on it comes along
}
function objEnd(s) {
  if (s.piece || s.grip) return pieceEnd(s); if (s.moved && isMade(objSrc(s.o)) && pieceOf(objSrc(s.o)).at === 'hang') { const l = objsOf(doc), was = s.o.on, host = hostOf(doc, s.o, objSrc(s.o)); if ((host && host.id) !== was) { l.splice(l.indexOf(s.o), 1); stackIn(l, s.o, host); } }
  if (!s.moved && s.other) { objSel = s.other; buildOpts(); req(); return; } objCommit(s.before, s.label); buildOpts(); const A = s.again && !s.moved && now() - s.t0 < 350 && objSrc(s.o); if (A) (isMade(A) && paramsOf(A, s.o).k === 'scenery' ? openLook(doc, s.o.id) : openBehavior(A, doc, s.o.id));
} // tap once to select, once more to see what it does, or how it looks
function objCancel(s) { if (s.piece || s.grip) { pieceTakeBack(s); if (s.grip) objSel = s.o.id; buildOpts(); return; } doc.objects = s.before; req(); }
function objCommit(before, label) {
  const after = cloneObjs(doc.objects);
  if (JSON.stringify(before) !== JSON.stringify(after)) pushUndo({ type: 'objs', before, after }, label);
  dirty();
}
function objEdit(fn, label) {
  const o = objsOf(doc).find(o => o.id === objSel); if (!o) return;
  const before = cloneObjs(doc.objects); fn(o); objCommit(before, label); buildOpts(); req();
}
function objDelete() {
  const before = cloneObjs(doc.objects), o = objsOf(doc).find(o => o.id === objSel), gone = o ? [o, ...hangers(doc.objects, o.id)] : []; if (!o) return; const spare = [...new Set(gone.map(objSrc))].filter(A => isMade(A) && !(A.rules || []).length && asMade(A));
  doc.objects = doc.objects.filter(o => !gone.includes(o)); objSel = null; together(gone.length > 1 ? 'Delete ' + (objSrc(o) || {}).name : 'Delete object', () => { objCommit(before, 'Delete object'); for (const A of spare) if (!usesOf(A.id) && project.assets.length > 1) { const e = { type: 'asset', aid: null, id: A.id, add: 0, from: doc.id, open: 0 }; putAsset(e, false); pushUndo(e); } }); buildPalette(); buildOpts(); req();
}
function objDuplicate() {
  const o = objsOf(doc).find(o => o.id === objSel), A = o && objSrc(o); if (!A) return;
  const before = cloneObjs(doc.objects), by = S.objGrid ? doc.tile.w : isMade(A) && !fixedSize(A) ? A.made.w + 2 : A.w + 2, c = { ...cloneObjs([o])[0], id: nid(), x: o.x + by }, l = objsOf(doc), tail = hangers(l, o.id); let at = l.length; if (o.back) { at = l.indexOf(o) + 1; while (at < l.length && l[at].on === o.id) at++; }
  l.splice(at, 0, c, ...tail.map(q => ({ ...cloneObjs([q])[0], id: nid(), x: q.x + by, on: c.id }))); objSel = c.id; objCommit(before, 'Duplicate object'); buildOpts(); req();
}
// To the very front, or behind everything but the sky. What hangs on it stays on it.
function objToFront(back) {
  objEdit(o => { const os = objsOf(doc), all = [o, ...hangers(os, o.id)], rest_ = os.filter(q => !all.includes(q)), at = back === true ? rest_.reduce((m, q, i) => q.back && covers(q, objSrc(q) || {}, doc) ? i + 1 : m, 0) : rest_.length; rest_.splice(at, 0, ...all); os.splice(0, os.length, ...rest_); }, back === true ? 'Send back' : 'Bring forward');
}
function objFlip(x) { // what hangs on a wall ends up on the other side of it
  const A = objSrc(x), tail = hangers(objsOf(doc), x.id); if (!isMade(A) || fixedSize(A)) return void (x.flip = !x.flip); const [bx, by, w, h] = pieceBox(x, A); x.flip = !x.flip; boxTo(x, A, bx, by + h);
  for (const q of tail) { const B = objSrc(q); if (isMade(B)) { const [a, b, c, d] = pieceBox(q, B); boxTo(q, B, 2 * bx + w - a - c, b + d); } }
}
function objOpts(o) {
  const os = objsOf(doc), so = os.find(x => x.id === objSel), sep = () => h('div', { class: 'sep' });
  if (so) {
    const A = objSrc(so);
    if (isMade(A)) o.append(h('span', { class: 'chip note' }, fixedSize(A) ? A.name : `${A.made.w} × ${A.made.h}`), chip('Look', false, () => openLook(doc, so.id), 'fill'), ...('seed' in pieceOf(A).o ? [chip('Another one', false, () => otherLook(doc, so.id), 'dice')] : []));
    if (A) o.append(chip('Behavior', false, () => openBehavior(A, doc, so.id), 'gear'), chip('Edit art', false, () => switchAsset(A.id)));
    o.append(chip('Copy', false, objDuplicate), chip('Delete', false, objDelete), chip('Flip', so.flip, () => objEdit(objFlip, 'Flip object')),
      chip(so.back ? 'Behind tiles' : 'In front', so.back, () => objEdit(x => { x.back = !x.back; }, so.back ? 'In front of tiles' : 'Behind tiles')), chip('To front', false, objToFront), chip('To back', false, () => objToFront(true)), sep());
  } else o.append(h('span', { class: 'chip note' }, stampSource === 'piece' && hand ? handNote() : stampSource ? 'Tap the room to place it' : 'Tap twice to set it up'));
  o.append(...reachChips(), chip('Snap to tiles', S.objGrid, () => { S.objGrid = !S.objGrid; saveS(); buildOpts(); }),
    ...(seenFrom(doc) === 'side' && !S.objGrid ? [chip('Stand on ground', S.stand !== false, () => { S.stand = S.stand === false; saveS(); buildOpts(); })] : []),
    chip('Move backdrops', S.moveBackdrop, () => { S.moveBackdrop = !S.moveBackdrop; stampSource = objSel = null; saveS(); buildOpts(); buildPalette(); req(); }));
}
// Everything you can put in a room, ready to stamp.
function objTray(w) {
  const mv = h('button', { class: 'tr' + (stampSource ? '' : ' on'), title: 'Select and move', 'aria-label': 'Select and move', html: I('move') });
  mv.onclick = () => { stampSource = null; buildPalette(); buildOpts(); req(); }; const add = h('button', { class: 'tr', title: 'New thing', 'aria-label': 'New thing', html: I('plus') }); add.onclick = () => newThing(); w.append(mv, add);
  if (stampSource === 'piece' || roomPieces(doc).length) for (const q of latePieces()) { const on = stampSource === 'piece' && hand && hand.by === q.by && hand.name === (q.name || ''), name = q.name || PIECES[q.by].name; w.append(h('button', { class: 'tr' + (on ? ' on' : ''), title: name, 'aria-label': 'Place ' + name, onclick: () => { takePiece(q.by, on ? hand.o : q.o, q.name || ''); toast(name + ' · ' + handNote().toLowerCase()); } }, piecePic(q.by, 38, q.o))); }
  for (const A of partSources()) {
    const b = h('button', { class: 'tr' + (stampSource === A.id ? ' on' : ''), title: A.name, 'aria-label': 'Place ' + A.name }, assetThumb(A, 38));
    longPress(b, () => assetMenu(A), () => { stampSource = S.objSrc = A.id; objSel = null; saveS(); buildPalette(); buildOpts(); req(); toast(A.name + ' · tap the room to place it'); });
    b.addEventListener('click', e => { if (!e.detail) { stampSource = A.id; objSel = null; buildPalette(); buildOpts(); req(); } });
    w.append(b);
  }
}
// A flag is shown raised, although it starts lowered: that is how one knows it.
const faceOf = a => { const t = (a.role || {}).k === 'check' && (a.tags || []).find(t => t.name === 'On'); return t && t.from < a.frames.length ? t.from : 0; };
function assetThumb(A, size, f = faceOf(A), now_ = false) {
  const c = document.createElement('canvas'), s = Math.min(size / A.w, size / A.h), [w, hh] = s >= 1 ? [A.w, A.h] : [Math.max(1, Math.round(A.w * s * 2)), Math.max(1, Math.round(A.h * s * 2))]; c.width = w; c.height = hh;
  const draw = () => { const x = c.getContext('2d'); x.imageSmoothingEnabled = s < 1; x.drawImage(arrToCanvas(mapArr(composite(f, { float: false }, A), A.kind === 'map' && moodOf(A) !== moodOf(doc) ? makeMapFn(moodOf(A), null, false) : displayFn()), A.w, A.h), 0, 0, w, hh); }; if (now_ || A.w * A.h * A.layers.length < 8192) draw(); else whenSeen(c, draw);
  const k = s >= 1 ? Math.max(1, Math.floor(s)) : s; c.style.cssText = `width:${Math.max(3, Math.round(A.w * k))}px;height:${Math.max(3, Math.round(A.h * k))}px`; return c;
}
// Large pictures are drawn when they come into sight, a few at a time, so that a page full of them opens at once.
const lateJobs = new WeakMap(), lateNow = []; let lateEye = null;
function whenSeen(el, fn) {
  if (!window.IntersectionObserver) return fn(); lateJobs.set(el, fn);
  lateEye = lateEye || new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting && lateJobs.has(e.target)) { lateEye.unobserve(e.target); if (lateNow.push(e.target) === 1) requestAnimationFrame(lateRun); } }, { rootMargin: '160px' }); lateEye.observe(el);
}
function lateRun() { const t = performance.now(); while (lateNow.length && performance.now() - t < 10) { const el = lateNow.shift(), fn = lateJobs.get(el); lateJobs.delete(el); if (fn) fn(); } if (lateNow.length) requestAnimationFrame(lateRun); }
const isEmptyThing = A => A.w * A.h < 4096 && isEmpty(composite(0, { float: false }, A));
function drawObjSel(ctx) {
  if (doc.kind !== 'map' || S.tool !== 'objects') return;
  const z = view.zoom;
  for (const o of objsOf(doc)) {
    const A = objSrc(o); if (!A) continue;
    const on = o.id === objSel, [bx, by, bw, bh] = on && isMade(A) ? pieceBox(o, A) : [o.x, o.y, A.w, A.h], X = view.ox + bx * z, Y = view.oy + by * z; if (!on && o.back && !isEmptyThing(A)) continue; // what is behind shows itself
    ctx.save(); ctx.setLineDash(on ? [] : [4, 4]); ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? '#9bd35a' : 'rgba(255,255,255,.45)';
    ctx.strokeRect(X + .5, Y + .5, bw * z - 1, bh * z - 1); const q = on && paramsOf(A, o).area; if (q) { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#fff'; ctx.strokeRect(view.ox + (o.x + (o.flip ? A.w - q[0] - q[2] : q[0])) * z + .5, view.oy + (o.y + q[1]) * z + .5, q[2] * z - 1, q[3] * z - 1); } if (on) drawGrips(ctx, o, A); ctx.restore();
    if (on && o.back && !isMade(A)) { ctx.font = '600 11px -apple-system,system-ui,sans-serif'; ctx.fillStyle = '#000b'; ctx.fillRect(X, Y - 18, 82, 16); ctx.fillStyle = '#9bd35a'; ctx.fillText('behind tiles', X + 5, Y - 6); }
  }
}

/* ---------- Make part: selection → a new linked sprite ---------- */
function makePart() {
  if (!sel && !float) return toast('Select something first');
  commitFloat();
  if (!sel) return toast('Select something first');
  const src = composite(cur.frame, { float: false }), w = sel.x1 - sel.x0 + 1, hh = sel.y1 - sel.y0 + 1;
  const A = mkAsset(w, hh, 'Part ' + (project.assets.filter(a => /^Part \d+$/.test(a.name)).length + 1)), c = new Uint32Array(w * hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = (sel.y0 + y) * doc.w + sel.x0 + x; if (sel.mask[i]) c[y * w + x] = src[i]; }
  if (!c.some(v => v >>> 24)) return toast('Selection is empty');
  A.layers[0].cels[0] = c; addAssets([A]); S.objSrc = A.id; saveS();
  if (doc.kind === 'map') { sel = null; stampSource = A.id; setTool('objects'); toast(A.name + ' saved — tap anywhere to place linked copies'); }
  else toast(A.name + ' saved — place it in a room with the Objects tool');
}

/* ---------- Godot: objects as Sprite2D nodes ---------- */
async function objExportFiles(dir) {
  const used = [...new Set(objsOf(doc).map(o => o.src))].map(id => project.assets.find(a => a.id === id && a.kind === 'sprite')).filter(Boolean);
  const files = [], tex = {};
  for (const A of used) {
    const name = 'obj_' + safeName(A.name) + '.png';
    files.push({ name, data: await Formats.png(composite(0, { float: false }, A), A.w, A.h) });
    tex[A.id] = { path: dir + name, name: safeName(A.name) };
  }
  const nodes = objsOf(doc).filter(o => tex[o.src]).map(o => ({ tex: tex[o.src].path, name: tex[o.src].name, x: o.x, y: o.y, flip: !!o.flip, back: !!o.back }));
  return { files, nodes };
}
