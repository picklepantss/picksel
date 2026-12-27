'use strict';
/* Picksel — Pack: the project, compiled into what the engine plays. Only what the game can reach goes in.
   Colors become numbers, so a room can wear any mood without storing its art twice. */

const WALLS = { solid: 1, oneway: 2, hurt: 3, ladder: 4, water: 5 };
function opaqueBox(arr, w, hh) {
  let x0 = w, y0 = hh, x1 = -1, y1 = -1; for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (arr[y * w + x] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 < 0 ? [0, 0, w, hh] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
function mainColor(arr) { // the color people would name it by: common, and not too dark
  const n = new Map(); for (const c of arr) if (c >>> 24) n.set(c, (n.get(c) || 0) + 1); let best = 0xffffffff, top = -1; for (const [c, k] of n) { const [, s, l] = rgb2hsl(c), v = k * (.15 + s) * (l > .22 && l < .9 ? 1 : .15); if (v > top) { top = v; best = c; } } return hex(best);
}
function uiColors() { // menus and dialogue wear the game's own palette
  const list = project.palette.filter(c => A(c) === 255), by = f => list.reduce((a, b) => f(b) > f(a) ? b : a, list[0] ?? 0xff000000), sat = c => { const [, s, l] = rgb2hsl(c); return s * (1 - Math.abs(l - .6) * 1.4); };
  let bg = by(c => -luma(c)), fg = by(luma); if (!list.length || luma(fg) - luma(bg) < 110) { bg = fromHex('16181c'); fg = fromHex('ffffff'); }
  const hi = by(c => sat(c) * (luma(c) > 110 ? 1 : .3)), red = by(c => { const [hh, s, l] = rgb2hsl(c); return s * (Math.min(hh, 360 - hh) < 22 && l > .35 && l < .7 ? 1 : 0); });
  return { bg: hex(bg), fg: hex(fg), hi: luma(hi) > 100 ? hex(hi) : '#9bd35a', red: Math.min(rgb2hsl(red)[0], 360 - rgb2hsl(red)[0]) < 22 && rgb2hsl(red)[1] > .3 ? hex(red) : '#e8455f' };
}
const skyMemo = { key: '', c: '' }, roomSky = r => { if (roomSet(r).sky) return roomSet(r).sky; const key = project.id + project.palette.length + ':' + project.palette[0] + ':' + project.palette[project.palette.length - 1]; if (skyMemo.key !== key) { skyMemo.key = key; skyMemo.c = uiColors().bg; } return skyMemo.c; };
/* opts.room: begin here · opts.at: [x, y] of the player · opts.test: {tiles…} an extra room that is not in the project */
function buildPack(opts = {}) {
  const g = gameOf(), first = opts.room || startRoom(); if (!first) throw Error('Make a room first');
  const sprites = [], sIdx = new Map(), rooms = [], rIdx = new Map(), sets = [], cIdx = new Map([[0, 0]]), colors = [0], moods = [''], sounds = [], soIdx = new Map(), songs = [], sgIdx = new Map(), extra = new Map((opts.extra || []).map(a => [a.id, a]));
  const find = id => extra.get(id) || assetById(id), color = c => { let k = cIdx.get(c); if (k !== undefined) return k; if (colors.length > 60000) { const near = (c & 0xfff0f0f0) >>> 0; k = cIdx.get(near); if (k !== undefined) return k; c = near; } k = colors.length; colors.push(c); cIdx.set(c, k); return k; }, number = arr => { const o = new Uint16Array(arr.length); for (let i = 0; i < arr.length; i++) o[i] = arr[i] >>> 24 ? color(arr[i]) : 0; return o; };
  const vars = counters(), vIdx = new Map(vars.map((v, i) => [v.id, i])), V = id => vIdx.has(id) ? vIdx.get(id) : -1;
  const soundAt = id => { if (id == null || id === '') return -1; if (!soIdx.has(id)) { const s = id[0] === '!' ? { p: Synth.PRESETS[id.slice(1)] } : soundsOf().find(s => s.id === id); if (!s || !s.p) return -1; soIdx.set(id, sounds.length); sounds.push(clone(s.p)); } return soIdx.get(id); };
  const songAt = id => { if (!id) return -1; if (!sgIdx.has(id)) { const s = songsOf().find(s => s.id === id); if (!s) return -1; sgIdx.set(id, songs.length); const { id: _, name, key, scale, ...q } = clone(s); songs.push(q); } return sgIdx.get(id); };
  const moodAt = id => { if (!id) return 0; let i = moods.indexOf(id); if (i < 0) { i = moods.length; moods.push(id); } return i; };
  const roomAt = id => { if (!id) return -1; if (rIdx.has(id)) return rIdx.get(id); const a = find(id); if (!a || a.kind !== 'map') return -1; rIdx.set(id, rooms.length); rooms.push({ a }); return rIdx.get(id); };
  const spriteAt = id => { if (!id || id === true) return -1; if (sIdx.has(id)) return sIdx.get(id); const a = find(id); if (!a || a.kind !== 'sprite') return -1; sIdx.set(id, sprites.length); sprites.push({ a }); return sIdx.get(id); };
  const cook = (r, a) => { // ids become places in the lists; whatever equals the default is left out
    const p = { ...r }, d = PK.ROLES[p.k] || {}; for (const k of ['shot', 'drop']) if (k in p) p[k] = spriteAt(p[k]); if ('to' in p) p.to = roomAt(p.to); if ('v' in p) p.v = p.v ? V(p.v) : -1; if (p.k === 'pickup' && (p.gives || 'count') === 'count' && !(p.v >= 0)) p.v = V('#' + a.id);
    if (p.area) p.area = inPicture(a, p.area); delete p.show; for (const k of Object.keys(p)) if (k !== 'k' && (p[k] == null || same(p[k], d[k]))) delete p[k]; return p;
  };
  const todo = l => (l || []).map(a => { const q = { ...a }; if ('v' in q) q.v = V(q.v); if ('r' in q) q.r = roomAt(q.r); if ('i' in q) q.i = q.a === 'song' ? songAt(q.i) : typeof q.i === 'string' && q.i.startsWith('!') ? q.i.slice(1) : soundAt(q.i); if ('s' in q) q.s = spriteAt(q.s); if (q.who && q.who !== 'me' && q.who !== 'hero') q.who = spriteAt(q.who); if (q.o) q.o = q.o.map(x => ({ t: x.t, do: todo(x.do), ...(x.v && V(x.v) >= 0 ? { v: V(x.v), n: x.n || 1 } : {}) })); return q; }).filter(q => !(q.a === 'go' && q.r < 0) && !((q.a === 'add' || q.a === 'set') && q.v < 0) && !((q.a === 'make' || q.a === 'look') && q.s < 0));
  const rule = r => { const on = { ...r.on }; if ('v' in on) on.v = V(on.v); if ('s' in on) on.s = spriteAt(on.s); const q = { on, do: todo(r.do) }; if (r.if && r.if.length) q.if = r.if.map(c => 'v' in c ? { ...c, v: V(c.v) } : { ...c }); if (r.el && r.el.length) q.el = todo(r.el); if (r.once) q.once = 1; return q; };
  const cookRules = l => (l || []).map(rule);
  roomAt(first.id); let danger = false; const art = g.art ? spriteAt(g.art) : -1; const rules = cookRules(g.rules);
  // a player for rooms that have none: yours if the game has one, otherwise the bot
  const heroes = project.assets.filter(a => a.kind === 'sprite' && roleOf(a).k === 'player'); let bot = opts.bot; if (!heroes.length && !bot && !first.game?.still && !(first.objects || []).some(o => paramsOf(find(o.src) || {}, o).k === 'player')) bot = botSprite(); if (bot) { extra.set(bot.id, bot); }
  for (let i = 0, j = 0, spare = heroes[0] || bot; ;) {
    if (i < rooms.length) {
      const R = rooms[i++], a = R.a, s = roomSet(a); R.ts = find(a.tilesetId);
      const exits = {}; for (const k of 'lrud') { const q = s.exits && s.exits[k] ? roomAt(s.exits[k]) : -1; if (q >= 0) exits[k] = q; }
      R.out = { id: a.id, name: a.name, w: a.w, h: a.h, cols: a.cols, rows: a.rows, tw: a.tile.w, th: a.tile.h, view: s.view || g.view || 'side', ts: -1, tiles: null, exits, rules: cookRules(s.rules), objs: [] };
      if (s.song === '-') R.out.song = -1; else if (s.song || (i === 1 && g.song)) R.out.song = songAt(s.song || g.song); else if (g.song) R.out.song = songAt(g.song); if (s.sky) R.out.sky = s.sky; if (s.floor) R.out.floor = s.floor; if (s.still) R.out.still = 1; if (s.mood) R.out.mood = moodAt(s.mood);
      const over = paintedOver(a); if (over.under) { extra.set(over.under.a.id, over.under.a); R.out.objs.push({ id: a.id + ':u', s: spriteAt(over.under.a.id), x: over.under.x, y: over.under.y, p: { k: 'scenery', flat: 1 } }); }
      for (const o of a.objects || []) { const A_ = find(o.src); if (!A_) continue; const q = { id: o.id, s: spriteAt(o.src), x: o.x, y: o.y }; if (o.flip) q.f = 1; if (o.back) q.b = 1; if (o.p) { const base = { ...roleOf(A_), ...o.p }, full = cook(base, A_), own = {}; for (const k of Object.keys(o.p)) own[k] = k in full ? full[k] : (PK.ROLES[base.k] || {})[k] ?? o.p[k]; q.p = own; } if (o.r && o.r.length) q.r = cookRules(o.r); const k = paramsOf(A_, o).k; if (k === 'enemy' || k === 'hazard') danger = true; R.out.objs.push(q); }
      if (over.top) { extra.set(over.top.a.id, over.top.a); R.out.objs.push({ id: a.id + ':t', s: spriteAt(over.top.a.id), x: over.top.x, y: over.top.y, p: { k: 'scenery', flat: 2 } }); }
    } else if (j < sprites.length) {
      const s = sprites[j++], a = s.a, fr = a.frames.map((f, k) => composite(k, { float: false }, a)), idle = a.tags.find(t => /^(idle|stand)/i.test(t.name)), px = new Uint32Array(a.w * a.h * fr.length); fr.forEach((f, k) => px.set(f, k * a.w * a.h)); const lead = fr[idle ? clamp(idle.from, 0, fr.length - 1) : 0] || fr[0];
      s.out = { id: a.id, name: a.name, w: a.w, h: a.h, box: opaqueBox(lead, a.w, a.h), durs: a.frames.map(f => Math.max(16, f.dur || 100)), tags: a.tags.map(t => [t.name, t.from, t.to]), role: cook(roleOf(a), a), rules: cookRules(a.rules), c: mainColor(lead), px: number(px) };
    } else if (spare && !sprites.some(s => s.out.role.k === 'player') && !rooms.some(r => r.out.objs.some(o => o.p && o.p.k === 'player'))) { spriteAt(spare.id); spare = null; } else break;
  }
  for (const ts of new Set(rooms.map(r => r.ts).filter(Boolean))) { // only the tiles these rooms use, edges finished
    const mine = rooms.filter(r => r.ts === ts), B = expandTiles(ts, mine.map(r => r.a), true), props = B.kinds.map(k => WALLS[k] || 0); if (props.includes(3)) danger = true;
    for (const { a, out } of mine) { out.ts = sets.length; out.tiles = B.at(a); const ground = Array.from(out.tiles.subarray((a.rows - 1) * a.cols), v => v < 0 ? 0 : props[v]).filter(v => v === 1 || v === 2 || v === 5).length; if (out.view === 'side' && (out.floor === 'pit' || (!out.floor && ground && ground < a.cols))) danger = true; }
    sets.push({ w: B.w, h: B.h, cols: B.cols, n: B.n, props, px: number(B.arr), ...(B.durs ? { durs: B.durs } : {}), ...(B.flow ? { flow: B.flow } : {}) });
  }
  if (/"a":"hurt"/.test(JSON.stringify([rules, rooms.map(r => r.out.rules), sprites.map(s => s.out.rules), rooms.map(r => r.out.objs)]))) danger = true;
  const ev = {}; for (const [k, id] of Object.entries(g.ev || {})) ev[k] = id === '-' ? -1 : soundAt(id); for (const k of Object.keys(ev)) if (ev[k] === -1 && g.ev[k] !== '-') delete ev[k];
  const base = displayMood(), pals = moods.map((id, i) => { const fn = i === 0 ? base : id === '-' ? null : moodFnById(id); return Uint32Array.from(colors, c => c && fn ? fn(c) : c); });
  const list = vars.map(v => ({ id: v.id, name: v.name, start: v.start || 0, show: v.show, icon: v.icon && sIdx.has(v.icon) ? sIdx.get(v.icon) : -1 }));
  // Hidden or never used counters stay off the screen.
  const used = new Set(); JSON.stringify([rules, rooms.map(r => r.out), sprites.map(s => ({ role: s.out.role, rules: s.out.rules }))], (k, v) => { if (k === 'v' && v >= 0) used.add(v); return k === 'px' || k === 'tiles' ? undefined : v; }); list.forEach((v, i) => { if (!used.has(i) || (vars[i].auto && !(v.icon >= 0))) v.show = 0; });
  return { v: 1, id: project.id, name: project.name, title: g.title || project.name, sub: g.sub || '', start: rIdx.get(first.id), ...(opts.at ? { at: opts.at } : {}), ...(art >= 0 ? { art: [art] } : {}), zoom: g.zoom || '', lives: g.lives || 0, clock: g.clock ? 1 : 0, won: g.won || '', lost: g.lost || '', hearts: danger ? 1 : 0, vars: list, ui: uiColors(), ev, rules, sounds, songs, pals, sprites: sprites.map(s => s.out), rooms: rooms.map(r => r.out), tilesets: sets };
}
const displayMood = () => moodFnById(project.activeMood);
// What is painted straight onto a room becomes two pictures: one under the actors, and one over them for layers called Foreground, Front, Above or Over.
function paintedOver(a) {
  const some = a.layers.filter(l => l.visible && l.cels.some(c => c && !isEmpty(c))); if (!some.length) return {}; const front = l => /^(fore|front|above|over)/i.test(l.name), n = a.frames.length;
  const bare = { ...a, objects: (a.objects || []).filter(o => paramsOf(assetById(o.src) || {}, o).k === 'scenery') }, base = roomArr(bare);
  const cut = (which, id, name) => { // what these layers change, whatever their blend mode, cropped to where they change it
    if (!some.some(which)) return null; const m = { ...bare, layers: a.layers.map(l => which(l) ? l : { ...l, visible: false }) }, fr = []; let x0 = a.w, y0 = a.h, x1 = -1, y1 = -1;
    for (let f = 0; f < n; f++) { const c = composite(f, { float: false }, m); for (let i = 0; i < c.length; i++) if (c[i] === base[i]) c[i] = 0; else { const x = i % a.w, y = (i / a.w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } fr.push(c); }
    if (x1 < 0) return null; const w = x1 - x0 + 1, hh = y1 - y0 + 1, s = mkAsset(w, hh, name); s.id = id; s.role = { k: 'scenery' }; s.frames = a.frames.map(f => ({ ...f })); s.layers[0].cels = fr.map(c => { const o = new Uint32Array(w * hh); for (let y = 0; y < hh; y++) o.set(c.subarray((y0 + y) * a.w + x0, (y0 + y) * a.w + x0 + w), y * w); return o; }); return { a: s, x: x0, y: y0 };
  };
  return { under: cut(l => !front(l), a.id + ':under', a.name + ' details'), top: cut(front, a.id + ':top', a.name + ' foreground') };
}
// Short names for things, so a link carries no bookkeeping.
function slimPack(p) {
  const ids = new Map(), short = id => { if (!ids.has(id)) ids.set(id, ids.size.toString(36)); return ids.get(id); }; for (const r of p.rooms) for (const o of r.objs) short(o.id);
  const go = l => (l || []).forEach(a => { if (a.at) a.at = ids.get(a.at) || ''; if (a.o) a.o.forEach(q => go(q.do)); }), rules = l => (l || []).forEach(r => { go(r.do); go(r.el); }), q = { ...p, sprites: p.sprites.map((s, i) => ({ ...clone({ ...s, px: 0, im: 0, lit: 0, clip: 0 }), id: '' + i, px: s.px })), rooms: p.rooms.map((r, i) => ({ ...clone({ ...r, tiles: 0 }), id: '' + i, tiles: r.tiles })), tilesets: p.tilesets.map(t => ({ w: t.w, h: t.h, cols: t.cols, n: t.n, props: t.props, px: t.px, ...(t.durs ? { durs: t.durs } : {}), ...(t.flow ? { flow: t.flow } : {}) })), vars: p.vars.map((v, i) => ({ ...v, id: '' + i })), rules: clone(p.rules) };
  rules(q.rules); for (const s of q.sprites) { delete s.im; delete s.lit; delete s.clip; delete s.rest; delete s.free; delete s.looks; delete s.per; delete s.foot; rules(s.rules); if (s.role.at) s.role.at = ids.get(s.role.at) || ''; if (!s.rules.length) delete s.rules; if (!s.tags.length) delete s.tags; }
  for (const r of q.rooms) { rules(r.rules); if (!r.rules.length) delete r.rules; for (const o of r.objs) { o.id = ids.get(o.id); if (o.p && o.p.at) o.p.at = ids.get(o.p.at) || ''; if (o.r) rules(o.r); } } delete q.at; for (const k of Object.keys(q)) if (q[k] === '' || q[k] == null || (Array.isArray(q[k]) && !q[k].length && !['vars', 'sprites', 'tilesets'].includes(k))) delete q[k];
  let n = 7; for (const ch of JSON.stringify(q.rooms, (k, v) => k === 'tiles' ? undefined : v)) n = (Math.imul(n, 31) + ch.charCodeAt(0)) | 0; q.id = p.id + '.' + (n >>> 0).toString(36); return q;
}
