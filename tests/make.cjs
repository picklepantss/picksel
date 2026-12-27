// From an empty project to a finished game with nothing but a thumb: ground, a hero, coins, a goal, a rule, a tune, and playing it to the end. Run: node tests/make.cjs [device] [--shots dir]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const dev = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'iphone15', k = process.argv.indexOf('--shots'), dir = k > 0 ? process.argv[k + 1] : null;
  const t = await phone(dev), { p, wait } = t; let touches = 0, n = 0;
  const shot = async name => { if (dir) await p.screenshot({ path: `${dir}/mk-${dev}-${String(++n).padStart(2, '0')}-${name}.png` }); };
  try {
    const tap = async (x, y) => { touches++; await t.tap(x, y); }, drag = async (pts, o) => { touches++; await t.drag(pts, o); };
    const mid = async l => { l = l.first(); await l.waitFor({ state: 'visible' }); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const press = async (sel, ms = 200) => { await tap(...await mid(typeof sel === 'string' ? p.locator(sel) : sel)); await wait(ms); };
    const say = (s, ms = 200) => press(p.locator('button:visible').filter({ hasText: s }), ms);
    const cell = (x, y) => t.at(x * 16, y * 16), state = () => p.evaluate(() => ({ kind: doc.kind, tool: S.tool, objects: (doc.objects || []).map(o => [assetById(o.src).name, o.x, o.y]) }));

    // a room of your own
    await say('My own room', 300); await shot('room'); await press('#dlgBox .btn.pri', 500); let s = await state(); assert.deepEqual([s.kind, s.tool], ['map', 'tiles']); await shot('empty');
    const floor = await p.evaluate(() => { const y = [...Array(doc.rows).keys()].find(y => doc.tiles[y * doc.cols] >= 0); return y; }), cols = await p.evaluate(() => doc.cols);
    // ground: one drag is a platform with finished edges, a second one a step
    await drag([await cell(5.5, floor - 1.5), await cell(7.5, floor - 1.5)], { steps: 12, dt: 8 }); await drag([await cell(6.5, floor - 2.5), await cell(7.5, floor - 2.5)], { steps: 12, dt: 8 }); await wait(150); await shot('ground');
    const rows = await p.evaluate(f => [1, 2, 3].map(d => Array.from(doc.tiles.slice((f - d - 0) * doc.cols, (f - d) * doc.cols + doc.cols), v => v >= 0 ? '#' : '.').join('')), floor); assert.equal(rows[1].slice(4, 9), '.###.', 'the drag is on the row under the finger: ' + rows.join(' ')); assert.equal(rows[2].slice(5, 9), '.##.');

    // things that already know what to do
    await press('#tools [data-t="objects"], #tools [aria-label^="Objects"], #tools [title^="Objects"]', 250); await shot('objects');
    const add = async (name, spots) => { await press('#swatches [aria-label="New thing"]', 300); await press(`[aria-label="Add ${name}"]`, 100); await p.waitForFunction(() => !sheetName && stampSource); await wait(200); for (const [x, y] of spots) { await tap(...await cell(x, y)); await wait(120); } };
    await add('Hero', [[1.5, floor - 1]]); await shot('hero'); await add('Coin', [[4.5, floor - .6], [7.5, floor - 3.6], [9.5, floor - .6]]); await add('Trophy', [[11, floor - 1]]); await shot('things');
    s = await state(); assert.deepEqual(s.objects.map(o => o[0]), ['Hero', 'Coin', 'Coin', 'Coin', 'Trophy']);

    // the trophy wants every coin: tap beside it, tap it, tap it again, choose what it needs
    const mv = p.locator('#swatches [aria-label="Select and move"]'); await press(mv); const tr = s.objects.at(-1), tc = await t.at(tr[1] + 8, tr[2] + 8); await tap(...await cell(3.5, floor - 6)); await wait(150); await tap(...tc); await wait(500); assert.equal(await p.evaluate(() => sheetName + '|' + assetById(doc.objects.find(o => o.id === objSel).src).name), '|Trophy', 'one tap chooses'); await tap(...tc); await wait(400); await shot('behavior');
    assert(await p.evaluate(() => sheetName === 'behavior'), 'tapping a chosen thing again opens what it does'); await press(p.locator('.f', { hasText: 'Only counts when you have' }).locator('.gPick', { hasText: 'Coin' }), 250); await shot('needs');
    // and it says something first
    await say('Add a rule', 300); await shot('when'); await press(p.locator('.gOpt', { hasText: 'Player touches it' }), 300); await say('Add a step', 300); await shot('do'); await press(p.locator('.gOpt', { hasText: 'Say something' }), 300);
    await press('#sheet textarea', 150); await p.keyboard.type('Well done!'); await wait(100); await shot('say'); await press('#sheetClose', 300);
    assert.deepEqual(await p.evaluate(() => { const a = project.assets.find(a => a.name === 'Trophy'); return [a.rules || doc.objects.at(-1).r, paramsOf(a, doc.objects.at(-1)).v === '#' + project.assets.find(a => a.name === 'Coin').id]; }), [[{ on: { e: 'touch' }, do: [{ a: 'say', t: 'Well done!' }] }], true]);
    const made = touches;

    // play it with two thumbs until it is won
    await press('#bGame', 700); if (await p.evaluate(() => run.api.mode === 'title')) { await tap(200, 300); await wait(600); } await shot('play');
    const pad = await p.evaluate(() => { const c = q => { const r = document.querySelector('#pkGame ' + q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }; return { stick: c('.pks'), jump: c('.pkb') }; });
    const S = pad.stick, right = [S[0] + 42, S[1], 1], finger = async pts => { await t.send(pts.length ? 'touchStart' : 'touchEnd', pts); };
    await finger([[S[0], S[1], 1]]); await t.send('touchMove', [right]); let down = false, spoke = false; const t0 = Date.now(); let last = null;
    while (Date.now() - t0 < 25000) { // walk right, jump at walls, press the button to read on
      last = await p.evaluate(() => { const w = run.api.world, h = w.hero; return { x: h.x, y: h.y, say: !!w.say, end: w.end, state: w.state, vx: h.vx, ground: h.ground, coins: [...w.vars] }; }); if (last.state !== 'play') break; if (last.say && !spoke) { spoke = true; await shot('words'); }
      const want = last.say ? !down : last.ground && !down && (last.x > 4 * 16 - 6 && last.x < 7 * 16); if (want && !down) { await t.send('touchStart', [right, [...pad.jump, 2]]); down = true; } else if (down) { await t.send('touchEnd', [[...pad.jump, 2]]); down = false; } await wait(down ? 190 : 40);
    }
    await finger([]); await wait(900); await shot('won'); assert.equal(last.state, 'won', 'the game can be won: ' + JSON.stringify(last)); assert.equal(last.coins[0], 3); assert(spoke, 'the trophy says its words before the end');
    assert.deepEqual(t.errors, []); console.log(`A game from an empty project in ${made} touches, played to its end`);
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
