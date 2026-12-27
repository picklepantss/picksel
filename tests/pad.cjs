// A game controller on a phone works from the title to the end, in the editor and in a shared game, and the touch buttons leave the picture meanwhile. Run: node tests/pad.cjs [device]
const { phone } = require('./phone.cjs'), assert = require('node:assert/strict');
(async () => {
  const t = await phone(process.argv[2] || 'iphone15'), { p, wait } = t; try {
    await p.evaluate(() => { window.pads = []; Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads, configurable: true }); });
    const plug = (id = 'Backbone One (STANDARD GAMEPAD)') => p.evaluate(id => { window.pads = [{ id, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }]; }, id), set = (i, v) => p.evaluate(([i, v]) => { window.pads[0].buttons[i].pressed = v; }, [i, v]), axis = (i, v) => p.evaluate(([i, v]) => { window.pads[0].axes[i] = v; }, [i, v]);
    const push = async (i, ms = 90) => { await set(i, true); await wait(ms); await set(i, false); await wait(90); }, A = 0, NO = 1, START = 9, DOWN = 13;
    const now = () => p.evaluate(() => { const a = run.api, h = a.world.hero, b = document.querySelector('#pkGame .pkp'), k = document.querySelector('#pkGame .pkb'); return { mode: a.mode, paused: a.paused, x: h && h.x, y: h && h.y, vy: h && h.vy, say: !!a.world.say, buttons: !!k && k.getBoundingClientRect().width > 0, high: a.view.vh * a.scale }; });

    // in the editor: from the title into the game
    await p.evaluate(async () => { closeSheet(); await openStarter('side'); openPlay('start'); }); await wait(700); let g = await now(); assert.equal(g.mode, 'title');
    await plug(); await push(A); g = await now(); assert.equal(g.mode, 'play', 'any main button starts the game'); await wait(250); g = await now(); assert(!g.buttons, 'no touch buttons in the picture'); const x0 = g.x, y0 = g.y;
    await axis(0, .9); await wait(500); await axis(0, 0); await wait(60); g = await now(); assert(g.x > x0 + 15, 'the stick walks: ' + (g.x - x0)); await set(A, true); await wait(150); g = await now(); await set(A, false); assert(g.y < y0 - 5, 'A jumps: ' + (y0 - g.y)); await wait(600);
    // a pause is the editor; the same button goes on
    await push(START); g = await now(); assert(g.paused, 'Start pauses'); assert(await p.locator('#pkEdit').isVisible(), 'and the paused game can be edited'); await push(START); await wait(200); g = await now(); assert(!g.paused && !await p.locator('#pkEdit').count(), 'Start again goes on');
    // a finger brings the touch buttons back, the controller sends them away again
    const mid = await p.evaluate(() => [innerWidth * .5, innerHeight * .3]); await t.tap(...mid); await wait(150); assert((await now()).buttons, 'a touch brings the buttons back'); await axis(0, -.9); await wait(200); await axis(0, 0); await wait(60); assert(!(await now()).buttons, 'and the stick sends them away');
    // someone speaks: A reads on
    await p.evaluate(() => { const w = run.api.world, e = w.ents.find(e => e.k === 'talk'); w.hero.x = e.x; w.hero.y = e.y + e.h - w.hero.h; w.hero.vx = w.hero.vy = 0; }); await wait(200); await push(2); await wait(100); assert((await now()).say, 'X talks'); for (let i = 0; i < 8 && (await now()).say; i++) await push(A); assert(!(await now()).say, 'A reads to the end');
    // the battery runs out
    await p.evaluate(() => { window.pads = []; }); await wait(150); g = await now(); assert(g.paused, 'without its controller the game waits'); await p.evaluate(() => { resumePlay(); }); await wait(200); assert((await now()).buttons, 'and the touch buttons are back'); await p.evaluate(() => closePlay());

    // in a shared game, with its own menu
    await p.evaluate(() => { const box = document.createElement('div'); box.id = 'shared'; document.body.append(box); project.game.lives = 1; window.solo = PK.mount(buildPack(), { synth: pickselSynth, title: true }); solo.root.style.zIndex = 40; }); await wait(500); const s = () => p.evaluate(() => ({ mode: solo.mode, paused: solo.paused, x: solo.world.hero && solo.world.hero.x, t: solo.world.time, y: solo.world.hero && solo.world.hero.y }));
    await plug('DualSense Wireless Controller (Vendor: 054c)'); await push(START); let q = await s(); assert.equal(q.mode, 'play', 'Start starts'); await wait(300);
    await push(START); assert((await s()).paused); await push(NO); assert(!(await s()).paused, 'B closes the menu'); await wait(250); q = await s(); await push(START); await wait(250); await push(A); q = await s(); assert(!q.paused, 'A chooses Resume'); const y1 = q.y; await wait(120); assert(Math.abs((await s()).y - y1) < 1, 'and what chose it does not jump');
    await axis(0, .9); await wait(500); await axis(0, 0); q = await s(); await push(START); await wait(250); await push(DOWN); await push(DOWN); assert((await s()).paused, 'the arrows move through the menu');
    // the end comes while the thumb still jumps
    await p.evaluate(() => { solo.pause(false); }); await wait(100); const mode = await p.evaluate(async () => { const b = pads[0].buttons[0], w = solo.world; w.hero.inv = 0; for (let i = 0; i < 9 && w.state === 'play'; i++) { w.hero.inv = 0; w.hurt(9, null); await new Promise(r => setTimeout(r, 60)); } const seen = []; for (let i = 0; i < 240; i++) { b.pressed = i % 4 < 2; await new Promise(r => requestAnimationFrame(r)); if (solo.mode === 'end') { seen.push(i); if (seen.length > 24) break; } } b.pressed = false; return [solo.mode, seen.length]; });
    assert.equal(mode[0], 'end', 'the only life is gone'); assert(mode[1] > 24, 'a jump at the end does not choose anything: ' + mode); await wait(700); await push(A); assert.equal((await s()).mode, 'play', 'but a moment later A plays again');
    await p.evaluate(() => solo.close());

    // a page that forbids controllers still plays
    await p.evaluate(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => { throw new DOMException('forbidden', 'SecurityError'); }, configurable: true }); openPlay('room'); }); await wait(400); const a = await p.evaluate(() => run.api.world.t); await wait(200); assert(await p.evaluate(() => run.api.world.t) > a, 'the game runs');
    assert.deepEqual(t.errors, []); console.log('A controller works from the title to the end; touch buttons come and go with the finger');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
