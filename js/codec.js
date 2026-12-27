'use strict';
/* Picksel — Codec. A whole game in as few letters as possible, so it fits in a link.
   A context-mixing compressor in the PAQ family, tuned for pixel art: it predicts every bit from the pixels around it,
   the same pixel one frame earlier, or the letters before it, and stores only the surprise.
   Whole-number arithmetic only: a game packed on one phone must open on every other. Self-contained for exported games. */
function pickselCodec() {
  const CURVE = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
  const squash = d => { if (d > 2047) return 4095; if (d < -2047) return 0; const w = d & 127, i = (d >> 7) + 16; return (CURVE[i] * (128 - w) + CURVE[i + 1] * w + 64) >> 7; };
  const STRETCH = new Int16Array(4096); { let k = 0; for (let x = -2047; x <= 2047; x++) { const v = squash(x); for (let i = k; i <= v; i++) STRETCH[i] = x; k = v + 1; } for (; k < 4096; k++) STRETCH[k] = 2047; }
  const RATE = new Int32Array(64); for (let i = 0; i < 64; i++) RATE[i] = Math.floor(65536 / (i + 1.6));
  const BITS = 20, MASK = (1 << BITS) - 1, MAXN = 7;

  // The model and the coder are shared by packing and unpacking; `coding` says which way the bits flow.
  function machine(input) {
    const coding = !input, out = []; let pos = 0, x1 = 0, x2 = 0xffffffff, x = 0;
    const P = new Uint16Array(1 << BITS).fill(32768), C = new Uint8Array(1 << BITS), W = new Int32Array(256 * 4 * MAXN).fill(20000), at = new Int32Array(MAXN), st = new Int32Array(MAXN);
    const A1 = new Uint16Array(33 * 1024), next = () => pos < (input ? input.length : 0) ? input[pos++] : 0; for (let c = 0; c < 1024; c++) for (let i = 0; i < 33; i++) A1[c * 33 + i] = squash((i - 16) * 128) * 16;
    if (!coding) for (let i = 0; i < 4; i++) x = ((x << 8) | next()) >>> 0;
    function bit(y, n, ws) { // n contexts are in `at`, ws picks the set of weights
      let dot = 0; for (let i = 0; i < n; i++) { const s = STRETCH[P[at[i]] >> 4]; st[i] = C[at[i]] ? s : 0; dot += st[i] * W[ws + i] >> 8; }
      const d = Math.max(-2047, Math.min(2047, dot >> 8)), p0 = squash(d), lo = (d + 2048) >> 7, w = (d + 2048) & 127, a = (ws / MAXN & 1023) * 33 + lo, p1 = (A1[a] * (128 - w) + A1[a + 1] * w) >> 11;
      const p = Math.max(1, Math.min(4095, (p0 + p1 * 3 + 2) >> 2)), mid = (x1 + Math.floor((x2 - x1) / 4096) * p) >>> 0; if (!coding) y = x <= mid ? 1 : 0; if (y) x2 = mid; else x1 = (mid + 1) >>> 0;
      while (((x1 ^ x2) & 0xff000000) === 0) { if (coding) out.push(x2 >>> 24); else x = ((x << 8) | next()) >>> 0; x1 = (x1 << 8) >>> 0; x2 = ((x2 << 8) | 255) >>> 0; }
      const err = ((y << 12) - p0) * 12; for (let i = 0; i < n; i++) W[ws + i] += (st[i] * err + 0x2000) >> 14;
      const t = y ? 65535 : 0; A1[a] += (t - A1[a]) >> 6; A1[a + 1] += (t - A1[a + 1]) >> 6;
      for (let i = 0; i < n; i++) { const k = at[i], c = C[k]; P[k] += Math.trunc((t - P[k]) * RATE[c] / 65536); if (c < 40) C[k] = c + 1; } return y;
    }
    const h = new Int32Array(MAXN);
    function symbol(v, n, set) { // one byte, most significant bit first, with n context hashes in h
      let c = 1; for (let b = 7; b >= 0; b--) { for (let i = 0; i < n; i++) at[i] = (Math.imul(h[i] ^ Math.imul(c, 0x2F0B4C47), 0x9E3779B1) >>> 7) & MASK; c = c << 1 | bit(v >> b & 1, n, (set * 256 + c) * MAXN); } return c & 255;
    }
    const mix = (a, b) => Math.imul(Math.imul(a, 0x2545F491) ^ (b + 0x3C6EF372), 0x6C8E9CF5) ^ (a >>> 15);
    return {
      text(bytes, n) { // letters: what usually follows the last one, two, three, four, or this far into the word
        const o = coding ? bytes : new Uint8Array(n); let c4 = 0, word = 0;
        for (let i = 0; i < n; i++) { h[0] = 1; h[1] = mix(2, c4 & 255); h[2] = mix(3, c4 & 0xffff); h[3] = mix(4, c4 & 0xffffff); h[4] = mix(5, c4); h[5] = mix(6, word); const v = symbol(coding ? bytes[i] : 0, 6, 0); if (!coding) o[i] = v; c4 = c4 << 8 | v; word = (v >= 97 && v <= 122) || (v >= 65 && v <= 90) ? mix(word, v) : v; } return o;
      },
      pixels(px, w, hh, frames, salt) { // pictures: left, above, the corners, and the frame before
        const n = w * hh * frames, o = coding ? px : new Uint8Array(n), F = w * hh;
        for (let i = 0; i < n; i++) {
          const q = i % F, xx = q % w, yy = (q / w) | 0, L = xx ? o[i - 1] : 0, U = yy ? o[i - w] : 0, UL = xx && yy ? o[i - w - 1] : 0, UR = yy && xx < w - 1 ? o[i - w + 1] : 0, LL = xx > 1 ? o[i - 2] : 0, UU = yy > 1 ? o[i - 2 * w] : 0, B = i >= F ? o[i - F] : -1, B2 = i >= F ? (xx < w - 1 ? o[i - F + 1] : 0) : -1;
          h[0] = mix(11, L << 8 | U); h[1] = mix(12, L << 16 | U << 8 | UR) ^ UL; h[2] = mix(13, L); h[3] = mix(14, U); h[4] = mix(mix(15, L << 16 | U << 8 | UL), UR << 16 | LL << 8 | UU); h[5] = B < 0 ? mix(16, UL << 8 | UR) : mix(17, B << 16 | L << 8 | U); h[6] = B < 0 ? mix(18, salt) : mix(19, B << 8 | B2);
          const v = symbol(coding ? px[i] : 0, 7, B < 0 ? 1 : 2); if (!coding) o[i] = v;
        } return o;
      },
      finish() { if (coding) { out.push(x1 >>> 24, x1 >>> 16 & 255, x1 >>> 8 & 255, x1 & 255); while (out.length && out[out.length - 1] === 0) out.pop(); } return Uint8Array.from(out); },
    };
  }

  /* The pack: words and numbers as JSON, then every picture and map in the order the JSON lists them. */
  const te = new TextEncoder(), td = new TextDecoder(), num = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255];
  const planes = a => { let wide = 0; for (const v of a) if (v > 255 || v < 0) { wide = 1; break; } return wide; };
  function encode(pack) {
    const strip = (o, f) => { const q = { ...o }; for (const k of f) delete q[k]; return q; }, pics = [...pack.sprites, ...pack.tilesets];
    const head = { ...strip(pack, ['sprites', 'tilesets', 'rooms', 'pals']), pals: pack.pals.map(p => [...p].map(c => (c >>> 0).toString(36)).join(' ')) };
    head.sprites = pack.sprites.map(s => ({ ...strip(s, ['px', 'im', 'lit', 'clip', 'per', 'foot']), z: planes(s.px) })); head.tilesets = pack.tilesets.map(s => ({ ...strip(s, ['px', 'im', 'per', 'fl']), z: planes(s.px) }));
    const maps = pack.rooms.map(r => Array.from(r.tiles || [], t => t + 1)); head.rooms = pack.rooms.map((r, i) => ({ ...strip(r, ['tiles']), z: r.tiles ? planes(maps[i]) : -1 }));
    const text = te.encode(JSON.stringify(head)), m = machine(); m.text(num(text.length), 4); m.text(text, text.length);
    const put = (a, w, hh, n, z, salt) => { m.pixels(Uint8Array.from(a, v => v & 255), w, hh, n, salt); if (z) m.pixels(Uint8Array.from(a, v => v >> 8 & 255), w, hh, n, salt + 1); };
    pics.forEach((s, i) => put(s.px, s.w, s.h, s.durs ? s.durs.length : 1, planes(s.px), 0)); pack.rooms.forEach((r, i) => { if (r.tiles) put(maps[i], r.cols, r.rows, 1, planes(maps[i]), 7); }); return m.finish();
  }
  function decode(bytes) {
    const m = machine(bytes), l = m.text(null, 4), n = (l[0] << 24 | l[1] << 16 | l[2] << 8 | l[3]) >>> 0; if (!n || n > 4e6) throw Error('This is not a Picksel game, or the link was cut off'); let pack;
    try { pack = JSON.parse(td.decode(m.text(null, n))); } catch { throw Error('This link was cut off or changed on its way'); }
    const get = (w, hh, k, z, salt) => { if (!(w > 0 && hh > 0 && k > 0 && w * hh * k <= 3e7)) throw Error('Damaged game'); const a = m.pixels(null, w, hh, k, salt); if (!z) return a; const b = m.pixels(null, w, hh, k, salt + 1), o = new Uint16Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] | b[i] << 8; return o; };
    pack.pals = pack.pals.map(p => Uint32Array.from(p.split(' '), v => parseInt(v, 36))); for (const s of [...pack.sprites, ...pack.tilesets]) s.px = get(s.w, s.h, s.durs ? s.durs.length : 1, s.z, 0); for (const r of pack.rooms) if (r.z >= 0) r.tiles = Int16Array.from(get(r.cols, r.rows, 1, r.z, 7), t => t - 1); return pack;
  }
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function toText(b) { let s = ''; for (let i = 0; i < b.length; i += 3) { const v = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); s += ABC[v >> 18] + ABC[v >> 12 & 63] + (i + 1 < b.length ? ABC[v >> 6 & 63] : '') + (i + 2 < b.length ? ABC[v & 63] : ''); } return s; }
  function fromText(s) { const v = [...String(s).replace(/[^A-Za-z0-9_-]/g, '')].map(c => ABC.indexOf(c)), o = []; for (let i = 0; i + 1 < v.length; i += 4) { const n = v[i] << 18 | v[i + 1] << 12 | (v[i + 2] || 0) << 6 | (v[i + 3] || 0); o.push(n >> 16 & 255); if (i + 2 < v.length) o.push(n >> 8 & 255); if (i + 3 < v.length) o.push(n & 255); } return Uint8Array.from(o); }
  return { encode, decode, toText, fromText };
}
const Codec = pickselCodec();
