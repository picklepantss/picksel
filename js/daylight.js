'use strict';
/* Picksel — Daylight: a street to build on, and what time it is there.
   Day, evening and night are one tap: the sky, the colors of the room, the lights in the windows. */

const isUnseen = a => !!a && a.kind === 'tileset' && (a.tileProps || {})[0] === 'solid' && isEmptyPic(a), isEmptyPic = a => a.layers.every(l => l.cels.every(c => !c || isEmpty(c))); // ground that is not drawn, because the street over it already is
const unseenGround = () => project.assets.find(a => isUnseen(a) && a.tile.w === 16 && a.tile.h === 16 && a.tileProps[1] === 'oneway') || null;
const STREET_LONG = [[480, 'Screen'], [960, 'Wide'], [1792, 'Long'], [4096, 'Very long']], STREET = { h: 384, line: 300, floor: 336 }; // houses stand at line, people walk at floor

/* ---------- what time it is ---------- */
const DAYTIMES = { day: ['Day', null], evening: ['Evening', { hue: 0, sat: .96, light: .9, tint: pack(214, 104, 62), tintAmt: .2 }], night: ['Night', { hue: 0, sat: .82, light: .56, tint: pack(22, 32, 84), tintAmt: .34 }] };
function timeMood(time) { // the colors of this hour, shared by all rooms where it is as late
  if (!DAYTIMES[time][1]) return null; const had = (project.moods || []).find(m => m.time === time); if (had) return had; const m = { id: nid(), name: DAYTIMES[time][0], time, adj: { ...DAYTIMES[time][1] }, over: {} };
  for (const c of [Town.C.lit, 'fff6dc']) for (const s of rampOf(c)) m.over[rgbKey(s)] = rgbKey(s); if (doc && project.assets.includes(doc)) projUndo('Colors of the ' + m.name.toLowerCase(), () => { project.moods.push(m); }); else project.moods.push(m); return m; // lit windows and lamps stay as bright as they are
}
const timeOf = r => { const m = (project.moods || []).find(m => m.id === roomSet(r).mood); return m && m.time || (roomSet(r).mood ? '' : 'day'); };
// What a piece looks like at this hour, or null when it does not care.
function timedLook(made, time) {
  const o = pieceSet(made), night = time === 'night', c = {}; if (made.by === 'city') c.time = { day: 'Dawn', evening: 'Dusk', night: 'Night' }[time]; else if ('time' in o) c.time = time; if ('lit' in o) c.lit = made.by === 'window' ? (night ? 1 : 0) : night ? .5 : time === 'evening' ? .3 : 0; if ('light' in o) c.light = night ? 1 : 0; if ('lights' in o) c.lights = night ? 1 : 0;
  return Object.keys(c).some(k => c[k] !== o[k]) ? c : null;
}
function setTime(r, time) {
  together(DAYTIMES[time][0] + ' in ' + r.name, () => {
    const m = timeMood(time); assetEdit(r, () => { const g = { ...roomSet(r) }; if (m) g.mood = m.id; else delete g.mood; if (g.sky) g.sky = '#' + (time === 'night' ? Green.NIGHT : time === 'evening' ? Green.DUSK : Green.DAY)[0]; if (Object.keys(g).length) r.game = g; else delete r.game; }, 'Time of day');
    for (const src of new Set(roomPieces(r).map(t => t.A))) { const c = timedLook(src.made, time); if (c) remake(r, r.objects.filter(o => o.src === src.id).map(o => o.id), { o: c }, { label: 'Lights' }); }
  }); compDirty = true; docVer++; req();
}

/* ---------- a street with nothing on it yet ---------- */
function streetRoom(name, w = 960, time = 'day') { // → [what is new in the project, the room last]
  const ts = unseenGround(), out = ts ? [] : [Kit.ground('Ground, not seen')], { h, line, floor } = STREET, r = Kit.room(name, ts || out[0], w, h, floor, { sky: '#' + (time === 'night' ? Green.NIGHT : time === 'evening' ? Green.DUSK : Green.DAY)[0] });
  for (const by of ['sky', 'clouds', 'faraway', 'street']) { const c = timedLook({ by, o: {} }, time) || {}, twin = project.assets.find(q => isMade(q) && q.made.by === by && same(q.made.o, c) && asMade(q)); if (by === 'clouds' && time === 'night') continue; const [a, o] = pieceForRoom(r, by, c, twin, line); if (!twin) out.push(a); r.objects.push(o); }
  if ((gameOf().view || 'side') !== 'side') r.game.view = 'side'; if (time !== 'day') { const m = timeMood(time); if (m) r.game.mood = m.id; } return [...out, r];
}
// The same with somebody to walk through it, opened and ready to be built on.
function newStreetRoom(name, w, time, fresh) {
  let r; const make = () => { const list = streetRoom(name, w, time); r = list.at(-1); let hero = spritesWith('player')[0]; if (!hero) { hero = makePiece({ by: 'person', o: { moves: GOES.hero } }, freeName('Hero')); hero.role = { k: 'player', speed: 3.3, jump: 2 }; list.splice(-1, 0, hero); } const x = 72, y = STREET.floor; if (hero.foot) Kit.put(r, hero, x, y); else r.objects.push({ id: nid(), src: hero.id, x: Math.round(x - hero.w / 2), y: y - hero.h, flip: false, back: false }); return list; };
  if (fresh) { project.assets.push(...make()); project.assets = [r, ...project.assets.filter(a => a !== r)]; project.active = r.id; doc = r; setupDoc(); scheduleSave(); } else together('New ' + name, () => addAssets(make(), r));
  closeSheet(); setTool('objects'); homeView(); S.shelf = 'town'; saveS(); toast('Tap + and drag a house into it'); return r;
}
let streetPx = null;
const streetPic = () => { if (!streetPx) { const b = new Board(60, 44); b.rect(0, 0, 60, 30, '7db0e6'); Town.house(b, 3, 8, 30, 24, { seed: 4, floors: 1, windows: 2, extras: 0, grille: '' }); Town.wall(b, 31, 20, 29, 12, { seed: 2 }); b.rect(0, 32, 60, 3, 'curb'); b.rect(0, 35, 60, 9, '7d6f6c'); Green.tree(b, 38, 6, 18, 27, { seed: 3 }); streetPx = b.pixels(); } const c = lookAs(streetPx, 60, 44); c.style.cssText = 'width:60px;height:44px;image-rendering:pixelated;border-radius:6px'; return c; };
