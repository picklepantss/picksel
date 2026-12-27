'use strict';
/* Picksel — Behavior: what a thing is and what it does, set by touch.
   A role answers "what is it", a few dials answer "how", and rules say the rest as sentences: When → Only if → Do. */

/* ---------- choosing things ---------- */
const strip = (...kids) => h('div', { class: 'gStrip' }, ...kids);
const field = (label, el, hint) => h('div', { class: 'f' }, h('span', {}, label), el, hint ? h('small', { class: 'gHint' }, hint) : null);
const pickBtn = (on, fn, pic, label, title) => h('button', { type: 'button', class: 'gPick' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', title: title || label, onclick: fn }, pic, label ? h('span', {}, label) : null);
const iconBox = n => h('i', { class: 'gIcon', html: I(n) });
// Sprites as pictures. extra: choices that are not sprites, [[value, label, icon]].
function thingPick(value, on, extra = [], list = project.assets.filter(a => a.kind === 'sprite')) {
  return strip(...extra.map(([v, label, ic]) => pickBtn(value === v || (v === '' && !value), () => on(v), iconBox(ic || 'close'), label)), ...list.map(a => pickBtn(value === a.id, () => on(a.id), assetThumb(a, 34), a.name)));
}
const counterIcon = v => { const a = v.icon && assetById(v.icon); return a ? assetThumb(a, 24) : iconBox('dots'); };
function counterPick(value, on, none, first) {
  return strip(none ? pickBtn(!value, () => on(''), iconBox('close'), none) : null, ...[...(first ? [first] : []), ...counters().filter(v => !first || v.id !== first.id)].map(v => pickBtn(value === v.id, () => on(v.id), counterIcon(v), v.name)), pickBtn(false, async () => { const id = await newCounter(); if (id) on(id); }, iconBox('plus'), 'New counter'));
}
function roomPick(value, on, none, fresh) {
  return strip(none ? pickBtn(!value, () => on(''), iconBox('close'), none) : null, fresh ? pickBtn(false, fresh, iconBox('plus'), 'New room') : null, ...roomsOf().map(r => pickBtn(value === r.id, () => on(r.id), roomThumb(r, 64, 40), r.name)));
}
function roomThumb(r, w, hh) { const t = assetThumb(r, Math.max(w, hh)); const k = Math.min(w / r.w, hh / r.h); t.style.cssText = `width:${Math.max(4, Math.round(r.w * k))}px;height:${Math.max(4, Math.round(r.h * k))}px;background:${roomSky(r)}`; return t; }
// Where in a room: its beginning, or beside something that stands there.
function spotPick(roomId, value, on) {
  const r = assetById(roomId); if (!r) return null; const good = thingsIn(r).filter(t => ['door', 'check', 'zone', 'goal', 'talk', 'spring', 'switch'].includes(paramsOf(t.a, t.o).k) || t.o.id === value);
  return strip(pickBtn(!value, () => on(''), iconBox('player'), 'Where it begins'), ...good.map(t => pickBtn(value === t.o.id, () => on(t.o.id), assetThumb(t.a, 30), thingName(r, t.o.id))));
}
const dot = c => h('i', { class: 'gDot', style: 'background:' + c });
function switchPick(value, on, none) { return strip(none ? pickBtn(!value, () => on(0), iconBox('close'), none) : null, ...SWITCHES.map(([ch, name, c]) => pickBtn(value === ch, () => on(ch), dot(c), name))); }
const soundName = i => typeof i === 'string' && i[0] === '!' ? i.slice(1) : (soundsOf().find(s => s.id === i) || { name: '—' }).name;
const songName = i => (songsOf().find(s => s.id === i) || { name: 'silence' }).name;
function soundPick(value, on, extra = []) {
  return strip(...extra.map(([v, label]) => pickBtn(value === v, () => on(v), iconBox('close'), label)), ...soundsOf().map(s => pickBtn(value === s.id, () => { hear(s.p); on(s.id); }, iconBox('sound'), s.name)), ...Object.keys(audio().PRESETS).map(n => pickBtn(value === '!' + n, () => { hear(audio().PRESETS[n]); on('!' + n); }, iconBox('sound'), n)));
}
const songPick = (value, on, none, more = true) => strip(none ? pickBtn(!value || value === '-', () => on(''), iconBox('close'), none) : null, ...songsOf().map(s => pickBtn(value === s.id, () => on(s.id), iconBox('music'), s.name)), more ? pickBtn(false, () => { const s = newSong(); on(s.id); openSong(s.id); }, iconBox('plus'), 'New tune') : null);
const tagChips = (a, value, on) => a && a.tags.length ? strip(...a.tags.map(t => pickBtn((value || '').toLowerCase() === t.name.toLowerCase(), () => on(t.name), null, t.name))) : null;

/* ---------- the dials of every role ----------
   [key, label, kind, options, hint, only shown when] */
const WAY_ALL = [['left', '←'], ['right', '→'], ['up', '↑'], ['down', '↓']], walks = p => ['patrol', 'chase', 'hop'].includes(p.move), flies = p => p.move === 'fly', N = (min, max, step = 1, unit = '') => ({ min, max, step, unit });
const DIALS = {
  scenery: [['flat', 'Where', 's', [[0, 'Among things'], [1, 'On the ground'], [2, 'In front']]], ['solid', 'Solid', 't', 'Blocks the way like a wall'], ['far', 'Distance', 'n', N(0, .9, .1), 'More than 0 lags behind when the view moves, like far hills'], ['loop', 'Repeats sideways', 't', 'For skies and hills'], ['drift', 'Drifts', 'n', N(-6, 6, .5), 'Moves on its own, like clouds'], ['area', '', 'area', null, null, p => !!p.solid || !!p.area]],
  player: [['speed', 'Speed', 'n', N(1, 16, .5)], ['jump', 'Jump height', 'n', N(0, 10, .1), 'In tiles. 0 cannot jump', 'side'], ['jumps', 'Jumps', 's', [[1, 'One'], [2, 'Double'], [3, 'Triple']], null, 'side'], ['wall', 'Wall jump', 't', 'Slides down walls and jumps off them', 'side'], ['dash', 'Dash', 't', 'A quick burst, also breaks blocks'], ['attack', 'Attack', 's', [['', 'None'], ['swing', 'Sword'], ['shoot', 'Shots']]], ['shot', 'Shoots', 'sprite', 'A spark', null, p => p.attack === 'shoot'], ['hearts', 'Hearts', 'n', N(1, 20)], ['auto', 'Runs by itself', 't', 'One-thumb games: tap anywhere to jump', 'side'], ['area', '', 'area']],
  pickup: [['gives', 'Gives', 's', [['count', 'Counts'], ['heart', 'Hearts'], ['power', 'A power']]], ['what', 'Which power', 's', [['jumps', 'Extra jump'], ['wall', 'Wall jump'], ['dash', 'Dash'], ['swing', 'Sword'], ['shoot', 'Shots'], ['heart', 'One more heart']], null, p => p.gives === 'power'], ['v', 'Counts toward', 'own', null, null, p => p.gives === 'count'], ['n', 'Worth', 'n', N(1, 99), null, p => p.gives !== 'power'], ['bob', 'Floats up and down', 't'], ['back', 'Comes back after', 'n', N(0, 60, 1, 's'), '0 is gone for good'], ['area', '', 'area']],
  enemy: [['move', 'Moves', 's', [['still', 'Stays'], ['patrol', 'Walks'], ['fly', 'Flies'], ['chase', 'Chases'], ['hop', 'Hops']]], ['way', 'Direction', 'way', null, null, p => p.move === 'fly' || (p.move === 'patrol' && !inSide)], ['speed', 'Speed', 'n', N(.5, 16, .5), null, p => p.move !== 'still'], ['range', 'How far', 'n', N(0, 40), '0 turns at walls and edges', p => p.move === 'patrol'], ['range', 'How far', 'n', { ...N(1, 40), zero: 3 }, 'In tiles', flies], ['sees', 'Sees you from', 'n', N(1, 40, 1), 'In tiles', p => p.move === 'chase' || p.move === 'hop' || p.fires > 0], ['hp', 'Health', 'n', N(0, 50), '0 cannot be beaten'], ['hurts', 'Hurts by', 'n', N(0, 10), 'Hearts lost when touched'], ['stomp', 'Can be jumped on', 't', null, 'side'], ['fires', 'Shoots every', 'n', N(0, 10, .5, 's'), '0 never shoots'], ['shot', 'Shoots', 'sprite', 'A spark', null, p => p.fires > 0], ['aim', 'Aims at you', 't', null, p => p.fires > 0], ['drop', 'Leaves behind', 'sprite', 'Nothing'], ['back', 'Returns with the room', 't', 'Beaten ones are there again next time']],
  hazard: [['move', 'Moves', 's', [['still', 'Stays'], ['patrol', 'Walks'], ['fly', 'Back and forth']]], ['way', 'Direction', 'way5', null, null, p => p.move === 'fly' || (p.move === 'patrol' && !inSide)], ['speed', 'Speed', 'n', N(.5, 16, .5), null, p => p.move !== 'still'], ['range', 'How far', 'n', N(1, 40), 'In tiles', p => p.move !== 'still'], ['hurts', 'Hurts by', 'n', N(1, 10)]],
  block: [['does', 'What it does', 's', [['still', 'Stands'], ['move', 'Travels'], ['crumble', 'Crumbles'], ['push', 'Can be pushed'], ['break', 'Can be broken'], ['gate', 'Opens']]], ['way', 'Direction', 'way5', null, null, p => p.does === 'move'], ['range', 'How far', 'n', N(1, 60), 'In tiles', p => p.does === 'move'], ['speed', 'Speed', 'n', N(.5, 16, .5), null, p => p.does === 'move'], ['ch', 'Moves when', 'sw', 'Always', null, p => p.does === 'move'], ['ch', 'Opened by', 'sw', 'A counter', null, p => p.does === 'gate'], ['v', 'Needs', 'need', null, null, p => p.does === 'gate' && !p.ch], ['thin', 'Jump up through it', 't', null, p => inSide && p.does !== 'push' && p.does !== 'gate'], ['drop', 'Leaves behind', 'sprite', 'Nothing', null, p => p.does === 'break']],
  door: [['to', 'Leads to', 'room'], ['at', 'You arrive', 'spot', null, null, p => !!p.to && p.to !== -1], ['area', '', 'area'], ['solid', 'Walls around it', 't', 'Nobody walks through the rest of the picture', p => !inSide && !!p.area], ['auto', 'Opens by walking in', 't', 'Otherwise a button appears'], ['v', 'Locked until you have', 'need']],
  talk: [['text', 'Says', 'text', 'Hello!\n\nAn empty line starts a new page.'], ['name', 'Name shown', 'line', 'Leave empty for none'], ['auto', 'Speaks when you come close', 't', 'Otherwise a button appears'], ['solid', 'Solid', 't', 'Cannot be walked through'], ['area', '', 'area']],
  spring: [['power', 'Throws you', 'n', N(1, 20, .5), 'In tiles'], ['area', '', 'area']],
  check: [['area', '', 'area']], zone: [],
  goal: [['v', 'Only counts when you have', 'need'], ['area', '', 'area']],
  switch: [['ch', 'Color', 'sw'], ['how', 'Works by', 's', [['step', 'Stepping on it'], ['hold', 'Weight on it'], ['use', 'A button'], ['hit', 'Being hit']]], ['area', '', 'area']],
};
const ROLE_TIPS = { check: 'Touch it once and the game starts again from here.', zone: 'Nobody sees it in the game. Use its size as an area, and give it a rule: “When the player touches it…”.', goal: 'Reaching it wins the game.', switch: 'Everything of the same color reacts: gates open, platforms start to move.', scenery: 'Add a rule and even scenery can do things.' };
let inSide = true; // the room on the page is seen from the side

function dial(p, d, set, extra) {
  const [key, label, kind, opt] = d, hint = kind === 't' ? opt : d[4], when = kind === 't' ? d[4] : d[5]; if (when === 'side' ? !inSide : typeof when === 'function' && !when(p)) return null; const v = p[key], redo = x => { set(key, x); renderSheet(); };
  if (kind === 't') return toggleRow(label, hint, () => !!(extra.now()[key]), x => set(key, x ? 1 : 0));
  if (kind === 'n') { const el = numField(v || opt.zero || 0, { ...opt, on: x => { const was = extra.now()[key]; set(key, x); if (!was !== !x) renderSheet(); } }); return h('div', { class: 'gDial' }, h('span', {}, label, hint ? h('small', {}, hint) : null), el); }
  if (kind === 's') return field(label, segField(opt, v ?? opt[0][0], redo), hint);
  if (kind === 'way' || kind === 'way5') return field(label, segField(kind === 'way5' ? [...WAY_ALL, ['round', '↻']] : WAY_ALL, v || 'right', redo));
  if (kind === 'sprite') return field(label, thingPick(typeof v === 'string' ? v : '', x => redo(x || undefined), [['', opt, 'close']]));
  if (kind === 'sw') return field(label, switchPick(v || 0, redo, opt));
  if (kind === 'room') { const to = assetById(v); return h('div', {}, field(label, roomPick(typeof v === 'string' ? v : '', x => { set(key, x || undefined); if (extra.now().at) set('at', undefined); renderSheet(); }, 'Nowhere', extra.fresh)), to ? btn('Go to ' + to.name, () => { closeSheet(); if (inGame()) hidePlay(); studioJump(to, 'objects'); }, 'full', 'door') : null); }
  if (kind === 'area') return areaRow(extra.a, p, extra.now, set);
  if (kind === 'spot') return h('div', {}, field(label, spotPick(p.to, p.at || '', x => redo(x || undefined))), extra.back ? extra.back(p) : null);
  if (kind === 'own') { const me = '#' + extra.a.id; return field(label, counterPick(typeof v === 'string' ? v : me, x => redo(x === me ? undefined : x), null, { id: me, name: 'Its own count', icon: extra.a.id })); }
  if (kind === 'need') { const has = typeof v === 'string' && v; return h('div', {}, field(label, counterPick(v === -1 ? '' : v || '', x => { set(key, x || undefined); renderSheet(); }, extra.k === 'goal' ? 'Always counts' : extra.k === 'block' ? 'Nothing yet' : 'Not locked')), has ? h('div', { class: 'gDial' }, h('span', {}, 'How many', h('small', {}, '0 is all there are')), numField(p.n ?? 1, { min: 0, max: 999, on: x => set('n', x) })) : null, has && extra.k !== 'goal' ? toggleRow('Uses them up', 'Like a key', () => !!extra.now().use, x => set('use', x ? 1 : 0)) : null, has ? field('When it is not enough', lineField(p.say || '', x => set('say', x || undefined), 'Needs a ' + counterName(v))) : null); }
  if (kind === 'text') return field(label, textField(v || '', x => set(key, x), opt), extra.talks && v ? 'Said first. Then its rules follow.' : null);
  if (kind === 'line') return field(label, lineField(v || '', x => set(key, x || undefined), opt));
  return null;
}
function lineField(v, on, placeholder) { const i = h('input', { type: 'text', value: v, placeholder: placeholder || '', enterkeyhint: 'done', autocomplete: 'off' }); i.oninput = () => on(i.value); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; return i; }
function textField(v, on, placeholder) { // what people read, with counters dropped in by a tap
  const t = h('textarea', { rows: 3, placeholder: placeholder || '' }); t.value = v; t.oninput = () => on(t.value); const list = counters(); if (!list.length) return t;
  return h('div', {}, t, strip(h('small', { class: 'gHint' }, 'Put in'), ...list.map(c => pickBtn(false, () => { const s = `{${c.name}}`, a = t.selectionStart ?? t.value.length, b = t.selectionEnd ?? a; t.value = t.value.slice(0, a) + s + t.value.slice(b); t.selectionStart = t.selectionEnd = a + s.length; on(t.value); }, null, c.name))));
}

/* ---------- a thing ---------- */
const PLACED_ALONE = ['door', 'talk', 'switch', 'block']; // two signs rarely say the same
function openBehavior(a, room = null, oid = null) {
  const o = room && (room.objects || []).find(o => o.id === oid); const st = { a, room: o ? room : null, oid: o ? oid : null, one: !!o && (!!(o.p || o.r) || (PLACED_ALONE.includes(paramsOf(a, o).k) && usesOf(a.id) > 1)), roles: null };
  pushSheet('behavior', a.name, b => behaviorSheet(b, st));
}
function behaviorSheet(b, st) {
  const { a, room, oid } = st, o = room && (room.objects || []).find(o => o.id === oid) || null, one = st.one && o, p = paramsOf(a, one ? o : null), k = p.k, near = room || roomFor(a) || startRoom(); inSide = !near || (seenFrom(near)) === 'side'; if (!project.assets.includes(a)) return popSheet();
  const set = (key, v) => one ? objChange(room, oid, x => {
    const own = roleOf(a), d = (PK.ROLES[k] || {})[key], base = key in own ? own[key] : d, want = v === undefined ? d ?? '' : v; x.p = { ...x.p }; if (same(want, base ?? '')) delete x.p[key]; else x.p[key] = want; if (x.p.k === own.k) delete x.p.k;
  }, a.name + ' behavior') : roleEdit(a, r => { r[key] = v; }, a.name + ' behavior');
  const now_ = () => paramsOf(a, one ? (room.objects || []).find(x => x.id === oid) : null), n = usesOf(a.id);
  if (o) b.append(segField([['all', n > 2 ? `All ${n} of them` : n === 2 ? 'Both of them' : 'Every ' + a.name], ['one', 'Just this one']], st.one ? 'one' : 'all', v => { st.one = v === 'one'; renderSheet(); }));
  if (st.roles == null) st.roles = k === 'scenery' && !a.role;
  if (st.roles) b.append(h('h4', {}, 'What is it?'), h('div', { class: 'gRoles' }, Object.entries(ROLE_NAMES).map(([r, [name, hint]]) => h('button', { type: 'button', class: 'gRole' + (r === k ? ' on' : ''), 'aria-pressed': r === k ? 'true' : 'false', onclick: () => { st.roles = false; setRole(a, one ? o : null, room, r); renderSheet(); } }, iconBox(r), h('b', {}, name), h('small', {}, hint)))));
  else b.append(h('button', { type: 'button', class: 'gWhat', onclick: () => { st.roles = true; renderSheet(); } }, iconBox(k), h('span', {}, h('b', {}, ROLE_NAMES[k][0]), h('small', {}, ROLE_TIPS[k] || ROLE_NAMES[k][1])), h('em', {}, 'Change')));
  const box = h('div', { class: 'gDials' }); const talks = [...(a.rules || []), ...((one && o.r) || [])].some(r => (r.on || {}).e === 'use'); for (const d of DIALS[k] || []) { const el = dial(p, d, set, { now: now_, a, k, talks, back: q => backDoor(room, o, q), fresh: () => { if (roomBehind(room, o, a, set) && o) st.one = true; renderSheet(); } }); if (el) box.append(el); } b.append(box);
  if (k !== 'zone') lightFields(b, k, now_, set);
  if (k !== 'player') b.append(toggleRow('Hidden at first', 'A rule can bring it in', () => !!now_().hid, x => set('hid', x ? 1 : undefined)));
  if (k !== 'zone') { const pics = pictures(a); b.append(h('div', { class: 'gHead4' }, h('h4', {}, 'Animations'), btn('All', () => openMoves(a, room), 'small')), strip(...movesFor(a, p, inSide).map(q => moveTile(a, q, inSide, pics, room)))); }
  const own = one ? thingRules(room, o) : spriteRules(a); b.append(h('h4', {}, one ? 'Rules for this one' : n > 1 ? 'Rules for all of them' : 'Rules')); ruleCards(b, own);
  if (one && o.p) b.append(btn('Same as the others again', () => { objChange(room, oid, x => { delete x.p; }, 'Same as the others'); renderSheet(); }, 'full gGap'));
  b.append(h('div', { class: 'row gGap' }, doc !== a ? btn('Edit art', () => { closeSheet(); if (inGame()) hidePlay(); studioJump(a, 'pencil'); }, '', 'pencil') : null, !inGame() ? btn('Try it', () => { closeSheet(); openPlay(room ? '' : 'room'); }, '', 'play') : null));
}
function setRole(a, o, room, k) { // a house becomes a door only where its door is
  const area = k === 'door' && !paramsOf(a, o).area ? doorwayIn(a) : null, p = { k, ...(area ? { area, ...(inSide ? {} : { solid: 1, auto: 1 }) } : {}) }, had = (a.role || {}).area, was = paramsOf(a, o); for (const q of ['shine', 'wide', 'tint', 'flick']) if (was[q] != null && k !== 'zone') p[q] = was[q]; // a lamp stays a lamp, whatever else it does
  if (o) return objChange(room, o.id, x => { if (roleOf(a).k === k) delete x.p; else x.p = p; }, a.name + ': ' + roleName(k)); assetEdit(a, () => { a.role = { ...(had && k !== 'zone' ? { area: had } : {}), ...p }; }, a.name + ': ' + roleName(k));
}
function backDoor(room, o, p) {
  const to = assetById(p.to); if (!room || !o || !to || to === room) return null; if ((to.objects || []).some(q => { const A_ = assetById(q.src); return A_ && paramsOf(A_, q).k === 'door' && paramsOf(A_, q).to === room.id; })) return null;
  return btn('Add a door back in ' + to.name, () => { together('Door back', () => wayBack(room, o, to)); renderSheet(); toast('Added. Move it where you like in ' + to.name); }, 'full', 'door');
}
// A free place on the ground, near where the room begins.
function floorSpot(r, a) {
  const ts = tsOf(r), T = r.tile, solid = (x, y) => { if (x < 0 || x >= r.cols || y < 0) return true; if (y >= r.rows) return true; const v = r.tiles[y * r.cols + x]; const k = v >= 0 && ts ? (ts.tileProps || {})[tileBase(ts, v)] : null; return k === 'solid' || k === 'oneway'; }, w = Math.max(1, Math.ceil(a.w / T.w)), hh = Math.max(1, Math.ceil(a.h / T.h));
  const side = seenFrom(r) === 'side', taken = (x, y) => (r.objects || []).some(o => { const A_ = assetById(o.src); if (!A_ || (A_.w > r.w * .6 && A_.h > r.h * .5) || paramsOf(A_, o).k === 'scenery') return false; return x * T.w < o.x + A_.w && (x + w) * T.w > o.x && y * T.h < o.y + A_.h && (y + hh) * T.h > o.y; });
  for (let x = 1; x + w < r.cols; x++) for (let y = r.rows - hh; y >= 0; y--) { let free = !taken(x, y); for (let i = 0; i < w && free; i++) for (let j = 0; j < hh && free; j++) if (solid(x + i, y + j)) free = false; if (free && (!side || solid(x, y + hh))) return [Math.round(x * T.w + (w * T.w - a.w) / 2), (y + hh) * T.h - a.h]; }
  return [T.w, Math.max(0, r.h - T.h - a.h)];
}

/* ---------- where rules live ---------- */
const editList = (list, fn) => { const l = list ? clone(list) : []; fn(l); return l.length ? l : null; };
const spriteRules = a => ({ who: 'thing', name: a.name, self: a, get: () => a.rules || [], edit: (fn, label) => assetEdit(a, () => { const l = editList(a.rules, fn); if (l) a.rules = l; else delete a.rules; }, label) });
const thingRules = (room, o) => ({ who: 'thing', name: thingName(room, o.id), self: assetById(o.src), room, get: () => ((room.objects || []).find(x => x.id === o.id) || {}).r || [], edit: (fn, label) => objChange(room, o.id, x => { const l = editList(x.r, fn); if (l) x.r = l; else delete x.r; }, label) });
const roomRules = r => ({ who: 'room', name: r.name, room: r, get: () => roomSet(r).rules || [], edit: (fn, label) => assetEdit(r, () => { const g = { ...roomSet(r) }, l = editList(g.rules, fn); if (l) g.rules = l; else delete g.rules; if (Object.keys(g).length) r.game = g; else delete r.game; }, label) });
const gameRules = () => ({ who: 'game', name: 'The game', get: () => gameOf().rules || [], edit: (fn, label) => gameEdit(g => { g.rules = editList(g.rules, fn) || []; }, label) });

/* ---------- the words ---------- */
const EVENTS = {
  touch: ['Player touches it', 'thing', 'player'], use: ['Player uses it', 'thing', 'talk', 'A button appears when close'], tap: ['A finger taps it', 'thing', 'spring'], hit: ['It gets hit', 'thing', 'hazard', 'By a jump, a sword or a shot'], gone: ['It is taken, beaten or broken', 'thing', 'pickup'], meet: ['It touches another thing', 'thing', 'block'],
  start: ['The room opens', '', 'door'], count: ['A counter reaches a number', '', 'goal'], switch: ['A switch turns', '', 'switch'], timer: ['Again and again', '', 'restart', 'Every few seconds'], died: ['The player was beaten', '', 'heart'], begin: ['The game begins', 'game', 'play'],
};
const ACTS = {
  say: ['Say something', 'talk', () => ({ a: 'say', t: '' })], ask: ['Ask a question', 'talk', () => ({ a: 'ask', t: '', o: [{ t: 'Yes', do: [] }, { t: 'No', do: [] }] })],
  add: ['Add or take away', 'pickup', () => ({ a: 'add', v: (counters()[0] || {}).id || '', n: 1 })], set: ['Set a counter', 'pickup', () => ({ a: 'set', v: (counters()[0] || {}).id || '', n: 0 })],
  sw: ['Turn a switch', 'switch', () => ({ a: 'sw', ch: 1, to: 1 })], go: ['Go to a room', 'door', own => ({ a: 'go', r: (roomsOf().find(r => r !== own.room) || roomsOf()[0] || {}).id || '' })],
  show: ['Bring in', 'zone', () => ({ a: 'show', who: 'me' })], hide: ['Take away', 'close', () => ({ a: 'hide', who: 'me' })], make: ['Make appear', 'plus', () => ({ a: 'make', s: '' })], slide: ['Move', 'move', () => ({ a: 'slide', who: 'me', x: 2, y: 0, secs: .5 })], look: ['Turn into', 'dup', () => ({ a: 'look', who: 'me', s: '' })], anim: ['Play animation', 'film', () => ({ a: 'anim', who: 'me', t: '' })],
  give: ['Give a power', 'spring', () => ({ a: 'give', what: 'jumps' })], heal: ['Heal', 'heart', () => ({ a: 'heal', n: 1 })], hurt: ['Hurt the player', 'hazard', () => ({ a: 'hurt', n: 1 })], hop: ['Throw the player up', 'up', () => ({ a: 'hop', n: 3 })],
  snd: ['Play a sound', 'sound', () => ({ a: 'snd', i: '!Power' })], song: ['Change the music', 'music', () => ({ a: 'song', i: '' })], shake: ['Shake the screen', 'shade', () => ({ a: 'shake' })], wait: ['Wait', 'pause', () => ({ a: 'wait', n: 1 })],
  save: ['Save the place', 'check', () => ({ a: 'save' })], win: ['Win the game', 'goal', () => ({ a: 'win' })], lose: ['Game over', 'enemy', () => ({ a: 'lose' })],
};
const ACT_GROUPS = [['Talk', ['say', 'ask']], ['Count and remember', ['add', 'set', 'sw']], ['Things', ['show', 'hide', 'make', 'slide', 'look', 'anim']], ['Player', ['give', 'heal', 'hurt', 'hop']], ['Sound and feel', ['snd', 'song', 'shake', 'wait']], ['The game', ['go', 'save', 'win', 'lose']]];
const POWERS = { jumps: 'an extra jump', wall: 'the wall jump', dash: 'the dash', swing: 'the sword', shoot: 'shots', heart: 'one more heart' };
const quote = (t, n = 26) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t ? '“' + (t.length > n ? t.slice(0, n - 1) + '…' : t) + '”' : '…'; }, swName = ch => (SWITCHES.find(s => s[0] === ch) || ['', '?'])[1].toLowerCase(), assetName = id => (assetById(id) || { name: '…' }).name;
const whoText = (w, own) => w === 'hero' ? 'the player' : !w || w === 'me' ? own.who === 'thing' ? 'it' : '…' : usesOf(w) > 1 ? 'every ' + assetName(w) : assetName(w);
function eventText(o, own) {
  switch (o.e) { case 'meet': return 'it touches ' + (o.s ? assetName(o.s) : '…'); case 'count': return `${o.v ? counterName(o.v) : 'a counter'} reaches ${o.n ?? 1}`; case 'switch': return `the ${swName(o.ch || 1)} switch turns ${o.on === 0 ? 'off' : 'on'}`; case 'timer': return `every ${o.n || 1} s`; case 'touch': return 'the player touches it'; case 'use': return 'the player uses it'; default: return (EVENTS[o.e] || ['?'])[0].replace(/^[A-Z]/, c => c.toLowerCase()); }
}
const ifText = c => c.c === 'var' ? `${counterName(c.v)} is ${c.op === '<' ? 'less than' : c.op === '=' ? 'exactly' : 'at least'} ${c.n ?? 1}` : c.c === 'sw' ? `the ${swName(c.ch)} switch is ${c.on === 0 ? 'off' : 'on'}` : `in ${c.n ?? 50} of 100 times`;
function actText(a, own) {
  switch (a.a) {
    case 'say': return 'say ' + quote(a.t); case 'ask': return 'ask ' + quote(a.t); case 'add': return (a.n ?? 1) < 0 ? `take ${-a.n} from ${counterName(a.v)}` : `add ${a.n ?? 1} to ${counterName(a.v)}`; case 'set': return `set ${counterName(a.v)} to ${a.n || 0}`;
    case 'sw': return `turn the ${swName(a.ch)} switch ${a.to === 2 ? 'over' : a.to === 0 ? 'off' : 'on'}`; case 'go': return 'go to ' + (a.r ? roomName(a.r) : '…'); case 'show': return 'bring in ' + whoText(a.who, own); case 'hide': return 'take away ' + whoText(a.who, own); case 'make': return 'make ' + (a.s ? assetName(a.s) : '…') + ' appear';
    case 'slide': return 'move ' + whoText(a.who, own); case 'look': return `turn ${whoText(a.who, own)} into ${a.s ? assetName(a.s) : '…'}`; case 'anim': return `play ${a.t ? quote(a.t) : '…'} on ${whoText(a.who, own)}`; case 'give': return 'give ' + (POWERS[a.what] || '…'); case 'heal': return `heal ${a.n ?? 1}`; case 'hurt': return `hurt the player by ${a.n ?? 1}`; case 'hop': return 'throw the player up';
    case 'snd': return 'play ' + soundName(a.i); case 'song': return a.i ? 'play the tune ' + songName(a.i) : 'stop the music'; case 'shake': return 'shake the screen'; case 'wait': return `wait ${a.n ?? 1} s`; case 'save': return 'save the place'; case 'win': return 'win the game'; case 'lose': return 'game over';
  } return '?';
}
const listText = (l, own) => (l || []).map(a => actText(a, own)).join(', then ') || 'nothing yet';

/* ---------- rules ---------- */
function ruleCards(b, own) {
  const list = own.get(); list.forEach((r, i) => b.append(h('button', { type: 'button', class: 'gRule', onclick: () => openRule(own, i) }, h('b', {}, 'When ' + eventText(r.on || {}, own)), r.if && r.if.length ? h('i', {}, 'only if ' + r.if.map(ifText).join(' and ')) : null, h('span', {}, listText(r.do, own)), r.el && r.el.length ? h('span', { class: 'el' }, 'otherwise ' + listText(r.el, own)) : null)));
  b.append(btn('Add a rule', async () => { const e = await pickEvent(own); if (!e) return; own.edit(l => l.push({ on: newEvent(e), do: [] }), 'New rule'); openRule(own, own.get().length - 1); }, 'full', 'plus'));
}
function newEvent(e) { return e === 'count' ? { e, v: (counters()[0] || {}).id || '', n: 1 } : e === 'switch' ? { e, ch: 1, on: 1 } : e === 'timer' ? { e, n: 2 } : e === 'meet' ? { e, s: '' } : { e }; }
function chooser(title, groups) { // a full page of choices, all visible, in words
  return dialog((box, close) => { box.classList.add('gChoose'); box.append(h('h3', {}, title)); for (const [name, list] of groups) { if (name) box.append(h('h4', {}, name)); box.append(h('div', { class: 'gGrid' }, list.map(([v, label, ic, hint]) => h('button', { type: 'button', class: 'gOpt', onclick: () => close(v) }, iconBox(ic), h('span', {}, label, hint ? h('small', {}, hint) : null))))); } box.append(h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'))); });
}
const pickEvent = own => chooser('When…', [['', Object.entries(EVENTS).filter(([, d]) => !d[1] || d[1] === own.who).map(([e, d]) => [e, d[0], d[2], d[3]])]]);
const pickAct = own => chooser('Do…', ACT_GROUPS.map(([name, l]) => [name, l.filter(k => own.who === 'thing' || !['look', 'anim', 'slide'].includes(k) || project.assets.some(a => a.kind === 'sprite')).map(k => [k, ACTS[k][0], ACTS[k][1]])]));
let openStep = ''; // the step whose dials are out
let heads = []; // the sentences on the page keep up with what is typed
function headText(f) { const up = x => x.replace(/^./, c => c.toUpperCase()), el = h('span', {}, up(f())); heads.push(() => { if (el.isConnected) el.textContent = up(f()); }); return el; }
function openRule(own, i) { openStep = ''; pushSheet('rule', own.name, b => ruleSheet(b, own, i)); }
function ruleSheet(b, own, i) {
  const r = own.get()[i]; heads = []; if (!r) return b.append(h('p', { class: 'gHint' }, 'This rule is gone.')); const on = r.on || {}, edit = (fn, label = 'Rule') => { own.edit(l => { if (l[i]) fn(l[i]); }, label); heads.forEach(f => f()); }, redo = (fn, label) => { edit(fn, label); renderSheet(); };
  const fields = { count: () => [field('Counter', counterPick(on.v, v => redo(r => { r.on.v = v; }))), h('div', { class: 'gDial' }, h('span', {}, 'Reaches'), numField(on.n ?? 1, { min: -999, max: 9999, on: n => edit(r => { r.on.n = n; }) }))], switch: () => [field('Switch', switchPick(on.ch || 1, v => redo(r => { r.on.ch = v; }))), field('Turns', segField([[1, 'On'], [0, 'Off']], on.on ?? 1, v => redo(r => { r.on.on = v; })))],
    timer: () => [h('div', { class: 'gDial' }, h('span', {}, 'Every'), numField(on.n || 1, { min: .1, max: 600, step: .1, unit: 's', on: n => edit(r => { r.on.n = n; }) }))], meet: () => [field('Which thing', thingPick(on.s, v => redo(r => { r.on.s = v; }), [], project.assets.filter(a => a.kind === 'sprite' && a !== own.self)))] }[on.e];
  b.append(h('h4', {}, 'When'), h('div', { class: 'gStep on' }, h('button', { type: 'button', class: 'gHead', onclick: async () => { const e = await pickEvent(own); if (e && e !== on.e) redo(r => { r.on = newEvent(e); }); } }, iconBox((EVENTS[on.e] || [])[2] || 'dots'), headText(() => 'When ' + eventText((own.get()[i] || {}).on || {}, own)), h('em', {}, 'Change')), fields ? h('div', { class: 'gBody' }, fields()) : null));
  if (on.e === 'use' && own.self && ['pickup', 'enemy', 'hazard'].includes(roleOf(own.self).k)) b.append(h('p', { class: 'gHint' }, 'This one is taken or hurts as soon as you touch it, so “uses it” never gets a chance. “Touches it” works.'));
  b.append(h('h4', {}, 'Only if')); (r.if || []).forEach((c, j) => { const id = 'if' + j, out = openStep === id, up = fn => redo(r => fn(r.if[j]));
    b.append(h('div', { class: 'gStep' + (out ? ' on' : '') }, h('button', { type: 'button', class: 'gHead', onclick: () => { openStep = out ? '' : id; renderSheet(); } }, iconBox(c.c === 'sw' ? 'switch' : c.c === 'var' ? 'pickup' : 'dots'), headText(() => ifText(((own.get()[i] || {}).if || [])[j] || c))), out ? h('div', { class: 'gBody' },
      c.c === 'var' ? [field('Counter', counterPick(c.v, v => up(c => { c.v = v; }))), field('Is', segField([['>', 'At least'], ['=', 'Exactly'], ['<', 'Less than']], c.op === '<' || c.op === '=' ? c.op : '>', v => up(c => { if (v === '>') delete c.op; else c.op = v; }))), h('div', { class: 'gDial' }, h('span', {}, 'Number'), numField(c.n ?? 1, { min: -999, max: 9999, on: n => edit(r => { r.if[j].n = n; }) }))]
        : c.c === 'sw' ? [field('Switch', switchPick(c.ch, v => up(c => { c.ch = v; }))), field('Is', segField([[1, 'On'], [0, 'Off']], c.on ?? 1, v => up(c => { c.on = v; })))] : [h('div', { class: 'gDial' }, h('span', {}, 'Chance'), numField(c.n ?? 50, { min: 1, max: 99, unit: '%', on: n => edit(r => { r.if[j].n = n; }) }))],
      h('div', { class: 'row' }, btn('Remove', () => { openStep = ''; redo(r => { r.if.splice(j, 1); if (!r.if.length) delete r.if; }, 'Remove condition'); }, 'dan', 'trash'))) : null)); });
  b.append(h('div', { class: 'row' }, ...[['var', 'A counter', () => ({ c: 'var', v: (counters()[0] || {}).id || '', n: 1 })], ['sw', 'A switch', () => ({ c: 'sw', ch: 1, on: 1 })], ['rnd', 'By chance', () => ({ c: 'rnd', n: 50 })]].map(([, label, make]) => btn(label, async () => { const c = make(); if (c.c === 'var' && !c.v) { c.v = await newCounter(); if (!c.v) return; } openStep = 'if' + (r.if || []).length; redo(r => { (r.if = r.if || []).push(c); }, 'Condition'); }, 'small', 'plus'))));
  b.append(h('h4', {}, 'Do')); steps(b, own, () => own.get()[i].do || [], (fn, label) => edit(r => { fn(r.do = r.do || []); }, label), 'do');
  if (r.if && r.if.length) { b.append(h('h4', {}, 'Otherwise')); steps(b, own, () => own.get()[i].el || [], (fn, label) => edit(r => { fn(r.el = r.el || []); if (!r.el.length) delete r.el; }, label), 'el'); }
  b.append(h('div', { class: 'gGap' }, toggleRow('Only once', 'It never happens again in this game', () => !!(own.get()[i] || {}).once, v => edit(r => { if (v) r.once = 1; else delete r.once; }))), h('div', { class: 'row gGap' }, btn('Copy rule', () => { own.edit(l => l.splice(i + 1, 0, clone(l[i])), 'Copy rule'); popSheet(); }, '', 'dup'), btn('Delete rule', () => { own.edit(l => l.splice(i, 1), 'Delete rule'); popSheet(); toast('Rule deleted · ↶ brings it back'); }, 'dan', 'trash')));
}
// A list of steps. Tap one and its dials come out in place.
function steps(b, own, get, edit, key) {
  const box = h('div', { class: 'gSteps' }); get().forEach((a, j) => {
    const id = key + '.' + j, out = openStep === id || openStep.startsWith(id + '.'), up = fn => { edit(l => fn(l[j]), 'Rule'); renderSheet(); }, soft = fn => edit(l => fn(l[j]), 'Rule'), n = get().length;
    box.append(h('div', { class: 'gStep' + (out ? ' on' : '') }, h('button', { type: 'button', class: 'gHead', onclick: () => { openStep = out ? key.includes('.') ? key.replace(/\.o\d+$/, '') : '' : id; renderSheet(); } }, iconBox((ACTS[a.a] || [])[1] || 'dots'), headText(() => actText(get()[j] || a, own))), out ? h('div', { class: 'gBody' }, actDials(a, own, up, soft, id, () => get()[j], edit, j),
      h('div', { class: 'row' }, j > 0 ? h('button', { type: 'button', class: 'btn', 'aria-label': 'Earlier', onclick: () => { openStep = key + '.' + (j - 1); edit(l => l.splice(j - 1, 0, l.splice(j, 1)[0]), 'Order'); renderSheet(); }, html: I('up') }) : null, j < n - 1 ? h('button', { type: 'button', class: 'btn', 'aria-label': 'Later', onclick: () => { openStep = key + '.' + (j + 1); edit(l => l.splice(j + 1, 0, l.splice(j, 1)[0]), 'Order'); renderSheet(); }, html: I('down') }) : null, h('span', { style: 'flex:1' }), btn('Remove', () => { openStep = ''; edit(l => l.splice(j, 1), 'Remove step'); renderSheet(); }, 'dan', 'trash'))) : null)); });
  box.append(btn('Add a step', async () => { const k = await pickAct(own); if (!k) return; const a = ACTS[k][2](own); if ((k === 'add' || k === 'set') && !a.v) { a.v = await newCounter(); if (!a.v) return; } if (own.who !== 'thing' && a.who === 'me') a.who = 'hero'; openStep = key + '.' + get().length; edit(l => l.push(a), 'Add step'); renderSheet(); }, 'small', 'plus')); b.append(box);
}
function actDials(a, own, up, soft, id, now_, edit, j) {
  const num = (label, k, o, d = 1) => h('div', { class: 'gDial' }, h('span', {}, label), numField(a[k] ?? d, { ...o, on: n => soft(a => { a[k] = n; }) }));
  const who = (label, hero = true) => field(label, thingPick(a.who === undefined ? 'me' : a.who, v => up(a => { a.who = v; }), [...(own.who === 'thing' ? [['me', 'This one', 'check']] : []), ...(hero ? [['hero', 'The player', 'player']] : [])], project.assets.filter(q => q.kind === 'sprite' && usesOf(q.id))));
  switch (a.a) {
    case 'say': return [field('Words', textField(a.t, t => soft(a => { a.t = t; }), 'An empty line starts a new page.'))];
    case 'ask': return [field('Question', textField(a.t, t => soft(a => { a.t = t; }))), ...(a.o || []).map((q, i) => { const box = h('div', { class: 'gAnswer' }, h('div', { class: 'row', style: 'flex-wrap:nowrap' }, lineField(q.t, t => soft(a => { a.o[i].t = t; }), 'Answer'), a.o.length > 1 ? h('button', { type: 'button', class: 'ib', 'aria-label': 'Remove answer', html: I('close'), onclick: () => up(a => { a.o.splice(i, 1); }) }) : null), h('div', { class: 'gDial' }, h('span', {}, 'Costs'), q.v ? numField(q.n ?? 1, { min: 1, max: 999, on: n => soft(a => { a.o[i].n = n; }) }) : null, chip(q.v ? counterName(q.v) : 'Nothing', !!q.v, () => menu('This answer costs', [{ label: 'Nothing', fn: () => up(a => { delete a.o[i].v; delete a.o[i].n; }) }, ...counters().map(c => ({ label: (c.id === q.v ? '✓ ' : '') + c.name, fn: () => up(a => { a.o[i].v = c.id; }) }))])))); steps(box, own, () => ((now_() || {}).o || [])[i]?.do || [], (fn, label) => edit(l => { const q = l[j].o[i]; fn(q.do = q.do || []); }, label), id + '.o' + i); return box; }), (a.o || []).length < 4 ? btn('Add an answer', () => up(a => { (a.o = a.o || []).push({ t: 'Maybe', do: [] }); }), 'small', 'plus') : null];
    case 'add': return [field('Counter', counterPick(a.v, v => up(a => { a.v = v; }))), segField([[1, 'Add'], [-1, 'Take away']], (a.n ?? 1) < 0 ? -1 : 1, v => up(a => { a.n = v * Math.abs(a.n ?? 1); })), h('div', { class: 'gDial' }, h('span', {}, 'How many'), numField(Math.abs(a.n ?? 1), { min: 1, max: 999, on: n => soft(a => { a.n = (a.n ?? 1) < 0 ? -n : n; }) }))];
    case 'set': return [field('Counter', counterPick(a.v, v => up(a => { a.v = v; }))), num('To', 'n', { min: -9999, max: 9999 }, 0)];
    case 'sw': return [field('Switch', switchPick(a.ch, v => up(a => { a.ch = v; }))), field('Turn it', segField([[1, 'On'], [0, 'Off'], [2, 'The other way']], a.to ?? 2, v => up(a => { a.to = v; })))];
    case 'go': return [field('Room', roomPick(a.r, v => up(a => { a.r = v; delete a.at; }))), a.r ? field('You arrive', spotPick(a.r, a.at || '', v => up(a => { if (v) a.at = v; else delete a.at; }))) : null];
    case 'show': return [who('What', false), h('small', { class: 'gHint' }, 'Turn on “Hidden at first” in its behavior.')]; case 'hide': return [who('What', false)];
    case 'make': return [field('What', thingPick(a.s, v => up(a => { a.s = v; })))]; case 'look': return [who('Who'), field('Turns into', thingPick(a.s, v => up(a => { a.s = v; })))];
    case 'anim': { const s = a.who === 'hero' ? spritesWith('player')[0] : !a.who || a.who === 'me' ? own.self : assetById(a.who); return [who('Who'), s && s.tags.length ? field('Animation', tagChips(s, a.t, v => up(a => { a.t = v; }))) : h('small', { class: 'gHint' }, s ? `${s.name} has no named animations yet. Open it and use “New tag” in the timeline.` : 'Choose who first.'), toggleRow('Keep repeating', null, () => !!now_().loop, v => soft(a => { if (v) a.loop = 1; else delete a.loop; }))]; }
    case 'slide': return [who('Who'), num('Tiles right', 'x', { min: -60, max: 60 }, 0), num('Tiles down', 'y', { min: -60, max: 60 }, 0), num('Takes', 'secs', { min: 0, max: 30, step: .1, unit: 's' }, .5)];
    case 'give': return [field('Which', segField(Object.entries({ jumps: 'Extra jump', wall: 'Wall jump', dash: 'Dash', swing: 'Sword', shoot: 'Shots', heart: 'One more heart' }), a.what, v => up(a => { a.what = v; })))];
    case 'heal': case 'hurt': return [num('Hearts', 'n', { min: 1, max: 20 })]; case 'hop': return [num('Tiles', 'n', { min: 1, max: 20, step: .5 }, 3)]; case 'wait': return [num('Seconds', 'n', { min: .1, max: 60, step: .1, unit: 's' })];
    case 'snd': return [field('Sound', soundPick(a.i, v => up(a => { a.i = v; })))]; case 'song': return [field('Tune', songPick(a.i, v => up(a => { a.i = v; }), 'Silence'))];
  } return [h('small', { class: 'gHint' }, { save: 'After losing, the game starts again from here.', win: 'Shows the ending.', lose: 'Shows “Game over”.', shake: 'A short rumble.' }[a.a] || '')];
}
