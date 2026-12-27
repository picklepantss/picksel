// Sword, dash, hearts, game over and trying again, with two thumbs on the glass. Run: node tests/fight.cjs [device] [--shots dir]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const dev = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'iphone15', k = process.argv.indexOf('--shots'), dir = k > 0 ? process.argv[k + 1] : null;
  const t = await phone(dev), { p, wait } = t; let n = 0; const shot = async name => { if (dir) await p.screenshot({ path: `${dir}/fi-${dev}-${String(++n).padStart(2, '0')}-${name}.png` }); };
  try {
    // a flat room: hero with a sword and a dash, a slime that takes two hits, a heart, spikes at the end
    await p.evaluate(async () => {
      await openStarter('side'); closePlay(); const ts = project.assets.find(a => a.kind === 'tileset'), r = mkRoom('Arena', ts, 40, 12, 'side'); r.objects = []; project.assets.push(r); for (const a of project.assets) { delete a.rules; } const g = gameOf(); g.lives = 1; g.start = r.id; delete g.rules;
      const put = (name, x, role) => { let a = project.assets.find(a => a.name === name); if (!a) { a = buildPart(name.toLowerCase()); project.assets.push(a); } if (role) a.role = { ...a.role, ...role }; r.objects.push({ id: name + x, src: a.id, x: x * 16, y: (r.rows - 2) * 16 - a.h }); return a; };
      put('Hero', 2, { attack: 'swing', dash: 1, hearts: 3 }); put('Slime', 7, { move: 'still', hp: 2, back: 0 }); put('Heart', 25); put('Spikes', 20); put('Trophy', 38); switchAsset(r.id); compDirty = true; dirty(); openPlay('start');
    });
    await wait(500); const st = () => p.evaluate(() => { const w = run.api.world, h = w.hero; return { mode: run.api.mode, x: h && h.x, y: h && h.y, hearts: w.hearts, max: w.max, foes: w.ents.filter(e => e.k === 'enemy' && !e.dead).length, gap: Math.min(999, ...w.ents.filter(e => e.k === 'enemy' && !e.dead).map(e => e.x - h.x - h.w)), state: w.state, flip: h && h.flip, choices: run.api.choices }; });
    const choose = async s => { for (let i = 0; i < 40; i++) { const at = await p.evaluate(s => { const c = run.api.choices.indexOf(s), r = run.api.answers[c]; if (c < 0) return null; return r ? [r[0] + r[2] / 2, r[1] + r[3] / 2] : [innerWidth / 2, innerHeight / 2]; }, s); if (at) { await wait(200); await t.tap(...at); await wait(250); return; } await wait(60); } throw Error('no “' + s + '” to tap: ' + JSON.stringify(await st())); };
    if ((await st()).mode === 'title') await choose('Tap to play'); await wait(300);
    const pad = await p.evaluate(() => { const at = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }; return { stick: at(document.querySelector('#pkGame .pks')), b: Object.fromEntries([...document.querySelectorAll('#pkGame .pkb')].filter(b => b.style.display !== 'none').map(b => [b.textContent, at(b)])) }; }); assert.deepEqual(Object.keys(pad.b).sort(), ['Dash', 'Hit', 'Jump']); for (const b in pad.b) assert(pad.b[b][2] >= 60, b + ' is big enough'); await shot('start');
    const S = pad.stick, held = new Map(), set = async (id, at) => { if (at) { const down = !held.has(id); held.set(id, [at[0], at[1], id]); await t.send(down ? 'touchStart' : 'touchMove', [...held.values()]); } else if (held.has(id)) { const q = held.get(id); held.delete(id); await t.send('touchEnd', [q]); } }, walk = async d => { if (!d) return set(1, null); if (!held.has(1)) await set(1, [S[0], S[1]]); await set(1, [S[0] + d * 42, S[1]]); }, press = async (b, ms = 90) => { await set(2, pad.b[b]); await wait(ms); await set(2, null); };
    const till = async (f, what, ms = 9000) => { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await st(); if (f(s)) return s; await wait(16); } throw Error('never: ' + what + ' ' + JSON.stringify(s)); };

    // two swings beat the slime without a scratch
    const near = async () => { await walk(1); await till(s => s.gap < 14, 'walks up to the slime'); await walk(0); await wait(60); }; // the first hit pushes it away, so step after it
    await near(); await press('Hit'); await shot('swing'); await wait(450); let s = await st(); assert.equal(s.foes, 1, 'one hit is not enough'); assert(s.gap > 14, 'it was pushed away: ' + s.gap); await near(); await press('Hit'); s = await till(s => s.foes === 0, 'the second swing beats it', 2500); assert.equal(s.hearts, 3, 'and nobody got hurt'); await shot('beaten');

    // a dash goes much farther than a step
    await wait(300); const x0 = (await st()).x; await press('Dash'); await wait(350); const far = (await st()).x - x0; assert(far > 2 * 16, 'dashed ' + (far / 16).toFixed(1) + ' tiles'); await shot('dashed');

    // spikes cost a heart, and a heart brings it back
    await walk(1); s = await till(s => s.hearts === 2, 'the spikes hurt'); await shot('hurt'); for (let i = 0; i < 40 && (await st()).x < 22 * 16; i++) { await press('Jump', 220); await wait(120); } await till(s => s.x > 22 * 16, 'over the spikes'); const h0 = (await st()).hearts; s = await till(s => s.hearts === h0 + 1, 'the heart heals'); await walk(0); await shot('healed');

    // back into the spikes until it is over, and then again
    await walk(-1); await till(s => s.mode === 'end' || s.x < 21.2 * 16, 'walks back'); await walk(0); for (let i = 0; i < 90 && (await st()).mode !== 'end'; i++) { s = await st(); await walk(s.x > 20.3 * 16 ? -1 : 1); await wait(100); } await walk(0); s = await till(s => s.mode === 'end', 'game over', 4000); assert.equal(s.state, 'lost'); await wait(300); await shot('over'); assert(s.choices.includes('Play again'));
    await choose('Play again'); s = await till(s => s.mode === 'play', 'a new try'); assert.deepEqual([s.hearts, s.foes], [3, 1], 'everything is back'); assert(s.x < 4 * 16); await shot('again');
    assert.deepEqual(t.errors, []); console.log(`Two swings, a dash of ${(far / 16).toFixed(1)} tiles, hearts lost and found, game over and another try, all by thumb`);
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
