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
      switchAsset(room.id); const c0 = room.cols; sel = { x0: 40, y0: 20, x1: 200, y1: 210, mask: new Uint8Array(doc.w * doc.h) }; cropToSel(); out.crop = [room.cols < c0, room.tiles.length === room.cols * room.rows]; undo(); out.uncropped = room.cols === c0 && pic() === p0; return out;
    });
    assert(r.label); assert(r.grown[0], 'a bigger canvas moves nothing in the room, also not a mirrored one'); assert(r.trimmed[0] && r.trimmed[1] !== r.grown[1]); assert.deepEqual([r.undone[0], r.undone[2], r.undone[3]], [true, true, 'Slime']); assert.deepEqual(r.redone, r.trimmed); assert.deepEqual(r.crop, [true, true]); assert(r.uncropped);

    // swiping back: the tune, its list, the hub, and then the app stays open
    await p.evaluate(() => { openHub(); openSounds(); openSong(project.songs[0].id); }); await wait(200); const back = async () => { await p.evaluate(() => dispatchEvent(new PopStateEvent('popstate'))); await wait(80); return p.evaluate(() => [!!tn, $('sheet').classList.contains('show') ? $('sheetTitle').textContent : '']); };
    assert.deepEqual(await back(), [false, 'Sound and music']); assert.deepEqual(await back(), [false, 'Little Adventure']); assert.deepEqual(await back(), [false, '']); await back(); assert(await p.evaluate(() => !!project && doc.name.length > 0));

    // a tap chooses a thing, a second one opens what it does
    await p.evaluate(() => { switchAsset(roomsOf()[0].id); setTool('objects'); }); await wait(150);
    const at = await p.evaluate(() => { const o = doc.objects.find(o => objSrc(o).name === 'Slime'), a = objSrc(o); lookAt(o.x + a.w / 2, o.y + a.h / 2); render(); const s = docToScreen({ x: o.x + a.w / 2, y: o.y + a.h / 2 }); return [s.x, s.y]; });
    await tap(...at); await wait(200); assert.deepEqual(await p.evaluate(() => [!!objSel, sheetName]), [true, '']); await tap(...at); await wait(300); assert.deepEqual(await p.evaluate(() => [sheetName, $('sheetTitle').textContent]), ['behavior', 'Slime']);
    assert.deepEqual(t.errors, []); console.log('Resizing, trimming and cropping keep things in place; back closes one thing at a time');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
