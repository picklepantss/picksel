'use strict';
/* Picksel — Play. One tap runs the game as it stands. Pausing turns the game into an editor: tap what you see, change it,
   and go on from the same spot. */
let run = null; // the game being tried: {api, pack, opts, hidden, sel, test}
const inGame = () => !!run && !run.hidden;

// The room in which an asset can be seen in action.
function roomFor(a) {
  if (a.kind === 'map') return a;
  const used = roomsOf().filter(r => r.tilesetId === a.id || (r.objects || []).some(o => o.src === a.id)); return used.find(r => r.id === lastRoomId) || used[0] || null;
}
/* how: '' go on where you were, or try what is on screen · 'room' this room afresh · 'here' this room, from the middle of the view · 'start' the whole game, title and all */
async function openPlay(how = '') {
  if (stroke) return; if (live) commitLive(); commitFloat(); stopPlay();
  if (run && run.hidden && !how) return resumePlay();
  let opts = {}, test = null;
  if (how !== 'start') {
    let room = roomFor(doc);
    if (!room && doc.kind === 'sprite') { if (doc.w >= 160 && doc.h >= 80 && roleOf(doc).k === 'scenery') return makeStage(); test = testRoom(doc); room = test.room; opts.extra = test.extra; }
    if (!room && doc.kind === 'tileset') { toast('Paint a room with these tiles to play it'); return newRoomDialog(); }
    opts.room = room; if (how === 'here' && doc === room) { const r = stageRect(); opts.at = [Math.round((r.width / 2 - view.ox) / view.zoom) - 6, Math.round((r.height / 2 - view.oy) / view.zoom) - 6]; }
  } else if (!roomsOf().length) return toast('Make a room first');
  let pack; try { pack = buildPack(opts); } catch (e) { console.error(e); return toast(e.message || 'Could not start the game'); }
  closePlay(); closeSheet(); closeFlyout();
  run = { pack, opts, test, hidden: false, sel: null };
  run.api = PK.mount(pack, { synth: pickselSynth, title: how === 'start', exit: 'Edit', onExit: closePlay, onPause: pausePanel, onResume: resumePlay, onPick() {} });
  run.api.root.style.zIndex = 18; updPlayBtn(); hush();
}
function repack() { // the project changed: carry the running game over to it
  if (!run) return; if (!run.test && !startRoom()) { closePlay(); toast('There is no room left to play'); return; } const o = { ...run.opts }; if (o.room && !run.test) o.room = assetById(o.room.id) || startRoom();
  try { run.pack = buildPack(o); run.api.swap(run.pack); } catch (e) { console.error(e); toast(e.message || 'Could not update the game'); }
}
function resumePlay() {
  if (!run) return openPlay(); if (stroke) return; if (live) commitLive(); commitFloat(); closeSheet();
  run.hidden = false; hush(); run.api.root.style.display = ''; run.api.layout(); repack(); if (!run) return; run.api.sound.unlock(); run.api.sound.pause(false); run.api.pause(false); run.api.root.focus({ preventScroll: true }); updPlayBtn();
}
function hidePlay() { if (!run) return; const el = $('pkEdit'); if (el) el.remove(); run.hidden = true; run.sel = null; run.api.root.style.display = 'none'; run.api.sound.pause(true); updPlayBtn(); }
function closePlay() { if (!run) return; const r = run; run = null; const el = $('pkEdit'); if (el) el.remove(); r.api.close(); updPlayBtn(); updTop(); req(); }
function updPlayBtn() { const b = $('bGame'); if (!b) return; const back = !!run && run.hidden; b.classList.toggle('go', back); b.setAttribute('aria-label', back ? 'Back to the game' : 'Play'); }
function playMenu() {
  const room = roomFor(doc); menu('Play', [
    run && run.hidden ? { label: 'Go on where you were', fn: resumePlay } : null, room ? { label: doc === room ? 'Play this room' : 'Play ' + room.name, fn: () => openPlay('room') } : doc.kind === 'sprite' ? { label: 'Try ' + doc.name + ' in a test room', fn: () => openPlay('room') } : null,
    doc.kind === 'map' && !roomSet(doc).still ? { label: 'Play from the middle of the screen', fn: () => openPlay('here') } : null, roomsOf().length ? { label: 'Play the whole game', fn: () => openPlay('start') } : null]);
}
// The browser's back swipe steps out of what is open, one layer at a time.
function backHook() {
  if (!inGame()) return false; if (run.api.mode === 'play' && !run.api.paused) run.api.pause(true); else closePlay(); return true;
}

/* ---------- a paused game is an editor ---------- */
function pausePanel(v) {
  const old = $('pkEdit'); if (old) old.remove(); if (!run) return; run.sel = null; if (run.api) run.api.mark(null); if (!v) { closeSheet(); return; }
  const view_ = ownTouch(h('div', { class: 'peView' })), card = h('div', { class: 'peCard' }), el = h('div', { id: 'pkEdit' }, view_, h('div', { class: 'peBar' },
    h('div', { class: 'peTop' }, btn('Resume', resumePlay, 'pri', 'play'), h('button', { class: 'btn', title: 'Start the room again', 'aria-label': 'Start again', onclick: () => { const o = run.opts, t = run.test; closePlay(); if (t) openPlay('room'); else if (o.room) { if (roomFor(doc) !== o.room) switchAsset(o.room.id); openPlay('room'); } else openPlay('start'); }, html: I('restart') }), run.undo = h('button', { class: 'btn', title: 'Undo', 'aria-label': 'Undo', onclick: () => { const s = run.sel, id = s && s.ent && s.ent.id; undo(); repack(); if (!run) return; const e = id && run.api.world.ents.find(x => x.id === id); select(e ? { ent: e } : s && s.tile != null ? s : null); }, html: I('undo') }), h('span', { style: 'flex:1' }), btn('Stop', () => leaveGame(() => { const r = hereRoom(); if (r) studioJump(r, 'objects'); }, true), 'peStop', 'close')), card)); el.querySelector('.peStop').setAttribute('aria-label', 'Stop');
  document.body.append(el); run.card = card; peCard(); peRoom(); let d = null;
  const at = e => { const r = run.api.root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // The finger moves what it touches. What is chosen may lie under something else; what fills the screen has to be chosen first. Everything else moves the view.
  const size = e => { const b = run.api.where(e); return b.w * b.h; }, vast = e => { const b = run.api.where(e); return b.w > view_.clientWidth * .6 || b.h > view_.clientHeight * .6; };
  view_.addEventListener('pointerdown', e => {
    e.preventDefault(); if (d) return; try { view_.setPointerCapture(e.pointerId); } catch {} const [x, y] = at(e), a = run.api, hit = a.pick(x, y, 10), was = run.sel && run.sel.ent, held_ = was && inBox(a.where(was), x, y) && (hit ? size(was) <= size(hit) * 4 : !vast(was)), ent = held_ ? was : hit && (hit === was || !vast(hit)) ? hit : null;
    d = { id: e.pointerId, x, y, hit, ent, moved: false, X: ent && ent.x, Y: ent && ent.y }; if (hit && (ent || !vast(hit))) a.mark(hit.id);
  });
  view_.addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId) return; const [x, y] = at(e), a = run.api; if (!d.moved) { if (Math.hypot(x - d.x, y - d.y) < 7) return; d.moved = true; d.from = a.point(x, y); d.lx = x; d.ly = y; if (d.ent && objOf(d.ent) == null && d.ent !== a.world.hero) d.ent = null; if (d.ent) a.mark(d.ent.id); else remark(); }
    if (!d.ent) { a.look(x - d.lx, y - d.ly); d.lx = x; d.ly = y; return; } const [X, Y] = a.point(x, y); d.ent.x = d.X + Math.round(X - d.from[0]); d.ent.y = d.Y + Math.round(Y - d.from[1]);
  });
  const up = e => {
    if (!d || d.id !== e.pointerId) return; const q = d; d = null; const w = run.api.world; if (e.type === 'pointercancel') { if (q.ent) { q.ent.x = q.X; q.ent.y = q.Y; } remark(); return; }
    if (q.ent && q.moved) { const dx = q.ent.x - q.X, dy = q.ent.y - q.Y; if (!dx && !dy) return; if (q.ent === w.hero) { w.unstick(q.ent); q.ent.vx = q.ent.vy = 0; q.ent.safe = [q.ent.x, q.ent.y]; select({ ent: q.ent }); return; } const id = q.ent.id, W = run.pack.sprites[q.ent.s].w, drop = o => { o.x = q.ent.x - (o.flip ? W - q.ent.bx - q.ent.w : q.ent.bx); o.y = q.ent.y - q.ent.by; const A_ = assetById(o.src), y = A_ && standAt(run.test ? run.test.room : hereRoom(), A_, o.x, o.y, o.id); if (y != null) o.y = y; }; // it may have walked off since the start: where you drop it is where it begins
      if (run.test) { const o = run.test.room.objects.find(o => o.id === id); if (o) drop(o); } else objChange(hereRoom(), id, drop, 'Move ' + (assetById(objOf(q.ent).src) || { name: 'object' }).name); repack(); const again = run.api.world.ents.find(x => x.id === id); select(again ? { ent: again } : null); return; }
    if (!q.moved && q.hit) { select({ ent: q.hit }); return; }
    if (!q.moved) { const [X, Y] = run.api.point(q.x, q.y), r = hereRoom(), cx = Math.floor(X / r.tile.w), cy = Math.floor(Y / r.tile.h), t = cx >= 0 && cy >= 0 && cx < r.cols && cy < r.rows ? r.tiles[cy * r.cols + cx] : -1; select(t >= 0 && !run.test ? { tile: t, cx, cy } : null); }
  };
  view_.addEventListener('pointerup', up); view_.addEventListener('pointercancel', up);
}
const inBox = (b, x, y) => x >= b.x - 8 && y >= b.y - 8 && x < b.x + b.w + 8 && y < b.y + b.h + 8;
const hereRoom = () => { const id = run.api.world.R.id; return run.test && run.test.room.id === id ? run.test.room : assetById(id); };
const objOf = e => { const r = hereRoom(); return r && (r.objects || []).find(o => o.id === e.id) || null; };
// Undo keeps its place, so nothing jumps under the finger after the first change.
function peUndo() { if (!run || !run.undo || run.from == null) return; run.undo.hidden = !!run.test; run.undo.disabled = H.cur === run.from || !canUndo(); }
function select(s) { run.sel = s; remark(); peCard(); peRoom(); }
const remark = () => { const s = run.sel; run.api.mark(s && s.ent ? s.ent.id : null, s && s.tile != null ? [s.cx, s.cy] : null); };
addEventListener('resize', () => requestAnimationFrame(() => { if (run && !run.hidden && run.api && run.api.paused) peRoom(); }));
// The page at the edge covers some of the game: what it is about, or else the player, moves out from under it.
function peRoom() {
  const el = document.querySelector('.peBar'), a = run && run.api; if (!el || !a || !a.world.R) return; const r = el.getBoundingClientRect(), g = a.root.getBoundingClientRect(), v = a.view, beside = r.height > v.H * .8 && r.width < v.W * .8, s = run.sel, T = a.world.R, k = a.scale;
  const [x, y] = a.point(0, 0), e = s && s.tile == null ? s.ent : a.world.hero, b = s && s.tile != null ? { x: (s.cx * T.tw - x) * k, y: (s.cy * T.th - y) * k, w: T.tw * k, h: T.th * k } : e && e.s >= 0 ? a.where(e) : null; a.cover(beside ? Math.max(0, g.right - r.left) : 0, beside ? 0 : Math.max(0, g.top + v.areaH - r.top), b);
}
function leaveGame(fn, stop) { if (stop && run.test) { closePlay(); return; } hidePlay(); fn(); if (!stop) toast('Tap ▶ to go on from the same spot'); }
function peCard() {
  const c = run.card, s = run.sel; if (!c) return; c.innerHTML = ''; if (run.from == null) run.from = H.cur; peUndo(); const head = (pic, name, sub) => h('div', { class: 'peHead' }, h('div', { class: 'peThumb' }, pic), h('div', { class: 't' }, name, h('small', {}, sub))), row = (...k) => h('div', { class: 'peRow' }, ...k);
  if (!s) {
    c.append(h('p', { class: 'peHint' }, 'Tap anything to change it, drag it to move it. Drag anywhere else to look around.'), row(run.test ? btn('Keep this room', keepTest, 'pri', 'plus') : btn('Edit room', () => leaveGame(() => studioJump(hereRoom(), 'tiles')), '', 'room'), btn('Game', () => openHub(), '', 'gear'), btn('Sound ' + (run.api.sound.sfx ? 'on' : 'off'), () => { const v = !run.api.sound.sfx; run.api.sound.set('sfx', v); run.api.sound.set('music', v); peCard(); }, '', 'sound')));
    return;
  }
  if (s.tile != null) {
    const ts = tsOf(hereRoom()), src = composite(0, { float: false }, ts), base = tileBase(ts, s.tile), { c: pic } = tileCanvas(ts, base, src); pic.style.cssText = 'width:36px;height:36px';
    c.append(head(pic, 'Tile ' + (base + 1), ts.name + ' · changes everywhere'), h('div', { class: 'six' }, segField(COLL.map((k, i) => [k || '', COLL_NAMES[i]]), (ts.tileProps || {})[base] || '', v => { setCollision(ts, base, v || null); repack(); })), row(btn('Edit tile', () => leaveGame(() => editTile(ts, base)), 'pri', 'pencil'), btn('Edit room', () => leaveGame(() => studioJump(hereRoom(), 'tiles')), '', 'room')));
    return;
  }
  const e = s.ent, sp = run.pack.sprites[e.s], w = run.api.world, a = sp && assetById(sp.id), hero = e === w.hero, o = objOf(e);
  if (!sp || (!a && sp.id !== 'bot')) { c.append(h('p', { class: 'peHint' }, 'This is painted straight onto the room.'), row(btn('Edit room', () => leaveGame(() => studioJump(hereRoom(), 'pencil')), '', 'room'))); return; }
  if (!a) { c.append(head(thumbOf(sp), 'Bot', 'Stands in until you have a player'), row(btn('Draw your player', () => leaveGame(() => newPlayer()), 'pri', 'pencil'), btn('Start here', () => startHere(), '', 'check'))); return; }
  c.append(head(assetThumb(a, 38), a.name, roleName(paramsOf(a, o).k) + (o && o.p ? ' · this one is special' : '')),
    row(btn('Edit art', () => { const f = w.frame(e); leaveGame(() => { studioJump(a, 'pencil'); if (f < a.frames.length) { cur.frame = f; refreshAll(); } }); }, 'pri', 'pencil'), btn('Behavior', () => openBehavior(a, run.test ? null : hereRoom(), o && o.id), '', 'gear'), hero ? btn('Start here', startHere, '', 'check') : o && !run.test ? btn('Delete', () => { const r = hereRoom(); const before = cloneObjs(r.objects); r.objects = r.objects.filter(x => x.id !== o.id); pushUndo({ type: 'objs', aid: r.id, before, after: cloneObjs(r.objects) }, 'Delete ' + a.name); if (doc === r) dirty(); scheduleSave(); select(null); repack(); }, 'dan', 'trash') : null));
}
const thumbOf = sp => { const q = PK.picture(run.pack, sp), c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h; c.getContext('2d').drawImage(q, 0, 0); c.style.cssText = `width:${sp.w * 2}px;height:${sp.h * 2}px`; return c; };
// The spot where the player stands now becomes where the room begins.
function startHere() {
  const w = run.api.world, e = w.hero, r = hereRoom(), sp = run.pack.sprites[e.s], [x, y] = w.at(e), a = assetById(sp.id); if (run.test) return toast('Keep the room first'); const old = (r.objects || []).find(o => paramsOf(assetById(o.src) || {}, o).k === 'player');
  if (!a) return toast('Draw your player first'); const before = cloneObjs(r.objects); if (old) { old.x = x; old.y = y; } else objsOf(r).push({ id: nid(), src: a.id, x, y, flip: !!e.flip, back: false });
  pushUndo({ type: 'objs', aid: r.id, before, after: cloneObjs(r.objects) }, 'Start here'); if (doc === r) dirty(); scheduleSave(); repack(); toast('The room starts here now');
}

/* ---------- a sprite that is in no room yet gets one ---------- */
function testRoom(a) {
  const big = Math.max(a.w, a.h), t = big <= 26 ? 16 : big <= 52 ? 24 : big <= 100 ? 32 : 64, cols = 26, rows = 11, pal = project.palette.filter(c => A(c) === 255).sort((x, y) => luma(x) - luma(y)), pick = q => pal.length > 2 ? pal[Math.floor((pal.length - 1) * q)] : fromHex(q < .2 ? '262b3a' : q < .45 ? '4b5570' : 'a9b4cc');
  const kit = mkAsset(t * 3, t, 'Test blocks', 'tileset'); kit.tile = { w: t, h: t }; kit.tileProps = { 0: 'solid', 1: 'solid', 2: 'oneway' }; const px = new Uint32Array(t * 3 * t), dot = (x, y, c) => { px[y * t * 3 + x] = c; }, lo = pick(.12), mid = pick(.38), hi = pick(.75);
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) { dot(x, y, y < t / 8 ? hi : y < t / 4 ? mid : (x + y * 3) % (t / 2) === 0 ? mid : lo); dot(t + x, y, (x * 3 + y) % (t / 2) === 0 ? mid : lo); if (y < t / 4) dot(t * 2 + x, y, y < t / 8 ? hi : mid); }
  kit.layers[0].cels[0] = px; const room = mkAsset(cols * t, rows * t, a.name + ' room', 'map'), T = new Int16Array(cols * rows).fill(-1), set = (x, y, n, v) => { for (let i = 0; i < n; i++) T[y * cols + x + i] = v; };
  set(0, rows - 2, cols, 0); set(0, rows - 1, cols, 1); set(8, rows - 5, 4, 2); set(15, rows - 3, 2, 0); set(15, rows - 2, 2, 1); set(19, rows - 6, 4, 2); Object.assign(room, { tilesetId: kit.id, tile: { w: t, h: t }, cols, rows, tiles: T, objects: [] });
  const foot = t * (rows - 2), k = paramsOf(a).k, put = (x, y) => room.objects.push({ id: nid(), src: a.id, x: Math.round(x - a.w / 2), y: Math.round(y - a.h), flip: false, back: false });
  if (k === 'player') put(t * 2.5, foot); else if (k === 'pickup') { put(t * 7.5, foot - t * .5); put(t * 10, foot - t * 3.5); put(t * 21, foot - t * 4.5); } else put(t * 12.5, foot); return { room, extra: [room, kit], main: a };
}
function keepTest() {
  const { room, extra } = run.test, ts = extra[1]; closePlay(); addAssets([ts, room], room); homeView(); setTool('tiles'); toast('Room added to your project');
}
function newPlayer() {
  const r = roomsOf().find(r => r === doc) || startRoom(), t = r ? r.tile.h : 16, a = mkAsset(16, clamp(Math.round(t * 1.25), 16, 48), 'Hero'); a.role = { k: 'player' }; const b = botSprite(), src = b.layers[0].cels[0], c = new Uint32Array(a.w * a.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (src[y * b.w + x]) c[(a.h - b.h + y) * a.w + x + 2] = src[y * b.w + x]; a.layers[0].name = 'Tracing'; a.layers[0].opacity = 90; a.layers[0].cels[0] = c; a.layers.push(mkLayer('Hero', 1)); addAsset(a); setTool('pencil'); toast('Draw over the bot. It fades out as you go: hide its layer when done.');
}
// A sheet that was open over a paused game has closed: show the game as it is now, with the same thing still chosen.
function sheetGone() {
  if (!inGame() || !run.api.paused) return; const id = run.sel && run.sel.ent && run.sel.ent.id, tile = run.sel && run.sel.tile != null ? run.sel : null; repack(); if (!run) return; const e = id && run.api.world.ents.find(x => x.id === id); select(e ? { ent: e } : tile);
}
