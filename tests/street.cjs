// A street built by thumb: a new room, houses and walls dragged into it, corners pulled, looks changed, day turned into night. Run: node tests/street.cjs
const { phone } = require('./phone.cjs'), assert = require('node:assert/strict');
(async () => {
  const t = await phone('iphone15'), { p, wait } = t; let touches = 0; try {
    const tap = (x, y) => (touches++, t.tap(x, y)), drag = (pts, o) => (touches++, t.drag(pts, { steps: 8, dt: 10, ...o }));
    const press = name => (touches++, t.press(name));
    const undoAll = n => p.evaluate(n => { for (let i = 0; i < n; i++) undo(); }, n), things = () => p.evaluate(() => Plan.read(doc).filter(e => PIECES[e.piece || 'sky'].at !== 'room')), one = async by => (await things()).find(e => e.piece === by), at = (x, y) => t.at(x, y);
    const print = () => p.evaluate(() => JSON.stringify(serialize().assets.map(a => [a.id, a.name, a.w, a.h, a.made, a.role, a.rules, a.game, a.objects, a.layers.map(l => l.cels.map(c => c ? Formats.crc32(new Uint8Array(c.buffer.slice(0))) : 0))]).concat(project.moods)));

    // A new room that is a street
    await p.evaluate(() => { closeSheet(); openHub(); }); await wait(300); const start = await print();
    await press('New room'); await press('A street'); await press('Create'); await wait(500); assert.deepEqual(await p.evaluate(() => [doc.kind, doc.w, doc.h, streetLine(doc), timeOf(doc), roomPieces(doc).map(q => q.A.made.by).sort().join()]), ['map', 960, 384, 300, 'day', 'clouds,faraway,person,sky,street']); assert.equal(touches, 3);
    assert.equal(await p.evaluate(() => doc.objects.filter(o => paramsOf(objSrc(o), o).k === 'player').length), 1, 'somebody to play');

    // From the shelf into the room: tap a card, drag a box
    const take = async name => { await press('New thing'); await press('Add ' + name); }, put = async (name, x0, y0, x1, y1) => { await take(name); const a = await at(x0, y0), b = await at(x1, y1); await drag([a, b]); await wait(120); };
    await p.evaluate(() => { fit(); view.zoom = 1; view.ox = 6; view.oy = 60; req(); }); await wait(100);
    await put('House', 20, 110, 160, 288); let q = await one('house'); assert.deepEqual([q.x, q.y, q.w], [20, 300, 140], 'the house stands where houses do'); assert(Math.abs(q.h - 190) < 4, 'as high as it was drawn: ' + q.h);
    await put('Wall', 150, 212, 330, 296); await put('Gate', 170, 200, 260, 306); await put('Tree', 230, 80, 330, 300); await put('Sign', 280, 230, 320, 256); const list = await things(), names = list.map(e => e.piece); assert(names.indexOf('house') < names.indexOf('wall') && names.indexOf('wall') < names.indexOf('gate') && names.indexOf('gate') < names.indexOf('tree'), 'what is nearer stands in front: ' + names);
    q = await one('sign'); assert.equal(await p.evaluate(id => objSrc(doc.objects.find(o => o.id === doc.objects.find(o => o.id === id).on)).made.by, q.id), 'wall', 'the sign hangs on the wall');
    const made = touches; assert(made <= 18, 'a street with a house, a wall, a gate, a tree and a sign in ' + made + ' touches');
    // The one just placed is there again with a tap, and a tap puts it in its usual size
    await press('Place Wall'); await tap(...await at(60, 280)); await wait(120); q = (await things()).filter(e => e.piece === 'wall'); assert.equal(q.length, 2); assert.deepEqual([q.find(e => e.x < 0).w, q.find(e => e.x < 0).h], [208, 92]); await undoAll(1);

    // Pull a corner: another size, the foot stays. Move the wall: its sign comes along
    await press('Select and move'); await tap(...await at(40, 200)); await wait(150); assert.equal(await p.evaluate(() => objSrc(doc.objects.find(o => o.id === objSel)).made.by), 'house');
    let g = await p.evaluate(() => { const o = doc.objects.find(o => o.id === objSel), b = stage.getBoundingClientRect(); return gripsOf(o, objSrc(o)).map(g => { const [x, y] = gripAt(g, view.zoom); return [x + b.left, y + b.top]; }); }); await drag([g[1], [g[1][0] - 30, g[1][1] + 40]]); await wait(150); q = await one('house'); assert.deepEqual([q.x, q.y], [20, 300]); assert(Math.abs(q.w - 114) < 6 && Math.abs(q.h - 155) < 9, `pulled to ${q.w} × ${q.h}`); // the first points of a drag only say that it is one
    const three = async () => [await one('wall'), await one('sign'), await one('gate')], before = await three(), w = await at(160, 285); await tap(...w); await wait(120); await drag([w, [w[0] + 40, w[1] + 3]]); await wait(150); const after = await three(), far = after[0].x - before[0].x; assert.equal(after[0].y, 300, 'still at the back of the sidewalk'); assert(far > 28 && far < 42, 'moved by ' + far); assert.deepEqual(after.slice(1).map((e, i) => e.x - before[i + 1].x), [far, far], 'its sign and its gate came along');
    // Without the wall the sign is gone, and the gate stands there alone. One step brings both back
    await press('Delete'); q = (await things()).map(e => e.piece); assert(!q.includes('wall') && !q.includes('sign') && q.includes('gate'), String(q)); await undoAll(1); assert.deepEqual(await three(), after);
    await p.evaluate(id => { objSel = id; buildOpts(); }, after[0].id); await press('Copy'); q = await p.evaluate(() => { const l = doc.objects, w = l.filter(o => objSrc(o).made.by === 'wall'); return w.map(w => l.filter(o => o.on === w.id).map(o => objSrc(o).made.by).sort().join()); }); assert.deepEqual(q, ['gate,sign', 'gate,sign'], 'a copy has its own'); await undoAll(1);

    // Its look: colors, another one of its kind, standing on it; and what a hand has painted stays
    const open = id => p.evaluate(id => { closeSheet(); objSel = id; buildOpts(); openLook(doc, id); }, id); let id = (await one('wall')).id; await p.evaluate(id => { const A = objSrc(doc.objects.find(o => o.id === id)), c = A.layers[0].cels[0], i = (A.foot[1] - 20) * A.w + A.foot[0] + 12; window.dot = [A.foot[0] - 12, A.foot[1] - 20]; c[i] = pack(255, 0, 255, 255); }, id);
    await open(id); await wait(400); await press('pink'); q = await one('wall'); assert.equal(q.look.color, 'pink'); assert.equal(await p.evaluate(id => { const A = objSrc(doc.objects.find(o => o.id === id)); return A.layers[0].cels[0][(A.foot[1] - 20) * A.w + A.foot[0] + 12] >>> 0; }, id), 0xFFFF00FF, 'painted by hand, and still there in pink');
    await press('You can stand on it');
    const stands = await p.evaluate(id => { const o = doc.objects.find(o => o.id === id); return paramsOf(objSrc(o), o); }, id); assert.equal(stands.k, 'block'); assert.equal(stands.thin, 1);
    // Two of the same: this one only, or both
    await p.evaluate(() => { closeSheet(); Plan.write(doc, [{ piece: 'lamp', x: 400, id: 'l1' }, { piece: 'lamp', x: 600, id: 'l2' }]); }); await open('l1'); await wait(300); await press('green'); assert.deepEqual(await p.evaluate(() => ['l1', 'l2'].map(id => (objSrc(doc.objects.find(o => o.id === id)).made.o.color || ''))), ['green', ''], 'just this one'); await undoAll(1); await open('l1'); await wait(300); await press('Both of them'); await press('red'); assert.deepEqual(await p.evaluate(() => ['l1', 'l2'].map(id => objSrc(doc.objects.find(o => o.id === id)).made.o.color)), ['red', 'red'], 'both of them'); await p.evaluate(() => closeSheet());

    // A football pitch at the end of the street begins where the street does, and has the ground of the whole street
    await p.evaluate(() => { view.ox = -560; req(); }); await wait(80); await put('Football pitch', 700, 160, 940, 330); q = await one('pitch'); assert.deepEqual([q.y, q.look.ground], [384, 84]); await undoAll(1); await p.evaluate(() => { view.ox = 6; req(); });

    // Evening, night: the same street in other light, one step each. The editor shows a lamp the way the game does
    await p.evaluate(() => { stampSource = objSel = null; Plan.write(doc, [{ piece: 'wall', x: 340, w: 300, h: 92 }]); }); const day = await print(); await p.evaluate(() => openRoomSet(doc)); await wait(300); await press('Night'); await p.evaluate(() => closeSheet()); assert.equal(await p.evaluate(() => timeOf(doc)), 'night'); assert.equal(await p.evaluate(() => objSrc(doc.objects.find(o => objSrc(o).made && objSrc(o).made.by === 'sky')).made.o.time), 'night');
    const spots = []; for (let x = 380; x < 520; x += 9) for (let y = 215; y < 330; y += 11) spots.push([x, y]); await p.evaluate(() => { view.zoom = 1; view.ox = -330; view.oy = 60; req(); }); await wait(250);
    const mine = await p.evaluate(spots => { const c = document.querySelector('#stage canvas'), k = c.width / c.clientWidth, g = c.getContext('2d'); return spots.map(([x, y]) => [...g.getImageData(Math.floor((view.ox + (x + .5) * view.zoom) * k), Math.floor((view.oy + (y + .5) * view.zoom) * k), 1, 1).data].slice(0, 3)); }, spots);
    await p.evaluate(() => { const o = doc.objects.find(o => paramsOf(objSrc(o), o).k === 'player'); o.x = 300; openPlay('room'); }); await wait(1300); const game = await p.evaluate(spots => { const [cx, cy] = run.api.point(0, 0), c = run.api.root.querySelector('canvas'), g = c.getContext('2d'); return spots.map(([x, y]) => { const X = Math.round(x - cx), Y = Math.round(y - cy); return X < 0 || Y < 0 || X >= c.width || Y >= c.height ? null : [...g.getImageData(X, Y, 1, 1).data].slice(0, 3); }); }, spots); await p.evaluate(() => closePlay());
    let seen = 0, off = 0; const sum = c => c[0] + c[1] + c[2]; mine.forEach((c, i) => { if (!game[i]) return; seen++; if (c.some((v, j) => Math.abs(v - game[i][j]) > 12)) off++; }); assert(seen > 60, 'enough to compare: ' + seen); assert(off <= seen * .06, `${off} of ${seen} places are lit differently in the game`); assert(Math.max(...mine.map(sum)) > Math.min(...mine.map(sum)) + 200, 'there is light and there is dark');
    await undoAll(1); assert.equal(await p.evaluate(() => timeOf(doc)), 'day'); await p.evaluate(() => { while (canUndo()) undo(); }); assert.equal(await print(), start, 'and all the way back'); assert(day.length > start.length);
    assert.deepEqual(t.errors, []); console.log(`A street with a house, a wall, a gate, a tree and a sign in ${made} touches; pulled, moved, recolored, lit at night as in the game, and taken back`);
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
