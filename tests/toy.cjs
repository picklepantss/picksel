// Small games from a drawing, played without a screen. Used by engine.cjs and reach.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ctx = vm.createContext({ console, Math, JSON, Object, Array, Map, Set, String, Number, Date, Uint8Array });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/engine.js'), 'utf8') + ';globalThis.PK = PK;' + fs.readFileSync(path.join(__dirname, '../js/reach.js'), 'utf8') + ';globalThis.RE = pickselReach(PK)', ctx);
const { PK, RE } = ctx;

/* A game from a drawing: # wall, = ledge, ^ spikes, H ladder, ~ water, letters are things. */
const SP = { P: 'player', o: 'pickup', E: 'enemy', D: 'door', G: 'goal', T: 'talk', S: 'spring', C: 'check', B: 'block', W: 'switch', Z: 'zone', X: 'hazard' };
function game(rooms, things = {}, extra = {}) {
  const sprites = [], index = {}, kinds = { ...SP };
  const sprite = (ch, d) => { index[ch] = sprites.length; const w = d.w || 12, h = d.h || 14; sprites.push({ id: 's' + ch, name: d.name || ch, w, h, box: [0, 0, w, h], durs: d.durs || [100], tags: d.tags || [], role: { k: kinds[ch], ...d.role }, rules: d.rules || [], c: '#fff' }); };
  for (const ch of Object.keys(SP)) sprite(ch, things[ch] || {}); for (const ch of Object.keys(things)) if (!SP[ch]) sprite(ch, things[ch]);
  const list = rooms.map((R, n) => {
    const rows = R.map.trim().split('\n').map(r => r.trim()), cols = rows[0].length, objs = [], tiles = [];
    rows.forEach((r, y) => { assert.equal(r.length, cols, 'ragged map row ' + y); [...r].forEach((c, x) => { tiles.push({ '#': 0, '=': 1, '^': 2, H: 3, '~': 4 }[c] ?? -1); if (index[c] != null) { const s = sprites[index[c]], id = c + (objs.filter(o => o.id[0] === c).length + 1) + (n ? '@' + n : ''); objs.push({ id, s: index[c], x: x * 16 + 8 - s.w / 2, y: y * 16 + 16 - s.h, ...(R.objs && R.objs[id]) }); } }); });
    return { id: 'r' + n, name: 'Room ' + n, w: cols * 16, h: rows.length * 16, cols, rows: rows.length, tw: 16, th: 16, ts: 0, tiles, objs, view: R.view || 'side', exits: R.exits || {}, rules: R.rules || [], floor: R.floor, still: R.still };
  });
  return { id: 'test', name: 'Test', start: 0, vars: [{ id: 'coins', name: 'Coins', start: 0, show: 1 }, { id: 'keys', name: 'Key', start: 0, show: 1 }], sprites, rooms: list, tilesets: [{ props: [1, 2, 3, 4, 5], cols: 5, n: 5 }], sounds: [], songs: [], rules: [], ...extra };
}
const play = (w, keys = '', n = 1) => { const I = {}; for (const k of keys) I[k] = 1; for (let i = 0; i < n; i++) w.step(I); return w; };
const until = (w, keys, f, max = 900) => { let i = 0; while (!f(w) && i++ < max) play(w, keys); assert(i <= max, 'never happened: ' + f); return i; };
module.exports = { PK, RE, game, play, until };
