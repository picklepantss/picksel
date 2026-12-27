'use strict';
/* Picksel — Area: the part of a picture that counts. By itself that is everything drawn. Here a finger makes it smaller:
   the doorway of a house, the tip of a spear, the body under a big hat. And behind a doorway there is a room, made in one tap, way back included. */

const AREA_OF = {
  door: ['The doorway', 'The player enters here. The rest is only there to look at.'], player: ['The body', 'What bumps into walls and gets hurt'], enemy: ['The body', 'What hurts, and what can be hit'],
  hazard: ['What hurts', 'The rest is harmless'], block: ['The part that carries', 'The rest is only there to look at'], scenery: ['The solid part', 'The rest can be walked through'], pickup: ['Where to take it', 'Touching this part is enough'],
};
const areaWords = k => AREA_OF[k] || ['Where it counts', 'The rest is only there to look at'];
const firstLook = a => { const t = a.tags.find(t => /^(idle|stand)/i.test(t.name)); return composite(t ? clamp(t.from, 0, a.frames.length - 1) : 0, { float: false }, a); }, pictureBox = a => opaqueBox(firstLook(a), a.w, a.h);
function inPicture(a, [x, y, w, hh]) { const l = clamp(Math.round(x), 0, a.w - 1), t = clamp(Math.round(y), 0, a.h - 1); return [l, t, clamp(Math.round(x + w), l + 1, a.w) - l, clamp(Math.round(y + hh), t + 1, a.h) - t]; }

// A door drawn into something bigger, like a house: the tallest patch of one color that stands on the lower edge and is not the wall. Null when the picture is small enough to be the door itself.
function doorwayIn(a) {
  const c = firstLook(a), W = a.w, [X, Y, w, hh] = opaqueBox(c, W, a.h), hero = spritesWith('player')[0], hb = hero ? pictureBox(hero) : [0, 0, 12, 20], end = Y + hh, seen = new Uint8Array(c.length), n = new Map(); let wall = 0, most = 0, best = null, top = 0;
  if (w < Math.max(24, hb[2] * 2) || hh < hb[3] * 1.2) return null; for (let y = Y + (hh >> 1); y < end; y++) for (let x = X; x < X + w; x++) { const v = c[y * W + x], k = v >>> 24 ? (n.get(v) || 0) + 1 : 0; n.set(v, k); if (k > most) { most = k; wall = v; } }
  for (let y = end - 1; y >= Math.max(Y, end - 6); y--) for (let x = X; x < X + w; x++) {
    const v = c[y * W + x]; if (!(v >>> 24) || v === wall || seen[y * W + x]) continue; const todo = [y * W + x]; seen[y * W + x] = 1; let x0 = x, x1 = x, y0 = y, k = 0;
    while (todo.length) { const i = todo.pop(), p = i % W, q = (i - p) / W; k++; if (p < x0) x0 = p; if (p > x1) x1 = p; if (q < y0) y0 = q; for (const [e, f] of [[p - 1, q], [p + 1, q], [p, q - 1], [p, q + 1]]) if (e >= X && f >= Y && e < X + w && f < end && !seen[f * W + e] && c[f * W + e] === v) { seen[f * W + e] = 1; todo.push(f * W + e); } }
    const bw = x1 - x0 + 1, bh = end - y0; if (bw >= 4 && bw <= w * .6 && bh >= Math.max(6, hb[3] * .4) && bh <= hh * .95 && k >= bw * bh * .4 && k > top) { top = k; best = [x0, y0, bw, bh]; }
  }
  return best || inPicture(a, [X + (w - Math.max(8, hb[2])) / 2, end - Math.max(10, hb[3]), Math.max(8, hb[2]), Math.max(10, hb[3])]);
}

/* ---------- on the page of a thing ---------- */
function shadeRest(x, q, w, hh, k = 1) { x.fillStyle = 'rgba(14,16,20,.72)'; const [l, t, b, d] = q; x.fillRect(0, 0, w * k, t * k); x.fillRect(0, (t + d) * k, w * k, (hh - t - d) * k); x.fillRect(0, t * k, l * k, d * k); x.fillRect((l + b) * k, t * k, (w - l - b) * k, d * k); }
function areaRow(a, p, get, set) {
  const c = assetThumb(a, 46, undefined, true), q = p.area; if (q) { const x = c.getContext('2d'), k = c.width / a.w; shadeRest(x, q, a.w, a.h, k); x.lineWidth = Math.max(1, c.width / 46); x.strokeStyle = '#9bd35a'; x.strokeRect(q[0] * k, q[1] * k, q[2] * k, q[3] * k); }
  return h('button', { type: 'button', class: 'gWhat', onclick: () => openArea(a, p.k, get, set) }, h('span', { class: 'gStage sm' }, c), h('span', {}, h('b', {}, areaWords(p.k)[0]), h('small', {}, q ? `${q[2]} × ${q[3]} pixels of the picture` : 'All of the picture')), h('em', {}, 'Change'));
}
function openArea(a, k, get, set) { pushSheet('area', areaWords(k)[0], b => areaSheet(b, a, k, get, set)); }
function areaSheet(b, a, k, get, set) {
  if (!project.assets.includes(a)) return popSheet();
  const own = get().area, auto = pictureBox(a), W = b.clientWidth - 32 || 340, z = Math.min(W / a.w, Math.max(170, innerHeight * .44) / a.h), s = z >= 1 ? Math.min(24, Math.floor(z)) : z, dpr = Math.min(3, devicePixelRatio || 1), cv = h('canvas', { class: 'gArea', role: 'img', 'aria-label': 'Draw a box around the part that counts' }), x = cv.getContext('2d'), size = h('b', {}), pic = arrToCanvas(mapArr(firstLook(a), displayFn()), a.w, a.h);
  const hero = k === 'door' && spritesWith('player')[0], man = hero && arrToCanvas(mapArr(firstLook(hero), displayFn()), hero.w, hero.h), hb = hero && pictureBox(hero); let q = (own || auto).slice(), g = null;
  cv.width = Math.round(a.w * s * dpr); cv.height = Math.round(a.h * s * dpr); cv.style.width = a.w * s + 'px'; cv.style.height = a.h * s + 'px';
  const draw = () => {
    const d = s * dpr, [l, t, w, hh] = q; x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.fillStyle = '#2a2f3a'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(pic, 0, 0, cv.width, cv.height); shadeRest(x, q, a.w, a.h, d);
    if (man) { x.globalAlpha = .6; x.drawImage(man, hb[0], hb[1], hb[2], hb[3], (l + w / 2 - hb[2] / 2) * d, (t + hh - hb[3]) * d, hb[2] * d, hb[3] * d); x.globalAlpha = 1; } // is it big enough?
    x.lineWidth = 2 * dpr; x.strokeStyle = '#9bd35a'; x.strokeRect(l * d, t * d, w * d, hh * d); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { x.beginPath(); x.arc(clamp((l + i * w) * d, 7 * dpr, cv.width - 7 * dpr), clamp((t + j * hh) * d, 7 * dpr, cv.height - 7 * dpr), 7 * dpr, 0, 7); x.fillStyle = g && g.c && g.c[0] === i && g.c[1] === j ? '#fff' : '#9bd35a'; x.fill(); x.lineWidth = 2 * dpr; x.strokeStyle = '#000'; x.stroke(); }
    size.textContent = `${w} × ${hh} pixels`;
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; }, end = keep => { if (!g) return; const was = g.q; g = null; if (!keep) q = was; else if (!same(q, was)) { set('area', q.slice()); all.disabled = false; } draw(); };
  ownTouch(cv).onpointerdown = e => {
    if (g) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const [X, Y] = at(e); let c = null, near = 30 / s; for (const p of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const d = Math.hypot(q[0] + p[0] * q[2] + (p[0] ? 9 : -9) / s - X, q[1] + p[1] * q[3] + (p[1] ? 9 : -9) / s - Y); if (d < near) { near = d; c = p; } }
    g = { id: e.pointerId, X, Y, q: q.slice(), c, inside: X >= q[0] && Y >= q[1] && X < q[0] + q[2] && Y < q[1] + q[3] }; draw();
  };
  cv.onpointermove = e => {
    if (!g || e.pointerId !== g.id) return; const [X, Y] = at(e), dx = X - g.X, dy = Y - g.Y, [l, t, w, hh] = g.q, box = (x0, y0, x1, y1) => { q = inPicture(a, [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)]); };
    if (g.c) { const [i, j] = g.c; box(l + (i ? 0 : dx), t + (j ? 0 : dy), l + w + (i ? dx : 0), t + hh + (j ? dy : 0)); } else if (g.inside) q = [clamp(Math.round(l + dx), 0, a.w - w), clamp(Math.round(t + dy), 0, a.h - hh), w, hh]; else if (Math.hypot(dx, dy) * s > 6) box(Math.floor(g.X), Math.floor(g.Y), dx < 0 ? Math.floor(X) : Math.ceil(X), dy < 0 ? Math.floor(Y) : Math.ceil(Y)); draw();
  };
  cv.onpointerup = e => { if (g && e.pointerId === g.id) end(true); }; cv.onpointercancel = e => { if (g && e.pointerId === g.id) end(false); };
  const all = btn('All of the picture', () => { set('area', undefined); q = auto.slice(); all.disabled = true; draw(); }); all.disabled = !own;
  b.append(h('p', { class: 'gHint' }, areaWords(k)[1]), h('div', { class: 'gAreaBox' }, cv), h('div', { class: 'gDial' }, h('span', {}, 'Pull a corner, move it, or draw a new one'), size), h('div', { class: 'row gGap' }, all, k === 'door' && doorwayIn(a) ? btn('Find the door', () => { q = doorwayIn(a); set('area', q.slice()); all.disabled = false; draw(); }) : null)); draw();
}
// Pictures that grow, turn or shrink take their area along.
function areaEntries(a, fn) {
  const out = [], put = q => inPicture(a, fn(q)); if (a.role && a.role.area) { const before = grabMeta(a); a.role = { ...a.role, area: put(a.role.area) }; out.push({ type: 'meta', aid: a.id, stay: true, before, after: grabMeta(a) }); }
  for (const r of roomsOf()) { if (!(r.objects || []).some(o => o.src === a.id && o.p && o.p.area)) continue; const before = cloneObjs(r.objects); for (const o of r.objects) if (o.src === a.id && o.p && o.p.area) o.p = { ...o.p, area: put(o.p.area) }; out.push({ type: 'objs', aid: r.id, stay: true, before, after: cloneObjs(r.objects) }); } return out;
}

/* ---------- the room behind a door ---------- */
function plainDoor(view) { const d = project.assets.find(a => a.kind === 'sprite' && roleOf(a).k === 'door' && !roleOf(a).area && !doorwayIn(a)); if (d) return d; const n = buildPart('door', view); addAssets([n]); return n; }
// A door is only half a door until the other side leads back. The whole house does not stand inside the house again: there it is a door.
function wayBack(room, o, to) {
  const a = assetById(o.src), p = paramsOf(a, o), view = seenFrom(to), d = p.area ? plainDoor(view) : a, id = nid(), before = cloneObjs(to.objects), spot = view === 'top' && !(to.objects || []).length ? [Math.round((to.w - d.w) / 2), to.h - to.tile.h - d.h] : floorSpot(to, d);
  objsOf(to).push({ id, src: d.id, x: spot[0], y: spot[1], flip: false, back: false, p: { ...(roleOf(d).k === 'door' ? {} : { k: 'door' }), to: room.id, at: o.id, ...(p.auto ? { auto: 1 } : {}) } });
  pushUndo({ type: 'objs', aid: to.id, stay: true, before, after: cloneObjs(to.objects) }, 'Door back'); objChange(room, o.id, x => { x.p = { ...x.p, to: to.id, at: id }; }, 'Door'); scheduleSave();
}
function roomBehind(room, o, a, set) {
  const from = room || roomFor(a) || startRoom(), ts = from && tsOf(from) || project.assets.find(q => q.kind === 'tileset'); if (!ts) { toast('Make some tiles first'); return null; }
  const view = from ? seenFrom(from) : 'side', T = ts.tile, r = mkRoom(/^door\b/i.test(a.name) ? 'Room ' + (roomsOf().length + 1) : a.name + ' inside', ts, clamp(from ? Math.min(from.cols, Math.round(192 / T.w)) : 12, 6, 64), clamp(from ? Math.min(from.rows, Math.round(256 / T.h)) : 16, 6, 64), view);
  r.objects = []; r.game = { ...r.game, sky: hex(nearest(fromHex('5a6988'), project.palette.filter(c => A(c) === 255))) }; // the player comes in by the door, and inside looks different from outside
  together('Room behind ' + a.name, () => { addAssets([r]); if (o) wayBack(room, o, r); else set('to', r.id); }); toast(o ? `${r.name} is ready, with a door back` : r.name + ' is ready'); return r;
}
