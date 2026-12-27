'use strict';
/* Picksel — Objects: sprites placed freely in a room, off the tile grid.
   Every placed object is a LINK to its sprite: edit the sprite once and every copy, in every room, updates.
   Objects sit in front of the tiles, or behind them (show through empty tile pixels — backdrops, skylines). */

let stampSource = null;
let objSel = null; // id of the selected object in the active room
const objsOf = a => a.objects || (a.objects = []);
const objSrc = o => project.assets.find(a => a.id === o.src && a.kind === 'sprite') || null;
const cloneObjs = os => (os || []).map(o => { const c = { ...o }; if (o.p) c.p = clone(o.p); if (o.r) c.r = clone(o.r); return c; });
const partSources = () => project.assets.filter(a => a.kind === 'sprite');

function drawObjs(out, a, back) {
  if (!a.objects || !a.objects.length) return;
  const W = a.w, H = a.h;
  for (const o of a.objects) {
    if (!!o.back !== back) continue;
    const A = objSrc(o); if (!A) continue;
    const px = composite(0, { float: false }, A), loop = objLoops(o, A); // hills that repeat in the game repeat here too
    for (let left = loop ? o.x - Math.ceil(o.x / A.w) * A.w : o.x; left < W; left += A.w) {
      for (let y = Math.max(0, -o.y), y1 = Math.min(A.h, H - o.y); y < y1; y++) for (let x = Math.max(0, -left), x1 = Math.min(A.w, W - left); x < x1; x++) {
        const s = px[y * A.w + (o.flip ? A.w - 1 - x : x)]; if (s >>> 24) blendPx(out, (o.y + y) * W + left + x, s, 255);
      }
      if (!loop) break;
    }
  }
}
// Room pixels: back objects, tiles over them, then front objects.
function roomArr(a) {
  const t = tilesArr(a);
  if (!a.objects || !a.objects.length) return t;
  const out = new Uint32Array(a.w * a.h);
  drawObjs(out, a, true);
  for (let i = 0; i < t.length; i++) if (t[i] >>> 24) blendPx(out, i, t[i], 255);
  drawObjs(out, a, false);
  return out;
}

// The same for other programs, one layer for each: what stands behind, the tiles, what stands in front, and what is drawn over the room.
function roomLayers(a) {
  const layer = (name, px) => ({ ...mkLayer(name, a.frames.length), cels: a.frames.map(() => px) }), some = back => { const px = new Uint32Array(a.w * a.h); drawObjs(px, a, back); return px; };
  return [layer('Behind', some(true)), layer('Tiles', tilesArr(a)), layer('In front', some(false))].filter(l => !isEmpty(l.cels[0])).concat(a.layers);
}

/* ---------- Objects tool ---------- */
// A finger means what can be seen under it, as in the game. Something small also answers from close by, because something large can be touched anywhere.
// Last comes the dashed frame, for what is empty or see-through at that place.
function objHit(x, y) {
  const m = 10 / view.zoom, r = Math.ceil(m), X = Math.floor(x), Y = Math.floor(y), T = S.moveBackdrop ? tilesArr(doc) : null, all = objsOf(doc).filter(o => objSrc(o) && (!o.back || S.moveBackdrop)), order = [...all.filter(o => !o.back).reverse(), ...all.filter(o => o.back).reverse()];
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
  const same_ = stampSource && objsOf(doc).findLast(o => { const A = o.src === stampSource && objSrc(o); return A && Math.abs(x - o.x - A.w / 2) < A.w * .3 && Math.abs(y - o.y - A.h / 2) < A.h * .3; }); // nobody wants two in the same place
  const before = cloneObjs(doc.objects), hit = stampSource ? same_ : objHit(x, y), was = !stampSource && objsOf(doc).find(o => o.id === objSel), W = was && objSrc(was), m = 10 / view.zoom;
  // what is chosen can be dragged even where something else lies over it. A tap there chooses the other one
  const keep = W && x >= was.x - m && y >= was.y - m && x < was.x + W.w + m && y < was.y + W.h + m && (!hit || W.w * W.h <= objSrc(hit).w * objSrc(hit).h * 4) ? was : null, o_ = keep || hit;
  if (o_) {
    const again = objSel === o_.id; objSel = o_.id;
    stroke = { tool: 'objects', o: o_, other: hit && hit !== o_ ? hit.id : null, before, dx: x - o_.x, dy: y - o_.y, t0: now(), moved: false, again, label: 'Move object' };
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
  const s = stroke, A = objSrc(s.o); if (!A) return;
  const px = s.o.x, py = s.o.y; objPlaceAt(s.o, A, x - s.dx, y - s.dy);
  if (px !== s.o.x || py !== s.o.y) { s.moved = true; dirty(true); }
}
function objEnd(s) { if (!s.moved && s.other) { objSel = s.other; buildOpts(); req(); return; } objCommit(s.before, s.label); buildOpts(); const A = s.again && !s.moved && now() - s.t0 < 350 && objSrc(s.o); if (A) openBehavior(A, doc, s.o.id); } // tap once to select, once more to see what it does
function objCancel(s) { doc.objects = s.before; req(); }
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
  const before = cloneObjs(doc.objects); doc.objects = objsOf(doc).filter(o => o.id !== objSel); objSel = null;
  objCommit(before, 'Delete object'); buildOpts(); req();
}
function objDuplicate() {
  const o = objsOf(doc).find(o => o.id === objSel), A = o && objSrc(o); if (!A) return;
  const before = cloneObjs(doc.objects), c = { ...cloneObjs([o])[0], id: nid(), x: o.x + (S.objGrid ? doc.tile.w : A.w + 2) };
  objsOf(doc).push(c); objSel = c.id; objCommit(before, 'Duplicate object'); buildOpts(); req();
}
function objToFront() {
  objEdit(() => { const os = objsOf(doc), i = os.findIndex(o => o.id === objSel); os.push(os.splice(i, 1)[0]); }, 'Bring forward');
}
function objOpts(o) {
  const os = objsOf(doc), so = os.find(x => x.id === objSel), sep = () => h('div', { class: 'sep' });
  if (so) {
    const A = objSrc(so);
    if (A) o.append(chip('Behavior', false, () => openBehavior(A, doc, so.id), 'gear'), chip('Edit art', false, () => switchAsset(A.id)));
    o.append(chip('Copy', false, objDuplicate), chip('Delete', false, objDelete), chip('Flip', so.flip, () => objEdit(x => { x.flip = !x.flip; }, 'Flip object')),
      chip(so.back ? 'Behind tiles' : 'In front', so.back, () => objEdit(x => { x.back = !x.back; }, so.back ? 'In front of tiles' : 'Behind tiles')), chip('To front', false, objToFront), sep());
  } else o.append(h('span', { class: 'chip note' }, stampSource ? 'Tap the room to place it' : 'Tap twice to set it up'));
  o.append(...reachChips(), chip('Snap to tiles', S.objGrid, () => { S.objGrid = !S.objGrid; saveS(); buildOpts(); }),
    ...(seenFrom(doc) === 'side' && !S.objGrid ? [chip('Stand on ground', S.stand !== false, () => { S.stand = S.stand === false; saveS(); buildOpts(); })] : []),
    chip('Move backdrops', S.moveBackdrop, () => { S.moveBackdrop = !S.moveBackdrop; stampSource = objSel = null; saveS(); buildOpts(); buildPalette(); req(); }));
}
// Everything you can put in a room, ready to stamp.
function objTray(w) {
  const mv = h('button', { class: 'tr' + (stampSource ? '' : ' on'), title: 'Select and move', 'aria-label': 'Select and move', html: I('move') });
  mv.onclick = () => { stampSource = null; buildPalette(); buildOpts(); req(); }; w.append(mv);
  for (const A of partSources()) {
    const b = h('button', { class: 'tr' + (stampSource === A.id ? ' on' : ''), title: A.name, 'aria-label': 'Place ' + A.name }, assetThumb(A, 38));
    longPress(b, () => assetMenu(A), () => { stampSource = S.objSrc = A.id; objSel = null; saveS(); buildPalette(); buildOpts(); req(); toast(A.name + ' · tap the room to place it'); });
    b.addEventListener('click', e => { if (!e.detail) { stampSource = A.id; objSel = null; buildPalette(); buildOpts(); req(); } });
    w.append(b);
  }
  const add = h('button', { class: 'tr', title: 'New thing', 'aria-label': 'New thing', html: I('plus') }); add.onclick = () => newThing(); w.append(add);
}
// A flag is shown raised, although it starts lowered: that is how one knows it.
const faceOf = a => { const t = (a.role || {}).k === 'check' && (a.tags || []).find(t => t.name === 'On'); return t && t.from < a.frames.length ? t.from : 0; };
function assetThumb(A, size, f = faceOf(A)) {
  const c = document.createElement('canvas'), src = arrToCanvas(mapArr(composite(f, { float: false }, A), displayFn()), A.w, A.h), s = Math.min(size / A.w, size / A.h);
  if (s >= 1) { c.width = A.w; c.height = A.h; } else { c.width = Math.max(1, Math.round(A.w * s * 2)); c.height = Math.max(1, Math.round(A.h * s * 2)); }
  const x = c.getContext('2d'); x.imageSmoothingEnabled = s < 1; x.drawImage(src, 0, 0, c.width, c.height);
  const k = s >= 1 ? Math.max(1, Math.floor(s)) : s; c.style.cssText = `width:${Math.max(3, Math.round(A.w * k))}px;height:${Math.max(3, Math.round(A.h * k))}px`; return c;
}
function drawObjSel(ctx) {
  if (doc.kind !== 'map' || S.tool !== 'objects') return;
  const z = view.zoom;
  for (const o of objsOf(doc)) {
    const A = objSrc(o); if (!A) continue;
    const on = o.id === objSel, X = view.ox + o.x * z, Y = view.oy + o.y * z;
    ctx.save(); ctx.setLineDash(on ? [] : [4, 4]); ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? '#9bd35a' : 'rgba(255,255,255,.45)';
    ctx.strokeRect(X + .5, Y + .5, A.w * z - 1, A.h * z - 1); const q = on && paramsOf(A, o).area; if (q) { ctx.setLineDash([3, 3]); ctx.strokeStyle = '#fff'; ctx.strokeRect(X + (o.flip ? A.w - q[0] - q[2] : q[0]) * z + .5, Y + q[1] * z + .5, q[2] * z - 1, q[3] * z - 1); } ctx.restore();
    if (on && o.back) { ctx.font = '600 11px -apple-system,system-ui,sans-serif'; ctx.fillStyle = '#000b'; ctx.fillRect(X, Y - 18, 82, 16); ctx.fillStyle = '#9bd35a'; ctx.fillText('behind tiles', X + 5, Y - 6); }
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
