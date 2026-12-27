// From the repo root with Playwright installed: node tests/targets.cjs
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');
// Everything you tap often answers to a fingertip, on every phone, both ways round.
async function sweep(name) {
    const t = await phone(name), p = t.p;
    try {
      await p.evaluate(() => closeSheet()); await t.wait(250);
      const wrong = [], check = async where => {
        for (const b of await t.targets('#top button,#tools button,#hist button,#zoomBtn,#timeline>button,.stepper button')) if (b.w < 43 || b.h < 38 || (b.h < 43 && !name.toLowerCase().includes('landscape'))) wrong.push([where, b]);
        for (const b of await t.targets('#swatches button,#colors button,#opts button.chip,.fr')) if (Math.max(b.w, b.h) < 43 || Math.min(b.w, b.h) < 32) wrong.push([where, b]);
        const over = await p.evaluate(() => { const q = document.documentElement; return q.scrollWidth > innerWidth || $('app').scrollWidth > innerWidth; }); if (over) wrong.push([where, 'wider than the screen']);
      };
      await check('sprite'); await p.evaluate(() => { S.showTimeline = true; buildTimeline(); setTool('select'); }); await t.wait(80); await check('select + timeline');
      await p.evaluate(() => { S.showTimeline = false; doc = hydrate(createStreetProject()); setupDoc(); setTool('objects'); }); await t.wait(120); await check('room, objects');
      await p.evaluate(() => setTool('tiles')); await t.wait(80); await check('room, tiles');
      assert.deepEqual(wrong, [], name);
      // Undo sits in the lower half, where the thumb already is.
      const u = await p.locator('#bUndo').boundingBox(); assert(u.y > (await p.evaluate(() => innerHeight)) * .6, name + ': undo within thumb reach');
      assert.deepEqual(t.errors, []);
    } finally { await t.browser.close(); }
}
Promise.all(['iphone15', 'se', 'max', 'landscape', 'seLandscape'].map(sweep)).then(() => console.log('Reachable targets on five screens')).catch(e => { console.error(e); process.exit(1); });
