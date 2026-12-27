// From the repo root with Playwright installed: node tests/touch.cjs
// The frictions of drawing on glass, measured with real touch events.
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');
const pixels = p => p.evaluate(() => { const c = doc.layers[cur.layer].cels[cur.frame], o = []; if (c) c.forEach((v, i) => { if (v >>> 24) o.push([i % doc.w, i / doc.w | 0]); }); return o; });
const clear = p => p.evaluate(() => { doc.layers[0].cels[0] = null; docVer++; compDirty = true; req(); });

(async () => {
  let t = await phone('iphone15'), { p } = t;
  try {
    await p.evaluate(() => { closeSheet(); setTool('pencil'); }); await t.wait(300);

    // 1. A fingertip rolls 3–9pt while it presses. One tap must still be one pixel, the one that was touched.
    let seed = 7; const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296); let exact = 0;
    for (let i = 0; i < 24; i++) {
      await clear(p); const x = 3 + Math.floor(rnd() * 26), y = 3 + Math.floor(rnd() * 26), [X, Y] = await t.at(x + .25 + rnd() * .5, y + .25 + rnd() * .5), roll = 3 + rnd() * 6, a = rnd() * 6.28;
      await t.send('touchStart', [[X, Y]]); await t.wait(15);
      for (let k = 1; k <= 4; k++) await t.send('touchMove', [[X + Math.cos(a) * roll * k / 4, Y + Math.sin(a) * roll * k / 4]]);
      await t.wait(35); await t.send('touchEnd', []);
      const got = await pixels(p); if (got.length === 1 && got[0][0] === x && got[0][1] === y) exact++;
    }
    assert.equal(exact, 24, 'every rolling tap is one exact pixel');

    // 2. Holding, reading the loupe and nudging moves the dot by exactly that much.
    await clear(p); const [ax, ay] = await t.at(10.5, 10.5), z = await p.evaluate(() => view.zoom);
    await t.send('touchStart', [[ax, ay]]); await t.wait(260); await t.send('touchMove', [[ax + 1, ay]]); await t.wait(20);
    for (let k = 1; k <= 4; k++) { await t.send('touchMove', [[ax + z * .8 * k / 4, ay]]); await t.wait(12); }
    await t.wait(90); await t.send('touchEnd', []);
    assert.deepEqual(await pixels(p), [[11, 10]], 'a slow nudge moves the dot one pixel');

    // 3. A real drag is a line from the first pixel, with nothing missing.
    await clear(p); await t.drag([await t.at(4.5, 6.5), await t.at(14.5, 6.5)]);
    assert.deepEqual(await pixels(p), Array.from({ length: 11 }, (_, i) => [4 + i, 6]));

    // Short lines too, however slowly, also when the picture is small on the screen. Timed inside the page: 120 moves a second.
    {
      const short = await p.evaluate(async () => {
        const z0 = [view.zoom, view.ox, view.oy], bad = []; view.zoom = 3; view.ox = 60; view.oy = 60; render(); const fire = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, isPrimary: true, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
        for (const len of [4, 6, 9]) for (const ms of [70, 160, 300, 480]) {
          doc.layers[0].cels[0] = null; dirty(true); const q = docToScreen({ x: 8.5, y: 12.5 }), t0 = performance.now(); fire('pointerdown', q.x, q.y);
          await new Promise(done => { const f = () => { const t = performance.now() - t0, k = Math.min(1, t / ms); fire('pointermove', q.x + len * 3 * k, q.y); k < 1 ? setTimeout(f, 8) : done(); }; setTimeout(f, 8); }); fire('pointerup', q.x + len * 3, q.y);
          const got = [...cel(0, 0)].map((v, i) => v >>> 24 ? i : -1).filter(i => i >= 0); if (got.length !== len + 1 || got[0] !== 12 * doc.w + 8) bad.push([len + 1, ms, got.map(i => i % doc.w).join()]);
        } [view.zoom, view.ox, view.oy] = z0; render(); return bad;
      }); assert.deepEqual(short, [], 'a short line is a line');
    }

    // 4. iOS can take a touch away. What was drawn stays; a dot that was only beginning does not.
    await clear(p); await t.drag([await t.at(4.5, 9.5), await t.at(16.5, 9.5)], { dt: 50, end: false }); await t.send('touchCancel', []); await t.wait(30);
    assert.equal((await pixels(p)).length, 13, 'an interrupted stroke is kept');
    await clear(p); await t.send('touchStart', [await t.at(4.5, 4.5)]); await t.send('touchCancel', []); await t.wait(30);
    assert.equal((await pixels(p)).length, 0);

    // 5. Fill waits for the lift, so it can be aimed.
    await clear(p); await p.evaluate(() => { const c = cel(0, 0); for (let y = 0; y < 32; y++) c[y * 32 + 16] = 0xff0000ff; dirty(); setTool('fill'); });
    await t.drag([await t.at(8.5, 8.5), await t.at(20.5, 8.5)], { end: false });
    assert.equal((await pixels(p)).length, 32, 'nothing is filled while aiming'); await t.wait(70); await t.send('touchEnd', []);
    const filled = await pixels(p); assert(filled.some(q => q[0] === 20) && !filled.some(q => q[0] === 8), 'fills where the finger lifts');

    // Lines on another layer hold the color in, and the paint goes to the layer one is on.
    await clear(p); await p.evaluate(() => { const c = cel(0, 0); for (let i = 6; i < 20; i++) for (const q of [6 * 32 + i, 19 * 32 + i, i * 32 + 6, i * 32 + 19]) c[q] = 0xff0000ff; const l = mkLayer('Color', 1); doc.layers.push(l); cur.layer = 1; S.fg = 0xff00ff00; dirty(); setTool('fill'); });
    await t.tap(...await t.at(12.5, 12.5)); await t.wait(80); const inside = await pixels(p); assert.equal(inside.length, 12 * 12, 'only inside the lines'); assert(inside.every(q => q[0] > 6 && q[0] < 19 && q[1] > 6 && q[1] < 19)); assert.equal(await p.evaluate(() => doc.layers[0].cels[0].filter(v => v >>> 24).length), 52, 'the lines are as they were');
    await p.evaluate(() => { doc.layers.pop(); cur.layer = 0; dirty(); });

    // 6. Drag inside a selection to move it. No tool change.
    await clear(p); await p.evaluate(() => { const c = cel(0, 0); c[5 * 32 + 5] = 0xff0000ff; dirty(); setTool('select'); S.selMode = 'rect'; });
    await t.drag([await t.at(3.5, 3.5), await t.at(8.5, 8.5)]); await t.drag([await t.at(5.5, 5.5), await t.at(15.5, 12.5)], { steps: 20 });
    await p.evaluate(() => commitFloat()); const moved = await pixels(p); assert.equal(moved.length, 1); assert(Math.abs(moved[0][0] - 14) <= 1 && Math.abs(moved[0][1] - 11) <= 1, 'the selection moved');

    // 7. Borrow a tool by holding it.
    await p.evaluate(() => { deselect(); setTool('pencil'); }); await clear(p); await p.evaluate(() => { const c = cel(0, 0); c.fill(0xff0000ff); dirty(); });
    const er = await p.locator('#tool-eraser').boundingBox(), hold = [er.x + er.width / 2, er.y + er.height / 2, 9], from = await t.at(4.5, 4.5), to = await t.at(12.5, 4.5);
    await t.send('touchStart', [hold]); await t.wait(80); await t.send('touchStart', [hold, [...from, 3]]);
    for (let k = 1; k <= 8; k++) await t.send('touchMove', [hold, [from[0] + (to[0] - from[0]) * k / 8, from[1], 3]]);
    await t.send('touchEnd', [hold]); await t.send('touchEnd', []); await t.wait(120);
    assert.equal((await pixels(p)).length, 1024 - 9, 'the held eraser erased'); assert.equal(await p.evaluate(() => S.tool), 'pencil', 'and the pencil came back');

    // 8. One thumb is enough to zoom.
    const lens = await p.locator('#zoomBtn').boundingBox(), lx = lens.x + 23, ly = lens.y + 23, z0 = await p.evaluate(() => view.zoom);
    await t.drag([[lx, ly], [lx, ly - 80]], { steps: 10 }); assert(await p.evaluate(() => view.zoom) > z0 * 1.8, 'dragging the lens zooms in'); await p.evaluate(() => fit());

    // 8b. The small map folds away when the view rests, so its corner can be drawn in. A tap unfolds it, and the view stays.
    await p.evaluate(() => { view.zoom = Math.ceil(stage.clientWidth / 16); view.ox = view.oy = 0; req(); }); await t.wait(120); const nav = () => p.evaluate(() => { const r = $('nav').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2), Math.round(r.width), view.ox + ':' + view.oy]; });
    const wide_ = await nav(); assert(wide_[2] > 100, 'large while the view moves ' + wide_); await t.wait(2100); const chip = await nav(); assert.equal(chip[2], 44); await clear(p); await t.tap(wide_[0] - wide_[2] / 4, wide_[1]); await t.wait(120); assert.equal((await pixels(p)).length, 1, 'where the map was, one can draw');
    await t.tap(chip[0], chip[1]); await t.wait(150); const again = await nav(); assert(again[2] > 100 && again[3] === chip[3], 'a tap opens it and moves nothing'); await t.tap(again[0] - 30, again[1] + 30); await t.wait(150); assert.notEqual((await nav())[3], chip[3], 'then a tap in it goes there'); await p.evaluate(() => fit());

    // 9. Every sheet can be swiped away.
    await p.tap('#bMore'); await t.wait(300); const hd = await p.locator('#sheet header').boundingBox();
    await t.drag([[hd.x + 90, hd.y + 16], [hd.x + 90, hd.y + 190]]); await t.wait(60); assert.equal(await p.evaluate(() => $('sheet').classList.contains('show')), false);

    // 10. The keyboard never covers a dialog: it lives in the visible viewport.
    await p.evaluate(() => { document.documentElement.style.setProperty('--vh', '420px'); ask('Rename', [{ key: 'n', label: 'Name', value: 'x' }]); });
    const box = await p.locator('#dlgBox').boundingBox(); assert(box.y >= 0 && box.y + box.height <= 420, 'the dialog fits above the keyboard');
    await p.evaluate(() => { document.documentElement.style.removeProperty('--vh'); $('dlg').click(); });

    // 11. A tap on + is one step, also when the page changes under the finger; holding counts on and ends with the finger; a swipe that begins on it only scrolls.
    await p.evaluate(async () => { await openStarter('side'); closePlay(); const a = buildPart('coin'); addAssets([a]); openBehavior(a); }); await t.wait(300);
    const dial = async () => { const get = () => p.evaluate(() => { const d = [...document.querySelectorAll('#sheet .gDial')].find(d => d.textContent.startsWith('Comes back')); d.scrollIntoView({ block: 'center' }); const r = [...d.querySelectorAll('button')].at(-1).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, shown: +d.querySelector('input').value, kept: project.assets.at(-1).role.back || 0, top: $('sheetBody').scrollTop }; }); await get(); await t.wait(60); return get(); };
    let q = await dial(); assert.deepEqual([q.shown, q.kept], [0, 0]); await t.tap(q.x, q.y); await t.wait(900); q = await dial(); assert.deepEqual([q.shown, q.kept], [1, 1], 'one tap, one step');
    await t.send('touchStart', [[q.x, q.y]]); await t.wait(900); await t.send('touchEnd', []); await t.wait(60); const far = await dial(); assert(far.kept > 4, 'holding goes on: ' + far.kept); await t.wait(500); q = await dial(); assert.deepEqual([q.shown, q.kept], [far.kept, far.kept], 'and ends with the finger');
    await t.drag([[q.x, q.y], [q.x, q.y - 120]], { dt: 8 }); await t.wait(200); const gone = await p.evaluate(() => [$('sheetBody').scrollTop, project.assets.at(-1).role.back]); assert.equal(gone[1], q.kept, 'a swipe changes nothing'); assert(gone[0] > q.top + 40, 'it scrolls: ' + q.top + ' to ' + gone[0]);

    // 12. Any color of the palette is two taps away: open the page, take it, and the page is gone. Holding one asks what to do with it.
    await p.evaluate(() => { closeSheet(); switchAsset(project.assets.find(a => a.name === 'Hero').id); setTool('pencil'); }); await t.wait(200);
    const fg = await p.locator('#fgc').boundingBox(), open = () => t.tap(fg.x + 22, fg.y + 21); for (const k of [0, 13, 31]) {
      await open(); await t.wait(350); const s = await p.evaluate(k => { const l = [...document.querySelectorAll('#sheet .ramp .sw')], r = l[k].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, l[k].getAttribute('aria-label')]; }, k); await t.tap(s[0], s[1]); await t.wait(250);
      assert.deepEqual(await p.evaluate(() => [hex(S.fg), $('sheet').classList.contains('show')]), [s[2], false], 'color ' + k);
    }
    await open(); await t.wait(350); const sw = await p.locator('#sheet .ramp .sw').nth(4).boundingBox(); await t.send('touchStart', [[sw.x + 20, sw.y + 20]]); await t.wait(650); await t.send('touchEnd', []); await t.wait(200); assert.deepEqual(await p.evaluate(() => [$('dlg').classList.contains('show') || getComputedStyle($('dlg')).display !== 'none', $('sheet').classList.contains('show')]), [true, true], 'holding a color opens its menu'); await p.evaluate(() => { $('dlg').click(); closeSheet(); });
    assert.deepEqual(t.errors, []);
  } finally { await t.browser.close(); }

  console.log('Exact dots, aimed fills, kept strokes, steady dials, borrowed tools, one-thumb zoom, a map that gets out of the way, swipe-away sheets');
})().catch(e => { console.error(e); process.exit(1); });
