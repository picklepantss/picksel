// Writing a tune with a finger: add, stretch, move and remove notes, chords, bass and drums, parts, undo, and hearing it. Run: node tests/tune.cjs [device]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const t = await phone(process.argv[2] || 'iphone15'), { p, tap, wait, drag } = t;
  try {
    const mid = async l => { l = l.first(); await l.waitFor({ state: 'visible' }); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const press = async (l, ms = 180) => { await tap(...await mid(typeof l === 'string' ? p.locator(l) : l)); await wait(ms); }, say = (s, ms) => press(p.locator('button:visible').filter({ hasText: s }), ms);
    await p.evaluate(async () => { closeSheet(); doc = newDoc(16, 16, 'Song test'); setupDoc(); }); await p.evaluate(() => openHub()); await wait(300);
    await say('Sound and music', 300); await say('New tune', 400); assert(await p.evaluate(() => !!tn && tuneSong().pats.length === 1));
    const part = () => p.evaluate(() => tuneSong().pats[tunePart(tuneSong())].map(tr => tr.map(n => [...n]))), grid = (step, row) => p.evaluate(([s, r]) => { const z = gridSize(), b = tn.box.getBoundingClientRect(); return [b.left + z.key + (s - z.from + .5) * z.cw, b.bottom - (r - z.low + .5) * z.rh, z.cw, z.rh, z.low]; }, [step, row]);
    const low = (await grid(0, 0))[4], N = (s, r) => grid(s, low + r);

    // melody
    let a = await N(0, 0); await tap(a[0], a[1]); await wait(120); let m = (await part())[0]; assert.equal(m.length, 1, 'a tap adds a note'); assert.equal(m[0][0], 0); const pitch = m[0][1], len0 = m[0][2];
    a = await N(4, 3); await drag([[a[0], a[1]], [a[0] + a[2] * 2.1, a[1]]], { steps: 10 }); await wait(120); m = (await part())[0]; assert.deepEqual([m[1][0], m[1][2]], [4, len0 + 2], 'sliding makes it longer');
    a = await N(4, 3); await drag([[a[0], a[1]], [a[0], a[1] - a[3] * 2]], { steps: 10 }); await wait(120); const m2 = (await part())[0]; assert(m2[1][1] > m[1][1] && m2[1][2] === m[1][2], 'up makes it higher and nothing else'); assert.equal(m2.length, 2);
    await press('#tune [aria-label="Undo"]'); assert.deepEqual((await part())[0], m, 'undo'); await press('#tune [aria-label="Redo"]'); assert.deepEqual((await part())[0], m2, 'redo');
    a = await N(0, 0); await tap(a[0], a[1]); await wait(120); m = (await part())[0]; assert.equal(m.length, 1, 'a tap on a note takes it away'); assert.equal(m[0][0], 4); assert(pitch > 40);

    // chords, bass, drums
    await press('#tune .tTabs button >> nth=1'); a = await grid(0, 0); await tap(a[0], a[1]); await wait(120); a = await grid(4, 4); await tap(a[0], a[1]); await wait(120); let c = (await part())[1]; assert.equal(new Set(c.map(n => n[0])).size, 2); assert.equal(c.filter(n => n[0] === 0).length, 3, 'one tap is a whole chord');
    await press('#tune .tTabs button >> nth=3'); a = await grid(0, 2); const z = await grid(7, 2); if (a[2] < 26) throw Error('steps are too narrow: ' + a[2]); await drag([[a[0], a[1]], [z[0], z[1]]], { steps: 24 }); await wait(120); let d = (await part())[3]; assert.deepEqual(d.map(n => n.slice(0, 2)).sort((x, y) => x[0] - y[0]), [0, 1, 2, 3, 4, 5, 6, 7].map(s => [s, 2]), 'one stroke paints a row of drums');
    await drag([[a[0], a[1]], [(await grid(3, 2))[0], a[1]]], { steps: 16 }); await wait(120); d = (await part())[3]; assert.deepEqual(d.map(n => n[0]).sort((x, y) => x - y), [4, 5, 6, 7], 'starting on one takes them away');

    // the second half, a second part, and the whole thing in order
    if (await p.evaluate(() => gridSize().cols === 8)) { const b = await p.locator('#tune .tMap').boundingBox(); await tap(b.x + b.width * .75, b.y + b.height / 2); await wait(120); assert.equal(await p.evaluate(() => gridSize().from), 8); }
    await press('#tune .tPart.plus', 250); await say('A copy of A to change', 250); assert.deepEqual(await p.evaluate(() => [tuneSong().pats.length, tuneSong().order]), [2, [0, 1]]);
    await press('#tune .tPlay', 700); assert(await p.evaluate(() => !!tn.deck && earAc.state === 'running'), 'it plays'); const loud = await p.evaluate(() => Math.max(...tn.deck.src.buffer.getChannelData(0).map(Math.abs))); assert(loud > .05 && loud <= 1, 'and can be heard: ' + loud);
    a = await grid(await p.evaluate(() => gridSize().from + 2), 0); await tap(a[0], a[1]); await wait(500); assert(await p.evaluate(() => !!tn.deck), 'a new note joins while it goes on'); await press('#tune .tPlay', 200); assert(!await p.evaluate(() => !!tn.deck));

    // a finger rests on the stage while another scrolls: nothing is written twice
    const n0 = JSON.stringify(await part()); await press('#tune [aria-label="Done"]', 300); assert(!await p.evaluate(() => !!tn)); assert.equal(JSON.stringify(await p.evaluate(() => songsOf()[0].pats[1])), n0);
    const small = (await (async () => { await p.evaluate(() => openSong(songsOf()[0].id)); await wait(250); return t.targets('#tune button'); })()).filter(b => b.w < 43 || b.h < 43); assert.deepEqual(small, [], 'every button is large enough');
    assert.deepEqual(t.errors, []); console.log('A tune written with one finger: notes, chords, drums, parts, undo, playback');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
