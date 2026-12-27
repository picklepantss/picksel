// Back and forth in time with one thumb: a tap is a step, pulling away takes more of them, holding opens the list. Run: node tests/steps.cjs [device]
const { phone, ESSENCE } = require('./phone.cjs'), assert = require('node:assert/strict');
(async () => {
  const t = await phone(process.argv[2] || 'iphone15'), { p, wait } = t; try {
    await p.evaluate(ESSENCE); await p.evaluate(async () => {
      closeSheet(); await openStarter('side'); closePlay(); closeSheet(); const a = project.assets.find(a => a.name === 'Hero'); switchAsset(a.id); setTool('pencil'); fit(); newHistory(); window.shots = {}; const keep = () => { shots[activeLine().indexOf(H.cur)] = JSON.stringify(essence()); }; keep();
      // forty steps of every sort: strokes, a frame, a layer, a name, a part, another picture
      const ink = i => { S.fg = project.palette[i % project.palette.length]; strokeBegin(i % 14, 2); strokeMove(i % 14, 13); strokeEnd(); };
      for (let i = 0; i < 40; i++) { if (i === 9) structural(() => { doc.frames.push({ dur: 90 }); for (const l of doc.layers) l.cels.push(null); }, 'Frame'); else if (i === 17) addLayer(); else if (i === 22) assetEdit(doc, () => { doc.name = 'Heroine'; }, 'Rename'); else if (i === 26) roleEdit(a, r => { r.speed = 3; }); else if (i === 30) { switchAsset(project.assets.find(a => a.name === 'Slime').id); ink(3); } else ink(i); keep(); }
    });
    const middle = id => p.evaluate(id => { const r = $(id).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id), now = () => p.evaluate(() => { const i = activeLine().indexOf(H.cur); return [i, activeLine().length - 1, JSON.stringify(essence()) === shots[i]]; }), hud = () => p.evaluate(() => $('hud').classList.contains('show') ? $('hud').textContent : ''), said = () => p.evaluate(() => $('toast').classList.contains('show'));
    assert.deepEqual(await now(), [40, 40, true]); let U = await middle('bUndo'), Re = await middle('bRedo');
    const pull = async (from, way, far, end = true) => { const n = Math.hypot(...way); if (far[0] === 0) await t.send('touchStart', [from]); for (const d of far) { await t.send('touchMove', [[from[0] + way[0] / n * d, from[1] + way[1] / n * d]]); await wait(16); } if (end) { await t.send('touchEnd', []); await wait(60); } };

    // the farther, the more; back at the button everything is as it was. Every way is as good as another
    for (const way of [[0, -1], [-1, 0], [-1, -1]]) {
      const seen = []; await pull(U, way, [0], false); for (const d of [15, 17, 35, 71, 107, 150]) { await pull(U, way, [d], false); seen.push(await now()); } assert.deepEqual(seen.map(q => 40 - q[0]), [0, 1, 2, 4, 6, 12], 'one at a time near the button, more of them farther out'); assert(seen.every(q => q[2]), 'every step on the way is exactly what it was');
      assert(/^28 \/ 40/.test(await hud()) && !await said(), await hud()); await pull(U, way, [60, 20, 3]); assert.deepEqual(await now(), [40, 40, true], 'back at the button: nothing happened');
    }
    // farther than there are steps: it stops at the first one
    await pull(U, [0, -1], [0, 80, 300, 560]); assert.deepEqual(await now(), [0, 40, true]); await pull(Re, [0, -1], [0, 40, 107]); assert.deepEqual(await now(), [6, 40, true], 'the same with Redo'); await pull(Re, [-.3, -1], [0, 300, 600]); assert.deepEqual(await now(), [40, 40, true]);

    // a tap, also a careless one, is one step; two quick ones are two
    await t.tap(...U); await wait(60); assert.equal((await now())[0], 39); await t.drag([U, [U[0] + 9, U[1] - 10]], { steps: 3 }); await wait(60); assert.equal((await now())[0], 38, 'a tap that slips is still a tap'); await t.tap(...U); await t.tap(...U); await wait(60); assert.deepEqual(await now(), [36, 40, true]);
    // holding opens the list, however the finger leaves; and a hold that turns into a pull travels
    await t.send('touchStart', [U]); await wait(560); assert.equal(await p.evaluate(() => sheetName), 'history'); await t.send('touchMove', [[U[0], U[1] - 70]]); await t.send('touchEnd', []); await wait(80); assert.deepEqual(await now(), [36, 40, true]); await p.evaluate(() => closeSheet()); await wait(260);
    await t.send('touchStart', [U]); await wait(250); await pull(U, [0, -1], [18, 36], false); await wait(500); assert.equal(await p.evaluate(() => sheetName), ''); assert.equal((await now())[0], 34); await t.send('touchCancel', []); await wait(40); assert.deepEqual(await now(), [34, 40, true], 'a call in between leaves you where you were');
    // what is still in the hand is put down first, and that is a step of its own
    await p.evaluate(() => { while (canRedo()) redo(); switchAsset(project.assets.find(a => a.name === 'Slime').id); setTool('line'); S.fg = project.palette[5]; strokeBegin(1, 1); strokeMove(9, 1); strokeEnd(); }); assert(await p.evaluate(() => !!live)); await pull(U, [0, -1], [0, 17]); assert.deepEqual((await now()).slice(0, 2), [40, 41]); assert(!await p.evaluate(() => !!live)); await t.tap(...Re); await wait(60); assert.equal((await now())[0], 41);

    // two fingers are one step. Three belong to iOS, which has its own Undo there
    const mid = await p.evaluate(() => { const r = $('stage').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), fingers = async (n, dx = 0, ms = 50) => { const at = k => Array.from({ length: n }, (_, i) => [mid[0] + (i - (n - 1) / 2) * 60 + dx * k, mid[1] - i % 2 * 12, i + 1]); await t.send('touchStart', at(0)); for (let k = 1; dx && k <= 5; k++) { await t.send('touchMove', at(k / 5)); await wait(8); } await wait(ms); await t.send('touchEnd', []); await wait(120); };
    await p.evaluate(() => { setTool('pencil'); fit(); }); await wait(60); await fingers(2); assert.equal((await now())[0], 40); await fingers(3); await fingers(3, 90); await fingers(3, -90); await fingers(4); assert.equal((await now())[0], 40, 'three fingers change nothing'); await fingers(2, 0, 900); assert.equal((await now())[0], 40, 'two fingers at rest are not a tap'); assert.equal(await p.evaluate(() => [...document.querySelectorAll('.show')].map(e => e.id).filter(i => !['hud', 'toast', 'timeline'].includes(i)).join()), '', 'and nothing pops up over the drawing');

    // the other hand has Undo on the other side; and by keyboard or VoiceOver it is a button like any other
    await p.evaluate(() => { S.hand = 'left'; applyHand(); }); await wait(150); U = await middle('bUndo'); assert(U[0] < await p.evaluate(() => innerWidth / 2)); await pull(U, [1, -1], [0, 35]); assert.equal((await now())[0], 38); await p.evaluate(() => $('bUndo').click()); assert.equal((await now())[0], 37); await p.evaluate(() => { S.hand = 'right'; applyHand(); });
    assert.deepEqual(t.errors, []); console.log('One thumb travels through 40 steps and back; three fingers are left to iOS');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
