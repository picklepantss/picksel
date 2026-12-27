'use strict';
/* Picksel — Text: words as pixels, for signs, logos and title pictures.
   Tap where they go, then type. Until you accept them they stay words: drag them, tap them to change them,
   tap a color to paint them. In a room they become a thing of their own, like everything that stands there. */

/* ---------- letters ----------
   The game's own letters are 7 pixels tall and know every language. These are 5 tall, for small signs:
   the letter, then its columns, one digit (0 to v) each, the top pixel first. */
const TINY = '0vhv 12v 2pli 3hlv 474v 5nl9 6ult 71p7 8vlv 9nlf Au5u Bvla Cehh Dvhe Evlh Fv51 Gehlt Hv4v Iv J8gf Kv4r Lvgg Mv242v Nv24v Oehhe Pv52 Qeh9m Rv5q Sil9 T1v1 Uvgv Vfgf Wv848v Xr4r Y3s3 Zplj .g ,g8 !n ?1l2 \'3 "303 -44 +4e4 :a ;ga /o43 (eh )he &al8k %p4j #avava *525 =aaa <4ah >ha4 $av5 €ellh _ggg ♥6fuf6 ★qe7eq →44le4 ←4el44 •4';
const TINY_MARKS = { '\u0300': [1, 2, 0], '\u0301': [0, 2, 1], '\u0302': [2, 1, 2], '\u0303': [2, 3, 1], '\u0308': [2, 0, 2], '\u030a': [0, 3, 0], '\u030c': [1, 2, 1] };
let tinyAt = null;
// Columns of bits as the game has them: bit 3 is the top of a capital, so that there is room for accents.
function tinyLetter(ch) {
  if (!tinyAt) tinyAt = new Map(TINY.split(' ').map(g => [g[0], [...g.slice(1)].map(q => parseInt(q, 32) << 3)]));
  if (ch === ' ') return { w: 2, c: [] }; const all = [...ch.toUpperCase().normalize('NFD')], base = tinyAt.get(all[0]); if (!base || all.slice(1).some(m => !TINY_MARKS[m] && m !== '\u0327')) return ch === 'ß' ? tinyLetter('B') : PK.letter(ch);
  let c = base; for (const m of all.slice(1)) { c = c.slice(); if (m === '\u0327') { c[c.length >> 1] |= 3 << 8; continue; } while (c.length < 3) c = [0, ...c, 0].slice(0, 3); const x = (c.length - 3) >> 1; TINY_MARKS[m].forEach((b, i) => { c[x + i] |= b << 1; }); }
  return { w: c.length, c };
}
// A line as it is drawn, from left to right → { c: its columns of bits, img: [[a colored sign, where it goes]] }. Arabic letters are joined, and words of both kinds stand in their order, as in the game.
function textLine(s, face) {
  const ch = [...s], c = [], img = [], gaps = new Set(); let x = 0; for (const [g, i, as = ch[i]] of PK.signs(s).l) { const q = as && face === 'tiny' ? tinyLetter(as) : g; while (c.length < x + q.w) c.push(0); if (q.img) img.push([q, x]); q.c.forEach((v, j) => { c[x + j] |= v; }); x += q.w; if (q.c.length <= q.w) gaps.add(x); x++; }
  while (c.length < x - 1) c.push(0); return face === 'bold' ? textBold(c, img, gaps) : { c, img };
}
// Every stroke one pixel thicker. Where only one pixel of air is left, in a hole, an opening or between two letters, there is one more first, so that nothing closes.
function textBold(c, img, gaps) {
  const n = c.length, runs = y => { const l = []; for (let x = 0, a = 0; x <= n; x++) if (x === n || c[x] >> y & 1) { if (x > a || x === n) l.push([a || -9, x === n ? n + 9 : x - 1]); a = x + 1; } return l; }, twice = new Set([...gaps].filter(x => x < n)); let above = [];
  for (let y = 0; y < 13; y++) { const here = runs(y); for (const [a, b] of here) { if (a === b) twice.add(a); for (const [i, j] of above) if (Math.max(a, i) === Math.min(b, j)) twice.add(Math.max(a, i)); } above = here; }
  const wide = [], at = []; c.forEach((v, i) => { at.push(wide.length); wide.push(v); if (twice.has(i)) wide.push(v); }); const out = []; for (let i = 0; i <= wide.length; i++) out.push((wide[i] || 0) | (wide[i - 1] || 0)); return { c: out, img: img.map(([g, x]) => [g, at[x]]) };
}

/* ---------- words to pixels ---------- */
const TEXT_LOOK = { face: 'normal', k: 1, edge: '', round: 1, shade: 0, align: 'c' };
// The second color goes around the letters. Where it could not be told from them, the darkest or lightest color of the palette does.
const textEdge = c => { const far = q => Math.abs(luma(q) - luma(c)); return (far(S.bg) > 40 ? S.bg : project.palette.reduce((m, q) => far(q) > far(m) ? q : m, c)) | 0xFF000000; };
// Bigger letters get corners as if they had been drawn at that size: diagonals run straight, bends turn, ends stay square and holes stay open.
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
function bends(px, w, hh, x, y) { // how much of each corner changes, as a part of the pixel: filled where it is empty, cut where it is not
  const on = (i, j) => x + i >= 0 && y + j >= 0 && x + i < w && y + j < hh && px[(y + j) * w + x + i] === 1, me = on(0, 0), alone = me && [-1, 0, 1].every(j => [-1, 0, 1].every(i => (!i && !j) || !on(i, j)));
  const c = CORNERS.map(([i, j]) => { const a = on(i, 0), b = on(0, j), d = on(i, j), A_ = on(-i, 0), B_ = on(0, -j); return alone ? .3 : me ? (!a && !b && !d && A_ && B_ ? .5 : 0) : !a || !b || (A_ && B_) ? 0 : d || A_ || B_ ? .5 : 1; }); return c.some(v => v) ? c : null;
}
function inBend(c, v, x, y) { for (let i = 0; i < 4; i++) { const q = (CORNERS[i][0] < 0 ? x : 1 - x) + (CORNERS[i][1] < 0 ? y : 1 - y); if (c[i] && (c[i] === 1 ? q < .999 : q <= c[i] + .001)) return !v; } return !!v; }
function textArt(t, ink = S.fg, around = textEdge(S.fg)) { // → {w, h, px}, cut to what there is, or null
  const lines = String(t.s).replace(/\s+$/, '').split('\n').slice(0, 12).map(s => textLine(s.slice(0, 120), t.face)), wide = l => l.c.length, bw = Math.max(1, ...lines.map(wide));
  const span = lines.map(l => { let all = l.img.length ? 8191 : 0; for (const v of l.c) all |= v; return all ? [Math.log2(all & -all), 31 - Math.clz32(all)] : null; }), cap = t.face === 'tiny' ? 5 : 7;
  let pitch = cap + 2; span.forEach((s, i) => { const n = span[i + 1]; if (s && n) pitch = Math.max(pitch, s[1] - n[0] + 2); }); const bh = (lines.length - 1) * pitch + 13;
  const small = new Uint32Array(bw * bh); lines.forEach((l, i) => {
    const x = t.align === 'l' ? 0 : t.align === 'r' ? bw - wide(l) : (bw - wide(l)) >> 1; l.c.forEach((v, j) => { for (let y = 0; v; y++, v >>= 1) if (v & 1 && i * pitch + y < bh) small[(i * pitch + y) * bw + x + j] = 1; });
    for (const [g, at] of l.img) { const d = new Uint32Array(g.img.getContext('2d').getImageData(0, 0, g.w, 13).data.buffer); for (let y = 0; y < 13; y++) for (let j = 0; j < g.w; j++) if (d[y * g.w + j] >>> 24 > 100) small[(i * pitch + y) * bw + x + at + j] = d[y * g.w + j] | 0xFF000000; }
  });
  let k = clamp(Math.round(t.k) || 1, 1, 16); while (k > 1 && bw * bh * k * k > 2e6) k--;
  const thick = Math.max(1, Math.round(k / 3)), deep = Math.max(1, Math.round(k * .7)), pad = thick + deep, w = bw * k + pad * 2, hh = bh * k + pad * 2, ink_ = new Uint32Array(w * hh), lit = (t.shade && shadeStep(ink, -1)) || ink, dim = (t.shade && shadeStep(ink, 1)) || ink;
  for (let y = 0; y < bh * k; y++) {
    const row = Math.min(lines.length - 1, Math.floor(y / k / pitch)), part = (y / k - row * pitch - 3 + .5 / k) / cap, col = part < .28 ? lit : part > .62 ? dim : ink, sy = Math.floor(y / k), to = (y + pad) * w + pad;
    for (let x = 0; x < bw; x++) { const v = small[sy * bw + x], edges = t.round && k > 1 && v < 2 && bends(small, bw, bh, x, sy); for (let i = 0; i < k; i++) if (edges ? inBend(edges, v, (i + .5) / k, (y % k + .5) / k) : v) ink_[to + x * k + i] = v > 1 ? v : col; }
  }
  const out = ink_.slice(), put = (from, dx, dy) => { for (let y = Math.max(0, -dy); y < Math.min(hh, hh - dy); y++) for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x++) if (from[y * w + x] && !out[(y + dy) * w + x + dx]) out[(y + dy) * w + x + dx] = around; };
  if (t.edge === 'line' || t.edge === 'deep') for (let y = -thick; y <= thick; y++) for (let x = -thick; x <= thick; x++) if ((x || y) && (thick === 1 ? 1 : x * x + y * y <= (thick + .4) ** 2)) put(ink_, x, y);
  if (t.edge === 'deep') { const ring = out.slice(); for (let i = 1; i <= deep; i++) put(ring, 0, i); } if (t.edge === 'drop') for (let i = 1; i <= deep; i++) put(ink_, i, i);
  const b = boundsOf(out, w, hh); if (!b) return null; const W = b.x1 - b.x0 + 1, H_ = b.y1 - b.y0 + 1, px = new Uint32Array(W * H_); for (let y = 0; y < H_; y++) px.set(out.subarray((b.y0 + y) * w + b.x0, (b.y0 + y) * w + b.x1 + 1), y * W); return { w: W, h: H_, px };
}

/* ---------- the page where they are written ---------- */
function writeWords(was, yes) { // → what to write and how, or null
  let words, show; const done = dialog((box, close) => {
    const t = { ...TEXT_LOOK, ...S.textLook, s: '', ...was }, view_ = h('div', { class: 'gFilm gWords' }), note = h('small', { class: 'gHint' }), rows = h('div'); let own = !!was, ok;
    show = () => {
      if (!own) { t.k = (S.textLook || TEXT_LOOK).k; const one = t.k > 1 && doc.kind !== 'map' && textArt({ ...t, k: 1 }); if (one) t.k = clamp(Math.floor(doc.w / one.w), 1, t.k); if (dial) dial.value = t.k; } // a size that fits, until one is chosen
      const a = textArt(t); view_.classList.toggle('pale', luma(shown(S.fg)) < 110); view_.innerHTML = ''; ok.disabled = !a; rows.style.display = t.s.trim().includes('\n') ? '' : 'none'; note.textContent = a ? `${a.w} × ${a.h} pixels` + (doc.kind !== 'map' && (a.w > doc.w || a.h > doc.h) ? `, bigger than this picture (${doc.w} × ${doc.h})` : '') : 'Every language works, and so do ♥ ★ →';
      if (a) { const c = arrToCanvas(mapArr(a.px, displayFn()), a.w, a.h), z = Math.min(8, ((view_.clientWidth || 320) - 16) / a.w, ((view_.clientHeight || 100) - 14) / a.h), s = z >= 1 ? Math.floor(z) : z; c.style.cssText = `width:${a.w * s}px;height:${a.h * s}px;image-rendering:${z < 1 ? 'auto' : 'pixelated'}`; view_.append(c); }
    }; const set = (key, v) => { t[key] = v; show(); }; let dial = null;
    words = h('textarea', { rows: clamp(t.s.split('\n').length, 1, 4), placeholder: 'Your words', 'aria-label': 'Your words', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' }); words.value = t.s; words.oninput = () => { words.rows = clamp(words.value.split('\n').length, 1, 4); set('s', words.value); };
    dial = numField(t.k, { min: 1, max: 16, unit: '×', on: v => { own = true; set('k', v); } }); rows.append(field('Lines', segField([['l', 'Left'], ['c', 'Middle'], ['r', 'Right']], t.align, v => set('align', v))));
    const inks = strip(...project.palette.map(c => h('button', { type: 'button', class: 'sw' + (c === S.fg ? ' cur' : ''), 'aria-label': hex(c), style: `background:${css(shown(c))}`, onclick: e => { setFG(c); for (const b of inks.children) b.classList.toggle('cur', b === e.currentTarget); show(); } })));
    ok = h('button', { class: 'btn pri', onclick: () => { const { s, ...look } = t; S.textLook = look; saveS(); close(t); } }, yes || (was ? 'Done' : 'Place it'));
    box.classList.add('gChoose'); box.append(view_, note, words, field('Letters', segField([['tiny', 'Tiny'], ['normal', 'Normal'], ['bold', 'Bold']], t.face, v => set('face', v))), h('div', { class: 'gDial' }, h('span', {}, 'Size'), dial), field('Color', inks),
      field('Around them', segField([['', 'Nothing'], ['line', 'Outline'], ['drop', 'Shadow'], ['deep', 'Depth']], t.edge, v => set('edge', v))), rows,
      toggleRow('Smooth corners', 'For letters of size 2 and more', () => !!t.round, v => set('round', v ? 1 : 0)), toggleRow('Light from above', 'Uses the neighbors of your color in the palette', () => !!t.shade, v => set('shade', v ? 1 : 0)),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), ok)); show();
  });
  show(); words.focus({ preventScroll: true }); return done; // focused within the tap, or the iPhone keeps its keyboard to itself
}

/* ---------- in a picture they stay words until they are accepted ---------- */
async function textAt(x, y) {
  const map = doc.kind === 'map', here = doc; if (!map && !canEdit()) return; const t = await writeWords(); if (!t || doc !== here) return; if (map) return textThing(t, x, y);
  const l = L(), wasNull = !l.cels[cur.frame], c = cel(); sel = null; live = { kind: 'text', l, f: cur.frame, c, before: c.slice(), wasNull, col: S.fg, t, a: [Math.floor(x), Math.floor(y)], b: [Math.floor(x), Math.floor(y)], bend: null }; textFit(); buildOpts();
}
function textFit() { // new words, size or color: the middle stays where it is
  const k = live, a = textArt(k.t); if (!a) return cancelLive(); const mx = (k.a[0] + k.b[0] + 1) / 2, my = (k.a[1] + k.b[1] + 1) / 2; let x = Math.round(mx - a.w / 2), y = Math.round(my - a.h / 2);
  if (!k.art) { if (a.w <= doc.w) x = clamp(x, 0, doc.w - a.w); if (a.h <= doc.h) y = clamp(y, 0, doc.h - a.h); } k.art = a; k.col = S.fg; k.a = [x, y]; k.b = [x + a.w - 1, y + a.h - 1]; liveDraw();
}
function textDraw(k) {
  const { w, h: hh, px } = k.art, W = doc.w, [ax, ay] = k.a, lock = k.l.alphaLock; for (let y = Math.max(0, -ay); y < hh && ay + y < doc.h; y++) for (let x = Math.max(0, -ax); x < w && ax + x < W; x++) { const v = px[y * w + x], i = (ay + y) * W + ax + x; if (v && !(lock && !(k.c[i] >>> 24))) k.c[i] = v; }
}
async function textAgain() { const k = live, t = await writeWords(k.t); if (live !== k || !t) return; k.t = t; textFit(); buildOpts(); }
const textOver = (x, y) => { const k = live, z = view.zoom, mx = Math.max(8, (44 - k.art.w * z) / 2) / z, my = Math.max(8, (44 - k.art.h * z) / 2) / z; return x > k.a[0] - mx && y > k.a[1] - my && x < k.b[0] + 1 + mx && y < k.b[1] + 1 + my; };
function textOpts(o) {
  const n = h('b', {}, live.t.k + '×'), step = d => { live.t = { ...live.t, k: clamp(live.t.k + d, 1, 16) }; S.textLook = { ...S.textLook, k: live.t.k }; saveS(); n.textContent = live.t.k + '×'; textFit(); };
  o.append(chip('✓ Apply', true, commitLive), chip('Edit…', false, textAgain, null, 'Other words, another look'), h('div', { class: 'stepper' }, holdBtn('−', () => step(-1), { 'aria-label': 'Smaller letters' }), n, holdBtn('+', () => step(1), { 'aria-label': 'Bigger letters' })), chip('Cancel', false, cancelLive), h('span', { class: 'chip note' }, 'Drag to move · tap a color to paint them'));
}

/* ---------- in a room they become a thing ---------- */
function textThing(t, x, y) {
  const a = textArt(t); if (!a) return; const name = t.s.trim().split(/\s+/).join(' '), A_ = mkAsset(a.w, a.h, name.length > 18 ? name.slice(0, 17) + '…' : name, 'sprite'), before = cloneObjs(doc.objects), o = { id: nid(), src: A_.id, x: Math.round(x - a.w / 2), y: Math.round(y - a.h / 2), flip: false, back: false }; A_.layers[0].cels[0] = a.px;
  together(`Text “${A_.name}”`, () => { addAssets([A_]); objsOf(doc).push(o); pushUndo({ type: 'objs', before, after: cloneObjs(doc.objects) }, 'Text'); }); stampSource = null; objSel = o.id; setTool('objects'); buildPalette(); dirty(); toast('A thing of its own now: drag it, or tap it twice to set it up');
}
// The name of the game, as the picture on its title screen.
async function writeLogo() {
  const g = gameOf(), warm = c => { const [, s, l] = rgb2hsl(c); return s * (1 - Math.abs(l - .62) * 1.4) + (shadeStep(c, 1) && shadeStep(c, -1) ? .3 : 0); }; if (luma(S.fg) < 110) setFG(project.palette.reduce((m, c) => warm(c) > warm(m) ? c : m)); // dark letters get lost on a title screen
  const t = await writeWords({ face: 'bold', k: 2, edge: 'deep', round: 1, shade: 1, align: 'c', s: PK.wrap(g.title || project.name, 64).join('\n') }, 'On the title screen'), a = t && textArt(t); if (!a) return;
  const A_ = mkAsset(a.w, a.h, 'Logo', 'sprite'); A_.layers[0].cels[0] = a.px; together('Logo', () => { addAssets([A_]); gameEdit(q => { q.art = A_.id; }, 'Logo'); }); renderSheet(); toast('That is the title now. Edit it like any other picture.');
}
