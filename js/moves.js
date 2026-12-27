'use strict';
/* Picksel — Animations: every situation the game knows for a thing, shown the way the game will show it.
   What is missing starts as a movement made from the picture that stands in for it (motion.js), and is then yours to draw over. */

/* ---------- which situations there are ---------- */
function playerNeeds() { // what the game asks of its player somewhere
  const t = JSON.stringify([project.assets.map(a => [a.role, a.rules, a.game, (a.objects || []).map(o => [o.p, o.r])]), gameOf().rules]), gives = k => t.includes(`"what":"${k}"`), tiles = k => project.assets.some(a => a.kind === 'tileset' && roomsOf().some(r => r.tilesetId === a.id && r.tiles.some(v => v >= 0 && (a.tileProps || {})[tileBase(a, v)] === k)));
  return { wall: gives('wall'), dash: gives('dash'), swing: gives('swing'), shoot: gives('shoot'), push: t.includes('"does":"push"'), ladder: tiles('ladder'), swim: tiles('water') };
}
const WAY_WORDS = [['d', 'down', 'down'], ['u', 'up', 'up'], ['s', 'sideways', 'side']];
// → [{m: what the engine calls it, face, label, tag: the name it gets}]
function movesFor(a, p, side) {
  const out = [], k = p.k, w = playerNeeds(), add = (m, label, tag, face = '') => out.push({ m, label, tag, face }), all = (m, label, tag) => side ? add(m, label, tag) : WAY_WORDS.forEach(([f, word, t]) => add(m, label + ' ' + word, tag + ' ' + t, f));
  if (k === 'player') {
    if (side) add('idle', 'Stands', 'Idle'); all('run', side ? 'Runs' : 'Walks', side ? 'Run' : 'Walk'); if (side) { add('jump', 'Jumps', 'Jump'); add('fall', 'Falls', 'Fall'); if (w.ladder) add('climb', 'Climbs', 'Climb'); if (p.wall || w.wall) add('wall', 'On a wall', 'Wall'); }
    if (w.swim) all('swim', 'Swims', 'Swim'); if (w.push) all('push', 'Pushes', 'Push'); if (p.attack || w.swing || w.shoot) all('attack', p.attack === 'shoot' || (!p.attack && !w.swing) ? 'Shoots' : 'Strikes', 'Attack'); if (p.dash || w.dash) all('dash', 'Dashes', 'Dash');
    add('hurt', 'Is hurt', 'Hurt'); add('die', 'Is beaten', 'Die'); if (!side) all('idle', 'Looks', 'Idle');
  } else if (k === 'enemy' || k === 'hazard') {
    const goes = p.move && p.move !== 'still', hops = side && p.move === 'hop'; if (!goes || p.move === 'chase' || p.move === 'hop') add('idle', goes ? 'Waits' : 'Stands', 'Idle'); if (hops) add('jump', 'Hops', 'Jump'); else if (goes) all('run', p.move === 'fly' ? 'Flies' : 'Walks', p.move === 'fly' ? 'Move' : 'Walk');
    if (p.fires > 0) all('attack', 'Shoots', 'Attack'); if (k === 'enemy' && p.hp > 1) add('hurt', 'Is hurt', 'Hurt'); if (k === 'enemy' && p.hp > 0) add('die', 'Is beaten', 'Die');
  } else if (k === 'check') { add('off', 'Waits', 'Off'); add('on', 'Is reached', 'On'); }
  else if (k === 'switch') { add('off', 'Is off', 'Off'); add('on', 'Is on', 'On'); }
  else if (k === 'block' && p.does === 'gate') { add('off', 'Closed', 'Closed'); add('on', 'Opens', 'Open'); }
  else if (k === 'block' && p.does === 'crumble') { add('off', 'Holds', 'Off'); add('on', 'Crumbles', 'On'); }
  else if (k === 'spring') { add('idle', 'Waits', 'Idle'); add('on', 'Throws', 'On'); }
  else if (k === 'talk') { add('idle', 'Stands', 'Idle'); add('talk', 'Talks', 'Talk'); }
  else add('idle', 'Always', 'Idle');
  return out;
}
const tagKey = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), seesSide = (a, room) => { const near = room || roomFor(a) || startRoom(); return !near || seenFrom(near) === 'side'; };
// What the game shows for it now: its own pictures, or others standing in.
function moveNow(a, q, side) {
  const s = PK.clipsOf(a.tags.map(t => [t.name, t.from, t.to]), a.frames.length), [name, still, mine] = PK.clipFor(s, q.m, side, q.face || (side ? 's' : 'd')), r = s.clip[name] || s.rest, tag = s.clip[name] ? a.tags.findLast(t => tagKey(t.name) === name) : null, parts = name.split('-'), names = PK.CLIPS[q.m] || [], first = still || (name === '.' && ['player', 'block', 'switch', 'check'].includes(roleOf(a).k));
  const own = tag ? mine && !still && (name === q.m || (parts.some(n => names.includes(n)) && (!q.face || parts.length > 1))) : (!q.face || q.face === 'd') && (s.free > 1 && name === '*' ? true : s.free > 0 && q.m === 'idle' && (s.free === 1 || !first)); // pictures without a name are shared, and count for the front
  return { own, tag, from: r[0], to: first ? r[0] : r[1] };
}
// The situations, and after them the names that belong to none.
function movesOf(a, p, side) {
  const list = movesFor(a, p, side), had = new Set(list.map(q => moveNow(a, q, side)).filter(n => n.own && n.tag).map(n => n.tag)); return [list, a.tags.filter(t => !had.has(t)).map(t => ({ m: tagKey(t.name), face: '', label: t.name, tag: t.name, free: true }))];
}
const movements = { // what suits it, the likeliest first
  run: (b, p) => p.move === 'fly' ? ['flap', 'float', 'wave', 'hop', 'sway', 'spin'] : b.tall ? ['walk', 'hop', 'sway', 'float', 'roll', 'wave'] : ['hop', 'walk', 'float', 'roll', 'wave', 'flap'], jump: b => b.tall ? ['leap', 'drop', 'spin', 'roll', 'boing'] : ['boing', 'leap', 'spin', 'roll'], fall: () => ['drop', 'leap', 'roll'], climb: () => ['climb', 'walk', 'sway'], wall: () => ['cling', 'drop'], push: () => ['shove', 'walk', 'hop'], swim: () => ['paddle', 'walk', 'float', 'wave', 'sway'],
  attack: () => ['strike', 'spin', 'leap', 'pulse', 'roll'], dash: () => ['rush', 'spin', 'roll'], hurt: () => ['flinch', 'shake', 'pulse'], die: () => ['flat', 'dust', 'spin', 'roll', 'flinch'], off: () => ['breathe', 'float', 'sway'], talk: () => ['breathe', 'pulse', 'sway', 'shake'],
  on: (b, p) => p.k === 'switch' ? ['press', 'pulse', 'shake', 'spin'] : p.k === 'spring' ? ['boing', 'press', 'shake'] : p.does === 'gate' ? ['raise', 'dust', 'flat'] : p.does === 'crumble' ? ['shake', 'dust', 'flat'] : ['wave', 'spin', 'pulse', 'boing'],
  idle: (b, p) => p.k === 'pickup' ? ['spin', 'float', 'pulse', 'sway', 'roll', 'breathe'] : p.k === 'player' || p.k === 'talk' ? ['breathe', 'sway', 'float', 'pulse', 'hop'] : ['breathe', 'sway', 'wave', 'float', 'pulse', 'spin', 'flap', 'hop', 'roll'],
};

const bestMove = (a, q, side, p) => { const b = baseBody(a, standing(a, q, side)); return (movements[q.m] || movements.idle)(b, p).find(id => motionRoom(id, b).some(Boolean) || motionFrames(id, b)) || ''; };

/* ---------- changing the pictures, of the open sprite or any other ---------- */
function artEdit(a, label, fn) { // fn may say how the canvas grew: [left, top]
  if (a === doc) { if (live) commitLive(); commitFloat(); sel = null; } const W = a.w, H_ = a.h, before = snap(a), by = fn(); if (by === false) return; if (a.foot && by && (a.w !== W || a.h !== H_)) a.foot = [a.foot[0] + by[0], a.foot[1] + by[1]];
  const entry = { type: 'doc', aid: a.id, stay: true, before, after: snap(a) }; if (a.w !== W || a.h !== H_) together(label, () => { pushUndo(entry); for (const e of followFrame(a, W, by[0], by[1])) pushUndo(e); }); else pushMeta(entry, label);
  if (a === doc) { dirty(); refreshAll(); if (a.w !== W || a.h !== H_) fit(); } else { compDirty = true; docVer++; req(); scheduleSave(); updTop(); renderSheet(); }
}
const identity = a => Int32Array.from({ length: a.w * a.h }, (_, i) => i);
function growArt(a, [l, t, r, b]) { const W = a.w, nw = a.w + l + r, nh = a.h + t + b; for (const y of a.layers) y.cels = y.cels.map(c => { if (!c) return null; const o = new Uint32Array(nw * nh); for (let j = 0; j < a.h; j++) o.set(c.subarray(j * W, j * W + W), (j + t) * nw + l); return o; }); a.w = nw; a.h = nh; }
const baseBody = (a, at) => bodyOf(composite(at, { float: false }, a), a.w, a.h);
// New movements begin with the thing standing still, seen from the same side.
const standing = (a, q, side) => { const n = moveNow(a, q, side); return q.m === 'idle' || q.m === 'off' ? n.from : moveNow(a, { m: q.m === 'on' ? 'off' : 'idle', face: q.face || (side ? '' : 'd') }, side).from; };
const seenBy = q => !q.face ? 0 : q.face === 's' ? 2 : 1; // from the side, from the front, or sideways in a room seen from above
// Pictures for a situation, made from the one that shows now: they take the place of its own ones, or go to the end.
function putMove(a, q, side, id, n) {
  let first = 0; artEdit(a, q.label, () => {
    const now_ = moveNow(a, q, side), at0 = standing(a, q, side), room = id ? motionRoom(id, baseBody(a, at0), n) : [0, 0, 0, 0], grows = room.some(Boolean); if (grows) growArt(a, room);
    const list = id ? motionFrames(id, baseBody(a, at0), n, seenBy(q)) || [[200, identity(a)]] : [[a.frames[at0].dur, identity(a)]], pics = a.layers.map(l => list.map(([, m]) => l.cels[at0] ? movePixels(l.cels[at0], m) : null));
    const mine = now_.own && !a.tags.some(t => t !== now_.tag && t.from <= now_.to && t.to >= now_.from), at = mine ? now_.from : a.frames.length, gone = mine ? now_.to - now_.from + 1 : 0, more = list.length - gone;
    a.frames.splice(at, gone, ...list.map(([dur]) => ({ dur }))); a.layers.forEach((l, i) => l.cels.splice(at, gone, ...pics[i])); if (mine) for (const t of a.tags) { if (t.from > now_.to) t.from += more; if (t.to >= now_.to) t.to += more; }
    if (now_.own && now_.tag) { now_.tag.from = at; now_.tag.to = at + list.length - 1; } else a.tags.push({ name: q.tag, from: at, to: at + list.length - 1 }); first = at; return grows ? [room[0], room[1]] : undefined;
  }); return first;
}
function countMove(a, q, side, count) { // more pictures: copies of the last one. Fewer: the last ones go
  artEdit(a, 'Pictures', () => {
    const n = moveNow(a, q, side), t = n.tag || a.tags[a.tags.push({ name: q.tag, from: n.from, to: n.to }) - 1], others = a.tags.filter(o => o !== t); let to = t.to;
    while (to - t.from + 1 < count) { a.frames.splice(to + 1, 0, { ...a.frames[to] }); for (const l of a.layers) l.cels.splice(to + 1, 0, l.cels[to] ? l.cels[to].slice() : null); for (const o of others) { if (o.from > to) o.from++; if (o.to > to) o.to++; } to++; }
    while (to - t.from + 1 > count) { a.frames.splice(to, 1); for (const l of a.layers) l.cels.splice(to, 1); for (const o of others) { if (o.from > to) o.from--; if (o.to >= to) o.to--; } to--; }
    t.to = to; a.tags = a.tags.filter(o => o === t || o.to >= o.from);
  });
}
// From above, one walk serves every direction until the others are drawn, and so does its first picture when it stops.
const missingMoves = (a, p, side) => movesFor(a, p, side).filter(q => (!q.face || (q.face === 'd' && q.m !== 'idle')) && !moveNow(a, q, side).own);
function makeMissing(a, p, side) { together('Animations', () => { for (const q of missingMoves(a, p, side)) if (!moveNow(a, q, side).own) putMove(a, q, side, bestMove(a, q, side, p)); }); }
function turnAround(a) { artEdit(a, 'Turn around', () => { const W = a.w; for (const l of a.layers) l.cels = l.cels.map(c => { if (!c) return null; const o = new Uint32Array(c.length); for (let i = 0; i < c.length; i++) o[i] = c[i - i % W + W - 1 - i % W]; return o; }); }); }
function dropMove(a, t) { // the name, and the pictures only it uses
  artEdit(a, 'Take out ' + t.name, () => { const only = f => !a.tags.some(o => o !== t && f >= o.from && f <= o.to); a.tags = a.tags.filter(o => o !== t); for (let f = t.to; f >= t.from; f--) if (only(f) && a.frames.length > 1) { a.frames.splice(f, 1); for (const l of a.layers) l.cels.splice(f, 1); for (const o of a.tags) { if (o.from > f) o.from--; if (o.to >= f) o.to--; } } });
}
function drawMove(a, frame) { closeSheet(); if (inGame()) hidePlay(); studioJump(a, 'pencil'); if (!S.showTimeline) { S.showTimeline = true; saveS(); buildTimeline(); fit(); } cur.frame = -1; setFrame(frame); }

/* ---------- moving pictures ---------- */
const films = new Set(); let filmT = 0;
function film(list, w, hh, size) { // list: [[ms, () => canvas]…]
  const k = Math.min(size / w, size / hh), s = k >= 1 ? Math.floor(k) : k, c = h('canvas', { width: w, height: hh, 'aria-hidden': 'true', style: `width:${Math.max(2, Math.round(w * s))}px;height:${Math.max(2, Math.round(hh * s))}px;image-rendering:${s < 1 ? 'auto' : 'pixelated'}` });
  films.add({ c, list, all: list.reduce((n, f) => n + f[0], 0), i: -1, born: now() }); if (!filmT) filmT = requestAnimationFrame(rollFilms); return c;
}
function rollFilms(t) {
  filmT = 0; for (const f of films) { if (!f.c.isConnected) { if (now() - f.born > 500) films.delete(f); continue; } let q = t % f.all, i = 0; while (i < f.list.length - 1 && q >= f.list[i][0]) q -= f.list[i++][0]; if (i !== f.i) { f.i = i; const g = f.c.getContext('2d'); g.clearRect(0, 0, f.c.width, f.c.height); g.drawImage(f.list[i][1](), 0, 0); } }
  if (films.size) filmT = requestAnimationFrame(rollFilms);
}
const lookAs = (px, w, hh) => arrToCanvas(mapArr(px, displayFn()), w, hh), lazy = fn => { let v; return () => v || (v = fn()); };
const pictures = a => a.frames.map((_, i) => lazy(() => lookAs(composite(i, { float: false }, a), a.w, a.h)));
const reel = (a, pics, from, to, once) => { const l = []; for (let i = from; i <= to; i++) l.push([Math.max(16, a.frames[i].dur || 100), pics[i]]); if (once && l.length > 1) l[l.length - 1][0] += 500; return l; }, playsOnce = q => !!PK.ONCE[q.m] || q.m === 'jump' || q.m === 'fall';
// Who lends its pictures: the situation they belong to, or their name.
function lender(a, n, side) { const [list, others] = movesOf(a, paramsOf(a), side), q = [...list, ...others].find(q => { const m = moveNow(a, q, side); return m.own && m.from <= n.from && m.to >= n.from; }); return q ? q.label : n.tag ? n.tag.name : 'picture ' + (n.from + 1); }
function moveTile(a, q, side, pics, room) {
  const n = moveNow(a, q, side), count = n.to - n.from + 1, as = n.own ? '' : lender(a, n, side);
  return h('button', { type: 'button', class: 'gMove' + (n.own ? '' : ' lent'), 'aria-label': `${q.label}. ${n.own ? count + (count === 1 ? ' picture' : ' pictures') : 'Missing, shows ' + as}`, onclick: () => openMove(a, q, room) }, h('span', { class: 'gStage' }, film(reel(a, pics, n.from, n.to, playsOnce(q)), a.w, a.h, 64)), h('b', {}, q.label), h('small', {}, n.own ? count === 1 ? '1 picture' : count + ' pictures' : 'like ' + as), n.own ? null : h('i', { html: I('plus') }));
}

/* ---------- the pages ---------- */
function openMoves(a, room = null) { pushSheet('moves', 'Animations', b => movesPage(b, a, room)); }
function movesPage(b, a, room) {
  if (!project.assets.includes(a)) return popSheet(); const side = seesSide(a, room), p = paramsOf(a), [list, others] = movesOf(a, p, side), pics = pictures(a), grid = l => h('div', { class: 'gMoves' }, ...l.map(q => moveTile(a, q, side, pics, room)));
  const missing = missingMoves(a, p, side), blank = isEmpty(composite(0, { float: false }, a));
  b.append(h('p', { class: 'gHint' }, blank ? `Draw ${a.name} first. From one picture the rest can be made.` : list.length > 1 ? `What the game shows while ${a.name} does something.${missing.length ? ' Tap what is missing: it starts from the picture you have.' : ''}` : `The game shows this for ${a.name} all the time.`), grid(list));
  if (missing.length > 1 && !blank) b.append(btn(`Make all ${missing.length} that are missing`, () => { makeMissing(a, p, side); renderSheet(); toast('Made. Tap one to change it'); }, 'pri full gGap', 'film'));
  b.append(h('h4', {}, 'Others'), h('p', { class: 'gHint' }, 'For the rule step “Play an animation”.'), grid(others), btn('One more', async () => { const r = await ask('One more animation', [{ key: 'n', label: 'Name', value: '', placeholder: 'Wave, Sleep, Open…' }], 'Go on'); if (r && r.n.trim()) openMove(a, { m: tagKey(r.n) || 'more', face: '', label: r.n.trim(), tag: r.n.trim(), free: true }, room); }, 'full', 'plus'));
  if (sheetPages.at(-1)?.name !== 'behavior') b.append(btn(ROLE_NAMES[p.k][0] + ': what it does', () => openBehavior(a, room), 'full gGap', 'gear'));
  if (['player', 'enemy'].includes(p.k)) b.append(h('div', { class: 'gDial gGap' }, h('span', {}, 'Draw it facing right', h('small', {}, 'The game turns it around for the other side')), btn('Turn around', () => turnAround(a))));
}
function openMove(a, q, room = null) { const st = { pick: null, n: 0, range: null }; pushSheet('move', q.label, b => movePage(b, a, q, room, st)); }
function movePage(b, a, q, room, st) {
  if (!project.assets.includes(a)) return popSheet(); const side = seesSide(a, room), p = paramsOf(a), now_ = moveNow(a, q, side), still = standing(a, q, side), body = baseBody(a, still), blank = isEmpty(body.arr), pics = pictures(a), count = now_.to - now_.from + 1, last = l => { if (playsOnce(q) && l.length > 1) { l = l.map(x => x.slice()); l[l.length - 1][0] += 500; } return l; };
  const made = id => { // the movement as it would look
    const n = st.n || reachOf(body), r = motionRoom(id, body, n), grown = r.some(Boolean); let B = body; if (grown) { const t = { w: a.w, h: a.h, layers: [{ cels: [body.arr] }] }; growArt(t, r); B = bodyOf(t.layers[0].cels[0], t.w, t.h); } const l = motionFrames(id, B, n, seenBy(q)); return l && { w: B.W, h: B.H, grown, list: last(l.map(([ms, m]) => [ms, lazy(() => lookAs(movePixels(B.arr, m), B.W, B.H))])) };
  };
  const ids = blank ? [] : (movements[q.free ? 'idle' : q.m] || movements.idle)(body, p).map(id => [id, made(id)]).filter(x => x[1]); if (st.pick === null) st.pick = now_.own ? '' : ids.length ? ids[0][0] : 'copy';
  const pick = ids.find(x => x[0] === st.pick), R = st.range, box = h('div', { class: 'gFilm' });
  const paint = () => { // also while a finger holds + or −
    const m = pick && !R ? made(pick[0]) : null, n = moveNow(a, q, side), P = pictures(a); box.replaceChildren(film(m ? m.list : !R && st.pick === 'copy' ? [[1000, P[still]]] : reel(a, P, R ? R[0] : n.from, R ? R[1] : n.to, playsOnce(q)), m ? m.w : a.w, m ? m.h : a.h, Math.min(innerHeight * .26, 190) - 16));
  }; paint(); b.append(box);
  b.append(h('p', { class: 'gHint gMid' }, blank ? 'There is no picture yet. Draw one first.' : R ? `Pictures ${R[0] + 1} to ${R[1] + 1}. Tap the first and the last one.` : pick ? pick[1].grown ? `The canvas gets a little more room: ${a.w}×${a.h} becomes ${pick[1].w}×${pick[1].h}.` : MOTIONS[pick[0]][0] + ', made from your picture' : st.pick === 'copy' ? 'A copy to draw over' : `${count === 1 ? 'One picture' : count + ' pictures'}${count > 1 ? playsOnce(q) ? ', once' : ', over and over' : ''}`));
  const use = () => R ? (artEdit(a, q.label, () => { if (now_.own && now_.tag) { now_.tag.from = R[0]; now_.tag.to = R[1]; } else a.tags.push({ name: q.tag, from: R[0], to: R[1] }); }), R[0]) : putMove(a, q, side, pick ? pick[0] : '', st.n || undefined);
  if (blank) b.append(btn('Draw', () => drawMove(a, now_.from), 'pri full', 'pencil'));
  else if (st.pick === '' && !R) b.append(h('div', { class: 'gRow' }, btn('Draw', () => drawMove(a, now_.from), 'pri', 'pencil'), now_.tag ? btn('Take it out', () => { dropMove(a, now_.tag); popSheet(); toast(q.label + ' is out · ↶ brings it back'); }, '', 'trash') : null));
  else b.append(h('div', { class: 'gRow' }, btn('Use it', () => { use(); popSheet(); }, 'pri', 'plus'), btn('Use it and draw', () => { const f = use(); drawMove(a, f); }, '', 'pencil')));
  if (blank) return;
  if (st.pick === '' && !R) {
    const fps = Math.round(1000 / (reel(a, pics, now_.from, now_.to).reduce((s, f) => s + f[0], 0) / count)); if (count > 1) b.append(h('div', { class: 'gDial' }, h('span', {}, 'Speed', h('small', {}, 'Pictures in a second')), numField(clamp(fps, 1, 60), { min: 1, max: 60, on: v => { artEdit(a, 'Speed', () => { const n = moveNow(a, q, side); for (let i = n.from; i <= n.to; i++) a.frames[i].dur = Math.round(1000 / v); }); paint(); } })));
    b.append(h('div', { class: 'gDial' }, h('span', {}, 'Pictures', h('small', {}, 'A new one starts as a copy of the last')), numField(count, { min: 1, max: 64, on: v => { countMove(a, q, side, v); paint(); } })));
  }
  if (pick && !['spin', 'roll', 'dust', 'raise'].includes(pick[0]) && !R) b.append(h('div', { class: 'gDial' }, h('span', {}, 'How far', h('small', {}, 'In pixels')), numField(st.n || reachOf(body), { min: 1, max: 12, on: v => { st.n = v; paint(); renderSheet(); } })));
  if (!R) b.append(h('h4', {}, now_.own ? 'Or make it from one picture' : 'Start with'), strip(...[...ids.map(([id, m]) => pickBtn(st.pick === id, () => { st.pick = st.pick === id && now_.own ? '' : id; renderSheet(); }, h('span', { class: 'gStage sm' }, film(m.list, m.w, m.h, 48)), MOTIONS[id][0])), pickBtn(st.pick === 'copy', () => { st.pick = 'copy'; renderSheet(); }, h('span', { class: 'gStage sm' }, film([[1000, pics[still]]], a.w, a.h, 48)), 'A copy')]));
  if (R) b.append(h('div', { class: 'gFrames' }, ...a.frames.map((_, i) => h('button', { type: 'button', class: 'gFrame' + (i >= R[0] && i <= R[1] ? ' on' : ''), 'aria-label': 'Picture ' + (i + 1), onclick: () => { if (R[2] === 1) st.range = [Math.min(R[0], i), Math.max(R[0], i), 0]; else st.range = [i, i, 1]; renderSheet(); } }, film([[1000, pics[i]]], a.w, a.h, 48), h('small', {}, i + 1)))), btn('Back', () => { st.range = null; renderSheet(); }, 'full gGap'));
  else if (a.frames.length > 1) b.append(btn('Choose from the pictures here', () => { st.range = now_.own ? [now_.from, now_.to, 0] : [0, a.frames.length - 1, 0]; renderSheet(); }, 'full gGap', 'film'));
}
// From a name in the timeline to its page.
function openTag(t) { const a = doc, side = seesSide(a), [list, others] = movesOf(a, paramsOf(a), side); openMoves(a); const q = t && (list.find(q => { const n = moveNow(a, q, side); return n.own && n.tag === t; }) || others.find(q => q.tag === t.name)); if (q) openMove(a, q); }

/* ---------- the stretch of frames that belongs together ---------- */
function stretchAt(f, a = doc) { // → [from, to, goes round]
  const t = a.tags.find(t => f >= t.from && f <= t.to); if (t) { const k = tagKey(t.name).split('-'), is = m => PK.CLIPS[m].some(n => k.includes(n)); return [t.from, t.to, !['attack', 'hurt', 'die', 'on', 'jump', 'fall'].some(is)]; }
  let x = f, y = f; const free = i => i >= 0 && i < a.frames.length && !a.tags.some(t => i >= t.from && i <= t.to); while (free(x - 1)) x--; while (free(y + 1)) y++; return [x, y, true];
}
function neighborAt(f, by) { const [x, y, round] = stretchAt(f), n = y - x + 1, i = f - x + by; if (i >= 0 && i < n) return x + i; if (!round || n < 3 || Math.abs(by) > n >> 1) return -1; return x + (i + n * 2) % n; }
