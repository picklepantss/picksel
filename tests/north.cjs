// The release tests of NORTH_STAR.md, done with a thumb: a street and one of its houses changed by itself, a drawn window repeated,
// a house of one's own with a door in it, and a room behind that door. Run: node tests/north.cjs [device] [--shots dir]
const { phone } = require('./phone.cjs'), assert = require('node:assert/strict'), fs = require('node:fs');
const dev = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'iphone15', dir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : ''; if (dir) fs.mkdirSync(dir, { recursive: true });

async function open(name) {
  const t = await phone(dev), { p, wait } = t; let n = 0; const u = { ...t, touches: 0 };
  u.shot = async s => { if (dir) await p.screenshot({ path: `${dir}/${name}-${String(++n).padStart(2, '0')}-${s}.png` }); };
  u.tap = async (x, y) => { u.touches++; await t.tap(x, y); }; u.drag = async (pts, o) => { u.touches++; await t.drag(pts, { steps: 10, dt: 6, ...o }); await wait(90); };
  u.mid = async l => { l = (typeof l === 'string' ? p.locator(l) : l).first(); await l.waitFor({ state: 'visible' }); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  u.press = async (l, ms = 160) => { await u.tap(...await u.mid(l)); await wait(ms); }; u.say = (s, ms) => u.press(p.locator('button:visible', { hasText: s }), ms);
  u.tool = async (group, name) => { const m = await u.mid(`#tools [data-t="${group}"]`); if (!name) { await u.tap(...m); return wait(100); } u.touches++; await t.send('touchStart', [m]); await wait(620); await t.send('touchEnd', []); await wait(100); await u.press(p.locator('#flyout button', { hasText: name }), 100); };
  u.color = async hex => { const i = await p.evaluate(hex => [...document.querySelectorAll('#swatches .sw')].findIndex(b => { const d = document.createElement('i'); d.style.background = '#' + hex; return b.style.backgroundColor === d.style.backgroundColor; }), hex); assert(i >= 0, 'no color ' + hex); await u.press(p.locator('#swatches .sw').nth(i), 80); };
  u.box = async (x0, y0, x1, y1) => u.drag([await t.at(x0 + .5, y0 + .5), await t.at(x1 + .5, y1 + .5)]); // from pixel to pixel
  u.count = hex => p.evaluate(hex => { const c = fromHex(hex), px = composite(0), q = []; for (let i = 0; i < px.length; i++) if (px[i] === c) q.push([i % doc.w, Math.floor(i / doc.w)]); return { n: q.length, x0: Math.min(...q.map(v => v[0])), x1: Math.max(...q.map(v => v[0])), y0: Math.min(...q.map(v => v[1])), y1: Math.max(...q.map(v => v[1])) }; }, hex);
  return u;
}
const close = async (u, e) => { if (e) await u.shot('stopped').catch(() => {}); await u.browser.close(); if (e) throw e; };

/* A skyline and three houses, then one of them by itself, then a walk down the street. */
async function street() {
  const u = await open('street'), { p, wait } = u; try {
    const word = (s, ms) => u.press(p.locator('#scene').getByText(s, { exact: true }), ms), on = async (x, y) => { const b = await p.locator('#scene canvas').boundingBox(); return [b.x + b.width * x / 320, b.y + b.height * y / 180]; }, build = async (a, b) => u.drag([await on(...a), await on(...b)]);
    await p.evaluate(() => { window.typed = 0; document.addEventListener('focusin', e => { if (e.target.matches('input, textarea')) typed++; }); });
    await u.press(p.locator('.gNav', { hasText: 'A street scene' }), 350); await build([4, 60], [90, 143]); await word('Gable'); await build([104, 40], [196, 143]); await word('Shop'); await build([208, 70], [312, 143]); await word('Dusk'); await u.shot('street');
    const made = u.touches; assert.deepEqual(await p.evaluate(() => doc.layers.map(l => l.name).filter(n => !/^Layer/.test(n))), ['Dusk', 'Terrace', 'Gable', 'Shop']); assert(made <= 8, `a skyline and three houses in ${made} touches`);
    const keep = () => p.evaluate(() => { window.was = Object.fromEntries(doc.layers.map(l => [l.id, l.cels[0] && l.cels[0].slice()])); }), changed = () => p.evaluate(() => doc.layers.filter(l => l.cels[0] && was[l.id] && !eqArr(l.cels[0], was[l.id])).map(l => l.name));
    await word('Move'); await keep(); await u.tap(...await on(150, 100)); await wait(150); assert.deepEqual(await changed(), [], 'choosing changes nothing'); await u.shot('chosen'); await u.say('Other look', 200); assert.deepEqual(await changed(), ['Gable'], 'another look for one house');
    await word('Undo'); assert.deepEqual(await changed(), []); await u.tap(...await on(150, 100)); await wait(150); const many = await p.evaluate(() => doc.layers.length); await u.say('Copy', 200); assert.equal(await p.evaluate(() => doc.layers.length), many + 1); await u.say('Delete', 200); assert.equal(await p.evaluate(() => doc.layers.length), many); assert.deepEqual(await changed(), []);
    await u.tap(...await on(150, 100)); await wait(150); await u.say('Paint on it', 300); await u.color('e43b44'); await u.drag([await u.at(140, 100), await u.at(160, 104)]); await u.shot('painted'); assert.deepEqual(await changed(), ['Gable'], 'painting on one house leaves the others alone');
    // rubbing something that lies on another layer: the next stroke works on that one
    await p.evaluate(() => { cur.layer = doc.layers.findIndex(l => l.name === 'Terrace'); }); await keep(); await u.tool('eraser'); const rub = async () => u.drag([await u.at(140, 90), await u.at(156, 90)]); await rub(); assert.deepEqual([await changed(), await p.evaluate(() => L().name)], [[], 'Gable'], 'nothing is lost by the first stroke'); await rub(); assert.deepEqual(await changed(), ['Gable']);
    assert.equal(await p.evaluate(() => typed), 0, 'nothing had to be typed'); const n = u.touches; await u.press('#bGame', 350); await u.say('Add runner', 700); await u.shot('game'); const taps = u.touches - n; assert(taps <= 3); assert.deepEqual(await p.evaluate(() => [run.api.mode, !!run.api.world.hero, run.api.world.total.reduce((a, b) => a + b, 0)]), ['play', true, 6]);
    assert.deepEqual(u.errors, []); await close(u); return `a skyline and three houses in ${made} touches and a game in ${taps} more`;
  } catch (e) { return close(u, e); }
}

/* Copies follow the finger: evenly spaced, in every direction, the last one under it. */
async function motif() {
  const u = await open('motif'), { p, wait } = u; try {
    await u.say('My own room', 250).catch(() => {}); await p.evaluate(() => { const q = document.querySelector('#dlg.show .btn:not(.pri)'); if (q) q.click(); closeSheet(); doc = newDoc(64, 64, 'Pane'); setupDoc(); setTool('select'); fit(); const c = cel(); for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) c[(28 + y) * 64 + 28 + x] = project.palette[1 + (x * 3 + y * 7) % 20]; dirty(true); saveNow(); }); await wait(100);
    const pick = async () => { await p.evaluate(() => { sel = null; }); await u.box(28, 28, 33, 33); assert.deepEqual(await p.evaluate(() => [sel.x0, sel.y0, sel.x1, sel.y1]), [28, 28, 33, 33]); }, corner = () => p.evaluate(() => live ? repCorners(live) : repCorner()), pull = async (dx, dy, o) => { const c = await corner(), a = await u.at(...c), b = await u.at(c[0] + dx, c[1] + dy); await u.drag([a, b], { steps: 14, ...o }); };
    // what is on the canvas, read from the pixels alone
    const seen = () => p.evaluate(() => { const c = cel(), m = []; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) m.push(project.palette[1 + (x * 3 + y * 7) % 20]); const at = []; let n = 0; for (const v of c) if (v >>> 24) n++; for (let y = 0; y <= 58; y++) for (let x = 0; x <= 58; x++) if (m.every((v, i) => c[(y + Math.floor(i / 6)) * 64 + x + i % 6] === v)) at.push([x, y]); return { at, whole: n === at.length * 36 }; });
    const even = (list, k) => { const v = [...new Set(list.map(q => q[k]))].sort((a, b) => a - b), d = v.slice(1).map((q, i) => q - v[i]); assert(d.every(q => q === d[0]), 'even steps ' + v); return v; }; const base = await p.evaluate(() => { const c = cel(); window.start_ = c.slice(); return H.cur; });
    await pick(); await u.shot('corner'); await pull(26, 0); let s = await seen(), xs = even(s.at, 0); assert(s.whole && xs.length >= 3 && xs[0] === 28 && new Set(s.at.map(q => q[1])).size === 1, 'a row to the right ' + JSON.stringify(s)); assert(Math.abs(xs.at(-1) + 6 - (34 + 26)) <= xs.length, 'the last one ends under the finger: ' + xs); await u.shot('row');
    const n = xs.length; await u.press('#opts [aria-label="Fewer across"]', 120); assert.equal(even((await seen()).at, 0).length, n - 1); const wide = (await seen()).at; assert(Math.max(...wide.map(q => q[0])) >= xs.at(-1) - 2, 'fewer copies spread over the same way'); await u.press('#opts [aria-label="More across"]', 120); assert.equal(even((await seen()).at, 0).length, n);
    await u.say('Apply', 120); assert.equal(await p.evaluate(() => L() && hn(H.cur).label), 'Repeat'); await p.locator('#bUndo').first().waitFor(); await u.press('#bUndo', 150); assert.deepEqual([await p.evaluate(() => eqArr(cel(), start_)), await p.evaluate(() => H.cur)], [true, base], 'one step back');
    await pick(); await pull(-34, 0); s = await seen(); xs = even(s.at, 0); assert(s.whole && xs.length >= 3 && xs.at(-1) === 28 && xs[0] < 12, 'to the left ' + xs); await u.say('Cancel', 120); assert.deepEqual([await p.evaluate(() => eqArr(cel(), start_)), await p.evaluate(() => H.cur)], [true, base], 'cancel leaves nothing');
    await pick(); await pull(20, -34); s = await seen(); const ys = even(s.at, 1); xs = even(s.at, 0); assert(s.whole && s.at.length === xs.length * ys.length && ys.length >= 3 && ys.at(-1) === 28 && xs[0] === 28 && xs.length >= 2, 'up and to the right, a whole grid ' + JSON.stringify([xs, ys])); await u.shot('grid');
    await pull(0, 34); assert.equal(even((await seen()).at, 1).length, 1, 'the same corner takes it back'); await u.press('#bUndo', 150); assert(await p.evaluate(() => eqArr(cel(), start_)), 'undo gives up what was not accepted');
    await pick(); await u.tap(...await u.at(...await corner())); await wait(120); assert.equal((await seen()).at.length, 2, 'a tap on the corner makes a second one'); await u.say('Apply', 120); assert.equal((await seen()).at.length, 2);
    // the row that was made is chosen: pull it down and it becomes a wall
    await pull(0, 20); s = await seen(); assert(s.whole && s.at.length >= 6 && s.at.length % 2 === 0, 'rows of what was made ' + s.at.length); await u.say('Apply', 120);
    assert.deepEqual(u.errors, []); await close(u); return `a motif repeated with one drag, in every direction`;
  } catch (e) { return close(u, e); }
}

/* A house drawn by hand, with a door that is entered where it was drawn, and a room behind it. */
async function house() {
  const u = await open('house'), { p, wait } = u; try {
    await u.say('My own room', 250); await u.press('#dlgBox .btn.pri', 400); await u.press('#tools [title^="Objects"], #tools [aria-label^="Objects"]', 200); await u.press('#swatches [aria-label="New thing"]', 300); await u.say('Draw it yourself', 300); await u.press('#dlgBox input', 100); await p.keyboard.type('House'); await u.press(p.locator('#dlgBox .seg button', { hasText: '64' }), 80); await u.press('#dlgBox .btn.pri', 450);
    await u.color('e4a672'); await u.tool('line', 'Rectangle'); if (!await p.evaluate(() => S.filled)) await u.say('Filled', 100); await u.box(4, 22, 59, 63); await u.color('a22633'); await u.box(1, 12, 62, 23);
    assert.deepEqual(await u.count('e4a672'), { n: 56 * 40, x0: 4, x1: 59, y0: 24, y1: 63 }, 'the wall stays as it was when another color is picked');
    await u.color('3a4466'); await u.box(9, 28, 18, 39); await u.color('fee761'); await u.box(11, 30, 16, 37); assert.deepEqual([await u.count('3a4466'), await u.count('fee761')], [{ n: 120 - 48, x0: 9, x1: 18, y0: 28, y1: 39 }, { n: 48, x0: 11, x1: 16, y0: 30, y1: 37 }], 'a pane inside a frame that was just drawn');
    // a corner of the pane moves with the finger, from wherever the finger took it
    { const at = async (x, y) => { const q = await u.at(x, y); return [q[0] + 9, q[1] + 7]; }; await u.drag([await at(17, 38), await at(19, 38)]); const q = await u.count('fee761'); assert.deepEqual([q.x1, q.y1], [18, 37], 'two pixels wider, not under the finger'); await u.drag([await at(19, 38), await at(17, 38)]); assert.equal((await u.count('fee761')).x1, 16); }
    await u.color('3a4466'); await u.tool('pencil'); await u.box(13, 30, 13, 37); await u.box(11, 33, 16, 33); await u.shot('window');
    await u.tool('select'); await u.box(9, 28, 18, 39); const c = await p.evaluate(() => repCorner()); await u.drag([await u.at(...c), await u.at(c[0] + 34, c[1])], { steps: 16 }); await u.press('#opts [aria-label="Fewer across"]', 120); await u.shot('windows'); await u.say('Apply', 120); assert.equal((await u.count('fee761')).x1, 50, 'a second window at the other end of the wall');
    await u.color('733e39'); await u.tool('rect'); await u.box(26, 44, 37, 63); await u.color('fee761'); await u.tool('pencil'); await u.tap(...await u.at(35.5, 54.5)); await wait(150); assert.equal((await u.count('733e39')).n, 12 * 20 - 1, 'drawing well outside a selection ends it'); await u.shot('house'); const drawn = u.touches;
    // one tap back to the room, one to place it: it stands on the ground. Two more to open its page.
    await u.press('#opts [title^="Back to"]', 400); const r = await p.evaluate(() => ({ w: doc.w, h: doc.h, T: doc.tile.w })); await u.tap(...await u.at(r.w / 2, r.h - 2 * r.T - 30)); await wait(250); assert.deepEqual(await p.evaluate(() => [doc.name, doc.objects.length, assetById(doc.objects[0].src).name, doc.objects[0].y + 64]), ['First room', 1, 'House', r.h - 2 * r.T], 'it stands on the ground'); await u.shot('placed');
    await u.tap(...await u.at(r.w / 2, r.h - 2 * r.T - 36)); await wait(350); await u.press(p.locator('.gRole', { hasText: 'Door' }), 250); await u.press(p.locator('#sheet .gPick', { hasText: 'New room' }), 400); await u.shot('door'); const linked = u.touches - drawn;
    const g = await p.evaluate(() => roomsOf().map(r => ({ name: r.name, id: r.id, o: r.objects.map(o => ({ ...paramsOf(assetById(o.src), o), id: o.id, thing: assetById(o.src).name })) }))); assert.deepEqual(g.map(r => r.name), ['First room', 'House inside']); const [out, back] = [g[0].o[0], g[1].o[0]]; assert.deepEqual([out.k, out.area, out.to, out.at, back.k, back.thing, back.to, back.at], ['door', [26, 44, 12, 20], g[1].id, back.id, 'door', 'Door', g[0].id, out.id], 'the doorway was found, and both doors lead to each other');
    // the doorway by hand
    await u.press(p.locator('.gWhat', { hasText: 'doorway' }), 300); const area = () => p.evaluate(() => { const o = doc.objects[0]; return paramsOf(assetById(o.src), o).area; }), b = await p.locator('.gArea').boundingBox(), k = b.width / 64, q = (x, y) => [b.x + x * k, b.y + y * k];
    await u.drag([[q(26, 44)[0] - 7, q(26, 44)[1] - 5], [q(24, 41)[0] - 7, q(24, 41)[1] - 5]]); assert.deepEqual(await area(), [24, 41, 14, 23], 'a corner'); await u.drag([q(31, 52), q(34, 50)]); assert.deepEqual(await area(), [27, 39, 14, 23], 'all of it'); await u.drag([q(5.2, 25.2), q(14.8, 34.8)]); assert.deepEqual(await area(), [5, 25, 10, 10], 'a new one'); await u.shot('area');
    for (let i = 0; i < 3 && (await area() || [])[0] !== 26; i++) await u.press('#sheetUndo', 150); assert.deepEqual(await area(), [26, 44, 12, 20], 'and back'); await u.say('All of the picture', 120); assert(!await area()); await u.say('Find the door', 120); assert.deepEqual(await area(), [26, 44, 12, 20]);
    // in, and out again
    await u.press('#sheetClose', 250); await u.press('#bGame', 700); const at = () => p.evaluate(() => { const w = run.api.world, h = w.hero; return { room: w.R.name, x: h.x + h.w / 2, near: !!w.near }; }), pads = () => p.evaluate(() => { const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }; return { stick: c(document.querySelector('#pkGame .pks')), enter: [...document.querySelectorAll('#pkGame .pkb')].filter(b => b.textContent === 'Enter' && b.offsetParent).map(c)[0] }; });
    const P = await pads(), H0 = await p.evaluate(() => { const o = hereRoom().objects[0]; return o.x + 32; }); await u.send('touchStart', [[...P.stick, 1]]); await u.send('touchMove', [[P.stick[0] + 42, P.stick[1], 1]]); let first = null; for (let i = 0; i < 300 && !first; i++) { const s = await at(); if (s.near) first = s; else await wait(10); } await u.send('touchEnd', []); assert(first && Math.abs(first.x - H0) < 6 + 5 + 8, `the button comes at the door, not at the wall: ${JSON.stringify(first)} ${H0}`); await wait(250);
    await u.shot('at the door'); await u.tap(...(await pads()).enter); await wait(900); const inside = await at(); assert.equal(inside.room, 'House inside'); await u.shot('inside'); await u.tap(...(await pads()).enter); await wait(900); const again = await at(); assert.equal(again.room, 'First room'); assert(Math.abs(again.x - H0) <= 1, 'out of the same door');
    assert.deepEqual(u.errors, []); await close(u); return `a house drawn by hand in ${drawn} touches, its door and the room behind it in ${linked} more`;
  } catch (e) { return close(u, e); }
}

Promise.all([street(), motif(), house()]).then(list => console.log(`By thumb: ${list.join('; ')}`)).catch(e => { console.error(e); process.exit(1); });
