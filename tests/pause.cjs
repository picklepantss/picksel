// A paused game is an editor: tap a thing, change how it acts and how it looks, and go on from the same spot. Run: node tests/pause.cjs
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const t = await phone(process.argv[2] || 'iphone15'), { p, tap, wait, drag } = t;
  try {
    const box = async l => { await l.first().scrollIntoViewIfNeeded(); const b = await l.first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const press = async (sel, ms = 150) => { await tap(...await box(p.locator(sel))); await wait(ms); };
    const text = async (s, ms = 150) => { await tap(...await box(p.locator('button:visible').filter({ hasText: s }))); await wait(ms); };
    const slime = () => p.evaluate(() => { const e = run.api.world.ents.find(e => e.k === 'enemy'), b = run.api.where(e), r = run.api.root.getBoundingClientRect(); return { at: [b.x + b.w / 2 + r.left, b.y + b.h / 2 + r.top], x: e.x, y: e.y, speed: e.p.speed, id: e.id, home: run.api.world.at(e).join(), obj: (o => [o.x, o.y].join())(hereRoom().objects.find(o => o.id === e.id)) }; });
    const hero = () => p.evaluate(() => { const h = run.api.world.hero; return [h.x, h.y]; });
    await text('Side-view adventure', 900); const mid = await p.evaluate(() => [innerWidth / 2, innerHeight / 2]); await tap(...mid); await wait(600);
    // stand near the first enemy, on the ground
    await p.evaluate(() => { const w = run.api.world, e = w.ents.find(e => e.k === 'enemy'); w.hero.x = e.x - (innerWidth > innerHeight ? 40 : 70); w.hero.y = e.y + e.h - w.hero.h; w.hero.vx = w.hero.vy = 0; w.hero.safe = [w.hero.x, w.hero.y]; e.p.speed = 0; e.x += 9; }); await wait(200);
    await press('#pkGame .pkp', 250); assert(await p.evaluate(() => run.api.paused)); const spot = await hero();

    // how it acts
    for (let i = 0; i < 8 && !await p.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y), r = document.querySelector('.peBar').getBoundingClientRect(); return el && el.className === 'peView' && !(r.left > 0 && x > r.left - 30); }, (await slime()).at); i++) { await p.evaluate(() => run.api.look(-60, 0)); await wait(200); } // on its side a small phone shows less: look around first (aim.cjs does it by finger)
    let s = await slime(); await tap(...s.at); await wait(200); assert.equal(await p.evaluate(() => run.sel && run.sel.ent && run.sel.ent.id), s.id, 'a tap selects what is under the finger');
    await text('Behavior', 400); const was = await p.evaluate(() => paramsOf(project.assets.find(a => a.name === 'Slime')).speed);
    await tap(...await box(p.locator('.gDial').filter({ hasText: 'Speed' }).locator('button').last())); await wait(200); await press('#sheetClose', 400);
    s = await slime(); assert(s.speed > was, 'the change is in the paused game at once'); assert.equal(await p.evaluate(() => run.sel && run.sel.ent.id), s.id, 'and the same thing is still chosen'); assert.deepEqual(await hero(), spot, 'nobody moved');

    // where it stands
    const before = await slime(); await drag([before.at, [before.at[0] + 40, before.at[1]]], { steps: 6 }); await wait(250); s = await slime();
    assert(before.home !== before.obj, 'it had walked away from where it began'); assert(s.x > before.x + 5, 'a drag moves it'); assert.equal(s.obj, s.home, 'and where you drop it is where it begins from now on'); await press('#pkEdit [aria-label="Undo"]', 250); s = await slime(); assert.equal(s.obj, before.obj, 'and undo puts it back');

    // how it looks: from the game into its art and back
    await tap(...s.at); await wait(200); await text('Edit art', 500); assert.deepEqual(await p.evaluate(() => [doc.name, run.hidden]), ['Slime', true]);
    const dot = await p.evaluate(() => { const a = composite(cur.frame, { float: false }); for (let y = 2; y < doc.h - 2; y++) for (let x = 2; x < doc.w - 6; x++) if ([0, 1, 2, 3].every(i => a[y * doc.w + x + i] >>> 24)) return [x, y]; }); await p.evaluate(() => { S.fg = fromHex('ff00ff'); });
    const a = await t.at(dot[0] + .5, dot[1] + .5), b = await t.at(dot[0] + 3.5, dot[1] + .5); await drag([a, b], { steps: 6, dt: 12 }); await wait(250);
    const painted = await p.evaluate(([x, y]) => [0, 1, 2, 3].map(i => hex(composite(cur.frame, { float: false })[y * doc.w + x + i]).replace('#', '').toLowerCase()), dot); assert(painted.every(c => c === 'ff00ff'), 'the stroke is on the sprite: ' + painted);
    await press('#bGame', 500); assert.deepEqual(await p.evaluate(() => [run.hidden, run.api.paused]), [false, false], 'one tap on play goes on');
    assert(await p.evaluate(() => { const i = run.pack.sprites.findIndex(s => assetById(s.id) && assetById(s.id).name === 'Slime'), q = run.pack.sprites[i], pic = PK.picture(run.pack, q), d = pic.getContext('2d').getImageData(0, 0, pic.width, pic.height).data; for (let k = 0; k < d.length; k += 4) if (d[k] === 255 && d[k + 1] === 0 && d[k + 2] === 255 && d[k + 3] === 255) return true; return false; }), 'the game shows the new drawing');
    const now = await hero(); assert(Math.abs(now[0] - spot[0]) <= 2 && Math.abs(now[1] - spot[1]) <= 2, 'at the same spot: ' + spot + ' → ' + now);

    // a tile
    await press('#pkGame .pkp', 250); const ground = await p.evaluate(() => { const w = run.api.world, r = run.api.root.getBoundingClientRect(), h = w.hero, R = hereRoom(), cx = Math.floor((h.x + h.w / 2) / R.tile.w), cy = Math.floor((h.y + h.h + 2) / R.tile.h), k = run.api.scale, b = run.api.where(h); return [r.left + b.x + b.w / 2, r.top + b.y + b.h + 6 * k, R.tiles[cy * R.cols + cx]]; });
    await tap(ground[0], ground[1]); await wait(200); assert(await p.evaluate(() => run.sel && run.sel.tile != null), 'the ground can be tapped too');
    const keys = () => p.evaluate(() => [...document.querySelectorAll('#pkEdit button')].map(b => { const r = b.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top); }).join(' ')), does = () => p.evaluate(() => { const ts = tsOf(hereRoom()); return (ts.tileProps || {})[tileBase(ts, run.sel.tile)] || ''; }), kind = await does(), places = await keys();
    await press('#pkEdit .six button:has-text("Hurts")', 250); assert.notEqual(await does(), kind, 'the tile does something else now'); assert.equal(await keys(), places, 'after the first change nothing jumps under the finger'); await press('#pkEdit [aria-label="Undo"]', 250); assert.equal(await does(), kind, 'and undo brings it back');
    await text('Edit tile', 500); assert.equal(await p.evaluate(() => doc.kind), 'tileset');
    await press('#bGame', 400); await press('#pkGame .pkp', 250); await text('Stop', 300); assert.equal(await p.evaluate(() => doc.kind), 'map', 'Stop goes to the room');
    assert.deepEqual(t.errors, []); console.log('Pause, tap, change, go on: behavior, place, art and tiles');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
