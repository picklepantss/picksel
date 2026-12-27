// One project on two phones and at Claude's: whatever is drawn arrives, nothing is lost, also when the network fails or an app is closed in the middle. Run: node tests/shared.cjs [seed]
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { phone, ESSENCE } = require('./phone.cjs');

/* The storage of a page in Claude, in memory: the same calls, answers that take a while, and failures when they are asked for. */
function cloud(rnd = Math.random) {
  const all = new Map(), pages = new Set(), C = { all, log: [], fail: 0, off: new Set(), slow: 0 };
  const under = c => [...all].filter(([p]) => p.startsWith(c + '/') && !p.slice(c.length + 1).includes('/')).map(([p, s]) => [p.slice(c.length + 1), s]), news = p => { const c = p.slice(0, p.lastIndexOf('/')); for (const t of pages) if (!C.off.has(t)) t.p.evaluate(c => window.cloudNews && cloudNews(c), c).catch(() => {}); };
  C.docs = under; C.set = (p, v) => { const s = JSON.stringify(v); assert(s.length < 262144, p + ' is too large'); assert.equal(p.split('/').length % 2, 0, p); for (const q of p.split('/')) assert(/^[\w.~:@+-]{1,200}$/.test(q), q); all.set(p, s); news(p); }; C.del = p => { if (all.delete(p)) news(p); };
  C.join = async t => {
    pages.add(t); await t.ctx.exposeFunction('cloudOp', async (op, p, s) => {
      if (C.slow) await new Promise(f => setTimeout(f, rnd() * C.slow)); if (C.off.has(t) || rnd() < C.fail / 2) throw Error('unavailable'); let out = null;
      if (op === 'get') out = all.get(p) || null; else if (op === 'all') out = JSON.stringify(under(p)); else if (op === 'set') { C.log.push(p); C.set(p, JSON.parse(s)); } else C.del(p); if (rnd() < C.fail / 2) throw Error('unavailable'); return out; // sometimes it was done, but nobody hears of it
    }); await t.ctx.addInitScript(CLOUD); };
  return C;
}
const CLOUD = () => {
  const ice = v => { if (v && typeof v === 'object') { Object.values(v).forEach(ice); Object.freeze(v); } return v; }, snap = (id, s) => ({ id, exists: s != null, data: () => s == null ? undefined : ice(JSON.parse(s)), metadata: { fromCache: false, hasPendingWrites: false } }), hear = [], fails = p => p.catch(e => { throw { code: 'unavailable', message: e.message }; });
  const look = async w => { const l = JSON.parse(await cloudOp('all', w.c)); if (hear.includes(w)) w.next({ docs: l.map(([id, s]) => snap(id, s)), metadata: { fromCache: false, hasPendingWrites: false } }); }, soon = w => look(w).catch(() => setTimeout(() => soon(w), 200));
  window.cloudNews = c => hear.filter(w => w.c === c).forEach(soon); window.asked = [];
  const doc = p => ({ get: () => fails(cloudOp('get', p)).then(s => snap(p.split('/').at(-1), s)), set: v => fails(cloudOp('set', p, JSON.stringify(v))), delete: () => fails(cloudOp('del', p)) });
  const db = { doc, collection: c => ({ onSnapshot(next) { const w = { c, next }; hear.push(w); soon(w); return () => hear.splice(hear.indexOf(w), 1); } }) }, comments = { canSendToClaude: async () => 'available', anchorFor: async el => ({ path: el.tagName, x: 0, y: 0 }), sendToClaude: async q => { asked.push(q); return { threadId: 't', commentId: 'c' }; } };
  window.claude = Object.freeze({ use: async n => n === 'db' ? db : n === 'comments' ? comments : null });
};
const TOOLS = () => { // runs in the app
  const whole = essence; window.plain_ = () => { const d = whole(); d.activeMood = null; delete d.with; delete d.created; for (const a of d.assets) delete a.ref; return JSON.stringify(d); }; window.differs = (a, b) => differ(JSON.parse(a), JSON.parse(b)).join(' · '); toast = t => { (window.said = window.said || []).push(t); }; openPlay = async () => {};
  window.state_ = () => { commitFloat(); gameOf(); soundsOf(); songsOf(); return structuredClone(serialize()); };
  window.quiet_ = async () => { while (Shared.busy) await Shared.busy; if (saveT) await saveNow(); await Shared.sync(); for (let i = 0; i < 200; i++) { if (Shared.busy) await Shared.busy; else if (Shared.st.state === 'ok' && !saveT) return true; else { if (saveT) await saveNow(); await Shared.sync(); } await new Promise(f => setTimeout(f, 20)); } return Shared.st; };
};
const dress = async t => { await t.p.waitForFunction(() => typeof doc !== 'undefined' && !!doc && Shared.known); await t.p.evaluate(ESSENCE); await t.p.evaluate(fs.readFileSync(path.join(__dirname, 'edits.js'), 'utf8')); await t.p.evaluate(TOOLS); };
module.exports = { cloud, CLOUD, dress };

if (require.main === module) (async () => {
  const seed = +process.argv[2] || 3, sky = cloud(), [A, B, C] = await Promise.all([phone('iphone15'), phone('se'), phone('iphone15')]); // C is where Claude works: it only ever writes changes
  try {
    for (const t of [A, B, C]) { await sky.join(t); await t.p.reload(); await dress(t); }
    const on = (t, fn, arg) => t.p.evaluate(fn, arg), head = () => JSON.parse(sky.all.get('projects/' + pid)), quiet = async (...l) => { for (let i = 0; i < 3; i++) for (const t of l) assert.equal(await on(t, () => quiet_()), true); }, same = async (what, ...l) => { const [a, ...rest] = await Promise.all(l.map(t => on(t, () => plain_()))); for (const b of rest) assert.equal(await on(A, ([a, b]) => differs(a, b), [a, b]), '', what); };
    // What Claude does: gets the project, works on it, leaves what is different. It has only what is stored.
    const docs = () => [...sky.all].map(([p, s]) => [p, JSON.parse(s)]), visit = () => on(C, async ([d, pid]) => { const r = await Shared.visit(d, pid); window.was_ = state_(); return r; }, [docs(), pid]), leave = async note => { for (const [p, v] of await on(C, async note => Shared.changeDocs(project.id, was_, state_(), note), note)) sky.set(p, v); };

    // Shared: everything arrives, and then only what changes
    const pid = await on(A, async () => { closeSheet(); await openStarter('side'); closePlay(); closeSheet(); await saveNow(); Shared.share(); await quiet_(); return project.id; }); assert.equal(Object.keys(head().things).length, await on(A, () => project.assets.length + 1)); const first = sky.log.length;
    await on(A, async () => { const a = spritesWith('player')[0]; switchAsset(a.id); structural(() => { cel(0, 0)[5] = fromHex('#123456'); }, 'Dot'); await quiet_(); }); assert.equal(sky.log.length - first, 2, 'one thing and the line that points to it: ' + sky.log.slice(first));
    await visit(); await same('Claude sees what is on the phone', A, C);

    // Claude changes something while the phone goes on
    await on(C, () => { const a = spritesWith('pickup')[0]; assetEdit(a, () => { a.name = 'From Claude'; }, 'Name'); addAssets([buildPart('slime')]); }); await leave('A slime, and a better name'); await on(A, () => { structural(() => { cel(0, 0)[6] = fromHex('#654321'); }, 'Dot'); }); await quiet(A);
    assert.deepEqual(await on(A, () => [hn(H.cur).label, project.assets.some(a => a.name === 'From Claude'), hex(spritesWith('player')[0].layers[0].cels[0][6]), project.with.log[0].text, project.with.took.length]), ['Claude: A slime, and a better name', true, '#654321', 'A slime, and a better name', 0]); assert.equal(sky.docs('changes').length, 0, 'what was taken in is cleared away'); await visit(); await same('Both have both', A, C);
    // Taken back: it stays taken back, and Claude sees that
    await on(A, async () => { undo(); await saveNow(); }); await quiet(A); await visit(); assert.equal(await on(C, () => project.assets.some(a => a.name === 'From Claude')), false); await on(A, async () => { redo(); await saveNow(); }); await quiet(A);

    // Another phone: opened from the list, then both draw
    await on(B, pid => Shared.open(pid), pid); await B.p.waitForFunction(pid => project.id === pid, pid); await quiet(B); await same('Opened on another phone', A, B);
    await on(A, () => { gameEdit(g => { g.vars.push({ id: nid(), name: 'Mine', start: 0 }); }, 'Counter'); assetEdit(startRoom(), () => { startRoom().name = 'Start of A'; }, 'Name'); }); await on(B, () => { gameEdit(g => { g.vars.push({ id: nid(), name: 'Yours', start: 0 }); }, 'Counter'); addAssets([mkAsset(8, 8, 'From B')]); }); await quiet(A, B); await same('Both phones', A, B); assert.deepEqual(await on(A, () => [project.game.vars.filter(v => /Mine|Yours/.test(v.name)).length, project.assets.some(a => a.name === 'From B'), startRoom().name]), [2, true, 'Start of A']);

    // The end of it: nothing is left there, everything stays here
    const before = await on(A, () => plain_()); await on(A, () => Shared.end()); await quiet(B).catch(() => {}); assert.deepEqual([...sky.all.keys()], ['projects/' + pid]); assert.equal(await on(B, () => !!project.with), false); assert.equal(await on(A, b => differs(b, plain_()), before), '');
    await on(A, async () => { Shared.share(); await quiet_(); }); await visit(); await same('Shared again', A, C); for (const t of [A, B, C]) assert.deepEqual(t.errors, []);

    // By chance: all three do a few of everything at once, the network fails, phones go offline and are switched off in the middle of a sentence
    let r_ = seed * 7919; const rnd = n => { r_ = Math.imul(r_ ^ r_ >>> 15, 2246822519) + 0x9e3779b9 | 0; const v = (r_ ^ r_ >>> 13) >>> 0; return n ? v % n : v / 4294967296; }, marks = [], count = { edits: 0, left: 0, killed: 0, off: 0 }, story = [], name = t => t === A ? 'A' : t === B ? 'B' : 'Claude';
    await on(B, async () => { Shared.share(); await quiet_(); }); await quiet(A, B); await same('The one that had it before joins again', A, B);
    const work = async (t, n) => { const did = await on(t, async ([seed, n]) => { const { edits, pick } = EDITS_OF(seed), did = []; for (let i = 0; i < n; i++) { const k = pick(Object.keys(edits)); lastEdit = null; try { await Promise.race([edits[k](), new Promise((_, no) => setTimeout(() => no(Error('it never ended')), 9000))]); } catch (e) { return ['BROKE ' + k + ': ' + e.stack]; } did.push(k); } commitFloat(); closeSheet(); return did; }, [rnd(1e9), n]); assert(!/BROKE/.test(did[0]), did[0] + story.join('\n')); count.edits += n; story.push(name(t) + ' ' + did.join(' ')); };
    const mark = async t => { const m = name(t) + marks.length; await on(t, m => gameEdit(g => { g.vars.push({ id: nid(), name: m, start: 0 }); }, 'Mark'), m); return m; }, saved = async (t, m) => { if (await on(t, () => saveNow())) marks.push(m); }, sound = async t => { const d = await on(t, () => { try { return sound_(state_()); } catch (e) { return e.stack; } }); assert.equal(d, '', name(t) + ' ' + story.join('\n')); };
    let open = null; sky.fail = .16; sky.slow = 30; const until = Date.now() + (+process.env.LONG || 22000);
    while (Date.now() < until) {
      const t = rnd(2) ? A : B, what = rnd(12);
      if (what < 4) { await work(t, 1 + rnd(4)); await saved(t, await mark(t)); } else if (what < 6) await on(t, async () => { await Shared.sync(); }); else if (what === 6) { await visit(); open = []; story.push('Claude comes'); }
      else if (what < 9) { if (open) { await work(C, 1 + rnd(3)); open.push(await mark(C)); } } else if (what === 9) { if (open && open.length) { await leave('Something ' + count.left++); marks.push(...open); open = null; story.push('Claude leaves it'); } }
      else if (what === 10) { count.off++; if (sky.off.has(t)) { sky.off.delete(t); await on(t, () => { cloudNews('projects'); cloudNews('changes'); }); } else sky.off.add(t); story.push(name(t) + (sky.off.has(t) ? ' is offline' : ' is back')); }
      else { count.killed++; story.push(name(t) + ' is switched off'); await on(t, () => { DB.put = DB.putHist = () => new Promise(() => {}); }); await t.p.reload(); if (sky.off.has(t)) sky.off.delete(t); await dress(t); assert.equal(await on(t, () => project.id), pid); }
      if (!rnd(3)) await sound(t);
    }
    sky.fail = 0; sky.slow = 0; sky.off.clear(); for (const t of [A, B]) await on(t, () => { cloudNews('projects'); cloudNews('changes'); }); await quiet(A, B, A, B); for (const t of [A, B]) await sound(t); await same('In the end both phones have the same\n' + story.join('\n'), A, B); await visit(); await same('And Claude too', A, C);
    const have = await on(A, () => project.game.vars.map(v => v.name)), lost = marks.filter(m => !have.includes(m)); assert.deepEqual(lost, [], 'Lost\n' + story.join('\n')); assert.equal(sky.docs('changes').length, 0); for (const t of [A, B, C]) assert.deepEqual(t.errors, []);
    // A quarter of an hour later what broken attempts have left behind is cleared away: then there is what the line points to, and what the next one will clear away
    for (const t of [A, B]) await on(t, () => { const real = Date.now; Date.now = () => real() + 1.2e6; }); for (const t of [A, B, A, B]) { await mark(t); await quiet(t); }
    const H_ = head(), used = new Set([...Object.values(H_.things).map(q => q.slice(1)), ...H_.drop].flatMap(q => Array.from({ length: q[1] }, (_, i) => q[0] + '.' + i))), stored = sky.docs(`projects/${pid}/things`).map(q => q[0]), over = stored.filter(n => !used.has(n)); assert.deepEqual([...used].filter(n => !stored.includes(n)), [], 'everything the line points to is there'); assert.deepEqual(over, [], over.length + ' left over');
    console.log(`Two phones and Claude: ${marks.length} marks in ${count.edits} edits, ${count.left} times something from Claude, ${count.killed} times switched off, ${count.off} times on or off the network, and everything is there, in ${stored.length} documents`);
  } finally { await Promise.all([A, B, C].map(t => t.browser.close())); }
})().catch(e => { console.error(e); process.exit(1); });
