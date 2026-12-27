// Building a room with a finger: paint, box, erase, fill, pick, what tiles do, new ground, drawing on a tile from inside the room, a longer room. Run: node tests/ground.cjs [device] [--shots dir]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const dev = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'iphone15', k = process.argv.indexOf('--shots'), dir = k > 0 ? process.argv[k + 1] : null;
  const t = await phone(dev), { p, wait, tap, drag } = t; let n = 0; const shot = async name => { if (dir) await p.screenshot({ path: `${dir}/gr-${dev}-${String(++n).padStart(2, '0')}-${name}.png` }); };
  try {
    const mid = async l => { l = l.first(); await l.waitFor({ state: 'visible', timeout: 2500 }); await l.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' })); await wait(60); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const press = async (sel, ms = 200) => { await tap(...await mid(typeof sel === 'string' ? p.locator(sel) : sel)); await wait(ms); }, say = (s, ms) => press(p.locator('button:visible').filter({ hasText: s }), ms), mode = s => press(p.locator('#opts button', { hasText: s }).first());
    const cell = (x, y) => t.at((x + .5) * 16, (y + .5) * 16), rows = (a, b) => p.evaluate(([a, b]) => { const out = []; for (let y = a; y < b; y++) out.push(Array.from(doc.tiles.slice(y * doc.cols, (y + 1) * doc.cols), v => v < 0 ? '.' : v >= TERR ? String.fromCharCode(65 + terrainsOf(tsOf(doc)).findIndex(q => q.t === v - TERR)) : 'x').join('')); return out; }, [a, b]);
    const undo = () => press('#opts [aria-label="Undo"], #bUndo, [aria-label="Undo"]:visible', 120);
    await say('My own room', 300); await press('#dlgBox .btn.pri', 500); const R0 = await p.evaluate(() => doc.rows), floor = R0 - 2; assert.deepEqual(await rows(floor, R0), ['A'.repeat(12), 'A'.repeat(12)]);

    // box, erase, fill, each one step of the history
    await mode('Box'); await drag([await cell(2, floor - 5), await cell(6, floor - 3)], { steps: 10 }); await wait(100); assert.deepEqual(await rows(floor - 6, floor - 2), ['............', '..AAAAA.....', '..AAAAA.....', '..AAAAA.....']);
    await mode('Erase'); await tap(...await cell(4, floor - 4)); await wait(100); await drag([await cell(2, floor - 5), await cell(3, floor - 5)], { steps: 6 }); await wait(100); assert.deepEqual(await rows(floor - 5, floor - 2), ['....AAA.....', '..AA.AA.....', '..AAAAA.....']); await shot('shapes');
    await undo(); await undo(); assert.deepEqual(await rows(floor - 5, floor - 2), ['..AAAAA.....', '..AAAAA.....', '..AAAAA.....'], 'two erasing strokes are two steps back');
    await mode('Fill'); await tap(...await cell(8, floor - 1)); await wait(100); assert.equal((await rows(0, 1))[0], 'A'.repeat(12), 'fill pours into everything that is connected'); await undo(); assert.equal((await rows(0, 1))[0], '.'.repeat(12));

    // a second kind of ground, made here
    await press('#swatches [aria-label="New tile or ground"]', 300); await say('Ground that finishes', 300); await shot('new'); await press(p.locator('#dlgBox .seg button').nth(1)); await press('#dlgBox .btn.pri', 400);
    assert.equal(await p.evaluate(() => terrainsOf(tsOf(doc)).length), 4, 'one more than the three a room begins with'); await mode('Paint'); await drag([await cell(8, floor - 1), await cell(11, floor - 1)], { steps: 12 }); await wait(100); assert.equal((await rows(floor - 1, floor))[0], '........DDDD'); await shot('two');
    await mode('Pick'); await tap(...await cell(3, floor - 4)); await wait(120); assert.equal(await p.evaluate(() => S.tileIdx - TERR === terrainsOf(tsOf(doc))[0].t && S.tileMode === 'paint'), true, 'picking a tile makes it the brush');

    // what a tile does: tap it in the room
    await say('Set by tapping'); await press(p.locator('#opts button', { hasText: 'Hurts' })); await tap(...await cell(9, floor - 1)); await wait(120); assert.equal(await p.evaluate(() => tsOf(doc).tileProps[terrainsOf(tsOf(doc))[3].t]), 'hurt'); await shot('hurts'); await undo(); await press(p.locator('#opts button', { hasText: 'Done' }));

    // draw on a tile from inside the room: every copy changes, nothing else
    await press('#tools [title^="Pencil"]'); await p.evaluate(() => { S.fg = pack(255, 0, 77, 255); }); const c = await cell(5, floor - 4); // inside a block
    const before = await p.evaluate(() => { let n = 0; const px = roomArr(doc), col = pack(255, 0, 77, 255); for (const v of px) if (v === col) n++; return n; }); await tap(...c); await wait(200);
    const spots = await p.evaluate(() => { let n = 0; const px = roomArr(doc), col = pack(255, 0, 77, 255); for (const v of px) if (v === col) n++; return n; }); assert(before === 0 && spots > 1, 'one dot shows on every copy of the tile: ' + spots); await shot('through'); await undo(); assert.equal(await p.evaluate(() => { const col = pack(255, 0, 77, 255); return roomArr(doc).includes(col); }), false);

    // a longer room keeps everything where it is
    await press('#tools [title^="Tiles"]'); const was = await rows(0, R0); await press('#docName', 350); await say('Room settings', 350); await shot('settings'); await press(p.locator('#sheet button', { hasText: 'Size…' }), 300); await press(p.locator('#dlgBox .num input').first(), 150); await p.keyboard.type('30'); await shot('size'); await press('#dlgBox .btn.pri', 400);
    const now = await rows(0, R0); assert.equal(now[0].length, 30); assert.deepEqual(now.map(r => r.slice(0, 12)), was, 'nothing moved'); await shot('long');

    // water moves in the game while its shore and all other ground lie still; its menu can stop it or send it another way
    await p.evaluate(async () => { closeSheet(); await openStarter('top'); switchAsset(roomsOf()[0].id); setTool('tiles'); }); const still = async () => {
      await p.evaluate(() => { openPlay(); if (run.api.mode === 'title') run.api.restart(); const h = run.api.world.hero; h.x = 130; h.y = 200; }); await wait(700); return p.evaluate(async () => {
        run.api.pause(true); const cv = run.api.root.querySelector('canvas'), w = run.api.world, r = roomsOf()[0], k = cv.width / cv.clientWidth, wait = () => new Promise(q => requestAnimationFrame(() => requestAnimationFrame(q))), grab = async t => { w.t = t; await wait(); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer); };
        const A_ = await grab(1000), B_ = await grab(1010), water = TERR + terrainsOf(tsOf(r)).find(q => q.name === 'Water').t, at = (x, y) => r.tiles[y * r.cols + x], busy = w.ents.map(e => [e.x - 6, e.y - e.up - 14, e.x + e.w + 6, e.y + e.h + 6]), out = { inside: [0, 0], other: [0, 0] };
        for (let y = 4; y < cv.clientHeight; y += 3) for (let x = 4; x < cv.clientWidth; x += 3) { const [X, Y] = run.api.point(x, y), cx = Math.floor(X / r.tile.w), cy = Math.floor(Y / r.tile.h); if (cx < 1 || cy < 1 || cx >= r.cols - 1 || cy >= r.rows - 1 || busy.some(b => X > b[0] && Y > b[1] && X < b[2] && Y < b[3])) continue; const wet = at(cx, cy) === water, i = Math.round(y * k) * cv.width + Math.round(x * k), q = wet ? [0, 1, 2, 3, 4, 5, 6, 7, 8].every(n => at(cx - 1 + n % 3, cy - 1 + (n / 3 | 0)) === water) ? out.inside : null : out.other; if (q) { q[0]++; if (A_[i] !== B_[i]) q[1]++; } }
        closePlay(); return out;
      });
    };
    let m = await still(); assert(m.inside[0] > 200 && m.inside[1] > m.inside[0] * .08, 'the inside moves: ' + m.inside); assert(m.other[0] > 1000 && m.other[1] === 0, 'nothing else does: ' + m.other);
    const moves = async say_ => { const b = await p.locator('#swatches button').nth(2).boundingBox(); await t.send('touchStart', [[b.x + 20, b.y + 20]]); await wait(650); await t.send('touchEnd', []); await wait(150); await press(p.locator('#dlgBox button', { hasText: 'How it moves' }), 200); await press(p.locator('#dlgBox button', { hasText: say_ }), 200); };
    await moves('not at all'); m = await still(); assert.equal(m.inside[1], 0, 'it can lie still'); await moves('to the left'); m = await still(); assert(m.inside[1] > m.inside[0] * .08, 'or run like a river'); await undo(); await undo(); assert.equal(await p.evaluate(() => terrainsOf(tsOf(roomsOf()[0])).find(q => q.name === 'Water').flow), 1);
    // a first room and a further one can be built from every ground, from the side and from above, with a sky, and with something to stand on
    const built = await p.evaluate(async () => {
      const rest = ms => new Promise(r => setTimeout(r, ms)), tapOn = (w, list = '#dlgBox button') => { const b = [...document.querySelectorAll(list)].find(b => b.textContent.trim() === w); if (!b) throw Error('no button ' + w); b.click(); }, out = [];
      for (const [view, say] of [['side', 'The side'], ['top', 'Above']]) for (const g of Object.keys(GROUNDS).filter(g => groundKind(GROUNDS[g], view === 'side') === 'solid')) for (const fresh of [true, false]) {
        newRoomDialog(fresh); await rest(20); tapOn(say); tapOn(fresh || !project.assets.some(a => a.kind === 'tileset') ? g : 'New: ' + g); tapOn('Create'); await rest(60); const r = doc, ts = tsOf(r), n = r.kind === 'map' ? [...r.tiles].filter(v => v >= TERR).length : 0;
        out.push([view, g, fresh, r.kind, seenFrom(r), terrainsOf(ts)[0].name, !!roomSet(r).sky, n > 0, view === 'side' ? r.tiles[(r.rows - 1) * r.cols] >= TERR : r.tiles[r.cols * 3 + 3] === -1]);
      } return out;
    });
    assert(built.length >= 24, 'every ground, twice, in both views: ' + built.length); for (const [view, g, fresh, ...is] of built) assert.deepEqual(is, ['map', view, g, true, true, true], `a ${fresh ? 'first' : 'further'} room of ${g}, seen from ${view}`);
    assert.deepEqual(t.errors, []); console.log('Ground painted, boxed, erased, filled, picked, made to hurt, drawn on and stretched by touch; water that moves');
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
