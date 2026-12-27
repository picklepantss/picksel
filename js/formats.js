'use strict';
/* Picksel — file formats: ZIP, PNG, GIF, Aseprite (.aseprite/.ase), Godot resources, palettes.
   Pixels are Uint32Array in little-endian ABGR (same as ImageData's Uint32 view). */
const Formats = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();

  /* ---------- CRC32 + ZIP (store only) ---------- */
  const CRC = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  function zip(files) { // [{name, data:Uint8Array}]
    const parts = [], central = []; let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true);
      h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + sz;
    }
    let csize = 0; for (const p of central) csize += p.length;
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  async function unzip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Not a zip file');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Damaged zip');
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(start, start + csize);
      if (method === 0) out[name] = raw.slice();
      else if (method === 8) { const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')); out[name] = new Uint8Array(await new Response(s).arrayBuffer()); }
    }
    return out;
  }

  /* ---------- GIF encoder ---------- */
  function lzw(minCode, px) {
    const clear = 1 << minCode, eoi = clear + 1;
    let codeSize = minCode + 1, next = eoi + 1, dict = new Map();
    const out = []; let cur = 0, bits = 0;
    const emit = c => { cur |= c << bits; bits += codeSize; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; } };
    emit(clear);
    let prefix = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], key = (prefix << 8) | k, v = dict.get(key);
      if (v !== undefined) { prefix = v; continue; }
      emit(prefix);
      if (next === 4096) { emit(clear); dict = new Map(); codeSize = minCode + 1; next = eoi + 1; }
      else { if (next >= (1 << codeSize)) codeSize++; dict.set(key, next++); }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (bits > 0) out.push(cur & 255);
    return out;
  }

  function gif(frames, w, h, delays, scale = 1) {
    const W = w * scale, H = h * scale;
    const counts = new Map(); let hasT = false;
    for (const f of frames) for (let i = 0; i < f.length; i++) {
      const c = f[i]; if ((c >>> 24) < 128) { hasT = true; continue; }
      const k = c & 0xFFFFFF; counts.set(k, (counts.get(k) || 0) + 1);
    }
    const maxC = hasT ? 255 : 256;
    let colors = [...counts.keys()];
    if (colors.length > maxC) colors = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxC).map(e => e[0]);
    if (!colors.length) colors = [0];
    const idx = new Map(); colors.forEach((c, i) => idx.set(c, i));
    const tIdx = hasT ? colors.length : 0;
    const near = k => {
      let v = idx.get(k); if (v !== undefined) return v;
      let best = 0, bd = Infinity; const r = k & 255, g = (k >> 8) & 255, b = (k >> 16) & 255;
      for (let i = 0; i < colors.length; i++) { const c = colors[i]; const d = (r - (c & 255)) ** 2 + (g - ((c >> 8) & 255)) ** 2 + (b - ((c >> 16) & 255)) ** 2; if (d < bd) { bd = d; best = i; } }
      idx.set(k, best); return best;
    };
    const total = colors.length + (hasT ? 1 : 0);
    let bits = 1; while ((1 << bits) < Math.max(2, total)) bits++;
    const out = [];
    const put = (...b) => { for (const x of b) out.push(x); }, w16 = v => put(v & 255, (v >> 8) & 255);
    for (const ch of 'GIF89a') out.push(ch.charCodeAt(0));
    w16(W); w16(H); put(0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0);
    for (let i = 0; i < (1 << bits); i++) { const c = colors[i] || 0; put(c & 255, (c >> 8) & 255, (c >> 16) & 255); }
    put(0x21, 0xFF, 0x0B); for (const ch of 'NETSCAPE2.0') out.push(ch.charCodeAt(0)); put(3, 1, 0, 0, 0);
    const minCode = Math.max(2, bits);
    frames.forEach((f, fi) => {
      put(0x21, 0xF9, 4, (2 << 2) | (hasT ? 1 : 0)); w16(Math.max(2, Math.round((delays[fi] || 100) / 10))); put(tIdx, 0);
      put(0x2C); w16(0); w16(0); w16(W); w16(H); put(0);
      const px = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = f[((y / scale) | 0) * w + ((x / scale) | 0)];
        px[y * W + x] = (c >>> 24) < 128 ? tIdx : near(c & 0xFFFFFF);
      }
      put(minCode);
      const data = lzw(minCode, px);
      for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); out.push(n); for (let j = 0; j < n; j++) out.push(data[i + j]); }
      put(0);
    });
    put(0x3B);
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  }

  /* ---------- zlib via Compression Streams ---------- */
  async function inflate(u8) { const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }
  async function deflate(u8) { const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }

  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const join = l => { const u = new Uint8Array(l.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of l) { u.set(p, at); at += p.length; } return u; };

  /* ---------- PNG ----------
     Written and read here, not through a canvas: Safari may change every color a little when a canvas is read, so that nobody can be recognized
     by the way a device draws, and every browser rounds see-through colors. A pixel has to come back as exactly the color it was. */
  const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  async function squeeze(parts) { // zlib, piece by piece, so that a large picture never has to exist as a whole
    if (typeof CompressionStream !== 'undefined') { const cs = new CompressionStream('deflate'), out = new Response(cs.readable).arrayBuffer(), pen = cs.writable.getWriter(); for (const p of parts) await pen.write(p); pen.close(); return new Uint8Array(await out); }
    const all = join([...parts]), out = [new Uint8Array([0x78, 1])]; let a = 1, b = 0; for (let i = 0; i < all.length; i++) { a = (a + all[i]) % 65521; b = (b + a) % 65521; } // before iOS 16.4: the same file, only larger
    for (let i = 0; i < all.length; i += 65535) { const d = all.subarray(i, i + 65535), n = d.length; out.push(new Uint8Array([i + n >= all.length ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255]), d); }
    out.push(new Uint8Array([b >> 8, b & 255, a >> 8, a & 255])); return join(out);
  }
  async function png(px, w, h, k = 1) { // k: how many times larger
    const line = w * k * 4 + 1, head = new DataView(new ArrayBuffer(13)); head.setUint32(0, w * k); head.setUint32(4, h * k); head.setUint8(8, 8); head.setUint8(9, 6);
    const rows = function* () { // a row like the one above it says only that, which takes no space
      const per = Math.max(1, Math.floor(262144 / line)); let buf = new Uint8Array(per * line), n = 0;
      for (let y = 0; y < h; y++) {
        let same = y > 0; for (let x = y * w, e = x + w; same && x < e; x++) same = px[x] === px[x - w];
        for (let j = 0; j < k; j++) {
          let at = n * line; if (same || j) buf[at] = 2; else for (let x = y * w, e = x + w; x < e; x++) { const c = px[x] >>> 24 ? px[x] : 0; for (let i = 0; i < k; i++) { buf[++at] = c & 255; buf[++at] = c >> 8 & 255; buf[++at] = c >> 16 & 255; buf[++at] = c >>> 24; } }
          if (++n === per) { yield buf; buf = new Uint8Array(per * line); n = 0; }
        }
      }
      if (n) yield buf.subarray(0, n * line);
    };
    const chunk = (name, d) => { const u = new Uint8Array(d.length + 12), v = new DataView(u.buffer); v.setUint32(0, d.length); u.set(enc.encode(name), 4); u.set(d, 8); v.setUint32(d.length + 8, crc32(u.subarray(4, d.length + 8))); return u; };
    return join([PNG, chunk('IHDR', new Uint8Array(head.buffer)), chunk('sRGB', new Uint8Array(1)), chunk('IDAT', await squeeze(rows())), chunk('IEND', new Uint8Array(0))]);
  }
  // → { w, h, px }, or null where the browser has to help: another kind of file, or colors that have to be converted (a screenshot of an iPhone).
  async function readPNG(u8, most = 1 / 0) { // a larger one comes back as its size alone
    if (u8.length < 57 || PNG.some((b, i) => u8[i] !== b) || typeof DecompressionStream === 'undefined') return null;
    const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), data = []; let w = 0, h = 0, bits = 0, type = 0, lace = 0, pal = null, clear = null;
    for (let p = 8; p + 12 <= u8.length;) {
      const n = v.getUint32(p), name = String.fromCharCode(...u8.subarray(p + 4, p + 8)), d = u8.subarray(p + 8, p + 8 + n); p += n + 12;
      if (name === 'IHDR') { w = v.getUint32(16); h = v.getUint32(20); bits = d[8]; type = d[9]; lace = d[12]; } else if (name === 'PLTE') pal = d; else if (name === 'tRNS') clear = d; else if (name === 'IDAT') data.push(d); else if (name === 'IEND') break;
      else if (name === 'cICP' || (name === 'iCCP' && !/^[^\0]*srgb/i.test(String.fromCharCode(...d.subarray(0, 80))))) return null;
    }
    const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type]; if (!w || !h || !ch || !data.length || (type === 3 && !pal)) return null; if (w > most || h > most) return { w, h, px: null };
    const raw = await inflate(join(data)), px = new Uint32Array(w * h), step = Math.max(1, ch * bits >> 3), top = (1 << Math.min(8, bits)) - 1; let at = 0;
    const pass = (x0, y0, dx, dy) => {
      const pw = Math.ceil((w - x0) / dx), ph = Math.ceil((h - y0) / dy), len = (pw * ch * bits + 7) >> 3; if (pw < 1 || ph < 1) return; let up = new Uint8Array(len);
      for (let y = 0; y < ph; y++) {
        const f = raw[at++], row = raw.subarray(at, at += len); if (row.length < len) throw Error('This PNG is damaged');
        if (f) for (let i = 0; i < len; i++) { const a = i < step ? 0 : row[i - step], b = up[i]; if (f === 1) row[i] += a; else if (f === 2) row[i] += b; else if (f === 3) row[i] += (a + b) >> 1; else { const c = i < step ? 0 : up[i - step], pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - c - c); row[i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } }
        const get = bits === 8 ? k => row[k] : bits === 16 ? k => row[k * 2] : k => row[k * bits >> 3] >> (8 - bits - (k * bits & 7)) & top, is = (k, i) => bits === 16 ? row[k * 2] === clear[i * 2] && row[k * 2 + 1] === clear[i * 2 + 1] : get(k) === (clear[i * 2] << 8 | clear[i * 2 + 1]);
        for (let x = 0, k = 0, q = (y0 + y * dy) * w + x0; x < pw; x++, k += ch, q += dx) {
          if (type === 3) { const i = get(k), a = clear && i < clear.length ? clear[i] : 255; if (a) px[q] = pack(pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2], a); }
          else if (type & 2) { const a = type === 6 ? get(k + 3) : clear && is(k, 0) && is(k + 1, 1) && is(k + 2, 2) ? 0 : 255; if (a) px[q] = pack(get(k), get(k + 1), get(k + 2), a); }
          else { const g = Math.round(get(k) * 255 / top), a = type === 4 ? get(k + 1) : clear && is(k, 0) ? 0 : 255; if (a) px[q] = pack(g, g, g, a); }
        }
        up = row;
      }
    };
    if (lace) for (const q of [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]]) pass(...q); else pass(0, 0, 1, 1); return { w, h, px };
  }

  /* ---------- GIF reader ---------- */
  function unlzw(min, d, n) {
    const out = new Uint8Array(n), clear = 1 << min, from = new Uint16Array(4096), last = new Uint8Array(4096), pile = new Uint8Array(4097); for (let i = 0; i < clear; i++) last[i] = i;
    let size = min + 1, next = clear + 2, old = -1, first = 0, at = 0, bits = 0, acc = 0;
    for (let i = 0; at < n;) {
      while (bits < size) { if (i >= d.length) return out; acc |= d[i++] << bits; bits += 8; } const c = acc & (1 << size) - 1; acc >>= size; bits -= size;
      if (c === clear) { size = min + 1; next = clear + 2; old = -1; continue; } if (c === clear + 1) break; if (old < 0) { out[at++] = first = c; old = c; continue; }
      let k = 0, q = c; if (c >= next) { pile[k++] = first; q = old; } while (q > clear) { pile[k++] = last[q]; q = from[q]; } pile[k++] = first = last[q]; while (k && at < n) out[at++] = pile[--k];
      if (next < 4096) { from[next] = old; last[next++] = first; if (next === 1 << size && size < 12) size++; } old = c;
    } return out;
  }
  function readGIF(u8) { // → { w, h, frames: [{ px, dur }] }, every frame the way it is seen, or null for another kind of file
    if (u8.length < 14 || !/^GIF8[79]a$/.test(String.fromCharCode(...u8.subarray(0, 6)))) return null;
    const u16 = p => u8[p] | u8[p + 1] << 8, w = u16(6), h = u16(8), frames = []; let p = 13, dur = 100, clear = -1, after = 0, seen = new Uint32Array(w * h);
    const colors = f => { if (!(f & 128)) return null; const n = 2 << (f & 7), l = Array.from({ length: n }, (_, i) => pack(u8[p + i * 3], u8[p + i * 3 + 1], u8[p + i * 3 + 2], 255)); p += n * 3; return l; }, main = colors(u8[10]);
    const blocks = () => { const l = []; while (u8[p]) { l.push(u8.subarray(p + 1, p + 1 + u8[p])); p += u8[p] + 1; } p++; return join(l); };
    while (p < u8.length) {
      const kind = u8[p++]; if (kind === 0x21) { if (u8[p++] === 0xF9) { const f = u8[p + 1], t = u16(p + 2); after = f >> 2 & 7; dur = t < 2 ? 100 : t * 10; clear = f & 1 ? u8[p + 4] : -1; } blocks(); continue; } if (kind !== 0x2C) break;
      const X = u16(p), Y = u16(p + 2), fw = u16(p + 4), fh = u16(p + 6), f = u8[p + 8]; p += 9; const pal = colors(f) || main || [], idx = unlzw(u8[p++], blocks(), fw * fh), was = after === 3 ? seen.slice() : null; if ((frames.length + 1) * w * h > 33554432) throw Error('This GIF is too large for a phone');
      const order = f & 64 ? [[0, 8], [4, 8], [2, 4], [1, 2]].flatMap(([a, s]) => Array.from({ length: Math.max(0, Math.ceil((fh - a) / s)) }, (_, i) => a + i * s)) : null;
      for (let j = 0; j < fh; j++) { const y = Y + (order ? order[j] : j); if (y < h) for (let i = 0; i < fw && X + i < w; i++) { const c = idx[j * fw + i]; if (c !== clear) seen[y * w + X + i] = pal[c] || 0; } }
      frames.push({ px: seen.slice(), dur }); if (after === 2) for (let y = Y; y < Math.min(h, Y + fh); y++) seen.fill(0, y * w + X, y * w + Math.min(w, X + fw)); else if (was) seen = was; dur = 100; clear = -1; after = 0;
    }
    return frames.length ? { w, h, frames } : null;
  }

  const ASE_BLEND = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten']; ASE_BLEND[16] = 'add';

  /* ---------- Aseprite reader ---------- */
  async function readAseprite(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    const u16 = p => dv.getUint16(p, true), i16 = p => dv.getInt16(p, true), u32 = p => dv.getUint32(p, true);
    const str = p => { const n = u16(p); return [dec.decode(u8.subarray(p + 2, p + 2 + n)), p + 2 + n]; };
    if (u16(4) !== 0xA5E0) throw new Error('Not an Aseprite file');
    const nFrames = u16(6), w = u16(8), h = u16(10), depth = u16(12), hflags = u32(14), tIdx = u8[28];
    const gridW = u16(40), gridH = u16(42);
    const layers = [], frames = [], pending = [], tags = [];
    let palette = [], gotNewPal = false;
    let p = 128;
    for (let f = 0; f < nFrames; f++) {
      const fstart = p, fbytes = u32(p);
      if (u16(p + 4) !== 0xF1FA) throw new Error('Bad frame');
      const oldN = u16(p + 6), dur = u16(p + 8), newN = u32(p + 12);
      frames.push({ dur: dur || 100 });
      const n = newN || oldN; p += 16;
      for (let c = 0; c < n; c++) {
        const cs = u32(p), ct = u16(p + 4), b = p + 6;
        if (ct === 0x2004) {
          const fl = u16(b), type = u16(b + 2), bm = u16(b + 10), op = u8[b + 12];
          const [name] = str(b + 16);
          layers.push({ name, visible: !!(fl & 1), opacity: (hflags & 1) ? op : 255, type, blend: ASE_BLEND[bm] || 'normal' });
        } else if (ct === 0x2005) {
          const li = u16(b), x = i16(b + 2), y = i16(b + 4), op = u8[b + 6], type = u16(b + 7);
          if (type === 0) { const cw = u16(b + 16), ch = u16(b + 18); pending.push({ li, f, x, y, op, cw, ch, raw: u8.slice(b + 20, b + 20 + cw * ch * (depth / 8)) }); }
          else if (type === 1) pending.push({ li, f, link: u16(b + 16) });
          else if (type === 2) { const cw = u16(b + 16), ch = u16(b + 18); pending.push({ li, f, x, y, op, cw, ch, raw: await inflate(u8.subarray(b + 20, p + cs)) }); }
        } else if (ct === 0x2019) {
          const size = u32(b), first = u32(b + 4), last = u32(b + 8);
          if (!gotNewPal) palette = []; gotNewPal = true;
          palette.length = Math.max(palette.length, size);
          let q = b + 20;
          for (let i = first; i <= last; i++) {
            const fl = u16(q); palette[i] = pack(u8[q + 2], u8[q + 3], u8[q + 4], u8[q + 5]); q += 6;
            if (fl & 1) q = str(q)[1];
          }
        } else if (ct === 0x0004 && !gotNewPal) {
          const packets = u16(b); let q = b + 2, i = 0;
          for (let k = 0; k < packets; k++) {
            i += u8[q]; let cnt = u8[q + 1] || 256; q += 2;
            for (let j = 0; j < cnt; j++, i++, q += 3) palette[i] = pack(u8[q], u8[q + 1], u8[q + 2], 255);
          }
        } else if (ct === 0x2018) {
          const nt = u16(b); let q = b + 10;
          for (let k = 0; k < nt; k++) {
            const from = u16(q), to = u16(q + 2); q += 17;
            const [name, nq] = str(q); q = nq; tags.push({ name, from, to });
          }
        }
        p += cs;
      }
      p = fstart + fbytes;
    }
    for (let i = 0; i < palette.length; i++) if (palette[i] === undefined) palette[i] = 0xFF000000;
    // convert cels
    const map = []; const outLayers = [];
    layers.forEach((L, i) => { if (L.type === 0) { map[i] = outLayers.length; outLayers.push({ name: L.name, visible: L.visible, opacity: L.opacity, blend: L.blend, cels: new Array(nFrames).fill(null) }); } });
    const bpp = depth / 8;
    for (const c of pending) {
      if (c.link !== undefined || map[c.li] === undefined) continue;
      const out = new Uint32Array(w * h);
      for (let yy = 0; yy < c.ch; yy++) {
        const Y = c.y + yy; if (Y < 0 || Y >= h) continue;
        for (let xx = 0; xx < c.cw; xx++) {
          const X = c.x + xx; if (X < 0 || X >= w) continue;
          const q = (yy * c.cw + xx) * bpp; let col;
          if (depth === 32) col = pack(c.raw[q], c.raw[q + 1], c.raw[q + 2], c.raw[q + 3]);
          else if (depth === 16) col = pack(c.raw[q], c.raw[q], c.raw[q], c.raw[q + 1]);
          else { const ix = c.raw[q]; col = (ix === tIdx) ? 0 : (palette[ix] || 0); }
          if (c.op !== 255) { const a = Math.round((col >>> 24) * c.op / 255); col = ((col & 0xFFFFFF) | (a << 24)) >>> 0; }
          out[Y * w + X] = col;
        }
      }
      outLayers[map[c.li]].cels[c.f] = out;
    }
    for (const c of pending) {
      if (c.link === undefined || map[c.li] === undefined) continue;
      const src = outLayers[map[c.li]].cels[c.link];
      outLayers[map[c.li]].cels[c.f] = src ? src.slice() : null;
    }
    if (!outLayers.length) outLayers.push({ name: 'Layer 1', visible: true, opacity: 255, cels: new Array(nFrames).fill(null) });
    return { w, h, layers: outLayers, frames, palette: palette.filter(c => c !== undefined), tags, grid: (gridW && gridH) ? { w: gridW, h: gridH } : null };
  }

  /* ---------- Aseprite writer ---------- */
  class BW {
    constructor() { this.a = []; }
    u8(v) { this.a.push(v & 255); } u16(v) { this.u8(v); this.u8(v >> 8); }
    i16(v) { this.u16(v & 0xFFFF); } u32(v) { this.u16(v & 0xFFFF); this.u16((v >>> 16) & 0xFFFF); }
    bytes(b) { for (let i = 0; i < b.length; i++) this.a.push(b[i]); }
    zeros(n) { for (let i = 0; i < n; i++) this.a.push(0); }
    str(s) { const e = enc.encode(s); this.u16(e.length); this.bytes(e); }
  }
  async function writeAseprite(doc) {
    const { w, h } = doc, nF = doc.frames.length;
    const frameBufs = [];
    for (let f = 0; f < nF; f++) {
      const chunks = [];
      const chunk = (type, body) => chunks.push({ type, body });
      if (f === 0) {
        for (const L of doc.layers) {
          const b = new BW(); b.u16((L.visible ? 1 : 0) | 2); b.u16(0); b.u16(0); b.u16(0); b.u16(0); b.u16(Math.max(0, ASE_BLEND.indexOf(L.blend || 'normal')));
          b.u8(L.opacity); b.zeros(3); b.str(L.name); chunk(0x2004, b.a);
        }
        if (doc.palette.length) {
          const b = new BW(); b.u32(doc.palette.length); b.u32(0); b.u32(doc.palette.length - 1); b.zeros(8);
          for (const c of doc.palette) { b.u16(0); b.u8(c & 255); b.u8((c >> 8) & 255); b.u8((c >> 16) & 255); b.u8(c >>> 24); }
          chunk(0x2019, b.a);
        }
        if (doc.tags.length) {
          const b = new BW(); b.u16(doc.tags.length); b.zeros(8);
          for (const t of doc.tags) { b.u16(t.from); b.u16(t.to); b.u8(0); b.u16(0); b.zeros(6); b.u8(155); b.u8(211); b.u8(90); b.u8(0); b.str(t.name); }
          chunk(0x2018, b.a);
        }
      }
      for (let li = 0; li < doc.layers.length; li++) {
        const cel = doc.layers[li].cels[f]; if (!cel) continue;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cel[y * w + x] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) continue;
        const cw = x1 - x0 + 1, ch = y1 - y0 + 1, raw = new Uint8Array(cw * ch * 4);
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const c = cel[(y0 + y) * w + x0 + x], q = (y * cw + x) * 4;
          raw[q] = c & 255; raw[q + 1] = (c >> 8) & 255; raw[q + 2] = (c >> 16) & 255; raw[q + 3] = c >>> 24;
        }
        const z = await deflate(raw);
        const b = new BW(); b.u16(li); b.i16(x0); b.i16(y0); b.u8(255); b.u16(2); b.i16(0); b.zeros(5); b.u16(cw); b.u16(ch); b.bytes(z);
        chunk(0x2005, b.a);
      }
      const fb = new BW();
      let size = 16; for (const c of chunks) size += 6 + c.body.length;
      fb.u32(size); fb.u16(0xF1FA); fb.u16(Math.min(chunks.length, 0xFFFF)); fb.u16(doc.frames[f].dur); fb.zeros(2); fb.u32(chunks.length);
      for (const c of chunks) { fb.u32(6 + c.body.length); fb.u16(c.type); fb.bytes(c.body); }
      frameBufs.push(new Uint8Array(fb.a));
    }
    let total = 128; for (const b of frameBufs) total += b.length;
    const hb = new BW();
    hb.u32(total); hb.u16(0xA5E0); hb.u16(nF); hb.u16(w); hb.u16(h); hb.u16(32); hb.u32(1); hb.u16(100);
    hb.u32(0); hb.u32(0); hb.u8(0); hb.zeros(3); hb.u16(Math.min(256, doc.palette.length) % 256); hb.u8(1); hb.u8(1);
    hb.i16(0); hb.i16(0); hb.u16(doc.tile.w); hb.u16(doc.tile.h); hb.zeros(84);
    return new Blob([new Uint8Array(hb.a), ...frameBufs], { type: 'application/octet-stream' });
  }

  /* ---------- Godot 4 resources ---------- */
  function godotSpriteFrames(png, rects, durs, tags) {
    const base = Math.min(...durs);
    const lines = [`[gd_resource type="SpriteFrames" load_steps=${rects.length + 2} format=3]`, '', `[ext_resource type="Texture2D" path="res://${png}" id="1_tex"]`, ''];
    rects.forEach((r, i) => { lines.push(`[sub_resource type="AtlasTexture" id="AtlasTexture_${i}"]`, 'atlas = ExtResource("1_tex")', `region = Rect2(${r.x}, ${r.y}, ${r.w}, ${r.h})`, ''); });
    const anims = (tags.length ? tags : [{ name: 'default', from: 0, to: rects.length - 1 }]).map(t => {
      const fr = []; for (let i = t.from; i <= t.to; i++) fr.push(`{\n"duration": ${+(durs[i] / base).toFixed(3)},\n"texture": SubResource("AtlasTexture_${i}")\n}`);
      return `{\n"frames": [${fr.join(', ')}],\n"loop": true,\n"name": &"${t.name.replace(/"/g, '')}",\n"speed": ${+(1000 / base).toFixed(3)}\n}`;
    });
    lines.push('[resource]', `animations = [${anims.join(', ')}]`, '');
    return lines.join('\n');
  }
  function godotTileSet(png, tw, th, coords, props = {}) {
    const L = ['[gd_resource type="TileSet" load_steps=3 format=3]', '', `[ext_resource type="Texture2D" path="res://${png}" id="1_tex"]`, '',
      '[sub_resource type="TileSetAtlasSource" id="TileSetAtlasSource_1"]', 'texture = ExtResource("1_tex")', `texture_region_size = Vector2i(${tw}, ${th})`];
    const hw = tw / 2, hh = th / 2, poly = `PackedVector2Array(${-hw}, ${-hh}, ${hw}, ${-hh}, ${hw}, ${hh}, ${-hw}, ${hh})`;
    let phys = false, kinds = false;
    for (const [x, y] of coords) {
      L.push(`${x}:${y}/0 = 0`);
      const p = props[`${x}:${y}`];
      if (p === 'solid' || p === 'oneway') { phys = true; L.push(`${x}:${y}/0/physics_layer_0/polygon_0/points = ${poly}`); if (p === 'oneway') L.push(`${x}:${y}/0/physics_layer_0/polygon_0/one_way = true`); }
      else if (p) { kinds = true; L.push(`${x}:${y}/0/custom_data_0 = "${p}"`); }
    }
    L.push('', '[resource]', `tile_size = Vector2i(${tw}, ${th})`);
    if (phys) L.push('physics_layer_0/collision_layer = 1');
    if (kinds) L.push('custom_data_layer_0/name = "kind"', 'custom_data_layer_0/type = 4'); // "hurt", "ladder" and "water"
    L.push('sources/0 = SubResource("TileSetAtlasSource_1")', '');
    return L.join('\n');
  }
  // TileMap scene (format 2). cells: [x, y, atlasX, atlasY]
  function godotRoom(tilesetPath, name, cells, objs = []) {
    const ints = [];
    for (const [x, y, ax, ay] of cells) ints.push(((y << 16) | (x & 0xFFFF)) | 0, (ax << 16) | 0, ay | 0);
    const texs = [...new Set(objs.map(o => o.tex))], root = name.replace(/[^\w]/g, '_');
    const out = [`[gd_scene load_steps=${2 + texs.length} format=3]`, '', `[ext_resource type="TileSet" path="res://${tilesetPath}" id="1_ts"]`];
    texs.forEach((t, i) => out.push(`[ext_resource type="Texture2D" path="res://${t}" id="${i + 2}_tx"]`));
    out.push('', `[node name="${root}" type="Node2D"]`, 'texture_filter = 1', '', `[node name="Tiles" type="TileMap" parent="."]`, 'tile_set = ExtResource("1_ts")', 'format = 2',
      `layer_0/tile_data = PackedInt32Array(${ints.join(', ')})`);
    if (objs.length) {
      out.push('', '[node name="Objects" type="Node2D" parent="."]');
      const seen = {};
      for (const o of objs) {
        seen[o.name] = (seen[o.name] || 0) + 1;
        out.push('', `[node name="${o.name.replace(/[^\w]/g, '_')}${seen[o.name] > 1 ? seen[o.name] : ''}" type="Sprite2D" parent="Objects"]`,
          ...(o.back ? ['z_index = -1'] : []), `position = Vector2(${o.x}, ${o.y})`, 'texture = ExtResource("' + (texs.indexOf(o.tex) + 2) + '_tx")', 'centered = false', ...(o.flip ? ['flip_h = true'] : []));
      }
    }
    out.push('');
    return out.join('\n');
  }
  function asepriteJSON(png, rects, durs, tags, w, h, sheetW, sheetH) {
    const frames = rects.map((r, i) => ({ filename: `frame ${i}`, frame: r, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h }, duration: durs[i] }));
    return JSON.stringify({ frames, meta: { app: 'Picksel', version: '1', image: png, format: 'RGBA8888', size: { w: sheetW, h: sheetH }, scale: '1', frameTags: tags.map(t => ({ name: t.name, from: t.from, to: t.to, direction: 'forward' })) } }, null, 1);
  }

  /* ---------- Palettes ---------- */
  function parsePalette(text) {
    const cols = [];
    if (/^GIMP Palette/i.test(text)) {
      for (const line of text.split(/\r?\n/)) { const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)/); if (m) cols.push(pack(+m[1], +m[2], +m[3], 255)); }
    } else if (/^JASC-PAL/i.test(text)) {
      text.split(/\r?\n/).slice(3).forEach(line => { const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)/); if (m) cols.push(pack(+m[1], +m[2], +m[3], 255)); });
    } else {
      for (const m of text.matchAll(/#?\b([0-9a-f]{6})\b/gi)) { const v = parseInt(m[1], 16); cols.push(pack(v >> 16, (v >> 8) & 255, v & 255, 255)); }
    }
    return cols;
  }
  function gpl(name, palette) {
    return 'GIMP Palette\nName: ' + name + '\nColumns: 8\n#\n' + palette.map(c => `${c & 255} ${(c >> 8) & 255} ${(c >> 16) & 255}\tUntitled`).join('\n') + '\n';
  }

  return { zip, unzip, inflate, deflate, godotRoom, png, readPNG, gif, readGIF, readAseprite, writeAseprite, godotSpriteFrames, godotTileSet, asepriteJSON, parsePalette, gpl, crc32 };
})();
