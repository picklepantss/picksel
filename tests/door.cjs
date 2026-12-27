// The door for scripts (tools/picksel.cjs): build, look, save, open again, and play a whole game through it. Run: node tests/door.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const { picksel, ROOT } = require('../tools/picksel.cjs');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picksel-')), P = await picksel();
  try {
    // Something small, made by script, looked at, kept in a file and opened again
    await P.run(() => { const a = Kit.piece('Lamp', 40, 90, b => Town.lamp(b, 2, 2, 36, 86, { on: 1 }), { foot: [3, 88], role: { k: 'scenery', shine: 'down' } }), man = People.sprite('Salem', { number: 7 }, ['Idle', 'Walk'], { k: 'player' }); project.assets.push(a, man); project.name = 'By script'; });
    const png = await P.run(() => { const a = project.assets.find(a => a.name === 'Lamp'); return [a.w, a.h]; }), pic = path.join(dir, 'lamp.png'); await P.look('Lamp', pic, { zoom: 3 }); const u8 = fs.readFileSync(pic); assert.equal(u8.readUInt32BE(16), png[0] * 3); assert.equal(u8.readUInt32BE(20), png[1] * 3);
    const file = path.join(dir, 'a.picksel'), size = await P.save(file), was = await P.run(() => { const a = project.assets.find(a => a.name === 'Salem'); return [a.tags.map(t => t.name), a.made, a.frames.length, [...composite(3, { float: false }, a)].filter(Boolean).length]; }); assert(size > 1000);
    await P.run(() => { project.assets.length = 1; }); await P.open(file); const now = await P.run(() => { const a = project.assets.find(a => a.name === 'Salem'), l = project.assets.find(a => a.name === 'Lamp'); return [[a.tags.map(t => t.name), a.made, a.frames.length, [...composite(3, { float: false }, a)].filter(Boolean).length], l.role, project.name]; }); assert.deepEqual(now[0], was); assert.equal(now[1].shine, 'down');
    assert.deepEqual(was[0], ['Idle', 'Walk', 'Idle left', 'Walk left'], 'a number needs its own moves for the left');
    // The examples in GAMES.md do what they say
    const guide = fs.readFileSync(path.join(ROOT, 'GAMES.md'), 'utf8'), block = /```js\n(\/\/ work\/cats\.cjs[\s\S]*?)```/.exec(guide)[1]; fs.writeFileSync(path.join(dir, 'cats.cjs'), block.replaceAll("'work/", `'${dir}/`)); await P.run(() => { project = blankProject('Guide', 'side'); doc = null; newStreetRoom('Name', 960, 'day', true); const man = People.sprite('Me', {}, ['Idle', 'Walk'], { k: 'player' }); addAssets([man]); Plan.write(roomsOf()[0], [{ art: 'Me', x: 60 }], 'Me'); }); await require(path.join(dir, 'cats.cjs'))(P); assert(fs.statSync(path.join(dir, 'noor.png')).size > 500);
    const Q = await P.play(); let q = await Q.walk([{ x: 200 / 16, use: 1 }]); assert.deepEqual((await Q.talk()).map(l => l[1]), ['Have you seen my cat?', 'A coin would help.']); await Q.walk([{ x: 320 / 16 }, { x: 200 / 16, use: 1 }]); q = await Q.talk(); assert.equal(q.pop()[1], 'Thank you!'); await Q.close();
    await P.run(() => { const kite = Kit.piece('Kite', 40, 48, b => { b.poly([[20, 2], [38, 18], [20, 40], [2, 18]], 'red'); b.line(20, 2, 20, 40, 'ink'); b.oval(20, 18, 3, 3, 'gold', 2); b.stroke([[20, 40, 1], [26, 46, 1]], 'white'); }, { foot: [20, 46] }); addAssets([kite]); Plan.write(roomsOf()[0], [{ art: 'Kite', x: 80 }], 'Kite'); if (!roomsOf()[0].objects.some(o => o.src === kite.id)) throw Error('no kite'); });
    for (const [, w] of guide.matchAll(/node tools\/picksel\.cjs (\w+)/g)) assert(['fetch', 'tell', 'look', 'catalog', 'run', 'check', 'give'].includes(w), w);
    // The street game, from the first word to the football pitch, on a phone
    await P.run(() => { project = STARTERS.hood[2](); doc = project.assets[0]; setupDoc(); closeSheet(); }); const G = await P.play(), walk = async (...p) => { const r = await G.walk(p); assert.equal(r.steps, p.length + '/' + p.length, JSON.stringify(r)); return r; };
    let r = await walk({ x: 15.6 }, { x: 43.7 }, { x: 74.7, use: 1 }); assert.equal(r.vars['ريال'], 2); let said = (await G.talk()).pop(); assert.equal(said[0], 'العم سعيد'); assert.equal(said.length, 6, 'four answers'); assert.match((await G.state()).says[2], /1 ريال/);
    r = await G.pick(0); assert.deepEqual([r.vars['ريال'], r.vars['شيبس']], [1, 1], 'an answer has its price'); await walk({ x: 74.7, use: 1 }); await G.talk(); r = await G.pick(1); assert.equal(r.vars['ريال'], undefined);
    await walk({ x: 74.7, use: 1 }); await G.talk(); r = await G.pick(2); assert(r.says && !r.vars['خبز'], 'without money there is no bread'); assert.match(r.says[4], /not enough/); r = await G.pick(3); assert.equal(r.says, null);
    await walk({ x: 52.5, y: 17.25 }, { x: 47.5, y: 13 }, { x: 47.5, y: 8 }, { x: 53, y: 8 }); await G.walk([{ x: 63, fall: 1 }], { max: 200 }); await walk({ x: 74.7, y: 21, use: 1 }); await G.talk(); r = await G.pick(2); assert.equal(r.vars['خبز'], 1, JSON.stringify(r));
    for (const x of [68, 41.2, 35, 30]) { await walk({ x, use: 1 }); await G.talk(); await G.hold('', 30); await G.talk(); } r = await G.state(); assert.equal(r.vars['الشباب الجاهزين'], 4, JSON.stringify(r));
    await walk({ x: 99, use: 1 }); await G.talk(); await G.hold('', 100); r = await G.state(); assert.equal(r.room, 'الليل'); await G.talk(); r = await walk({ x: 232 }); assert.equal(r.hearts, 3, 'a careful driver loses no heart'); await G.hold('', 60); r = await G.state(); assert.equal(r.end, 'won');
    const c = await P.check(); assert.deepEqual(c.notes, []); assert(c.ends.length === 1 && c.ends[0].startsWith('yes'), JSON.stringify(c)); assert.deepEqual(P.errors, []);
    console.log('Built, looked at, saved, opened and played by script: a street game from the first word to the goal in ' + r.time + 's');
  } finally { await P.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
