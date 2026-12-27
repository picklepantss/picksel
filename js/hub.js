'use strict';
/* Picksel — Hub: one place that shows the whole game: rooms, things, tiles, sound, rules. Everything is a picture you can tap. */

const kindName = a => a.kind === 'map' ? 'Room' : a.kind === 'tileset' ? 'Tiles' : roleName(roleOf(a).k);
const sizeText = a => a.kind === 'map' ? `${a.cols}×${a.rows} tiles` : a.kind === 'tileset' ? `${tsCount(a)} tiles of ${a.tile.w}×${a.tile.h}` : `${a.w}×${a.h}${a.frames.length > 1 ? ` · ${a.frames.length} frames` : ''}`;
function openHub() { openSheet('hub', project.name, hubSheet); }
const navRow = (ic, title, sub, fn) => h('button', { type: 'button', class: 'gNav', onclick: fn }, iconBox(ic), h('span', {}, h('b', {}, title), sub ? h('small', {}, sub) : null), h('em', {}, '›'));
function card(a, fn) {
  const pic = a.kind === 'map' ? roomThumb(a, 104, 62) : assetThumb(a, 46), el = h('button', { type: 'button', class: 'gCard ' + a.kind + (a === doc ? ' cur' : ''), title: a.name, 'aria-label': `${a.name}, ${kindName(a)}` }, h('span', { class: 'pic' }, pic), h('b', {}, a.name), a.kind === 'sprite' && roleOf(a).k !== 'scenery' ? iconBox(roleOf(a).k) : a.kind === 'map' && a === startRoom() ? iconBox('play') : null);
  longPress(el, () => assetMenu(a), () => fn(a)); el.addEventListener('click', e => { if (!e.detail) fn(a); }); return el;
}
function hubSheet(b) {
  const rooms = roomsOf(), things = project.assets.filter(a => a.kind === 'sprite'), sets = project.assets.filter(a => a.kind === 'tileset'), open = a => { if (a === doc) return closeSheet(); studioJump(a, a.kind === 'map' ? (['tiles', 'objects'].includes(S.tool) ? S.tool : 'objects') : ['tiles', 'objects'].includes(S.tool) ? 'pencil' : null); };
  b.append(h('div', { class: 'gNow' }, h('span', { class: 'pic' }, doc.kind === 'map' ? roomThumb(doc, 58, 54) : assetThumb(doc, 46)), h('div', { class: 't' }, h('b', {}, doc.name), h('small', {}, kindName(doc) + ' · ' + sizeText(doc))), h('button', { type: 'button', class: 'ib', 'aria-label': 'More about ' + doc.name, html: I('dots'), onclick: () => assetMenu(doc) })),
    h('div', { class: 'gRow' }, doc.kind === 'map' ? [btn('Room settings', () => openRoomSet(doc), '', 'gear'), btn('Tiles', () => studioJump(doc, 'tiles'), '', 'tiles'), btn('Things', () => studioJump(doc, 'objects'), '', 'objects')]
      : doc.kind === 'tileset' ? [btn('New ground', () => { closeSheet(); newTerrain(doc); }, '', 'plus'), btn('Size', () => { closeSheet(); resizeTileset(); }, '', 'tiles')] : [btn('Behavior', () => openBehavior(doc), '', 'gear'), ...(sceneFits(doc) ? [] : [btn('Animations', () => openMoves(doc), '', 'film')]), btn('Light', () => { closeSheet(); openLight(); }, '', 'shade'), ...(sceneFits(doc) ? [btn('Scene', () => { closeSheet(); openScene(); }, '', 'room')] : [])]));
  b.append(h('div', { class: 'gRow' }, rooms.length ? btn('Play from the start', () => openPlay('start'), 'pri', 'play') : btn('Make a room to play in', () => newRoomDialog(), 'pri', 'room'), rooms.length ? btn('Share', openShare, '', 'share') : null));
  b.append(h('h4', {}, 'Rooms'), h('div', { class: 'gCards wide' }, rooms.map(a => card(a, open)), plusCard('New room', () => newRoomDialog())));
  b.append(h('h4', {}, 'Things'), h('div', { class: 'gCards' }, things.map(a => card(a, open)), plusCard('New thing', newThing)));
  b.append(h('h4', {}, 'Tiles'), h('div', { class: 'gCards' }, sets.map(a => card(a, open)), plusCard('New tiles', newTilesDialog)));
  b.append(h('div', { class: 'gList' }, navRow('music', 'Sound and music', [songsOf().length ? `${songsOf().length} tune${songsOf().length > 1 ? 's' : ''}` : '', soundsOf().length ? `${soundsOf().length} sound${soundsOf().length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') || 'Tunes, effects, what plays when', openSounds),
    rooms.length ? navRow('goal', 'Check the game', 'Can it be won? Is everything in reach?', openCheck) : null, navRow('talk', 'Together with Claude', project.with ? 'Shared. Ask for something, see what came in' : 'Share it, ask for something, work on it together', openTogether), navRow('rules', 'Game settings', 'Title, lives, counters, rules, endings', openGame), navRow('menu', 'Files and projects', 'New, import, export, backups', openFiles)));
}
const plusCard = (label, fn) => h('button', { type: 'button', class: 'gCard plus', 'aria-label': label, onclick: fn }, h('span', { class: 'pic', html: I('plus') }), h('b', {}, label));

/* ---------- what can be done with one of them ---------- */
function assetMenu(a) {
  const users = a.kind === 'tileset' ? roomsOf().filter(m => m.tilesetId === a.id).length : usesOf(a.id);
  menu(a.name, [
    a !== doc ? { label: 'Open', fn: () => { studioJump(a); } } : null,
    isMade(a) ? { label: 'Look…', fn: () => openLook(null, null, a) } : null,
    a.kind === 'sprite' ? { label: 'Behavior…', fn: () => openBehavior(a) } : a.kind === 'map' ? { label: 'Room settings…', fn: () => openRoomSet(a) } : { label: 'Add ground…', fn: () => { closeSheet(); newTerrain(a); } },
    a.kind === 'sprite' && doc.kind === 'map' ? { label: 'Place it in ' + doc.name, fn: () => { closeSheet(); stampSource = S.objSrc = a.id; objSel = null; saveS(); setTool('objects'); toast('Tap the room to place ' + a.name); } } : null,
    { label: 'Rename…', fn: () => renameAsset(a) },
    { label: 'Duplicate', fn: () => { const c = copyAsset(a); addAsset(c, 'Duplicate ' + a.name); renderSheet(); } },
    a.kind !== 'map' && !users ? a.kind === 'tileset' ? { label: 'Treat as a thing', fn: () => treatAs(a, 'sprite', 'Treat as a thing') } : { label: 'Treat as tiles…', fn: () => asTiles(a) } : null,
    { label: 'Delete', danger: true, fn: () => { deleteAsset(a); renderSheet(); } },
  ]);
}

function treatAs(a, kind, label, tile) { assetEdit(a, () => { a.kind = kind; if (tile) a.tile = { w: tile[0], h: tile[1] }; }, label); dirty(); refreshAll(); renderSheet(); }
// A picture that was drawn tile by tile becomes ground to build rooms from.
async function asTiles(a) {
  const own = `${a.tile.w}×${a.tile.h}`, sizes = [8, 16, 24, 32, 48].filter(t => a.w % t === 0 && a.h % t === 0).map(t => `${t}×${t}`); if (!sizes.includes(own) && a.tile.w <= a.w && a.tile.h <= a.h) sizes.push(own); if (!sizes.length) sizes.push(`${a.w}×${a.h}`);
  const r = await ask('Treat as tiles', [{ key: 't', label: 'One tile is', type: 'select', value: sizes.includes(own) ? own : sizes.at(-1), options: sizes.map(s => [s, s]) }], 'OK', 'Rooms are built from them.'); if (r) treatAs(a, 'tileset', 'Treat as tiles', r.t.split('×').map(Number));
}

/* ---------- a new thing: draw it, or start from one that already works ---------- */
function newThing() { pushSheet('shelf', 'New thing', shelfSheet); }
function usePart(id) {
  const a = buildPart(id); addAssets([a]); S.objSrc = a.id; saveS(); scheduleSave(); closeSheet();
  if (doc.kind === 'map' && a.kind === 'sprite') { stampSource = a.id; objSel = null; setTool('objects'); toast('Tap the room to place ' + a.name); } else { switchAsset(a.id); setTool('pencil'); }
}
function drawThing() {
  return dialog((box, close) => {
    const st = { size: S.newSize || '16x16', k: null }, name = h('input', { type: 'text', value: '', placeholder: 'Hero, Coin, Slime…', enterkeyhint: 'done', autocomplete: 'off' }), role = h('div', { class: 'gStrip' }), w = numField(16, { min: 1, max: 1024 }), hh = numField(16, { min: 1, max: 1024 }), own = h('div', { class: 'grid2', style: 'display:none' }, field('Width', w), field('Height', hh));
    const roles = () => { const k = st.k || guessRole(name.value).k; role.innerHTML = ''; role.append(...Object.entries(ROLE_NAMES).map(([r, [n]]) => pickBtn(r === k, () => { st.k = r; roles(); }, iconBox(r), n))); }; name.oninput = roles; roles();
    const sizes = segField([['8x8', '8'], ['16x16', '16'], ['16x24', '16×24'], ['24x24', '24'], ['32x32', '32'], ['48x48', '48'], ['64x64', '64'], ['own', 'Other']], st.size, v => { st.size = v; own.style.display = v === 'own' ? '' : 'none'; }); if (st.size === 'own') own.style.display = '';
    const ok = () => { const [a, b] = st.size === 'own' ? [+w.value, +hh.value] : st.size.split('x').map(Number), s = mkAsset(clamp(a, 1, 1024), clamp(b, 1, 1024), name.value.trim() || 'Thing ' + (project.assets.filter(q => q.kind === 'sprite').length + 1)); if (st.k) s.role = { k: st.k }; S.newSize = st.size; S.objSrc = s.id; saveS(); close(s); addAsset(s); closeSheet(); setTool('pencil'); };
    box.append(h('h3', {}, 'Draw a new thing'), field('Name', name), field('Size in pixels', sizes), own, field('What is it?', role), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: ok }, 'Draw it')));
  });
}

/* ---------- tiles and rooms ---------- */
function groundThumb(style, tw = 16, seed = 1) { const g = GROUNDS[style], pal = project.palette.filter(c => A(c) === 255), px = groundPixels(tw, tw, style, nearest(fromHex(g.c[0]), pal), nearest(fromHex(g.c[1]), pal), seed); return terrainThumb({ tile: { w: tw, h: tw }, w: tw * 2, h: tw * 3 }, 0, ['###', '###'], px); }
function mkTileset(name, t, styles, view = 'side') { // tiles across: 8. Each ground takes 2 × 3 of them.
  const rows = Math.max(3, Math.ceil(styles.length / 4) * 3) + 1, a = mkAsset(8 * t, rows * t, name, 'tileset'), pal = project.palette.filter(c => A(c) === 255), px = new Uint32Array(a.w * a.h); a.tile = { w: t, h: t }; a.terrains = []; a.tileProps = {};
  styles.forEach((s, i) => { const g = GROUNDS[s], top = nearest(fromHex(g.c[0]), pal); let body = nearest(fromHex(g.c[1]), pal), hat = top; if (top === body) hat = tones(body).l; const q = groundPixels(t, t, s, hat, body, 1 + i, view === 'side'), at = (i % 4) * 2 + Math.floor(i / 4) * 3 * 8, X = (at % 8) * t, Y = Math.floor(at / 8) * t; for (let y = 0; y < t * 3; y++) for (let x = 0; x < t * 2; x++) px[(Y + y) * a.w + X + x] = q[y * t * 2 + x]; a.terrains.push({ t: at, name: s, ...(g.flow ? { flow: g.flow } : {}) }); const k = groundKind(g, view === 'side'); if (k) a.tileProps[at] = k; });
  a.layers[0].cels[0] = px; return a;
}
function newTilesDialog() {
  return dialog((box, close) => {
    const st = { t: 16, on: new Set(['Grass']) }, list = h('div', { class: 'gStrip wrap' }), draw = () => { list.innerHTML = ''; list.append(...Object.keys(GROUNDS).map(s => pickBtn(st.on.has(s), () => { if (st.on.has(s)) st.on.delete(s); else st.on.add(s); draw(); }, groundThumb(s), s))); }; draw(); const name = h('input', { type: 'text', value: project.assets.some(a => a.name === 'Ground') ? 'Tiles ' + (project.assets.filter(a => a.kind === 'tileset').length + 1) : 'Ground', enterkeyhint: 'done' });
    box.append(h('h3', {}, 'New tiles'), field('Name', name), field('Tile size', segField([[8, '8'], [16, '16'], [24, '24'], [32, '32']], 16, v => { st.t = v; })), field('Start with ground (or draw everything yourself)', list), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { const a = mkTileset(name.value.trim() || 'Tiles', +st.t, [...st.on], gameOf().view || 'side'); close(a); addAsset(a); closeSheet(); setTool('pencil'); } }, 'Create')));
  });
}
// 12 × 16 tiles is what an upright phone shows, here and in the game.
const ROOM_SIZES = { side: [['12x16', 'Screen'], ['24x16', 'Wide'], ['60x16', 'Long'], ['12x40', 'Tall']], top: [['12x16', 'Screen'], ['24x24', 'Medium'], ['40x40', 'Large']] };
function newRoomDialog(fresh = false) {
  fresh = fresh === true;
  return dialog((box, close) => {
    const sets = fresh ? [] : project.assets.filter(a => a.kind === 'tileset'), last = fresh ? null : roomsOf().at(-1), st = { view: last ? seenFrom(last) : 'side', tiles: sets.length ? (last && last.tilesetId) || sets[0].id : 'Grass', size: last ? 'same' : '12x16', cols: 20, rows: 12, long: 960, time: 'day' }, name = h('input', { type: 'text', value: fresh ? 'First room' : 'Room ' + (roomsOf().length + 1), enterkeyhint: 'done' }), more = h('div', {});
    const setPic = s => { const g = terrainsOf(s)[0]; return g ? terrainThumb(s, g.t, ['###', '###']) : assetThumb(s, 40); };
    if (last && streetLine(last) != null) { st.tiles = 'street'; st.time = timeOf(last) || 'day'; st.long = STREET_LONG.some(q => q[0] === last.w) ? last.w : 960; } const street = () => pickBtn(st.tiles === 'street', () => { st.tiles = 'street'; draw(); }, streetPic(), 'A street');
    const draw = () => { more.innerHTML = ''; if (st.tiles === 'street' && st.view !== 'side') st.tiles = sets.length ? sets[0].id : 'Grass'; const own = h('div', { class: 'grid2', style: st.size === 'own' ? '' : 'display:none' }, field('Tiles across', numField(st.cols, { min: 2, max: 256, on: v => { st.cols = v; } })), field('Tiles down', numField(st.rows, { min: 2, max: 256, on: v => { st.rows = v; } })));
      more.append(field('Seen from', segField([['side', 'The side'], ['top', 'Above']], st.view, v => { st.view = v; if (st.size !== 'same' && st.size !== 'own') st.size = '12x16'; draw(); })), field('Built from', h('div', { class: 'gStrip' }, pickBtn(false, () => { close(null); pickFile('image/*', f => importFile(f, 'room', fresh)); }, iconBox('picture'), 'A picture…'), st.view === 'side' ? street() : null, sets.filter(s => !isUnseen(s) || st.view === 'top').map(s => pickBtn(st.tiles === s.id, () => { st.tiles = s.id; draw(); }, setPic(s), s.name)), Object.keys(GROUNDS).filter(g => groundKind(GROUNDS[g], st.view === 'side') === 'solid').map(g => pickBtn(st.tiles === g, () => { st.tiles = g; draw(); }, groundThumb(g), sets.length ? 'New: ' + g : g)))),
        ...(st.tiles === 'street' ? [field('How long', segField(STREET_LONG, st.long, v => { st.long = +v; })), field('Time of day', segField(Object.entries(DAYTIMES).map(([k, [n]]) => [k, n]), st.time, v => { st.time = v; }))] : [field('Size', segField([...(last ? [['same', 'Like ' + last.name]] : []), ...ROOM_SIZES[st.view], ['own', 'Other']], st.size, v => { st.size = v; own.style.display = v === 'own' ? '' : 'none'; })), own])); }; draw();
    const ok = async () => {
      if (st.tiles === 'street') { if (fresh) { if (!await saveBeforeSwitch()) return; if (run) closePlay(); blankProject('My street', 'side'); } close(true); return newStreetRoom(name.value.trim() || 'Street', st.long, st.time, fresh); }
      const [c, r] = st.size === 'same' ? [last.cols, last.rows] : st.size === 'own' ? [st.cols, st.rows] : st.size.split('x').map(Number), had = assetById(st.tiles), t = had ? had.tile.w : last ? last.tile.w : 16; if (c * t > 4096 || r * t > 4096) return toast('Too large (max 4096 px)');
      if (fresh) { if (!await saveBeforeSwitch()) return; if (run) closePlay(); blankProject('My game', st.view); } let ts = fresh ? null : had; if (!ts) { ts = mkTileset(sets.some(s => s.name === 'Ground') ? st.tiles + ' tiles' : 'Ground', t, [...new Set([st.tiles, st.view === 'top' ? 'Path' : 'Wood', 'Water'])], st.view); const ledge = terrainsOf(ts)[1]; if (st.view === 'side' && ledge.name === 'Wood') ts.tileProps[ledge.t] = 'oneway'; project.assets.push(ts); }
      const a = mkRoom(name.value.trim() || 'Room', ts, c, r, st.view), g = terrainsOf(ts)[0], like = had && roomsOf().findLast(q => q.tilesetId === ts.id && seenFrom(q) === st.view), back = (GROUNDS[st.tiles] || {}).behind, sky = like ? roomSet(like).sky : had || !back ? '' : hex(nearest(fromHex(back[st.view === 'top' ? 1 : 0]), project.palette.filter(c => A(c) === 255))); if (sky) a.game = { ...a.game, sky }; close(a); if (fresh) { project.assets.unshift(a); project.active = a.id; doc = a; setupDoc(); scheduleSave(); } else addAssets(had ? [a] : [ts, a], a);
      closeSheet(); S.tileMode = 'paint'; S.tileIdx = g ? TERR + g.t : 0; setTool('tiles'); homeView(); toast(g ? 'Drag to paint ground · ▶ to walk on it' : 'Pick a tile below and paint the room');
    };
    box.append(h('h3', {}, 'New room'), field('Name', name), more, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: ok }, 'Create')));
  });
}
// A room that can be played at once: ground to stand on, and your player standing on it.
function mkRoom(name, ts, cols, rows, view = 'side') {
  const a = mkAsset(cols * ts.tile.w, rows * ts.tile.h, name, 'map'), g = terrainsOf(ts).find(q => ['solid', 'oneway'].includes((ts.tileProps || {})[q.t])), T = new Int16Array(cols * rows).fill(-1), solid = +Object.keys(ts.tileProps || {}).find(t => ts.tileProps[t] === 'solid'), v = g ? TERR + g.t : solid >= 0 ? solid : -1;
  if (v >= 0 && view === 'side') T.fill(v, cols * (rows - Math.max(2, Math.round(rows / 7)))); if (v >= 0 && view === 'top') for (let i = 0; i < T.length; i++) { const x = i % cols, y = (i / cols) | 0; if (!x || !y || x === cols - 1 || y === rows - 1) T[i] = v; }
  Object.assign(a, { tilesetId: ts.id, tile: { ...ts.tile }, cols, rows, tiles: T, objects: [] }); a.layers[0].name = 'Details'; if (view !== (gameOf().view || 'side')) a.game = { view };
  const hero = spritesWith('player')[0]; if (hero) { project.assets.push(a); const [x, y] = view === 'top' ? [Math.round(a.w / 2 - hero.w / 2), Math.round(a.h / 2 - hero.h / 2)] : floorSpot(a, hero); project.assets.pop(); a.objects.push({ id: nid(), src: hero.id, x, y, flip: false, back: false }); } return a;
}

/* ---------- one room ---------- */
function openRoomSet(r) { pushSheet('roomset', r.name, b => roomSheet(b, r)); }
function roomSheet(b, r) {
  if (!project.assets.includes(r)) return popSheet(); const s = roomSet(r), g = gameOf(), set = (k, v, label = 'Room settings') => { assetEdit(r, () => { const q = { ...roomSet(r) }; if (v === undefined || v === '' || v === 0) delete q[k]; else q[k] = v; if (Object.keys(q).length) r.game = q; else delete r.game; }, label); if (r === doc) req(); }, redo = (k, v) => { set(k, v); renderSheet(); }, view_ = s.view || g.view || 'side';
  b.append(field('Seen from', segField([['side', 'The side'], ['top', 'Above']], view_, v => redo('view', v === (g.view || 'side') ? undefined : v)), view_ === 'side' ? 'Gravity pulls down. Walk and jump.' : 'Walk in all directions.'));
  b.append(startRoom() === r ? h('p', { class: 'gHint' }, '▶ The game starts here.') : btn('Start the game in this room', () => { gameEdit(g => { g.start = r.id; }, 'Start room'); renderSheet(); }, 'full', 'play'));
  if (roomPieces(r).some(t => ['sky', 'city'].includes(t.A.made.by))) b.append(field('Time of day', segField(Object.entries(DAYTIMES).map(([k, [n]]) => [k, n]), timeOf(r), v => { setTime(r, v); renderSheet(); }), 'The sky, the colors and the lights in the windows. Street lamps shine when it is dark.'));
  b.append(h('h4', {}, 'Ways out'), h('p', { class: 'gHint' }, 'Walk off an edge and arrive on the opposite side of the next room. Set one, and the way back is set too.'));
  for (const [k, label, back] of [['l', 'Left edge', 'r'], ['r', 'Right edge', 'l'], ['u', 'Top edge', 'd'], ['d', 'Bottom edge', 'u']]) { const v = (s.exits || {})[k]; b.append(h('div', { class: 'gDial' }, h('span', {}, label), chip(v ? roomName(v) : 'Closed', !!v, () => menu(label + ' leads to', [{ label: 'Nowhere', fn: () => setExit(r, k, null, back) }, ...roomsOf().map(q => ({ label: (q.id === v ? '✓ ' : '') + q.name + (q === r ? ' (itself, a loop)' : ''), fn: () => setExit(r, k, q.id, back) })), { label: '+ New room here', fn: () => roomBeside(r, k, back) }])))); }
  if (view_ === 'side') b.append(field('Falling off the bottom', segField([['', 'Holes in the floor'], ['pit', 'Always a pit'], ['floor', 'Never']], s.floor || '', v => redo('floor', v)), 'By itself, a gap in the lowest row of ground is a pit.'));
  b.append(field('Color behind everything', colorPick(s.sky, v => redo('sky', v), 'By itself')));
  b.append(field('Music', songPick(s.song === '-' ? '-' : s.song || g.song || '', v => redo('song', v ? (v === g.song ? undefined : v) : g.song ? '-' : undefined), 'Silence')));
  if ((project.moods || []).length) b.append(field('Colors in this room', strip(pickBtn(!s.mood, () => redo('mood', undefined), iconBox('fill'), 'As shown'), ...(project.activeMood ? [pickBtn(s.mood === '-', () => redo('mood', '-'), iconBox('fill'), 'Base')] : []), ...project.moods.map(m => pickBtn(s.mood === m.id, () => redo('mood', m.id), iconBox('fill'), m.name)))));
  b.append(toggleRow('A scene without a player', 'For titles, stories and point-and-tap games', () => !!roomSet(r).still, v => set('still', v ? 1 : undefined)));
  b.append(h('h4', {}, 'Rules of this room')); ruleCards(b, roomRules(r));
  b.append(h('div', { class: 'row gGap' }, btn('Size…', () => { closeSheet(); if (r !== doc) switchAsset(r.id); resizeRoom(); }), btn('Rename…', () => renameAsset(r)), r !== doc ? btn('Open', () => studioJump(r, 'objects')) : null));
}
function setExit(r, k, to, back) {
  const put = (a, key, v) => assetEdit(a, () => { const q = { ...roomSet(a) }, e = { ...q.exits }; if (v) e[key] = v; else delete e[key]; if (Object.keys(e).length) q.exits = e; else delete q.exits; if (Object.keys(q).length) a.game = q; else delete a.game; }, 'Way out'), was = (roomSet(r).exits || {})[k], old = assetById(was);
  if (old && old !== r && (roomSet(old).exits || {})[back] === r.id) put(old, back, null); put(r, k, to); const t = assetById(to); if (t && t !== r && !(roomSet(t).exits || {})[back]) put(t, back, r.id); renderSheet();
}
function roomBeside(r, k, back) { // the next room, with the ground continuing at the same height
  const a = mkRoom(r.name.replace(/\s*\d*$/, '') + ' ' + (roomsOf().length + 1), tsOf(r), r.cols, r.rows, seenFrom(r)); a.objects = []; if (k === 'l' || k === 'r') { const x = k === 'r' ? r.cols - 1 : 0; for (let y = 0; y < r.rows; y++) { const v = r.tiles[y * r.cols + x]; for (let i = 0; i < r.cols; i++) a.tiles[y * r.cols + i] = v; } } const g = clone(roomSet(r)); delete g.exits; delete g.rules; if (Object.keys(g).length) a.game = g;
  together('New ' + a.name, () => { addAssets([a]); setExit(r, k, a.id, back); }); closeSheet(); switchAsset(a.id); setTool('tiles'); homeView(); toast(`${a.name} is next to ${r.name}`);
}
function colorPick(v, on, none) { const pal = project.palette.filter(c => A(c) === 255); return h('div', { class: 'swRow' }, h('button', { type: 'button', class: 'chip' + (v ? '' : ' on'), onclick: () => on(undefined) }, none), pal.map(p => { const b = h('button', { type: 'button', class: 'sw' + (v === hex(p) ? ' cur' : ''), style: `background:${css(p)}`, 'aria-label': hex(p) }); b.onclick = () => on(hex(p)); return b; })); }

/* ---------- the whole game ---------- */
function openGame() { pushSheet('game', 'Game settings', gameSheet); }
function gameSheet(b) {
  const g = gameOf(), set = (k, v) => gameEdit(g => { g[k] = v; }, 'Game settings'), redo = (k, v) => { set(k, v); renderSheet(); }, rooms = roomsOf();
  b.append(field('Title', lineField(g.title, v => set('title', v), project.name)), field('Line below it', lineField(g.sub, v => set('sub', v), 'A short sentence, or your name')));
  b.append(field('Picture on the title screen', thingPick(g.art || '', v => redo('art', v || null), [['', 'Only the title', 'close']]), 'It comes instead of the title, so draw the name into it.'), btn('Write the name as a logo', writeLogo, 'full', 'text'));
  if (rooms.length > 1) b.append(field('Starts in', roomPick((startRoom() || {}).id, v => redo('start', v))));
  b.append(field('How close', segField([['near', 'Close'], ['', 'By itself'], ['far', 'Far']], g.zoom || '', v => set('zoom', v))));
  b.append(h('div', { class: 'gDial' }, h('span', {}, 'Lives', h('small', {}, g.lives ? 'Then it is game over' : '0: as many tries as you like')), numField(g.lives || 0, { min: 0, max: 99, on: v => { const was = gameOf().lives; set('lives', v); if (!was !== !v) renderSheet(); } })), toggleRow('Show the time', 'For races', () => !!gameOf().clock, v => set('clock', v ? 1 : 0)));
  b.append(field('Words at the end', lineField(g.won, v => set('won', v), 'You did it!')), field('Words when it is lost', lineField(g.lost, v => set('lost', v), 'Game over')));
  b.append(h('h4', {}, 'Counters'), h('div', { class: 'gList' }, counters().map(v => navRowPic(counterIcon(v), v.name, v.auto ? `Counts every ${v.name} you take` : `Starts at ${v.start || 0}`, () => counterMenu(v)))), btn('New counter', async () => { await newCounter(); renderSheet(); }, 'full gGap', 'plus'));
  b.append(h('h4', {}, 'Rules of the whole game')); ruleCards(b, gameRules());
}
const navRowPic = (pic, title, sub, fn) => h('button', { type: 'button', class: 'gNav', onclick: fn }, h('i', { class: 'gIcon' }, pic), h('span', {}, h('b', {}, title), sub ? h('small', {}, sub) : null), h('em', {}, '›'));
async function counterMenu(v) {
  if (v.auto) { const a = assetById(v.id.slice(1)); return menu(v.name, [{ label: (paramsOf(a).show ?? 1) !== 0 ? 'Hide it on the screen' : 'Show it on the screen', fn: () => { roleEdit(a, r => { r.show = (paramsOf(a).show ?? 1) !== 0 ? 0 : undefined; }, 'Counter'); renderSheet(); } }, { label: 'Behavior of ' + a.name, fn: () => openBehavior(a) }]); }
  const r = await ask(v.name, [{ key: 'name', label: 'Name', value: v.name }, { key: 'start', label: 'Starts at', type: 'number', value: v.start || 0, min: -9999, max: 9999 }, { key: 'show', label: 'Show on screen', type: 'select', value: String(v.show ?? 1), options: [['1', 'Always'], ['some', 'When not 0'], ['0', 'Hidden'], ['del', 'Delete it']] }], 'Save'); if (!r) return;
  gameEdit(g => { if (r.show === 'del') { g.vars = g.vars.filter(x => x.id !== v.id); return; } const q = g.vars.find(x => x.id === v.id); if (!q) return; q.name = r.name.trim() || q.name; q.start = +r.start || 0; q.show = r.show === 'some' ? 'some' : +r.show; }, 'Counter'); renderSheet();
}
