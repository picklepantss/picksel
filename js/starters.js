'use strict';
/* Picksel — Starters: small complete games to take apart. Everything in them is made with the same tools you have,
   so whatever they do, yours can do. Rooms are drawn as text: one letter, one tile. */

// A blank project that other code can build into, without touching the one on screen.
function blankProject(name, view = 'side') { const pal = DEFAULT_PAL(); project = { id: nid(), name, palette: pal, rampStarts: defaultRampsFor(pal), moods: [], activeMood: null, assets: [], created: Date.now(), game: { ...defaultGame(), view }, sounds: [], songs: [] }; doc = null; return project; }
function inProject(name, view, fn) {
  const was = [project, doc]; try { const p = blankProject(name, view); p.game.title = name; fn(p); p.active = p.assets.find(a => a.kind === 'map').id; return p; } finally { [project, doc] = was; }
}
const seeded = n => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* map: rows of letters · ground: {letter: place of the ground in the tileset} · things: {letter: [asset, own settings, back?]} */
function textRoom(name, ts, map, ground, things, game) {
  const rows = map.trim().split('\n').map(r => r.trim()), cols = rows[0].length, T = ts.tile.w, a = mkAsset(cols * T, rows.length * T, name, 'map'); if (rows.some(r => r.length !== cols)) throw Error('Uneven rows in ' + name + ': ' + rows.map(r => r.length).join());
  Object.assign(a, { tilesetId: ts.id, tile: { ...ts.tile }, cols, rows: rows.length, tiles: new Int16Array(cols * rows.length).fill(-1), objects: [] }); a.layers[0].name = 'Details'; if (game) a.game = game;
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (ground[c] != null) a.tiles[y * cols + x] = TERR + ts.terrains[ground[c]].t; const t = things[c]; if (!t) return; const [s, p, back, dx = 0, dy = 0] = t, o = { id: nid(), src: s.id, x: Math.round(x * T + (T - s.w) / 2 + dx), y: (y + 1) * T - s.h + dy, flip: false, back: !!back }; if (p) o.p = { ...p }; a.objects.push(o); }));
  a.objects.sort((p, q) => q.back - p.back); return a;
}
const placed = (room, asset, n = 0) => room.objects.filter(o => o.src === asset.id)[n];
const partsFor = view => { const got = {}; return id => got[id] || (got[id] = buildPart(id, view)); };
const tuneOf = (name, feel, seed) => { const s = { id: nid(), name, ...makeTune(feel, seeded(seed)) }; project.songs.push(s); return s.id; };

/* ---------- from the side: run, jump, find the key ---------- */
const sideGame = () => inProject('Little Adventure', 'side', p => {
  const P = partsFor('side'), ts = mkTileset('Ground', 16, ['Grass', 'Rock', 'Wood']); ts.tileProps[ts.terrains[2].t] = 'oneway';
  const hills = P('hills'), cloud = P('cloud'), far = { h: [hills, null, true], c: [cloud, null, true] };
  const meadow = textRoom('Meadow', ts, `
    ..................................................
    ..................................................
    ......c...............c...............c...........
    ..................................................
    ..................................................
    ...........................k......................
    ..........................===.....................
    .....................o............................
    .............o......===.............oo............
    ............===............o.......====...........
    ........o..................##.....................
    ..P...S....B..T.......s..#####..B....s..T.B..D....
    #################..#####################..########
    #################..#####################..########`, { '#': 0, '=': 2 },
  { P: [P('hero')], S: [P('sign'), { text: 'Walk with your left thumb and jump with your right.\n\nPause at any time and tap whatever you see. It is all yours to change.' }], B: [P('bush'), null, true], T: [P('tree'), null, true], o: [P('coin')], k: [P('key')], s: [P('slime')], D: [P('door')], c: far.c }, { sky: '#0099db' });
  meadow.objects.unshift({ id: nid(), src: hills.id, x: 0, y: meadow.h - hills.h, flip: false, back: true }); // it repeats by itself
  const cave = textRoom('Cave', ts, `
    ##################################
    #................................#
    #................................#
    #............................o.oG#
    #...........................######
    #...........................######
    #................................#
    #...........o..o.................#
    #.............b..................#
    #................................#
    #......................r.........#
    #.......##.m.....oo...##.........#
    #.D.t...##^^^^^^^^^^^^##f.J..s.o.#
    ##################################
    ##################################`, { '#': 1 },
  { D: [P('door')], t: [P('torch'), null, true, 0, -14], b: [P('bat')], r: [P('torch'), null, true, 0, 6], m: [P('platform'), { way: 'right', range: 7, speed: 3 }], '^': [P('spikes')], f: [P('flag')], J: [P('spring'), { power: 10 }], s: [P('slime')], o: [P('coin')], G: [P('trophy')] }, { sky: '#181425' });
  p.assets.push(meadow, cave, P('hero'), P('coin'), P('key'), P('slime'), P('bat'), P('spikes'), P('platform'), P('spring'), P('flag'), P('door'), P('sign'), P('trophy'), P('tree'), P('bush'), P('torch'), cloud, hills, ts);
  const out = placed(meadow, P('door')), back = placed(cave, P('door')); out.p = { to: cave.id, at: back.id, v: '#' + P('key').id, n: 1, use: 1, say: 'Locked. The key must be somewhere up there.' }; back.p = { to: meadow.id, at: out.id, auto: 1 };
  p.game.start = meadow.id; p.game.sub = 'Find the trophy'; p.game.won = 'The trophy is yours!'; p.game.song = tuneOf('Meadow', 'Adventure', 11); cave.game.song = tuneOf('Cave', 'Mystery', 4);
});

/* ---------- from above: talk, collect, open the way ---------- */
const topGame = () => inProject('The Lost Gems', 'top', p => {
  const P = partsFor('top'), ts = mkTileset('Ground', 16, ['Path', 'Rock', 'Water', 'Brick'], 'top'); const tree = P('tree'), bush = P('bush'), old = P('old'), gem = P('gem'); tree.role = { k: 'scenery', solid: 1 }; bush.role = { k: 'scenery', solid: 1 }; gem.role = { k: 'pickup' };
  const slime = P('slime'); slime.role = { k: 'enemy', move: 'patrol', way: 'right', range: 4 }; const vil = P('villager'); vil.role = { k: 'talk', text: 'The old man lost something. Have you talked to him?' };
  const village = textRoom('Village', ts, `
    RRRRRRRRRRRRggRRRRRRRRRRRR
    R..........pppp..........R
    R..t.......pppp.....t....R
    R...........pp...........R
    R...........pp......*....R
    R...f.......pp.....s.....R
    R..........Opp...........R
    R...........pp....b......R
    R..b....pppppppp.....t...R
    R......pppppppppp........R
    R......pp......pp........R
    R.t....pp..f...pppp......R
    R......pp.......pppp..v..R
    R...pppppp........pp.....R
    R...pp.P..wwwwww..pp..f..R
    R.b.pp...wwwwwwww.ppp....R
    R...pppp.wwwwwwww..pp.t..R
    R.s....p..wwwwww...pp....R
    R...*.f..........s...*...R
    RRRRRRRRRRRRRRRRRRRRRRRRRR`, { R: 1, p: 0, w: 2, O: 0, g: 0 },
  { t: [tree], b: [bush], f: [P('flower'), null, true], P: [P('hero')], O: [old], v: [vil], s: [slime], '*': [gem] }, { sky: '#63c74d' });
  const gate = P('gate'); village.objects.push({ id: nid(), src: gate.id, x: 12 * 16, y: 16 - gate.h + 16, flip: false, back: false }, { id: nid(), src: gate.id, x: 13 * 16, y: 16 - gate.h + 16, flip: false, back: false });
  const cave = textRoom('Cellar', ts, `
    BBBBBBBBBBBBBBBBBBBBBB
    BBBBBBBBBBBBBBBBBBBBBB
    B..o...B......B...o..B
    B......B..G...B......B
    B.t....B......B....t.B
    B......BBB..BBB......B
    B....................B
    B........g...........B
    BBBB.............BBBBB
    B..B....t...t....B...B
    B..B.............B.l.B
    B..o.....BB......o...B
    B........BB..........B
    B......t....t........B
    BBBBBBBBB....BBBBBBBBB
    BBBBBBBBB....BBBBBBBBB`, { B: 3 },
  { t: [P('torch'), null, true], o: [P('coin')], G: [P('trophy')], g: [P('ghost')], l: [P('lever'), { ch: 2 }] }, { sky: '#3a4466', floor: 'floor' });
  const bars = [10, 11].map(x => ({ id: nid(), src: gate.id, x: x * 16, y: 6 * 16 - gate.h, flip: false, back: false, p: { ch: 2 } })); cave.objects.push(...bars);
  p.assets.push(village, cave, P('hero'), old, vil, gem, slime, P('ghost'), P('coin'), gate, P('lever'), P('trophy'), tree, bush, P('flower'), P('torch'), ts);
  village.game.exits = { u: cave.id }; cave.game.exits = { d: village.id }; const n = '#' + gem.id;
  old.role = { k: 'talk', name: 'Old man', text: 'Three gems, and I was so careful! The slimes must have carried them off.\n\nBring them back and I will open the gate for you.' };
  old.rules = [{ on: { e: 'use' }, if: [{ c: 'var', v: n, n: 3 }, { c: 'sw', ch: 1, on: 0 }], do: [{ a: 'say', t: 'All three! Bless you.\n\nThe gate is open. Mind the ghost.' }, { a: 'sw', ch: 1, to: 1 }, { a: 'snd', i: '!Door' }, { a: 'shake' }] }];
  p.game.start = village.id; p.game.sub = 'A small quest'; p.game.won = 'You found the treasure!'; p.game.song = tuneOf('Village', 'Happy', 5); cave.game.song = tuneOf('Cellar', 'Night', 9);
});

/* ---------- one thumb: it runs, you jump ---------- */
const runGame = () => inProject('One Thumb', 'side', p => {
  const P = partsFor('side'), ts = mkTileset('Ground', 16, ['Snow', 'Wood']); ts.tileProps[ts.terrains[1].t] = 'oneway'; const hero = P('hero'), hills = P('hills'), cloud = P('cloud'); hero.role = { k: 'player', auto: 1, speed: 7, jumps: 2 };
  const track = textRoom('Track', ts, `
    ........................................................................................................................
    ...........c.....................c...........................c..............................c...........................
    ........................................................................................................................
    ........................................................................................................................
    ................................................................ooo.....................................................
    ..............................ooo..............................=====................oo..................................
    ....................oo.......=====.........oo...............................oo.....====.............ooo.................
    .................................................ooo...==..................===..................^..=====................
    ..............o..............................^..=====.....................................o....###......................
    ........................................................................................................................
    .P...........^........^............^.................................^................^..........................^.....G
    ########################..###################..##############...#####################..#################...#############
    ########################..###################..##############...#####################..#################...#############`, { '#': 0, '=': 1 }, { P: [hero], o: [P('coin')], '^': [P('spikes')], G: [P('trophy')], c: [cloud, null, true] }, { sky: '#2ce8f5' });
  track.objects.unshift({ id: nid(), src: hills.id, x: 0, y: track.h - hills.h + 16, flip: false, back: true }); p.assets.push(track, hero, P('coin'), P('spikes'), P('trophy'), hills, cloud, ts); p.game.start = track.id; p.game.sub = 'Tap to jump, tap again in the air'; p.game.won = 'What a run!'; p.game.clock = 1; p.game.song = tuneOf('Run', 'Danger', 3);
});

const STARTERS = { hood: ['Our street', 'Friends, a shop, a ball on a roof, a ride at night. In Arabic', hoodGame, 'hood.png'], side: ['Side-view adventure', 'Run, jump, a key, a locked door, a cave', sideGame], top: ['Top-down quest', 'People to talk to, things to find, a gate to open', topGame], run: ['One-thumb runner', 'It runs by itself, you jump', runGame] };
const starterPics = new Map();
function starterPic(id) { // the first room, as it looks in the game; a large game brings a picture of it
  if (STARTERS[id][3]) return h('img', { src: STARTERS[id][3], alt: '' });
  if (!starterPics.has(id)) { const was = project, p = STARTERS[id][2](); project = p; try { const r = p.assets[0], k = document.createElement('canvas'), full = arrToCanvas(roomArr(r), r.w, r.h), hh = Math.min(r.h, 208), w = Math.round(hh * 1.62); k.width = w; k.height = hh; const c = k.getContext('2d'), sky = roomSet(r).sky, x = id === 'top' ? 90 : id === 'side' ? 0 : 130, y = r.h - hh - (id === 'top' ? 112 : 0); c.fillStyle = sky || '#16181c'; c.fillRect(0, 0, w, hh); c.drawImage(full, -x, -y); starterPics.set(id, k); } finally { project = was; } } return starterPics.get(id);
}
async function openStarter(id) {
  if (doc && !await saveBeforeSwitch()) return; stopPlay(); if (run) closePlay(); project = STARTERS[id][2](); doc = project.assets[0]; setupDoc(); closeSheet(); S.tileMode = 'paint'; S.tileIdx = terrainsOf(tsOf(doc)).length ? TERR + terrainsOf(tsOf(doc))[0].t : 0; setTool('objects'); homeView(); scheduleSave(); openPlay('start');
}
async function openLane() { if (doc && !await saveBeforeSwitch()) return; stopPlay(); if (run) closePlay(); doc = hydrate(createStreetProject()); setupDoc(); closeSheet(); setTool('objects'); homeView(); scheduleSave(); openPlay('start'); }
function newDrawing(w, hh) { return async () => { if (doc && !await saveBeforeSwitch()) return; doc = newDoc(w, hh, 'Untitled'); setupDoc(); closeSheet(); setTool('pencil'); fit(); }; }

/* ---------- the first screen ---------- */
function openStart() { openSheet('start', 'Start something', startSheet); }
function startSheet(b) {
  const big = (pic, title, sub, fn) => h('button', { type: 'button', class: 'gStart', onclick: fn }, h('span', { class: 'pic' }, pic), h('b', {}, title), h('small', {}, sub));
  if (inSafariTab()) b.append(h('div', { class: 'gList' }, navRow('home', 'Works best on your Home Screen', 'Full screen, without a network, and your work is safe', keepSafe)));
  b.append(h('h4', {}, 'A game that already works, to make your own'), h('div', { class: 'gStarts' }, Object.entries(STARTERS).map(([id, [t, s]]) => big(starterPic(id), t, s, () => openStarter(id))), big(h('img', { src: 'street.png', alt: '' }), 'Lantern Lane', 'A painted street at night, 5 colors of evening', openLane)));
  b.append(h('h4', {}, 'An empty game'), h('div', { class: 'gList' }, navRow('room', 'My own room', 'Choose the ground and the size, then paint', () => newRoomDialog(true)), navRow('picture', 'From a picture', 'A photo or a generated picture becomes pixels, and a room to walk in', () => pickFile('image/*', f => importFile(f, '', true))), navRow('scenery', 'A street scene', 'Drag out houses and lamps, then walk through it', newStreet)));
  b.append(h('h4', {}, 'Just draw'), h('div', { class: 'gRow wrap' }, [[16, 16], [24, 24], [32, 32], [48, 48], [64, 64], [128, 128]].map(([w, hh]) => btn(w + '', newDrawing(w, hh)))), h('div', { class: 'gRow' }, btn('Other size…', newProjectDialog), btn('Open a file…', () => pickFile('', importFile))));
}
