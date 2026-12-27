'use strict';
/* Picksel — Looks: the shelf that pieces come from, and the page where one of them gets its colors, words and choices.
   Everything on the page shows at once in the picture on top of it and in the room behind it. */

/* ---------- small pictures of pieces ---------- */
const PIC_PART = { sky: [0, 0, 300, 384], clouds: [330, 0, 330, 130], faraway: [230, 0, 330, 190], street: [0, 0, 120, 84], city: [0, 0, 320, 384], wires: [0, 0, 460, 46], falling: null }; // what is as large as a room shows the part that says it best
const piecePics = new Map();
function piecePic(by, size, o = {}, high = size) {
  const P = PIECES[by], c = h('canvas', { width: 2, height: 2, 'aria-hidden': 'true' }), key = by + JSON.stringify(o), put = src => { const k = Math.min(size / src.width, high / src.height), s = k >= 1 ? Math.floor(k) : k, sharp = k >= 1; c.width = sharp ? src.width : Math.max(1, Math.round(src.width * s * 2)); c.height = sharp ? src.height : Math.max(1, Math.round(src.height * s * 2)); c.style.cssText = `width:${Math.round(src.width * s)}px;height:${Math.round(src.height * s)}px`; const g = c.getContext('2d'); g.imageSmoothingEnabled = !sharp; g.drawImage(src, 0, 0, c.width, c.height); };
  c.style.cssText = `width:${Math.min(size, high)}px;height:${Math.min(size, high)}px`;
  const draw = () => { let src = piecePics.get(key); if (!src) { const a = makePiece({ by, o }), q = PIC_PART[by], px = composite(0, { float: false }, a), [fx, fy] = a.foot, bh = a.made.h, b = q ? [fx + q[0], fy - bh + q[1], q[2], q[3]] : pictureBox(a), [bx, y0, w, hh] = b.map(Math.round), out = new Uint32Array(w * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const X = bx + x, Y = y0 + y; if (X >= 0 && Y >= 0 && X < a.w && Y < a.h) out[y * w + x] = px[Y * a.w + X]; } src = arrToCanvas(out, w, hh); piecePics.set(key, src); if (piecePics.size > 160) piecePics.delete(piecePics.keys().next().value); } put(src); };
  if (piecePics.has(key)) draw(); else whenSeen(c, draw); return c;
}

/* ---------- the shelf ---------- */
const SHELVES = [['parts', 'Game parts'], ['town', 'Town'], ['people', 'People']], TOWN_SHELF = ['Houses and walls', 'On a wall', 'Street', 'Green', 'Sky and far away', 'To collect'];
function shelfSheet(b) {
  const at = SHELVES.some(q => q[0] === S.shelf) ? S.shelf : doc.kind === 'map' && roomPieces(doc).length ? 'town' : 'parts', cards = list => h('div', { class: 'gCards' }, list.map(([by, name, o]) => h('button', { type: 'button', class: 'gCard sprite', 'aria-label': 'Add ' + name, onclick: () => usePiece(by, o, name) }, h('span', { class: 'pic' }, piecePic(by, 74, o, 54)), h('b', {}, name))));
  b.append(btn('Draw it yourself', drawThing, 'pri full', 'pencil'), h('div', { class: 'gGap' }, segField(SHELVES, at, v => { S.shelf = v; saveS(); renderSheet(); })));
  if (at === 'parts') {
    b.append(h('p', { class: 'gHint' }, 'They wear your palette, already know what to do, and every pixel is yours to change.'));
    for (const [name, list] of PART_GROUPS) b.append(h('h4', {}, name), h('div', { class: 'gCards' }, list.map(id => { const a = partPreview(id); return h('button', { type: 'button', class: 'gCard sprite', 'aria-label': 'Add ' + a.name, onclick: () => usePart(id) }, h('span', { class: 'pic' }, assetThumb(a, 46)), h('b', {}, a.name)); })));
  } else if (at === 'town') {
    b.append(h('p', { class: 'gHint' }, 'Drag a box in the room, and it stands there as large as you drew it. Colors, words and size can still be changed later.'));
    for (const g of TOWN_SHELF) b.append(h('h4', {}, g), cards(Object.entries(PIECES).filter(([, P]) => P.in === g).map(([by, P]) => [by, P.name])));
  } else b.append(h('h4', {}, 'People'), cards([['person', SOMEBODY, { look: anyBody() }], ...CROWD.map(([name, look]) => ['person', name, { look }])]), h('p', { class: 'gHint' }, 'Somebody is another person with every tap. Tap one in the room to change how they look and what they do.'), h('h4', {}, 'Animals'), cards(Object.entries(PIECES).filter(([, P]) => P.in === 'Animals').map(([by, P]) => [by, P.name])));
  b.append(h('div', { class: 'gGap' }, btn('From a picture or file…', () => pickFile('', f => importFile(f, true)), 'full')));
}

/* ---------- colors ---------- */
const PAINTS = ['sand', 'tan', 'stone', 'cream', 'white', 'pink', 'brick', 'red', 'orange', 'yellow', 'gold', 'green', 'blue', 'navy', 'brown', 'gray', 'steel', 'dark'];
const hexOf = c => '#' + String(Town.C[c] || c || 'ffffff').replace('#', '').slice(0, 6);
// Named colors first, then the project's own, then any other. on(color, live): live while a finger is still choosing.
function paintPick(v, on, list = PAINTS, mine = true) {
  const now_ = hexOf(v), swatch = (c, name) => { const b = h('button', { type: 'button', class: 'sw' + (hexOf(c) === now_ ? ' cur' : ''), style: 'background:' + hexOf(c), 'aria-label': name, 'aria-pressed': hexOf(c) === now_ ? 'true' : 'false' }); b.onclick = () => on(c); return b; };
  const known = new Set(list.map(hexOf)), own = !mine || project.palette.length > 96 ? [] : [...new Set(project.palette.filter(c => A(c) === 255).map(c => hex(c).toLowerCase()))].filter(c => !known.has(c)), any = h('input', { type: 'color', value: now_, 'aria-label': 'Any color' }), free = !known.has(now_) && !own.includes(now_);
  any.oninput = () => on(any.value.slice(1), true); any.onchange = () => on(any.value.slice(1)); return h('div', { class: 'swRow gPaint' }, h('label', { class: 'sw any' + (free ? ' cur' : ''), style: free ? 'background:' + now_ : '', title: 'Any color' }, any), list.map(c => swatch(c, c)), own.map(c => swatch(c.slice(1), c)));
}

/* ---------- the page of one piece ---------- */
const canStand = A => isMade(A) && !fixedSize(A) && !pieceOf(A).role && ([4, 5, 6, 11].includes(pieceOf(A).rank) || ['awning', 'tank', 'ac', 'sign'].includes(A.made.by));
const standRole = A => ({ k: 'block', does: 'still', thin: 1, area: [Math.max(0, Math.min(A.w - 1, A.foot[0])), Math.max(0, A.foot[1] - A.made.h), Math.min(A.w, A.made.w), 8] });
function otherLook(room, id) { const o = room.objects.find(o => o.id === id), A = o && objSrc(o); if (isMade(A)) remake(room, id, { o: { seed: ((pieceSet(A.made).seed || 1) * 31 + 17) % 9973 + 1 } }, { label: 'Another one' }); buildOpts(); buildPalette(); }
function openLook(room, id, a = null) {
  const o = room && room.objects.find(q => q.id === id), A = o ? objSrc(o) : a; if (!isMade(A)) return A && openBehavior(A, room, id); const st = { room: o ? room : null, id, a: A.id, all: !!pieceOf(A).one, tab: 'look' }; pushSheet('look', A.name, b => lookSheet(b, st));
}
// What the page is about: { o, A }, the thing in the room and its sprite, as they are now. Null when they are gone.
const lookOf = st => { const o = st.room && project.assets.includes(st.room) && st.room.objects.find(q => q.id === st.id), A = o ? objSrc(o) : assetById(st.a); return isMade(A) && (!st.room || o) ? { o, A } : null; };
// Which setting a change is about. Only quick changes of the very same one are one step back: skin and hair are two.
const lookKey = (A, c) => { const set = pieceSet(A.made); return Object.entries(c.o || c).map(([k, v]) => { const was = set[k] || {}; return k + (v && typeof v === 'object' && !Array.isArray(v) ? ':' + Object.keys({ ...was, ...v }).filter(q => !same(was[q], v[q])) : ''); }).join(); };
function lookPut(st, c, label) {
  cancelAnimationFrame(st.due); const q = lookOf(st); if (!q) return null; const B = remake(st.room, st.id, c, { all: st.all, label: label || pieceOf(q.A).name + ' look', key: label ? '' : lookKey(q.A, c), a: q.A }); if (B) st.a = B.id; if (stampSource === 'piece' && hand && hand.by === q.A.made.by) hand.o = clone(B.made.o); buildPalette(); buildOpts(); return B;
}
function lookSheet(b, st) {
  const q = lookOf(st); if (!q) return popSheet(); const { o, A } = q;
  const P = pieceOf(A), n = usesOf(A.id), set = pieceSet(A.made), pic = h('div', { class: 'gFilm lookPic' }), name = P.name.toLowerCase(); let touched = !asMade(A) && handWork(A) === null;
  const show = () => { const a = o ? objSrc(o) : assetById(st.a), [x, y, w, hh] = P.at === 'room' ? [a.foot[0], a.foot[1] - a.made.h, Math.min(a.w, 420), Math.min(a.h, a.made.h)] : artBoxOf(a), k = Math.min(3, Math.min(320, innerWidth - 60) / w, Math.min(innerHeight * .24, 170) / hh), t = a.tags.find(t => /^(idle|stand)$/i.test(t.name)) || { from: 0, to: a.frames.length - 1 }, list = []; for (let f = t.from; f <= t.to; f++) list.push([Math.max(16, a.frames[f].dur || 100), lazy(() => lookAs(cutOut(composite(f, { float: false }, a), a.w, x, y, w, hh), w, hh))]); pic.replaceChildren(film(list, w, hh, k * Math.max(w, hh))); };
  const change = (c, live) => { lookPut(st, c); show(); if (!live) renderSheet(); }, put = (k, v, live) => { if (!live) return change({ o: { [k]: v } }); cancelAnimationFrame(st.due); st.due = requestAnimationFrame(() => change({ o: { [k]: v } }, true)); }; // a finger in the color picker asks for more pictures than the screen can show
  show(); b.append(pic);
  if (touched) b.append(h('p', { class: 'gHint' }, 'You have drawn a lot on this one. A new look draws it anew, and ↶ brings yours back.'));
  if (n > 1 && o) b.append(segField([['one', 'Just this one'], ['all', n === 2 ? 'Both of them' : `All ${n} of them`]], st.all ? 'all' : 'one', v => { st.all = v === 'all'; renderSheet(); }));
  if (P.page === 'person') { b.append(h('div', { class: 'gGap' }, segField([['look', 'Looks'], ['does', 'Does']], st.tab, v => { st.tab = v; renderSheet(); }))); if (st.tab === 'does') personDoes(b, st); else personFields(b, set, (look, live) => put('look', look, live)); } else if ('seed' in P.o) b.append(btn('Another one', () => put('seed', ((set.seed || 1) * 31 + 17) % 9973 + 1), 'full gGap', 'dice'));
  for (const [key, label, kind, more] of P.looks) {
    const v = set[key]; if (/^ink$/.test(key) && 'text' in set && !set.text) continue;
    if (kind === 'paint') b.append(field(label, paintPick(v, (c, live) => put(key, c, live))));
    if (kind === 'pick') b.append(field(label, segField(more, more.some(([q]) => q === v) ? v : more[0][0], q => put(key, more.find(([z]) => String(z) === String(q))[0]))));
    if (kind === 'yes') b.append(toggleRow(label, more, () => !!pieceSet((o ? objSrc(o) : assetById(st.a)).made)[key], q => { put(key, q ? 1 : 0, true); if (key === 'drive') renderSheet(); }));
    if (kind === 'text') { const i = more === 'lines' ? h('textarea', { rows: 2, dir: 'auto' }) : h('input', { type: 'text', maxlength: typeof more === 'number' ? more : 40, enterkeyhint: 'done', autocomplete: 'off', dir: 'auto' }), had = !!v; i.value = v; i.oninput = () => { put(key, i.value, true); if (!!i.value !== had && P.looks.some(q => q[0] === 'ink')) i.onchange = () => renderSheet(); }; if (more !== 'lines') i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; b.append(field(label, i)); }
    if (kind === 'crew') crewField(b, label, v || [], l => put(key, l));
  }
  if (!P.fixed && P.at !== 'room' && doc.kind === 'map') { const [lw, lh] = P.least || [4, 4], size = (k, v) => change({ [k]: v }, true); b.append(h('div', { class: 'grid2' }, field('Width', numField(A.made.w, { min: lw, max: 2048, on: v => size('w', v) })), P.wide || P.ratio ? null : field('Height', numField(A.made.h, { min: lh, max: 2048, on: v => size('h', v) })))); }
  if (canStand(A)) { const own = () => { const q = o ? objSrc(o) : assetById(st.a); return [q, o ? paramsOf(q, o) : paramsOf(q)]; }; b.append(toggleRow('You can stand on it', 'Jump up through it, or walk on it', () => own()[1].k === 'block', on => { const [q] = own(); if (o && !st.all && usesOf(q.id) > 1) objChange(st.room, o.id, x => { if (on) x.p = { ...x.p, ...standRole(q) }; else delete x.p; }, P.name + ': stand on it'); else assetEdit(q, () => { q.role = on ? standRole(q) : clone(pieceOf(q).role || { k: 'scenery' }); }, P.name + ': stand on it'); })); }
  b.append(h('div', { class: 'gList' }, navRow('gear', 'Behavior', 'What it does in the game', () => openBehavior(o ? objSrc(o) : assetById(st.a), st.room, st.id)), doc !== A ? navRow('pencil', 'Edit art', 'What you draw on it stays when you change its look', () => { closeSheet(); studioJump(o ? objSrc(o) : assetById(st.a), 'pencil'); }) : null));
}
const artBoxOf = a => { const b = a.frames.map((_, f) => f).slice(0, 24).map(f => boxIn(composite(f, { float: false }, a), a.w, a.h)).filter(Boolean); if (!b.length) return [0, 0, a.w, a.h]; const x = Math.min(...b.map(q => q[0])), y = Math.min(...b.map(q => q[1])); return [x, y, Math.max(...b.map(q => q[2])) - x + 1, Math.max(...b.map(q => q[3])) - y + 1]; };
function boxIn(px, w, hh) { let x0 = w, y0 = hh, x1 = -1, y1 = -1; for (let i = 0; i < px.length; i++) if (px[i] >>> 24) { const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } return x1 < 0 ? null : [x0, y0, x1, y1]; }

/* ---------- people ---------- */
const SOMEBODY = 'Somebody', CROWD = [
  ['Boy', {}], ['Footballer', { top: 'shirt', topColor: '2f8f5a', trim: 'f4f1ee', number: 10, hair: 'short', skin: 'e0a673', legColor: 'f1ede6' }],
  ['Boy in a thobe', { top: 'thobe', topColor: 'f1ede6', hair: 'short', skin: 'e0a673', shoes: 'sandals', shoeColor: '6d4a35' }], ['Big brother', { tall: 1.12, hair: 'buzz', topColor: '2a2f3a', trim: '', legs: 'pants', legColor: '55607a', extra: '', face: 'calm' }],
  ['Girl', { hair: 'tail', top: 'dress', topColor: 'e3a13a', trim: 'f4f1ee', extraColor: 'd8557a', legs: 'pants', legColor: '6b5a8a' }], ['Little one', { tall: .8, hair: 'curly', stripes: 'hoops', topColor: 'e8b23a', trim: 'c43c34', skin: 'c98455' }],
  ['Father', { tall: 1.24, top: 'thobe', topColor: 'f4f1ea', hair: 'ghutra', extra: 'stache', skin: 'c98455', shoes: 'sandals', shoeColor: '5a3b2a', face: 'calm' }], ['Mother', { tall: 1.14, top: 'abaya', topColor: '2b2733', hair: 'long', hairColor: '2b2023', shoes: 'sneakers', shoeColor: '4a4452' }],
  ['Shopkeeper', { tall: 1.2, hair: 'short', extra: 'stache', topColor: '7a9a5a', trim: 'e9efe0', legs: 'pants', legColor: '4a4a58', wide: 1.12, skin: 'a9683f' }], ['Grandfather', { tall: 1.1, top: 'thobe', topColor: 'e9e2d2', hair: 'ghutra', hairColor: '9b9aa4', extra: 'beard', face: 'happy', shoes: 'sandals', shoeColor: '6d4a35' }],
];
const HEADS = [['curly', 'Curly'], ['short', 'Short'], ['buzz', 'Very short'], ['long', 'Long'], ['tail', 'Ponytail'], ['none', 'Bald'], ['ghutra', 'Ghutra'], ['scarf', 'Headscarf']], TOPS = [['shirt', 'T-shirt'], ['sweater', 'Long sleeves'], ['thobe', 'Thobe'], ['dress', 'Dress'], ['abaya', 'Abaya']];
// Somebody in small: the head, or all of them.
function bodyPic(look, size, head = false) {
  const t = People.tallOf(look), W = head ? 26 : 44, H_ = head ? 30 : t + 14, b = new Board(W, H_); People.draw(b, head ? 12 : 22, head ? t + 7 : H_ - 3, look, People.STAND); const k = Math.max(1, Math.floor(size / H_)) >= 1 && size >= H_ ? Math.floor(size / H_) : size / H_, c = lookAs(b.pixels(), W, H_); c.style.cssText = `width:${Math.round(W * k)}px;height:${Math.round(H_ * k)}px;image-rendering:${k < 1 ? 'auto' : 'pixelated'}`; return c;
}
function anyBody(seed = Date.now() % 1e6) { // somebody nobody has seen before
  const q = dice(seed), one = l => l[q.int(0, l.length - 1)], grown = q() < .35, robe = q() < .3, hair = one(grown ? ['short', 'buzz', 'ghutra', 'none', 'long', 'scarf'] : ['curly', 'short', 'buzz', 'tail', 'long']), paint = ['2c5fd0', '2f8f5a', 'b8393a', 'eebd2e', 'f1ece6', '3a3b4d', 'd98a3a', '7a5aa8', '3f9fb0', 'd8708a'], top = robe ? (hair === 'scarf' || hair === 'long' ? 'abaya' : hair === 'tail' ? 'dress' : 'thobe') : one(['shirt', 'shirt', 'sweater']), c = top === 'thobe' ? one(['f3eee8', 'cdb79a', '8f97a8']) : top === 'abaya' ? one(['2b2733', '3a3b4d', '5a3b52']) : one(paint);
  return cleanLook({ ...People.LOOK, skin: one(People.SKINS.slice(0, 5)), hair, hairColor: one(People.HAIRS.slice(0, 4)), top, topColor: c, trim: one(['f4f1ee', '2a2630', 'eebd2e']), number: top === 'shirt' && q() < .4 ? q.int(1, 23) : '', stripes: top === 'shirt' && q() < .3 ? one(['vertical', 'hoops', 'band', 'half']) : '', legs: one(['shorts', 'pants']), legColor: one(['ddd6cf', '2a2630', '55607a', '6b6f7d']), shoes: robe && top === 'thobe' ? 'sandals' : 'sneakers', shoeColor: one(['27407c', 'e8e2da', '5b3a28', '2a2630', 'b8393a']), socks: robe ? 0 : 1, extra: grown && q() < .4 ? one(['beard', 'stache', 'glasses']) : q() < .15 ? 'cap' : '', extraColor: one(paint), tall: grown ? 1.2 : one([.84, 1, 1, 1.1]), face: one(['happy', 'calm', 'grin']) });
}
function personFields(b, set, on) {
  const L_ = { ...People.LOOK, ...set.look }, put = (k, v, live) => on(cleanLook({ ...L_, [k]: v }), live), pick = (label, key, list, hint) => field(label, segField(list, L_[key], v => put(key, list.find(([q]) => String(q) === String(v))[0])), hint), color = (label, key, list) => field(label, paintPick(L_[key], (c, live) => put(key, hexOf(c).slice(1), live), list)), robe = ['thobe', 'dress', 'abaya'].includes(L_.top);
  b.append(btn('Surprise me', () => on(anyBody()), 'full gGap', 'dice'));
  b.append(field('Skin', h('div', { class: 'swRow gPaint' }, People.SKINS.map((c, i) => { const q = h('button', { type: 'button', class: 'sw' + (c === L_.skin ? ' cur' : ''), style: 'background:#' + c, 'aria-label': 'Skin ' + (i + 1), 'aria-pressed': c === L_.skin ? 'true' : 'false' }); q.onclick = () => put('skin', c); return q; }))));
  b.append(field('Head', strip(...HEADS.map(([k, n]) => pickBtn(k === L_.hair, () => put('hair', k), bodyPic({ ...L_, hair: k }, 60, true), n)))));
  if (!['none', 'ghutra', 'scarf'].includes(L_.hair) || /beard|stache/.test(L_.extra)) b.append(color('Hair color', 'hairColor', People.HAIRS)); b.append(pick('With', 'extra', [['', 'Nothing'], ['glasses', 'Glasses'], ['cap', 'Cap'], ['stache', 'Mustache'], ['beard', 'Beard']]));
  if (L_.extra === 'cap' || L_.hair === 'scarf' || L_.hair === 'tail') b.append(color(L_.hair === 'scarf' ? 'Headscarf' : L_.extra === 'cap' ? 'Cap' : 'Hair band', 'extraColor', PAINTS));
  b.append(field('Wears', strip(...TOPS.map(([k, n]) => pickBtn(k === L_.top, () => put('top', k), bodyPic({ ...L_, top: k }, 74), n)))), color('Color', 'topColor', PAINTS));
  if (!robe) b.append(pick('Pattern', 'stripes', [['', 'Plain'], ['vertical', 'Stripes'], ['hoops', 'Hoops'], ['band', 'Band'], ['half', 'Halves']])); if (L_.top !== 'abaya') b.append(color('Second color', 'trim', PAINTS));
  if (!robe) { const no = h('input', { type: 'text', inputmode: 'numeric', maxlength: 2, value: L_.number, placeholder: 'None', enterkeyhint: 'done', autocomplete: 'off' }); no.oninput = () => { no.value = no.value.replace(/\D/g, ''); put('number', no.value === '' ? '' : +no.value, true); L_.number = no.value === '' ? '' : +no.value; }; no.onkeydown = e => { if (e.key === 'Enter') no.blur(); }; b.append(field('Number on the shirt', no)); }
  if (!robe) b.append(pick('Legs', 'legs', [['shorts', 'Shorts'], ['pants', 'Pants']]), color('Color of the ' + (L_.legs === 'pants' ? 'pants' : 'shorts'), 'legColor', PAINTS)); else if (L_.top === 'dress') b.append(color('Legs', 'legColor', PAINTS));
  b.append(pick('Shoes', 'shoes', [['sneakers', 'Sneakers'], ['sandals', 'Sandals'], ['none', 'Barefoot']])); if (L_.shoes !== 'none') b.append(color('Color of the shoes', 'shoeColor', PAINTS));
  b.append(pick('How tall', 'tall', [[.8, 'Little'], [1, 'Child'], [1.12, 'Teen'], [1.24, 'Grown-up']].some(([v]) => v === L_.tall) ? [[.8, 'Little'], [1, 'Child'], [1.12, 'Teen'], [1.24, 'Grown-up']] : [[L_.tall, 'As now'], [.8, 'Little'], [1, 'Child'], [1.12, 'Teen'], [1.24, 'Grown-up']]), pick('Build', 'wide', [[.9, 'Slim'], [1, 'Normal'], [1.14, 'Broad']]), field('Face', strip(...[['happy', 'Happy'], ['calm', 'Calm'], ['grin', 'Grin'], ['sad', 'Sad'], ['angry', 'Angry']].map(([k, n]) => pickBtn(k === L_.face, () => put('face', k), bodyPic({ ...L_, face: k }, 60, true), n)))));
}
// Friends in the back of the pickup: people of this project first, then others.
function crewField(b, label, list, on) {
  const max = 5, own = project.assets.filter(a => isMade(a) && a.made.by === 'person').map(a => [a.name, pieceSet(a.made).look || {}]);
  b.append(field(label, strip(...(list.length ? list.map((l, i) => pickBtn(true, () => on(list.filter((_, j) => j !== i)), bodyPic(l, 52, true), 'Take out')) : [h('small', { class: 'gHint' }, 'Nobody yet')]))));
  if (list.length < max) b.append(field('Get in', strip(...[...own, ...CROWD].map(([n, l]) => pickBtn(false, () => on([...list, cleanLook({ ...People.LOOK, ...l })]), bodyPic(l, 52, true), n)))));
}
