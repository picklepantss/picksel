// Random fingers through the whole app: tapping, dragging, holding, pinching, typing, going back. Takes a few minutes, so run.cjs leaves it out.
// After every action the app must be in order; at the end everything is undone, redone and opened again, and must be the same.
// Run: node tests/long/monkey.cjs [actions] [device:seed …]   … without a seed it makes some up, and says which
const { phone, PHONES, ESSENCE } = require('../phone.cjs');
const [steps = '600', ...wanted] = process.argv.slice(2), runs = wanted.length ? wanted.map(q => q.split(':')) : [...Object.keys(PHONES), 'iphone15', 'se', 'landscape'].map(d => [d, 1 + Math.floor(Math.random() * 99999)]);
const LISTEN = () => { const loud = console.error; window.said = []; console.error = (...a) => { said.push(a.map(x => x && x.stack || String(x)).join(' ').slice(0, 600)); loud.apply(console, a); }; addEventListener('unhandledrejection', e => said.push('rejected: ' + (e.reason && e.reason.stack || e.reason))); };

// Pages that random fingers rarely find on their own.
const VISIT = async ([k, q]) => {
  if (stroke || document.querySelector('#dlg.show') || (run && !run.hidden && !run.api.paused)) return ''; if (tn) closeTune();
  const l = project.assets.filter(a => a.kind === 'sprite'), a = l[Math.floor(q * l.length)], rooms = roomsOf(), room = rooms[Math.floor(q * rooms.length)], set = project.assets.find(a => a.kind === 'tileset');
  const V = {
    hub: () => openHub(), check: () => openCheck(), game: () => openGame(), room: () => room && openRoomSet(room), sounds: () => openSounds(), part: () => newThing(), behavior: () => a && openBehavior(a, room), moves: () => a && openMoves(a, room), layers: () => openSheet('layers', 'Layers', layersSheet), more: () => openSheet('more', 'More', moreSheet), color: () => openSheet('color', 'Color', colorSheet), history: () => openHistory(),
    move: () => { const m = a ? movesFor(a, paramsOf(a), true) : []; if (m.length) openMove(a, m[Math.floor(q * 97) % m.length]); }, rule: () => { if (!a) return; if (!(a.rules || []).length) spriteRules(a).edit(l => l.push({ on: { e: 'touch' }, do: [{ a: 'say', t: 'Hi' }] }), 'Rule'); openRule(spriteRules(a), 0); }, sound: () => openSound((soundsOf()[0] || newSound('Zap', Synth.PRESETS.Shoot)).id), tune: () => { if (!songsOf().length) newSong(Object.keys(FEELS)[0]); openSong(songsOf()[0].id); },
    play: () => room && openPlay('start'), 'play here': () => room && openPlay('room'), words: () => { if (doc.kind === 'sprite') setTool('text'); }, tiles: () => { if (set) switchAsset(set.id); }, art: () => { if (a) switchAsset(a.id); },
  }; if (k) try { await V[k](); } catch (e) { return String(e && e.stack || e); } return Object.keys(V).join();
};
const ORDER = () => { const out = said.splice(0); if (!project || !project.assets.includes(doc)) out.push('the open page is not in the project'); else if (!doc.layers[cur.layer] || !doc.frames[cur.frame]) out.push('no such layer or picture: ' + JSON.stringify(cur)); if (stroke) out.push('a stroke goes on without a finger: ' + stroke.tool); if (held) out.push('a button is still held'); if (scrollX || scrollY || document.body.scrollTop || $('app').scrollTop) out.push('the page itself has scrolled'); return out; };

async function monkey(dev, seed, steps) {
  let s = (+seed * 2654435761) >>> 0 || 1; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }, one = l => l[Math.floor(rnd() * l.length)];
  const t = await phone(dev, { init: LISTEN }), { p, wait } = t, W = PHONES[dev].w, H = PHONES[dev].h, log = [], out = []; let found = 0;
  t.ctx.on('page', q => { if (q !== p) q.close().catch(() => {}); }); p.on('dialog', d => d.accept().catch(() => {}));
  const complain = what => { found++; out.push(`!! ${dev}:${seed}, action ${log.length}: ${what}\n   before: ${log.slice(-12).join(' | ')}`); };
  try {
    const start = one(['side', 'top', 'run', 'room', 'street', '']); await p.evaluate(ESSENCE); await p.evaluate(async id => { closeSheet(); if (STARTERS[id]) { await openStarter(id); closePlay(); } }, start); await wait(300); const visits = (await p.evaluate(VISIT, ['', 0])).split(',');
    const at = () => [6 + rnd() * (W - 12), 6 + rnd() * (H - 12)], two = (x, y, d) => [[Math.max(4, x - d), y, 1], [Math.min(W - 4, x + d), y, 2]];
    const DO = {
      control: async () => {
        const b = await p.evaluate(q => { const l = [...document.querySelectorAll('button, select, input:not([type=file]), textarea, [role=switch], canvas')].filter(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = r.width > 3 && r.height > 3 && !e.disabled && document.elementFromPoint(x, y); return h && (h === e || e.contains(h)); }), e = l[Math.floor(q * l.length)]; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, n: (e.getAttribute('aria-label') || e.id || e.title || e.textContent || e.tagName).trim().slice(0, 30), tag: e.tagName }; }, rnd());
        if (!b) return ''; if (b.tag === 'SELECT') await p.evaluate(([x, y, q]) => { const e = document.elementFromPoint(x, y); if (e && e.options) { e.selectedIndex = Math.floor(q * e.options.length); for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })); } }, [b.x, b.y, rnd()]);
        else { await t.tap(b.x, b.y); if (/INPUT|TEXTAREA/.test(b.tag) && rnd() < .7) { await p.keyboard.type(one(['12', '-3', 'Käse 🧀', '', '999999', '0', 'a b', '#ff0044'])); if (rnd() < .5) await p.keyboard.press('Enter'); } } return b.n;
      },
      drag: async () => { const a = at(), b = at(); await t.drag([a, b], { steps: 6, dt: 4, hold: rnd() < .15 ? 480 : 0 }); return `drag ${a.map(Math.round)}→${b.map(Math.round)}`; }, tap: async () => { const a = at(); await t.tap(...a); return 'tap ' + a.map(Math.round); }, hold: async () => { const a = at(); await t.send('touchStart', [a]); await wait(620); await t.send('touchEnd', []); return 'hold ' + a.map(Math.round); },
      pinch: async () => { const [x, y] = at(), d = 30 + rnd() * 60, k = rnd() < .5 ? 2 : .5; await t.send('touchStart', two(x, y, d)); for (let q = 1; q <= 5; q++) { await t.send('touchMove', two(x, y, d * (1 + (k - 1) * q / 5))); await wait(8); } await t.send('touchEnd', []); return 'pinch'; },
      'two fingers': async () => { const [x, y] = at(); await t.send('touchStart', two(x, y, 30)); await wait(40); await t.send('touchEnd', []); return 'two fingers'; }, 'three fingers': async () => { const [x, y] = at(); await t.send('touchStart', [...two(x, y, 60), [x, y, 3]]); await wait(40); await t.send('touchEnd', []); return 'three fingers'; },
      visit: async () => { const k = one(visits), e = await p.evaluate(VISIT, [k, rnd()]); if (/Error/.test(e)) complain(`opening ${k}: ${e.slice(0, 500)}`); await wait(140); return '→ ' + k; }, back: async () => { await p.evaluate(() => history.back()); return 'back'; }, key: async () => { const k = one(['Escape', 'z', 'b', 'g', 'p', 'Space', 'ArrowLeft', 'Delete', 'Control+z', 'Control+c', 'Control+v']); await p.keyboard.press(k); return k; }, away: async () => { await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('blur')); }); return 'away and back'; },
    }, often = [['control', 60], ['drag', 18], ['tap', 4], ['hold', 2], ['pinch', 4], ['two fingers', 4], ['three fingers', 2], ['visit', 4], ['back', 2], ['key', 1], ['away', 1]].flatMap(([k, n]) => Array(n).fill(k));
    while (log.length < steps && found < 4) {
      log.push(await DO[one(often)]()); await wait(12 + rnd() * 50); if (!p.url().startsWith('http://test')) { complain('it left the app: ' + p.url()); break; }
      for (const e of await p.evaluate(ORDER)) complain(e); for (const e of t.errors.splice(0)) complain((e.stack || String(e)).slice(0, 700));
    }
    // everything back, everything again, and open it anew
    const end = await p.evaluate(async () => { if (run) closePlay(); if (tn) closeTune(); closeSheet(); $('dlg').click(); await new Promise(r => setTimeout(r, 50)); if (live) commitLive(); commitFloat(); const look = () => { const d = essence(); d.activeMood = null; for (const a of d.assets) if (a.ref) a.ref = a.ref.src; return d; }, is = look(); let n = 0, m = 0; while (canUndo() && stepBack()) n++; while (m < n && stepFwd()) m++; afterHistoryMove(); return { n, m, d: differ(is, look()) }; });
    if (end.d.length || end.m !== end.n) complain(`undone (${end.n}) and redone (${end.m}) is not the same: ${end.d.join(' · ')}`); const print = () => p.evaluate(async () => JSON.stringify(await printOf(serialize()))), was = await p.evaluate(() => saveNow()).then(print); await p.reload(); await wait(900); if (await print() !== was) complain('opened again, it is not the same'); for (const e of t.errors.splice(0)) complain(e.stack || String(e));
    out.push(`${dev}:${seed} · ${log.length} actions from ${start || 'an empty page'}, ${end.n} steps back and forth, ${found ? found + ' found' : 'in order'}`);
  } catch (e) { complain('it stopped: ' + String(e && e.stack || e).slice(0, 500)); } finally { await t.browser.close().catch(() => {}); }
  console.log(out.join('\n')); return found;
}
process.on('SIGTERM', () => process.exit(143));
(async () => { let next = 0, found = 0; const lane = async () => { while (next < runs.length) { const [d, s] = runs[next++]; found += await monkey(d, s, +steps); } }; await Promise.all([lane(), lane(), lane(), lane()]); console.log(found ? found + ' found' : 'Nothing broke'); process.exit(found ? 1 : 0); })();
