'use strict';
/* Picksel — Check: can this game be won, and can the player get to everything in it?
   Reach (reach.js) does the walking in a worker. Here is what it looks like: shade over the parts of a room where the player never gets, and one page that says
   how the game ends and what is worth a look, each line one tap away from the place itself. */

const RE = pickselReach(PK);
// The walking needs no pictures, except where a tree is only as wide as its trunk.
const walkPack = p => ({ ...p, songs: [], sounds: [], pals: [], tilesets: p.tilesets.map(t => ({ props: t.props, cols: t.cols, n: t.n })), sprites: p.sprites.map(s => (s.role || {}).solid || p.rooms.some(r => r.objs.some(o => o.p && o.p.solid && p.sprites[o.s] === s)) ? s : { ...s, px: null }) });
let scoutCode = '';
function scoutRun(pack, opt, on) { // on(result, done, late) again and again until done. Returns how to stop it.
  let dead = false, w = null; const stop = () => { dead = true; if (w) w.terminate(); w = null; }, tell = (r, done, late) => { if (!dead) on(r, done, late); };
  const here = () => { const s = RE.scout(pack, opt); let shown = now(); const go = () => { if (dead) return; const done = s.run(6); if (done || now() - shown > 200) { shown = now(); tell(s.result(), done, s.late); } if (!done) setTimeout(go, 10); }; go(); };
  try {
    if (!scoutCode) scoutCode = URL.createObjectURL(new Blob([`const PK=(${pickselEngine})(),RE=(${pickselReach})(PK);onmessage=e=>{const s=RE.scout(e.data.pack,e.data.opt),go=()=>{const done=s.run(120);postMessage([s.result(),done,s.late]);if(!done)setTimeout(go,0)};go()}`], { type: 'text/javascript' }));
    w = new Worker(scoutCode); w.onmessage = e => { tell(...e.data); if (e.data[1]) stop(); }; w.onerror = e => { e.preventDefault(); if (w) w.terminate(); w = null; if (!dead) here(); }; w.postMessage({ pack, opt });
  } catch { w = null; here(); }
  return stop;
}

/* ---------- in the room: bright is where the player can be ---------- */
const reach = { key: '', room: '', pic: null, missing: [], timer: 0, stop: null, n: -1, powers: false, tell: false, busy: false };
function toggleReach() { S.showReach = !S.showReach; saveS(); reach.key = ''; reach.tell = S.showReach; reach.n = -1; if (!S.showReach) { clearTimeout(reach.timer); if (reach.stop) reach.stop(); reach.pic = null; } buildOpts(); req(); }
function startReach() {
  const r = doc; if (r.kind !== 'map') return; if (reach.stop) reach.stop(); let pack, i; try { pack = buildPack(); i = pack.rooms.findIndex(q => q.id === r.id); if (i < 0) { pack = buildPack({ room: r }); i = 0; } } catch { return; }
  const got = RE.powers(pack), had = reach.powers; reach.powers = !!(got.jumps || got.wall || got.dash); if (had !== reach.powers) buildOpts(); reach.busy = true;
  reach.stop = scoutRun(walkPack(pack), { only: [i], whole: true, bare: !!S.reachBare }, (res, done, late) => {
    const q = res[i]; if (!q || doc !== r || !S.showReach) return; if (!done && reach.room === r.id && reach.pic && !reach.first) return; // while building, the old picture stays until the new one is finished
    reach.first = !done; reach.room = r.id; reach.pic = reachPicture(q, r); reach.missing = done && !late ? q.missing : []; reach.busy = !done; req(); if (!done) return;
    const n = reach.missing.length; if (reach.tell || (reach.n >= 0 && n !== reach.n)) toast(late ? 'This is a very large room, so not everything could be tried' : !q.alive ? 'Nobody to walk here yet: place a player' : !n ? 'Everything is in reach' : n === 1 ? thingName(r, reach.missing[0]) + ' is out of reach' : n + ' things are out of reach'); reach.tell = false; reach.n = n;
  });
}
function reachPicture(q, r) { // one point per half tile: open places nobody gets to are in the shade, with a line where the light ends
  const c = document.createElement('canvas'), x = c.getContext('2d'), ts = tsOf(r), props = (ts && ts.tileProps) || {}, dark = new Uint8Array(q.cols * q.rows), rim = new Path2D(); c.width = q.cols; c.height = q.rows; const d = x.createImageData(q.cols, q.rows);
  const solid = (X, Y) => { const cx = Math.floor((X + .5) * q.cell / r.tile.w), cy = Math.floor((Y + .5) * q.cell / r.tile.h); if (cx >= r.cols || cy >= r.rows || !ts) return false; const t = tileBase(ts, r.tiles[cy * r.cols + cx]); return t >= 0 && props[t] === 'solid'; };
  for (let y = 0, k = 0; y < q.rows; y++) for (let x = 0; x < q.cols; x++, k++) if (!q.map[k] && !solid(x, y)) { dark[k] = 1; d.data[k * 4 + 3] = 118; }
  const line = (a, b, x0, y0, x1, y1) => { if (dark[a] !== dark[b] && (q.map[a] || q.map[b])) { rim.moveTo(x0, y0); rim.lineTo(x1, y1); } };
  for (let y = 0, k = 0; y < q.rows; y++) for (let x = 0; x < q.cols; x++, k++) { if (x) line(k - 1, k, x, y, x, y + 1); if (y) line(k - q.cols, k, x, y, x + 1, y); }
  x.putImageData(d, 0, 0); return { c, rim, cell: q.cell };
}
function drawReach(ctx) {
  if (!S.showReach || doc.kind !== 'map' || !['tiles', 'objects'].includes(S.tool) || roomSet(doc).still) return;
  const key = doc.id + ':' + docVer + ':' + (H ? H.cur : 0) + ':' + !!S.reachBare; if (key !== reach.key && !stroke) { if (reach.room !== doc.id) { reach.pic = null; reach.n = -1; } reach.key = key; clearTimeout(reach.timer); reach.timer = setTimeout(startReach, reach.pic ? 260 : 20); }
  if (!reach.pic || reach.room !== doc.id) return; const z = view.zoom, { c, rim, cell } = reach.pic;
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.beginPath(); ctx.rect(view.ox, view.oy, doc.w * z, doc.h * z); ctx.clip(); ctx.drawImage(c, view.ox, view.oy, c.width * cell * z, c.height * cell * z); ctx.translate(view.ox, view.oy); ctx.scale(cell * z, cell * z); ctx.lineWidth = 1.5 / (cell * z); ctx.lineCap = 'square'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(rim); ctx.restore();
  for (const id of reach.missing) { const o = (doc.objects || []).find(o => o.id === id), a = o && objSrc(o); if (!a) continue; const X = view.ox + o.x * z, Y = view.oy + o.y * z, W = a.w * z, q = 9; ctx.save(); ctx.strokeStyle = '#ff5a6e'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(X - 2, Y - 2, W + 4, a.h * z + 4); ctx.setLineDash([]); ctx.fillStyle = '#ff5a6e'; ctx.beginPath(); ctx.arc(X + W + 2, Y - 2, q, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(X + W + 1, Y - 7, 2.5, 6); ctx.fillRect(X + W + 1, Y + .5, 2.5, 2.5); ctx.restore(); }
}
const reachChips = () => [chip('Reach', S.showReach, toggleReach, 'player', 'Shows where the player can get to'), S.showReach && reach.powers ? chip('With found powers', !S.reachBare, () => { S.reachBare = !S.reachBare; saveS(); reach.tell = true; buildOpts(); req(); }, null, 'As if every power in the game had been found') : null].filter(Boolean);

/* ---------- the whole game on one page ---------- */
const checked = { key: '', res: null, pack: null, done: false, late: false, stop: null, err: '' };
const gameKey = () => project.id + ':' + (H ? H.cur : 0) + ':' + docVer;
function openCheck() { pushSheet('check', 'Check the game', checkSheet); }
function startCheck() {
  if (checked.stop) checked.stop(); Object.assign(checked, { key: gameKey(), res: null, pack: null, done: false, late: false, stop: null, err: '' });
  try { checked.pack = buildPack(); } catch (e) { checked.err = e.message; checked.done = true; return; }
  checked.stop = scoutRun(walkPack(checked.pack), {}, (res, done, late) => { checked.res = res; checked.late = late; if (done) { checked.done = true; if (sheetName === 'check') renderSheet(); } });
}
function showThing(room, id) { // go there, with the thing in the middle and chosen
  if (inGame()) hidePlay(); closeSheet(); if (doc !== room) switchAsset(room.id); setTool('objects'); stampSource = null; const o = (room.objects || []).find(o => o.id === id), a = o && objSrc(o); if (o && a) { objSel = o.id; lookAt(o.x + a.w / 2, o.y + a.h / 2); } buildOpts(); buildPalette(); req();
}
function lookAt(x, y) { view.ox = Math.round(stage.clientWidth / 2 - x * view.zoom); view.oy = Math.round(stage.clientHeight / 2 - y * view.zoom); req(); }

// What keeps a rule from ever happening, or ''.
function ruleDead(r) {
  const on = r.on || {}, gone = id => !counters().some(v => v.id === id);
  return on.e === 'count' && gone(on.v) ? 'waits for a counter that is gone' : on.e === 'meet' && !(on.s && assetById(on.s)) ? 'does not know what to touch' : (r.if || []).some(c => c.c === 'var' && gone(c.v)) ? 'asks for a counter that is gone' : '';
}
// What a rule still needs before it can do its work, or ''.
function ruleHole(r) {
  const dead = ruleDead(r), bad = id => !id || !assetById(id), acts = l => { for (const a of l || []) { const q = actHole(a); if (q) return q; if (a.o) for (const o of a.o) { const q = acts(o.do); if (q) return q; } } return ''; };
  const actHole = a => ({ say: () => !String(a.t || '').trim() && 'has nothing to say yet', ask: () => !String(a.t || '').trim() ? 'asks nothing yet' : (a.o || []).some(o => o.v && !counters().some(v => v.id === o.v)) && 'has an answer that costs something that is gone', go: () => bad(a.r) && 'does not know which room to go to', make: () => bad(a.s) && 'does not know what should appear', look: () => bad(a.s) && 'does not know what to turn into', add: () => !counters().some(v => v.id === a.v) && 'counts nothing', set: () => !counters().some(v => v.id === a.v) && 'counts nothing', show: () => gone(a) && 'brings in something that is gone', hide: () => gone(a) && 'takes away something that is gone', anim: () => !a.t && 'does not know which animation to play' }[a.a] || (() => ''))() || '';
  const gone = a => a.who && a.who !== 'me' && a.who !== 'hero' && !assetById(a.who);
  if (dead) return dead; if (!(r.do || []).length && !(r.el || []).length) return 'does nothing yet'; return acts(r.do) || acts(r.el);
}
const allActs = (rules, f) => { const go = l => (l || []).forEach(a => { f(a); if (a.o) a.o.forEach(o => go(o.do)); }); (rules || []).forEach(r => { go(r.do); go(r.el); }); };

/* Reads the project and what the walk found. → { ends: [{ text, ok, why, show }], notes: [{ bad, text, sub, pic, show }] } */
function gameNotes({ pack, res, late }) {
  const notes = [], ends = [], note = (bad, text, sub, pic, show) => notes.push({ bad, text, sub, pic, show }), rooms = pack.rooms.map((r, i) => ({ a: assetById(r.id), r: res && res[i] })).filter(q => q.a && q.r), found = (q, id) => q.r.found.includes(id), here = q => q.a.name;
  const things = rooms.flatMap(q => thingsIn(q.a).map(({ o, a }) => ({ q, o, a, p: paramsOf(a, o), name: thingName(q.a, o.id), rules: [...(a.rules || []), ...(o.r || [])] }))), all = [[gameOf().rules || [], null], ...rooms.map(q => [roomSet(q.a).rules || [], q]), ...things.map(t => [t.rules, t.q, t])], go = t => () => showThing(t.q.a, t.o.id);
  // how much of everything there is to find
  const supply = {}, more = new Set(); for (const t of things) if (t.p.k === 'pickup' && (t.p.gives || 'count') === 'count' && found(t.q, t.o.id)) { const id = typeof t.p.v === 'string' && t.p.v ? t.p.v : '#' + t.a.id; supply[id] = (supply[id] || 0) + (t.p.n || 1); if (t.p.back) more.add(id); } for (const [rules] of all) allActs(rules, a => { if ((a.a === 'add' && (a.n ?? 1) > 0) || (a.a === 'set' && a.n > 0)) more.add(a.v); });
  const lacks = p => { if (late || typeof p.v !== 'string' || !p.v || p.ch || more.has(p.v)) return ''; // too large to walk through: then no sums either
    const n = p.n ?? 1, have = (supply[p.v] || 0) + ((counters().find(c => c.id === p.v) || {}).start || 0); return n > have || (!n && !have) ? `Needs ${n || 1} ${counterName(p.v)}, but only ${have} can be found` : ''; };
  // endings
  for (const t of things) if (t.p.k === 'goal') { const why = !found(t.q, t.o.id) ? late ? 'I did not find the way there' : 'It is out of reach' : lacks(t.p); ends.push({ text: `Reach the ${t.name} in ${here(t.q)}` + (typeof t.p.v === 'string' && t.p.v ? ` with ${t.p.n === 0 ? 'every' : t.p.n ?? 1} ${counterName(t.p.v)}` : ''), ok: !why, why, show: go(t), pic: t.a }); }
  // a counter has to climb to its number: it has to exist, begin below it, and find enough on the way
  const climbs = on => { const start = (counters().find(c => c.id === on.v) || {}).start || 0; return more.has(on.v) ? '' : start >= (on.n ?? 1) ? `${counterName(on.v)} starts at ${start} already` : lacks(on); };
  for (const [rules, q, t] of all) for (const r of rules) {
    const wins = l => { let y = false; allActs([{ do: l }], a => { if (a.a === 'win') y = true; }); return y; }; if (!wins(r.do) && !wins(r.el)) continue; const own = t ? { who: 'thing', self: t.a, room: t.q.a } : { who: 'room' }, on = r.on || {}, asks = wins(r.el) ? [] : r.if || [], dead = ruleDead({ on, if: asks });
    const why = t && ['touch', 'use', 'gone', 'hit'].includes((r.on || {}).e) && ['pickup', 'goal', 'door', 'check', 'switch', 'talk', 'zone'].includes(t.p.k) && !found(t.q, t.o.id) ? 'It is out of reach' : dead ? 'This rule ' + dead : on.e === 'count' && climbs(on) || asks.map(c => c.c === 'var' && c.op !== '<' && (c.n ?? 1) > 0 ? lacks(c) : '').find(Boolean) || '';
    ends.push({ text: `${t ? t.name + ': w' : q ? here(q) + ': w' : 'W'}hen ${eventText(r.on || {}, own)}`, ok: !why, why, show: t ? go(t) : q ? () => openRoomSet(q.a) : openGame, pic: t ? t.a : null });
  }
  const w = PK.world(pack, { seed: 1 }); if (!ends.length && w.collect) { const left = things.filter(t => t.p.k === 'pickup' && (t.p.gives || 'count') === 'count' && !t.p.back && !w.asked[pack.vars.findIndex(v => v.id === (t.p.v || '#' + t.a.id))]), far = left.filter(t => !found(t.q, t.o.id)); ends.push({ text: `Collect ${left.length > 1 ? 'all ' + left.length : 'the ' + (left[0] || {}).name}${left.length > 1 ? ' ' + [...new Set(left.map(t => t.a.name))].join(', ') : ''}`, ok: !far.length, why: far.length ? (far.length === 1 ? far[0].name + ' is' : far.length + ' are') + ' out of reach' : '', show: far.length ? go(far[0]) : left.length ? go(left[0]) : null, pic: left.length ? left[0].a : null }); }
  // things that cannot do their work
  const out = t => t.o.x + t.a.w <= 0 || t.o.y + t.a.h <= 0 || t.o.x >= t.q.a.w || t.o.y >= t.q.a.h;
  for (const t of things) {
    const where = 'in ' + here(t.q), p = t.p; if (p.k === 'door' && (!p.to || !assetById(p.to)) && !t.rules.some(r => (r.on || {}).e === 'use' || (r.on || {}).e === 'touch')) note(true, `${t.name} leads nowhere`, `${where} · choose its room in Behavior`, t.a, () => { showThing(t.q.a, t.o.id); openBehavior(t.a, t.q.a, t.o.id); });
    if ((p.k === 'door' || (p.k === 'block' && p.does === 'gate')) && lacks(p)) note(true, `${t.name} never opens`, `${where} · ${lacks(p).replace(/^N/, 'n')}`, t.a, go(t));
    if (p.k === 'block' && p.does === 'gate' && !p.ch && !(typeof p.v === 'string' && p.v)) note(true, `${t.name} never opens`, `${where} · choose what opens it in Behavior`, t.a, go(t));
    if (p.k === 'block' && ['gate', 'move'].includes(p.does) && p.ch && !things.some(s => s.p.k === 'switch' && (s.p.ch || 1) === p.ch)) { let by = false; for (const [rules] of all) allActs(rules, a => { if (a.a === 'sw' && a.ch === p.ch) by = true; }); if (!by) note(true, `Nothing turns the ${swName(p.ch)} switch`, `${t.name} ${where} waits for it`, t.a, go(t)); }
    if (p.k === 'talk' && !String(p.text || '').trim() && !t.rules.length) note(false, `${t.name} has nothing to say`, where, t.a, go(t));
    if (out(t)) note(false, `${t.name} stands outside`, where, t.a, go(t));
  }
  for (const q of rooms) { const ps = things.filter(t => t.q === q && t.p.k === 'player'); if (ps.length > 1) note(false, `${ps.length} players in ${here(q)}`, 'Only the first one plays', ps[1].a, go(ps[1])); }
  if (!late) for (const q of rooms) { // the same kind of thing in the same room is one line
    const far = new Map(); for (const id of q.r.missing) { const t = things.find(t => t.q === q && t.o.id === id); if (t && t.p.k !== 'goal' && !out(t)) far.set(t.a, [...(far.get(t.a) || []), t]); }
    for (const [a, l] of far) note(false, l.length > 1 ? `${l.length} × ${a.name} out of reach` : `${l[0].name} is out of reach`, 'in ' + here(q), a, () => { S.showReach = true; saveS(); reach.key = ''; showThing(q.a, l[0].o.id); });
  }
  const seen = new Set(), holes = (rules, own, pic) => rules.forEach((r, i) => { const h = ruleHole(r); if (h) note(false, `A rule ${h}`, `${own.name} · when ${eventText(r.on || {}, own)}`, pic, () => openRule(own, i)); });
  holes(gameOf().rules || [], gameRules(), null); for (const q of rooms) holes(roomSet(q.a).rules || [], roomRules(q.a), q.a); for (const t of things) { if (!seen.has(t.a)) { seen.add(t.a); holes(t.a.rules || [], spriteRules(t.a), t.a); } holes(t.o.r || [], thingRules(t.q.a, t.o), t.a); }
  if (!things.some(t => t.p.k === 'player') && rooms.some(q => !roomSet(q.a).still) && !spritesWith('player').length) note(false, 'There is no player yet', 'A stand-in walks for you. Add a Hero under “New thing”', null, newThing);
  const inside = new Set(rooms.map(q => q.a.id)); for (const r of roomsOf()) if (!inside.has(r.id)) note(false, `No way leads to ${r.name}`, 'Connect it with a door, a way out or a rule', r, () => { closeSheet(); studioJump(r, 'objects'); });
  return { ends, notes: notes.sort((a, b) => b.bad - a.bad) };
}

function checkSheet(b) {
  if (checked.key !== gameKey()) startCheck(); const top = (cls, icon, title, text, ...more) => h('div', { class: 'gTop ' + cls }, icon ? iconBox(icon) : h('i', { class: 'gSpin' }), h('div', {}, h('b', {}, title), text ? h('small', {}, text) : null, ...more));
  if (!checked.done) return b.append(top('', '', 'Walking through your game…', 'Every room, every jump, with the same rules your players get.'));
  if (checked.err) return b.append(top('bad', 'close', checked.err, 'A game needs a room to begin in.'), btn('New room', () => newRoomDialog(), 'pri full', 'plus'));
  const { ends, notes } = gameNotes(checked), ok = ends.filter(e => e.ok), row = n => { const el = h('button', { type: 'button', class: 'gNav note' + (n.bad ? ' bad' : ''), onclick: n.show }, n.pic ? h('i', { class: 'gIcon' }, n.pic.kind === 'map' ? roomThumb(n.pic, 34, 34) : assetThumb(n.pic, 30)) : iconBox('dots'), h('span', {}, h('b', {}, n.text), n.sub ? h('small', {}, n.sub) : null), h('em', {}, '›')); return el; };
  if (ok.length) b.append(top('good', 'goal', 'It can be won', ok.slice(0, 3).map(e => e.text).join('  ·  ')));
  else if (ends.length) b.append(top('bad', 'close', checked.late ? 'I did not find a way to win' : 'It cannot be won yet', ends[0].text + '. ' + ends[0].why + '.'), ...(ends[0].show ? [btn('Show me', ends[0].show, 'pri full', 'eye')] : []));
  else b.append(top('soft', 'goal', 'It has no ending yet', 'Place a Trophy, or give anything the rule “Win the game”. Many small games are the better for one.'), btn('Add a Trophy', () => usePart('trophy'), 'pri full', 'goal'));
  const far = ends.filter(e => !e.ok && ok.length); if (notes.length || far.length) b.append(h('h4', {}, 'Worth a look'), h('div', { class: 'gList' }, far.map(e => row({ bad: false, text: e.text, sub: e.why, pic: e.pic, show: e.show })), notes.slice(0, 40).map(row)));
  else b.append(h('p', { class: 'gHint' }, 'Everything is in reach, every door leads somewhere and every rule has something to do.'));
  if (checked.late) b.append(h('p', { class: 'gHint' }, 'This game is very large, so not everything could be tried.'));
  b.append(h('div', { class: 'gRow gGap' }, btn('Play from the start', () => openPlay('start'), '', 'play'), btn('Share', openShare, '', 'share')), h('p', { class: 'gHint' }, 'Gates are taken as open, crates as moved, powers as found and enemies as beaten. Whether it is fun, only playing tells.'));
}
