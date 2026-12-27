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

/* ---------- light, seen while building the way the game shows it ---------- */
const roomLamps = r => (r.objects || []).map(o => { const A = objSrc(o); return A && [o, A, paramsOf(A, o)]; }).filter(q => q && q[2].shine && !q[2].hid);
const heroUnit = r => { const a = (r.objects || []).map(objSrc).find(a => a && roleOf(a).k === 'player') || spritesWith('player')[0], b = a && (paramsOf(a).area || pictureBox(a)); return clamp(Math.max(r.tile.w, r.tile.h, b ? Math.round(b[3] * .8) : 0), 8, 128); }; // light reaches as many players far as in the game
const lampSpots = new WeakMap(), lightPads = {};
function lampAt(A, way) { const px = A.layers[0].cels[0], had = lampSpots.get(A); if (had && had.px === px && had[way]) return had[way]; const p = composite(0, { float: false }, A), at = PK.lampSpot(p, A.w, A.h, pictureBox(A), way, c => c); lampSpots.set(A, { ...(had && had.px === px ? had : {}), px, [way]: at }); return at; }
function drawLights(ctx) {
  const on = roomLamps(doc).filter(q => q[2].shine !== 'self' && q[2].k !== 'switch'); if (!on.length) return; const z = view.zoom, { ox, oy } = view, U = heroUnit(doc), l = Math.max(0, Math.floor(-ox / z)), t = Math.max(0, Math.floor(-oy / z)), r = Math.min(doc.w, Math.ceil((stage.clientWidth - ox) / z)), b = Math.min(doc.h, Math.ceil((stage.clientHeight - oy) / z)), list = []; let x0 = r, y0 = b, x1 = l, y1 = t;
  for (const [o, A, p] of on) {
    const way = p.shine, at = lampAt(A, way), box = pictureBox(A), X = o.x + (o.flip ? A.w - 1 - at[0] : at[0]), Y = o.y + at[1], [pic, c] = PK.beam(document, way, Math.max(4, Math.round((p.wide || 3) * U)), way === 'down' ? Math.max(8, o.y + box[1] + box[3] - Y) : 0, p.tint || '#ffd99a'), back = way === 'ahead' && o.flip, x = back ? X - pic.width + 1 : X - c[0], y = Y - c[1];
    if (x < r && y < b && x + pic.width > l && y + pic.height > t) { list.push([pic, x, y, back]); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + pic.width); y1 = Math.max(y1, y + pic.height); }
  }
  x0 = Math.max(l, x0); y0 = Math.max(t, y0); const w = Math.min(r, x1) - x0, hh = Math.min(b, y1) - y0; if (w < 1 || hh < 1) return; for (const k of ['day', 'map']) { const c = lightPads[k] || (lightPads[k] = document.createElement('canvas')); c.width = w; c.height = hh; } const m = lightPads.map.getContext('2d'), d = lightPads.day.getContext('2d');
  m.globalCompositeOperation = 'lighter'; for (const [pic, x, y, back] of list) { m.save(); m.translate(x - x0 + (back ? pic.width : 0), y - y0); if (back) m.scale(-1, 1); m.drawImage(pic, 0, 0); m.restore(); }
  d.fillStyle = roomSky(doc); d.fillRect(0, 0, w, hh); d.drawImage(compC, x0, y0, w, hh, 0, 0, w, hh); for (const mix of ['multiply', 'destination-in']) { d.globalCompositeOperation = mix; d.drawImage(lightPads.map, 0, 0); }
  ctx.save(); const to = [ox + x0 * z, oy + y0 * z, w * z, hh * z]; ctx.drawImage(lightPads.day, ...to); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .1; ctx.drawImage(lightPads.map, ...to); ctx.restore();
}
// Every thing can be a lamp: the fields on its page.
const LIGHTS = [['around', 'Around'], ['down', 'Down'], ['ahead', 'Ahead'], ['self', 'Itself']], LIGHT_TIPS = { around: 'Like a fire or a bulb', down: 'Like a street lamp', ahead: 'Like a torch or a headlight, the way it looks', self: 'Only keeps its own colors in the dark' }, LAMP_COLORS = ['ffd99a', 'fff3dc', 'dfe9ff', 'ffb070', 'ff8a7a', 'a8f0a0', '9ac8ff', 'e0a8ff'];
function lightFields(b, k, now_, set) {
  const p = now_(); b.append(toggleRow('Gives light', 'Seen in rooms that are dark', () => !!now_().shine, x => { set('shine', x ? (k === 'player' ? 'ahead' : 'around') : undefined); renderSheet(); })); if (!p.shine) return;
  b.append(h('div', { class: 'gDials' }, field('Which way', segField(LIGHTS, p.shine, v => { set('shine', v); renderSheet(); }), LIGHT_TIPS[p.shine]), p.shine === 'self' ? null : [h('div', { class: 'gDial' }, h('span', {}, 'How far', h('small', {}, '1 is as wide as the player is tall')), numField(p.wide || 3, { min: .5, max: 12, step: .1, on: v => set('wide', v) })), field('Its color', paintPick(p.tint || '#ffd99a', (c, live) => { set('tint', hexOf(c)); if (!live) renderSheet(); }, LAMP_COLORS, false)), toggleRow('Flickers', 'Like a flame', () => !!now_().flick, x => set('flick', x ? 1 : undefined))]));
}

/* ---------- a street with nothing on it yet ---------- */
function streetRoom(name, w = 960, time = 'day', { floor = STREET.floor, curb = '' } = {}) { // → [what is new in the project, the room last]
  const ts = unseenGround(), out = ts ? [] : [Kit.ground('Ground, not seen')], { h, line } = STREET, r = Kit.room(name, ts || out[0], w, h, floor, { sky: '#' + (time === 'night' ? Green.NIGHT : time === 'evening' ? Green.DUSK : Green.DAY)[0] });
  for (const by of ['sky', 'clouds', 'faraway', 'street']) { const c = { ...timedLook({ by, o: {} }, time), ...(by === 'street' && curb ? { curb } : {}) }, twin = project.assets.find(q => isMade(q) && q.made.by === by && same(q.made.o, c) && asMade(q)); if (by === 'clouds' && time === 'night') continue; const [a, o] = pieceForRoom(r, by, c, twin, line); if (!twin) out.push(a); r.objects.push(o); }
  if ((gameOf().view || 'side') !== 'side') r.game.view = 'side'; if (time !== 'day') { const m = timeMood(time); if (m) r.game.mood = m.id; } return [...out, r];
}
// The same with somebody to walk through it, opened and ready to be built on.
function newStreetRoom(name, w, time, fresh) {
  let r; const make = () => { const list = streetRoom(name, w, time); r = list.at(-1); let hero = spritesWith('player')[0]; if (!hero) { hero = makePiece({ by: 'person', o: { moves: GOES.player } }, freeName('Hero')); hero.role = { k: 'player', speed: 3.3, jump: 2 }; list.splice(-1, 0, hero); } const x = 72, y = STREET.floor; if (hero.foot) Kit.put(r, hero, x, y); else r.objects.push({ id: nid(), src: hero.id, x: Math.round(x - hero.w / 2), y: y - hero.h, flip: false, back: false }); return list; };
  if (fresh) { project.assets.push(...make()); project.assets = [r, ...project.assets.filter(a => a !== r)]; project.active = r.id; doc = r; setupDoc(); scheduleSave(); } else together('New ' + name, () => addAssets(make(), r));
  closeSheet(); setTool('objects'); homeView(); S.shelf = 'town'; saveS(); toast('Tap + and drag a house into it'); return r;
}
let streetPx = null;
const streetPic = () => { if (!streetPx) { const b = new Board(60, 44); b.rect(0, 0, 60, 30, '7db0e6'); Town.house(b, 3, 8, 30, 24, { seed: 4, floors: 1, windows: 2, extras: 0, grille: '' }); Town.wall(b, 31, 20, 29, 12, { seed: 2 }); b.rect(0, 32, 60, 3, 'curb'); b.rect(0, 35, 60, 9, '7d6f6c'); Green.tree(b, 38, 6, 18, 27, { seed: 3 }); streetPx = b.pixels(); } const c = lookAs(streetPx, 60, 44); c.style.cssText = 'width:60px;height:44px;image-rendering:pixelated;border-radius:6px'; return c; };
