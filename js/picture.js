'use strict';
/* Picksel — Picture: a picture of any kind comes in as pixels, as a room to walk in, a sprite, or something to draw from. And things come out of it:
   a finger goes roughly around one, its outline is found, and it stands in the room by itself while the gap behind it closes. The work is done in js/real.js. */

Object.assign(ICONS, { picture: '<rect x="4" y="5" width="16" height="14" rx="1.500"/><path d="M4 16l4.500-5 3.500 4 2.500-2.500L20 17"/><path d="M15.500 8.500v1"/>' });

/* ---------- what comes in ---------- */
const PIC_SIZES = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10, 12, 16, 20, 24, 32, 48, 64], PIC_COLORS = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128], PIC_MOST = 2048;
// A photo is larger than anybody needs here: the browser makes it smaller first.
async function smallerPicture(file) { const img = await loadImage(file), k = PIC_MOST / Math.max(img.width, img.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return { px: canvasToArr(c), w: c.width, h: c.height }; }
const picName = s => { s = String(s || '').replace(/\.[^.]+$/, '').trim(); return !s || /^(img|image|photo|picture|screen ?shot|dsc|pxl|file|download)?[\s\W_\d]*$/i.test(s) || /^[0-9a-f]{8}-?[0-9a-f]{4}/i.test(s) ? 'Picture' : s.slice(0, 40); };
// What is known about a picture and how it will look: size (how many of its pixels make one) and n (how many colors, 0 for as they are) can be changed. src: { px, w, h }
function startPicture(src, { name = 'Picture', into = '', fresh = false, file = null } = {}) {
  const few = fewColors([src]).length, large = Math.max(src.w, src.h), grid = large > 24 ? Real.grid(src.px, src.w, src.h) : null, sizes = PIC_SIZES.filter(s => (s === 1 || Math.min(src.w, src.h) / s >= 8) && !(grid && s > 1 && Math.abs(s - grid.size) < grid.size * .2)); if (grid) { sizes.push(grid.size); sizes.sort((a, b) => a - b); } // next to its own grid every other one is only a bad copy of it
  const near = v => sizes.reduce((m, s) => Math.abs(s - v) < Math.abs(m - v) ? s : m, 1), exact = !!few && large <= (grid ? 256 : 1024); // drawn in pixels already: nothing is to be done
  return { src, name, into, fresh, file, few, exact, grid, sizes, size: exact ? 1 : grid && large > 256 ? grid.size : near(Math.max(1, src.h / 300)), n: exact ? 0 : 64, mine: false, view: fresh || !roomsOf().length ? 'side' : seenFrom(roomsOf().at(-1)), x: 0, floor: 0, near: null };
}
const picGrid = st => st.grid && st.grid.size === st.size ? st.grid : { ox: 0, oy: 0 }, picFits = st => { const g = picGrid(st); return [Real.fits(st.src.w, st.size, g.ox), Real.fits(st.src.h, st.size, g.oy)]; };
// How it looks with what is chosen now: { px, w, h, cols }. The colors it was drawn in stay when there are few of them.
function madePicture(st) {
  const key = [st.size, st.n, st.mine].join(); if (st.key === key) return st.out; if (st.at !== st.size) { const g = picGrid(st); st.cells = Real.cells(st.src.px, st.src.w, st.src.h, st.size, g.ox, g.oy); st.at = st.size; }
  const q = st.cells, pal = st.mine ? project.palette.filter(c => A(c) === 255) : st.n ? Real.colors(q.px, st.n) : null, px = pal ? Real.paint(q.px, q.w, q.h, pal, !st.exact) : q.px; st.key = key; return st.out = { px, w: q.w, h: q.h, cols: fewColors([{ px }]) };
}
// into: 'room' or 'sprite' when that is settled. fresh: a new project. file: what it was, to draw from.
function openPicture(src, o) { const st = startPicture(src, o); pushSheet('picture', 'From a picture', b => pictureSheet(b, st)); }

/* ---------- the page ---------- */
const picStep = (label, sub, get, go) => { const t = h('b', {}), s = h('small', {}), show = () => { t.textContent = get(); s.textContent = sub(); }, set = d => { go(d); show(); }, el = h('div', { class: 'gDial' }, h('span', {}, label, s), h('div', { class: 'num step' }, holdBtn('−', () => set(-1), { 'aria-label': label + ': fewer' }), t, holdBtn('+', () => set(1), { 'aria-label': label + ': more' }))); show(); el.show = show; return el; };
function picBox(st, high) { // the picture as large as it fits. k: points for one pixel
  const q = madePicture(st), wide_ = Math.min(($('sheetBody').clientWidth || innerWidth) - 32, 620), k = Math.min(wide_ / q.w, innerHeight * high / q.h, 6), c = arrToCanvas(q.px, q.w, q.h); return { q, k, el: h('div', { class: 'picBox', style: `width:${Math.round(q.w * k)}px;height:${Math.round(q.h * k)}px` }, c), c };
}
function pictureSheet(b, st) {
  const hold = h('div', {}), draw = () => { // tap it to see it as large as in the game
    const { q, k, el, c } = picBox(st, .4), z = Math.max(2, 2.2 / k); hold.replaceChildren(el); if (st.near) { c.style.transformOrigin = st.near.map(v => v * 100 + '%').join(' '); c.style.transform = `scale(${z})`; } el.onclick = e => { const r = el.getBoundingClientRect(); st.near = st.near ? null : [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; draw(); };
    size.show(); count.show();
  }; let due = 0; const later = () => { clearTimeout(due); due = setTimeout(() => { if (hold.isConnected) draw(); }, 60); }, move = (k, list, d) => { const v = list[list.indexOf(st[k]) + d]; if (v !== undefined) { st[k] = v; later(); } };
  const size = picStep('Pixels', () => st.size === 1 ? 'As many as the picture has' : st.grid && st.grid.size === st.size ? 'Its own pixels, found' : 'More are finer, fewer are bolder', () => picFits(st).join(' × '), d => move('size', st.sizes, -d));
  const count = picStep('Colors', () => st.mine ? 'The ones of this project' : st.n ? 'Fewer look more like a game' : 'As they are', () => st.mine ? 'Yours' : st.n ? String(st.n) : 'All', d => { if (st.mine) { st.mine = false; later(); renderSheet(); } else move('n', st.few ? [...PIC_COLORS, 0] : PIC_COLORS, d); });
  b.append(hold, size, count); if (!st.fresh && project.palette.length > 3) b.append(toggleRow('In the colors of this project', 'It goes with what is there already', () => st.mine, v => { st.mine = v; later(); }));
  const where = () => pushSheet('picwhere', 'Where you walk', q => pictureWhere(q, st)), sprite = () => { const q = madePicture(st), a = mkAsset(q.w, q.h, freeName(st.name)); a.layers[0].cels[0] = q.px.slice(); return [a, q.cols]; };
  if (st.into === 'room') b.append(btn('Go on', where, 'pri full gGap'));
  else if (st.into === 'sprite') b.append(btn('Add it', () => { const more = bringIn(...sprite()); closeSheet(); toast(`Added ${st.name}${more}`); }, 'pri full gGap', 'plus'));
  else {
    const own = async () => { const q = madePicture(st); if (!await saveBeforeSwitch()) return; doc = newDoc(q.w, q.h, st.name, q.cols.length > 1 ? q.cols : null); doc.layers[0].cels[0] = q.px.slice(); setupDoc(); closeSheet(); };
    b.append(h('h4', {}, 'What will it be?'), h('div', { class: 'gList' }, navRow('room', 'A room to walk in', 'The picture stands behind, and you walk in front of it', where), st.fresh ? null : navRow('objects', 'A sprite', `In “${project.name}”, to place in rooms or to draw on`, () => { const more = bringIn(...sprite()); closeSheet(); toast(`Added ${st.name}${more}`); }),
      st.fresh ? null : navRow('layers', 'A layer', `On top of ${alone(doc.name)}`, () => { const q = madePicture(st); structural(() => { const l = mkLayer(st.name, doc.frames.length), c = new Uint32Array(doc.w * doc.h), k = Math.min(q.w, doc.w); for (let y = 0; y < Math.min(q.h, doc.h); y++) c.set(q.px.subarray(y * q.w, y * q.w + k), y * doc.w); l.cels[cur.frame] = c; doc.layers.splice(cur.layer + 1, 0, l); cur.layer++; }, 'Import layer'); closeSheet(); }),
      !st.fresh && madePicture(st).cols.length ? navRow('film', 'The frames of an animation', 'It is cut into pieces of the same size', () => framesOf(st)) : null, st.fresh || !st.file ? null : navRow('eye', 'Something to draw from', 'It lies under your drawing and is not part of it', () => { loadRef(st.file); closeSheet(); }), navRow('plus', 'A project of its own', 'To draw on', own)));
  }
  draw();
}
async function framesOf(st) {
  const { px, w, h: hh, cols } = madePicture(st), guess = w > hh && w % hh === 0 ? hh : 32, r = await ask('Slice spritesheet', [{ key: 'w', label: 'Frame width', type: 'number', value: guess }, { key: 'h', label: 'Frame height', type: 'number', value: hh < guess * 2 ? hh : guess }, { key: 'ms', label: 'Frame duration (ms)', type: 'number', value: 100 }]);
  if (!r || r.w < 1 || r.h < 1) return; const nx = Math.floor(w / r.w), ny = Math.floor(hh / r.h); if (!nx || !ny) return toast('Frame size larger than image');
  const a = mkAsset(r.w, r.h, freeName(st.name)); a.frames = []; a.layers[0].cels = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const c = cutOut(px, w, x * r.w, y * r.h, r.w, r.h); if (isEmpty(c) && a.frames.length) continue; a.frames.push({ dur: r.ms || 100 }); a.layers[0].cels.push(c); }
  bringIn(a, cols); closeSheet(); if (!S.showTimeline) { S.showTimeline = true; saveS(); buildTimeline(); } toast(`${a.frames.length} frames imported`);
}

/* ---------- a room to walk in ---------- */
// Who will walk there: the player of the project, or somebody new.
function picHero(st) {
  const had = st.fresh ? null : spritesWith('player')[0]; if (had) return had; const key = 'hero' + st.view; if (st[key]) return st[key];
  if (st.view === 'top') { const a = buildPart('hero', 'top'); return st[key] = a; } const a = makePiece({ by: 'person', o: { moves: GOES.player } }, 'Hero'); a.role = { k: 'player', speed: 3.3, jump: 2 }; return st[key] = a;
}
const footOf = a => { if (a.foot) return a.foot; const [x, y, w, hh] = pictureBox(a); return [Math.round(x + w / 2), y + hh]; };
function pictureWhere(b, st) {
  const { q, k, el } = picBox(st, .52), hero = picHero(st), [fx, fy] = footOf(hero), side = st.view === 'side', line = h('i', { class: 'picLine' }), face = lookAs(composite(0, { float: false }, hero), hero.w, hero.h); face.className = 'picWho'; if (!st.floor) { st.x = Math.round(q.w * .3); st.floor = Math.round(q.h * .86); } st.x = clamp(st.x, 8, q.w - 8); st.floor = clamp(st.floor, Math.min(32, q.h), q.h);
  face.style.width = hero.w * k + 'px'; face.style.height = hero.h * k + 'px'; const place = () => { face.style.left = (st.x - fx) * k + 'px'; face.style.top = (st.floor - fy) * k + 'px'; line.style.top = st.floor * k + 'px'; }; place(); if (side) el.append(line); el.append(face); el.classList.add('drag'); let from = null;
  el.onpointerdown = e => { from = [e.clientX, e.clientY, st.x, st.floor]; try { el.setPointerCapture(e.pointerId); } catch { /* it has gone already */ } }; el.onpointermove = e => { if (!from) return; st.x = clamp(Math.round(from[2] + (e.clientX - from[0]) / k), 8, q.w - 8); st.floor = clamp(Math.round(from[3] + (e.clientY - from[1]) / k), Math.min(32, q.h), q.h); place(); }; el.onpointerup = el.onpointercancel = () => { from = null; };
  b.append(el, h('p', { class: 'gHint' }, side ? 'Drag to where the game begins. The dashed line is the ground: people walk along it.' : 'Drag to where the game begins.'), field('Seen from', segField([['side', 'The side'], ['top', 'Above']], st.view, v => { st.view = v; renderSheet(); })), h('p', { class: 'gHint' }, side && hero.h > q.h * .5 ? 'You are very large in it. Go back and give the picture more pixels.' : side && hero.h < q.h * .1 ? 'You are very small in it. Go back and give the picture fewer pixels.' : 'Too large or too small in it? Go back and give the picture more pixels, or fewer.'), btn('Make the room', () => makePictureRoom(st), 'pri full', 'room'));
}
// → [what is new in the project, the room last]. The whole picture stands behind; the room is the part of it that is made of whole tiles.
function pictureRoom(name, q, { floor = Math.round(q.h * .86), x = Math.round(q.w * .3), view = 'side', hero = null } = {}) {
  const T = 16, side = view === 'side', top = side ? floor % T : (q.h % T) >> 1, cols = clamp(Math.floor(q.w / T), 1, 256), rows = Math.max(1, Math.floor((q.h - top) / T)), left = Math.max(0, q.w - cols * T) >> 1, ts = unseenGround(), out = ts ? [] : [Kit.ground('Ground, not seen')];
  const r = Kit.room(name, ts || out[0], cols * T, rows * T, side ? floor - top : rows * T, { sky: hex(q.px.find(c => c >>> 24) || pack(20, 22, 30)) }), a = mkAsset(q.w, q.h, freeName(name + ' picture')); a.layers[0].cels[0] = q.px.slice(); a.layers[0].name = 'Picture';
  if ((gameOf().view || 'side') !== view) r.game.view = view; r.objects.push({ id: nid(), src: a.id, x: -left, y: -top, flip: false, back: true }); out.push(a); if (hero) { if (!project.assets.includes(hero)) out.push(hero); const [fx, fy] = footOf(hero); r.objects.push({ id: nid(), src: hero.id, x: clamp(x - left, 8, r.w - 8) - fx, y: floor - top - fy, flip: false, back: false }); } return [...out, r];
}
async function makePictureRoom(st) { // → the room
  const q = madePicture(st), hero = picHero(st); if (st.fresh) { if (!await saveBeforeSwitch()) return; if (run) closePlay(); blankProject(st.name === 'Picture' ? 'My game' : st.name, st.view); if (q.cols.length > 1) project.palette = q.cols.slice(); }
  hero.name = project.assets.includes(hero) ? hero.name : freeName(hero.name); const list = pictureRoom(st.name, q, { floor: st.floor, x: st.x, view: st.view, hero }), r = list.at(-1); if (!st.fresh) r.name = freeName(r.name);
  if (st.fresh) { project.assets.push(r, ...list.slice(0, -1)); project.active = r.id; project.game.start = r.id; doc = r; setupDoc(); scheduleSave(); } else together('New ' + r.name, () => { if (q.cols.some(c => !project.palette.includes(c))) projUndo('Import colors', () => mergePalette(q.cols)); addAssets(list, r); });
  closeSheet(); S.selMode = 'thing'; S.selAdd = S.selLess = false; saveS(); setTool('select'); homeView(); toast('Go around something with your finger, and it becomes a thing of its own · ▶ to walk'); return r;
}

/* ---------- things come out of it ---------- */
// What stands in a room is not on the layer that is drawn over it.
const onThings = () => doc.kind === 'map' && !!sel && !float && !(L().cels[cur.frame] || []).some((v, i) => v >>> 24 && sel.mask[i]);
// The picture that is seen at the marked places: in a room the sprite that fills most of them, looked at from the front, in a drawing the drawing itself. at(x, y) → where that is in it. Null for tiles.
function pictureUnder(mask) {
  if (doc.kind === 'tileset') return null; const W = doc.w, own = { A: doc, f: cur.frame, o: null, at: (x, y) => y * W + x }; if (doc.kind !== 'map') return own;
  const pts = []; for (let i = 0; i < mask.length; i++) if (mask[i]) pts.push(i); const step = Math.max(1, Math.floor(pts.length / 900)), few = pts.filter((_, i) => i % step === 0), c = L().cels[cur.frame]; if (c && few.filter(i => c[i] >>> 24).length > few.length * .5) return own;
  let best = null, most = few.length * .3; const os = objsOf(doc); for (const o of [...os.filter(o => !o.back).reverse(), ...os.filter(o => o.back).reverse()]) {
    const A = objSrc(o); if (!A) continue; const px = composite(0, { float: false }, A), loop = objLoops(o, A), at = (x, y) => { let u = x - o.x; const v = y - o.y; if (loop) u = ((u % A.w) + A.w) % A.w; return u >= 0 && v >= 0 && u < A.w && v < A.h ? v * A.w + (o.flip ? A.w - 1 - u : u) : -1; };
    let n = 0; for (const i of few) { const k = at(i % W, Math.floor(i / W)); if (k >= 0 && px[k] >>> 24) n++; } if (n > most) { most = n; best = { A, f: 0, o, at }; if (n > few.length * .6) break; }
  }
  return best;
}
const markIn = (q, mask) => { const m = new Uint8Array(q.A.w * q.A.h), W = doc.w; for (let i = 0; i < mask.length; i++) if (mask[i]) { const k = q.at(i % W, Math.floor(i / W)); if (k >= 0) m[k] = 1; } return m; };
// The outline of the thing that a finger went around. Null when there is none to be found.
function findThing(loop) {
  const q = pictureUnder(loop), W = doc.w, A = q ? q.A : doc, at = q ? q.at : (x, y) => y * W + x, m = Real.around(composite(q ? q.f : cur.frame, { float: false }, A), A.w, A.h, q ? markIn(q, loop) : loop), out = new Uint8Array(loop.length);
  let n = 0; for (let i = 0; i < loop.length; i++) if (loop[i]) { const k = at(i % W, Math.floor(i / W)); if (k >= 0 && m[k]) { out[i] = 1; n++; } } return n > 3 ? out : null;
}
// The layers that show what is marked, from the lowest to the uppermost: from the top down until most of it is there. What lies below them is behind it and stays as it is.
function layersUnder(q, m) {
  const all = m.reduce((n, v) => n + v, 0), got = new Uint8Array(m.length), out = []; let n = 0; for (const l of [...q.A.layers].reverse()) { const c = l.visible && l.cels[q.f]; let some = false; if (c) for (let i = 0; i < m.length; i++) if (m[i] && c[i] >>> 24) { some = true; if (!got[i]) { got[i] = 1; n++; } } if (some) out.unshift(l); if (n >= all * .75) break; } return out;
}
// Lifts what is selected out of the picture. keep: it becomes a sprite, in a room one that stands right there. Otherwise it is gone. What was behind it is drawn by what is around it.
function liftNow(keep = true) { // → the sprite, null when there was nothing
  const room = doc.kind === 'map', { mask } = sel, W = doc.w, q = pictureUnder(mask), P = q && q.A, o = q && q.o, m = q && markIn(q, mask), ls = q ? layersUnder(q, m) : [], no = t => { toast(t); return null; };
  if (!q && !keep) return no('These are tiles: paint others over them'); if (q && !ls.length) return no('Nothing is drawn here'); if (ls.some(l => l.locked)) return no('Layer is locked 🔒'); if (o && P.frames.length > 1) return no(`${P.name} moves. Take it out in Edit art`);
  const from = q ? ls.map(l => l.cels[q.f]) : [composite(cur.frame, { float: false })], seen = (c, x, y) => { if (!mask[y * W + x]) return 0; const k = q ? q.at(x, y) : y * W + x; return k < 0 ? 0 : c[k]; };
  let x0 = W, y0 = doc.h, x1 = -1, y1 = -1; for (let y = sel.y0; y <= sel.y1; y++) for (let x = sel.x0; x <= sel.x1; x++) if (from.some(c => seen(c, x, y) >>> 24)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 < 0) return no('Nothing is drawn here');
  let T = null, it = null; if (keep) { T = mkAsset(x1 - x0 + 1, y1 - y0 + 1, freeName('Thing')); T.layers = from.map((c, k) => { const l = ls[k] ? { ...mkLayer(ls[k].name, 1), opacity: ls[k].opacity, blend: ls[k].blend } : T.layers[0], d = l.cels[0] = new Uint32Array(T.w * T.h); for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) d[y * T.w + x] = seen(c, x0 + x, y0 + y); return l; }); if (T.layers.length === 1) T.layers[0].name = T.name; }
  const wide_ = q && Real.grow(m, P.w, P.h, 2), after = q && from.map(c => Real.close(c, P.w, P.h, wide_) || c.map((v, i) => m[i] ? 0 : v)), own = o && usesOf(P.id) > 1 ? copyAsset(P, freeName(P.name)) : null; // what stands in other places as well stays there as it was
  together(keep ? 'Lift out' : 'Clean up', () => {
    const was = room ? cloneObjs(doc.objects) : null; if (own) { ls.forEach((l, k) => { own.layers[P.layers.indexOf(l)].cels[q.f] = after[k]; }); addAssets([own]); o.src = own.id; } else ls.forEach((l, k) => { l.cels[q.f] = after[k]; pushUndo({ ...celStep({ lid: l.id, f: q.f, before: from[k], after: after[k] }, P.w), aid: P.id, ...(P === doc ? {} : { stay: true }) }); });
    if (T) { addAssets([T]); if (room) { it = { id: nid(), src: T.id, x: x0, y: y0, flip: false, back: !!(o && o.back) }; doc.objects.splice(o ? doc.objects.indexOf(o) + 1 : doc.objects.length, 0, it); } } if (room) objCommit(was);
  });
  sel = null; dirty(); if (it) { stampSource = null; S.objSrc = T.id; saveS(); setTool('objects'); objSel = it.id; } buildOpts(); buildPalette(); req(); toast(!keep ? 'Gone · ↶ brings it back' : !q ? `${T.name} is a copy, the tiles stay as they are` : it ? `${T.name} stands by itself now · tap it to say what it does` : `${T.name} is a sprite now, and the gap is closed`); return T;
}
async function liftOut(keep = true) {
  if (!sel && !float) return toast('Select something first'); commitFloat(); if (!sel) return; const D = doc, s = sel; if ((s.x1 - s.x0) * (s.y1 - s.y0) > 5000) { toast('Closing the gap…'); await new Promise(r => setTimeout(r, 40)); if (doc !== D || sel !== s) return; } liftNow(keep);
}
// Whoever pulls at what they have marked in a room takes it along.
function liftDrag(s) { const T = liftNow(), o = T && doc.objects.find(o => o.id === objSel); stroke = o ? { tool: 'objects', o, other: null, before: cloneObjs(doc.objects), dx: s.sx - o.x, dy: s.sy - o.y, t0: s.t0, moved: false, again: false, tail: [], label: 'Move ' + T.name } : { tool: 'none' }; }
