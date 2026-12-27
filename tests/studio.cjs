// Lantern Lane from the first screen: play, edit, place, undo, reload. Run: node tests/studio.cjs
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const t = await phone('iphone15'), { p, tap, wait } = t;
  try {
    const press = async s => { const l = p.locator(s).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await tap(b.x + b.width / 2, b.y + b.height / 2); await wait(120); };
    const original = await p.evaluate(() => project.id);
    assert(await p.evaluate(() => $('sheet').classList.contains('show')), 'the first visit offers something to start from');
    assert(await p.evaluate(() => [...document.querySelectorAll('.gStart img')].every(i => i.naturalWidth > 0)));
    await press('.gStart:has-text("Lantern Lane")');
    await p.waitForSelector('#pkGame');
    assert(await p.evaluate(async id => !!await DB.get(id), original), 'what was open before is kept');
    await wait(700); await tap(200, 400); await wait(500);
    const game = () => p.evaluate(() => ({ mode: run.api.mode, coins: run.api.world.total.reduce((a, b) => a + b, 0), hero: !!run.api.world.hero, moving: run.api.world.hero.x }));
    let g = await game(); assert.equal(g.mode, 'play'); assert.equal(g.coins, 6); assert(g.hero);
    const x0 = g.moving, stick = await p.evaluate(() => { const r = document.querySelector('.pks').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await t.send('touchStart', [stick]); await t.send('touchMove', [[stick[0] + 40, stick[1]]]); await wait(500); await t.send('touchEnd', []); g = await game(); assert(g.moving > x0 + 20, 'the left thumb walks');
    await t.rotate('landscape');
    await press('.pkp'); await wait(200); await press('#pkEdit .btn:has-text("Edit") >> nth=-1'); await wait(300);
    // Rotating never leaves the room off screen: it covers the middle of the stage, with tiles big enough to touch.
    await p.waitForFunction(() => { const z = view.zoom, W = stage.clientWidth / 2, Hh = stage.clientHeight / 2; return view.ox < W && view.oy < Hh && view.ox + doc.w * z > W && view.oy + doc.h * z > Hh && doc.tile.w * z >= 30; });
    assert.equal(await p.evaluate(() => doc.name), 'Lantern Lane');
    await p.evaluate(() => { setTool('objects'); document.querySelector('#swatches [title="Coin"]').click(); objBegin(90, 110); objEnd(stroke); stroke = null; });
    assert.equal(await p.evaluate(() => doc.objects.length), 10);
    await p.evaluate(() => undo()); assert.equal(await p.evaluate(() => doc.objects.length), 9);
    await p.evaluate(() => openHub()); await wait(300); await press('.gCard[aria-label^="Hero"]'); await wait(200);
    assert.deepEqual(await p.evaluate(() => [doc.name, doc.frames.length]), ['Hero', 4]);
    await p.evaluate(() => switchAsset(roomsOf()[0].id)); assert(await p.evaluate(() => saveNow()));
    await p.reload(); await p.waitForFunction(() => doc?.name === 'Lantern Lane'); assert.equal(await p.evaluate(() => doc.objects.length), 9);
    assert.deepEqual(t.errors, []); console.log('from the first screen into a game, into its art, and back after a reload');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
