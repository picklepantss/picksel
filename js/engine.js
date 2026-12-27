'use strict';
/* Picksel — Engine. Plays a pack: rooms, things with roles, rules, dialogue, sound.
   Self-contained, because every exported game carries this function with it.
   60 fixed steps a second and whole-pixel movement: the same input always gives the same game, so games can be tested
   without a screen. Distances are in tiles, speeds in body sizes a second, times in seconds. */
function pickselEngine() {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // What a thing in a game can be, with the defaults that make it feel right. The editor shows exactly these.
  const ROLES = {
    scenery: { solid: 0, far: 0, loop: 0, drift: 0, flat: 0 },
    player: { speed: 6, jump: 3.3, jumps: 1, wall: 0, dash: 0, attack: '', shot: -1, hearts: 3, auto: 0 },
    pickup: { gives: 'count', what: 'jumps', n: 1, v: -1, bob: 1, back: 0 },
    enemy: { move: 'patrol', way: 'right', speed: 2, range: 0, sees: 6, hp: 1, hurts: 1, stomp: 1, fires: 0, aim: 0, shot: -1, drop: -1, back: 0 },
    hazard: { move: 'still', way: 'right', speed: 3, range: 3, hurts: 1 },
    block: { does: 'still', way: 'right', range: 3, speed: 2, thin: 0, ch: 0, v: -1, n: 1, use: 0, drop: -1 },
    door: { to: -1, at: '', auto: 0, v: -1, n: 1, use: 0, solid: 0 },
    talk: { text: '', auto: 0, solid: 0 },
    spring: { power: 6 },
    check: {},
    goal: { v: -1, n: 1 },
    switch: { ch: 1, how: 'step' },
    zone: {},
  };
  /* Lamps. While a room wears a mood, what shines shows the colors of the day around it, in a few hard steps and on the same pixels.
     around: a ball of light · down: a street lamp · ahead: a torch or a headlight, and whoever carries it is seen a little better · self: only its own colors stay. */
  const beams = new Map();
  function beam(doc, kind, r, len, color) { // [picture, where its lamp is in it]
    const k = kind + r + ':' + len + color, had = beams.get(k); if (had) return had; const c = doc.createElement('canvas'), rgb = [1, 3, 5].map(i => parseInt(color.substr(i, 2), 16)), steps = [[1, .3], [.74, .55], [.46, .85]]; let W = r * 2 + 1, H = W, at = [r, r], how;
    if (kind === 'around') how = (x, y) => { const d = Math.hypot(x - r, y - r) / r; return d; };
    else { const pool = Math.max(3, Math.round(r * .2)), A = kind === 'down' ? len : r * 3, half = y => Math.max(2.5, r * .07) + (r - r * .07) * y / A; W = r * 2 + 13; H = A + pool + 1; at = [r + 6, 0]; how = (x, y) => { const u = Math.abs(x - r - 6), q = kind === 'down' ? Math.hypot(u / (r + 5), (y - A) / pool) : 9, v = y <= A ? u / half(y) * (kind === 'down' ? 1 : .55 + .45 * y / A) + (kind === 'down' ? 0 : Math.max(0, y / A - .55) * 1.1) : 9; return Math.min(q <= 1 ? q * .8 : 9, v <= 1 ? .5 + v * .5 : 9, Math.hypot(u, y) / 9 * .7); }; }
    const lie = kind === 'ahead'; c.width = lie ? H : W; c.height = lie ? W : H; const g = c.getContext('2d'), d = g.createImageData(c.width, c.height);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = how(x, y); if (v > 1) continue; let q = 0; for (const [e, p] of steps) if (v <= e) q = p; const i = (lie ? x * H + y : y * W + x) * 4; d.data[i] = rgb[0]; d.data[i + 1] = rgb[1]; d.data[i + 2] = rgb[2]; d.data[i + 3] = 255 * q; }
    g.putImageData(d, 0, 0); if (beams.size > 60) beams.clear(); const out = [c, lie ? [0, r + 6] : at]; beams.set(k, out); return out;
  }
  function lampSpot(px, w, h, box, way, color) { // the light comes from the brightest spot of the drawing; a headlight sits at the front
    const [bx, by, bw, bh] = box || [0, 0, w, h], from = way === 'ahead' ? bx + bw - Math.max(2, Math.round(bw * .08)) : bx, to = way === 'down' ? by + Math.ceil(bh * .35) : by + bh, many = new Map(), l = i => { const c = color(i); return (c & 255) * .3 + (c >> 8 & 255) * .59 + (c >> 16 & 255) * .11; }; let top = 0, n = 0, X = 0, Y = 0;
    for (let y = by; y < to; y++) for (let x = from; x < bx + bw; x++) { const i = px[y * w + x]; if (i) many.set(i, (many.get(i) || 0) + 1); } const lum = new Map(); for (const [i, k] of many) { const v = l(i); lum.set(i, v); if (k > 3 && v > top) top = v; }
    for (let y = by; y < to; y++) for (let x = from; x < bx + bw; x++) { const i = px[y * w + x]; if (i && lum.get(i) >= top - 14) { n++; X += x; Y += y; } } return n ? [Math.round(X / n), Math.round(Y / n)] : [bx + (bw >> 1), by + (bh >> 1)];
  }

  // Clip names people use for what a thing does, and what stands in while there is none.
  const CLIPS = { idle: ['idle', 'stand', 'still'], run: ['run', 'walk', 'move'], jump: ['jump'], fall: ['fall'], climb: ['climb'], attack: ['attack', 'swing', 'shoot'], dash: ['dash', 'roll'], wall: ['wall', 'slide'], push: ['push'], swim: ['swim'], hurt: ['hurt', 'hit'], die: ['die', 'death', 'dead'], on: ['on', 'open', 'active'], off: ['off', 'closed'], talk: ['talk'] };
  const ALSO = { fall: ['jump'], climb: ['run', 'walk'], wall: ['fall', 'jump'], push: ['run', 'walk'], swim: ['run', 'walk', 'jump'], die: ['hurt'], off: ['idle'], talk: ['idle'] };
  const SAY = {}; for (const m in CLIPS) SAY[m] = CLIPS[m].concat(ALSO[m] || []);
  const ONCE = { attack: 1, hurt: 1, die: 1, on: 1 }, WAYS = { u: ['up', 'back', 'north'], d: ['down', 'front', 'south'], s: ['side', 'right', 'east'] };
  const key = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // The named stretches of a sprite's frames, and the stretch that has no name.
  function clipsOf(tags, n) {
    const clip = {}, free = new Array(n).fill(1); let first = null; for (const [name, a, b] of tags || []) if (b >= a && a >= 0 && b < n) { clip[key(name)] = [a, b]; if (!first || a < first[0]) first = [a, b]; for (let i = a; i <= b; i++) free[i] = 0; }
    const a = free.indexOf(1); let b = a; while (a >= 0 && free[b + 1]) b++; return { clip, rest: a < 0 ? first || [0, n - 1] : [a, b], free: a < 0 ? 0 : b - a + 1, looks: {} };
  }
  /* Which pictures show it: the way it faces first, then the movement alone, then what comes closest. The editor asks the same question.
     → [clip name, or '*' for all the unnamed and '.' for the first of them · only its first picture · found under its own name · the name it is the left twin of]
     Who faces left is the mirrored picture, unless there is a twin: "Walk left" beside "Walk". So the number on a shirt stays readable. */
  function clipFor(s, m, side, face, left) {
    const k = m + (side ? '' : ' ' + face) + (left ? '<' : ''), had = s.looks[k]; if (had) return had; const c = s.clip;
    if (left) { const r = clipFor(s, m, side, face), n = r[0].replace(/-?(side|right|east)-?/, ''), twin = (n ? [n + '-left', 'left-' + n, n + '-west', 'west-' + n] : ['left', 'west']).find(t => c[t]); return s.looks[k] = twin ? [twin, r[1], r[2], r[0]] : r; }
    const dir = side ? [] : WAYS[face] || WAYS.s, moving = m === 'run' || m === 'climb' || m === 'push' || m === 'swim';
    const turned = (l, ways = dir) => { for (const n of l) for (const d of ways) { if (c[n + '-' + d]) return n + '-' + d; if (c[d + '-' + n]) return d + '-' + n; } return null; }, other = l => side ? null : turned(l, WAYS.d) || turned(l, WAYS.s) || turned(l, WAYS.u); // legs that move the wrong way beat legs that do not move
    const own = m => { const l = SAY[m] || [m]; return turned(l) || (m === 'idle' ? turned(SAY.run) : null) || l.find(n => c[n]) || (m === 'run' || m === 'idle' || m === 'push' ? dir.find(d => c[d]) : null) || null; };
    let tag = own(m), as = m; const mine = !!tag; if (!tag) tag = other(SAY[m] || [m]); if (!tag && !(moving && s.free > 1)) { tag = own('idle') || other(SAY.idle) || other(SAY.run); as = 'idle'; }
    const still = as === 'idle' && !!tag && dir.length > 0 && !SAY.idle.includes(tag.split('-')[0]) && !SAY.idle.includes(tag.split('-')[1]); // standing still is the first picture of the walk
    return s.looks[k] = [tag || (moving ? '*' : '.'), still, mine];
  }

  /* ================= the world: no screen, no clock, no DOM ================= */
  function world(pack, opt = {}) {
    let U = 16, G = .16, T = 16, walls = [], cols = 0, rows = 0, tw = 16, th = 16, RW = 0, RH = 0, side = true, pit = false, hard = [], seed = opt.seed || 20077, uid = 0;
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const S = pack.sprites, V = pack.vars || [], N = pack.rooms.length;
    for (const s of S) if (!s.clip) Object.assign(s, clipsOf(s.tags, s.durs.length));
    const w = {
      pack, t: 0, rt: 0, time: 0, room: -1, R: null, ents: [], fx: [], out: [], hero: null, near: null, say: null, fade: null, shake: 0, stop: 0, state: 'play', deaths: 0,
      vars: V.map(v => v.start || 0), sw: [0, 0, 0, 0, 0, 0, 0], gone: {}, turned: {}, once: {}, got: {}, open: {}, abil: { ...ROLES.player }, hearts: 3, max: 3, lives: pack.lives || 0, check: null, scripts: [], heroS: -1, sayW: 190, U: 16,
    };
    const sfx = n => w.out.push(['s', n]);
    const rid = i => pack.rooms[i].id;
    const goneIn = i => w.gone[rid(i)] || (w.gone[rid(i)] = {});

    /* ---------- which rooms can be reached, and what there is to collect in them ---------- */
    const roleOf = o => ({ ...(ROLES[(o.p && o.p.k) || (S[o.s] && S[o.s].role || {}).k || 'scenery']), ...(S[o.s] && S[o.s].role), ...o.p });
    const kindOf = o => (o.p && o.p.k) || (S[o.s] && S[o.s].role || {}).k || 'scenery';
    // Counters that a door, a goal, a condition or a trade asks for are money and keys: collecting those is not the game itself.
    const reach = [], total = V.map(() => 0), many = V.map(() => 0), asked = V.map(() => 0); let goals = 0;
    {
      const lists = (rules, f) => { const deep = l => (l || []).forEach(a => { f(a); if (a.o) a.o.forEach(q => deep(q.do)); }); (rules || []).forEach(r => { deep(r.do); deep(r.el); }); };
      const seen = new Set(), todo = [clamp(pack.start || 0, 0, Math.max(0, N - 1))];
      const visit = i => { if (i != null && i >= 0 && i < N && !seen.has(i)) todo.push(i); };
      const rules = r => { (r || []).forEach(q => (q.if || []).forEach(c => { if (c.c === 'var') asked[c.v] = 1; })); lists(r, a => { if (a.a === 'go') visit(a.r); if (a.a === 'win') goals++; if (a.a === 'add' && a.n < 0) asked[a.v] = 1; (a.o || []).forEach(q => { if (q.v >= 0) asked[q.v] = 1; }); }); };
      rules(pack.rules);
      while (todo.length) {
        const i = todo.pop(); if (seen.has(i) || !pack.rooms[i]) continue; seen.add(i); reach.push(i);
        const R = pack.rooms[i]; Object.values(R.exits || {}).forEach(visit); rules(R.rules);
        for (const o of R.objs) {
          const k = kindOf(o), p = roleOf(o); rules(o.r); rules(S[o.s] && S[o.s].rules);
          if (k === 'door') visit(p.to); if (k === 'goal') goals++; if (['door', 'goal', 'block'].includes(k) && p.v >= 0) asked[p.v] = 1;
          if (k === 'pickup' && p.gives === 'count' && p.v >= 0 && !p.back) { total[p.v] += p.n; many[p.v]++; }
        }
      }
          }
    w.reach = reach; w.total = total; w.asked = asked; w.collect = !goals && many.some((n, i) => n && !asked[i]); // with nothing to reach, collecting everything is the game

    /* ---------- things ---------- */
    const foot = sp => { // what stands on the floor: the lowest third of the picture
      if (sp.foot) return sp.foot; const [x, y, bw, bh] = sp.box, hh = Math.max(Math.min(6, bh), Math.round(bh * .3)), y0 = y + bh - hh; let a = x + bw, b = x; if (sp.px) for (let v = y0; v < y + bh; v++) for (let u = x; u < x + bw; u++) if (sp.px[v * sp.w + u]) { if (u < a) a = u; if (u >= b) b = u + 1; }
      return sp.foot = b > a ? [a, y0, b - a, hh] : [x, y0, bw, hh];
    };
    function make(o) {
      const sp = S[o.s]; if (!sp) return null;
      const k = kindOf(o), p = roleOf(o); if (w.open[o.id]) p.v = -1; const own = p.area && p.area[2] > 0 && p.area[3] > 0 ? p.area : null, house = own && k === 'door' && p.solid && !side; let [bx, by, bw, bh] = (!house && own) || sp.box || [0, 0, sp.w, sp.h], up = 0;
      // Fair play: what helps you is a little bigger than it looks, what hurts you a little smaller.
      const trim = (x, t) => { const i = Math.floor(bw * x), j = Math.floor(bh * t); bx += i; bw -= 2 * i; by += j; bh -= j; };
      if (own) ; else if (k === 'player') trim(bw > 5 ? .14 : 0, .08); else if (k === 'enemy') trim(.1, .1); else if (k === 'hazard') trim(.16, .22);
      else if (k === 'pickup') { bx -= 2; bw += 4; by -= 2; bh += 4; }
      if (!side && (k === 'player' || k === 'enemy')) { up = Math.floor(bh * .4); by += up; bh -= up; } // seen from above, only the feet bump into walls
      if (!side && (house || (k === 'scenery' && p.solid && !own))) { const f = foot(sp); up = f[1] - by; [bx, by, bw, bh] = f; } // and a tree is only as wide as its trunk
      const e = { id: o.id, s: o.s, k, p, w: Math.max(1, bw), h: Math.max(1, bh), bx, by, up, x: o.x + (o.f ? sp.w - bx - bw : bx), y: o.y + by, vx: 0, vy: 0, rx: 0, ry: 0, flip: !!o.f, face: o.f ? 'l' : 'r', back: !!o.b, tag: '', at: 0, t: 0, hp: p.hp || 1, hid: p.hid ? 1 : 0, on: 0, inv: 0, touch: false, u: 0, ud: 1, rest: 0, rules: (sp.rules || []).concat(o.r || []) };
      e.hx = e.x; e.hy = e.y; e.hard = k === 'block' ? (p.thin ? 2 : 1) : p.solid && (k !== 'door' || house) ? 1 : 0; if (house) e.part = [o.x + (o.f ? sp.w - own[0] - own[2] : own[0]) - e.x, own[1] - by, own[2], own[3]]; // a house seen from above: walls, and a doorway in them
      return e;
    }
    const add = e => { if (e) { w.ents.push(e); if (e.hard) hard.push(e); } return e; };
    const drop = e => { const i = w.ents.indexOf(e); if (i >= 0) w.ents.splice(i, 1); const j = hard.indexOf(e); if (j >= 0) hard.splice(j, 1); if (w.near === e) w.near = null; };
    const forGood = e => { if (!String(e.id).startsWith('~')) goneIn(w.room)[e.id] = 1; };
    const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y - a.up < b.y + b.h && a.y + a.h > b.y - b.up;
    const close = (a, b, m) => a.x - m < b.x + b.w && a.x + a.w + m > b.x && a.y - a.up - m < b.y + b.h && a.y + a.h + m > b.y - b.up;
    const part = w.part = e => e.part ? { x: e.x + e.part[0], y: e.y + e.part[1], w: e.part[2], h: e.part[3], up: 0 } : e, front = (h, e) => !e.part || h.y + h.h > e.y; // no way into a house through its back
    // An open doorway takes in who walks up to it, not who walks by. After coming out, the thumb has to let go once.
    const meets = (h, e) => e.part && e.p.auto ? (h.into === e && Math.abs(midX(h) - midX(part(e))) <= e.part[2] / 2 + 1) || (e.touch && h.rise) : e.hard === 1 ? front(h, e) && close(h, part(e), 1) : hit(h, e);
    const midX = e => e.x + e.w / 2, midY = e => e.y + (e.h - e.up) / 2;
    const puff = (x, y, n, c, sp = 1) => { if (pack.calm) return; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, v = (.3 + rnd()) * sp; w.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .3 * sp, n: 14 + rnd() * 16 | 0, c }); } };

    /* ---------- moving on a grid of whole pixels ---------- */
    const wallAt = (cx, cy) => cx < 0 || cy < 0 || cx >= cols || cy >= rows ? 0 : walls[cy * cols + cx];
    // Water: there at this height, in the middle of the body. What falls into it sinks slowly.
    const sea = (e, y) => wallAt(Math.floor(midX(e) / tw), Math.floor(y / th)) === 5, dive = (v, to, soft = .3) => v > to ? Math.max(to, v - Math.max(G * .6, (v - to) * .12)) : Math.min(to, v + G * soft), fall = (e, most) => sea(e, midY(e)) ? dive(e.vy, 2 * U / 60) : Math.min(e.vy + G, most * U / 60);
    // The edges of a room are walls, except where a way out is set, the open sky, and real pits.
    function outside(e, x, y) {
      const X = w.R.exits || {}, me = e === w.hero;
      if (x < 0) return !(me && X.l != null); if (x + e.w > RW) return !(me && X.r != null);
      if (y < 0 && !side) return !(me && X.u != null);
      if (y + e.h > RH) return side && pit && !sea(e, RH - 1) ? false : !(me && X.d != null);
      return false;
    }
    function blocked(e, x, y) { // would it be inside something hard there? What is solid in the top row goes on upward, so nobody walks over the wall of a level.
      if (outside(e, x, y)) return true;
      for (let cy = Math.max(0, Math.floor(y / th)), r1 = Math.max(0, Math.min(rows - 1, Math.floor((y + e.h - 1) / th))), c0 = Math.max(0, Math.floor(x / tw)), c1 = Math.min(cols - 1, Math.floor((x + e.w - 1) / tw)); cy <= r1; cy++)
        for (let cx = c0; cx <= c1; cx++) if (walls[cy * cols + cx] === 1) return true;
      for (const s of hard) if (s !== e && s.hard === 1 && x < s.x + s.w && x + e.w > s.x && y < s.y + s.h && y + e.h > s.y) return s;
      return false;
    }
    function ledge(e) { // something you can stand on but jump through, exactly under the feet
      const foot = e.y + e.h; if (!side) return false;
      if (foot % th === 0) for (let cx = Math.floor(e.x / tw), c1 = Math.floor((e.x + e.w - 1) / tw), r = foot / th; cx <= c1; cx++) { const t = wallAt(cx, r); if (t === 2 || (t === 4 && wallAt(cx, r - 1) !== 4)) return true; }
      for (const s of hard) if (s !== e && s.hard === 2 && s.y === foot && e.x < s.x + s.w && e.x + e.w > s.x) return s;
      return false;
    }
    const grounded = e => blocked(e, e.x, e.y + 1) || ledge(e);
    function slideX(e, n) {
      const d = Math.sign(n);
      for (; n; n -= d) {
        const b = blocked(e, e.x + d, e.y);
        if (b) {
          if (b.k === 'block' && b.p.does === 'push' && side && e === w.hero && e.ground) { e.pushing = 4; if (slideX(b, d)) return b; e.x += d; continue; }
          if (side && e.ground && !blocked(e, e.x + d, e.y - 1)) { e.x += d; e.y--; continue; } // a pixel or two is a bump, not a wall
          if (side && e.ground && !blocked(e, e.x + d, e.y - 2)) { e.x += d; e.y -= 2; continue; }
          return b;
        }
        e.x += d;
      }
      return null;
    }
    function slideY(e, n) {
      const d = Math.sign(n);
      for (; n; n -= d) {
        const b = blocked(e, e.x, e.y + d) || (d > 0 && ledge(e));
        if (b) {
          if (d < 0 && side && e === w.hero) { // a corner clipped by a hair does not stop a jump
            let ok = 0; for (let i = 1, m = Math.max(2, Math.round(U / 5)); i <= m && !ok; i++) ok = !blocked(e, e.x + i, e.y - 1) ? i : !blocked(e, e.x - i, e.y - 1) ? -i : 0;
            if (ok) { e.x += ok; e.y--; continue; }
          }
          return b;
        }
        e.y += d;
      }
      return null;
    }
    const moveX = (e, v) => { e.rx += v; const n = Math.round(e.rx); e.rx -= n; const b = n ? slideX(e, n) : null; if (b) e.rx = 0; return b; };
    const moveY = (e, v) => { e.ry += v; const n = Math.round(e.ry); e.ry -= n; const b = n ? slideY(e, n) : null; if (b) e.ry = 0; return b; };
    const bodies = () => w.ents.filter(e => !e.hid && !e.dead && (e.k === 'player' || (e.k === 'enemy' && e.p.move !== 'fly') || (e.k === 'block' && e.p.does === 'push') || e.falls));
    function shove(s, dx, dy) { // a moving platform takes along what stands on it and pushes what is in its way
      if (!dx && !dy) return;
      const all = bodies().filter(a => a !== s), crew = side ? all.filter(a => a.y + a.h === s.y && a.x < s.x + s.w && a.x + a.w > s.x) : [], was = s.hard;
      s.hard = 0; s.x += dx; s.y += dy;
      for (const a of all) {
        if (crew.includes(a)) { if (dy < 0) slideY(a, dy); if (dx) slideX(a, dx); if (dy > 0) slideY(a, dy); }
        else if (was === 1 && a.x < s.x + s.w && a.x + a.w > s.x && a.y < s.y + s.h && a.y + a.h > s.y) {
          if (dx > 0) slideX(a, s.x + s.w - a.x); else if (dx < 0) slideX(a, s.x - a.w - a.x); if (dy > 0) slideY(a, s.y + s.h - a.y); else if (dy < 0) slideY(a, s.y - a.h - a.y);
          if (a === w.hero && a.x < s.x + s.w && a.x + a.w > s.x && a.y < s.y + s.h && a.y + a.h > s.y) { a.inv = 0; hurt(1, s); unstick(a); }
        }
      }
      s.hard = was;
    }
    function unstick(e) { // find the nearest free spot
      if (!blocked(e, e.x, e.y)) return true;
      for (let r = 1; r < Math.max(tw, th) * 3; r++) for (const [i, j] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!blocked(e, e.x + i * r, e.y + j * r)) { e.x += i * r; e.y += j * r; return true; }
      return false;
    }

    /* ---------- rooms ---------- */
    function enter(i, at, edge) {
      const from = w.room, old = w.hero, R = pack.rooms[i]; w.room = i; w.R = R; w.rt = 0; w.near = null; w.ending = null; w.fx = []; hard = [];
      side = R.view !== 'top'; w.side = side; ({ tw, th, cols, rows, w: RW, h: RH } = R); T = Math.max(tw, th);
      const ts = pack.tilesets[R.ts], props = ts ? ts.props || [] : []; walls = R.tiles ? Array.from(R.tiles, t => t < 0 ? 0 : props[t] || 0) : new Array(cols * rows).fill(0); w.walls = walls;
      { const last = walls.slice((rows - 1) * cols), solid = last.filter(t => t === 1 || t === 2 || t === 5).length; pit = R.floor === 'pit' || (R.floor !== 'floor' && solid > 0 && solid < cols); }
      const gone = goneIn(i), turned = w.turned[rid(i)] || {}; w.ents = []; w.hero = null; let spot = null;
      for (const o of R.objs) {
        if (gone[o.id]) continue;
        const t = turned[o.id] != null ? S.findIndex(q => q.id === turned[o.id]) : -1, e = make(t >= 0 ? { id: o.id, s: t, x: o.x, y: o.y + S[o.s].h - S[t].h, f: o.f, b: o.b } : o); if (!e) continue;
        if (e.k === 'player') { if (spot) continue; spot = { x: e.x + e.w / 2, y: e.y + e.h, f: e.flip }; w.heroS = e.s; w.heroP = o.p; w.heroR = o.r; w.hero = e; }
        add(e);
      }
      if (!w.hero && w.heroS < 0) w.heroS = S.findIndex(s => s.role && s.role.k === 'player');
      if (!w.hero && w.heroS >= 0 && !R.still) w.hero = add(make({ id: '~hero', s: w.heroS, x: 0, y: 0, p: w.heroP, r: w.heroR }));
      const h = w.hero; U = w.U = clamp(T, 8, 128); G = 36 * U / 3600;
      if (h) {
        const sp = S[h.s], q = h.p.area, b = (q && q[3] > 0 && q) || sp.box || [0, 0, sp.w, sp.h]; U = clamp(Math.max(tw, th, Math.round(b[3] * .8)), 8, 128); G = 36 * U / 3600; w.U = U;
        const p = h.p; w.abil = { ...p, jumps: p.jumps + (w.got.jumps || 0), wall: p.wall || w.got.wall, dash: p.dash || w.got.dash, attack: p.attack || w.got.attack || '' };
        if (from < 0 && !old) { w.max = p.hearts; w.hearts = p.hearts; }
        const put = (x, foot) => { h.x = Math.round(x - h.w / 2); h.y = Math.round(foot - h.h); };
        const onto = e => { put(midX(part(e)), side || e.k === 'zone' ? e.y + e.h : Math.min(RH, e.y + e.h + (e.hard ? h.h + 1 : 0))); if (old) h.flip = old.flip; };
        const back = from >= 0 && from !== i ? w.ents.find(e => e.k === 'door' && e.p.to === from) : null, target = at && w.ents.find(e => e.id === at);
        if (edge && old) { // walked across the border: keep the height, step in from the other side
          const E = { l: [RW - h.w - 1, old.y], r: [1, old.y], u: [old.x, RH - h.h - 1], d: [old.x, 1] }[edge]; h.x = clamp(E[0], 0, RW - h.w); h.y = clamp(E[1], side ? -h.h : 0, RH - h.h); h.vx = old.vx; h.vy = edge === 'u' && side ? Math.min(old.vy, -G * 24) : old.vy; h.flip = old.flip; h.face = old.face;
        } else if (Array.isArray(at)) { h.x = at[0]; h.y = at[1]; }
        else if (target) onto(target); else if (back) onto(back); else if (!spot) freeSpot(h);
        unstick(h); if (old && !edge) h.face = old.face; if (h.flip && h.face === 'r') h.face = 'l';
        h.air = grounded(h) ? 0 : 9; h.ground = !h.air; h.safe = [h.x, h.y]; h.left = w.abil.jumps - 1; h.dashes = 1;
        w.ents.forEach(e => { e.touch = e !== h && (!!e.part || meets(h, e)); }); // arriving on a door does not open it again
      } else w.abil = { ...ROLES.player, jump: 0 };
      if (!w.check || (from >= 0 && from !== i)) checkpoint(); // walking into a room is progress worth keeping
      if (from !== i || !old) { if (R.song != null) w.out.push(['m', R.song]); }
      const first = !w.first; w.first = true; if (first) cast('begin'); cast('start');
    }
    function freeSpot(h) {
      for (let c = 0; c < cols; c++) for (let r = rows; r > 0; r--) { h.x = Math.round(c * tw + (tw - h.w) / 2); h.y = r * th - h.h; if (h.x >= 0 && !blocked(h, h.x, h.y) && (!side || grounded(h))) return; }
      h.x = clamp(tw, 0, Math.max(0, RW - h.w)); h.y = Math.max(0, RH - h.h);
    }
    function go(i, at, edge) { if (!pack.rooms[i] || w.fade) return false; w.fade = { n: 0, to: () => enter(i, at, edge) }; return true; }
    function checkpoint() { const h = w.hero; w.check = { room: w.room, at: h ? [h.x, h.y] : null }; if (w.time > 0) w.out.push(['save']); }

    /* ---------- counters, switches, rules ---------- */
    function setVar(i, v) {
      if (!(i >= 0) || i >= w.vars.length) return; const was = w.vars[i]; v = clamp(Math.round(v), -99999, 99999); if (v === was) return;
      w.vars[i] = v; cast('count', { v: i, was, now: v });
    }
    function flip(ch, to) { if (!ch) return; const v = to === 2 || to == null ? +!w.sw[ch] : +!!to; if (v === w.sw[ch]) return; w.sw[ch] = v; sfx('switch'); cast('switch', { ch, on: v }); }
    const ok = c => c.c === 'var' ? (c.op === '<' ? w.vars[c.v] < c.n : c.op === '=' ? w.vars[c.v] === c.n : w.vars[c.v] >= c.n) : c.c === 'sw' ? w.sw[c.ch] === (c.on == null ? 1 : +c.on) : c.c === 'rnd' ? rnd() * 100 < c.n : true;
    const met = p => !(p.v >= 0) || w.vars[p.v] >= need(p), need = p => p.n > 0 ? p.n : total[p.v] || 1; // 0 means all there are
    function fire(ev, e, x) {
      let any = false;
      (e.rules || []).forEach((r, i) => {
        const o = r.on || {}; if (o.e !== ev) return;
        if (ev === 'count' && !(o.v === x.v && x.was < o.n && x.now >= o.n)) return;
        if (ev === 'switch' && !(o.ch === x.ch && (o.on == null ? 1 : +o.on) === x.on)) return;
        if (ev === 'timer' && w.rt % Math.max(1, Math.round((o.n || 1) * 60))) return;
        if (ev === 'meet' && o.s !== x) return;
        const k = w.room + ':' + e.id + ':' + i; if (r.once && w.once[k]) return;
        const yes = (r.if || []).every(ok); if (yes && r.once) w.once[k] = 1;
        const list = yes ? r.do : r.el; if (list && list.length) { any = true; run(list, e); }
      });
      return any;
    }
    const roomThing = { id: '@room', x: 0, y: 0, w: 0, h: 0, up: 0 }, gameThing = { id: '@game', x: 0, y: 0, w: 0, h: 0, up: 0 };
    function cast(ev, x) { roomThing.rules = w.R && w.R.rules; gameThing.rules = pack.rules; for (const e of [...w.ents]) if (!e.hid || ev !== 'timer') fire(ev, e, x); fire(ev, roomThing, x); fire(ev, gameThing, x); }
    function run(list, self) { w.scripts.push({ self, wait: 0, stack: [{ list, i: 0 }] }); }
    function pump() {
      for (const s of [...w.scripts]) {
        if (s.wait > 0) { s.wait--; continue; }
        let n = 0;
        while (s.stack.length && !w.say && !w.fade && w.state === 'play' && n++ < 200) { const f = s.stack[s.stack.length - 1]; if (f.i >= f.list.length) { s.stack.pop(); continue; } if (act(f.list[f.i++], s)) break; }
        if (!s.stack.length) { const i = w.scripts.indexOf(s); if (i >= 0) w.scripts.splice(i, 1); }
        if (w.say || w.fade) break;
      }
    }
    const who = (a, me) => a.who == null || a.who === 'me' ? (me.s == null ? [] : [me]) : a.who === 'hero' ? (w.hero ? [w.hero] : []) : w.ents.filter(e => e.s === a.who);
    function act(a, s) { // one step of a rule; true means "wait here"
      const me = s.self, n = a.n == null ? 1 : a.n;
      switch (a.a) {
        case 'add': setVar(a.v, w.vars[a.v] + n); break;
        case 'set': setVar(a.v, a.n || 0); break;
        case 'say': talk(a.t, me); return true;
        case 'ask': talk(a.t, me, a.o, s); return true;
        case 'go': return go(a.r, a.at || '');
        case 'snd': w.out.push(['s', a.i]); break;
        case 'song': w.out.push(['m', a.i]); break;
        case 'hide': who(a, me).forEach(e => { if (e.k === 'player') return; forGood(e); puff(midX(e), midY(e), 6, S[e.s].c); drop(e); }); break;
        case 'show': who(a, me).forEach(e => { if (e.hid) { e.hid = 0; puff(midX(e), midY(e), 6, S[e.s].c); } }); break;
        case 'make': birth(a.s, midX(me.s == null && w.hero ? w.hero : me), (me.s == null && w.hero ? w.hero.y : me.y) - 2); break;
        case 'heal': w.hearts = Math.min(w.max, w.hearts + n); sfx('heart'); break;
        case 'hurt': if (w.hero) { w.hero.inv = 0; hurt(n, me); } break;
        case 'give': give(a.what); break;
        case 'sw': flip(a.ch, a.to); break;
        case 'shake': w.shake = 24; break;
        case 'wait': s.wait = Math.max(1, Math.round(n * 60)); return true;
        case 'win': win(); return true;
        case 'lose': lose(); return true;
        case 'save': checkpoint(); break;
        case 'hop': if (w.hero) { w.hero.vy = -leap(a.n || 3); w.hero.air = 9; w.hero.ground = false; w.hero.climb = 0; } break;
        case 'look': who(a, me).forEach(e => look(e, a.s)); break;
        case 'anim': who(a, me).forEach(e => { e.play = key(a.t); e.loop = !!a.loop; e.at = 0; }); break;
        case 'slide': who(a, me).forEach(e => { const m = Math.max(1, Math.round((a.secs == null ? .5 : a.secs) * 60)); e.trip = { x: (a.x || 0) * T / m, y: (a.y || 0) * T / m, n: m }; }); break;
      }
      return false;
    }
    function look(e, s) { // turn into another thing, for good
      if (!S[s]) return; const n = make({ id: e.id, s, x: 0, y: 0, f: e.flip, b: e.back, p: e === w.hero ? { ...w.heroP, k: 'player' } : null }); n.x = Math.round(midX(e) - n.w / 2); n.y = e.y + e.h - n.h; n.hx = n.x; n.hy = n.y; n.touch = true;
      const i = w.ents.indexOf(e); drop(e); if (i >= 0) { w.ents.splice(i, 0, n); if (n.hard) hard.push(n); } if (!String(e.id).startsWith('~')) (w.turned[rid(w.room)] || (w.turned[rid(w.room)] = {}))[e.id] = S[s].id;
      if (e === w.hero) { w.hero = n; w.heroS = s; Object.assign(n, { x: e.x, y: e.y + e.h - n.h, left: 0, dashes: 1, safe: e.safe }); }
      if (w.hero && n.hard === 1 && hit(n, w.hero)) unstick(w.hero);
    }
    function birth(s, x, y) { const e = make({ id: '~' + ++uid, s, x: 0, y: 0 }); if (!e) return null; e.x = Math.round(x - e.w / 2); e.y = Math.round(y - e.h / 2); e.hx = e.x; e.hy = e.y; if (e.k === 'pickup' && side) { e.falls = 1; e.vy = -leap(1.2); e.wait = 14; } return add(e); }
    function give(what) {
      if (what === 'heart') { w.max++; w.hearts = w.max; } else if (what === 'jumps') { w.got.jumps = (w.got.jumps || 0) + 1; w.abil.jumps++; }
      else if (what === 'swing' || what === 'shoot') w.got.attack = w.abil.attack = what; else if (what) w.got[what] = w.abil[what] = 1;
      sfx('power');
    }
    function talk(text, e, opts, script) {
      const t = String(text || '').replace(/\{([^{}]+)\}/g, (m, n) => { const i = V.findIndex(v => v.name.toLowerCase() === n.trim().toLowerCase()); return i < 0 ? m : w.vars[i]; });
      w.say = { s: e && e.s != null ? e.s : -1, id: e && e.id, name: e && e.p && e.p.name || '', pages: pages(t, w.sayW), p: 0, n: 0, opts: opts && opts.length ? opts : null, sel: 0, script }; w.near = null;
    }
    w.pays = q => !q || !(q.v >= 0) || w.vars[q.v] >= (q.n || 1); // an answer can have a price
    function hearSay(I, P) {
      const s = w.say, page = s.pages[s.p] || '', len = page.length; s.t = (s.t || 0) + 1;
      if (s.n < len) { const was = s.n | 0; s.n = Math.min(len, s.n + .7); if ((s.n | 0) !== was && (s.n | 0) % 3 === 1 && /\S/.test(page[s.n | 0] || '')) sfx('talk'); }
      const last = s.p >= s.pages.length - 1, ask = last && s.opts && s.n >= len;
      if (ask) { if (P.u) s.sel = (s.sel + s.opts.length - 1) % s.opts.length; if (P.d) s.sel = (s.sel + 1) % s.opts.length; }
      const pick = ask && I.pick != null && I.pick >= 0 ? I.pick : ask && (P.a || P.b) ? s.sel : -1;
      if (ask) { if (pick < 0) return; const f = s.opts[pick]; if (!w.pays(f)) { sfx('clink'); return; } w.say = null; sfx('blip'); if (f && f.v >= 0) setVar(f.v, w.vars[f.v] - (f.n || 1)); if (f && f.do && f.do.length) (s.script ? s.script.stack : (run([], roomThing), w.scripts[w.scripts.length - 1].stack)).push({ list: f.do, i: 0 }); return; }
      if (!(P.a || P.b || I.tap) || s.t < 8) return;
      if (s.n < len) s.n = len; else if (!last) { s.p++; s.n = 0; } else w.say = null;
    }

    /* ---------- the player ---------- */
    const leap = tiles => Math.sqrt(2 * G * tiles * U) + G / 2;
    function heroSide(e, I, P) {
      const a = w.abil, max = a.speed * U / 60, cx = Math.floor(midX(e) / tw), rung = y => wallAt(cx, Math.floor(y / th)) === 4;
      for (const k of ['lock', 'buf', 'cool', 'swing', 'pushing']) if (e[k] > 0) e[k]--;
      const want = e.lock > 0 ? 0 : a.auto && !e.climb ? 1 : I.r - I.l; if (P.a) e.buf = 8; if (want && !(e.swing > 0)) e.flip = want < 0;
      const dir = e.flip ? -1 : 1;
      if (P.c && a.dash && !e.dash && e.dashes > 0) { e.dash = 9; e.dashes--; e.climb = 0; sfx('dash'); }
      if (e.dash > 0) {
        e.dash--; e.vy = 0; const b = moveX(e, dir * Math.max(max * 2.5, U * .22)); if (b && b.k === 'block' && b.p.does === 'break') smash(b);
        if (w.t % 2) w.fx.push({ x: midX(e) - dir * e.w / 2, y: midY(e) + (rnd() - .5) * e.h * .6, vx: -dir * .2, vy: 0, n: 10, c: S[e.s].c }); if (!e.dash) e.vx = dir * max; e.ground = !!grounded(e); e.air = e.ground ? 0 : 9; return;
      }
      let lad = rung(e.y + e.h - 1) || rung(e.y + e.h / 2);
      if (!e.climb && !(e.lock > 0) && ((lad && I.u && e.vy > -G * 8) || (I.d && !P.a && e.ground && rung(e.y + e.h) && !blocked(e, e.x, e.y + 1)))) { e.climb = 1; if (I.d && !lad) e.y++; lad = true; e.vx = 0; const gx = Math.round(cx * tw + (tw - e.w) / 2); if (!blocked(e, gx, e.y)) e.x = gx; }
      if (e.climb) {
        if (!lad) e.climb = 0;
        else if (P.a) { e.climb = 0; if (!I.d) jump(e, a.jump * .8); }
        else { e.vy = 0; const v = (I.d - I.u) * 4.5 * U / 60; e.vx = 0; moveX(e, want * max * .5); const b = v && moveY(e, v); e.going = v || want; if (I.d && b) e.climb = 0; e.ground = false; e.air = 0; e.left = a.jumps - 1; e.dashes = 1; if (e.climb) return; }
      }
      // Water carries: slower, but free to go up and down. A tap on jump is a stroke, holding it (or up) rises to the top and stays there. With the head out, jump is a real jump.
      const wet = sea(e, e.y + e.h * .55), top = wet && !sea(e, e.y); if (wet !== !!e.wet) { e.wet = wet; if (Math.abs(e.vy) > 5 * U / 60) { sfx('splash'); puff(midX(e), e.y + e.h * .5, 9, '#fff', 1.1); } }
      if (wet) {
        const slow = max * .6, up = I.u || I.a, to = (up ? top ? 0 : -4.2 : I.d ? 4.2 : 2) * U / 60; if (!(e.lock > 0)) e.vx += clamp(want * slow - e.vx, -slow / 8, slow / 8); e.grip = 0; e.left = a.jumps - 1; e.dashes = 1; e.air = top ? 0 : 9; e.going = want || I.u || I.a || I.d;
        if (e.buf > 0 && a.jump > 0) { if (top) jump(e, a.jump); else { e.vy = -leap(.5); e.buf = 0; e.rise = 0; sfx('swim'); } } else e.vy = dive(e.vy, to, top && up ? 1.2 : .3);
        if (!top && w.t % 50 === 0 && !pack.calm) w.fx.push({ x: midX(e) + dir * e.w * .3, y: e.y + 3, vx: 0, vy: -.3, n: 30, c: '#fff', up: 1 }); return drift(e);
      }
      const acc = max / (e.ground ? 5 : 8); if (!(e.lock > 0)) e.vx += clamp(want * max * (e.pushing > 0 ? .5 : 1) - e.vx, -acc, acc);
      // Walls can be climbed, the edge of the room cannot, and neither can the sky above it.
      const grip = a.wall && !e.ground && e.y + e.h > 0 ? (e.x + e.w < RW && blocked(e, e.x + 1, e.y) ? 1 : e.x > 0 && blocked(e, e.x - 1, e.y) ? -1 : 0) : 0; e.grip = grip && want === grip && e.vy > 0 ? grip : 0;
      if (e.grip) e.vy = Math.min(e.vy, 2.6 * U / 60);
      if (e.buf > 0 && a.jump > 0) {
        if (e.air <= 6) { jump(e, a.jump); puff(midX(e), e.y + e.h, 3, '#fff', .5); }
        else if (grip) { jump(e, a.jump * .92); e.vx = -grip * max * 1.25; e.flip = grip > 0; e.lock = 9; }
        else if (e.left > 0) { e.left--; jump(e, a.jump * .85); puff(midX(e), e.y + e.h, 6, '#fff', .8); }
      }
      if (e.rise && !I.a && e.vy < 0) { e.vy *= .45; e.rise = 0; } if (e.vy >= 0) e.rise = 0; // let go early, jump lower
      e.vy = Math.min(e.vy + G * (e.vy > 0 ? 1.2 : 1), 21 * U / 60);
      if (P.d && e.ground && !blocked(e, e.x, e.y + 1)) { e.y++; e.air = 9; } // down through a ledge
      drift(e);
    }
    function drift(e) { // goes where it is going, and notes what it stands on
      const a = w.abil; if (moveX(e, e.vx)) e.vx = 0;
      const vy = e.vy, b = moveY(e, vy);
      if (b) { e.vy = 0; if (vy > 0) { if (e.air > 8 && vy > G * 14) { sfx('land'); puff(midX(e), e.y + e.h, 4, '#fff', .5); } } else { e.rise = 0; if (b.k === 'block') { if (b.p.does === 'break') smash(b); fire('hit', b); } } }
      const g = e.vy >= 0 && grounded(e); e.ground = !!g;
      if (g) { e.air = 0; e.left = a.jumps - 1; e.dashes = 1; if (w.t % 12 === 0 && !(g.k) && walls && wallUnder(e)) e.safe = [e.x, e.y]; if (g.k === 'block' && g.p.does === 'crumble' && !g.tim) g.tim = 34; } else e.air = (e.air || 0) + 1;
    }
    const wallUnder = e => { const r = Math.floor((e.y + e.h) / th), a = wallAt(Math.floor(e.x / tw), r), b = wallAt(Math.floor((e.x + e.w - 1) / tw), r); return (a === 1 || a === 2) && (b === 1 || b === 2); };
    function jump(e, tiles) { e.vy = -leap(tiles); e.buf = 0; e.air = 9; e.rise = 1; e.ground = false; sfx('jump'); }
    function heroTop(e, I, P) {
      const a = w.abil; for (const k of ['lock', 'cool', 'swing', 'pushing']) if (e[k] > 0) e[k]--;
      let dx = I.r - I.l, dy = I.d - I.u; if (e.swing > 6) dx = dy = 0; if (e.lock > 0) { dx = e.kx; dy = e.ky; }
      else if (dx || dy) { const keep = (e.face === 'l' && dx < 0) || (e.face === 'r' && dx > 0) || (e.face === 'u' && dy < 0) || (e.face === 'd' && dy > 0); if (!keep) e.face = dx ? (dx < 0 ? 'l' : 'r') : dy < 0 ? 'u' : 'd'; e.flip = dx ? dx < 0 : e.flip; }
      if (P.c && a.dash && !e.dash && !(e.cool2 > 0) && (dx || dy)) { e.dash = 9; e.cool2 = 26; sfx('dash'); } if (e.cool2 > 0) e.cool2--; if (e.dash > 0) e.dash--;
      const v = a.speed * U / 60 * (e.dash > 0 ? 2.4 : e.lock > 0 ? 1.5 : 1) * ((e.wet = sea(e, e.y + e.h - 1)) ? .6 : 1) / (dx && dy ? Math.SQRT2 : 1); e.going = dx || dy;
      const bx = dx && moveX(e, dx * v), by = dy && moveY(e, dy * v);
      e.rise = dy < 0; e.into = dy < 0 && by || null; if (bx && !dy) corner(e, dx, 0); if (by && !dx) corner(e, 0, dy); // a thumb is never lined up exactly with a doorway
      const b = bx && bx.k === 'block' ? bx : by && by.k === 'block' ? by : null;
      if (b && b.p.does === 'push' && !b.trip) { e.pushing = 4; if (b === e.pushes) { if (++e.pushT > 8) { e.pushT = 0; const X = bx ? Math.sign(dx) * tw : 0, Y = bx ? 0 : Math.sign(dy) * th; if (canGo(b, X, Y)) { b.trip = { x: X / 14, y: Y / 14, n: 14 }; sfx('step'); } } } else { e.pushes = b; e.pushT = 0; } } else e.pushes = null;
      if (b && b.p.does === 'break' && e.dash > 0) smash(b);
      if (w.t % 12 === 0) e.safe = [e.x, e.y];
    }
    function canGo(b, X, Y) { const t = { ...b, x: b.x + X, y: b.y + Y }; if (blocked(b, t.x, t.y)) return false; return !w.ents.some(e => e !== b && !e.hid && (e.k === 'enemy' || e.hard === 1) && hit(t, e)); }
    function corner(e, dx, dy) {
      for (let k = 1, m = Math.max(3, Math.round((dx ? e.h : e.w) * .6)); k <= m; k++) for (const s of [-1, 1]) {
        if (dx && !blocked(e, e.x + dx, e.y + s * k) && !blocked(e, e.x, e.y + s)) { e.y += s; return; } if (dy && !blocked(e, e.x + s * k, e.y + dy) && !blocked(e, e.x + s, e.y)) { e.x += s; return; }
      }
    }
    const DIR = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] };
    function attack(e) {
      const a = w.abil; if (!a.attack || e.cool > 0) return; const [dx, dy] = side ? [e.flip ? -1 : 1, 0] : DIR[e.face];
      if (a.attack === 'shoot') { e.cool = 13; e.swing = 8; shoot(e, a.shot, dx, dy, 1); return; }
      e.swing = 13; e.cool = 18; e.cut = new Set(); sfx('swing');
    }
    function zone(e) { // the reach of a swing
      const r = Math.round(U * 1.1), [dx, dy] = side ? [e.flip ? -1 : 1, 0] : DIR[e.face], top = e.y - e.up, H = e.h + e.up;
      return dx ? { x: dx > 0 ? e.x + e.w - 2 : e.x - r + 2, y: top - 3, w: r, h: H + 5, up: 0 } : { x: e.x - 4, y: dy > 0 ? e.y + e.h - 2 : top - r + 2, w: e.w + 8, h: r, up: 0 };
    }
    function cut(e) {
      const z = zone(e), d = side ? (e.flip ? -1 : 1) : DIR[e.face][0];
      for (const f of [...w.ents]) if (f !== e && !f.hid && !f.dead && !e.cut.has(f) && hit(z, f)) { if (f.k === 'shot' && !f.mine) { drop(f); puff(midX(f), midY(f), 4, '#fff'); continue; } e.cut.add(f); strike(f, 1, d || (midX(f) < midX(e) ? -1 : 1)); }
    }
    w.reachOf = () => w.hero && w.hero.swing > 3 && w.abil.attack === 'swing' ? { ...zone(w.hero), d: side ? (w.hero.flip ? 'l' : 'r') : w.hero.face } : null;
    function shoot(e, s, dx, dy, mine, speed = 11) {
      const m = Math.hypot(dx, dy) || 1, v = speed * U / 60, z = Math.max(3, Math.round(U / 5));
      const b = S[s] ? make({ id: '~' + ++uid, s, x: 0, y: 0 }) : { id: '~' + ++uid, s: -1, w: z, h: z, up: 0, bx: 0, by: 0, rules: [], at: 0, rx: 0, ry: 0, inv: 0 };
      Object.assign(b, { k: 'shot', p: {}, hard: 0, mine, vx: dx / m * v, vy: dy / m * v, n: 110, flip: dx < 0, hid: 0, x: Math.round(midX(e) + dx / m * e.w / 2 - b.w / 2), y: Math.round(midY(e) + dy / m * e.h / 2 - b.h / 2) }); w.ents.push(b); sfx('shoot');
    }
    function hurt(n, from) {
      const e = w.hero; if (!e || e.inv > 0 || !(n > 0) || e.dead || w.state !== 'play') return;
      w.hearts -= n; sfx('hurt'); w.shake = 9; w.stop = 4; e.climb = 0; e.dash = 0; const d = from && from.w ? (midX(e) < midX(from) ? -1 : 1) : e.flip ? 1 : -1;
      if (w.hearts <= 0) { w.hearts = 0; die(); return; }
      e.inv = 80; e.pain = 18; e.lock = 12; if (side) { e.vy = -leap(.7); e.vx = d * w.abil.speed * U / 60; e.ground = false; e.air = 9; } else { const X = midX(e) - midX(from || e), Y = midY(e) - midY(from || e), m = Math.hypot(X, Y) || 1; e.kx = Math.abs(X / m) > .4 ? Math.sign(X) : 0; e.ky = Math.abs(Y / m) > .4 ? Math.sign(Y) : 0; e.lock = 9; }
    }
    function die() { const e = w.hero; if (e.dead) return; e.dead = 46; e.inv = 0; w.deaths++; e.vy = side ? -leap(1.4) : 0; w.scripts = []; w.say = null; }
    function again() {
      if (w.lives > 0 && --w.lives === 0) { lose(); return; }
      const c = w.check, i = c.room, gone = goneIn(i); for (const o of pack.rooms[i].objs) if (kindOf(o) === 'enemy') delete gone[o.id];
      w.fade = { n: 14, to: null }; w.hearts = w.max; w.hero = null; w.room = i; enter(i, c.at || ''); w.hearts = w.max; cast('died');
    }
    // The last coin or the goal may still have something to say: the ending waits for its rules.
    const soon = e => { if (!w.ending) w.ending = { by: e, n: 0 }; }, ending = () => { const q = w.ending; if (q && !w.say && !w.fade && (!w.scripts.some(s => s.self === q.by) || ++q.n > 600)) win(); };
    function win() { if (w.state !== 'play') return; w.state = 'won'; w.end = 0; sfx('win'); w.out.push(['m', -1], ['won']); }
    function lose() { if (w.state !== 'play') return; w.state = 'lost'; w.end = 0; sfx('lose'); w.out.push(['m', -1], ['lost']); }

    /* ---------- everything else ---------- */
    function take(e) {
      const p = e.p; if (p.gives === 'heart') { if (w.hearts >= w.max) return; w.hearts = Math.min(w.max, w.hearts + p.n); sfx('heart'); } else if (p.gives === 'power') give(p.what); else sfx('coin');
      puff(midX(e), midY(e), 7, S[e.s].c); fire('gone', e);
      if (p.back) { e.hid = 1; e.tim = Math.round(p.back * 60); } else { forGood(e); drop(e); }
      if (p.gives === 'count') setVar(p.v, w.vars[p.v] + p.n);
      if (w.collect && !left()) soon(e);
    }
    const left = () => reach.some(i => pack.rooms[i].objs.some(o => { const p = roleOf(o); return kindOf(o) === 'pickup' && p.gives === 'count' && p.v >= 0 && !asked[p.v] && !p.back && !goneIn(i)[o.id]; }));
    function strike(e, n, d) { // hit by the player: a stomp, a swing or a shot
      if (e.k === 'enemy') {
        if (e.inv > 0) return; fire('hit', e); if (!(e.p.hp > 0)) { sfx('clink'); e.inv = 10; return; }
        e.hp -= n; e.inv = 14; e.pain = 10; w.stop = 3; sfx('hit'); if (e.hp <= 0) beat(e); else if (side && d) { e.vx = d * U * .1; e.lock = 7; }
      } else if (e.k === 'block' && e.p.does === 'break') { fire('hit', e); smash(e); } else if (e.k === 'switch' && e.p.how === 'hit') flip(e.p.ch, 2); else fire('hit', e);
    }
    function beat(e) { if (e.dead) return; e.dead = 22; e.hard = 0; e.vy = side ? -leap(.6) : 0; sfx('boom'); puff(midX(e), midY(e), 10, S[e.s].c, 1.4); if (!e.p.back) forGood(e); if (e.p.drop >= 0) birth(e.p.drop, midX(e), e.y); fire('gone', e); }
    function smash(e) { if (e.dead) return; e.dead = 1; e.hard = 0; forGood(e); sfx('boom'); puff(midX(e), midY(e), 12, S[e.s].c, 1.3); if (e.p.drop >= 0) birth(e.p.drop, midX(e), e.y); fire('gone', e); drop(e); }
    function meet(h, e) { // player touches an enemy
      if (e.dead) return; const above = side && h.vy > 0 && h.y + h.h - h.vy - 2 <= e.y + Math.max(3, e.h * .5);
      if (above && e.p.stomp) { h.vy = -leap(1.5); h.rise = 0; h.air = 9; h.left = w.abil.jumps - 1; h.dashes = 1; if (e.p.hp > 0) strike(e, 1, 0); else { sfx('spring'); fire('hit', e); } return; }
      if (e.p.hurts && !(e.inv > 0)) hurt(e.p.hurts, e);
    }
    const WAY = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
    function path(e, p, soft) { // to and fro along a line, or round in a circle; returns whole-pixel offset from home
      const sp = p.speed * U / 60, len = Math.max(1, Math.abs(p.range || 3) * T);
      if (p.way === 'round') { e.u += sp / len; return [Math.round(Math.cos(e.u) * len), Math.round(Math.sin(e.u) * len)]; }
      if (e.rest > 0) e.rest--; else { e.u += e.ud * sp; if (e.u >= len) { e.u = len; e.ud = -1; e.rest = soft ? 0 : 24; } else if (e.u <= 0) { e.u = 0; e.ud = 1; e.rest = soft ? 0 : 24; } }
      const [dx, dy] = WAY[p.way] || WAY.right, k = soft ? (1 - Math.cos(Math.PI * e.u / len)) / 2 * len : e.u; return [Math.round(k * dx), Math.round(k * dy)];
    }
    function foe(e) {
      const p = e.p, sp = p.speed * U / 60, h = w.hero && !w.hero.dead ? w.hero : null, dx = h ? midX(h) - midX(e) : 0, dy = h ? midY(h) - midY(e) : 0, sees = h && Math.hypot(dx, dy) < p.sees * T;
      const face = d => { if (d) { e.flip = d < 0; e.face = d < 0 ? 'l' : 'r'; } };
      if (p.move === 'fly') { const x = e.x, [X, Y] = path(e, p, 1); e.x = e.hx + X; e.y = e.hy + Y; if (e.x !== x) face(e.x - x); e.going = 1; }
      else if (side && p.move !== 'still' || (side && e.k === 'enemy')) {
        if (e.lock > 0) { e.lock--; moveX(e, e.vx); }
        else if (p.move === 'patrol' || (p.move === 'chase' && !sees)) {
          const d = e.flip ? -1 : 1, foot = e.x + (d > 0 ? e.w : -1); let turn = p.range > 0 && Math.abs(e.x + d - e.hx) > p.range * T && Math.sign(e.x - e.hx) === d;
          if (p.move === 'patrol') { if (e.ground && !turn) { const probe = { ...e, x: foot, w: 1 }; turn = !blocked(probe, probe.x, e.y + 1) && !ledge(probe) && !blocked(probe, probe.x, e.y + 2); } if (turn || (moveX(e, d * sp))) e.flip = !e.flip; e.going = 1; } else e.going = 0;
        } else if (p.move === 'chase') { if (Math.abs(dx) > 3) { face(dx); const b = moveX(e, Math.sign(dx) * sp); if (b && e.ground) e.vy = -leap(1.3); } e.going = 1; }
        else if (p.move === 'hop') { if (e.ground) { e.t++; if (sees) face(dx); if (e.t > 52) { e.t = 0; e.vy = -leap(1.7); e.ground = false; } } else if (moveX(e, (e.flip ? -1 : 1) * sp * 1.5)) e.flip = !e.flip; }
        e.vy = fall(e, 20); if (moveY(e, e.vy)) e.vy = 0; e.ground = !!(e.vy >= 0 && grounded(e)); if (e.y > RH + 40) { drop(e); return; }
      } else if (!side && p.move !== 'still') {
        let X = 0, Y = 0;
        if ((p.move === 'chase' || p.move === 'hop') && sees) { X = Math.abs(dx) > 2 ? Math.sign(dx) : 0; Y = Math.abs(dy) > 2 ? Math.sign(dy) : 0; }
        else if (p.move === 'patrol') { const d = e.back2 ? -1 : 1, [a, b] = WAY[p.way] || WAY.right; X = a * d; Y = b * d; const far = (e.x - e.hx) * a + (e.y - e.hy) * b; if ((p.range > 0 && far > p.range * T && d > 0) || (d < 0 && far <= 0 && p.range > 0)) e.back2 = !e.back2; }
        else if (p.move !== 'patrol') { if (--e.rest <= 0) { const q = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]][rnd() * 5 | 0]; [e.kx, e.ky] = q; e.rest = 30 + rnd() * 50 | 0; } X = (e.kx || 0) * .5; Y = (e.ky || 0) * .5; } // wander until it sees you
        if (e.lock > 0) { e.lock--; X = Y = 0; } const v = sp / (X && Y ? Math.SQRT2 : 1), b1 = X && moveX(e, X * v), b2 = Y && moveY(e, Y * v); if (p.move === 'patrol' && (b1 || b2)) e.back2 = !e.back2;
        if (X || Y) e.face = Math.abs(X) >= Math.abs(Y) ? (X < 0 ? 'l' : 'r') : Y < 0 ? 'u' : 'd'; if (X) e.flip = X < 0; e.going = X || Y;
      }
      if (p.fires > 0 && h) { e.gun = (e.gun || 0) + 1; if (e.gun >= p.fires * 60 && Math.hypot(dx, dy) < Math.max(p.sees, 4) * T * 1.6) { e.gun = 0; if (p.aim || !side) { shoot(e, p.shot, dx, dy, 0, 6); face(dx); } else shoot(e, p.shot, e.flip ? -1 : 1, 0, 0, 6); e.swing = 12; } }
      if (e.swing > 0) e.swing--;
    }
    function block(e) {
      const p = e.p;
      if (p.does === 'move') { if (p.ch && !w.sw[p.ch]) return; const [X, Y] = path(e, p); shove(e, e.hx + X - e.x, e.hy + Y - e.y); }
      else if (p.does === 'crumble') { if (e.tim > 0 && --e.tim === 0) { if (e.hard) { e.hard = 0; e.on = 1; e.tim = 170; sfx('step'); puff(midX(e), midY(e), 6, S[e.s].c); } else if (w.hero && hit(w.hero, e)) e.tim = 1; else { e.hard = p.thin ? 2 : 1; e.on = 0; } } }
      else if (p.does === 'push' && side) { e.vy = fall(e, 20); if (moveY(e, e.vy)) { e.vy = 0; } }
      else if (p.does === 'gate' && !(e.on && w.open[e.id])) { const open = p.ch ? !!w.sw[p.ch] : p.v >= 0 && met(p) && (!p.use || (w.hero && close(w.hero, e, 2))); if (open !== !!e.on) { if (open) { e.on = 1; e.hard = 0; sfx('door'); if (p.v >= 0 && p.use && !p.ch) { setVar(p.v, w.vars[p.v] - need(p)); w.open[e.id] = 1; } } else if (p.ch && !(w.hero && hit(w.hero, e))) { e.on = 0; e.hard = 1; sfx('door'); } } }
    }
    function needs(p) { const v = V[p.v] || { name: '' }, n = need(p) - w.vars[p.v]; talk((p.say || (tongue(pack).right ? 'ينقصك ' + (n > 1 ? n + ' ' : '') : 'Needs ' + (n > 1 ? n + ' more ' : 'a ')) + v.name) + '', null); sfx('clink'); }
    function useDoor(e) { const p = e.p; if (!(p.to >= 0)) return false; if (!met(p)) { needs(p); return true; } if (p.v >= 0 && p.use) { setVar(p.v, w.vars[p.v] - need(p)); p.v = -1; w.open[e.id] = 1; } sfx('door'); return go(p.to, p.at); }
    const usable = e => (e.k === 'talk' && !e.p.auto && e.p.text) || (e.k === 'door' && !e.p.auto && e.p.to >= 0) || (e.k === 'switch' && e.p.how === 'use') || e.rules.some(r => r.on && r.on.e === 'use');
    function use(e) { if (w.hero && e.k === 'talk') { if (midX(w.hero) !== midX(e)) e.flip = midX(w.hero) < midX(e); } if (e.k === 'talk' && e.p.text) talk(e.p.text, e); const ruled = fire('use', e); if (e.k === 'switch') flip(e.p.ch, 2); if (e.k === 'door' && !ruled) useDoor(e); }
    w.label = e => !e ? '' : tongue(pack)(e.k === 'door' ? 'Enter' : e.k === 'talk' ? 'Talk' : 'Use');
    function contacts(h) {
      let best = 1e9; w.near = null;
      for (const e of [...w.ents]) {
        if (e === h || e.hid || e.dead || e.k === 'shot' || w.fade) continue;
        const t = meets(h, e), first = t && !e.touch; e.touch = t;
        if (usable(e) && front(h, e) && close(h, part(e), Math.round(T * .35))) { const q = part(e), d = Math.hypot(midX(h) - midX(q), midY(h) - midY(q)); if (d < best) { best = d; w.near = e; } }
        if (first) fire('touch', e);
        if (!t || w.state !== 'play') continue; const p = e.p;
        if (e.k === 'pickup') { if (!(e.wait > 0)) take(e); } else if (e.k === 'enemy') meet(h, e); else if (e.k === 'hazard') hurt(p.hurts, e);
        else if (e.k === 'door') { if (first && p.auto) useDoor(e); } else if (e.k === 'talk') { if (first && p.auto && p.text) talk(p.text, e); }
        else if (e.k === 'spring') { if (side ? h.vy >= 0 && h.y + h.h <= e.y + e.h : first) { if (side) { h.vy = -leap(p.power); h.y = Math.min(h.y, e.y - h.h + 1); h.rise = 0; h.air = 9; h.ground = false; h.climb = 0; h.left = w.abil.jumps - 1; h.dashes = 1; } else { h.dash = 14; } e.play = 'on'; e.at = 0; e.bump = 10; sfx('spring'); } }
        else if (e.k === 'check') { if (!e.on) { w.ents.forEach(o => { if (o.k === 'check') o.on = 0; }); e.on = 1; e.at = 0; const at = [h.x, h.y]; checkpoint(); w.check.at = at; w.check.id = e.id; w.hearts = Math.max(w.hearts, w.max); sfx('check'); puff(midX(e), e.y, 8, S[e.s].c); } }
        else if (e.k === 'block') { if (first && p.does === 'gate' && p.v >= 0 && !p.ch && !e.on && !met(p)) needs(p); }
        else if (e.k === 'goal') { if (first && !met(p)) needs(p); else if (met(p)) soon(e); }
        else if (e.k === 'switch' && p.how === 'step' && first) flip(p.ch, 2);
      }
    }
    function step(I = {}) {
      const J = { l: +!!I.l, r: +!!I.r, u: +!!I.u, d: +!!I.d, a: +!!I.a, b: +!!I.b, c: +!!I.c, tap: I.tap, pick: I.pick }, was = w.prev || {}, P = { a: J.a && !was.a, b: J.b && !was.b, c: J.c && !was.c, u: J.u && !was.u, d: J.d && !was.d }; w.prev = J; w.t++;
      for (const f of w.fx) { f.x += f.vx; f.y += f.vy; if (!f.up) f.vy += .02; f.n--; } if (w.fx.length) w.fx = w.fx.filter(f => f.n > 0);
      if (w.shake > 0) w.shake--; for (const e of w.ents) pose(e);
      if (w.fade) { if (++w.fade.n === 14 && w.fade.to) { const f = w.fade.to; w.fade = null; f(); w.fade = { n: 14 }; } if (w.fade.n >= 28) w.fade = null; if (w.fade && w.fade.n < 20) return; }
      if (w.state !== 'play') { w.end++; return; }
      if (w.say) { hearSay(J, P); return; }
      if (w.stop > 0) { w.stop--; return; }
      w.time++; w.rt++;
      const h = w.hero;
      for (const e of [...w.ents]) {
        if (e.trip) { const t = e.trip, a = (e.tx || 0) + t.x, b = (e.ty || 0) + t.y, X = Math.round(a), Y = Math.round(b); e.tx = a - X; e.ty = b - Y; if (e.hard) shove(e, X, Y); else { e.x += X; e.y += Y; } if (--t.n <= 0) { e.trip = null; e.tx = e.ty = 0; e.hx = e.x; e.hy = e.y; e.u = 0; } }
        else if (e.k === 'block') block(e);
        if (e.k === 'switch' && e.p.how === 'hold') { const on = +w.ents.some(o => o !== e && !o.dead && !o.hid && (o === h || o.k === 'enemy' || (o.k === 'block' && o.p.does === 'push')) && close(o, e, side ? 1 : 0) && (side || hit(o, e))); if (on !== e.on) { e.on = on; flip(e.p.ch, on); } }
        else if (e.k === 'switch') e.on = w.sw[e.p.ch];
      }
      if (h) {
        if (h.dead) { if (side) { h.vy += G; h.y += Math.round(h.vy); } if (--h.dead <= 0) { again(); return; } }
        else {
          if (h.inv > 0) h.inv--; if (h.pain > 0) h.pain--;
          if (w.near && (P.b || (side ? P.u && !h.climb : P.a))) { use(w.near); if (w.say || w.fade) return pump(); }
          else if ((P.b || (!side && P.a)) && w.abil.attack) attack(h);
          (side ? heroSide : heroTop)(h, J, P); if (h.swing > 3 && w.abil.attack === 'swing' && h.cut) cut(h);
        }
      }
      for (const e of [...w.ents]) {
        if (e.hid) { if (e.tim > 0 && --e.tim === 0) e.hid = 0; continue; }
        if (e.inv > 0 && e !== h) e.inv--; if (e.pain > 0 && e !== h) e.pain--; if (e.bump > 0) e.bump--; if (e.wait > 0) e.wait--;
        if (e.dead && e !== h) { if (side) { e.vy += G; e.y += Math.round(e.vy); } if (--e.dead <= 0) drop(e); continue; }
        if (e.trip) continue;
        if (e.k === 'enemy' || (e.k === 'hazard' && e.p.move !== 'still')) foe(e);
        else if (e.k === 'shot') {
          const b = blocked(e, Math.round(e.x + e.vx), Math.round(e.y + e.vy)); e.rx += e.vx; e.ry += e.vy; const X = Math.round(e.rx), Y = Math.round(e.ry); e.rx -= X; e.ry -= Y; e.x += X; e.y += Y;
          if (b || --e.n <= 0) { if (e.mine && b && b.k) strike(b, 1, Math.sign(e.vx)); puff(midX(e), midY(e), 3, '#fff', .6); drop(e); continue; }
          if (e.mine) { const f = w.ents.find(o => o !== e && !o.hid && !o.dead && (o.k === 'enemy' || (o.k === 'switch' && o.p.how === 'hit') || (o.k !== 'player' && o.k !== 'shot' && o.rules.some(r => r.on && r.on.e === 'hit'))) && hit(e, o)); if (f) { strike(f, 1, Math.sign(e.vx)); drop(e); } }
          else if (h && !h.dead && hit(e, h)) { if (!(h.inv > 0)) hurt(1, e); drop(e); }
        } else if (e.falls) { e.vy = fall(e, 12); if (moveY(e, e.vy)) { e.vy = 0; } }
        for (const r of e.rules) if (r.on && r.on.e === 'meet') { const o = w.ents.find(o => o.s === r.on.s && o !== e && !o.hid && !o.dead && (e.hard || o.hard ? close(e, o, 1) : hit(e, o))); const k = 'm' + r.on.s; if (o && !e[k]) fire('meet', e, r.on.s); e[k] = !!o; }
      }
      if (h && !h.dead && w.hero === h) {
        contacts(h);
        if (!(h.inv > 0) && w.state === 'play') { // spikes: only when really in them
          const m = Math.min(3, Math.floor(Math.min(tw, th) / 4)); let ouch = false; for (let cy = Math.floor((h.y + m) / th), r1 = Math.floor((h.y + h.h - m) / th); cy <= r1; cy++) for (let cx = Math.floor((h.x + m) / tw), c1 = Math.floor((h.x + h.w - 1 - m) / tw); cx <= c1; cx++) if (wallAt(cx, cy) === 3) ouch = true; if (ouch) hurt(1, null);
        }
        const X = w.R.exits || {}, mx = midX(h), my = midY(h);
        if (!w.fade && w.state === 'play') { if (mx < 0 && X.l != null) go(X.l, '', 'l'); else if (mx > RW && X.r != null) go(X.r, '', 'r'); else if (my < 0 && X.u != null) go(X.u, '', 'u'); else if (my > RH && X.d != null) go(X.d, '', 'd'); else if (h.y > RH + 8) { h.inv = 0; const s = h.safe; hurt(1, null); if (!h.dead && s) { h.x = s[0]; h.y = s[1]; h.vx = h.vy = 0; h.lock = 0; w.fade = { n: 14 }; } else if (h.dead) h.dead = 20; } }
      }
      cast('timer'); pump(); ending();
    }
    w.tap = id => { const e = w.ents.find(o => o.id === id); if (!e || w.say || w.fade || w.state !== 'play') return false; if (fire('tap', e)) return true; if (w.hero) return false; // with nobody to walk around, a tap is the player
      if (usable(e)) use(e); else if (e.k === 'pickup') take(e); else if (e.k === 'enemy' || e.k === 'block') strike(e, 1, 0); else return false; return true; };

    /* ---------- which picture ---------- */
    function pose(e) {
      e.at += 1000 / 60; const sp = S[e.s]; if (!sp) return; const c = sp.clip;
      let m = 'idle'; const left = !!e.flip && (side || e.face === 's'); if (e.play && !clipFor(sp, e.play, side, e.face)[2]) e.play = null;
      if (e.play) m = e.play;
      else if (e.dead) m = 'die'; else if (e.pain > 0) m = 'hurt';
      else if (e.k === 'player' && side) m = e.swing > 0 ? 'attack' : e.dash > 0 ? 'dash' : e.climb ? 'climb' : e.wet && !e.ground ? 'swim' : e.grip ? 'wall' : e.air > 3 ? (e.vy < 0 ? 'jump' : 'fall') : e.pushing > 0 ? 'push' : Math.abs(e.vx) > .2 ? 'run' : 'idle';
      else if (e.k === 'player' || e.k === 'enemy' || e.k === 'hazard') m = e.swing > 0 ? 'attack' : e.dash > 0 ? 'dash' : e.k === 'enemy' && side && e.p.move === 'hop' && !e.ground ? 'jump' : e.pushing > 0 ? 'push' : e.going ? e.wet && e.k === 'player' ? 'swim' : 'run' : 'idle';
      else if (e.k === 'check' || e.k === 'switch' || (e.k === 'block' && (e.p.does === 'gate' || e.p.does === 'crumble'))) m = e.on ? 'on' : 'off'; else if (w.say && w.say.id === e.id && !(w.say.n >= (w.say.pages[w.say.p] || '').length)) m = 'talk';
      const [t, first, , twin] = clipFor(sp, m, side, e.face, left); e.still = first || ((m === 'climb' || m === 'swim') && !e.going);
      if (t !== e.tag) { if ((twin || t) !== (e.twin || e.tag)) e.at = 0; e.tag = t; } e.twin = twin || ''; e.mode = m; // turning round goes on with the same step
      if (e.play && !e.loop && e.at > span(sp, c[t])) e.play = null;
    }
    const span = (sp, [a, b]) => { let n = 0; for (let i = a; i <= b; i++) n += sp.durs[i]; return n; };
    w.frame = e => {
      const sp = S[e.s], last = sp.durs.length - 1; if (last <= 0) return 0; const c = sp.clip[e.tag], actor = e.k === 'player' || e.k === 'block' || e.k === 'switch' || e.k === 'check';
      const r = c || (e.tag === '*' || !actor ? sp.rest : [sp.rest[0], sp.rest[0]]); if (e.still) return r[0];
      let t = e.at; const all = span(sp, r); if (ONCE[e.mode] && c && e.k !== 'check' && t >= all) return r[1]; t %= all;
      for (let i = r[0]; i <= r[1]; i++) if ((t -= sp.durs[i]) < 0) return i; return r[1];
    };
    // Where the picture goes: turning around keeps the body in place even when the drawing is off center.
    w.at = e => [e.x - (e.flip && S[e.s] ? S[e.s].w - e.bx - e.w : e.bx), e.y - e.by];

    /* ---------- keep and restore ---------- */
    w.save = () => ({ room: rid(w.check.room), at: w.check.at, vars: Object.fromEntries(V.map((v, i) => [v.id, w.vars[i]])), sw: w.sw, gone: w.gone, turned: w.turned, open: w.open, once: w.once, got: w.got, max: w.max, hearts: w.hearts, time: w.time, deaths: w.deaths, lives: w.lives, heroS: S[w.heroS] ? S[w.heroS].id : null });
    w.load = d => {
      const i = pack.rooms.findIndex(r => r.id === d.room); if (i < 0) return false;
      V.forEach((v, j) => { if (d.vars && d.vars[v.id] != null) w.vars[j] = d.vars[v.id]; }); for (const k of ['sw', 'gone', 'turned', 'open', 'once', 'got', 'max', 'hearts', 'time', 'deaths', 'lives']) if (d[k] != null) w[k] = JSON.parse(JSON.stringify(d[k]));
      const hs = S.findIndex(s => s.id === d.heroS); if (hs >= 0) w.heroS = hs; w.first = true; w.check = { room: i, at: d.at }; w.room = -1; w.hero = null; const keep = [w.max, w.hearts]; enter(i, d.at || ''); [w.max, w.hearts] = keep; return true;
    };
    // Take over a game in progress after its art, tiles or rules changed. Everything keeps its place unless it was moved in the editor.
    w.adopt = o => {
      const i = pack.rooms.findIndex(r => r.id === o.R.id); if (i < 0) return false; const d = o.save(), h0 = o.hero; d.room = o.R.id; d.at = h0 ? [h0.x, h0.y] : null;
      if (!w.load(d)) return false; const c = pack.rooms.findIndex(r => r.id === o.pack.rooms[o.check.room].id); if (c >= 0) w.check = { ...o.check, room: c };
      const was = new Map(o.ents.map(e => [e.id, e])), org = new Map(o.R.objs.map(q => [q.id, q])), next = new Map(pack.rooms[i].objs.map(q => [q.id, q]));
      for (const e of w.ents) { const f = was.get(e.id), a = org.get(e.id), b = next.get(e.id); if (!f || e === w.hero || !a || !b || a.x !== b.x || a.y !== b.y || f.k !== e.k) continue; const foot = f.y + f.h; e.x = f.x; e.y = foot - e.h; for (const k of ['u', 'ud', 'rest', 'flip', 'face', 'on', 'touch', 'hid', 'tim', 'vx', 'vy', 'back2', 'ground']) if (f[k] !== undefined) e[k] = f[k]; if (e.k === 'block' && f.on && (e.p.does === 'gate' || e.p.does === 'crumble')) e.hard = 0; }
      if (w.hero && h0) { w.hero.flip = h0.flip; w.hero.face = h0.face; w.hero.y = h0.y + h0.h - w.hero.h; w.hero.vx = h0.vx; w.hero.vy = h0.vy; unstick(w.hero); w.hero.safe = [w.hero.x, w.hero.y]; }
      w.scripts = []; w.rt = o.rt; w.out = []; return true;
    };
    w.step = step; w.enter = enter; w.need = need; w.met = met; w.setVar = setVar; w.hurt = hurt; w.go = go; w.unstick = unstick;
    if (N) enter(clamp(pack.start || 0, 0, N - 1), pack.at || ''); w.out = w.out.filter(o => o[0] === 'm');
    return w;
  }

  /* ================= letters: 7 pixels tall, any language ================= */
  const FONT = '2n 030003 0k3j0k3j0k 10163j160i 2r0j082s2r 1i212d0y28 03 1q1t 1t1q 0a040a 080s08 3k2o 080808 3k 1s1c0c03 1q1t1t1q 1u3j1s 2q29211y 1t21211i 0s0i3j0g 131x1x1l 1q21211c 012p0p07 1i21211i 0621211q 10 3k2s 080k0y 0k0k0k 0y0k08 02290906 1q1t2l2d0u 3i0909093i 3j2121211i 1q1t1t1t0y 3j1t1t1t1q 3j21211t 3j090901 1q1t21211m 3j0808083j 1t3j1t 0w1s1t1r 3j080k0y1t 3j1s1s1s 3j020c023j 3j0204083j 1q1t1t1t1q 3j09090906 1q1t290x2m 3j090p151y 1y2121211d 01013j0101 1r1s1s1s1r 0v0w1s0w0v 3j0w0o0w3j 2r0k080k2r 03043c0403 2p29211x1v 3j1t 030c1c1s 1t3j 020102 3k3k3k3k 0102 0w2c2c3c 3j1w1w1k 1k1w1w1w 1k1w1w3j 1k2c2c2g 3i0505 1k909070 3j04043c 3h 7471 3j0g141w 1r1s 3g043g043c 3g04043c 1k1w1w1k e41w1w1k 1k1w1we4 3g0804 202c2c10 1r1w1w 1o1s1s3g 0s0w1s0w0s 1o1s1k1s1o 300g0g30 1o8w8w70 2s2c2c24 081i1t 3j 1t1i08 0804080804'.split(' ');
  const MORE = [...'ßæø¿¡«»—•♥★←→↑↓×'], MOREG = '3i01211i 1g2c3g2c2g 3c2s2k1o 1k1x1s0w 3h 080k00080k 0k08000k08 0808080808 0s0s0s 0c0u1o0u0c 100s0v0s10 080s160808 0808160s08 04021r0204 080g1r0g08 0k080k'.split(' ');
  const ALIKE = { '’': "'", '‘': "'", '“': '"', '”': '"', '„': '"', '–': '-', '−': '-', 'ı': 'i', '\u00a0': ' ', '▶': '→' };
  const ACCENT = { '\u0300': [1, 2, 0], '\u0301': [0, 2, 1], '\u0302': [2, 1, 2], '\u0303': [2, 3, 1], '\u0308': [2, 0, 2], '\u030a': [0, 3, 0], '\u030c': [1, 2, 1], '\u0304': [2, 2, 2], '\u0306': [1, 2, 1], '\u0307': [0, 2, 0], '\u030b': [2, 1, 2] };
  const letters = new Map();
  function letter(ch) { // columns of bits; bit 3 is the top of a capital, so accents have room above
    let g = letters.get(ch); if (g) return g; const code = a => { const c = []; for (let i = 0; i < a.length; i += 2) c.push(parseInt(a.substr(i, 2), 36) << 3); return c; };
    const q = ALIKE[ch] || ch, n = q.charCodeAt(0), m = MORE.indexOf(q);
    if (q === ' ') g = { w: 3, c: [] }; else if (q === '\t') g = { w: 8, c: [] }; else if (n > 32 && n < 127 && q.length === 1) g = { c: code(FONT[n - 33]) }; else if (m >= 0) g = { c: code(MOREG[m]) };
    else {
      const parts = [...q.normalize('NFD')], base = parts[0].charCodeAt(0);
      if (parts.length > 1 && base > 32 && base < 127) {
        let c = letter(parts[0]).c.slice(); const tall = c.some(v => v & 8), low = parts[0] === 'i' || parts[0] === 'j';
        for (const p of parts.slice(1)) if (p === '\u0327' || p === '\u0328') c[c.length >> 1] |= 3 << 10; else if (ACCENT[p]) { if (low) c = c.map(v => v & ~31); while (c.length < 3) c = [0, ...c, 0].slice(0, 3); const x = (c.length - 3) >> 1, y = tall && !low ? 0 : 2; ACCENT[p].forEach((b, i) => { c[x + i] |= b << y; }); }
        g = { c };
      } else g = foreign(q);
    }
    if (g.w == null) g.w = g.c.length; letters.set(ch, g); return g;
  }
  function foreign(ch) { // every other script comes from the phone's own font, cut to hard pixels
    if (typeof document === 'undefined') return { w: 8, c: [] };
    const k = document.createElement('canvas'); k.width = 16; k.height = 13; const x = k.getContext('2d', { willReadFrequently: true }); x.font = '500 10px system-ui,sans-serif'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
    const w = clamp(Math.ceil(x.measureText(ch).width), 1, 16); x.fillText(ch, 0, 10); if (/\p{Extended_Pictographic}/u.test(ch)) return { w, c: [], img: k };
    const d = x.getImageData(0, 0, w, 13).data, c = []; for (let i = 0; i < w; i++) { let v = 0; for (let j = 0; j < 13; j++) if (d[(j * w + i) * 4 + 3] > 100) v |= 1 << j; c.push(v); } return { w, c };
  }
  /* Arabic: its letters join, so each has a shape for standing alone, for the end, the start and the middle of what is joined, and it runs from right to left.
     Everything said stays as it was typed. signs() tells what is drawn: from left to right, [sign, which letter of the text it belongs to, the letter it shows ('' for a joined one)]. */
  const ARAB = 'ا0e6,0e6074 أ0020e3001,0020e3075 إ1kw2ri0sg,1kw2ri0zk آ0020010e2001000,0020010e2075074 ٱ0e6,0e6074 ب05c0740740zk07407405c,05c0740740zk074074074,0740zk0cg,07414w074 ت05c07407k07407k07405c,05c07407k07407k074074,07k0740cw,07k0cg07k ث05c07407k07c07k07405c,05c07407k07c07k074074,07k07c0cw,07k0co07k پ05c0740zk1s00zk07405c,05c0740zk1s00zk074074,0zk1s014w,0zk1xc0zk ن0ow0sg0tc0sg0sg0qo,0ow0sg0sg0tc0sg0lc074,07407k0cg,0740cw074 ي0lc3y80xs42o0ww0lc,0ow3y80sg3r4074074074,0zk07414w,0zk0cg0zk ى0lc0sg0xs0ww0ww0lc,0ow0sg0sg0lc074074074,0740740cg,0740cg074 ی0lc0sg0xs0ww0ww0lc,0ow0sg0sg0lc074074074,0zk07414w,0zk0cg0zk ئ0lc0so0y40x00ww0lc,0ow0tc0ts0ls074074074,07k07s0co,07k0d407c ج1ds1pc1nk1sw1ls0tc,01s17k1sw23k1mo1vk0zk,07408008011c08w03k,07408008011c08w0ao074 ح1ds1pc1nk1ls1ls0tc,01s17k1sw1pc1mo1vk0zk,07408008008w08w03k,07408008008w08w0ao074 خ1ds1pc1nk1m01ls0tc,01s17k1sw1pk1mo1vk0zk,07408008009408w03k,07408008009408w0ao074 چ1ds1pc1uo2001sw0tc,01s17k2742hs20w1vk0zk,07408010g1ts11c03k,07408010g1ts11c0ao074 د0740740800cg,0740740800cg074 ذ07407c0800cg,07407c0800cg074 ر0sg0sg0e80ao,0sg0sg0e80ao074 ز0sg0sg0e80bk,0sg0sg0e80bk074 ژ0sg0sg0f40b400w,0sg0sg0f40b4080 س0lc0sg0sg0sg0sg0ow0740ao0740ao,0lc0sg0sg0sg0sg0ow0740ao0740ao074,0740740ao0740ao0740ao,0740ao0740ao0740ao074 ش0lc0sg0sg0sg0sg0ow0800b40800ao,0lc0sg0sg0sg0sg0ow0800b40800ao074,0740740ao0800b40800ao,0740ao0800b40800ao074 ص0ow0sg0sg0sg0sg0ow0cg0800800800cg000000,0ow0sg0sg0sg0sg0ow0cg0800800800cg074,0740ao0740cg08008008005c,0740ao0740cg0800800800cg074 ض0ow0sg0sg0sg0sg0ow0cg0800880800cg000000,0ow0sg0sg0sg0sg0ow0cg0800880800cg074,0740ao0740cg08008808005c,0740ao0740cg0800880800cg074 ط0740e60ao08w08008005c,0740e60ao08w0800800cg074,0740e60ao08w08008005c,0740e60ao08w0800800cg074 ظ0740e60ao08w08808005c,0740e60ao08w0880800cg074,0740e60ao08w08808005c,0740e60ao08w0880800cg074 ع2rk3fk39s39s1ow,16o1uo1pc1uo1s00zk,0740cg08008001s,07409s0bk09s074 غ2rk3fk39s39w1ow,16o1uo1pk1uo1s00zk,0740cg08008801s,07409s0bs09s074 ف0ao0e80e80e80e80g00iw0io0cg,05c0740740740cg0880800cg074,08w0bs0bk05c,0740cg0880cg074 ق0lc0sg0sg0ug0ww0x40qo,0ow0sg0sg0y00m80880cg074,0940bk0bs05c,0740co0800co074 ك05c07407k08808808w05a01s,05c07407k0880880740e6074,07407s07o08405e002,07407s07o0840ci076074 ک05c07s07o08408y03m,05c07s07o0840ci076074,07407s07o08405e002,07407s07o0840ci076074 گ05c07s07o08408y03m,05c07s07o0840ci076074,07407s07o08405e002,07407s07o0840ci076074 ل0ow0sg0sg0sg0sg0se,0ow0sg0sg0sg0sg0se074,0740e6,0740e6074 م32808w08w0ao,32808w08w0ao074,0ao08w08w0ao,0ao08w08w0ao ه05c08007k08005c,05c0800cg074074,0dc07k0ds08005c,0740qo10g0qo074 ة05c08407k08405c,05k0800co074074,0dc07k0ds08005c,0740qo10g0qo074 و1kw1og1ts11c0ow,1kw1og1ts11c0ow074 ؤ1kw1ow1ug11k0ow,1kw1ow1ug11k0ow074 ء08w0bk04g ﻻ00607s09s0ao03i,00607s09s0ao0e6074 ﻷ00207v09t0ao03c,00207v09t0ao0e0074 ﻹ0061so2n413403i,0061so2n41340e6074 ﻵ00200107u09t0ao03c,00200107u09t0ao0e0074 ٠02o02o ١0e4 ٢0e400g00g00c ٣0e400g00s00g00s ٤06g07o07o078 ٥06807k07c07k068 ٦0040040040e4 ٧00s02o0ao02o00s ٨0cg01c00c01c0cg ٩00o0100100e4 ،07403k ؛07404g ؟00o010090004008 ـ074074';
  const LIGA = { 'ا': 'ﻻ', 'أ': 'ﻷ', 'إ': 'ﻹ', 'آ': 'ﻵ' }, MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<', '«': '»', '»': '«' };
  let arab = null; const written = new Map(), RIGHT = /[\u0590-\u05ff\u0600-\u065f\u066e-\u06ef\u06fa-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/, QUIET = /[\u0610-\u061a\u064b-\u065f\u0670\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
  function signs(s) {
    s = String(s); let r = written.get(s); if (r) return r; const ch = [...s], out = []; if (!RIGHT.test(s) && !/[\u0660-\u0669]/.test(s)) { for (let i = 0; i < ch.length; i++) out.push([letter(ch[i]), i]); r = { l: out, right: false }; if (written.size > 500) written.clear(); written.set(s, r); return r; }
    if (!arab) arab = new Map(ARAB.split(' ').map(g => [g[0], g.slice(1).split(',').map(q => { const c = []; for (let i = 0; i < q.length; i += 3) c.push(parseInt(q.substr(i, 3), 36)); return c; })]));
    const at = [], join = c => { const f = arab.get(c); return !!f && f.length > 1; }, on = c => c === 'ـ' || (join(c) && arab.get(c).length > 2); // on: it goes on to the next letter
    for (let i = 0; i < ch.length; i++) if (!QUIET.test(ch[i])) at.push(i); const list = [];
    for (let k = 0; k < at.length; k++) { // which shape each letter takes
      const i = at[k], c = ch[i], prev = k > 0 && on(ch[at[k - 1]]) && !(list.length && list[list.length - 1].whole), next = k + 1 < at.length ? ch[at[k + 1]] : '', lig = c === 'ل' && LIGA[next], f = arab.get(lig || c);
      if (!f) { list.push({ g: null, c, i }); continue; } const joined = prev && (f.length > 1 || c === 'ـ'), goes = !lig && f.length > 2 && (join(next) || next === 'ـ'), q = f[Math.min(f.length - 1, (goes ? 2 : 0) + (joined ? 1 : 0))]; list.push({ g: { c: q, w: q.length - (joined ? 1 : 0) }, c, i, whole: !!lig }); if (lig) k++;
    }
    // The order they stand in: words from the left keep theirs inside a text from the right, and so do numbers.
    const kind = c => RIGHT.test(c) ? 1 : /[\p{L}]/u.test(c) ? 2 : /[0-9\u0660-\u0669]/.test(c) ? 3 : 0, K = list.map(q => kind(q.c)), first = K.find(k => k === 1 || k === 2), base = first === 2 ? 0 : 1; let strong = base ? 1 : 2;
    for (let i = 1; i < K.length - 1; i++) if (!K[i] && K[i - 1] === 3 && K[i + 1] === 3 && /[.,:\/\-\u066b\u066c]/.test(list[i].c)) K[i] = 3; const lev = K.map(k => { if (k === 1 || k === 2) strong = k; return k === 1 ? 1 : k === 2 ? base * 2 : k === 3 ? (base || strong === 1 ? 2 : 0) : -1; });
    for (let i = 0; i < lev.length; i++) if (lev[i] < 0) { let j = i; while (j < lev.length && lev[j] < 0) j++; const a = i ? K[i - 1] : 0, b = j < lev.length ? K[j] : 0, v = base ? (a === 2 && b === 2 ? 2 : 1) : (a === 1 || (a === 3 && lev[i - 1] === 2)) && (b === 1 || (b === 3 && lev[j] === 2)) ? 1 : 0; for (let k = i; k < j; k++) lev[k] = v; i = j - 1; }
    let l = list.map((q, i) => ({ ...q, v: lev[i] })); for (let v = 2; v > 0; v--) for (let i = 0; i < l.length; i++) if (l[i].v >= v) { let j = i; while (j < l.length && l[j].v >= v) j++; l = [...l.slice(0, i), ...l.slice(i, j).reverse(), ...l.slice(j)]; i = j; }
    r = { l: l.map(q => { const c = q.g ? '' : q.v % 2 && MIRROR[q.c] || q.c; return [q.g || letter(c), q.i, c]; }), right: !!base }; if (written.size > 500) written.clear(); written.set(s, r); return r;
  }
  const measure = s => { let n = 0; for (const [q] of signs(s).l) n += q.w + 1; return Math.max(0, n - 1); };
  // What a game says by itself, in the language its author writes.
  const OWN = { Enter: 'ادخل', Talk: 'تكلم', Use: 'استخدم', Jump: 'اقفز', Hit: 'اضرب', Shoot: 'ارم', Dash: 'اندفع', Continue: 'أكمل', 'New game': 'لعبة جديدة', 'Tap to play': 'المس للعب', 'Press ': 'اضغط ', Space: 'المسافة', 'You did it!': 'أحسنت!', 'Game over': 'انتهت اللعبة', 'Time ': 'الوقت ', 'Play again': 'العب مرة ثانية', Back: 'رجوع', Edit: 'تعديل', Paused: 'توقف مؤقت', Resume: 'استمر', 'Back to checkpoint': 'ارجع لآخر نقطة', 'Sound: on': 'الصوت: شغال', 'Sound: off': 'الصوت: مطفأ', 'Music: on': 'الموسيقى: شغالة', 'Music: off': 'الموسيقى: مطفأة', 'Start over': 'من البداية', Quit: 'خروج', 'Tap to jump': 'المس للقفز', ' to jump': ' للقفز', 'Space or click to jump': 'المسافة للقفز', '← → move   ': '→ ← للحركة   ', 'Arrows move   ': 'الأسهم للحركة   ', jump: 'للقفز', hit: 'للضرب', use: 'للاستخدام' };
  const tongues = new WeakMap();
  function tongue(pack) {
    let t = tongues.get(pack); if (t) return t; let yes = 0, no = 0; const hears = s => { if (/\p{L}/u.test(s || '')) RIGHT.test(s) ? yes++ : no++; }, first = pack.title || pack.name || ''; [pack.sub, pack.won, pack.lost].forEach(hears);
    JSON.stringify([pack.sprites.map(s => [s.role, s.rules]), pack.rooms.map(r => [r.objs, r.rules]), pack.rules], (k, v) => { if (typeof v === 'string' && (k === 'text' || k === 't' || k === 'say' || (k === 'name' && v))) hears(v); return v; });
    const right = RIGHT.test(first) ? yes >= no : yes > no; t = right ? s => OWN[s] || s : s => s; t.right = right; tongues.set(pack, t); return t;
  }
  function wrap(s, width) {
    const out = []; let line = '';
    for (let word of String(s).split(/\s+/)) {
      if (!word) continue;
      if (line && measure(line + ' ' + word) <= width) { line += ' ' + word; continue; } if (line) out.push(line); line = '';
      while (measure(word) > width) { let k = 1; const cs = [...word]; while (k < cs.length && measure(cs.slice(0, k + 1).join('')) <= width) k++; out.push(cs.slice(0, k).join('')); word = cs.slice(k).join(''); } line = word;
    }
    if (line) out.push(line); return out;
  }
  function pages(t, width) { // three lines at a time; an empty line turns the page
    const out = []; let page = []; const turn = () => { if (page.length) out.push(page.join('\n')); page = []; };
    for (const para of String(t).split('\n')) { if (!para.trim()) { turn(); continue; } for (const l of wrap(para, width)) { page.push(l); if (page.length === 3) turn(); } }
    turn(); return out.length ? out : [''];
  }
  const inks = new Map();
  function ink(s, color) {
    const k = color + '|' + s; let c = inks.get(k); if (c) return c; if (inks.size > 400) inks.clear();
    c = document.createElement('canvas'); c.width = Math.max(1, measure(s)); c.height = 13; const g = c.getContext('2d'); g.fillStyle = color; let x = 0;
    for (const [l] of signs(s).l) { if (l.img) g.drawImage(l.img, x, 0); l.c.forEach((v, i) => { for (let y = 0; v; y++, v >>= 1) if (v & 1) g.fillRect(x + i, y, 1, 1); }); x += l.w + 1; }
    inks.set(k, c); return c;
  }
  // y is the top of a capital letter; n: only this many letters have been said so far, and they appear where they will stay
  function text(g, s, x, y, color = '#fff', o = {}) {
    if (s === '') return 0; const k = o.k || 1, c = ink(s, color), w = c.width * k; if (o.mid) x -= Math.round(w / 2); if (o.right) x -= w; let from = 0, some = c.width; if (o.n != null) { const q = signs(s); some = 0; for (const [l, i] of q.l) if (i < o.n) some += l.w + 1; some = Math.min(c.width, some); if (!some) return 0; if (q.right) from = c.width - some; } const put = (q, i, j) => g.drawImage(q, from, 0, some, q.height, x + (from + i) * k, y + (j - 3) * k, some * k, q.height * k);
    if (o.edge) { const e = ink(s, o.edge); for (const [i, j] of o.thick ? [[0, 2], [0, 1], [1, 1], [1, 0], [1, 2]] : [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) put(e, i, j); }
    put(c, 0, 0); return w;
  }

  /* ================= pictures: color numbers in, canvases out, one for every mood a room asks for ================= */
  function picture(pack, o, mood = 0) {
    const m = pack.pals[mood] ? mood : 0, im = o.im || (o.im = []); if (im[m]) return im[m];
    const n = o.durs ? o.durs.length : 1, per = o.per = Math.max(1, Math.min(n, Math.floor(4096 / o.w))), c = document.createElement('canvas'), W = c.width = o.w * per, H = c.height = o.h * Math.ceil(n / per), g = c.getContext('2d'), d = g.createImageData(W, H), out = new Uint32Array(d.data.buffer), pal = pack.pals[m];
    for (let f = 0, i = 0; f < n; f++) { const X = (f % per) * o.w, Y = Math.floor(f / per) * o.h; for (let y = 0; y < o.h; y++) { let k = (Y + y) * W + X; for (let x = 0; x < o.w; x++) out[k++] = pal[o.px[i++]]; } }
    g.putImageData(d, 0, 0); return im[m] = c;
  }

  // Water and rivers: the inside of a ground travels, its shore stays where it is. Made from the one picture that was drawn: a column for every cell that moves, a row for every step.
  function flowing(pack, o, mood = 0) {
    const m = pack.pals[mood] ? mood : 0, im = o.fl || (o.fl = []); if (im[m]) return im[m];
    const tw = o.w / o.cols, th = o.h / Math.max(1, Math.ceil(o.n / o.cols)), W = tw * o.flow.length, F = clamp(Math.floor(6e6 / (W * th)), 4, 32), c = document.createElement('canvas'), H = c.height = th * F, g = (c.width = W, c.getContext('2d')), d = g.createImageData(W, H), out = new Uint32Array(d.data.buffer), pal = pack.pals[m], mod = (a, n) => ((a % n) + n) % n;
    const px = (t, x, y) => o.px[(Math.floor(t / o.cols) * th + y) * o.w + (t % o.cols) * tw + x];
    o.flow.forEach(([t, base, way], i) => { for (let f = 0; f < F; f++) for (let y = 0; y < th; y++) {
      const wave = Math.round(Math.sin((f / F + y / th) * 6.2832) * Math.max(1, tw / 13)), go = Math.round(f / F * 2 * tw), fall = Math.round(f / F * 3 * th), dx = way === 1 ? wave : way === 2 ? go : way === 3 ? -go : 0, dy = way === 4 ? -fall : way === 5 ? fall : 0;
      for (let x = 0; x < tw; x++) { const v = px(t, x, y); out[(f * th + y) * W + i * tw + x] = pal[v === px(base, x, y) ? px(base, mod(x + dx, tw), mod(y + dy, th)) : v]; }
    } }); g.putImageData(d, 0, 0); return im[m] = { pic: c, steps: F, at: new Map(o.flow.map((q, i) => [q[0], i])) };
  }

  /* ================= sound ================= */
  const EV = { jump: 'Jump', coin: 'Coin', hurt: 'Hurt', hit: 'Hurt', shoot: 'Shoot', swing: 'Shoot', boom: 'Boom', power: 'Power', heart: 'Power', talk: 'Talk', door: 'Door', spring: 'Spring', land: 'Land', win: 'Win', lose: 'Lose', check: 'Power', switch: 'Blip', blip: 'Blip', step: 'Step', dash: 'Shoot', clink: 'Blip', splash: 'Splash', swim: 'Swim' };
  function sound(pack, synthFn) {
    const RATE = 32000, api = { sfx: true, music: true, ready: false }; if (!synthFn) return Object.assign(api, { play() {}, song() {}, unlock() {}, close() {}, stop() {}, pause() {} });
    const syn = synthFn(), bufs = new Map(), songs = new Map(), lastAt = {}, keyOf = i => i >= 0 && pack.songs && pack.songs[i] ? JSON.stringify(pack.songs[i]) : ''; let ac = null, out = null, bus = null, now = null, want = -1, key = '', shut = false;
    const buffer = a => { const b = ac.createBuffer(1, a.length, RATE); b.copyToChannel ? b.copyToChannel(a, 0) : b.getChannelData(0).set(a); return b; };
    function render(i) { // music is made on another thread, so the game never stutters
      const k = keyOf(i); if (songs.has(k)) return songs.get(k); const s = pack.songs[i];
      const job = new Promise(done => {
        const here = () => done(syn.song(s, RATE));
        try { const url = URL.createObjectURL(new Blob(['onmessage=e=>{const a=(' + synthFn.toString() + ')().song(e.data,' + RATE + ');postMessage(a,[a.buffer])}'], { type: 'text/javascript' })), k = new Worker(url); k.onmessage = e => { done(e.data); k.terminate(); URL.revokeObjectURL(url); }; k.onerror = e => { e.preventDefault && e.preventDefault(); k.terminate(); here(); }; k.postMessage(s); } catch { here(); }
      }); if (songs.size > 6) songs.clear(); songs.set(k, job); return job;
    }
    Object.assign(api, {
      get context() { return ac; },
      unlock() { // sound may only start from a touch; calls and other apps can silence it again later
        if (shut) return; if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} ac = new C(); out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination); bus = ac.createGain(); bus.gain.value = api.music ? .7 : 0; bus.connect(out); }
        if (ac.state !== 'running') { const r = ac.resume(); if (r && r.catch) r.catch(() => {}); } if (!api.ready) { api.ready = true; if (want >= 0) { const i = want; key = ''; api.song(i); } }
      },
      play(n) {
        if (!ac || !api.sfx || ac.state !== 'running') return; let p, k = n;
        if (typeof n === 'number') p = pack.sounds && pack.sounds[n]; else { const e = pack.ev && pack.ev[n]; if (e === -1) return; if (e >= 0 && pack.sounds && pack.sounds[e]) { k = e; p = pack.sounds[e]; } else p = syn.PRESETS[EV[n]]; }
        if (!p || (lastAt[k] && ac.currentTime - lastAt[k] < .035)) return; lastAt[k] = ac.currentTime; if (!bufs.has(k)) bufs.set(k, buffer(syn.sfx(p, RATE)));
        const s = ac.createBufferSource(); s.buffer = bufs.get(k); s.connect(out); s.start();
      },
      song(i) {
        const k = keyOf(i); want = i; if (k === key) return; key = k; if (now) { try { const g = now.g, t = ac.currentTime; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + .25); now.s.stop(t + .3); } catch {} now = null; }
        if (!(i >= 0) || !pack.songs || !pack.songs[i]) return; if (!ac) { render(i); return; }
        render(i).then(a => { if (key !== k || shut || now) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buffer(a); s.loop = true; s.connect(g); g.connect(bus); s.start(); now = { s, g }; });
      },
      use(p) { pack = p; bufs.clear(); },
      set(k, v) { api[k] = v; if (k === 'music' && bus) bus.gain.value = v ? .7 : 0; },
      pause(v) { if (ac && !shut) { const r = v ? ac.suspend() : ac.resume(); if (r && r.catch) r.catch(() => {}); } },
      close() { shut = true; if (ac) { try { ac.close(); } catch {} } },
    });
    return api;
  }

  /* ================= the screen and the thumbs ================= */
  const CSS = `#pkGame{position:fixed;inset:0;z-index:45;overflow:hidden;background:var(--pkb);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;outline:none;font:600 14px -apple-system,system-ui,sans-serif;color:#fff;--t:env(safe-area-inset-top,0px);--b:env(safe-area-inset-bottom,0px);--l:env(safe-area-inset-left,0px);--r:env(safe-area-inset-right,0px)}
#pkGame canvas{position:absolute;image-rendering:pixelated;image-rendering:crisp-edges;image-rendering:pixelated;pointer-events:none}
#pkGame .pkq{position:absolute;visibility:hidden;padding:var(--t) var(--r) var(--b) var(--l)}
#pkGame .pkp{position:absolute;top:calc(var(--t) + 6px);right:calc(var(--r) + 6px);width:46px;height:46px;border:0;border-radius:14px;background:#0007;color:#fff;display:grid;place-items:center;padding:0}
#pkGame .pkp svg{width:22px;height:22px}
#pkGame .pkc>*{position:absolute;border-radius:50%;pointer-events:none;display:grid;place-items:center;box-sizing:border-box}
#pkGame .pks{width:132px;height:132px;margin:-66px;background:#ffffff14;border:2px solid #ffffff30}
#pkGame .pks svg{width:112px;height:112px;opacity:.55}
#pkGame .pkn{width:58px;height:58px;margin:-29px;background:#ffffff59}
#pkGame .pkb{background:#ffffff1f;border:2px solid #ffffff4d;font-size:15px;letter-spacing:.2px;text-shadow:0 1px 2px #0008}
#pkGame .pkb.on,#pkGame .pkn.on{background:#ffffffb0;color:#16181c;text-shadow:none}
#pkGame .pkb.hot{background:var(--pka);border-color:#fff;color:#111;text-shadow:none}`;
  const BLACK = '#000';

  function mount(pack, opt = {}) {
    const doc = document, ui = Object.assign({ bg: '#16181c', fg: '#ffffff', hi: '#9bd35a', red: '#e8455f' }, pack.ui), snd = sound(pack, opt.synth);
    const root = doc.createElement('div'); root.id = 'pkGame'; root.tabIndex = -1; root.style.setProperty('--pkb', ui.bg); root.style.setProperty('--pka', ui.hi);
    root.innerHTML = `<style>${CSS}</style><canvas></canvas><canvas></canvas><div class="pkq"></div><div class="pkc"><div class="pks"><svg viewBox="0 0 24 24" fill="#fff"><path d="M3.2 12l3-2.6v5.2zM20.8 12l-3-2.6v5.2z"/><path class="ud" d="M12 3.2l2.6 3H9.4zM12 20.8l2.6-3H9.4z"/></svg></div><div class="pkn"></div><div class="pkb"></div><div class="pkb"></div><div class="pkb"></div></div><button class="pkp" aria-label="Pause"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button>`;
    (opt.host || doc.body).append(root);
    const [wc, uc] = root.querySelectorAll('canvas'), probe = root.querySelector('.pkq'), pads = root.querySelector('.pkc'), stickEl = root.querySelector('.pks'), nub = root.querySelector('.pkn'), btns = [...root.querySelectorAll('.pkb')], pauseBtn = root.querySelector('.pkp'), wg = wc.getContext('2d'), ug = uc.getContext('2d');
    const saveKey = 'picksel.save.' + (pack.id || pack.name); let W = 0, H = 0, dpr = 1, portrait = true, inset = { t: 0, r: 0, b: 0, l: 0 }, areaH = 0, s = 1, u = 1, vw = 0, vh = 0, uw = 0, uh = 0, cam = { x: 0, y: 0, snap: true, over: [0, 0] };
    let w = fresh(), mode = 'play', menu = null, paused = false, raf = 0, last = 0, acc = 0, marked = null, markedCell = null, dead = false, touchy = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window, flashT = 0, helped = 0;
    function fresh() { const x = world(pack, { seed: opt.seed || (Date.now() % 2147483000) + 7 }); cam.snap = true; return x; }
    const stored = () => { if (!opt.save) return null; try { return JSON.parse(localStorage.getItem(saveKey)); } catch { return null; } };

    /* ---------- layout: whole screen pixels only, so every art pixel is the same size ---------- */
    const padsOn = () => touchy && w.hero && mode === 'play' && !paused && !menu, oneTouch = () => !!(w.hero && w.abil.auto);
    function layout() {
      W = root.clientWidth; H = root.clientHeight; if (!W || !H) return; dpr = window.devicePixelRatio || 1; portrait = H > W * 1.05; const q = getComputedStyle(probe); inset = { t: parseFloat(q.paddingTop) || 0, r: parseFloat(q.paddingRight) || 0, b: parseFloat(q.paddingBottom) || 0, l: parseFloat(q.paddingLeft) || 0 };
      const padH = portrait && touchy && w.hero && !oneTouch() && mode !== 'title' ? clamp(Math.round(H * .25), 168, 236) + inset.b : 0; areaH = H - padH; const R = w.R || { w: 16, h: 16 }, pw = W * dpr, ph = areaH * dpr, z = { near: 1.35, far: .72 }[pack.zoom] || 1, t = w.U > 24 ? 24 + (w.U - 24) * .3 : w.U; // large figures come closer than small ones would
      const whole = Math.min(pw / R.w, ph / R.h), nice = Math.min(pw / (12 * t), ph / (9.5 * t)) * z, most = Math.min(pw / (9.5 * t), ph / (7.6 * t)) * Math.max(1, z), fill = Math.max(pw / R.w, ph / R.h);
      s = Math.max(1, Math.floor(whole >= nice * .97 ? whole : clamp(Math.max(nice, fill), 1, Math.max(1, most)) + .02)); 
      const wide = w.hero && pack.sprites[w.hero.s], long = wide && w.side && (wide.box || [0, 0, wide.w])[2]; if (long > 60) s = Math.max(1, Math.min(s, Math.floor(pw / (long * 1.9)))); // who is long needs room ahead
      let tall = ph; if (portrait && oneTouch() && mode !== 'title' && R.h * s < ph * .98) { areaH = H - clamp(Math.round(H * .25), 168, 236) - inset.b; tall = areaH * dpr; } vw = Math.ceil(pw / s); vh = Math.ceil(tall / s); // a low street leaves the thumb a place below it
      u = Math.max(1, Math.round(dpr * 1.7), Math.floor(Math.min(pw / 330, H * dpr / 250))); if (pw / u < 170) u = Math.max(1, Math.floor(pw / 170)); uw = Math.ceil(pw / u); uh = Math.ceil(H * dpr / u);
      if (wc.width !== vw || wc.height !== vh) { wc.width = vw; wc.height = vh; } if (uc.width !== uw || uc.height !== uh) { uc.width = uw; uc.height = uh; }
      wc.style.cssText = `left:0;top:0;width:${vw * s / dpr}px;height:${vh * s / dpr}px`; uc.style.cssText = `left:0;top:0;width:${uw * u / dpr}px;height:${uh * u / dpr}px`; w.sayW = sayBox().tw; cam.snap = true; place();
    }
    let home = { x: 0, y: 0 }, spots = [], stick = null, hand = null; const RAD = 46;
    function wanted() { // only the buttons this game needs right now
      const a = w.abil, near = w.near, out = [], tell = tongue(pack);
      if (oneTouch()) return out; if (!w.side) out.push(['a', near ? w.label(near) : tell(a.attack === 'shoot' ? 'Shoot' : a.attack ? 'Hit' : w.usables ? 'Use' : ''), !!near]); else { if (a.jump > 0) out.push(['a', tell('Jump'), false]); out.push(['b', near ? w.label(near) : tell(a.attack === 'shoot' ? 'Shoot' : a.attack ? 'Hit' : ''), !!near]); }
      if (a.dash) out.push(['c', tell('Dash'), false]); return out.filter(b => b[1]);
    }
    function place() {
      const on = padsOn(); pads.style.display = on && !oneTouch() ? '' : 'none'; if (!on) { stick = null; return; }
      const y = portrait ? areaH + (H - inset.b - areaH) / 2 : H - Math.max(inset.b, 8) - 84, L = Math.max(inset.l, 10), RR = Math.max(inset.r, 10); home = { x: L + (portrait ? 80 : 84), y };
      const set = wanted(), big = 80, mid = 66, right = W - RR; const at = { a: { x: right - (portrait ? 56 : 58), y: y + (portrait ? 8 : 14), r: big / 2 }, b: { x: right - (portrait ? 136 : 142), y: y + (portrait ? 34 : 30), r: mid / 2 }, c: { x: right - (portrait ? 116 : 120), y: y - (portrait ? 44 : 50), r: mid / 2 } };
      if (set.length === 1) at[set[0][0]] = { ...at.a, y }; spots = set.map(b => ({ k: b[0], t: b[1], hot: b[2], ...at[b[0]] }));
      btns.forEach((b, i) => { const q = spots[i]; b.style.display = q ? '' : 'none'; if (q) { b.textContent = q.t; b.className = 'pkb' + (q.hot ? ' hot' : ''); b.style.cssText = `left:${q.x - q.r}px;top:${q.y - q.r}px;width:${q.r * 2}px;height:${q.r * 2}px;font-size:${q.t.length > 5 ? 13 : 15}px`; } });
      stickEl.querySelector('.ud').style.opacity = w.side && !w.ladders ? .25 : 1; showStick(); padSig = sig();
    }
    let padSig = ''; const sig = () => padsOn() + '|' + wanted().join() + '|' + w.side;
    function showStick() { const c = stick || { x: home.x, y: home.y, nx: home.x, ny: home.y }; stickEl.style.left = c.x + 'px'; stickEl.style.top = c.y + 'px'; nub.style.left = c.nx + 'px'; nub.style.top = c.ny + 'px'; nub.classList.toggle('on', !!stick); }

    /* ---------- thumbs ----------
       A thumb landing on the pad steers at once, like a real one; landing elsewhere brings the pad to the thumb.
       It never leaves you: slide too far and the pad follows. Buttons belong to whichever is nearest. */
    const held = new Map(), keys = new Set(), tapped = new Set(); let tapNow = false, pickNow = -1, act = null;
    const nearest = (x, y, m = 1e9) => { let b = null, d = m; for (const q of spots) { const k = Math.hypot(x - q.x, y - q.y) - q.r; if (k < d) { d = k; b = q; } } return b; };
    const local = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function steer(x, y) {
      let dx = x - stick.x, dy = y - stick.y, m = Math.hypot(dx, dy); if (m > RAD + 10) { const k = (m - RAD - 10) / m; stick.x += dx * k; stick.y += dy * k; dx = x - stick.x; dy = y - stick.y; m = Math.hypot(dx, dy); }
      const k = m > RAD ? RAD / m : 1; stick.nx = stick.x + dx * k; stick.ny = stick.y + dy * k; const f = { l: 0, r: 0, u: 0, d: 0 };
      if (w.side) { if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * .45) f[dx < 0 ? 'l' : 'r'] = 1; if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx) * .9) f[dy < 0 ? 'u' : 'd'] = 1; }
      else if (m > 8) { if (Math.abs(dx) > m * .4) f[dx < 0 ? 'l' : 'r'] = 1; if (Math.abs(dy) > m * .4) f[dy < 0 ? 'u' : 'd'] = 1; }
      for (const d of 'lrud') if (f[d] && !stick[d]) tapped.add(d); Object.assign(stick, f); showStick();
    }
    const press = (id, k) => { held.set(id, k); if (k) tapped.add(k); lit(); }, lit = () => { const on = new Set(held.values()); btns.forEach((b, i) => b.classList.toggle('on', !!spots[i] && on.has(spots[i].k))); };
    root.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return; e.preventDefault(); if (e.pointerType === 'touch' && !touchy) { touchy = true; padded = ''; layout(); } snd.unlock(); const [x, y] = local(e);
      if (menu) { menuDown(x, y); return; } if (paused) { if (opt.onPick) opt.onPick(pick(x, y), x, y); return; } if (mode !== 'play') return;
      if (w.say) { const o = optionAt(x, y); if (o >= 0) pickNow = o; else tapNow = true; return; }
      try { root.setPointerCapture(e.pointerId); } catch {}
      if (!w.hero && (w.R.w > vw || w.R.h > vh)) { if (!hand) hand = { id: e.pointerId, x, y, X: x, Y: y, far: false }; return; }
      if (oneTouch()) { if (!tapThing(x, y)) press(e.pointerId, 'a'); return; }
      if (e.pointerType === 'touch' && padsOn()) {
        const low = portrait ? y > areaH - 6 : true;
        if (low && x < (portrait ? W * .5 : Math.max(W * .36, home.x + 90))) { if (!stick) { const inPad = Math.hypot(x - home.x, y - home.y) < 66; stick = { id: e.pointerId, x: inPad ? home.x : clamp(x, inset.l + 50, W), y: inPad ? home.y : Math.min(y, H - inset.b - 30), nx: x, ny: y, l: 0, r: 0, u: 0, d: 0 }; steer(x, y); } return; }
        const b = portrait && low ? nearest(x, y) : nearest(x, y, 34); if (b && low) { press(e.pointerId, b.k); return; }
      }
      tapThing(x, y);
    });
    root.addEventListener('pointermove', e => {
      const [x, y] = local(e); if (hand && hand.id === e.pointerId) { if (hand.far || Math.hypot(x - hand.x, y - hand.y) > 9) { api.look(x - hand.X, y - hand.Y); hand.far = true; hand.X = x; hand.Y = y; } return; } if (stick && stick.id === e.pointerId) { const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const c of list) { const q = local(c); steer(q[0], q[1]); } steer(x, y); }
      else if (held.has(e.pointerId) && !oneTouch()) { const b = nearest(x, y, 40); if (b && b.k !== held.get(e.pointerId)) press(e.pointerId, b.k); }
    });
    const up = e => { if (hand && hand.id === e.pointerId) { const q = hand; hand = null; if (!q.far && e.type === 'pointerup' && mode === 'play' && !paused) tapThing(q.x, q.y); return; } if (stick && stick.id === e.pointerId) { stick = null; showStick(); } if (held.delete(e.pointerId)) lit(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, up);
    for (const t of ['touchstart', 'touchmove']) root.addEventListener(t, e => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false }); // no magnifier, no scrolling, no back swipe
    root.addEventListener('touchend', () => snd.unlock()); root.addEventListener('contextmenu', e => e.preventDefault()); pauseBtn.onclick = () => { snd.unlock(); pause(true); };
    const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'a', KeyZ: 'a', KeyK: 'a', KeyX: 'b', KeyJ: 'b', Enter: 'b', KeyC: 'c', KeyL: 'c', ShiftLeft: 'c' };
    function onKey(e) {
      if (dead || (e.target && e.target.matches && e.target.matches('input,textarea,select'))) return; const k = KEYS[e.code], downNow = e.type === 'keydown';
      if (opt.keys === false && paused) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (downNow && !e.repeat) { if (paused) { if (!opt.onPause) pause(false); } else pause(true); } e.preventDefault(); e.stopImmediatePropagation(); return; } if (!k) return; e.preventDefault(); e.stopImmediatePropagation(); snd.unlock(); if (downNow && (touchy || padded)) { touchy = false; padded = ''; layout(); }
      if (downNow && !e.repeat) { if (menu) { menuKey(k); return; } keys.add(e.code); tapped.add(k); } else if (!downNow) keys.delete(e.code);
    }
    const onBlur = () => { keys.clear(); held.clear(); stick = hand = null; lit(); }, onHide = () => { if (doc.hidden) { onBlur(); snd.pause(true); if (mode === 'play' && !menu && !paused) pause(true); } else { snd.pause(false); last = 0; } };
    window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true); window.addEventListener('blur', onBlur); doc.addEventListener('visibilitychange', onHide);
    const sizer = new ResizeObserver(layout); sizer.observe(root);
    // A controller works wherever a finger does, from the title to the end. While it is in use, the touch buttons leave the picture.
    let gp = {}, padded = ''; const mute = new Set(), coarse = touchy;
    function readPad() {
      let list = []; try { list = [...navigator.getGamepads()].filter(g => g && g.connected); } catch {} // some sites that show games forbid it
      const q = {}; let name = ''; for (const g of list) { const b = i => !!(g.buttons[i] && g.buttons[i].pressed), x = g.axes[0] || 0, y = g.axes[1] || 0, on = { l: b(14) || x < -.4, r: b(15) || x > .4, u: b(12) || y < -.5, d: b(13) || y > .5, a: b(0), b: b(1) || b(2), c: b(3) || b(5) || b(7), go: b(9), no: b(1) }; for (const k in on) if (on[k]) { q[k] = 1; name = g.id || ' '; } }
      const fresh = Object.keys(q).filter(k => !gp[k]); gp = q; for (const k of mute) if (!q[k]) mute.delete(k);
      if (padded && !list.length) { padded = ''; touchy = coarse; layout(); if (!menu && !paused) pause(true); return; } // its battery ran out
      if (!fresh.length) return; if (touchy || !padded) { padded = /054c|dual ?(sense|shock)|playstation/i.test(name) ? 'Cross' : 'A'; touchy = false; layout(); }
      if (fresh.includes('go')) { if (menu && mode !== 'play') menuKey('a'); else if (!paused) pause(true); else if (opt.onResume) opt.onResume(); else if (!opt.onPause) pause(false); }
      else if (menu) { if (fresh.includes('no') && mode === 'play') pause(false); else for (const k of fresh) if (menu) menuKey(k); } else return; for (const k of fresh) mute.add(k); // what chose something in a menu does not also jump
    }
    function input() {
      const I = { l: 0, r: 0, u: 0, d: 0, a: 0, b: 0, c: 0, pick: -1 }; if (stick) for (const k of 'lrud') if (stick[k]) I[k] = 1; for (const k of held.values()) if (k) I[k] = 1; for (const c of keys) I[KEYS[c]] = 1; for (const k of tapped) I[k] = 1; tapped.clear();
      for (const k in gp) if (I[k] === 0 && !mute.has(k)) I[k] = 1;
      if (I.l && I.r) I.l = I.r = 0; I.tap = tapNow; I.pick = pickNow; tapNow = false; pickNow = -1; return I;
    }

    /* ---------- the picture ---------- */
    const toArt = (x, y) => [x * dpr / s + cam.rx, y * dpr / s + cam.ry];
    // Far hills and drifting clouds are drawn away from where they stand, and an open gate is not drawn at all.
    const shown = e => { let [x, y] = w.at(e); if (e.k === 'scenery') { const p = e.p; x += Math.round(cam.rx * p.far + w.t * p.drift * T() / 60); if (p.far) y += Math.round(Math.max(0, cam.ry) * p.far); } return [x, y]; }, repeats = e => e.k === 'scenery' && e.p.loop;
    const unseen = e => { const sp = pack.sprites[e.s], c = sp && sp.clip; return !sp || !sp.px || (e.hid && !(paused && opt.onPick)) || (e.k === 'zone' && !(paused && opt.onPick)) || (e.k === 'block' && !c.on && !c.open && ((e.on && (e.p.does === 'gate' || e.p.does === 'crumble')) || (e.on !== 0 && !!w.open[e.id]))); };
    const flat = e => e.p && e.p.flat ? (e.p.flat > 1 ? 9 : 0) : e.k === 'zone' || e.k === 'switch' || e.k === 'check' || (e.k === 'door' && !e.hard) ? 1 : 2, rank = e => flat(e) > 8 ? 2 : e === w.hero ? 1 : 0;
    const inFront = () => w.ents.filter(e => !e.back).sort(w.side ? (a, b) => rank(a) - rank(b) : (a, b) => flat(a) - flat(b) || a.y + a.h - b.y - b.h);
    // A finger means what can be seen under it. Something small also answers from close by, because something large can be touched anywhere. The best guess comes first; null stands for the ground.
    function picks(x, y, m = 6) {
      if (y > areaH || !w.R) return []; const k = dpr / s, r = Math.ceil(m * k), [X, Y] = toArt(x, y).map(Math.floor), { tiles, cols, rows, tw, th } = w.R, ts = pack.tilesets[w.R.ts];
      const close = e => { if (e.s < 0 || unseen(e)) return false; const sp = pack.sprites[e.s], [a, b] = shown(e); return (repeats(e) || (X >= a - r && X < a + sp.w + r)) && Y >= b - r && Y < b + sp.h + r; }, F = inFront().reverse().filter(close), B = w.ents.filter(e => e.back && close(e)).reverse();
      const solid_ = (e, X, Y) => { const sp = pack.sprites[e.s], [a, b] = shown(e), v = Y - b; let u = X - a; if (repeats(e)) u = ((u % sp.w) + sp.w) % sp.w; return u >= 0 && v >= 0 && u < sp.w && v < sp.h && !!sp.px[(w.frame(e) * sp.h + v) * sp.w + (e.flip && !e.twin ? sp.w - 1 - u : u)]; };
      const ground = (X, Y) => { const c = Math.floor(X / tw), q = Math.floor(Y / th), t = ts && ts.px && tiles && c >= 0 && q >= 0 && c < cols && q < rows ? tiles[q * cols + c] : -1; return t >= 0 && !!ts.px[(Math.floor(t / ts.cols) * th + Y - q * th) * ts.w + (t % ts.cols) * tw + X - c * tw]; };
      const at = (X, Y) => F.find(e => solid_(e, X, Y)) || (ground(X, Y) ? 1 : B.find(e => solid_(e, X, Y)) || 0), here = at(X, Y), far = new Map(); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j), e = d <= m * k && at(X + i, Y + j); if (e && e !== 1 && !(far.get(e) <= d)) far.set(e, d); }
      const frame_ = e => { const sp = pack.sprites[e.s], [a, b] = shown(e), q = sp.box || [0, 0, sp.w, sp.h]; return [a + (e.flip ? sp.w - q[0] - q[2] : q[0]), b + q[1], q[2], q[3]]; }, small = e => { const q = pack.sprites[e.s].box; return !!q && !repeats(e) && Math.max(q[2], q[3]) / k <= 56; };
      for (const e of [...F, ...B]) if (small(e)) { const [a, b, c, h] = frame_(e), d = Math.hypot(Math.max(a - X, 0, X - a - c + 1), Math.max(b - Y, 0, Y - b - h + 1)); if (d > m * k || far.get(e) <= d) continue; let see = false; for (let v = 0; v < h && !see; v++) for (let u = 0; u < c && !see; u++) see = at(a + u, b + v) === e; if (see) far.set(e, d); } // a coin that shows its edge is still as large as a coin
      const near = [...far.keys()].sort((a, b) => far.get(a) - far.get(b)), list = [], put = e => { if (!list.includes(e)) list.push(e); };
      if (here && here !== 1 && small(here)) put(here); for (const e of near) if (small(e) && (!here || far.get(e) <= m * k * .6)) put(e); if (here === 1) put(null); else if (here && !here.back) put(here); for (const e of near) if (!e.back) put(e); if (here && here !== 1) put(here); near.forEach(put);
      for (const e of w.ents) if (e.k === 'zone' && e.s >= 0 && !e.hid) { const sp = pack.sprites[e.s], [a, b] = w.at(e); if (X >= a && Y >= b && X < a + sp.w && Y < b + sp.h) put(e); } return list; // a zone is not seen, but it can be meant
    }
    const pick = (x, y, m) => picks(x, y, m)[0] || null, tapThing = (x, y) => picks(x, y, 12).some(e => e && w.tap(e.id));
    // Held sideways, the thumbs lie on the picture. The view may look past the room's edges, where the ground just goes on, so the hero never stands under a thumb.
    const painted = R => { if (R.painted == null) R.painted = R.objs.some(o => { const sp = o.b && pack.sprites[o.s], p = sp && { ...sp.role, ...o.p }; return sp && sp.w >= R.w * .8 && !p.loop && !p.far; }); return R.painted; };
    function rims() {
      if (portrait || !touchy || !w.hero || oneTouch() || painted(w.R)) return [0, 0]; const k = dpr / s, a = (Math.max(inset.l, 10) + 158) * k, b = (Math.max(inset.r, 10) + (w.abil.attack || w.abil.dash || w.usables ? 186 : 112)) * k, q = clamp((vw - 7 * w.U) / (a + b), 0, 1); return [Math.round(a * q), Math.round(b * q)];
    }
    // A street that is a little lower than the view stands at its lower edge, and the sky goes on above it.
    const open = R => { if (R.open == null) { const ts = pack.tilesets[R.ts]; let n = 0; if (R.tiles && ts) for (let i = 0; i < R.cols; i++) { const t = R.tiles[i]; if (t >= 0 && ts.props[t] === 1) n++; } R.open = n < R.cols / 4; } return R.open; }, above = R => w.side && w.hero && R.h < vh && R.h > vh * .5 && open(R) ? vh - R.h : 0;
    function follow() {
      const h = w.hero, R = w.R, [ra, rb] = rims(), free = (paused || !h) && cam.free; let tx, ty;
      if (free) { tx = free.x; ty = free.y; if (free.now) { free.now = 0; cam.snap = true; } } else if (h) { const long = w.abil.auto && w.side ? pack.sprites[h.s] : null, look = long ? Math.max(0, vw / 2 - Math.max(long.w / 2 + vw * .04, vw * .27)) : w.side ? (h.flip ? -1 : 1) * (vw - ra - rb) * .07 : 0; cam.lx = cam.snap ? look : (cam.lx || 0) + (look - (cam.lx || 0)) * .05; tx = h.x + h.w / 2 + cam.lx - (vw + ra - rb) / 2; ty = h.y + h.h / 2 - vh / 2 - (w.side ? vh * .06 : 0); if (w.side && !cam.snap && !h.ground && Math.abs(ty - cam.y) < vh * .16) ty = cam.y; } else { tx = (R.w - vw) / 2; ty = (R.h - vh) / 2; }
      const fit = (v, len, room, a, b, more) => { const mid = (room - len + b - a) / 2, whole = room + a + b <= len; return clamp(v, whole ? mid : -a, (whole ? mid : room - len + b) + more); }, over = free && paused ? cam.over : [0, 0], k = dpr / s; tx = fit(tx, vw, R.w, ra, rb, Math.max(0, over[0] * k - rb)); ty = fit(ty, vh, R.h, above(R), 0, over[1] ? (over[1] + 14) * k : 0); cam.ra = ra; cam.rb = rb; if (free) { free.x = tx; free.y = ty; }
      if (cam.snap) { cam.x = tx; cam.y = ty; cam.snap = false; } else { cam.x += (tx - cam.x) * .2; cam.y += (ty - cam.y) * (h && h.ground ? .12 : .2); if (Math.abs(tx - cam.x) < .5) cam.x = tx; if (Math.abs(ty - cam.y) < .5) cam.y = ty; }
    }
    function white(sp) { if (!sp.lit) { const q = picture(pack, sp), c = sp.lit = doc.createElement('canvas'); c.width = q.width; c.height = q.height; const g = c.getContext('2d'); g.drawImage(q, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); } return sp.lit; }
    function thing(g, e, cx, cy, mood = w.R.mood) {
      if (e.s < 0) { g.fillStyle = ui.hi; g.fillRect(e.x, e.y, e.w, e.h); g.fillStyle = '#fff'; g.fillRect(e.x + 1, e.y + 1, Math.max(1, e.w - 2), Math.max(1, e.h - 2)); g.globalAlpha = 1; return; }
      if (unseen(e)) return; const sp = pack.sprites[e.s], p = e.p;
      if (e === w.hero && e.inv > 0 && !e.dead && (e.inv >> 2) % 2) return; if (e.dead && e !== w.hero && !sp.clip.die && !sp.clip.dead && e.dead % 4 > 1) return;
      const f = w.frame(e); let pic = e.pain > 6 && e !== w.hero ? white(sp) : picture(pack, sp, p.shine === 'self' ? 0 : mood); const sx = (f % sp.per) * sp.w, sy = Math.floor(f / sp.per) * sp.h; let [x, y] = shown(e); if (e.hid) g.globalAlpha = .4;
      if (e.k === 'pickup' && p.bob && !e.falls) y += Math.round(Math.sin(w.t / 16 + e.hx) * 1.4); if (e.k === 'spring' && e.bump > 0) y -= Math.round(Math.sin(e.bump / 3.2) * 2); if (e.k === 'block' && p.does === 'crumble' && e.tim > 0 && e.hard) x += w.t % 4 < 2 ? -1 : 1;
      const draw = (X, Y) => { if (e.flip && !e.twin) { g.save(); g.translate(X + sp.w, Y); g.scale(-1, 1); g.drawImage(pic, sx, sy, sp.w, sp.h, 0, 0, sp.w, sp.h); g.restore(); } else g.drawImage(pic, sx, sy, sp.w, sp.h, X, Y, sp.w, sp.h); };
      if (repeats(e)) { for (let X = x - Math.ceil((x - cx) / sp.w) * sp.w; X < cx + vw; X += sp.w) if (X + sp.w > cx) draw(X, y); } else if (x < cx + vw && y < cy + vh && x + sp.w > cx && y + sp.h > cy) { draw(x, y); if (mood && p.shine === 'ahead') { pic = picture(pack, sp, 0); g.globalAlpha *= .42; draw(x, y); } }
      g.globalAlpha = 1;
    }
    // The whole room in one set of colors: what stands behind, the ground, who is there.
    function scene(g, mood, cx, cy) {
      const R = w.R; for (const e of w.ents) if (e.back) thing(g, e, cx, cy, mood);
      const front = inFront(), ts = pack.tilesets[R.ts], cells = only => { // the tiles in view; only: just those that do this
        if (!ts || !ts.px || !R.tiles) return; const pic = picture(pack, ts, mood), fl = ts.flow && !pack.calm ? flowing(pack, ts, mood) : null, { tw, th, cols, rows } = R, tf = ts.durs ? moving(ts) : 0, fx = (tf % ts.per) * ts.w, fy = Math.floor(tf / ts.per) * ts.h, n = ts.cols, m = ts.n, x0 = Math.max(-Math.ceil(cam.ra / tw), Math.floor(cx / tw)), x1 = Math.min(cols - 1 + Math.ceil(cam.rb / tw), Math.floor((cx + vw) / tw)), y1 = Math.min(rows - 1, Math.floor((cy + vh) / th)), fr = fl ? Math.floor(w.t / 128 * fl.steps) % fl.steps : 0;
        for (let y = Math.max(0, Math.floor(cy / th)); y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = R.tiles[y * cols + clamp(x, 0, cols - 1)]; if (t < 0 || t >= m || (only && ts.props[t] !== only)) continue; const i = fl ? fl.at.get(t) : undefined; if (i !== undefined) g.drawImage(fl.pic, i * tw, fr * th, tw, th, x * tw, y * th, tw, th); else g.drawImage(pic, fx + (t % n) * tw, fy + Math.floor(t / n) * th, tw, th, x * tw, y * th, tw, th); }
      }; cells();
      const dip = w.side && ts && (ts.props || []).includes(5); let k = 0; for (; k < front.length && rank(front[k]) < 2; k++) thing(g, front[k], cx, cy, mood);
      if (dip) { g.globalAlpha = .45; cells(5); g.globalAlpha = 1; } for (; k < front.length; k++) thing(g, front[k], cx, cy, mood); // who is in the water is seen through it
      const z = w.reachOf(); if (z) { const h = w.hero, k = 13 - h.swing, mx = z.d === 'l' ? z.x + z.w : z.d === 'r' ? z.x : z.x + z.w / 2, my = z.d === 'u' ? z.y + z.h : z.d === 'd' ? z.y : z.y + z.h / 2, base = { r: 0, d: 1.571, l: 3.142, u: 4.712 }[z.d], r = Math.max(z.w, z.h) * .62; g.fillStyle = '#fff'; for (let i = 0; i < 22; i++) { const q = (i / 21 - .5) * 2.1, a = base + (h.flip ? -q : q), on = i / 21 < k / 5 && i / 21 > (k - 5) / 6; if (on) for (let j = 0; j < 3; j++) g.fillRect(Math.round(mx + Math.cos(a) * (r - j)), Math.round(my + Math.sin(a) * (r - j)), 1, 1); } }
      for (const f of w.fx) { g.fillStyle = f.c || '#fff'; g.fillRect(Math.round(f.x), Math.round(f.y), f.n > 10 ? 2 : 1, f.n > 10 ? 2 : 1); }
    }
    const pads2 = {}; // two more canvases as large as the view
    const lampOf = (sp, way) => { const m = sp.lamp || (sp.lamp = {}); return m[way] || (m[way] = lampSpot(sp.px, sp.w, sp.h, sp.box, way, i => pack.pals[0][i])); };
    function lamps(cx, cy) { // [picture, x, y, turned]
      const out = []; for (const e of w.ents) {
        const p = e.p, way = p.shine; if (!way || way === 'self' || e.s < 0 || unseen(e) || e.hid || (e.k === 'switch' && !e.on)) continue; const sp = pack.sprites[e.s], [x, y] = shown(e), [lx, ly] = lampOf(sp, way), r = Math.max(4, Math.round((p.wide || 3) * w.U * (p.flick && !pack.calm ? [1, .97, 1.02, .95, .99, 1.03][(w.t >> 3) * 5 % 6] : 1))), X = x + (e.flip ? sp.w - 1 - lx : lx), Y = y + ly, [c, at] = beam(doc, way, r, way === 'down' ? Math.max(8, y + (sp.box ? sp.box[1] + sp.box[3] : sp.h) - Y) : 0, p.tint || '#ffd99a');
        const put = (c, X, Y, back) => { if (X < cx + vw && Y < cy + vh && X + c.width > cx && Y + c.height > cy) out.push([c, X, Y, back]); }, back = way === 'ahead' && e.flip; put(c, back ? X - c.width + 1 : X - at[0], Y - at[1], back);
      } return out;
    }
    function shine(g, cx, cy, begin) {
      const on = lamps(cx, cy); if (!on.length) return; for (const k of ['day', 'map']) { const c = pads2[k] || (pads2[k] = doc.createElement('canvas')); if (c.width !== vw || c.height !== vh) { c.width = vw; c.height = vh; } } const d = pads2.day.getContext('2d'), m = pads2.map.getContext('2d');
      m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, vw, vh); m.globalCompositeOperation = 'lighter'; let a = vw, b = vh, x1 = 0, y1 = 0;
      for (const [c, x, y, back] of on) { const X = x - cx, Y = y - cy; if (back) { m.save(); m.translate(X + c.width, Y); m.scale(-1, 1); m.drawImage(c, 0, 0); m.restore(); } else m.drawImage(c, X, Y); a = Math.min(a, X); b = Math.min(b, Y); x1 = Math.max(x1, X + c.width); y1 = Math.max(y1, Y + c.height); }
      a = Math.max(0, a); b = Math.max(0, b); x1 = Math.min(vw, x1); y1 = Math.min(vh, y1); if (x1 <= a || y1 <= b) return; const n = x1 - a, k = y1 - b;
      d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.globalAlpha = 1; d.clearRect(a, b, n, k); d.save(); d.beginPath(); d.rect(a, b, n, k); d.clip(); d.save(); begin(d); scene(d, 0, cx, cy); d.restore(); d.setTransform(1, 0, 0, 1, 0, 0); for (const mix of ['multiply', 'destination-in']) { d.globalCompositeOperation = mix; d.drawImage(pads2.map, a, b, n, k, a, b, n, k); } d.restore();
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(pads2.day, a, b, n, k, a, b, n, k); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .1; g.drawImage(pads2.map, a, b, n, k, a, b, n, k); g.restore();
    }
    const T = () => Math.max(w.R.tw, w.R.th);
    const moving = ts => { const all = ts.durs.reduce((a, b) => a + b, 0); let t = (w.t * 1000 / 60) % all; for (let i = 0; i < ts.durs.length; i++) if ((t -= ts.durs[i]) < 0) return i; return 0; };
    function paint() {
      const R = w.R, g = wg; if (!R || !vw) return; follow(); let cx = Math.round(cam.x), cy = Math.round(cam.y); if (w.shake > 0 && !paused) { const k = w.shake > 12 ? 3 : 2; cx += (w.t % 4 < 2 ? 1 : -1) * Math.min(k, w.shake >> 1); cy += (w.t % 3 ? 1 : -1) * Math.min(1, w.shake >> 2); } cam.rx = cx; cam.ry = cy;
      const begin = g => { const up = w.side && (R.h >= vh || above(R)) ? vh : 0; g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ui.bg; g.fillRect(0, 0, vw, vh); g.translate(-cx, -cy); g.beginPath(); g.rect(-cam.ra, -up, R.w + cam.ra + cam.rb, R.h + up); g.clip(); g.fillStyle = R.sky || '#19223b'; g.fillRect(cx, cy, vw, vh); };
      g.save(); begin(g); scene(g, R.mood, cx, cy); g.restore(); if (R.mood) shine(g, cx, cy, begin); g.setTransform(1, 0, 0, 1, -cx, -cy);
      if (markedCell) { g.strokeStyle = ui.hi; g.lineWidth = 1; g.strokeRect(markedCell[0] * R.tw + .5, markedCell[1] * R.th + .5, R.tw - 1, R.th - 1); } if (marked) { const e = w.ents.find(o => o.id === marked); if (e && pack.sprites[e.s]) { const [x, y] = shown(e), sp = pack.sprites[e.s], all = repeats(e); g.strokeStyle = ui.hi; g.lineWidth = 1; g.strokeRect(all ? cx + .5 : x - 1.5, y - 1.5, all ? vw - 1 : sp.w + 3, sp.h + 3); } }
    }

    /* ---------- numbers, words and menus over it ---------- */
    const px = v => Math.round(v * dpr / u), panel = (g, x, y, a, b, c = ui.bg, e = ui.fg) => { g.fillStyle = e; g.fillRect(x + 1, y, a - 2, b); g.fillRect(x, y + 1, a, b - 2); g.fillStyle = c; g.fillRect(x + 1, y + 1, a - 2, b - 2); };
    const own = (sp, most = 20) => { const b = sp.box || [0, 0, sp.w, sp.h], m = Math.max(b[2], b[3]); return m > 10 && m <= most ? m : 10; }; // a picture of this size keeps its own pixels
    function icon(g, sp, x, y, m) { if (!sp || !sp.px) return 0; const b = sp.box || [0, 0, sp.w, sp.h], k = Math.max(b[2], b[3]) <= m ? Math.max(1, Math.floor(m / Math.max(b[2], b[3]))) : m / Math.max(b[2], b[3]), a = Math.max(1, Math.round(b[2] * k)), c = Math.max(1, Math.round(b[3] * k)); g.drawImage(picture(pack, sp), b[0], b[1], b[2], b[3], x + Math.round((m - a) / 2), y + Math.round((m - c) / 2), a, c); return m; }
    // Who is taller than the frame shows head and shoulders, at their own size.
    function face(g, sp, x, y, m) {
      const b = sp.box || [0, 0, sp.w, sp.h]; if (b[3] <= m + 6 || b[2] > b[3] || !sp.px) return void icon(g, sp, x + 2, y + 2, m - 4); let a = sp.w, z = 0; const deep = Math.round(b[3] * .3);
      for (let v = b[1]; v < b[1] + deep; v++) for (let u = b[0]; u < b[0] + b[2]; u++) if (sp.px[v * sp.w + u]) { if (u < a) a = u; if (u >= z) z = u + 1; }
      const X = Math.round((a + z) / 2 - m / 2), l = Math.max(0, -X), n = Math.min(m - l, sp.w - Math.max(0, X)), t = Math.max(0, 2 - b[1]), k = Math.min(m - t, sp.h - Math.max(0, b[1] - 2)); g.drawImage(picture(pack, sp), Math.max(0, X), Math.max(0, b[1] - 2), n, k, x + l, y + t, n, k);
    }
    function heart(g, x, y, on) { const rows = [' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   ']; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.fillStyle = BLACK; rows.forEach((r, k) => [...r].forEach((c, q) => { if (c === '#') g.fillRect(x + q + i, y + k + j, 1, 1); })); } g.fillStyle = on ? ui.red : '#555a66'; rows.forEach((r, k) => [...r].forEach((c, q) => { if (c === '#') g.fillRect(x + q, y + k, 1, 1); })); if (on) { g.fillStyle = '#fff'; g.fillRect(x + 1, y + 1, 1, 1); } }
    function hud(g) {
      const tell = tongue(pack); let x = px(Math.max(inset.l, 10)), y = px(inset.t + 12); if (w.hero && pack.hearts !== 0) { for (let i = 0; i < w.max; i++) heart(g, x + (i % 10) * 9, y + (i / 10 | 0) * 9, i < w.hearts); y += 9 * Math.ceil(w.max / 10) + 3; } if (w.lives > 0) { const sp = w.hero && pack.sprites[w.hero.s]; let X = x; if (sp && sp.px) { const [bx, by, bw, bh] = sp.box || [0, 0, sp.w, sp.h], a = Math.min(11, bw), b = Math.min(11, bh); g.drawImage(picture(pack, sp), bx + (bw - a >> 1), by, a, b, x, y - 2, a, b); X += a + 3; } text(g, (X > x ? '' : 'x') + w.lives, X, y, '#fff', { edge: BLACK }); y += 13; } // the player's face and how often they can still try
      (pack.vars || []).forEach((v, i) => { if (!v.show || (v.show === 'some' && !w.vars[i])) return; const sp = pack.sprites[v.icon], of = v.of > 0 ? v.of : w.collect && !w.asked[i] && w.total[i] > 1 ? w.total[i] : 0, n = w.vars[i] + (of ? '/' + of : ''), m = sp ? own(sp) : 10, d = (m - 9) >> 1; let X = x; if (sp) X += icon(g, sp, x, y - 1, m) + 3; else X += text(g, v.name, x, y, '#fff', { edge: BLACK }) + 4; text(g, n, X, y + d, '#fff', { edge: BLACK }); y += m + 3; });
      if (pack.clock) text(g, clock(w.time), Math.round(uw / 2), px(inset.t + 12), '#fff', { edge: BLACK, mid: 1 });
      if (w.near && !w.say && !touchy) { const e = w.near, q = w.part(e), X = (q.x + q.w / 2 - cam.rx) * s / u, Y = ((e.p.area ? q.y : w.at(e)[1]) - cam.ry) * s / u - 14 - (w.t >> 4) % 2; text(g, (w.side ? '↑ ' : (padded || tell('Space')) + ': ') + w.label(e), Math.round(X), Math.round(Y), '#fff', { edge: BLACK, mid: 1 }); }
      if (w.near && touchy && !w.say) { const e = w.near, q = w.part(e), X = Math.round((q.x + q.w / 2 - cam.rx) * s / u), Y = Math.round(((e.p.area ? q.y : w.at(e)[1]) - cam.ry) * s / u) - 10 - (w.t >> 4) % 2; g.fillStyle = BLACK; g.fillRect(X - 6, Y - 5, 13, 9); g.fillRect(X - 2, Y + 4, 5, 3); g.fillStyle = ui.hi; g.fillRect(X - 5, Y - 4, 11, 7); g.fillRect(X - 1, Y + 3, 3, 2); g.fillStyle = BLACK; for (const i of [-3, 0, 3]) g.fillRect(X + i, Y - 1, 1, 1); }
      if (helped < 200 && w.time < 420 && mode === 'play' && !w.say) { const key = padded || tell('Space'), t = oneTouch() ? (touchy ? tell('Tap to jump') : padded ? key + tell(' to jump') : tell('Space or click to jump')) : !touchy && w.time > 20 ? (padded ? key + ': ' : tell(w.side ? '← → move   ' : 'Arrows move   ') + key + ' ') + tell(w.side ? 'jump' : w.abil.attack ? 'hit' : 'use') : ''; if (t && !w.hero) return; if (t) text(g, t, Math.round(uw / 2), portrait && oneTouch() && areaH < H - 120 ? px((areaH + H - inset.b) / 2) - 4 : px(areaH) - 20, '#fff', { edge: BLACK, mid: 1 }); }
    }
    const clock = n => { const q = Math.floor(n / 60); return Math.floor(q / 60) + ':' + String(q % 60).padStart(2, '0'); };
    function sayBox() { const x = Math.max(4, px(portrait ? 6 : inset.l + 8)), full = uw - x - Math.max(4, px(portrait ? 6 : inset.r + 8)), a = Math.min(full, 280), bx = x + Math.round((full - a) / 2), face = 34; return { x: bx, w: a, tw: a - 16 - face, face, h: 48 }; }
    let optRects = []; const optionAt = (x, y) => { const X = px(x), Y = px(y); return optRects.findIndex(r => X >= r[0] && Y >= r[1] && X < r[0] + r[2] && Y < r[1] + r[3]); };
    // What is said covers nobody: it stands below the picture if there is room, else at its lower edge, and at the top when the ones who talk are down there.
    function sayAt(q, B, more) {
      const tall = B.h + more; if (portrait && areaH < H - 120) { const from = px(areaH) + 14, to = px(H - Math.max(inset.b, 8)) - 4; return to - from > tall ? Math.round((from + to - tall) / 2) : to - tall; } const low = px(portrait ? areaH - 8 : H - Math.max(inset.b, 8)) - tall;
      if (q.at == null || q.for !== uh) { q.for = uh; const k = s / u; q.at = [w.hero, w.ents.find(e => e.id === q.id)].some(e => e && (e.y + e.h - cam.ry) * k > px(H - Math.max(inset.b, 8)) - B.h - (q.opts ? q.opts.length * (Math.max(18, px(44)) + 2) : 0) && (e.x + e.w - cam.rx) * k > B.x && (e.x - cam.rx) * k < B.x + B.w) ? 1 : 0; }
      return q.at ? px(inset.t) + 12 : low;
    }
    function sayDraw(g) {
      const q = w.say, B = sayBox(), sp = pack.sprites[q.s], has = sp && sp.px && Math.max((sp.box || [0, 0, sp.w])[2], (sp.box || [0, 0, 0, sp.h])[3]) <= 96, lines = (q.pages[q.p] || '').split('\n'), full = q.n >= (q.pages[q.p] || '').length, last = q.p >= q.pages.length - 1, opts = q.opts && last && full ? q.opts : null, rowH = Math.max(18, px(44)); optRects = [];
      let y = sayAt(q, B, opts ? opts.length * (rowH + 2) : 0); panel(g, B.x, y, B.w, B.h); let left = B.x + 8; if (has) { panel(g, B.x + 5, y + 8, 32, 32, '#0004', ui.fg + ''); g.fillStyle = mixDark; g.fillRect(B.x + 6, y + 9, 30, 30); face(g, sp, B.x + 6, y + 9, 30); left = B.x + 43; }
      if (q.name) { const n = measure(q.name) + 10, back = signs(q.name).right, X = back ? B.x + B.w - 6 - n : B.x + 6; panel(g, X, y - (back ? 11 : 9), n, back ? 15 : 13); text(g, q.name, X + 5, y - (back ? 8 : 6), ui.hi); } let n = Math.floor(q.n); lines.forEach((l, i) => { if (n <= 0) return; const back = signs(l).right; text(g, l, back ? B.x + B.w - 8 : left, y + 9 + i * 12, ui.fg, { n, right: back }); n -= l.length + 1; });
      if (full && !opts && (w.t >> 4) % 2 === 0) text(g, '↓', signs(lines.join(' ')).right ? left : B.x + B.w - 11, y + B.h - 11, ui.hi); if (opts) opts.forEach((o, i) => { const Y = y + B.h + 2 + i * (rowH + 2), back = signs(o.t).right; const on = i === q.sel && !touchy, ty = Y + Math.round((rowH - 7) / 2); panel(g, B.x, Y, B.w, rowH, on ? ui.hi : ui.bg); g.globalAlpha = w.pays(o) ? 1 : .4; text(g, o.t, back ? B.x + B.w - 10 : B.x + 10, ty, on ? ui.bg : ui.fg, { right: back }); if (o.v >= 0) { const v = pack.vars[o.v], pic = pack.sprites[v.icon], k = pic ? own(pic, rowH - 6) : 0, cost = (o.n || 1) + (pic ? '' : ' ' + v.name), m = measure(cost) + (pic ? k + 4 : 0), X = back ? B.x + 10 : B.x + B.w - 10 - m; text(g, cost, X, ty, on ? ui.bg : ui.hi); if (pic) icon(g, pic, X + m - k, Y + ((rowH - k) >> 1), k); } g.globalAlpha = 1; optRects.push([B.x, Y, B.w, rowH]); });
    }
    const mixDark = '#00000038';
    function menuDown(x, y) { if ((menu.t || 0) < 8) return; const X = px(x), Y = px(y), i = (menu.hits || []).findIndex(r => X >= r[0] && Y >= r[1] && X < r[0] + r[2] && Y < r[1] + r[3]); if (i >= 0) choose(i); else if (menu.any) choose(0); }
    function menuKey(k) { if ((menu.t || 0) < (mode === 'end' ? 36 : 12) && k !== 'u' && k !== 'd') return; /* pressed for the game that just ended */ if (k === 'u' || k === 'd') { menu.sel = (menu.sel + (k === 'u' ? menu.rows.length - 1 : 1)) % menu.rows.length; snd.play('blip'); } else if (k === 'a' || k === 'b') choose(menu.sel); }
    function choose(i) { const r = menu.rows[i]; if (!r) return; snd.play('blip'); r[1](); }
    function menuDraw(g) {
      menu.t = (menu.t || 0) + 1; g.fillStyle = menu.dim || '#0009'; g.fillRect(0, 0, uw, uh); const mid = Math.round(uw / 2), rowH = Math.max(18, px(48)), title = menu.title || ''; let k = clamp(Math.floor((uw - 24) / Math.max(1, Math.max(...title.split(' ').map(measure), measure(title) / 2.2))), 1, menu.big ? 4 : 2); const art = menu.art && pack.sprites[menu.art[0]]; const lines = title ? wrapK(title, uw - 20, k) : [];
      const rows = menu.rows, tall = (art ? 0 : lines.length * (11 * k + 2)) + (menu.sub ? wrap(menu.sub, uw - 30).length * 12 + 8 : 0) + rows.length * (rowH + 4) + 20; let y = Math.max(px(inset.t) + 12, Math.round((uh - tall) * (menu.big ? .3 : .42)));
      if (art && art.px) { const q = Math.max(1, Math.floor(Math.min((uw - 16) / art.w, uh * .42 / art.h))), a = art.w * q <= uw ? art.w * q : uw - 16, b = Math.round(a * art.h / art.w), f = Math.floor(menu.t / 8) % art.durs.length; const pic = picture(pack, art); g.drawImage(pic, (f % art.per) * art.w, Math.floor(f / art.per) * art.h, art.w, art.h, mid - Math.round(a / 2), y, a, b); y += b + 12; }
      else for (const l of lines) { text(g, l, mid, y, menu.big ? ui.hi : ui.fg, { k, mid: 1, edge: BLACK, thick: 1 }); y += 11 * k + 2; }
      y += 6; if (menu.sub) { for (const l of wrap(menu.sub, uw - 30)) { text(g, l, mid, y, '#fff', { mid: 1, edge: BLACK }); y += 12; } y += 8; }
      menu.hits = []; const rw = Math.min(uw - 24, 170); rows.forEach((r, i) => { const label = typeof r[0] === 'function' ? r[0]() : r[0]; if (menu.any && rows.length === 1) { if ((menu.t >> 5) % 2 === 0 || menu.t < 40) text(g, label, mid, y + 8, '#fff', { mid: 1, edge: BLACK }); } else { panel(g, mid - rw / 2 | 0, y, rw, rowH, i === menu.sel ? ui.hi : ui.bg); text(g, label, mid, y + Math.round((rowH - 7) / 2), i === menu.sel ? '#111' : ui.fg, { mid: 1 }); menu.hits.push([mid - rw / 2 | 0, y, rw, rowH]); } y += rowH + 4; });
    }
    const wrapK = (t, width, k) => wrap(t, Math.floor(width / k));
    function overlay() {
      const g = ug; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, uw, uh); if (mode === 'play' && !menu) { hud(g); if (w.say) sayDraw(g); }
      if (w.fade) { const n = w.fade.n, a = n < 14 ? n / 13 : (28 - n) / 14; g.fillStyle = `rgba(0,0,0,${Math.round(clamp(a, 0, 1) * 4) / 4})`; g.fillRect(0, 0, uw, px(areaH) + 1); } if (menu) menuDraw(g);
    }

    /* ---------- the flow of a game ---------- */
    const tell = s => tongue(pack)(s), toggles = () => [[() => tell('Sound: ' + (snd.sfx ? 'on' : 'off')), () => snd.set('sfx', !snd.sfx)], ...(pack.songs && pack.songs.length ? [[() => tell('Music: ' + (snd.music ? 'on' : 'off')), () => snd.set('music', !snd.music)]] : [])];
    const setMenu = m => { menu = m; if (m) m.sel = 0; onBlur(); pauseBtn.style.display = m || mode !== 'play' ? 'none' : ''; layout(); };
    const begin = data => { w = fresh(); prep(); if (data) w.load(data); mode = 'play'; paused = false; setMenu(null); flush(); };
    function title() { mode = 'title'; const d = stored(); setMenu({ big: 1, title: pack.title || pack.name, sub: pack.sub || '', art: pack.art, dim: '#0007', any: !d, rows: d ? [[tell('Continue'), () => begin(d)], [tell('New game'), () => begin()]] : [[() => padded ? tell('Press ') + padded : touchy ? tell('Tap to play') : tell('Press ') + tell('Space'), () => begin()]] }); }
    function finish(won) {
      mode = 'end'; if (opt.save && won) try { localStorage.removeItem(saveKey); } catch {} const some = (pack.vars || []).map((v, i) => v.show && w.vars[i] ? v.name + ' ' + w.vars[i] : '').filter(Boolean);
      setMenu({ big: 1, title: won ? pack.won || tell('You did it!') : pack.lost || tell('Game over'), sub: won ? [tell('Time ') + clock(w.time), ...some].join('  ·  ').replace(/·/g, '•') : '', rows: [...(won ? [] : stored() ? [[tell('Continue'), () => begin(stored())]] : []), [tell('Play again'), () => begin()], ...(opt.onExit ? [[tell(opt.exit || 'Back'), () => opt.onExit()]] : [])] }); if (opt.onEnd) opt.onEnd(won);
    }
    function pause(v) {
      if (mode !== 'play' || paused === v) return; paused = v; cam.free = null; onBlur(); acc = 0; if (opt.onPause) { pauseBtn.style.display = v ? 'none' : ''; place(); opt.onPause(v, api); return; }
      setMenu(v ? { title: tell('Paused'), rows: [[tell('Resume'), () => pause(false)], [tell('Back to checkpoint'), () => { const d = w.save(); d.hearts = w.max; begin(d); }], ...toggles(), [tell('Start over'), () => begin()], ...(opt.onExit ? [[tell(opt.exit || 'Quit'), () => opt.onExit()]] : [])] } : null);
    }
    function flush() { for (const o of w.out) { if (o[0] === 's') snd.play(o[1]); else if (o[0] === 'm') snd.song(o[1]); else if (o[0] === 'save') { if (opt.save) try { localStorage.setItem(saveKey, JSON.stringify(w.save())); } catch {} } } w.out.length = 0; }
    function prep() { w.usables = pack.sprites.some(q => q.role && /talk|door|switch/.test(q.role.k)) || pack.sprites.some(q => (q.rules || []).some(r => r.on && r.on.e === 'use')); w.ladders = pack.tilesets.some(t => (t.props || []).some(k => k > 3)); }
    let roomWas = -1, sizeWas = 0, talking = false;
    function frame(t) {
      raf = requestAnimationFrame(frame); if (dead) return; if (!W || !H) { last = 0; return; } let dt = last ? Math.min(100, t - last) : 0; last = t; if (Math.abs(dt - 16.67) < 2.5) dt = 1000 / 60; readPad(); if (dead) return;
      if (mode === 'play' && !paused) { acc += dt; let n = 0; while (acc >= 1000 / 60 - .01 && n++ < 6) { w.step(input()); acc -= 1000 / 60; flush(); } if (n > 5) acc = 0; }
      if (w.room !== roomWas || w.U !== sizeWas) { roomWas = w.room; sizeWas = w.U; cam.snap = true; cam.free = null; layout(); } if (padsOn() && sig() !== padSig) place(); if (!!w.say !== talking) { talking = !!w.say; pads.style.visibility = talking ? 'hidden' : ''; } paint(); overlay(); if (mode === 'play' && w.state !== 'play' && w.end > (w.state === 'won' ? 50 : 40)) finish(w.state === 'won');
    }
    const api = {
      root, sound: snd, pick, point: toArt, pause, layout, get world() { return w; }, get paused() { return paused; }, get mode() { return mode; }, mark(id, cell) { marked = id; markedCell = cell || null; },
      restart() { begin(); }, title, close() { dead = true; cancelAnimationFrame(raf); sizer.disconnect(); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true); window.removeEventListener('blur', onBlur); doc.removeEventListener('visibilitychange', onHide); snd.close(); root.remove(); },
      look(dx, dy) { const f = cam.free || (cam.free = { x: cam.x, y: cam.y }), k = dpr / s; f.x -= dx * k; f.y -= dy * k; f.now = 1; }, // the finger holds the picture
      // A page lies over the game, this far in from the right and from below. What it is about moves out from under it.
      cover(right, below, b, m = 14) {
        cam.over = [right, below]; const f = cam.free || (cam.free = { x: cam.x, y: cam.y }), k = dpr / s; if (!b) return; const go = (at, len, end) => len + m * 2 > end ? 0 : at + len + m > end ? at + len + m - end : at < m ? at - m : 0;
        f.x += go(b.x + (cam.rx - f.x) / k, b.w, W - right) * k; f.y += go(b.y + (cam.ry - f.y) / k, b.h, areaH - below) * k;
      },
      where(e) { const [x, y] = shown(e), sp = pack.sprites[e.s], k = s / dpr, all = repeats(e); return { x: all ? 0 : (x - cam.rx) * k, y: (y - cam.ry) * k, w: (all ? vw : sp.w) * k, h: sp.h * k }; }, get scale() { return s / dpr; }, get answers() { const k = u / dpr; return (menu ? menu.hits || [] : w.say ? optRects : []).map(r => r.map(v => v * k)); }, get choices() { return menu ? menu.rows.map(r => typeof r[0] === 'function' ? r[0]() : r[0]) : []; }, // for tests
      get view() { return { W, H, areaH, portrait, vw, vh, s, u }; },
      swap(next) { const old = w; pack = next; snd.use(pack); w = world(pack, { seed: 9 }); prep(); const kept = w.adopt(old); if (w.R && w.R.song != null) snd.song(w.R.song); cam.snap = true; if (!kept) w = fresh(); layout(); return kept; },
    };
    prep(); layout(); if (opt.title) title(); else { mode = 'play'; flush(); layout(); } raf = requestAnimationFrame(frame); root.focus({ preventScroll: true }); return api;
  }
  return { ROLES, CLIPS, ONCE, clipsOf, clipFor, world, mount, picture, measure, wrap, pages, letter, signs, text, sound, beam, lampSpot, EV };
}
const PK = pickselEngine();
