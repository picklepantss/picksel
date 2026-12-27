// A room is drawn again only where it has changed. Whatever is done to it, that must give the very same picture as drawing all of it. Run: node tests/room.cjs [seed]
const { phone } = require('./phone.cjs'), assert = require('node:assert/strict');
(async () => {
  const t = await phone('iphone15'), { p, wait } = t, seed = +process.argv[2] || 7; try {
    await p.evaluate(async () => { closeSheet(); await openStarter('side'); closePlay(); closeSheet(); });
    const r = await p.evaluate(seed => {
      let s = seed >>> 0; const rnd = n => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0; s ^= s >>> 13; return (s >>> 0) % n; }, room = roomsOf()[0]; switchAsset(room.id); setTool('objects'); room.objects.length = Math.min(room.objects.length, 30);
      // things of every sort: solid, half see-through, small, larger than the room is high, and one that repeats
      const blob = (name, w, h, a, role) => { const A = mkAsset(w, h, name), c = new Uint32Array(w * h); for (let i = 0; i < c.length; i++) if (rnd(5)) c[i] = (rnd(0xFFFFFF) | (rnd(3) ? 255 : a) << 24) >>> 0; A.layers[0].cels[0] = c; A.role = role || { k: 'scenery' }; project.assets.push(A); return A; };
      const kinds = [blob('a', 23, 31, 90), blob('b', 7, 5, 200), blob('c', 90, room.h + 40, 255), blob('loop', 37, 12, 120, { k: 'scenery', loop: 1 })], tiles = [...new Set(room.tiles)], ts = tsOf(room), seen = {}; let whole = 0, parts = 0;
      const same = what => { const had = roomKept && roomKept.out, now = roomArr(doc), kept = roomKept.out; if (had === kept) parts++; else whole++; const T = roomKept; roomKept = null; const all = roomArr(doc); for (let i = 0; i < all.length; i++) if (all[i] !== now[i]) throw new Error(`${what}: other at ${i % doc.w}, ${i / doc.w | 0}`); roomKept = T; seen[what] = (seen[what] || 0) + 1; };
      const acts = {
        place: () => { const A = kinds[rnd(4)]; objsOf(doc).push({ id: nid(), src: A.id, x: rnd(doc.w + 60) - 40, y: rnd(doc.h + 60) - 40, flip: !rnd(2), back: !rnd(3) }); dirty(true); },
        move: o => { o.x += rnd(21) - 10; o.y += rnd(21) - 10; dirty(true); }, far: o => { o.x = rnd(doc.w * 2) - doc.w / 2 | 0; o.y = rnd(doc.h * 2) - doc.h / 2 | 0; dirty(true); }, flip: o => { o.flip = !o.flip; dirty(true); }, back: o => { o.back = !o.back; dirty(true); },
        front: (o, l) => { l.push(l.splice(l.indexOf(o), 1)[0]); dirty(true); }, away: (o, l) => { l.splice(l.indexOf(o), 1); dirty(true); }, tile: () => { doc.tiles[rnd(doc.tiles.length)] = tiles[rnd(tiles.length)]; dirty(true); }, tiles: () => { for (let i = 0; i < 9; i++) doc.tiles[rnd(doc.tiles.length)] = -1; dirty(true); },
        ground: () => { const c = ts.layers[0].cels[0]; c[rnd(c.length)] = (0xFF000000 | rnd(0xFFFFFF)) >>> 0; dirty(true); }, paint: () => { const c = kinds[rnd(4)].layers[0].cels[0]; c[rnd(c.length)] = (0xFF000000 | rnd(0xFFFFFF)) >>> 0; dirty(); }, look: () => { kinds[3].role = kinds[3].role.loop ? { k: 'scenery' } : { k: 'scenery', loop: 1 }; dirty(); },
        undo: () => { const before = cloneObjs(doc.objects); for (const o of doc.objects) if (!rnd(4)) o.x += 3; objCommit(before, 'Move'); roomArr(doc); undo(); }, else: () => { const other = project.assets.find(a => a.kind === 'sprite'); switchAsset(other.id); switchAsset(room.id); },
      }, names = Object.keys(acts); same('open');
      for (let i = 0; i < 260; i++) { const l = objsOf(doc), n = l.length ? names[rnd(names.length)] : 'place', what = rnd(6) ? [n] : [n, names[rnd(names.length)]]; for (const w of what) { const o = objsOf(doc)[rnd(objsOf(doc).length)]; if (o || w === 'place') acts[w](o, objsOf(doc)); } same(what.join('+')); if (doc.objects.length > 60) doc.objects.length = 40; }
      return { whole, parts, sorts: Object.keys(seen).length };
    }, seed); assert(r.parts > 150, JSON.stringify(r));
    // a picture larger than a thumbnail needs is drawn when it is seen, and then it is all there
    const thumbs = await p.evaluate(async () => { const A = mkAsset(300, 200, 'Large'); A.layers[0].cels[0] = new Uint32Array(60000).fill(0xFF3366CC); const near = assetThumb(A, 40), far = assetThumb(A, 40), full = c => c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]; for (const c of [near, far]) c.style.display = 'block'; far.style.marginTop = '4000px'; const box = h('div', { style: 'position:fixed;inset:0;overflow:auto;z-index:99' }, near, far); document.body.append(box); const at0 = [full(near), full(far)]; await new Promise(f => setTimeout(f, 250)); const at1 = [full(near), full(far)]; box.scrollTop = 4000; await new Promise(f => setTimeout(f, 250)); const at2 = full(far); box.remove(); return [at0, at1, at2]; });
    assert.equal(thumbs[0][0] + thumbs[0][1], 0); assert(thumbs[1][0] > 200 && !thumbs[1][1], 'the one in sight, not the other: ' + thumbs[1]); assert(thumbs[2] > 200); await wait(50);
    assert.equal(t.errors.length, 0); console.log(`Seed ${seed}: 260 changes to a room, ${r.parts} drawn in parts, every picture the same as drawn whole`);
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
