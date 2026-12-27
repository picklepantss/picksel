// Every control on every sheet, dialog and in the paused game answers to a fingertip, and nothing on a page moves once it is open. Run: node tests/sheets.cjs [device …]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');
const only = process.argv.slice(2), PAGES = {
  hub: () => openHub(), check: () => openCheck(), game: () => openGame(), room: () => openRoomSet(roomsOf()[0]), sounds: () => openSounds(), share: () => openShare(), 'new thing': () => newThing(), files: () => openSheet('file', 'Picksel', fileSheet), color: () => openSheet('color', 'Color', colorSheet), layers: () => $('bLayers').click(), more: () => $('bMore').click(),
  animations: () => { const a = buildPart('hero'); addAssets([a]); a.tags = a.tags.slice(0, 2); openMoves(a); }, movement: () => { const a = project.assets.at(-1); openMove(a, movesFor(a, paramsOf(a), true).at(-1)); }, 'own movement': () => { const a = project.assets.at(-1); openMove(a, movesFor(a, paramsOf(a), true)[1]); }, 'some pictures': async () => { const a = project.assets.at(-1); openMove(a, movesFor(a, paramsOf(a), true)[1]); [...document.querySelectorAll('#sheet button')].at(-1).click(); },
  doorway: () => { const c = new Uint32Array(64 * 64).fill(0xff72a6e4), a = mkAsset(64, 64, 'House'); for (let y = 40; y < 64; y++) c.fill(0xff393e73, y * 64 + 26, y * 64 + 38); a.layers[0].cels[0] = c; addAssets([a]); setRole(a, null, null, 'door'); openBehavior(a); [...document.querySelectorAll('#sheet .gWhat')].find(b => /doorway/.test(b.textContent)).click(); if (sheetName !== 'area') throw Error('no page for the doorway'); },
  sound: () => openSound(newSound('Zap', Synth.PRESETS.Shoot).id),
  rule: () => { const a = buildPart('villager'), c = counters()[0].id; addAssets([a]); a.rules = [{ on: { e: 'use' }, if: [{ c: 'var', v: c, op: '>=', n: 2 }], do: [{ a: 'say', t: 'x' }, { a: 'ask', t: 'q', o: [{ t: 'Yes', do: [] }, { t: 'No', do: [] }] }, { a: 'add', v: c, n: 1 }, { a: 'go', r: roomsOf()[0].id }, { a: 'snd', i: '!Coin' }], el: [{ a: 'win' }] }]; openBehavior(a); openRule(spriteRules(a), 0); },
};
const small = async (p, where, box, wrong) => { // the area that really answers, at every place one can scroll to
  let n = 0; for (let k = 0; k < 14; k++) {
    const got = await p.evaluate(box => {
      const root = document.querySelector(box), sheet = $('sheetBody').getBoundingClientRect(), dlg = $('dlgBox').getBoundingClientRect(), acts = $('dlgBox').querySelector('.acts'), out = [];
      for (const el of root ? root.querySelectorAll('button, select, input:not([type=file]), textarea, [role=switch]') : []) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue; const x = r.left + r.width / 2, y = r.top + r.height / 2, bar = el.parentElement.getBoundingClientRect(), L = el.closest('label');
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight || (el.closest('#sheetBody') && (r.top < sheet.top || r.bottom > sheet.bottom)) || (el.closest('#dlgBox') && (r.top < dlg.top || r.bottom > (acts && !acts.contains(el) ? Math.min(dlg.bottom, acts.getBoundingClientRect().top) : dlg.bottom))) || r.left < bar.left - 4 || r.right > bar.right + 4 || r.right > innerWidth || r.left < 0) continue; // partly scrolled away
        const hit = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && (q === el || el.contains(q) || (L && L.contains(q))); }; if (!hit(x, y)) continue; const run = (dx, dy) => { let n = 0; while (n < 24 && hit(x + dx * (n + 1), y + dy * (n + 1))) n++; return n; };
        const w = run(-1, 0) + run(1, 0) + 1, h = run(0, -1) + run(0, 1) + 1; if (r.top < 2 || r.bottom > innerHeight - 2) continue; out.push([el.getAttribute('aria-label') || el.title || (el.textContent || el.placeholder || el.type).trim().slice(0, 24), w, h]);
      } return out;
    }, box);
    n += got.length; for (const [name, w, h] of got) if (w < 43 || h < 42) wrong.set(where + ': ' + name, w + '×' + h); if (box !== '#sheet' && box !== '#dlgBox') break;
    if (!await p.evaluate(box => { const b = box === '#sheet' ? $('sheetBody') : $('dlgBox'), a = b.scrollTop; b.scrollTop += b.clientHeight * (box === '#sheet' ? .75 : .4); return b.scrollTop > a + 2; }, box)) break; await p.waitForTimeout(20);
  } return n;
};
const spots = p => p.evaluate(() => Object.fromEntries([...$('sheetBody').querySelectorAll('button, select, input, .item')].map(e => [(e.getAttribute('aria-label') || e.textContent).slice(0, 40), Math.round(e.getBoundingClientRect().top - $('sheet').getBoundingClientRect().top)])));
const ragged = p => p.evaluate(() => [...document.querySelectorAll('.seg')].filter(s => s.offsetWidth && getComputedStyle(s).flexDirection === 'row').flatMap(s => { const k = [...s.children].map(e => e.getBoundingClientRect()); return new Set(k.map(r => Math.round(r.top))).size > 1 && k.some(r => Math.abs(r.width - k[0].width) > 1) ? [s.innerText.replace(/\s*\n\s*/g, ' | ')] : []; }));
async function sweep(name) {
  const t = await phone(name), { p, wait } = t, wrong = new Map(), moved = [], rough = []; let n = 0; // rough: choices on several lines that do not stand in columns
  try {
    await p.evaluate(async () => { await openStarter('side'); closePlay(); }); await wait(200); await p.evaluate(() => { const run = DB.run; DB.run = async function (...a) { await new Promise(r => setTimeout(r, 200)); return run.apply(this, a); }; }); // a phone with slow storage
    for (const k in PAGES) { await p.evaluate(() => closeSheet()); await wait(40); await p.evaluate(new Function('return (' + PAGES[k] + ')()')); const at = await spots(p); if (k === 'check') await p.waitForFunction(() => checked.done && !document.querySelector('.gSpin')); await wait(280); const is = await spots(p); for (const l in at) if (is[l] != null && Math.abs(is[l] - at[l]) > 1) moved.push(`${k}: ${l} ${at[l]} → ${is[l]}`); rough.push(...await ragged(p)); const m = await small(p, k, '#sheet', wrong); assert(m, 'nothing on ' + k); n += m; }
    for (const part of ['hero', 'coin', 'slime', 'door', 'platform', 'gate', 'lever', 'spikes', 'trophy', 'spring', 'flag', 'zone', 'tree']) { await p.evaluate(part => { closeSheet(); const a = buildPart(part); addAssets([a]); openBehavior(a); }, part); await wait(280); rough.push(...await ragged(p)); n += await small(p, part, '#sheet', wrong); }
    await p.evaluate(() => { closeSheet(); openSong(songsOf()[0].id); }); await wait(300); n += await small(p, 'tune', '#tune', wrong); await p.evaluate(() => closeTune());
    for (const [k, f] of [['new room', 'newRoomDialog()'], ['draw a thing', 'drawThing()'], ['new counter', 'newCounter()'], ['words', "writeWords({ s: 'a\\nb' })"], ['canvas', "switchAsset(project.assets.find(a => a.name === 'Hero').id); resizeCanvas()"]]) { await p.evaluate(f => { closeSheet(); (0, eval)(f); }, f); await wait(220); rough.push(...await ragged(p)); const m = await small(p, k, '#dlgBox', wrong); assert(m, 'nothing in ' + k); n += m; await p.evaluate(() => $('dlg').click()); await wait(60); }
    await p.evaluate(() => { switchAsset(roomsOf()[0].id); openPlay(); }); await wait(500); await p.evaluate(() => { if (run.api.mode === 'title') run.api.restart(); run.api.pause(true); }); await wait(300); for (const box of ['#pkGame', '#pkEdit']) n += await small(p, 'paused', box, wrong);
    assert.deepEqual([...wrong].map(q => q.join(' ')), [], name); assert.deepEqual(moved, [], name + ': moved after the page had opened'); assert.deepEqual(rough, [], name + ': choices in uneven rows'); assert.deepEqual(t.errors, []); return n;
  } finally { await t.browser.close(); }
}
Promise.all((only.length ? only : ['iphone15', 'se', 'seLandscape']).map(sweep)).then(n => console.log(`${n.reduce((a, b) => a + b, 0)} controls on sheets, dialogs and in the paused game are big enough for a fingertip, and stay where they are`)).catch(e => { console.error(e); process.exit(1); });
