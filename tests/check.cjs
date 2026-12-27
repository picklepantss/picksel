// While you build: what the player cannot get to, and whether the game can be won. By touch. Run: node tests/check.cjs [device] [--shots dir]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const dev = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'iphone15', k = process.argv.indexOf('--shots'), dir = k > 0 ? process.argv[k + 1] : null;
  const t = await phone(dev), { p, wait, tap, drag } = t; let n = 0; const shot = async name => { if (dir) await p.screenshot({ path: `${dir}/ch-${dev}-${String(++n).padStart(2, '0')}-${name}.png` }); };
  try {
    const mid = async l => { l = l.first(); await l.waitFor({ state: 'visible', timeout: 2500 }); await l.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' })); await wait(60); const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const press = async (sel, ms = 200) => { await tap(...await mid(typeof sel === 'string' ? p.locator(sel) : sel)); await wait(ms); }, say = (s, ms) => press(p.locator('button:visible').filter({ hasText: s }), ms);
    const cell = async (x, y) => { await t.see(x * 16, y * 16); return t.at(x * 16, y * 16); }, told = async s => { await p.waitForFunction(s => document.querySelector('#toast').textContent === s && !reach.busy, s, { timeout: 9000 }).catch(async () => { throw Error(`expected “${s}”, it says “${await p.evaluate(() => $('toast').textContent)}”`); }); };
    const check = async () => { await press('#docName', 350); await press(p.locator('#sheet .gNav', { hasText: 'Check the game' }), 150); await p.waitForFunction(() => checked.done && !document.querySelector('.gSpin'), null, { timeout: 15000 }); await wait(150); return p.evaluate(() => ({ top: $('sheetBody').querySelector('.gTop b').textContent, why: $('sheetBody').querySelector('.gTop small').textContent, rows: [...$('sheetBody').querySelectorAll('.gNav b')].map(b => b.textContent) })); };

    // a small room of my own, somebody in it, and a coin much too high
    await say('My own room', 300); await press('#dlgBox .btn.pri', 500); const floor = await p.evaluate(() => [...Array(doc.rows).keys()].find(y => doc.tiles[y * doc.cols] >= 0)); await press('#tools [title^="Objects"]', 250);
    const add = async (name, x, y) => { await press('#swatches [aria-label="New thing"]', 300); await press(`[aria-label="Add ${name}"]`, 100); await p.waitForFunction(() => !sheetName && stampSource); await wait(200); const n = await p.evaluate(() => doc.objects.length); await tap(...await cell(x, y)); await p.waitForFunction(n => doc.objects.length === n + 1, n); await wait(100); };
    await add('Hero', 1.5, floor - 1); await press(p.locator('#opts button', { hasText: 'Reach' }), 100); await told('Everything is in reach'); await shot('reach');
    assert(await p.evaluate(f => { const c = reach.pic.c.getContext('2d').getImageData(0, 0, reach.pic.c.width, reach.pic.c.height).data, dark = (x, y) => c[(y * 2 * reach.pic.c.width + x * 2) * 4 + 3] > 0; return !dark(5, f - 1) && !dark(5, f - 3) && dark(5, f - 6) && !dark(5, f); }, floor), 'light where one can jump, shade above, and the ground is left alone');
    await add('Coin', 6.5, floor - 5.5); await told('Coin is out of reach'); await shot('coin'); assert.equal(await p.evaluate(() => reach.missing.length), 1);

    // a step brings it into reach
    await press('#tools [title^="Tiles"]'); await press(p.locator('#opts button', { hasText: 'Paint' }).first()); await cell(4.5, floor - 1.5); await drag([await t.at(3.5 * 16, (floor - 1.5) * 16), await t.at(5.5 * 16, (floor - 1.5) * 16)], { steps: 10 }); await told('Everything is in reach'); await shot('step');
    let r = await check(); await shot('won'); assert.deepEqual([r.top, r.why, r.rows], ['It can be won', 'Collect the Coin', []]);
    await press('#sheetClose', 300);

    // a trophy nobody gets to, a door that leads nowhere
    await press('#tools [title^="Objects"]', 200); await add('Trophy', 9.5, floor - 8); await add('Door', 10.5, floor - 1); r = await check(); await shot('stuck'); assert.equal(r.top, 'It cannot be won yet'); assert.match(r.why, /Reach the Trophy in .*out of reach/); assert(r.rows.includes('Door leads nowhere'), r.rows.join());
    await say('Show me', 500); await shot('shown'); const at = await p.evaluate(() => { const o = doc.objects.find(o => o.id === objSel), a = assetById(o.src); return { name: a.name, tool: S.tool, sheet: sheetName, x: o.x + a.w / 2, y: o.y + a.h / 2 }; }); assert.deepEqual([at.name, at.tool, at.sheet], ['Trophy', 'objects', '']);
    const from = await t.at(at.x, at.y), view = await p.evaluate(() => { const b = stage.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }); assert(from[0] > view[0] && from[0] < view[2] && from[1] > view[1] && from[1] < view[3], 'it is on the screen');
    r = await check(); await press(p.locator('#sheet .gNav', { hasText: 'Door leads nowhere' }), 500); await shot('door'); assert.deepEqual(await p.evaluate(() => [sheetName, assetById(doc.objects.find(o => o.id === objSel).src).name]), ['behavior', 'Door']); await press('#sheetClose', 300);
    await p.evaluate(() => { const o = doc.objects.find(o => assetById(o.src).name === 'Trophy'); objSel = o.id; objEdit(q => { q.y = doc.h - 16 * 3; }, 'Move'); }); r = await check(); assert.equal(r.top, 'It can be won'); await shot('fixed'); await press('#sheetClose', 300);
    // an ending made with a rule: it only counts when the rule can happen
    const rule = async (on, more = {}) => { await p.evaluate(([on, more]) => { for (const r of roomsOf()) r.objects = r.objects.filter(o => roleOf(assetById(o.src)).k !== 'goal'); const V = [{ id: 'cc', name: 'Coins', start: more.start || 0, show: 1 }]; project.assets.find(a => a.name === 'Coin').role.v = 'cc'; gameEdit(g => { g.vars = V; g.rules = [{ on, if: more.if || [], do: more.do || [{ a: 'win' }], el: more.el || [] }, ...(more.rules || [])]; }, 'Rule'); }, [on, more]); const r = await check(); await press('#sheetClose', 250); return r.top + ' · ' + r.why; };
    const count = n => ({ e: 'count', v: 'cc', n });
    assert.equal(await rule(count(1)), 'It can be won · When Coins reaches 1'); assert.match(await rule(count(9)), /^It cannot be won yet .*Needs 9 Coins, but only 1 can be found/); assert.match(await rule({ e: 'count', v: 'gone', n: 1 }), /^It cannot be won yet .*This rule waits for a counter that is gone/); assert.match(await rule(count(2), { start: 5 }), /^It cannot be won yet .*Coins starts at 5 already/);
    assert.match(await rule(count(9), { rules: [{ on: { e: 'timer', n: 1 }, do: [{ a: 'add', v: 'cc', n: 1 }] }] }), /^It can be won/, 'a rule that counts on can get there'); const asks = [{ c: 'var', v: 'cc', n: 9 }]; for (const q of [asks, [{ ...asks[0], op: '=' }]]) assert.match(await rule({ e: 'start' }, { if: q }), /^It cannot be won yet .*Needs 9 Coins/); assert.match(await rule({ e: 'start' }, { if: [{ ...asks[0], op: '<' }] }), /^It can be won/, 'less than nine: from the start'); assert.match(await rule({ e: 'start' }, { if: asks, do: [{ a: 'say', t: 'No' }], el: [{ a: 'win' }] }), /^It can be won/, '“otherwise” wins');
    assert.deepEqual(t.errors, []); console.log('Out of reach is shown while building; the check finds what stops a game and leads there');
  } catch (e) { await shot('stopped'); throw e; } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
