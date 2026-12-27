// After a fast flick over anything that is dragged, the very next tap has to count. Run: node tests/flick.cjs [device]
const { phone } = require('./phone.cjs'), assert = require('node:assert/strict');
const game = `closeSheet(); await openStarter('side');`, page = 'closePlay(); closeSheet();';
const PLACES = {
  'the canvas': ['closeSheet(); setTool("pencil"); fit();', '#cv', .2, .6, 0], 'the lens': ['closeSheet();', '#zoomBtn', .5, .5, -150],
  'a color field': ['closeSheet(); openSheet("color", "Color", colorSheet);', '#sv', .1, .8, 0], 'the hue bar': ['closeSheet(); openSheet("color", "Color", colorSheet);', '#sheet .bar', .1, .8, 0], 'the head of a page': ['closeSheet(); openSheet("color", "Color", colorSheet);', '#sheet header', .3, .3, 40],
  'a street': ['closeSheet(); openScene();', '#scene canvas', .1, .6, 0], 'the draw button': ['$("scene").classList.contains("show") && [...document.querySelectorAll("#scene button")].find(b => /Done|Close/.test(b.textContent + b.ariaLabel)).click(); closeSheet(); S.cursorMode = true; applyCursorMode();', '#drawBtn', .5, .5, -150],
  'the small map': [`S.cursorMode = false; applyCursorMode(); ${game} ${page} switchAsset(roomsOf()[0].id); homeView(); S.nav = 'on'; req();`, '#nav', .2, .8, 0],
  'a dial': [`openHub(); openSounds(); soundsOf().push({ id: 'xx', name: 'Boing', p: clone(Synth.PRESETS.Jump) }); openSound('xx');`, '#sheet .gBar', .1, .8, 0], 'a tune': ['closeSheet(); openHub(); openSounds(); openSong(songsOf()[0].id);', '.tGrid', .3, .8, 0],
  'a paused game': [`closeSheet(); const d = document.querySelector('.tuneBox, #tune'); if (typeof closeTune === 'function') closeTune(); openPlay('room'); await new Promise(r => setTimeout(r, 400)); run.api.pause(true);`, '.peView', .3, .7, 0],
};
(async () => {
  const t = await phone(process.argv[2] || 'iphone15'), { p, wait } = t; try {
    await p.evaluate(() => { const b = document.createElement('button'); b.style.cssText = 'position:fixed;left:2px;top:2px;width:60px;height:46px;z-index:99999;opacity:.01'; window.heard = 0; b.addEventListener('click', e => { e.stopPropagation(); heard++; }); document.body.append(b); });
    const lost = []; for (const [name, [go, sel, a, b, dy]] of Object.entries(PLACES)) {
      await p.evaluate(go => new (Object.getPrototypeOf(async function () {}).constructor)(go)(), go).catch(e => { throw new Error(name + ': ' + e.message.split('\n')[0]); }); await wait(450);
      const box = await p.locator(sel).filter({ visible: true }).first().boundingBox(), y = box.y + box.height / 2; await p.evaluate(() => { heard = 0; });
      await t.drag([[box.x + box.width * a, y], [box.x + box.width * b, y + dy]], { steps: 4, dt: 3 }); await wait(120); await t.tap(30, 25); await wait(200); if (!await p.evaluate(() => heard)) lost.push(name); await wait(150);
    }
    assert.deepEqual(lost, [], 'the tap after a flick was swallowed'); assert.deepEqual(t.errors, []); console.log(`The tap after a flick counts, on ${Object.keys(PLACES).length} surfaces`); await t.browser.close();
  } catch (e) { await t.browser.close(); throw e; }
})().catch(e => { console.error(e); process.exit(1); });
