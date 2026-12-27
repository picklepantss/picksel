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
    assert.equal(await p.evaluate(() => terrainsOf(tsOf(doc)).length), 2); await mode('Paint'); await drag([await cell(8, floor - 1), await cell(11, floor - 1)], { steps: 12 }); await wait(100); assert.equal((await rows(floor - 1, floor))[0], '........BBBB'); await shot('two');
    await mode('Pick'); await tap(...await cell(3, floor - 4)); await wait(120); assert.equal(await p.evaluate(() => S.tileIdx - TERR === terrainsOf(tsOf(doc))[0].t && S.tileMode === 'paint'), true, 'picking a tile makes it the brush');

    // what a tile does: tap it in the room
    await say('Set by tapping'); await press(p.locator('#opts button', { hasText: 'Hurts' })); await tap(...await cell(9, floor - 1)); await wait(120); assert.equal(await p.evaluate(() => tsOf(doc).tileProps[terrainsOf(tsOf(doc))[1].t]), 'hurt'); await shot('hurts'); await undo(); await press(p.locator('#opts button', { hasText: 'Done' }));

    // draw on a tile from inside the room: every copy changes, nothing else
    await press('#tools [title^="Pencil"]'); await p.evaluate(() => { S.fg = pack(255, 0, 77, 255); }); const c = await cell(5, floor - 4); // inside a block
    const before = await p.evaluate(() => { let n = 0; const px = roomArr(doc), col = pack(255, 0, 77, 255); for (const v of px) if (v === col) n++; return n; }); await tap(...c); await wait(200);
    const spots = await p.evaluate(() => { let n = 0; const px = roomArr(doc), col = pack(255, 0, 77, 255); for (const v of px) if (v === col) n++; return n; }); assert(before === 0 && spots > 1, 'one dot shows on every copy of the tile: ' + spots); await shot('through'); await undo(); assert.equal(await p.evaluate(() => { const col = pack(255, 0, 77, 255); return roomArr(doc).includes(col); }), false);

    // a longer room keeps everything where it is
    await press('#tools [title^="Tiles"]'); const was = await rows(0, R0); await press('#docName', 350); await say('Room settings', 350); await shot('settings'); await press(p.locator('#sheet button', { hasText: 'Size…' }), 300); await press(p.locator('#dlgBox .num input').first(), 150); await p.keyboard.type('30'); await shot('size'); await press('#dlgBox .btn.pri', 400);
    const now = await rows(0, R0); assert.equal(now[0].length, 30); assert.deepEqual(now.map(r => r.slice(0, 12)), was, 'nothing moved'); await shot('long');
    assert.deepEqual(t.errors, []); console.log('Ground painted, boxed, erased, filled, picked, made to hurt, drawn on and stretched by touch');
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
