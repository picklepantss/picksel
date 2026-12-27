// A trader who wants two coins: a rule with a condition, a question, two answers, an "otherwise" and an order, made with a thumb and then played. Run: node tests/rules.cjs [device] [--shots dir]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const dev = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'iphone15', k = process.argv.indexOf('--shots'), dir = k > 0 ? process.argv[k + 1] : null;
  const t = await phone(dev), { p, wait, tap } = t; let n = 0; const shot = async name => { if (dir) await p.screenshot({ path: `${dir}/ru-${dev}-${String(++n).padStart(2, '0')}-${name}.png` }); };
  try {
    const mid = async l => { l = l.first(); await l.waitFor({ state: 'visible' }); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const press = async (sel, ms = 220) => { await tap(...await mid(typeof sel === 'string' ? p.locator(sel) : sel)); await wait(ms); }, say = (s, ms) => press(p.locator('button:visible').filter({ hasText: s }), ms), opt = async s => { const l = p.locator('.gOpt', { hasText: s }).first(); await l.waitFor({ state: 'visible' }); await l.evaluate(e => e.scrollIntoView({ block: 'center' })); await press(l, 300); };
    const cell = (x, y) => t.at(x * 16, y * 16);
    await say('My own room', 300); await press('#dlgBox .btn.pri', 500);
    const floor = await p.evaluate(() => [...Array(doc.rows).keys()].find(y => doc.tiles[y * doc.cols] >= 0)); await press('#tools [title^="Objects"]', 250);
    const add = async (name, spots) => { await press('#swatches [aria-label="New thing"]', 300); await press(`[aria-label="Add ${name}"]`, 100); await p.waitForFunction(() => !sheetName && stampSource); await wait(200); for (const [x, y] of spots) { await tap(...await cell(x, y)); await wait(120); } };
    await add('Hero', [[1.5, floor - 1]]); await add('Coin', [[7.5, floor - .6], [9.5, floor - .6]]); await add('Villager', [[4.5, floor - 1]]);
    await press('#swatches [aria-label="Select and move"]'); const v = await cell(4.5, floor - .7); for (let i = 0; i < 2 && !await p.evaluate(() => $('sheet').classList.contains('show')); i++) { await tap(...v); await wait(500); } assert.equal(await p.evaluate(() => sheetName), 'behavior'); await shot('villager');

    // When the player uses it, only if Coin is at least 2
    await say('Add a rule', 300); await opt('Player uses it'); await press(p.locator('#sheet .row button', { hasText: 'A counter' }), 250); await shot('condition'); await press(p.locator('#sheet .gStep.on .num [aria-label="More"]').last(), 200);
    const sh = p.locator('#sheet'), ruleNow = () => p.evaluate(() => { const o = doc.objects.at(-1), a = assetById(o.src); return (a.rules || o.r)[0]; });
    let r = await ruleNow(); assert.deepEqual([r.on.e, r.if[0].c, r.if[0].n], ['use', 'var', 2]);
    // ask: two answers, each with its own steps
    const doBox = () => sh.locator('.gSteps').first(), elBox = () => sh.locator('.gSteps').last();
    await press(doBox().locator('> button'), 300); await opt('Ask a question'); await press(doBox().locator('textarea'), 150); await p.keyboard.type('Two coins for wings?'); await shot('ask');
    const ans = i => sh.locator('.gAnswer').nth(i); await press(ans(0).locator('.gSteps > button'), 300); await opt('Give a power'); await press(ans(0).locator('.gSteps > button').last(), 300); await opt('Add or take away'); await shot('answer');
    await press(ans(0).locator('.seg button', { hasText: 'Take away' })); await press(ans(0).locator('.num input'), 200); await p.keyboard.type('2'); await p.keyboard.press('Enter'); await wait(200); assert.match(await ans(0).locator('.gStep.on .gHead').innerText(), /take 2 from coin/i, 'typing replaces the number, and the step says so');
    await press(ans(1).locator('.gSteps > button').last(), 300); await opt('Say something'); await press(ans(1).locator('textarea'), 150); await p.keyboard.type('As you wish.'); await wait(100); await shot('second');
    // otherwise
    await press(elBox().locator('> button').last(), 300); await opt('Say something'); await press(elBox().locator('textarea'), 150); await p.keyboard.type('Bring me two coins.'); await wait(100);
    // a sound before the question: added last, moved first
    await press(doBox().locator('> button').last(), 300); await opt('Play a sound'); await press(doBox().locator('> .gStep.on [aria-label="Earlier"]'), 250); await shot('order');
    r = await ruleNow(); assert.deepEqual(r.do.map(a => a.a), ['snd', 'ask']); assert.deepEqual(r.do[1].o.map(o => [o.t, o.do.map(a => [a.a, a.n ?? a.what ?? a.t])]), [['Yes', [['give', 'jumps'], ['add', -2]]], ['No', [['say', 'As you wish.']]]]); assert.deepEqual(r.el, [{ a: 'say', t: 'Bring me two coins.' }]);
    // every step of the way back and forth again
    const whole = JSON.stringify(r);
    await press('#sheetUndo', 200); assert.notEqual(JSON.stringify(await ruleNow()), whole); await press('#sheetBack', 300); await shot('card'); await press('#sheetClose', 300);

    // play it
    await press('#bGame', 700); if (await p.evaluate(() => run.api.mode === 'title')) { await tap(200, 300); await wait(600); }
    const pad = await p.evaluate(() => { const c = q => { const r = document.querySelector('#pkGame ' + q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }; return { stick: c('.pks'), jump: c('.pkb') }; }), st = pad.stick;
    const now = () => p.evaluate(() => { const w = run.api.world; return { x: w.hero.x / 16, near: w.near && w.near.id, say: w.say && { page: w.say.pages[w.say.p], opts: w.say.opts && w.say.opts.map(o => o.t), full: w.say.n >= w.say.pages[w.say.p].length }, coins: w.vars[0], jumps: w.abil.jumps }; });
    const walk = async (to, dir) => { await t.send('touchStart', [[st[0], st[1], 1]]); await t.send('touchMove', [[st[0] + 42 * dir, st[1], 1]]); for (let i = 0; i < 80; i++) { const q = await now(); if (dir > 0 ? q.x >= to : q.x <= to) break; await wait(25); } await t.send('touchEnd', []); await wait(120); };
    const talkTo = async () => { await press(p.locator('#pkGame .pkb.use, #pkGame .pkb').filter({ hasText: /Talk|Use/ }), 200); };
    await walk(3.6, 1); let q = await now(); assert(q.near, 'close to the villager a button appears'); await shot('near'); await talkTo(); await wait(700); q = await now(); assert(q.say && /^Hello/.test(q.say.page), 'its own words come first'); await tap(200, 300); await wait(700); q = await now(); assert(q.say && /Bring me/.test(q.say.page), 'not enough coins: ' + JSON.stringify(q)); await shot('otherwise'); await tap(200, 300); await wait(250); assert(!(await now()).say);
    await walk(9.2, 1); q = await now(); assert.equal(q.coins, 2); await walk(5, -1); await talkTo(); await wait(700); await tap(200, 300); await wait(800); q = await now(); assert.deepEqual(q.say && q.say.opts, ['Yes', 'No']); await shot('question');
    const boxes = await p.evaluate(() => run.api.answers), yes = boxes[0]; assert(boxes.every(b => b[3] >= 43.5), 'answers are large enough for a thumb: ' + boxes.map(b => b[3])); await tap(yes[0] + yes[2] / 2, yes[1] + yes[3] / 2); await wait(400); q = await now(); assert.deepEqual([q.jumps, q.coins, !!q.say], [2, 0, false], 'the trade: ' + JSON.stringify(q)); await shot('traded');
    assert.deepEqual(t.errors, []); console.log('A rule with a condition, a question, answers, an otherwise and an order, made by touch and played');
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
