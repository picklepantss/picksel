// Changing the size of a sprite or a room leaves everything where it was, and the back gesture closes one thing at a time. Run: node tests/shape.cjs
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const t = await phone('iphone15'), { p, tap, wait } = t;
  try {
    const r = await p.evaluate(async () => {
      const out = {}; await openStarter('side'); closePlay(); out.label = btn('<img src=x onerror=boom()>', () => {}).querySelector('img') === null; // names are text, never markup
      const room = roomsOf()[0], slime = project.assets.find(a => a.name === 'Slime'), pic = () => { const a = roomArr(room); let h = 0; for (const v of a) h = Math.imul(h ^ v, 16777619); return h; }, size = () => slime.w + 'x' + slime.h, w0 = size();
      room.objects.find(o => o.src === slime.id).flip = true; compDirty = true; const p0 = pic(), look = () => [pic() === p0, size()];
      switchAsset(slime.id); reframe(slime.w + 9, slime.h + 5, 4, 5, 'Resize canvas'); out.grown = look(); trimCanvas(); out.trimmed = look(); undo(); undo(); out.undone = [...look(), size() === w0, doc.name]; redo(); redo(); out.redone = look();
      switchAsset(room.id); const c0 = room.cols; sel = { x0: 40, y0: 20, x1: 200, y1: 210, mask: new Uint8Array(doc.w * doc.h) }; cropToSel(); out.crop = [room.cols < c0, room.tiles.length === room.cols * room.rows]; undo(); out.uncropped = room.cols === c0 && pic() === p0;
      // turned, mirrored and scaled: it stays standing where it stood, and the part that counts goes along
      const o = room.objects.find(o => o.src === slime.id), area = () => [slime.role.area, o2().p.area], o2 = () => room.objects.find(q => q.id === o.id), marked = () => { const c = slime.layers[0].cels[0], [x, y, w, hh] = slime.role.area; let n = 0; for (let v = y; v < y + hh; v++) for (let u = x; u < x + w; u++) if (c[v * slime.w + u] === 0xff00ff00) n++; return n; };
      roleEdit(slime, r => { r.area = [2, 3, 5, 4]; }); objChange(room, o.id, q => { q.p = { ...q.p, area: [2, 3, 5, 4] }; }, 'Area'); switchAsset(slime.id); { const c = cel(0, 0); for (let y = 3; y < 7; y++) for (let x = 2; x < 7; x++) c[y * doc.w + x] = 0xff00ff00; dirty(); }
      const real = ask, whole = JSON.stringify([slime.role, o2()]), feet = () => { const q = o2(); return [q.x + slime.w / 2, q.y + slime.h]; }, f0 = feet(), seen = []; ask = async () => ({ s: '2' });
      for (const [what, f] of [['mirror', () => flipCanvas(true)], ['upside down', () => flipCanvas(false)], ['turn', rotateCanvas], ['double', scaleSprite]]) { const before = H.cur; await f(); const g = feet(); seen.push([what, marked(), Math.abs(g[0] - f0[0]) <= .5 && g[1] === f0[1], JSON.stringify(area()[0]) === JSON.stringify(area()[1])]); if (what !== 'mirror') { undo(); if (H.cur !== before) seen.push([what, 'more than one step']); } else { flipCanvas(true); if (JSON.stringify([slime.role, o2()]) !== whole) seen.push([what, 'twice is not the same']); } } ask = real; out.turned = seen;
      return out;
    });
    assert(r.label); assert(r.grown[0], 'a bigger canvas moves nothing in the room, also not a mirrored one'); assert(r.trimmed[0] && r.trimmed[1] !== r.grown[1]); assert.deepEqual([r.undone[0], r.undone[2], r.undone[3]], [true, true, 'Slime']); assert.deepEqual(r.redone, r.trimmed); assert.deepEqual(r.crop, [true, true]); assert.deepEqual(r.turned, [['mirror', 20, true, true], ['upside down', 20, true, true], ['turn', 20, true, true], ['double', 80, true, true]]); assert(r.uncropped);

    // swiping back: the tune, its list, the hub, and then the app stays open
    await p.evaluate(() => { openHub(); openSounds(); openSong(project.songs[0].id); }); await wait(200); const back = async () => { await p.evaluate(() => dispatchEvent(new PopStateEvent('popstate'))); await wait(80); return p.evaluate(() => [!!tn, $('sheet').classList.contains('show') ? $('sheetTitle').textContent : '']); };
    assert.deepEqual(await back(), [false, 'Sound and music']); assert.deepEqual(await back(), [false, 'Little Adventure']); assert.deepEqual(await back(), [false, '']); await back(); assert(await p.evaluate(() => !!project && doc.name.length > 0));

    // a tap chooses a thing, a second one opens what it does
    await p.evaluate(() => { switchAsset(roomsOf()[0].id); setTool('objects'); }); await wait(150);
    const at = await p.evaluate(() => { const o = doc.objects.find(o => objSrc(o).name === 'Slime'), a = objSrc(o); lookAt(o.x + a.w / 2, o.y + a.h / 2); render(); const s = docToScreen({ x: o.x + a.w / 2, y: o.y + a.h / 2 }); return [s.x, s.y]; });
    await tap(...at); await wait(200); assert.deepEqual(await p.evaluate(() => [!!objSel, sheetName]), [true, '']); await tap(...at); await wait(300); assert.deepEqual(await p.evaluate(() => [sheetName, $('sheetTitle').textContent]), ['behavior', 'Slime']);
    // what was half begun stays with its picture: the corners of a selection, a layer to be picked by the next touch, a color being changed
    const over = await p.evaluate(() => {
      const [a, b] = project.assets.filter(a => a.kind === 'sprite'), out = [], begin = () => { switchAsset(a.id); setTool('select'); polyTap(1, 1); polyTap(4, 1); pickLayerNext = true; startSwatchEdit(0); }, left = () => [polySel, pickLayerNext];
      begin(); switchAsset(b.id); out.push(left()); begin(); setTool('pencil'); out.push(left()); begin(); const id = project.id; doc = hydrate(structuredClone(serialize())); setupDoc(); out.push([...left(), swEdit]); closeSheet(); return out;
    });
    assert.deepEqual(over, [[null, false], [null, false], [null, false, null]]);
    assert.deepEqual(t.errors, []); console.log('Resizing, trimming and cropping keep things in place; back closes one thing at a time');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
