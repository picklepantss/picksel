'use strict';
/* Picksel — Pets: animals of the street, built like the people: joints, a coat, and poses that are only directions. They face right. */

const Pets = (() => {
  const INK = '1f171d', COAT = { tabby: { fur: '8d8078', dark: '4b4046', white: 'f3eee9', stripes: 1 }, ginger: { fur: 'd98a45', dark: 'a9562a', white: 'fbf0e2', stripes: 1 }, black: { fur: '3a3440', dark: '241f28', white: '3a3440', stripes: 0 }, white: { fur: 'ece4dc', dark: 'c4b7ae', white: 'fbf7f2', stripes: 0 }, sand: { fur: 'd6b48a', dark: 'a37c55', white: 'f8efe2', stripes: 1 } };
  const STEP = [[24, -8], [14, -2], [2, 4], [-12, 10], [-24, 2], [-14, -34], [4, -44], [20, -28]];
  const paws = i => ({ fn: STEP[i % 8], bf: STEP[(i + 2) % 8], ff: STEP[(i + 4) % 8], bn: STEP[(i + 6) % 8] });
  // fn, ff: the front legs near and far; bn, bf: the back legs; neck: which way the head goes; tail: how it curls.
  const MOVES = {
    Idle: { loop: 1, sit: 1, frames: [{ tail: 0 }, { tail: 1 }, { tail: 2 }, { tail: 1 }, { tail: 0, shut: 1 }], durs: [700, 260, 420, 260, 160] },
    Walk: { loop: 1, dur: 95, frames: [...Array(8).keys()].map(i => ({ ...paws(i), up: i % 4 === 1 ? 1 : 0, tail: Math.round(1 + Math.sin(i / 8 * 6.283)) })) },
    Stand: { loop: 1, frames: [{ tail: 0 }, { tail: 1 }, { tail: 2 }, { tail: 1 }], durs: [500, 240, 420, 240] },
    Eat: { loop: 1, frames: [{ neck: 1, tail: 0 }, { neck: .9, tail: 0, chew: 1 }, { neck: 1, tail: 1 }, { neck: .9, tail: 1, chew: 1 }], durs: [200, 160, 200, 160] },
    Happy: { loop: 1, sit: 1, frames: [{ tail: 2, shut: 1, nod: 0 }, { tail: 0, shut: 1, nod: -1 }], durs: [300, 300] },
  };
  function cat(b, x, y, pose = {}, look = 'tabby', { sit = pose.sit } = {}) {
    const C = typeof look === 'string' ? COAT[look] || COAT.tabby : { ...COAT.tabby, ...look }, out = new Board(b.w, b.h), put = (fn, line) => People.over(out, fn, line);
    const Y = y - (pose.up || 0), at = (u, v) => [x + u, Y + v], limb = People.limb, bars = (q, from, to, k = .95, lean = .35) => { if (!C.stripes) return; const f = q.color(C.fur), d = q.color(C.dark); for (let v = 0; v < q.h; v++) for (let u = 0; u < q.w; u++) { const i = v * q.w + u; if (q.ink[i] === f && u - x >= from && u - x <= to && Math.sin((u - x + (v - Y) * lean) * k) > .42) { q.ink[i] = d; } } };
    const tailOf = sat => put(q => { const t = pose.tail || 0, p = sat ? [[...at(-6, -2), 3.4], [...at(-12, -1.6), 3.2], [...at(-16 - (t > 1 ? 1 : 0), -3 - t), 3], [...at(-15 - t, -6 - t), 2.6]] : [[...at(-11, -14), 3.4], [...at(-15, -18), 3.2], [...at(-16 - t * .6, -24), 3], [...at(-14 - t * 1.6, -29), 2.8], [...at(-11 - t * 2, -30 + t), 2.4]]; limb(q, p, C.fur, -1); bars(q, -30, 0, 1.4, 1.1); }, 0);
    const head = (hx, hy) => { put(q => { for (const [u, d] of [[-4.6, -1], [1.6, 0]]) { q.poly([at(hx + u, hy - 2), at(hx + u + 1.4, hy - 7.6), at(hx + u + 4.2, hy - 3)], C.fur, d); q.line(...at(hx + u + 1.6, hy - 5), ...at(hx + u + 2, hy - 4), 'd99a90', 0); } q.oval(...at(hx, hy), 5.4, 4.8, C.fur, 0); q.shift(x + hx - 6, Y + hy - 5, 12, 2, 1); q.shift(x + hx - 6, Y + hy + 2, 12, 4, -1); if (C.stripes) { q.line(...at(hx - 1.6, hy - 5), ...at(hx - 1.2, hy - 2.6), C.dark, 0); q.line(...at(hx + 1, hy - 5), ...at(hx + 1, hy - 2.8), C.dark, 0); q.line(...at(hx - 5, hy + .4), ...at(hx - 3, hy + .8), C.dark, 0); } q.oval(...at(hx + 3.4, hy + 2), 2.9, 2.2, C.white, 0); q.oval(...at(hx + 1, hy + 3.4), 2.6, 1.6, C.white, -1); const e = at(hx + 1.6, hy - 1); if (pose.shut) { q.rect(Math.round(e[0]), Math.round(e[1]) + 1, 2, 1, INK); } else { q.rect(Math.round(e[0]), Math.round(e[1]) - 1, 2, 3, 'cfd06a', 1); q.rect(Math.round(e[0]) + 1, Math.round(e[1]) - 1, 1, 3, INK); } const n = at(hx + 5.4, hy + 1); q.rect(Math.round(n[0]), Math.round(n[1]) - 1, 2, 1, 'd9756b', 0); q.rect(Math.round(n[0]) - 1, Math.round(n[1]) + 1 + (pose.chew ? 1 : 0), 2, 1, INK, 2); }); };
    if (sit) {
      tailOf(1); put(q => { limb(q, [[...at(5, -11), 4.4], [...at(6.4, -5), 3.4], [...at(6.8, -1.4), 3]], C.fur, -2); q.oval(...at(8, -1.2), 2.4, 1.4, C.white, -2); });
      put(q => { q.oval(...at(-2, -6), 7.4, 6.4, C.fur, 0); limb(q, [[...at(-1, -8), 11], [...at(3, -14), 9], [...at(5, -17), 7]], C.fur, 0); q.shift(x - 12, Y - 4, 24, 5, -1); bars(q, -10, 4, 1, -.6); const w = q.color(C.white); for (let v = 0; v < q.h; v++) for (let u = 0; u < q.w; u++) { const i = v * q.w + u; if (q.ink[i] && u - x > 4.6 + (Y - v > 12 ? .8 : 0) && Y - v < 18) q.ink[i] = w; } });
      put(q => { q.oval(...at(-3.4, -4.6), 5, 4.6, C.fur, 0); q.shift(x - 9, Y - 3, 12, 4, -1); bars(q, -9, 1, 1.1, .8); q.oval(...at(1.4, -1.2), 3.4, 1.5, C.white, 0); }, -2); put(q => { limb(q, [[...at(3.6, -11), 4.6], [...at(4.4, -5), 3.6], [...at(4.6, -1.4), 3.2]], C.fur, 0); q.oval(...at(5.8, -1.2), 2.6, 1.5, C.white, 0); }, -2); head(8, -21 + (pose.nod || 0));
    } else {
      const n = pose.neck || 0, leg = (u, v, [a, f], back, dark) => put(q => { const s = at(u, v), r = Math.PI / 180, l = 6, k = [s[0] + Math.sin((a + (back ? 16 : 0)) * r) * l, s[1] + Math.cos((a + (back ? 16 : 0)) * r) * l], g = [k[0] + Math.sin((f - (back ? 18 : 0)) * r) * l, Math.min(y - 1.2, k[1] + Math.cos((f - (back ? 18 : 0)) * r) * l)]; limb(q, [[...s, back ? 7 : 5], [...k, 3.6], [...g, 3]], C.fur, dark); if (back) bars(q, -14, 0, 1.2, .8); q.oval(g[0] + .8, Math.min(y - 1, g[1] + .3), 2.4, 1.4, C.white, dark); }, -2), z = [0, 0];
      tailOf(0); leg(-6.5, -11, pose.bf || [4, -4], 1, -2); leg(9.5, -11, pose.ff || [-2, 2], 0, -2);
      put(q => { limb(q, [[...at(-7.5, -13.2), 9.6], [...at(0, -13), 9], [...at(8, -13.4), 9.4]], C.fur, 0); limb(q, [[...at(8.5, -14.5), 7.6], [...at(13 + n * 1.5, -18 + n * 8), 6]], C.fur, 0); q.shift(x - 14, Y - 11, 30, 4, -1); bars(q, -12, 7, .95, .3); const w = q.color(C.white); for (let v = 0; v < q.h; v++) for (let u = 0; u < q.w; u++) { const i = v * q.w + u; if (q.ink[i] && (v > Y - 10 || (u - x > 10 && v > Y - 15 + n * 3))) q.ink[i] = w; } });
      leg(-8.5, -11.5, pose.bn || z, 1, 0); leg(7, -11, pose.fn || z, 0, 0); head(16 + n * 2, -20.5 + n * 14.6);
    }
    out.edge(INK, 0); return b.stamp(out);
  }
  /* ---------- a pigeon ---------- */
  const FLOCK = { Idle: { loop: 1, frames: ['a', 'a', 'b', 'c', 'b'], durs: [700, 300, 90, 160, 90] }, Fly: { loop: 1, dur: 70, frames: ['f', 'g', 'h', 'g'] } };
  const KEY = { g: ['8f93a6', 0], G: ['8f93a6', 2], d: ['8f93a6', -3], k: ['4c4f66', 0], n: ['4f8f7f', 0], v: ['86669a', 0], o: ['e8923a', 0], p: ['d9756b', 0], b: ['3a3440', 0], w: ['e8e6ea', 0] };
  const BIRD = {
    a: ['.........ggg..', '........ggogg.', '........nnnb..', '.......gvnv...', '..gggGGGgvv...', '.ggkggGGggg...', 'kkggkggggg....', '.kkkgggggd....', '....dddd......', '.....p.p......', '.....pppp.....'],
    b: ['..............', '..............', '..............', '..........ggg.', '..gggGGGnggogg', '.ggkggGGgvnnb.', 'kkggkggggvv...', '.kkkgggggd....', '....dddd......', '.....p.p......', '.....pppp.....'],
    c: ['..............', '..............', '..............', '..............', '..gggGGGgg....', '.ggkggGGggvn..', 'kkggkggggvngg.', '.kkkgggggdngog', '....dddd...ggb', '.....p.p......', '.....pppp.....'],
    f: ['....kk........', '....kggk......', '.....gggk.ggg.', '......gGggogg.', '..gggGGGgvnnb.', '.kkkgggggvv...', 'kk..ddddd.....', '..............', '..............', '..............', '..............'],
    g: ['..............', '..............', '..........ggg.', 'kkkgggggggogg.', '..gggGGGgvnnb.', '.kkkgggggvv...', 'kk..ddddd.....', '..............', '..............', '..............', '..............'],
    h: ['..............', '..............', '..........ggg.', '.........ggogg', '..gggGGGgvnnb.', '.kkkgGGggvv...', 'kk..gggdd.....', '....kggk......', '.....kgk......', '......k.......', '..............'],
  };
  function bird(b, x, y, frame = 'a') { const q = new Board(b.w, b.h); q.grid(Math.round(x) - 6, Math.round(y) - 11, BIRD[frame], KEY); q.edge(INK, 1); return b.stamp(q); }

  /* ---------- small things to find, buy and give: about as large as a hand ---------- */
  const THINGS = {
    icecream: (b, x, y) => { b.poly([[x - 4, y - 1], [x + 4, y - 1], [x, y + 8]], 'd89a4a'); b.line(x - 2, y, x + 1, y + 4, 'd89a4a', -3); b.line(x + 2, y, x - 1, y + 4, 'd89a4a', -3); b.oval(x, y - 4, 5, 4.6, 'fbf6ef', 0); b.shift(x - 4, y - 8, 4, 4, 1); b.shift(x + 2, y - 5, 4, 5, -2); b.rect(x - 1, y - 9, 2, 2, 'e24a42', 1); },
    chips: (b, x, y) => { b.poly([[x - 5, y - 7], [x + 5, y - 7], [x + 4, y], [x + 5, y + 7], [x - 5, y + 7], [x - 4, y]], 'd8352f'); b.rect(x - 5, y - 7, 10, 2, 'f3c23c', 0); b.rect(x - 5, y + 5, 10, 2, 'f3c23c', -1); b.oval(x, y, 3, 2.6, 'f3c23c', 1); b.shift(x + 2, y - 5, 3, 11, -2); b.shift(x - 5, y - 5, 2, 10, 1); },
    can: (b, x, y) => { b.rect(x - 3, y - 6, 7, 12, '2f6fd0'); b.rect(x - 3, y - 6, 7, 1, 'c9ccd8', 2); b.rect(x - 2, y - 7, 5, 1, 'c9ccd8', 0); b.rect(x - 3, y + 5, 7, 1, 'c9ccd8', -2); b.oval(x + .5, y - .5, 2.4, 2.4, 'f6f2ea', 0); b.rect(x - 1, y - 1, 3, 1, 'e24a42', 0); b.shift(x + 2, y - 5, 2, 10, -2); b.shift(x - 3, y - 5, 1, 10, 2); },
    bread: (b, x, y) => { b.stroke([[x - 7, y + 2, 5], [x, y, 7], [x + 7, y - 2, 5]], 'd9954a', 0); b.shift(x - 9, y - 6, 20, 4, 2); for (const u of [-4, 0, 4]) b.line(x + u - 1, y - 3, x + u + 1, y + 1, 'd9954a', 4); b.shift(x - 9, y + 2, 20, 4, -2); },
    ball: (b, x, y) => People.ball(b, x, y, 6.5),
    riyal: (b, x, y) => { b.oval(x, y, 5.4, 6, 'f0c044', 0); b.oval(x, y, 3.6, 4.2, 'f0c044', -2); b.oval(x + .4, y + .4, 3, 3.6, 'f0c044', 1); b.rect(x - 1, y - 2, 1, 5, 'f0c044', -4); b.rect(x + 1, y - 2, 1, 5, 'f0c044', -4); b.shift(x - 6, y - 7, 5, 6, 2); },
    bottle: (b, x, y) => { b.rect(x - 2, y - 3, 5, 10, 'a9d6ee'); b.rect(x - 1, y - 6, 3, 3, 'a9d6ee', 1); b.rect(x - 1, y - 8, 3, 2, '3f8fd8'); b.rect(x - 2, y, 5, 3, '3f8fd8', 1); b.shift(x + 2, y - 3, 1, 10, -3); b.shift(x - 2, y - 3, 1, 10, 3); },
    bag: (b, x, y) => { b.stroke([[x - 4, y - 8, 1.6], [x - 3, y - 2, 2]], '3f8fd8', -2); b.stroke([[x + 4, y - 8, 1.6], [x + 3, y - 2, 2]], '3f8fd8', -2); b.poly([[x - 7, y - 4], [x + 7, y - 4], [x + 9, y + 8], [x - 9, y + 8]], '3f8fd8'); b.shift(x + 4, y - 4, 6, 12, -2); b.shift(x - 9, y - 4, 4, 12, 1); b.rect(x - 4, y, 8, 4, 'f6f2ea', 0); },
    key: (b, x, y) => { b.oval(x - 3, y - 3, 3.6, 3.6, 'f0c044'); b.oval(x - 3, y - 3, 1.4, 1.4, INK); b.stroke([[x - 1, y - 1, 2], [x + 6, y + 6, 2]], 'f0c044', 0); b.rect(x + 3, y + 5, 2, 2, 'f0c044', -2); b.rect(x + 5, y + 7, 2, 2, 'f0c044', -2); },
  };
  function item(b, x, y, name) { const q = new Board(b.w, b.h); (THINGS[name] || THINGS.riyal)(q, x, y); q.edge(INK, 0); return b.stamp(q); }
  const catSprite = (name, coat = 'tabby', moves = ['Idle', 'Walk'], role = { k: 'scenery' }) => Kit.clips(name, moves.map(m => { const [n, tag = n] = Array.isArray(m) ? m : [m], M = MOVES[n]; return [tag, M.frames.map(q => { const b = new Board(80, 60); cat(b, 40, 52, q, coat, { sit: M.sit }); return b; }), M.durs || M.dur || 100]; }), { role, foot: [40, 52], under: [26, 54] });
  const birdSprite = (name, moves = ['Idle', 'Fly'], role = { k: 'scenery' }) => Kit.clips(name, moves.map(m => [m, FLOCK[m].frames.map(f => { const b = new Board(24, 20); bird(b, 11, 17, f); return b; }), FLOCK[m].durs || FLOCK[m].dur]), { role, foot: [11, 17] });
  const itemSprite = (name, thing, role = { k: 'pickup' }) => Kit.piece(name, 40, 40, b => item(b, 20, 20, thing), { role, foot: [20, 30] });
  return { COAT, MOVES, cat, FLOCK, bird, THINGS, item, catSprite, birdSprite, itemSprite };
})();
