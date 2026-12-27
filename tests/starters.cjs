// Every game we hand out can be finished. Run: node tests/starters.cjs [side|top|run]
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const t = await phone('iphone15'), { p } = t, log = process.argv.includes('--log'), only = process.argv.slice(2).find(a => a[0] !== '-'), done = [];
  try {
    await p.evaluate(fs.readFileSync(path.join(__dirname, 'bot.js'), 'utf8'));
    const play = (which, log) => p.evaluate(([which, log]) => {
      const M = 'Meadow', C = 'Cave', box = w => w.ents.find(e => e.k === 'block');
      const plans = {
        side: [{ room: M, x: 8.5 }, { x: 13.5, y: 9 }, { x: 15.4 }, { x: 25.4, y: 11, close: .5 }, { x: 21.5, y: 8, jump: 1 }, { x: 22.6, y: 8 }, { x: 27.5, y: 6, jump: 1 }, { x: 31.5, fall: 1, close: 1 }, { x: 36, y: 9 }, { x: 45.5, y: 12, use: 1 },
          { room: C, x: 9.4, y: 11 }, { x: 11.8, y: 11.5, close: .8, hold: (w, h) => h.ground && box(w).x > 11.2 * 16 }, { x: 22.9, y: 11, close: .7, hold: (w, h) => h.ground && h.y + h.h > 11.2 * 16 && box(w).x < 17.3 * 16 }, { x: 24.6, y: 13 }, { x: 29.5, y: 4, close: .8, reach: 0 }, { x: 32 }],
        top: [{ room: 'Village', x: 7.5, y: 11 }, { x: 11.4, y: 9 }, { x: 12.7, y: 7 }, { x: 17, y: 5.2 }, { x: 20.5, y: 4.5 }, { x: 13, y: 7 }, { x: 13, y: 10 }, { x: 15, y: 11.5 }, { x: 18, y: 13 }, { x: 20, y: 16 }, { x: 21.5, y: 18.4 }, { x: 14, y: 18.6 }, { x: 4.5, y: 18.4 }, { x: 5.5, y: 14 }, { x: 7.5, y: 12 }, { x: 8, y: 9 }, { x: 12.6, y: 8 }, { x: 12.6, y: 6.6, use: 1 }, { x: 13, y: 2 }, { x: 13, y: -2 },
          { room: 'Cellar', x: 11.5, y: 13.5 }, { x: 14.5, y: 11.5 }, { x: 17.6, y: 11.5 }, { x: 18.9, y: 10.9, use: 1 }, { x: 16.5, y: 11.5 }, { x: 14.5, y: 9 }, { x: 11, y: 7 }, { x: 11, y: 3.6 }], run: [{ room: 'Track', x: 119 }],
      };
      const was = [project, doc]; project = STARTERS[which][2](); try { return playThrough(buildPack({}), plans[which], { log }); } finally { [project, doc] = was; }
    }, [which, log]);
    for (const which of only ? [only] : ['side', 'top', 'run']) {
      const r = await play(which, log); if (log) { console.log(which, JSON.stringify({ ...r, notes: undefined })); r.notes.forEach(n => console.log('  ', n.join(' · '))); }
      assert.equal(r.end, 1, which + ' cannot be finished: ' + JSON.stringify(r)); done.push(`${which} in ${r.secs}s`);
    }
    // The check people run on their own games agrees, and has nothing to complain about.
    if (!only) for (const id of ['side', 'top', 'run']) {
      const r = await p.evaluate(async id => { project = STARTERS[id][2](); doc = project.assets[0]; setupDoc(); startCheck(); for (let i = 0; i < 400 && !checked.done; i++) await new Promise(f => setTimeout(f, 50)); const n = gameNotes(checked); return { done: checked.done, late: checked.late, ends: n.ends.map(e => [e.ok, e.text, e.why]), notes: n.notes.map(n => n.text + ' ' + n.sub) }; }, id);
      assert(r.done && !r.late && r.ends.length && r.ends.every(e => e[0]), id + ' can be won: ' + JSON.stringify(r)); assert.deepEqual(r.notes, [], id);
    }
    assert.deepEqual(t.errors, []); console.log('Finished by walking through them: ' + done.join(', ') + '. The check finds nothing to complain about');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
