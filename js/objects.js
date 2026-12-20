'use strict';
/* Picksel — Objects: sprites placed freely in a room, off the tile grid.
   Every placed object is a LINK to its sprite: edit the sprite once and every copy, in every room, updates.
   Objects sit in front of the tiles, or behind them (show through empty tile pixels — backdrops, skylines). */

let stampSource = null;
let objSel = null; // id of the selected object in the active room
const objsOf = a => a.objects || (a.objects = []);
const objSrc = o => project.assets.find(a => a.id === o.src && a.kind === 'sprite') || null;
const cloneObjs = os => (os || []).map(o => ({ ...o }));
const partSources = () => project.assets.filter(a => a.kind === 'sprite');

function drawObjs(out, a, back) {
  if (!a.objects || !a.objects.length) return;
  const W = a.w, H = a.h;
  for (const o of a.objects) {
    if (!!o.back !== back) continue;
    const A = objSrc(o); if (!A) continue;
    const px = composite(0, { float: false }, A);
    for (let y = 0; y < A.h; y++) {
      const Y = o.y + y; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < A.w; x++) {
        const X = o.x + x; if (X < 0 || X >= W) continue;
        const s = px[y * A.w + (o.flip ? A.w - 1 - x : x)]; if (s >>> 24) blendPx(out, Y * W + X, s, 255);
      }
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

/* ---------- Objects tool ---------- */
function objHit(x, y) {
  const os = objsOf(doc).filter(o => !o.back || S.moveBackdrop), slop = Math.max(0, 10 / view.zoom), X = x, Y = y;
  const order = [...os.filter(o => !o.back).reverse(), ...os.filter(o => o.back).reverse()];
  const sel = order.find(o => o.id === objSel); // the selected one wins its own box
  const inside = (o, m) => { const A = objSrc(o); return A && X >= o.x - m && Y >= o.y - m && X < o.x + A.w + m && Y < o.y + A.h + m; };
  if (sel && inside(sel, slop)) return sel;
  return order.find(o => inside(o, 0)) || order.find(o => inside(o, slop)) || null;
}
function objPlaceAt(o, A, x, y) {
  let nx = Math.round(x), ny = Math.round(y);
  if (S.objGrid) { const tw = doc.tile.w, th = doc.tile.h; nx = Math.round(nx / tw) * tw; ny = Math.round((ny + A.h) / th) * th - A.h; } // sits on the tile line
  o.x = nx; o.y = ny;
}
function objBegin(x, y) {
  const before = cloneObjs(doc.objects), hit = stampSource ? null : objHit(x, y);
  if (hit) {
    objSel = hit.id;
    stroke = { tool: 'objects', o: hit, before, dx: x - hit.x, dy: y - hit.y, t0: now(), moved: false, label: 'Move object' };
    buildOpts(); req(); return;
  }
  const A = project.assets.find(a => a.id === stampSource && a.kind === 'sprite');
  if (!A) { objSel = null; stroke = { tool: 'none' }; buildOpts(); req(); toast(partSources().length ? 'Pick a sprite in the bar, then tap the room' : 'Make a sprite first — Project → + Sprite, or Select → Make part'); return; }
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
function objEnd(s) { objCommit(s.before, s.label); buildOpts(); }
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
  const before = cloneObjs(doc.objects), c = { ...o, id: nid(), x: o.x + (S.objGrid ? doc.tile.w : A.w + 2) };
  objsOf(doc).push(c); objSel = c.id; objCommit(before, 'Duplicate object'); buildOpts(); req();
}
function objToFront() {
  objEdit(() => { const os = objsOf(doc), i = os.findIndex(o => o.id === objSel); os.push(os.splice(i, 1)[0]); }, 'Bring forward');
}
function objOpts(o) {
  const os = objsOf(doc), so = os.find(x => x.id === objSel), sep = () => h('div', { class: 'sep' });
  o.append(chip('Move', !stampSource, () => { stampSource = null; buildOpts(); }));
  if (so) {
    const A = objSrc(so);
    o.append(chip('Flip', so.flip, () => objEdit(x => { x.flip = !x.flip; }, 'Flip object')),
      chip('Behind tiles', so.back, () => objEdit(x => { x.back = !x.back; }, so.back ? 'In front of tiles' : 'Behind tiles')),
      chip('To front', false, objToFront), chip('Duplicate', false, objDuplicate), chip('Delete', false, objDelete),
      chip('Edit ' + (A ? A.name : 'sprite') + ' →', false, () => A && switchAsset(A.id)), sep());
  }
  o.append(chip('Snap to tiles', S.objGrid, () => { S.objGrid = !S.objGrid; saveS(); buildOpts(); }), sep());
  const srcs = partSources();
  if (!srcs.length) { o.append(h('span', { class: 'chip', style: 'background:none;color:var(--dim)' }, 'No sprites yet — Select → Make part, or Project → + Sprite')); return; }
  for (const A of srcs) {
    const px = composite(0, { float: false }, A), c = arrToCanvas(mapArr(px, displayFn()), A.w, A.h), s = 30 / Math.max(A.w, A.h);
    c.style.cssText = `width:${Math.max(4, Math.round(A.w * s))}px;height:${Math.max(4, Math.round(A.h * s))}px;image-rendering:pixelated;display:block`;
    const b = h('button', { class: 'chip' + (stampSource === A.id ? ' on' : ''), style: 'padding:0 6px;height:40px', title: A.name }, c);
    b.onclick = () => { stampSource = S.objSrc = A.id; objSel = null; saveS(); buildOpts(); req(); toast(A.name + ' · Tap to stamp, Move to select'); };
    o.append(b);
  }
  o.append(chip('Move backdrops', S.moveBackdrop, () => {
    S.moveBackdrop = !S.moveBackdrop;
    stampSource = objSel = null;
    saveS(); buildOpts(); req();
  }));
}
function drawObjSel(ctx) {
  if (doc.kind !== 'map' || S.tool !== 'objects') return;
  const z = view.zoom;
  for (const o of objsOf(doc)) {
    const A = objSrc(o); if (!A) continue;
    const on = o.id === objSel, X = view.ox + o.x * z, Y = view.oy + o.y * z;
    ctx.save(); ctx.setLineDash(on ? [] : [4, 4]); ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? '#9bd35a' : 'rgba(255,255,255,.45)';
    ctx.strokeRect(X + .5, Y + .5, A.w * z - 1, A.h * z - 1); ctx.restore();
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
  A.layers[0].cels[0] = c; project.assets.push(A); S.objSrc = A.id; saveS(); scheduleSave();
  if (doc.kind === 'map') { sel = null; stampSource = A.id; setTool('objects'); toast(A.name + ' saved — tap anywhere to place linked copies'); }
  else toast(A.name + ' saved — place it in a room with the Objects tool');
}

/* ---------- Godot: objects as Sprite2D nodes ---------- */
async function objExportFiles(dir) {
  const used = [...new Set(objsOf(doc).map(o => o.src))].map(id => project.assets.find(a => a.id === id && a.kind === 'sprite')).filter(Boolean);
  const files = [], tex = {};
  for (const A of used) {
    const name = 'obj_' + safeName(A.name) + '.png';
    files.push({ name, data: await blobBytes(await canvasBlob(arrToCanvas(composite(0, { float: false }, A), A.w, A.h))) });
    tex[A.id] = { path: dir + name, name: safeName(A.name) };
  }
  const nodes = objsOf(doc).filter(o => tex[o.src]).map(o => ({ tex: tex[o.src].path, name: tex[o.src].name, x: o.x, y: o.y, flip: !!o.flip, back: !!o.back }));
  return { files, nodes };
}
