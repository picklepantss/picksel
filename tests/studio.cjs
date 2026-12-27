// From the repo root with Playwright installed: node tests/studio.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e));
    p.setDefaultTimeout(5000);
    await p.route('http://test/**', route => {
      const path = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      return fs.existsSync(path) ? route.fulfill({ path }) : route.abort();
    });
    await p.goto('http://test/');
    const original = await p.evaluate(() => project.id);
    const tap = name => p.getByText(name, { exact: true }).first().tap();
    await p.tap('.streetCard');
    await p.waitForSelector('.studioStrip');
    assert(await p.evaluate(async id => !!await DB.get(id), original));
    assert(await p.evaluate(() => document.querySelector('.streetCard img').naturalWidth > 0));
    await tap('Hero');
    assert.equal(await p.evaluate(() => doc.frames.length), 4);
    await p.tap('#bStudio');
    await tap('Play game');
    await p.locator('#dlg').getByText('Play', { exact: true }).tap();
    await p.waitForSelector('#pkGame');
    assert.match(await p.locator('#pkGame').innerText(), /0 .*6/);
    await p.setViewportSize({ width: 844, height: 390 });
    await tap('Edit');
    // Rotating never leaves the room off screen: it covers the middle of the stage, with tiles big enough to touch.
    await p.waitForFunction(() => { const z = view.zoom, W = stage.clientWidth / 2, H = stage.clientHeight / 2; return view.ox < W && view.oy < H && view.ox + doc.w * z > W && view.oy + doc.h * z > H && doc.tile.w * z >= 30; });
    await p.evaluate(() => {
      setTool('objects');
      document.querySelector('#swatches [title="Coin"]').click();
      objBegin(90,110); objEnd(stroke); stroke = null;
    });
    assert.equal(await p.evaluate(() => doc.objects.length), 10);
    await p.evaluate(() => undo());
    assert.equal(await p.evaluate(() => doc.objects.length), 9);
    assert(await p.evaluate(() => saveNow()));
    await p.reload();
    await p.waitForFunction(() => doc?.name === 'Lantern Lane');
    assert.equal(await p.evaluate(() => doc.objects.length), 9);
    assert.deepEqual(errors, []);
    console.log('Studio touch workflow passed');
  } finally { await browser.close(); }
})();
