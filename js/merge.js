'use strict';
/* Picksel — Merge: one project, several hands. What two sides have done since they last agreed comes together: thing by thing, object by
   object, pixel by pixel. A house that both changed is drawn again with what both chose. Where both changed the very same spot, the one here
   stays, and it is said. What comes in is one step, and ↶ takes it back. */

const Merge = (() => {
  const view = ArrayBuffer.isView, nil = v => v == null, thing = v => !!v && typeof v === 'object' && !view(v) && !Array.isArray(v), blank = v => v instanceof Uint32Array && isEmpty(v);
  // The same? What is missing, null, and a picture with nothing in it are.
  function alike(a, b) {
    if (a === b) return true; if (nil(a) || nil(b)) return nil(a) ? nil(b) || blank(b) : blank(a); if (typeof a !== 'object' || typeof b !== 'object') return false;
    if (view(a) || view(b)) { if (!view(a) || !view(b) || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    if (Array.isArray(a) !== Array.isArray(b) || Array.isArray(a) && a.length !== b.length) return false; for (const k in a) if (!alike(a[k], b[k])) return false; for (const k in b) if (!(k in a) && !alike(null, b[k])) return false; return true;
  }
  // A few letters that change when anything in it does.
  function sum(v) {
    let a = 0x811c9dc5, b = 0x3c6ef372; const mix = x => { a = Math.imul(a ^ x, 0x01000193); a ^= a >>> 15; b = Math.imul(b + x | 0, 0x5bd1e995); b ^= b >>> 13; }, text = s => { mix(s.length); for (let i = 0; i < s.length; i++) mix(s.charCodeAt(i)); };
    const walk = v => {
      if (nil(v) || blank(v)) return mix(1); if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) < 2 ** 32 ? (mix(2), mix(v < 0 ? 1 : 0), mix(v | 0)) : (mix(3), text(String(v))); if (typeof v === 'string') return mix(4), text(v); if (typeof v === 'boolean') return mix(v ? 5 : 6);
      if (view(v)) { mix(7); mix(v.length); for (let i = 0; i < v.length; i++) mix(v[i]); } else if (Array.isArray(v)) { mix(8); mix(v.length); v.forEach(walk); } else { mix(9); for (const k of Object.keys(v).sort()) if (!nil(v[k]) && !blank(v[k])) { text(k); walk(v[k]); } mix(10); }
    }; walk(v); return (a >>> 0).toString(36) + (b >>> 0).toString(36).padStart(7, '0');
  }

  /* ---------- three versions become one ----------
     w: what both started from, m: mine, n: what comes in. What only one side changed is taken from there. say hears of every spot where mine stayed although n had changed it too. */
  function meet(w, m, n, at, say) {
    if (alike(n, w) || alike(n, m)) return m; if (alike(m, w)) return n;
    if (view(m) && view(n) && m.length === n.length) { const b = view(w) && w.length === m.length ? w : null, out = m.slice(); let lost = 0; for (let i = 0; i < out.length; i++) { const o = b ? b[i] : 0; if (n[i] !== o && n[i] !== m[i]) { if (m[i] === o) out[i] = n[i]; else lost++; } } if (lost) say([...at, lost]); return out; }
    if (Array.isArray(m) && Array.isArray(n)) return lists(Array.isArray(w) ? w : [], m, n, at, say);
    if (thing(m) && thing(n)) { const b = thing(w) ? w : {}, out = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(n)])) { const v = meet(b[k], m[k], n[k], [...at, k], say); if (v !== undefined) out[k] = v; } return out; }
    say(at); return m;
  }
  const kin = v => thing(v) ? ['thing', v.a, v.k, v.c, v.id, v.on && v.on.e].join() : Array.isArray(v) ? 'list' : typeof v; // two rules, actions or choices of the same kind
  // Lists: by id where everything has one, by place where the length is the same, otherwise by what is in them. Nobody's additions are lost, and the order is the one of the side that changed it.
  function lists(w, m, n, at, say, each = meet) {
    const named = [w, m, n].every(l => l.every(v => thing(v) && !nil(v.id)));
    if (!named && w.length === m.length && m.length === n.length) return m.map((v, i) => { if (alike(n[i], w[i]) || alike(n[i], v)) return v ?? null; if (alike(v, w[i])) return n[i] ?? null; if (kin(v) === kin(n[i]) || view(v) || view(n[i])) return each(w[i], v, n[i], [...at, i], say) ?? null; say([...at, i]); return v ?? null; });
    const read = l => { const seen = new Map(), at = new Map(); for (const v of l) { const k = named ? v.id : JSON.stringify(v), c = seen.get(k) || 0; seen.set(k, c + 1); at.set(c ? k + '\n' + c : k, v); } return at; }, [W, M, N] = [w, m, n].map(read), got = new Map();
    for (const [k, v] of M) if (N.has(k)) got.set(k, named ? each(W.get(k), v, N.get(k), [...at, k], say) : v); else if (!W.has(k)) got.set(k, v); else if (!alike(W.get(k), v)) { got.set(k, v); say([...at, k]); } // new here; or taken away there, but changed here
    for (const [k, v] of N) if (!M.has(k)) { if (!W.has(k)) got.set(k, v); else if (!alike(W.get(k), v)) say([...at, k]); } // new there; or taken away here, although changed there
    const both = l => [...l.keys()].filter(k => W.has(k) && M.has(k) && N.has(k)).join('\n'), theirs = both(M) === both(W) && both(N) !== both(W), [lead, rest] = (theirs ? [N, M] : [M, N]).map(l => [...l.keys()]), out = lead.filter(k => got.has(k)), have = new Set(out), other = theirs ? M : N;
    rest.forEach((k, i) => { if (!got.has(k) || have.has(k)) return; let j = i - 1; while (j >= 0 && !have.has(rest[j])) j--; let to = j < 0 ? 0 : out.indexOf(rest[j]) + 1; while (to < out.length && !W.has(out[to]) && !other.has(out[to])) to++; out.splice(to, 0, k); have.add(k); }); return out.map(k => got.get(k)); // after what was added here at the same place
  }

  /* ---------- a whole thing: sprite, tiles or room ---------- */
  const PICTURE = new Set(['w', 'h', 'frames', 'layers', 'tags', 'tile', 'made', 'foot', 'cols', 'rows', 'tiles']), half = (a, pic) => Object.fromEntries(Object.entries(a).filter(([k]) => PICTURE.has(k) === pic));
  const again = (a, R) => { if (sameRecipe(a.made, R)) return a; const { ref, palette, ...q } = serializeAsset(remadeAs(hydrateAsset(serializeAsset(a)), R)); return q; };
  // Where the upper left corner of w is in q, a larger or smaller canvas with the same drawing on it. Null: it is another drawing.
  function shift(w, q) {
    if (w.w === q.w && w.h === q.h) return [0, 0]; if (w.foot && q.foot) return [q.foot[0] - w.foot[0], q.foot[1] - w.foot[1]]; const dw = q.w - w.w, dh = q.h - w.h; if (Math.abs(dw) > 128 || Math.abs(dh) > 128) return null;
    const l = w.layers.findIndex(l => l.cels.some(c => c && !isEmpty(c))); if (l < 0 || !q.layers[l]) return [0, 0]; const f = w.layers[l].cels.findIndex(c => c && !isEmpty(c)), a = w.layers[l].cels[f], full = [], some = []; a.forEach((v, i) => { if (v >>> 24) full.push(i); }); for (let i = 0; i < full.length; i += Math.max(1, full.length / 240)) some.push(full[i | 0]);
    const all = q.layers[l].cels, tries = [all[f], ...all.slice(0, 12)].filter(Boolean); if (!tries.length) return [0, 0];
    for (const b of tries) { let best = null, most = 0; for (let y = Math.min(0, dh); y <= Math.max(0, dh); y++) for (let x = Math.min(0, dw); x <= Math.max(0, dw); x++) { let n = 0; for (const i of some) { const X = i % w.w + x, Y = (i / w.w | 0) + y; if (X >= 0 && Y >= 0 && X < q.w && Y < q.h && b[Y * q.w + X] === a[i]) n++; } if (n > most) { most = n; best = [x, y]; } } if (most >= some.length * .6) return best; } return null;
  }
  const onto = (q, [x, y], w, h) => { // the same on another canvas
    if (!x && !y && q.w === w && q.h === h) return q; const out = { ...q, w, h, layers: q.layers.map(l => ({ ...l, cels: l.cels.map(c => { if (!c) return c; const o = new Uint32Array(w * h), a = Math.max(0, -x), n = Math.min(q.w, w - x) - a; if (n > 0) for (let j = Math.max(0, -y); j < Math.min(q.h, h - y); j++) o.set(c.subarray(j * q.w + a, j * q.w + a + n), (j + y) * w + x + a); return o; }) })) };
    if (q.role && q.role.area) out.role = { ...q.role, area: [q.role.area[0] + x, q.role.area[1] + y, q.role.area[2], q.role.area[3]] }; if (q.foot) out.foot = [q.foot[0] + x, q.foot[1] + y]; return out;
  };
  const seal = a => a.frames.map((_, f) => sum(a.layers.map(l => l.cels[f])));
  // Which picture of w is which of q: the equal ones first, between those the ones that look most alike. What is left over is new.
  function names(w, q) {
    const a = seal(w), b = seal(q), seen = new Map(), out = b.map(k => { const c = seen.get(k) || 0; seen.set(k, c + 1); return '+' + k + c; }); // both have added the same one: it is one
    const like = (i, j) => { let n = 0, all = 0; w.layers.forEach((l, k) => { const c = l.cels[i], d = q.layers[k] && q.layers[k].cels[j]; if (!c) return; const step = Math.max(1, c.length / 900 | 0); for (let x = 0; x < c.length; x += step) if (c[x] >>> 24) { all++; if (d && d[x] === c[x]) n++; } }); return all ? n / all : 0; };
    const best = (n, m, score, i0, j0, pair) => { // the way through both lists that agrees most, always forward
      const L = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), S_ = Array.from({ length: n }, (_, i) => Float32Array.from({ length: m }, (_, j) => score(i0 + i, j0 + j))); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = Math.max(S_[i][j] ? S_[i][j] + L[i + 1][j + 1] : 0, L[i + 1][j], L[i][j + 1]);
      for (let i = 0, j = 0; i < n && j < m;) if (S_[i][j] && Math.abs(L[i][j] - S_[i][j] - L[i + 1][j + 1]) < 1e-4) pair(i0 + i++, j0 + j++); else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
    };
    const gap = (i0, i1, j0, j1) => { if (i1 - i0 === j1 - j0) for (let j = j0; j < j1; j++) out[j] = 'w' + (i0 + j - j0); else if (i1 > i0 && j1 > j0) best(i1 - i0, j1 - j0, (i, j) => { const v = like(i, j); return v > .4 ? v : 0; }, i0, j0, (i, j) => { out[j] = 'w' + i; }); };
    let i0 = 0, j0 = 0; best(a.length, b.length, (i, j) => a[i] === b[j] ? 1 : 0, 0, 0, (i, j) => { gap(i0, i, j0, j); out[j] = 'w' + i; i0 = i + 1; j0 = j + 1; }); gap(i0, a.length, j0, b.length); return out;
  }
  // Films as lists of pictures with names: one can be added here while another is painted there, and an animation knows its first and its last.
  function film(w, m, n, at, say) {
    const ids = [w.frames.map((_, i) => 'w' + i), names(w, m), names(w, n)], [M, N] = [m, n].map(seal); M.forEach((k, i) => { if (N.indexOf(k) !== N.lastIndexOf(k) || M.indexOf(k) !== i || M.lastIndexOf(k) !== i) return; const j = N.indexOf(k), [p, q] = [ids[1][i], ids[2][j]]; if (j >= 0 && p !== q) { if (p[0] === 'w' && !ids[2].includes(p)) ids[2][j] = p; else if (q[0] === 'w' && !ids[1].includes(q)) ids[1][i] = q; } }); // the same picture on both sides has one name
    for (const l of ids.slice(1)) { let from = 0, last = -1; for (let j = 0; j <= l.length; j++) { const k = j === l.length ? w.frames.length : l[j][0] === 'w' ? +l[j].slice(1) : null; if (k == null) continue; if (k > last && j - from === k - last - 1) for (let i = from; i < j; i++) l[i] = 'w' + (last + 1 + i - from); from = j + 1; last = k; } } // as many between two known ones as there were: those
    const open = (a, id) => { const seen = new Map(); return { ...a, frames: a.frames.map((f, i) => ({ ...f, id: id[i], cels: Object.fromEntries(a.layers.map(l => [l.id, l.cels[i] || null])) })), layers: a.layers.map(({ cels, ...l }) => l), tags: (a.tags || []).map(t => { const c = seen.get(t.name) || 0; seen.set(t.name, c + 1); return { ...t, id: t.name + '\n' + c, from: id[t.from], to: id[t.to] }; }) }; };
    const [a, b, c] = [w, m, n].map((q, i) => open(q, ids[i])), ends = k => (w, m, n) => (w && alike(m[k], w[k]) ? [n[k]] : w && alike(n[k], w[k]) ? [m[k]] : [m[k], n[k]]), tags = lists(a.tags, b.tags, c.tags, [...at, 'tags'], say, (w, m, n) => ({ ...meet(w && { ...w, from: 0, to: 0 }, { ...m, from: 0, to: 0 }, { ...n, from: 0, to: 0 }, [...at, 'tags'], say), from: ends('from')(w, m, n), to: ends('to')(w, m, n) }));
    const r = meet(...[a, b, c].map(({ tags, ...q }) => q), at, say), place = new Map(r.frames.map((f, i) => [f.id, i])), where = l => [l].flat().map(id => place.get(id)).filter(i => i != null); if (!r.frames.length || !r.layers.length) return m;
    return { ...r, frames: r.frames.map(({ id, cels, ...f }) => f), layers: r.layers.map(l => ({ ...l, cels: r.frames.map(f => f.cels[l.id] || null) })), tags: tags.map(({ id, ...t }) => { const x = where(t.from), y = where(t.to), all = [...x, ...y]; return all.length ? { ...t, from: Math.min(...(x.length ? x : all)), to: Math.max(...all) } : null; }).filter(Boolean) }; // both have made it longer: it is as long as both together
  }
  function asset(w, m, n, say, twins, who, moved) {
    const two = () => { // both stay, side by side
      const as = '~' + sum(half(n, true)), ids = new Map([n, ...(n.objects || [])].map(q => [q.id, q.id + as])), t = { ...n, id: n.id + as, name: n.name + ' · ' + who, layers: n.layers.map(l => ({ ...l, id: l.id + as })) }; for (const k of ['objects', 'role', 'rules', 'game']) if (n[k]) t[k] = remapIds(n[k], ids); twins.set(m.id, t); say([m.id, 'picture']); return m;
    };
    if (alike(n, w) || alike(n, m)) return m; if (alike(m, w)) return n; if (!w) return two(); // nobody knows how it began
    // Both come from the same recipe: what was chosen on either side goes into one, and what was painted by hand on top is carried over.
    if ([w, m, n].every(isMade) && w.made.by === m.made.by && m.made.by === n.made.by && [w, m, n].every(handWork)) {
      const same = (a, b) => a.made.w === b.made.w && a.made.h === b.made.h, box = same(m, w) ? n : m; if (!same(m, w) && !same(n, w) && !same(m, n)) say([m.id, 'size']);
      const R_ = cleanMade({ by: m.made.by, w: box.made.w, h: box.made.h, o: meet(w.made.o || {}, m.made.o || {}, n.made.o || {}, [m.id, 'look'], say) }); [w, m, n] = [w, m, n].map(q => again(q, R_));
    }
    // A layer keeps its place, also when drawing it again has given it a new id.
    if (w.layers.length === m.layers.length && m.layers.length === n.layers.length) { const has = (a, id) => a.layers.some(l => l.id === id), as = q => ({ ...q, layers: q.layers.map((l, i) => l.id !== m.layers[i].id && !has(m, l.id) && !has(q, m.layers[i].id) ? { ...l, id: m.layers[i].id } : l) }); w = as(w); n = as(n); }
    const [mp, np] = [m, n].map(q => !alike(half(q, true), half(w, true))), room = m.kind === 'map' || n.kind === 'map', grid = a => [a.w, a.h, a.cols, a.rows, a.kind === 'map'].join(); if (!mp || !np || alike(half(m, true), half(n, true))) return { ...half(np ? n : m, true), ...meet(half(w, false), half(m, false), half(n, false), [m.id], say) };
    if (grid(m) !== grid(n) || grid(m) !== grid(w)) { // onto one canvas, as large as both need
      const [a, b] = room ? [] : m.kind === 'tileset' ? w.w === m.w && w.w === n.w ? [[0, 0], [0, 0]] : [] : [shift(w, m), shift(w, n)]; // new rows of tiles come at the bottom
      if (a && b) { const l = Math.max(a[0], b[0]), t = Math.max(a[1], b[1]), W_ = l + Math.max(m.w - a[0], n.w - b[0]), H_ = t + Math.max(m.h - a[1], n.h - b[1]); moved.set(m.id, [l, t]); w = onto(w, [l, t], W_, H_); m = onto(m, [l - a[0], t - a[1]], W_, H_); n = onto(n, [l - b[0], t - b[1]], W_, H_); }
      else { two(); return { ...half(m, true), ...meet(half(w, false), half(m, false), half(n, false), [m.id], say) }; }
    }
    return film(w, m, n, [m.id], say);
  }

  /* ---------- a whole project ---------- */
  const PARTS = ['name', 'palette', 'rampStarts', 'moods', 'game', 'sounds', 'songs'], bare = d => ({ ...d, assets: d.assets.map(({ ref, palette, ...a }) => a) }), byId = d => new Map(d.assets.map(a => [a.id, a]));
  function projects(was, mine, now, who = 'Claude') {
    [was, mine, now] = [was, mine, now].map(bare); const notes = [], twins = new Map(), moved = new Map(), say = at => notes.push(at), out = {}, [W, M, N] = [was, mine, now].map(byId); for (const k of PARTS) out[k] = meet(was[k], mine[k], now[k], ['', k], say);
    out.assets = lists(was.assets, mine.assets, now.assets, [], say, (w, m, n) => asset(w, m, n, say, twins, who, moved)); { const had = new Set(out.assets.map(a => a.id)); out.assets = out.assets.flatMap(a => { const t = twins.get(a.id); return t && !had.has(t.id) ? [a, t] : [a]; }); }
    // Taken away on one side, but just placed on the other: it stays. So do the tiles of a room that stays.
    const have = new Set(out.assets.map(a => a.id)), old = new Set(was.assets.flatMap(a => (a.objects || []).map(o => o.id))), uses = [M, N].map(side => new Set([...side.values()].flatMap(a => a.kind === 'map' && have.has(a.id) ? [a.tilesetId, ...(a.objects || []).filter(o => !old.has(o.id)).map(o => o.src)] : [])));
    [M, N].forEach((side, i) => { for (const id of uses[i]) if (side.has(id) && !have.has(id)) { out.assets.push(side.get(id)); have.add(id); } });
    // Every thing stands where it was put, whoever has changed its picture: what counts is the place of its foot, or of the corner its picture had before.
    const O = byId(out), corner = new Map(), sides = [W, M, N, O], mark = (o, i) => { const a = o && sides[i].get(o.src); if (!a) return null; const p = a.foot || (() => { const k = i + o.src, w = W.get(o.src); if (!corner.has(k)) corner.set(k, i === 3 && moved.get(o.src) || (w && w !== a && !w.foot && shift(w, a)) || [0, 0]); return corner.get(k); })(); return [o.flip ? a.w - p[0] : p[0], p[1]]; };
    out.assets = out.assets.map(r => {
      if (r.kind !== 'map' || !r.objects || r === M.get(r.id)) return r; const lists = sides.slice(0, 3).map(l => new Map(((l.get(r.id) || {}).objects || []).map(o => [o.id, o]))), ids = new Set(r.objects.map(o => o.id));
      return { ...r, objects: r.objects.map(o => {
        const q = { ...o }, raw = lists.map(l => l.get(o.id)), at = raw.map((o, i) => { const p = mark(o, i); return p && [o.x + p[0], o.y + p[1]]; }), end = mark(q, 3); if (q.on && !ids.has(q.on)) delete q.on; if (!end) return q;
        const to = raw[1] && (!raw[2] || !raw[0] || !alike(at[1], at[0]) || !at[2]) ? at[1] : at[2]; if (to) { q.x = to[0] - end[0]; q.y = to[1] - end[1]; } return q;
      }) };
    });
    const now_ = byId(out), changed = [...out.assets.filter(a => !M.has(a.id)).map(a => ['new', a]), ...out.assets.filter(a => M.has(a.id) && !alike(a, M.get(a.id))).map(a => ['changed', a]), ...mine.assets.filter(a => !now_.has(a.id)).map(a => ['gone', a])].map(([how, a]) => ({ how, id: a.id, name: a.name, kind: a.kind || 'sprite' })), parts = PARTS.filter(k => !alike(out[k], mine[k]));
    const name = id => ((now_.get(id) || M.get(id) || N.get(id) || {}).name) || 'The game'; return { d: out, changed, parts, moved: out.assets.map(a => a.id).join() !== mine.assets.map(a => a.id).join(), kept: notes.map(([id, ...at]) => ({ thing: name(id), at: at.join(' › ') })) };
  }

  /* ---------- only what is different ----------
     A side is a project of which only some things are named: { parts, order, assets: [[id, the thing or null]] }. diff: two of them, with what differs between two versions
     and what newly placed objects show. whole: a project again, with everything that is not named taken from `mine`. */
  function diff(was, now) {
    [was, now] = [was, now].map(bare); const W = byId(was), N = byId(now), [a, b] = [was, now].map(d => ({ parts: {}, order: d.assets.map(q => q.id), assets: [] })); for (const k of PARTS) if (!alike(was[k], now[k])) { a.parts[k] = was[k] ?? null; b.parts[k] = now[k] ?? null; }
    const ids = new Set([...b.order, ...a.order].filter(id => !alike(W.get(id), N.get(id)))), old = new Set(was.assets.flatMap(q => (q.objects || []).map(o => o.id))); for (const id of [...ids]) { const r = N.get(id); if (r && r.kind === 'map') for (const q of [W.has(id) ? null : r.tilesetId, ...(r.objects || []).filter(o => !old.has(o.id)).map(o => o.src)]) if (N.has(q)) ids.add(q); }
    for (const id of ids) { a.assets.push([id, W.get(id) || null]); b.assets.push([id, N.get(id) || null]); } return { was: a, now: b };
  }
  function whole(side, mine) { const M = byId(mine), own = new Map(side.assets); return { ...Object.fromEntries(PARTS.map(k => [k, k in side.parts ? side.parts[k] : mine[k]])), assets: side.order.map(id => own.has(id) ? own.get(id) : M.get(id)).filter(Boolean) }; }

  /* ---------- anything with pictures in it ↔ a few bytes, every pixel exact ---------- */
  async function pack(v) {
    const parts = [], put = u8 => parts.push(u8), text = JSON.stringify(v, (k, x) => {
      if (x instanceof Uint32Array) { const pal = new Map(), low = new Uint8Array(x.length); for (let i = 0; i < x.length && pal.size < 257; i++) { let c = pal.get(x[i]); if (c === undefined) pal.set(x[i], c = pal.size); low[i] = c; } if (pal.size > 256) { put(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)); return { $px: x.length }; } put(low); return { $px: x.length, p: [...pal.keys()].map(c => c.toString(36)).join(' ') }; }
      if (x instanceof Int16Array) { put(new Uint8Array(x.buffer, x.byteOffset, x.byteLength)); return { $map: x.length }; } return x;
    }), t = new TextEncoder().encode(text), head = new Uint8Array(4); new DataView(head.buffer).setUint32(0, t.length); return Formats.deflate(new Uint8Array(await new Blob([head, t, ...parts]).arrayBuffer()));
  }
  async function unpack(u8) {
    const b = await Formats.inflate(u8), n = new DataView(b.buffer, b.byteOffset).getUint32(0); let at = 4 + n; const take = n => { if (at + n > b.length) throw Error('Something is missing in it'); const u = b.slice(at, at + n); at += n; return u; };
    return JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)), (k, x) => { if (!x || typeof x !== 'object') return x; if (x.$px != null) { if (x.p == null) return new Uint32Array(take(x.$px * 4).buffer); const pal = Uint32Array.from(x.p.split(' '), c => parseInt(c, 36)), low = take(x.$px), o = new Uint32Array(x.$px); for (let i = 0; i < o.length; i++) o[i] = pal[low[i]]; return o; } return x.$map != null ? new Int16Array(take(x.$map * 2).buffer) : x; });
  }
  return { alike, sum, meet, projects, diff, whole, pack, unpack, PARTS };
})();

/* ---------- what comes in, in the open project ---------- */
const copyParts = d => clone(Object.fromEntries(Merge.PARTS.map(k => [k, d[k]])));
// was: what the other side started from, now: what it made of it, both whole or only what is different. → { changed, parts, kept }, or changed is empty when there was nothing new.
function takeIn(was, now, label, who) {
  commitFloat(); const mine = serialize(), [w, n] = [was, now].map(d => d.order ? Merge.whole(d, mine) : d), r = Merge.projects(w, mine, n, who); if (!r.changed.length && !r.parts.length && !r.moved) return r;
  const had = new Map(mine.assets.map(a => [a.id, a])), got = new Map(r.d.assets.map(a => [a.id, a])), ids = r.changed.map(c => c.id), side = (d, l) => ({ parts: copyParts(d), order: d.assets.map(a => a.id), assets: ids.map(id => [id, l.get(id) || null]) });
  const e = { type: 'take', aid: null, before: side(mine, had), after: side(r.d, got) }; putTake(e.after); pushUndo(e, label || 'Changes'); dirty(); refreshAll(); updMoodPill(); scheduleSave(); return r;
}
function putTake(s) {
  if (playing) stopPlay(); const live = new Map(project.assets.map(a => [a.id, a])), at = project.assets.indexOf(doc), size = doc.w + 'x' + doc.h;
  for (const [id, d] of s.assets) { if (!d) { live.delete(id); assetViews.delete(id); if (stampSource === id) stampSource = null; continue; } const q = hydrateAsset(serializeAsset(d)), A_ = live.get(id); if (!A_) { live.set(id, q); continue; } const ref = A_.ref; for (const k of Object.keys(A_)) delete A_[k]; Object.assign(A_, q, { ref }); }
  project.assets.splice(0, 1 / 0, ...s.order.map(id => live.get(id)).filter(Boolean)); const p = clone(s.parts); Object.assign(project, p); if (project.activeMood && !activeMood()) project.activeMood = null; moodVer++;
  if (!project.assets.includes(doc)) { doc = null; switchAsset(project.assets[Math.min(at, project.assets.length - 1)].id, true); } else { cur = { layer: clamp(cur.layer, 0, doc.layers.length - 1), frame: clamp(cur.frame, 0, doc.frames.length - 1) }; sel = null; if (!(doc.objects || []).some(o => o.id === objSel)) objSel = null; if (size !== doc.w + 'x' + doc.h) fit(); }
  onionCache.clear(); compDirty = true; docVer++;
}
