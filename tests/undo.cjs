// Every kind of edit can be undone and redone exactly, whatever is on screen, also after closing the app. Run: node tests/undo.cjs [seed]
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { phone, ESSENCE } = require('./phone.cjs');

(async () => {
  const seed = +process.argv[2] || 7, t = await phone('iphone15'), { p } = t;
  const setup = async () => { await p.evaluate(ESSENCE); await p.evaluate(fs.readFileSync(path.join(__dirname, 'edits.js'), 'utf8')); await p.evaluate(() => {
    const whole = essence; window.essence = () => JSON.stringify(whole()); window.differs = (a, b) => differ(JSON.parse(a), JSON.parse(b)).join(' · '); toast = () => {}; openPlay = async () => {};
  }); };
  try {
    await p.evaluate(async () => { await openStarter('side'); closePlay(); closeSheet(); }); await setup();
    const r = await p.evaluate(async seed => {
      const { edits: EDITS, rnd, pick } = EDITS_OF(seed);
      const states = [[H.cur, essence(), 'start']], used = {}, names = Object.keys(EDITS); let n = 0;
      const order = [...names]; for (let i = order.length - 1; i > 0; i--) { const j = rnd(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
      // a stroke can miss: whatever changed nothing so far is tried again
      const rest = () => names.filter(k => !used[k]); while (n < 100 || (n < 200 && rest().length)) { const k = n < order.length ? order[n] : pick(n < 100 ? names : rest()); n++; lastEdit = null; const before = H.cur; try { await EDITS[k](); } catch (e) { return { broke: k + ': ' + e.stack }; } commitFloat(); sel = null; if (H.cur !== before) { states.push([H.cur, essence(), k]); used[k] = (used[k] || 0) + 1; } else if (essence() !== states.at(-1)[1]) return { broke: k + ' changed something without a step: ' + differs(states.at(-1)[1], essence()) }; }
      const back = async () => { for (let i = states.length - 1; i > 0; i--) { while (H.cur !== states[i - 1][0] && canUndo()) { const a = H.cur; undo(); if (H.cur === a) return `undo stopped at ${states[i][2]}`; } const d = differs(states[i - 1][1], essence()); if (d) return `undo of ${states[i][2]} (step ${i}): ${d}`; } return ''; };
      const forth = async () => { for (let i = 1; i < states.length; i++) { while (H.cur !== states[i][0] && canRedo()) redo(); const d = differs(states[i][1], essence()); if (d) return `redo of ${states[i][2]} (step ${i}): ${d}`; } return ''; };
      const out = { steps: states.length - 1, never: names.filter(k => !used[k]), back1: await back(), forth: await forth() }; if (out.back1 || out.forth) return out;
      await saveNow(); await saveHistory(); sessionStorage.setItem('states', JSON.stringify([states[0], states[Math.floor(states.length / 2)], states.at(-1)])); return out;
    }, seed);
    assert(!r.broke, r.broke); assert.equal(r.back1, ''); assert.equal(r.forth, ''); assert.deepEqual(r.never, [], 'these edits never made a step');
    await p.reload(); await p.waitForFunction(() => typeof doc !== 'undefined' && doc); await setup();
    const again = await p.evaluate(async () => { closeSheet(); const st = JSON.parse(sessionStorage.getItem('states')), out = []; for (const i of [2, 1, 0, 1, 2]) { jumpTo(st[i][0]); out.push(differs(st[i][1], essence())); } return out; });
    assert.deepEqual(again, ['', '', '', '', ''], 'the same after closing and opening the app'); assert.deepEqual(t.errors, []);
    // Taking pictures back while they play: the film stops, on a picture that is there.
    const film = await p.evaluate(async () => {
      const rest = ms => new Promise(r => setTimeout(r, ms)), a = mkAsset(8, 8, 'Film'); addAssets([a]); switchAsset(a.id); for (let i = 0; i < 4; i++) structural(() => { doc.frames.push({ dur: 25 }); for (const l of doc.layers) l.cels.push(null); }, 'Frame ' + i);
      startPlay(); const ran = playing; for (let i = 0; i < 40 && cur.frame < 4; i++) await rest(8); const at = cur.frame; for (let i = 0; i < 4; i++) undo(); const now = [cur.frame < doc.frames.length, doc.frames.length]; await rest(150); return { ran, at, now, playing, ok: !!doc.frames[cur.frame] && !!doc.layers[cur.layer] };
    });
    assert.deepEqual(film, { ran: true, at: 4, now: [true, 1], playing: false, ok: true }); assert.deepEqual(t.errors, [], 'undo while it plays');
    // Colors and light change while you look. A tap beside the box keeps what you see, as a step; Cancel puts it back.
    const beside = await p.evaluate(async () => {
      const rest = ms => new Promise(r => setTimeout(r, ms)), out = []; doc.layers[0].cels[0] = new Uint32Array(64).fill(0xff3060c0); S.fg = 0xff3060c0; cur.layer = cur.frame = 0; dirty();
      const slide = v => { const r = document.querySelector('#dlgBox input[type=range]'); r.value = v; r.dispatchEvent(new Event('input')); }, say = l => [...document.querySelectorAll('#dlgBox button')].find(b => b.textContent === l).click();
      for (const [open, value] of [[() => { adjustDialog(); }, () => cel()[0]], [() => { moodEditor(newMood('Night')); }, () => project.moods.at(-1).adj.hue]]) for (const end of ['beside', 'Cancel']) {
        open(); await rest(20); const at = H.cur, was = value(); slide(90); await rest(40); const seen = value(); end === 'beside' ? $('dlg').click() : say(end); await rest(20); const kept = value(), steps = H.cur !== at; if (steps) undo(); out.push([end, seen !== was, kept === seen, kept === was, steps, value() === was]);
      }
      // a color of the palette, changed everywhere: what one sees is the picture as it would be
      project.palette[0] = 0xff3060c0; for (const end of ['beside', 'another page', 'Cancel']) {
        openSheet('color', 'Color', colorSheet); startSwatchEdit(0); await rest(20); const at = H.cur, value = () => shown(cel()[0]) >>> 0, was = value(), code = document.querySelector('#sheet [aria-label="Color code"]'); code.value = '#12a0ff'; code.dispatchEvent(new Event('input')); const seen = value();
        if (end === 'beside') $('scrim').click(); else if (end === 'another page') openSheet('layers', 'Layers', layersSheet); else { [...document.querySelectorAll('#sheet button')].find(b => b.textContent === end).click(); closeSheet(); } await rest(20); const kept = value(), steps = H.cur !== at; setFG(0xff00ff00); const mine = value() === kept; if (steps) undo(); out.push([end, seen !== was, kept === seen, kept === was, steps, value() === was && mine]); closeSheet();
      } return out;
    });
    assert.deepEqual(beside, [['beside', true, true, false, true, true], ['Cancel', true, false, true, false, true], ['beside', true, true, false, true, true], ['Cancel', true, false, true, false, true], ['beside', true, true, false, true, true], ['another page', true, true, false, true, true], ['Cancel', true, false, true, false, true]], 'boxes that show colors at once'); assert.deepEqual(t.errors, []);
    console.log(`${r.steps} edits of every kind, undone and redone exactly, also after a reload; a playing film and live color boxes too`);
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
