'use strict';
/* Picksel — Reach: walks, jumps and falls through a room thousands of times with the game's own physics and notes where the player got.
   A place it marks was really stood on or flown through. What needs luck or timing is taken at its best: gates are open, platforms are
   everywhere on their way, enemies are gone, powers are already found. So "out of reach" means: not by any of the usual ways.
   No DOM and nothing from outside, so it can run in a worker, away from the finger. */
function pickselReach(PK) {
  const KEYS = ['x', 'y', 'vx', 'vy', 'rx', 'ry', 'lock', 'buf', 'cool', 'swing', 'pushing', 'dash', 'dashes', 'climb', 'grip', 'rise', 'air', 'ground', 'left', 'flip', 'face', 'inv', 'pain', 'cool2', 'going', 'wet'], LIFE = 1e6;
  const roleOf = (pack, o) => { const s = pack.sprites[o.s] || {}, k = (o.p && o.p.k) || (s.role || {}).k || 'scenery'; return { ...(PK.ROLES[k] || {}), ...s.role, ...o.p, k }; };
  const deep = (rules, f) => { const go = l => (l || []).forEach(a => { f(a); if (a.o) a.o.forEach(q => go(q.do)); }); (rules || []).forEach(r => { go(r.do); go(r.el); }); };
  const quiet = pack => ({ ...pack, calm: 1, lives: 0, rules: [], songs: [], sounds: [], sprites: pack.sprites.map(s => ({ ...s, rules: [] })), rooms: pack.rooms.map(r => ({ ...r, rules: [], objs: r.objs.map(o => ({ ...o, r: null })) })) });
  // Every power there is to find in the game, added to what the player can do anyway.
  function powers(pack) {
    const got = { jumps: 0 }, add = w => { if (w === 'jumps') got.jumps = Math.min(2, got.jumps + 1); else if (w) got[w] = 1; };
    deep(pack.rules, a => { if (a.a === 'give') add(a.what); });
    for (const r of pack.rooms) { deep(r.rules, a => { if (a.a === 'give') add(a.what); }); for (const o of r.objs) { const p = roleOf(pack, o); if (p.k === 'pickup' && p.gives === 'power') add(p.what); for (const l of [o.r, (pack.sprites[o.s] || {}).rules]) deep(l, a => { if (a.a === 'give') add(a.what); }); } } return got;
  }
  /* The room without its life. loose: what can be broken, pushed or falls away is gone, and a crate to stand on adds a tile. */
  function still(pack, i, got, loose) {
    const R = pack.rooms[i], T = Math.max(R.tw, R.th), objs = []; let crate = 0, hero = 0, loosened = 0;
    for (const o of R.objs) {
      const p = roleOf(pack, o), put = (q, dx = 0, dy = 0, n = '') => objs.push({ ...o, id: o.id + n, x: o.x + dx, y: o.y + dy, r: null, p: { ...p, hid: 0, v: undefined, ...q } });
      if (p.k === 'player') { if (hero++) continue; objs.push({ ...o, r: null, p: { ...o.p, hearts: LIFE } }); }
      else if (p.k === 'block') {
        if (p.does === 'gate') continue;
        if (p.does === 'move') { const len = Math.max(1, Math.abs(p.range || 3) * T), [dx, dy] = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] }[p.way] || [1, 0]; if (p.way === 'round') for (let k = 0; k < 16; k++) put({ does: 'still', thin: 1 }, Math.round(Math.cos(k / 8 * Math.PI) * len), Math.round(Math.sin(k / 8 * Math.PI) * len), '~' + k); else for (let k = 0; ; k += T) { const d = Math.min(k, len); put({ does: 'still', thin: 1 }, dx * d, dy * d, '~' + k); if (k >= len) break; } continue; }
        const soft = ['push', 'break', 'crumble'].includes(p.does); if (soft || p.hid) loosened = 1; if (p.does === 'push') crate = 1; if (loose ? soft : p.hid) continue; put({ does: 'still', ch: 0 });
      } else if (p.k === 'spring') put({}); else if (p.k === 'hazard') { if (p.move === 'still' && !p.hid) put({ hurts: 1 }); }
      else if ((p.k === 'scenery' || p.k === 'talk' || (p.k === 'door' && p.area && R.view === 'top')) && p.solid) { if (p.hid) loosened = 1; if (p.hid && !loose) continue; put({ k: 'scenery', solid: 1, far: 0, drift: 0, ...(p.k === 'door' ? { area: null } : {}) }); }
    }
    const role = r => r && r.k === 'player' ? { ...r, hearts: LIFE, jumps: (r.jumps || 1) + got.jumps, wall: r.wall || got.wall ? 1 : 0, dash: r.dash || got.dash ? 1 : 0, attack: '', jump: (r.jump == null ? PK.ROLES.player.jump : r.jump) + (loose && crate ? 1 : 0) } : r, ex = {}; for (const k in R.exits || {}) if (R.exits[k] != null) ex[k] = 0;
    const q = { ...quiet(pack), vars: [], start: 0, rooms: [{ ...R, rules: [], exits: ex, objs, song: null }] }; q.sprites = q.sprites.map(s => ({ ...s, role: role(s.role) })); return { pack: q, loosened };
  }
  // What there is to get to, with the bodies the game gives them.
  function aims(pack, i) {
    const w = PK.world({ ...quiet(pack), start: i }, { seed: 1 }); return { w, list: w.ents.filter(e => ['pickup', 'goal', 'door', 'check', 'switch', 'talk', 'zone'].includes(e.k) && !String(e.id).startsWith('~')).map(e => [e, w.part(e)]).map(([e, q]) => ({ id: e.id, k: e.k, x: q.x, y: q.y - q.up, w: q.w, h: q.h + q.up, mid: !!e.part && !!e.p.auto, m: e.k === 'door' || e.k === 'talk' || (e.k === 'switch' && ['use', 'hit'].includes(e.p.how)) || e.p.solid ? Math.round(Math.max(w.R.tw, w.R.th) * .35) + 1 : 0, back: e.part ? e.y : -1e9, at: [e.x + e.w / 2, e.y + e.h] })) };
  }

  /* One room. come(at) adds a way in; run(until) works until the clock says stop and answers true when there is nothing left to try. */
  function room(pack, i, got, loose, whole) {
    const { pack: q, loosened } = still(pack, i, got, loose), R = q.rooms[0], w = PK.world(q, { seed: 1 }), h = w.hero, side = R.view !== 'top', aim = aims(pack, i), left = new Set(aim.list), out = [], seen = new Set(), todo = [], ways = Object.keys(R.exits || {}); let next = 0;
    const me = { i, loosened, steps: 0, extra: 0, out, found: new Set(), aims: aim.list, cell: 8, cols: 0, rows: 0, map: null, alive: !!h }; const C = me.cell = Math.max(2, Math.round(Math.min(R.tw, R.th) / 2)); me.cols = Math.ceil(R.w / C); me.rows = Math.ceil(R.h / C); me.map = new Uint8Array(me.cols * me.rows);
    me.enough = () => !whole && !left.size && ways.every(k => out.some(o => o.side === k)); if (!h) { me.come = () => {}; me.run = () => true; me.enough = () => true; return me; }
    for (const k of KEYS) if (h[k] === undefined) h[k] = 0; const U = w.U, tiny = Math.max(1, Math.round(U / 8)), flown = new Set(), fine = Math.max(2, Math.round(U / 4)), half = Math.max(3, Math.round(U / 2)), a = w.abil, idle = {}, home = [h.x, h.y];
    const snap = () => KEYS.map(k => h[k]), back = s => { for (let k = 0; k < KEYS.length; k++) h[KEYS[k]] = s[k]; w.prev = idle; w.stop = w.shake = 0; w.fade = w.say = null; w.near = null; w.hearts = LIFE; };
    const see = () => { // where the body is now, and what it touches
      const top = h.y - h.up, x0 = Math.max(0, Math.floor(h.x / C)), x1 = Math.min(me.cols - 1, Math.floor((h.x + h.w - 1) / C)), y1 = Math.min(me.rows - 1, Math.floor((h.y + h.h - 1) / C)); for (let y = Math.max(0, Math.floor(top / C)); y <= y1; y++) for (let x = x0; x <= x1; x++) me.map[y * me.cols + x] = 1;
      for (const t of left) if ((t.mid ? Math.abs(h.x + h.w / 2 - t.x - t.w / 2) <= t.w / 2 + 1 : h.x - t.m < t.x + t.w && h.x + h.w + t.m > t.x) && top - t.m < t.y + t.h && h.y + h.h + t.m > t.y && h.y + h.h > t.back) { left.delete(t); me.found.add(t.id); }
    };
    const leave = e => { const k = e + ':' + Math.round((e === 'l' || e === 'r' ? h.y : h.x) / half); if (!seen.has(k)) { seen.add(k); out.push({ side: e, x: h.x, y: h.y }); } };
    const node = (key, f) => { if (seen.has(key)) return false; seen.add(key); const s = snap(); todo.push(() => f(s)); return true; };
    // Jumps from mid-air: one per tile first. The ones in between wait, and only those closest to what is still missing get their turn.
    const between = [], maybe = (key, big, f) => { if (seen.has(key)) return; if (!seen.has(big)) { seen.add(big); node(key, f); return; } seen.add(key); const s = snap(); between.push({ x: h.x + h.w / 2, y: h.y + h.h, f: () => f(s) }); };
    const closer = () => { if (!between.length || !left.size || me.extra > 2400) return false; const far = n => { let d = 1e9; for (const t of left) d = Math.min(d, Math.abs(n.x - t.x - t.w / 2) + Math.abs(n.y - t.y - t.h) * .7); return d; }; for (const n of between) n.d = far(n); between.sort((a, b) => b.d - a.d); for (let k = 0; k < 240 && between.length; k++) { me.extra++; todo.push(between.pop().f); } return true; };

    /* ---------- seen from the side: runs, jumps, falls ---------- */
    const wallAt = (x, y) => { const cx = Math.floor(x / R.tw), cy = Math.floor(y / R.th); return cx < 0 || cy < 0 || cx >= R.cols || cy >= R.rows ? 0 : w.walls[cy * R.cols + cx]; }, rung = () => { const x = h.x + h.w / 2; return wallAt(x, h.y + h.h - 1) === 4 || wallAt(x, h.y + h.h / 2) === 4; };
    function step(I) { // false: this way ends here
      me.steps++; w.step(I); if (w.out.length) w.out.length = 0; if (w.scripts.length) w.scripts.length = 0;
      if (w.hearts < LIFE || h.dead) { w.hearts = LIFE; h.dead = 0; h.inv = 0; return false; }
      if (w.fade) { const x = h.x + h.w / 2, y = h.y + h.h / 2; w.fade = null; leave(x < 0 ? 'l' : x > R.w ? 'r' : y < 0 ? 'u' : 'd'); return false; } see(); return true;
    }
    const stand = () => { const d = Math.abs(h.vx) > .3 ? Math.sign(h.vx) : 0; node('g' + d + ':' + Math.round(h.x / fine) + ':' + h.y, s => ground(s, d)); };
    const hang = () => node('c' + Math.round(h.x / 2) + ':' + Math.round(h.y / fine), ladder);
    // Goes on with these keys until it lands, holds on to something, or is over. On the way it remembers where another jump, dash or wall could be used.
    // From `keys.even` on the keys stay the same: whoever comes by a place just like someone before will end up in the same spot.
    function fly(keys, from = 0) {
      const even = keys.even || 0;
      for (let t = from; t < from + 420; t++) {
        const vy = h.vy, I = keys(t); if (!step(I)) return; if (h.climb) return hang(); if (h.ground) return stand();
        if (t >= even && !(t & 1) && !(h.lock > 0) && !(h.dash > 0)) { const k = (((((Math.round(h.y / tiny) + 4096) * 65536 + Math.round(h.x / tiny) + 256) * 64 + Math.round(h.vy * 32 / U) + 32) * 32 + Math.round(h.vx * 32 / U) + 16) * 8 + h.left * 2 + h.dashes) * 20 + (I.l ? 1 : I.r ? 2 : 0) + (I.u ? 3 : I.d ? 6 : 0) + (h.wet ? 9 : 0); if (flown.has(k)) return; flown.add(k); }
        if (h.vy < -.5 && h.vy < vy - .8 && !I.a && node('s' + Math.round(h.x / half) + ':' + Math.round(h.y / half), thrown)) return; // a spring
        if (h.wet && !(t & 3)) { const top = h.air < 2; node((top ? 'o' : 'w') + Math.round(h.x / (top ? half : U)) + ':' + Math.round(h.y / U), swim); continue; }
        if (t % 5) continue; if (rung() && node('r' + Math.floor(h.x / R.tw) + ':' + Math.round(h.y / half), s => { back(s); fly(() => ({ u: 1 })); })) continue;
        const can = h.vy > -1 && (h.left > 0 || (a.dash && h.dashes > 0)), wall = a.wall && h.air > 6 && (h.grip || !w.hero.ground && touching()); if (can || wall) { const k = ':' + h.left + h.dashes + (wall || 0); maybe('a' + Math.round(h.x / half) + ':' + Math.round(h.y / half) + k, 'A' + Math.round(h.x / U) + ':' + Math.round(h.y / U) + k, s => air(s, wall)); }
      }
    }
    const touching = () => { const y0 = h.y + 1, y1 = h.y + h.h - 2; return wallAt(h.x + h.w, y0) === 1 || wallAt(h.x + h.w, y1) === 1 ? 1 : wallAt(h.x - 1, y0) === 1 || wallAt(h.x - 1, y1) === 1 ? -1 : 0; };
    const dir = (d, I = {}) => { if (d > 0) I.r = 1; else if (d < 0) I.l = 1; return I; }, rise = Math.ceil(Math.sqrt(2 * (a.jump || 0) * U / (36 * U / 3600))) + 2, late = (n, f) => { f.even = n; return f; }, turn = (first, at, then, hold = rise) => late(Math.max(hold, at < 999 && first !== then ? at : 0), t => dir(t < at ? first : then, { a: t < hold ? 1 : 0 }));
    function ground(s, d) {
      const ways = a.auto ? [1] : [-1, 1];
      for (const q of ways) { back(s); const x0 = h.x; let still_ = 0; for (let t = 0; t < 60; t++) { const x = h.x; if (!step(dir(q))) break; if (h.climb) { hang(); break; } if (!h.ground) { const e = snap(); fly(() => dir(q)); if (!a.auto) { back(e); fly(() => idle); back(e); fly(() => dir(-q)); } break; } if (Math.abs(h.x - x0) >= fine) { stand(); break; } if (h.x === x && ++still_ > 8) break; } }
      if (a.jump > 0) {
        if (d) { for (const f of [turn(d, 999, d), turn(d, 999, d, 4), turn(d, rise, 0), turn(d, rise, -d), turn(d, 10, 0)]) { back(s); fly(f); } }
        const k0 = 'z' + Math.round(s[0] / fine) + ':' + s[1];
        if (!a.auto && !seen.has(k0)) { seen.add(k0); s = [...s]; s[2] = s[4] = 0; for (const f of [turn(0, 999, 0), ...[-1, 1].flatMap(q => [turn(0, 10, q), turn(0, rise, q), turn(q, 999, q, 4), turn(q, 999, q)])]) { back(s); fly(f); } }
      }
      if (a.dash) for (const q of ways) { back(s); if (step(dir(q, { c: 1 }))) fly(() => dir(q), 1); back(s); if (step(dir(q, { c: 1 }))) fly(late(8 + rise, t => dir(q, { a: t > 8 && t < 8 + rise ? 1 : 0 })), 1); }
      for (const I of [{ u: 1 }, { d: 1 }]) { back(s); if (!step(I)) continue; if (h.climb) hang(); else if (!h.ground) { const e = snap(); for (const q of [0, -1, 1]) { back(e); fly(() => dir(q)); } } }
    }
    function air(s, wall) {
      if (wall) for (const q of [wall, -wall, 0]) { back(s); fly(late(rise, t => dir(t < 1 ? wall : q, { a: t < rise ? 1 : 0 }))); }
      if (s[KEYS.indexOf('left')] > 0 && a.jump > 0) for (const q of a.auto ? [1] : [-1, 0, 1]) { back(s); fly(turn(q, 999, q)); }
      if (a.dash && s[KEYS.indexOf('dashes')] > 0) for (const q of a.auto ? [1] : [-1, 1]) { back(s); if (step(dir(q))) { const e = snap(); back(e); fly(late(1, t => dir(q, { c: t < 1 ? 1 : 0 }))); } }
    }
    function swim(s) { // up, down and along, and from the top a jump
      for (const q of a.auto ? [1] : [-1, 0, 1]) { for (const I of [{ u: 1 }, { d: 1 }, {}]) { back(s); fly(() => dir(q, { ...I })); } if (a.jump > 0) { back(s); fly(turn(q, 999, q)); if (q) { back(s); fly(turn(0, rise, q)); } } }
    }
    function thrown(s) { for (const q of a.auto ? [1] : [-1, 0, 1]) { back(s); fly(() => dir(q)); if (q) { back(s); fly(late(24, t => dir(t < 24 ? 0 : q))); } } }
    function ladder(s) {
      for (const k of ['u', 'd', 'l', 'r']) { back(s); const y0 = h.y, x0 = h.x; for (let t = 0; t < 40; t++) { if (!step({ [k]: 1 })) break; if (!h.climb) { if (h.ground) stand(); else { const e = snap(); for (const q of [0, -1, 1]) { back(e); fly(() => dir(q)); } } break; } if (Math.abs(h.y - y0) >= fine || Math.abs(h.x - x0) >= 2) { hang(); break; } } }
      for (const q of [-1, 0, 1]) { back(s); fly(turn(q, 999, q)); }
    }

    /* ---------- seen from above: wherever the feet fit ---------- */
    const hard = w.ents.filter(e => e !== h && e.hard === 1), burn = w.ents.filter(e => e.k === 'hazard'), ex = R.exits, E = Math.max(1, Math.round(U / 8));
    const free = (x, y) => {
      const W = h.w, H = h.h; if ((x < 0 && ex.l == null) || (x + W > R.w && ex.r == null) || (y < 0 && ex.u == null) || (y + H > R.h && ex.d == null)) return false; const m = Math.min(3, Math.floor(Math.min(R.tw, R.th) / 4));
      for (const [px, py] of [[x, y], [x + W - 1, y], [x, y + H - 1], [x + W - 1, y + H - 1]]) if (wallAt(px, py) === 1) return false; if (W > R.tw || H > R.th) for (let v = y; v < y + H; v += R.th) for (let u = x; u < x + W; u += R.tw) if (wallAt(u, v) === 1) return false;
      for (const [px, py] of [[x + m, y + m], [x + W - 1 - m, y + m], [x + m, y + H - m], [x + W - 1 - m, y + H - m]]) if (wallAt(px, py) === 3) return false;
      for (const s of hard) if (x < s.x + s.w && x + W > s.x && y < s.y + s.h && y + H > s.y) return false; for (const s of burn) if (x < s.x + s.w && x + W > s.x && y - h.up < s.y + s.h && y + H > s.y - s.up) return false; return true;
    };
    function walk(x, y) { // a lattice of small steps, each really free all the way
      const list = [[x, y]]; seen.add('t' + x + ':' + y);
      const go = () => {
        for (let n = 0; n < 400 && list.length; n++) {
          const [x, y] = list.pop(); h.x = x; h.y = y; me.steps++; const mx = x + h.w / 2, my = y + h.h / 2; if (mx < 0 || mx > R.w || my < 0 || my > R.h) { leave(mx < 0 ? 'l' : mx > R.w ? 'r' : my < 0 ? 'u' : 'd'); continue; } see();
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let X = x, Y = y, ok = true; for (let k = 0; k < E && ok; k++) { if (free(X + dx, Y + dy)) { X += dx; Y += dy; } else ok = false; } if (X === x && Y === y) continue; const key = 't' + X + ':' + Y; if (!seen.has(key)) { seen.add(key); list.push([X, Y]); } }
        }
        if (list.length) todo.push(go);
      }; todo.push(go);
    }

    /* ---------- ways in, and the work itself ---------- */
    me.come = at => { // null: where the room begins; [x, y]; or the id of a thing one arrives at
      let p = home; if (Array.isArray(at)) p = at; else if (at) { const t = aim.list.find(t => t.id === at); if (t) p = [Math.round(t.at[0] - h.w / 2), Math.round(t.at[1] - h.h)]; } if (!w.load({ room: R.id, at: [Math.round(p[0]), Math.round(p[1])] })) return;
      const n = w.hero; for (const k of KEYS) h[k] = n[k] === undefined ? 0 : n[k]; w.ents[w.ents.indexOf(n)] = h; w.hero = h; w.hearts = LIFE; w.out.length = 0; h.vx = h.vy = h.rx = h.ry = 0;
      if (!side) { if (!seen.has('t' + h.x + ':' + h.y)) walk(h.x, h.y); return; } const s = snap(); if (!seen.has('in' + s[0] + ':' + s[1])) { seen.add('in' + s[0] + ':' + s[1]); todo.push(() => { back(s); see(); fly(() => idle); }); }
    };
    // First come, first served, so it spreads like water. Without `whole` it stops as soon as there is nothing left to find.
    me.run = until => { let n = 0; while (next < todo.length || closer()) { if (me.enough()) { todo.length = next = 0; break; } const f = todo[next]; todo[next++] = null; f(); if (next > 4096) { todo.splice(0, next); next = 0; } if (++n % 4 === 0 && until()) return false; } return true; };
    return me;
  }

  /* A whole game: from the start through every door and over every edge that was reached. */
  function scout(pack, { only = null, whole = false, bare = false, budget = 4e6 } = {}) {
    const got = bare ? { jumps: 0 } : powers(pack), later = [], N = pack.rooms.length, tight = new Map(), loose = new Map(), list = [], start = Math.max(0, Math.min(N - 1, pack.start || 0)), taken = new Set(); let steps = 0;
    const ways = (rules, f) => deep(rules, a => { if (a.a === 'go') f(a.r, a.at); });
    const get = (i, l) => { const m = l ? loose : tight; if (!m.has(i)) { m.set(i, room(pack, i, got, l, whole)); const r = m.get(i); list.push(r); ways(pack.rules, come); ways(pack.rooms[i].rules, come); } return m.get(i); };
    const door = (to, from) => { const o = pack.rooms[to].objs.find(o => { const p = roleOf(pack, o); return p.k === 'door' && p.to === from; }); return o ? o.id : null; };
    function come(i, at, from) {
      if (!(i >= 0) || i >= N || (only && !only.includes(i))) return; if (!at && from != null && from !== i) at = door(i, from); const key = i + ':' + (Array.isArray(at) ? at.join() : at || ''); if (taken.has(key)) return; taken.add(key);
      const r = get(i, false); r.come(at); if (r.loosened) later.push([i, at]);
    }
    // For one room on its own: every way in that is set, wherever it leads from.
    if (only) for (const i of only) { const R = pack.rooms[i]; if (i === start || !pack.rooms.some((q, n) => n !== i && (Object.values(q.exits || {}).includes(i) || q.objs.some(o => roleOf(pack, o).to === i))) || R.objs.some(o => roleOf(pack, o).k === 'player')) come(i, ''); pack.rooms.forEach((q, n) => { ways(q.rules, (r, at) => { if (r === i) come(i, at); }); for (const o of q.objs) { const p = roleOf(pack, o); if (p.k === 'door' && p.to === i) come(i, p.at, n); for (const l of [o.r, (pack.sprites[o.s] || {}).rules]) ways(l, (r, at) => { if (r === i) come(i, at); }); } }); edges(i); }
    else come(start, '');
    function edges(i) { // step in from the side at every height where one could stand
      const R = pack.rooms[i], T = R.th; for (const k of ['l', 'r', 'u', 'd']) if (R.exits && R.exits[k] != null) { const r = get(i, false); if (!r.size) { const w = PK.world({ ...quiet(pack), start: i }, { seed: 1 }); r.size = w.hero ? [w.hero.w, w.hero.h] : [8, 8]; } const [W, H] = r.size; if (k === 'l' || k === 'r') for (let y = T; y <= R.h; y += T) come(i, [k === 'l' ? 1 : R.w - W - 1, y - H]); else for (let x = 0; x + W <= R.w; x += R.tw) come(i, [x + Math.round((R.tw - W) / 2), k === 'u' ? 1 : R.h - H - 1]); }
    }
    const told = new Map(); // what has been reached opens the next room
    function spread() {
      for (const r of [...list]) {
        const R = pack.rooms[r.i]; let t = told.get(r); if (!t) told.set(r, t = { out: 0, found: new Set() });
        for (; t.out < r.out.length; t.out++) { const e = r.out[t.out], to = (R.exits || {})[e.side]; if (to == null || only) continue; const q = pack.rooms[to]; if (!q) continue; come(to, { l: [q.w - 14, e.y], r: [1, e.y], u: [e.x, q.h - 20], d: [e.x, 1] }[e.side]); }
        for (const id of r.found) { if (t.found.has(id)) continue; t.found.add(id); const o = R.objs.find(o => o.id === id); if (!o) continue; const p = roleOf(pack, o); if (p.k === 'door' && p.to >= 0) come(p.to, p.at, r.i); for (const l of [o.r, (pack.sprites[o.s] || {}).rules]) ways(l, come); }
        for (const o of R.objs) { const p = roleOf(pack, o); if (['enemy', 'block', 'spring', 'scenery', 'hazard', 'player'].includes(p.k)) for (const l of [o.r, (pack.sprites[o.s] || {}).rules]) ways(l, come); }
      }
    }
    return {
      // Works for about this many milliseconds. True when done.
      run(ms = 8) {
        const t0 = Date.now(), until = () => Date.now() - t0 >= ms;
        for (;;) {
          let busy = false; for (const r of [...list]) if (!r.run(until)) { busy = true; break; } const n = taken.size; spread(); steps = list.reduce((n, r) => n + r.steps, 0); if (steps > budget) return true;
          if (!busy && taken.size === n) { // everything as it stands has been tried: now without crates, brittle blocks and hidden walls, where something is still missing
            const go = later.splice(0).filter(([i]) => whole || !tight.get(i).enough()); if (!go.length) return true; for (const [i, at] of go) get(i, true).come(at);
          }
          if (until()) return false;
        }
      },
      get steps() { return steps; }, get late() { return steps > budget; },
      // Per room: what can be touched, what cannot, and the area the body covers.
      result: () => pack.rooms.map((R, i) => { const a = tight.get(i), b = loose.get(i); if (!a) return null; const found = new Set([...a.found, ...(b ? b.found : [])]), map = a.map.slice(); if (b) b.map.forEach((v, k) => { if (v) map[k] = 1; }); return { id: R.id, cell: a.cell, cols: a.cols, rows: a.rows, map, alive: a.alive, found: [...found], missing: a.aims.filter(t => !found.has(t.id)).map(t => t.id) }; }),
    };
  }
  return { scout, powers };
}
