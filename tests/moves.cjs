// From one drawing to a hero that runs, jumps and gets hurt: made by touch, shown by the game, undone. Run: node tests/moves.cjs [device] [--shots dir]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const dev = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'iphone15', k = process.argv.indexOf('--shots'), dir = k > 0 ? process.argv[k + 1] : null;
  const t = await phone(dev), { p, wait, tap } = t; let n = 0; const shot = async name => { if (dir) { await wait(200); await p.screenshot({ path: `${dir}/mo-${dev}-${String(++n).padStart(2, '0')}-${name}.png` }); } };
  // Taps the button on the sheet that begins with these words, where a finger would.
  const press = async words => { const at = await p.evaluate(w => { const e = [...document.querySelectorAll('#sheet button, #dlg button')].find(b => b.offsetWidth && (b.getAttribute('aria-label') || b.textContent).trim().startsWith(w)); if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, words); assert(at, 'there is no “' + words + '”'); await wait(50); await tap(...at); await wait(160); };
  const tags = () => p.evaluate(() => { const a = project.assets.find(a => a.name === 'Rosa'); return Object.fromEntries(a.tags.map(t => [t.name, [t.from, t.to]])); });
  // A fingerprint of every named animation, to see that others stay as they were.
  const prints = () => p.evaluate(() => { const a = project.assets.find(a => a.name === 'Rosa'), o = {}; for (const t of a.tags) { let q = 7; for (let f = t.from; f <= t.to; f++) for (const v of composite(f, { float: false }, a)) q = Math.imul(q ^ v, 16777619); o[t.name] = q; } return o; });
  try {
    await p.evaluate(async () => { // one hand-drawn picture, on two layers, in place of the hero
      const rows = ['................', '.....RRRRR......', '.....RRRRRR.....', '.....SSKSK......', '.....SSSSS......', '......SSS.......', '....GGGGGGG.....', '....GGGGGGG.....', '....SGGGGGS.....', '....SGGGGGS.....', '.....BBBBB......', '.....BB.BB......', '.....BB.BB......', '.....BB.BB......', '.....KKK.KKK....'], pal = { R: 'cc3344', S: 'f0c090', K: '222222', G: '44aa55', B: '3355aa' };
      window.rosa = view => { const a = mkAsset(16, 15, 'Rosa'), low = new Uint32Array(240), top = new Uint32Array(240); rows.forEach((r, y) => [...r].forEach((c, x) => { if (pal[c]) (y < 3 ? top : low)[y * 16 + x] = fromHex(pal[c]); })); a.layers[0].cels[0] = low; a.layers.push(mkLayer('Hat', 1)); a.layers[1].cels[0] = top; a.role = { k: 'player' };
        const old = project.assets.find(a => a.name === 'Hero'); for (const r of roomsOf()) for (const o of r.objects) if (o.src === old.id) o.src = a.id; project.assets = project.assets.filter(q => q !== old); project.assets.push(a); return a; };
      await openStarter('side'); closePlay(); switchAsset(rosa().id); fit(); openBehavior(doc);
    }); await wait(250);

    // everything at once, one step back, and forth again
    await press('All'); await shot('missing'); assert.match(await p.evaluate(() => $('sheetBody').textContent), /Runs.*like Stands/); await press('Make all 5'); await shot('made');
    let T = await tags(); assert.deepEqual(T, { Run: [1, 4], Jump: [5, 5], Fall: [6, 6], Hurt: [7, 7], Die: [8, 11] });
    const same = await p.evaluate(() => { const a = doc, colors = new Set(); for (const l of a.layers) for (const v of l.cels[0]) colors.add(v); return a.layers.length === 2 && a.layers.every(l => l.cels.length === 12 && l.cels.every(c => !c || c.every(v => colors.has(v)))) && a.layers[1].cels[1].some(v => v >>> 24); }); assert(same, 'whole pixels of the same colors, and the hat stays on its own layer');
    await p.evaluate(() => undo()); await wait(60); assert.deepEqual(await p.evaluate(() => [doc.tags.length, doc.frames.length]), [0, 1]); await p.evaluate(() => redo()); await wait(60); assert.deepEqual(await tags(), T);

    // another way to run, farther, while the rest stays as it is
    const was = await prints(); await press('Runs'); await press('Hops'); await press('More'); await shot('hops'); await press('Use it'); T = await tags(); const now = await prints(); assert.deepEqual(T.Run, [1, 4]); assert.notEqual(now.Run, was.Run); for (const q of ['Jump', 'Fall', 'Hurt', 'Die']) assert.equal(now[q], was[q], q + ' did not change');
    // standing gets a second picture, in front of all the others
    await press('Stands'); await press('Breathes'); await press('Use it'); T = await tags(); assert.deepEqual([T.Idle, T.Run, T.Die], [[0, 1], [2, 5], [9, 12]]); const then = await prints(); for (const q in now) assert.equal(then[q], now[q], q + ' moved along unharmed');
    // faster, with one picture more, and without the last one again
    await press('Runs'); await press('More'); assert.equal(await p.evaluate(() => doc.frames[2].dur), Math.round(1000 / (Math.round(1000 / 115) + 1))); await p.evaluate(() => { [...document.querySelectorAll('#sheet .gDial')].find(d => d.textContent.startsWith('Pictures')).querySelector('button:last-of-type').scrollIntoView({ block: 'center' }); }); await wait(60);
    const plus = await p.evaluate(() => { const r = [...[...document.querySelectorAll('#sheet .gDial')].find(d => d.textContent.startsWith('Pictures')).querySelectorAll('button')].at(-1).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await tap(...plus); await wait(150); T = await tags(); assert.deepEqual([T.Run, T.Die], [[2, 6], [10, 13]]); assert.equal((await prints()).Die, then.Die); await p.evaluate(() => { undo(); renderSheet(); }); assert.deepEqual((await tags()).Run, [2, 5]);

    // the game shows exactly these
    const seen = await p.evaluate(() => { const pack = buildPack(), w = PK.world(pack, { seed: 5 }), h = () => w.hero, got = {}, note = () => { (got[h().mode] = got[h().mode] || new Set()).add(w.frame(h())); }; const go = (I, n) => { for (let i = 0; i < n; i++) { w.step(I); note(); } }; go({}, 90); go({ r: 1 }, 60); go({ a: 1 }, 30); go({}, 60); w.hurtNow = 1; return Object.fromEntries(Object.entries(got).map(([k, v]) => [k, [...v].sort((a, b) => a - b)])); });
    T = await tags(); for (const [mode, tag] of [['idle', 'Idle'], ['run', 'Run'], ['jump', 'Jump'], ['fall', 'Fall']]) { const [a, b] = T[tag], all = Array.from({ length: b - a + 1 }, (_, i) => a + i); assert.deepEqual(seen[mode], all, mode + ' shows ' + seen[mode] + ' instead of ' + all); }

    // names in the timeline lead back here, and drawing starts at the right picture with its neighbors around it
    await press('Draw'); await wait(250); assert.deepEqual(await p.evaluate(() => [sheetName, cur.frame, S.showTimeline]), ['', 2, true]); await shot('drawing'); assert.deepEqual(await p.evaluate(() => [neighborAt(2, -1), neighborAt(2, 1), neighborAt(5, 1), neighborAt(6, -1)]), [5, 3, 2, -1], 'ghost pictures stay inside the animation and go around its end');
    const heads = await t.targets('#frames .frTag'); assert(heads.length && heads.every(q => q.w >= 43 && q.h >= 42), JSON.stringify(heads)); const head = await p.evaluate(() => { const r = [...document.querySelectorAll('#frames .frTag')].find(b => b.textContent === 'Run').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await tap(...head); await wait(300); assert.deepEqual(await p.evaluate(() => [sheetName, $('sheetTitle').textContent]), ['move', 'Runs']);
    // out again
    await press('Take it out'); T = await tags(); assert(!T.Run); assert.deepEqual([T.Idle, T.Jump, T.Die], [[0, 1], [2, 2], [5, 8]]); assert.equal((await prints()).Die, then.Die);

    // a gem that floats needs a bigger canvas; in the rooms nothing moves
    const grown = await p.evaluate(() => { const a = project.assets.find(a => a.name === 'Coin'), room = roomsOf().find(r => r.objects.some(o => o.src === a.id)), pic = () => { let q = 7; for (const v of roomArr(room)) q = Math.imul(q ^ v, 16777619); return q; }, w0 = [a.w, a.h, a.frames.length], p0 = pic(); closeSheet(); a.frames.length = 1; for (const l of a.layers) l.cels.length = 1; a.tags = []; const q = movesFor(a, paramsOf(a), true)[0]; putMove(a, q, true, 'float'); const r = [a.w - w0[0], a.h - w0[1], pic() === p0, a.tags[0].name, a.frames.length]; undo(); return [...r, a.h === w0[1], pic() === p0]; });
    assert(grown[1] > 0 && grown[2], 'the coin has room to float and stays where it was: ' + grown); assert.deepEqual(grown.slice(3), ['Idle', 4, true, true]);

    // seen from above: one walk serves all directions until others are drawn
    const top = await p.evaluate(async () => {
      await openStarter('top'); closePlay(); const a = rosa(), room = roomsOf()[0]; switchAsset(room.id); const list = movesFor(a, paramsOf(a), false), by = f => list.find(q => q.m === 'run' && q.face === f), out = { labels: list.map(q => q.label) };
      const walk = dir => { const w = PK.world(buildPack({ room }), { seed: 5 }), s = new Set(); for (let i = 0; i < 40; i++) { w.step({ [dir]: 1 }); if (i > 4) s.add(w.frame(w.hero)); } w.step({}); w.step({}); return [[...s].sort((a, b) => a - b).join(), w.frame(w.hero)]; };
      out.before = moveNow(a, by('u'), false).own; putMove(a, by('d'), false, 'walk'); out.down = walk('d'); out.up = walk('u'); putMove(a, by('u'), false, 'walk'); out.up2 = walk('u'); out.down2 = walk('d'); out.tags = a.tags.map(t => t.name); return out;
    });
    assert(top.labels.includes('Walks up') && top.labels.includes('Walks sideways')); assert.equal(top.before, false); assert.deepEqual(top.down, ['1,2,3,4', 1], 'walks, and stands on both feet when it stops'); assert.deepEqual(top.up, top.down); assert.deepEqual([top.up2, top.down2], [['5,6,7,8', 5], ['1,2,3,4', 1]]); assert.deepEqual(top.tags, ['Walk down', 'Walk up']);

    // names for pictures that are already there, by tapping the first and the last one
    await p.evaluate(() => { const a = project.assets.find(a => a.name === 'Rosa'); openMoves(a); }); await wait(250); await press('One more'); await wait(200); await p.evaluate(() => { const i = document.querySelector('#dlg input'); i.value = 'Wave'; i.dispatchEvent(new Event('input')); }); await press('Go on'); await wait(200); await press('Choose from the pictures'); await press('Picture 3'); await press('Picture 5'); await shot('choose'); await press('Use it'); assert.deepEqual((await tags()).Wave, [2, 4]);
    // a paused game takes over what was made in the pause
    await p.evaluate(async () => { closeSheet(); await openPlay('start'); run.api.restart(); }); await wait(400); await p.evaluate(() => run.api.pause(true)); await wait(150); await p.evaluate(() => { const a = project.assets.find(a => a.name === 'Rosa'); openMoves(a, assetById(run.api.world.R.id)); }); await wait(250); await press('Is hurt'); await press('Use it'); await p.evaluate(() => { closeSheet(); resumePlay(); }); await wait(200); assert(await p.evaluate(() => { const w = run.api.world; return !!run.pack.sprites[w.hero.s].tags.find(t => t[0] === 'Hurt') && !run.api.paused; }));
    assert.deepEqual(t.errors, []); console.log('One drawing becomes a hero that stands, runs, jumps, falls, gets hurt and is beaten; the game shows exactly what the page shows');
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
