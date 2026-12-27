'use strict';
/* Picksel — Game model: what things are, what they do, how rooms connect.
   It lives in the project beside the art, refers to everything by id, and goes through the same undo history. */

const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
// Put new names in place of old ones, wherever they stand ('#id' is the counter that belongs to a pickup).
const remapIds = (v, ids) => typeof v === 'string' ? ids.get(v) || (v[0] === '#' && ids.has(v.slice(1)) ? '#' + ids.get(v.slice(1)) : v) : Array.isArray(v) ? v.map(x => remapIds(x, ids)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, remapIds(x, ids)])) : v;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const defaultGame = () => ({ title: '', sub: '', start: null, art: null, zoom: '', lives: 0, clock: 0, won: '', lost: '', vars: [], ev: {}, rules: [] });
const gameOf = () => project.game || (project.game = defaultGame());
const soundsOf = () => project.sounds || (project.sounds = []);
const songsOf = () => project.songs || (project.songs = []);
const roomsOf = () => project.assets.filter(a => a.kind === 'map');
const assetById = id => project.assets.find(a => a.id === id) || null;
const roomSet = a => a.game || {};
const seenFrom = r => roomSet(r).view || gameOf().view || 'side';
const SWITCHES = [[1, 'Red', '#e8455f'], [2, 'Blue', '#4aa3ff'], [3, 'Green', '#63c74d'], [4, 'Yellow', '#ffcf40'], [5, 'Pink', '#ff7ac0'], [6, 'White', '#f2f4f8']];

/* ---------- roles ----------
   A name is a promise: a sprite called Coin starts out as something to collect. Choosing a role makes it certain. */
const ROLE_NAMES = {
  scenery: ['Scenery', 'Just part of the picture'], player: ['Player', 'The one you control'], pickup: ['Pickup', 'Coins, keys, hearts, powers'], enemy: ['Enemy', 'Walks, flies, chases, shoots'],
  hazard: ['Hazard', 'Hurts to touch'], block: ['Block', 'Platforms, crates, gates'], door: ['Door', 'Leads to another room'], talk: ['Talks', 'People and signs'], spring: ['Spring', 'Throws you up'],
  check: ['Checkpoint', 'Start again from here'], goal: ['Goal', 'Reach it to win'], switch: ['Switch', 'Opens gates, starts platforms'], zone: ['Zone', 'Invisible, for rules'],
};
const GUESS = [['player', /^(hero|player|runner)\b/i], ['pickup', /^(coins?|gems?|rings?|stars?|keys?|hearts?|fruits?|apples?|crystals?)\b/i], ['hazard', /^(spikes?|saws?|lava|thorns?)\b/i], ['enemy', /^(enem(y|ies)|slimes?|bats?|ghosts?|monsters?|goblins?|zombies?|snails?|skeletons?)\b/i],
  ['door', /^(doors?|portals?)\b/i], ['talk', /^(signs?|npc|villager|friend)\b/i], ['spring', /^(springs?|trampoline)\b/i], ['check', /^(flag|checkpoint)\b/i], ['goal', /^(goal|finish|trophy)\b/i], ['switch', /^(switch|lever|button|plate)\b/i]];
function guessRole(name) { const g = GUESS.find(([, re]) => re.test(name || '')); return g ? { k: g[0], ...(g[0] === 'pickup' && /^heart/i.test(name) ? { gives: 'heart' } : {}) } : { k: 'scenery' }; }
const roleOf = a => a && a.role && a.role.k ? a.role : guessRole(a && a.name);
const paramsOf = (a, o) => { const r = { ...roleOf(a), ...(o && o.p) }; return { ...PK.ROLES[r.k], ...r }; };
const roleName = k => (ROLE_NAMES[k] || ROLE_NAMES.scenery)[0];
const spritesWith = k => project.assets.filter(a => a.kind === 'sprite' && roleOf(a).k === k);

/* ---------- counters: whatever can be collected, plus the ones you make ---------- */
function counters() {
  const own = project.assets.filter(a => a.kind === 'sprite').filter(a => { const p = paramsOf(a); return p.k === 'pickup' && p.gives === 'count' && typeof p.v !== 'string'; }).map(a => ({ id: '#' + a.id, name: a.name, icon: a.id, auto: true, start: 0, show: paramsOf(a).show ?? 1 }));
  return [...own, ...gameOf().vars];
}
const counterName = id => (counters().find(v => v.id === id) || { name: '?' }).name;
async function newCounter() {
  const r = await ask('New counter', [{ key: 'n', label: 'Name', value: '', placeholder: 'Score, Friends, Answer…' }, { key: 's', label: 'Starts at', type: 'number', value: 0, min: -9999, max: 9999 }, { key: 'show', label: 'Show on screen', type: 'select', value: '1', options: [['1', 'Always'], ['some', 'When not 0'], ['0', 'Hidden']] }], 'Create');
  if (!r || !r.n.trim()) return null; const v = { id: nid(), name: r.n.trim(), start: +r.s || 0, show: r.show === '0' ? 0 : r.show === '1' ? 1 : 'some' }; gameEdit(g => g.vars.push(v), 'New counter'); return v.id;
}

/* ---------- edits that can be undone, whichever asset is on screen ---------- */
let lastEdit = null; // turning a dial is one step, not fifty
function pushMeta(entry, label) {
  const n = H && hn(H.cur), e = n && n.entry, key = entry.type + (entry.aid || '') + label;
  if (!bundle && e && lastEdit && lastEdit.key === key && lastEdit.node === H.cur && now() - lastEdit.t < 1500 && e.type === entry.type && !n.children.length) { e.after = entry.after; n.t = Date.now(); lastEdit.t = now(); scheduleHistSave(); }
  else { pushUndo(entry, label); lastEdit = bundle ? null : { key, node: H.cur, t: now() }; }
  scheduleSave(); updTop();
}
const grabMeta = a => clone({ name: a.name, kind: a.kind, tile: a.tile, role: a.role, rules: a.rules, game: a.game }), putMeta = (a, m) => { if (m.name) a.name = m.name; if (m.kind) a.kind = m.kind; if (m.tile) a.tile = { ...m.tile }; for (const k of ['role', 'rules', 'game']) if (m[k] == null) delete a[k]; else a[k] = clone(m[k]); };
function assetEdit(a, fn, label) { const before = grabMeta(a); fn(a); const after = grabMeta(a); if (!same(before, after)) pushMeta({ type: 'meta', aid: a.id, stay: true, before, after }, label); }
// What a layer is like besides its pixels, the size of the grid, and whether the picture repeats.
const grabLook = a => ({ tile: { ...a.tile }, seam: a.seam || 0, layers: a.layers.map(({ cels, ...l }) => l) });
function putLook(a, s) { a.tile = { ...s.tile }; if (s.seam) a.seam = s.seam; else delete a.seam; for (const q of s.layers) { const l = a.layers.find(l => l.id === q.id); if (!l) continue; for (const k of Object.keys(l)) if (k !== 'cels' && !(k in q)) delete l[k]; Object.assign(l, q); } }
function lookEdit(label, fn) { const before = grabLook(doc); fn(); const after = grabLook(doc); if (!same(before, after)) pushMeta({ type: 'look', aid: doc.id, before, after }, label); dirty(); }
const roleEdit = (a, fn, label = 'Behavior') => assetEdit(a, () => { const r = clone(roleOf(a)); fn(r); const d = PK.ROLES[r.k] || {}; for (const k of Object.keys(r)) if (k !== 'k' && (r[k] === undefined || (k in d && same(r[k], d[k])))) delete r[k]; a.role = r; }, label);
const grabGame = () => clone({ game: gameOf(), sounds: soundsOf(), songs: songsOf() });
function gameEdit(fn, label) { const before = grabGame(); fn(gameOf()); const after = grabGame(); if (!same(before, after)) pushMeta({ type: 'game', aid: null, before, after }, label); }
function putGame(s) { project.game = clone(s.game); project.sounds = clone(s.sounds); project.songs = clone(s.songs); }
// Change one placed thing in any room.
function objChange(room, id, fn, label) {
  const o = (room.objects || []).find(o => o.id === id); if (!o) return; const before = cloneObjs(room.objects); fn(o); if (o.p && !Object.keys(o.p).length) delete o.p; if (o.r && !o.r.length) delete o.r; const after = cloneObjs(room.objects);
  if (!same(before, after)) { pushMeta({ type: 'objs', aid: room.id, before, after }, label); if (doc === room) dirty(); }
}

// A copy that is a thing of its own: new ids for the asset, its layers and whatever is placed in it.
function copyAsset(a, name = a.name + ' copy') {
  const d = serializeAsset(a), ids = new Map([[a.id, nid()]]); for (const o of d.objects || []) ids.set(o.id, nid());
  if (d.objects) d.objects = d.objects.map(o => ({ ...o, id: ids.get(o.id), ...(o.p ? { p: remapIds(o.p, ids) } : {}), ...(o.r ? { r: remapIds(o.r, ids) } : {}) }));
  for (const k of ['role', 'rules', 'game']) if (d[k]) d[k] = remapIds(d[k], ids); const c = hydrateAsset({ ...d, id: ids.get(a.id), name }); for (const l of c.layers) l.id = nid(); return c;
}
// Rooms played before games had rules kept their four choices in the browser. Turn them into roles once.
function oldPlayPrefs() {
  for (const r of roomsOf()) {
    let p; try { p = JSON.parse(localStorage.getItem('picksel.play.' + r.id)); } catch {} if (!p) continue; const set = (id, role) => { const a = assetById(id); if (a && !a.role) a.role = role; };
    set(p.hero, { k: 'player' }); set(p.coin, { k: 'pickup' }); set(p.trap, { k: 'hazard' }); if (p.mode === 'walk') r.game = { ...r.game, view: 'top' };
  }
}

/* ---------- keeping references honest ---------- */
const usesOf = id => roomsOf().reduce((n, r) => n + (r.objects || []).filter(o => o.src === id).length, 0);
const roomName = id => (assetById(id) || { name: '—' }).name;
const thingsIn = room => (room.objects || []).map(o => ({ o, a: assetById(o.src) })).filter(t => t.a);
function thingName(room, id) { const list = thingsIn(room), t = list.find(t => t.o.id === id); if (!t) return ''; const twins = list.filter(q => q.a === t.a); return twins.length > 1 ? `${t.a.name} ${twins.indexOf(t) + 1}` : t.a.name; }
function startRoom() { return assetById(gameOf().start) || roomsOf().find(r => (r.objects || []).some(o => roleOf(assetById(o.src)).k === 'player')) || roomsOf()[0] || null; }

/* ---------- a stand-in player, so any room can be walked through before you have drawn one ---------- */
const BOT = { w: 12, h: 14, pal: { k: '16181c', g: '9bd35a', d: '5f9a35', w: 'ffffff' }, frames: [
  '...kkkkkk...|..kgggggggk.|..kgkwgkwgk.|..kgkkgkkgk.|..kgggggggk.|...kkkkkkk..|..kgggggggk.|.kkgdgggdgkk|.kgkgggggkgk|.kkkgggggkkk|...kdkkkdk..|...kgk.kgk..|...kgk.kgk..|...kkk.kkk..',
  '...kkkkkk...|..kgggggggk.|..kgkwgkwgk.|..kgkkgkkgk.|..kgggggggk.|...kkkkkkk..|.kkgggggggkk|.kgkdgggdkgk|.kkkgggggkkk|...kgggggk..|..kkdkkkdkk.|..kgk...kgk.|.kgk.....kgk|.kkk.....kkk'] };
function botSprite() {
  const col = Object.fromEntries(Object.entries(BOT.pal).map(([k, v]) => [k, fromHex(v)])), a = mkAsset(BOT.w, BOT.h, 'Bot'); a.id = 'bot'; a.frames = [{ dur: 110 }, { dur: 110 }]; a.role = { k: 'player' };
  a.layers[0].cels = BOT.frames.map(f => { const c = new Uint32Array(BOT.w * BOT.h); f.split('|').forEach((r, y) => [...r.slice(0, BOT.w)].forEach((ch, x) => { if (col[ch]) c[y * BOT.w + x] = col[ch]; })); return c; }); return a;
}

/* ---------- pictures for ideas ---------- */
Object.assign(ICONS, {
  player: '<circle cx="12" cy="6" r="3"/><path d="M12 9v6.500M7 12.500h10M12 15.500l-3.500 5M12 15.500l3.500 5"/>',
  pickup: '<path d="M7 5h10l4 5-9 10L3 10z"/><path d="M3 10h18M12 20L8 10l2.500-5M12 20l4-10-2.500-5"/>',
  enemy: '<path d="M5 20v-9a7 7 0 0114 0v9l-2.400-2-2.300 2-2.300-2-2.300 2-2.300-2z"/><path d="M9.500 11h0M14.500 11h0" stroke-width="3"/>',
  hazard: '<path d="M2.500 19L7 7l5 12 5-12 4.500 12z"/>',
  block: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9.500h16M4 15h16M10 4v5.500M15 9.500V15M9 15v5"/>',
  door: '<path d="M6 21V4a1 1 0 011-1h10a1 1 0 011 1v17M4 21h16"/><path d="M14.500 12.500h0" stroke-width="3"/>',
  talk: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  spring: '<path d="M6 20h12M7 17l10-3M7 13.500l10-3M7 10l10-3M6 5h12"/>',
  check: '<path d="M6 21V4M6 4h12l-3 4 3 4H6"/>',
  goal: '<path d="M8 4h8v5a4 4 0 01-8 0zM8 5H4.500C4.500 8 6 10 8.500 10M16 5h3.500C19.500 8 18 10 15.500 10M12 13v4M8 20h8M10 17h4"/>',
  switch: '<rect x="4" y="15" width="16" height="5" rx="1"/><path d="M11 15l4.500-8"/><circle cx="16.500" cy="5" r="2" fill="currentColor"/>',
  zone: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/>',
  scenery: '<path d="M2.500 19L9 9l4 6 2.500-3.500 6 7.500z"/><circle cx="17" cy="6" r="2"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>',
  music: '<path d="M9 18V6l10-2v11.500"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>',
  restart: '<path d="M5 12a7 7 0 107-7 7.500 7.500 0 00-5.500 2.500L4 10"/><path d="M4 4.500V10h5.500"/>',
  share: '<path d="M12 15V4M8 7.500l4-4 4 4"/><path d="M7 11H5v9h14v-9h-2"/>',
  link: '<path d="M10 14a4 4 0 005.600 0l3-3A4 4 0 0013 5.400l-1 1"/><path d="M14 10a4 4 0 00-5.600 0l-3 3A4 4 0 0011 18.600l1-1"/>',
  room: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 15.500h18M8 15.500v-4h5v4"/>',
  rules: '<path d="M4 6h9M4 11h6M4 16h9"/><path d="M15 10l4 3.500-4 3.500"/>',
  heart: '<path d="M12 20C5 15 3.500 11.500 3.500 9A4.500 4.500 0 0112 7a4.500 4.500 0 018.500 2c0 2.500-1.500 6-8.500 11z"/>',
  back: '<path d="M14 6l-6 6 6 6"/>',
  dots: '<path d="M5 12h0M12 12h0M19 12h0" stroke-width="3.500"/>',
});
