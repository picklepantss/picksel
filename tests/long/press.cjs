// Presses every control on every page once, and everything in the menus and boxes that open. Takes a few minutes, so run.cjs leaves it out.
// After each press: no error, no strange words, no control without a name, nothing changed without a step, and the step goes back and forth exactly.
// Run: node tests/long/press.cjs [device] [starter] [part of a page's name]   … add --quiet to list what seemed to do nothing, or only said why not
const { phone, ESSENCE } = require('../phone.cjs');
const args = process.argv.slice(2).filter(a => a[0] !== '-'), [dev = 'iphone15', starter = 'side', only = ''] = args, DEPTH = 4, LANES = +process.env.LANES || 4;

// Before the app loads: whatever it complains about is kept, and so is the word “null” on its way to the screen.
const LISTEN = () => {
  const loud = console.error; window.said = []; console.error = (...a) => { said.push(a.map(x => x && x.stack || String(x)).join(' ').slice(0, 700)); loud.apply(console, a); };
  addEventListener('unhandledrejection', e => said.push('rejected: ' + (e.reason && e.reason.stack || e.reason)));
  for (const k of ['append', 'prepend', 'before', 'after', 'replaceWith', 'replaceChildren']) { const f = Element.prototype[k]; Element.prototype[k] = function (...a) { if (a.some(x => x == null || x === false || Number.isNaN(x))) said.push(k + ' of nothing: ' + new Error().stack.split('\n').slice(2, 5).join(' ')); return f.apply(this, a); }; }
};

const SETUP = async starter => {
  const rest = ms => new Promise(r => setTimeout(r, ms)), sprites = () => project.assets.filter(a => a.kind === 'sprite'), man = () => sprites().find(a => roleOf(a).k === 'player'), tiles = () => project.assets.find(a => a.kind === 'tileset');
  // a project with something of everything
  closeSheet(); await openStarter(starter); closePlay(); closeSheet();
  newMood('Night'); project.activeMood = null; gameEdit(g => g.vars.push({ id: nid(), name: 'Friends', start: 0, show: 1 }), 'x'); newSound('Zap', Synth.PRESETS.Shoot); if (!songsOf().length) newSong(Object.keys(FEELS)[0]);
  for (const k of ['slime', 'door', 'villager', 'coin']) if (!sprites().some(a => a.name.toLowerCase() === k)) addAssets([buildPart(k)]);
  const c = counters()[0].id, v = sprites().find(a => a.name === 'Villager'), two = sprites().find(a => a !== man() && a.layers.length === 1); two.layers.push(mkLayer('Layer 2', two.frames.length)); two.name = 'Two layers';
  v.rules = [{ on: { e: 'use' }, if: [{ c: 'var', v: c, op: '>=', n: 2 }], do: [{ a: 'say', t: 'x' }, { a: 'ask', t: 'q', o: [{ t: 'Yes', do: [] }, { t: 'No', do: [] }] }, { a: 'add', v: c, n: 1 }, { a: 'go', r: roomsOf()[0].id }, { a: 'snd', i: '!Coin' }], el: [{ a: 'win' }] }];
  // files, sounds and windows stay here, but count as something that happened
  let happened = 0; const count = f => (...a) => { happened++; return f && f(...a); }; const told = [], say = toast; toast = m => { happened++; told.push(String(m)); return say(m); }; deliver = count(async () => {}); earOnce = count(); hearNote = count(); window.open = count(() => null); saveNow = async () => { clearTimeout(saveT); saveT = 0; return true; };
  const click = HTMLElement.prototype.click; HTMLInputElement.prototype.click = function () { happened++; if (this.type !== 'file') click.call(this); }; const lp = longPress; longPress = (el, a, b) => { el.held_ = a; return lp(el, a, b); };
  const base = structuredClone(serialize()), baseS = JSON.stringify(S);

  // What one looks at (which mood, how strongly a photo shows), what is still in the hand, and the project file's own name are no edits.
  const now_ = () => { const d = essence(); d.activeMood = null; delete d.pending; delete d.name; for (const a of d.assets) if (a.ref) a.ref = a.ref.src; return d; };

  // whatever lies on top, and what can be pressed there
  const shown = e => { if (!e) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getBoundingClientRect().width > 0; }, box = () => $('dlg').classList.contains('show');
  const surface = () => box() ? $('dlgBox') : shown($('flyout')) ? $('flyout') : $('scene') || (tn ? tn.el : sheetBuild ? $('sheet') : run && !run.hidden ? $('pkEdit') || $('pkGame') : $('app'));
  // what VoiceOver would read: a field needs a label of its own, a button may simply say what it is
  const label = e => (e.getAttribute('aria-label') || e.title || (e.matches('input, select, textarea') ? (e.closest('label') || {}).textContent : e.textContent) || 'no name: ' + (e.id ? '#' + e.id : `${e.tagName.toLowerCase()}.${e.className} in ${e.parentElement.className || e.parentElement.id}`)).trim().replace(/\s+/g, ' ').slice(0, 60);
  const names = () => [...project.assets, ...soundsOf(), ...songsOf(), ...counters(), ...project.moods].map(q => q.name).filter(n => n.length > 2).sort((a, b) => b.length - a.length), kind = (s, l) => { for (const n of l) s = s.split(n).join('‹name›'); return s.replace(/#[\da-f]{6,8}\b/gi, '‹color›').replace(/\d+/g, '#'); };
  const controls = root => {
    const out = []; for (const e of root.querySelectorAll('button, select, textarea, input:not([type=file]), [role=switch], [role=slider], [role=button], .item')) {
      if (!shown(e) || e.disabled) continue; const n = label(e); out.push([e, n, e.tagName === 'SELECT' ? 'next' : 'tap']); if (e.held_) out.push([e, n, 'hold']); if (e.type === 'range') out.push([e, n, 'low']);
      if (e.tagName === 'SELECT') for (let i = 1; i < Math.min(e.options.length, 12); i++) out.push([e, n, 'option ' + i]);
    } return out;
  };
  const find = async ([name, how, n]) => { for (let i = 0; i < 12; i++) { const l = names(), m = controls(surface()).filter(c => c[2] === how && kind(c[1], l) === name); if (m[n]) return m[n]; await rest(40); } return null; };
  const press = async ([e, , how]) => {
    const r = e.getBoundingClientRect(), at = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: 1 }, tell = (...k) => k.forEach(k => e.dispatchEvent(new Event(k, { bubbles: true }))); lastEdit = null;
    if (how === 'hold') return void e.held_(new PointerEvent('pointerdown', at));
    if (e.tagName === 'SELECT') { e.selectedIndex = how === 'next' ? (e.selectedIndex + 1) % e.options.length : +how.slice(7); return tell('input', 'change'); }
    if (e.type === 'range') { const lo = +e.min || 0, hi = +e.max || 100, was = +e.value; for (const k of how === 'low' ? [.2, 0] : [.6, .85]) { e.value = lo + (hi - lo) * k; if (+e.value === was) e.value = lo + (hi - lo) * (k / 2 + .1); tell('input'); await rest(4); } return tell('change'); }
    if (e.matches('textarea, input:not([type=checkbox])')) { e.focus({ preventScroll: true }); e.value = e.type === 'number' ? (+e.value || 0) + 2 : 'Käse & <b>' + e.value.slice(0, 5); tell('input', 'change'); return e.blur(); }
    e.dispatchEvent(new PointerEvent('pointerdown', at)); e.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 })); if (e.isConnected) e.dispatchEvent(new MouseEvent('click', { ...at, detail: 1, buttons: 0 }));
  };
  const clear = () => { if (tn) closeTune(); if (run) closePlay(); $('dlg').classList.remove('show'); $('dlg').onclick = null; if ($('scene')) $('scene').leave(); closeFlyout(); if (held) held.stop(); };
  const reset = async () => { clear(); stroke = live = float = sel = null; stopPlay(); closeSheet(); for (const k in S) delete S[k]; Object.assign(S, JSON.parse(baseS)); applyCursorMode(); doc = hydrate(structuredClone(base)); setupDoc(); lastEdit = null; await rest(8); };

  const go = (a, tool, more) => () => { switchAsset(a().id); S.showTimeline = true; buildTimeline(); setTool(tool); if (more) more(); }, art = (tool, more) => go(() => sprites().find(a => a.name === 'Two layers'), tool, more), room = (tool, more) => go(() => roomsOf()[0], tool, more), ground = (tool, more) => go(tiles, tool, more), look = () => $('bLayers').click(), more = () => $('bMore').click(), all = (f, l) => Object.fromEntries(l.map(k => f(k)));
  const PAGES = {
    hub: () => openHub(), game: () => openGame(), room: () => openRoomSet(roomsOf()[0]), sounds: () => openSounds(), share: () => openShare(), 'new thing': () => newThing(), files: () => openSheet('file', 'Picksel', fileSheet), check: async () => { openCheck(); for (let i = 0; i < 200 && !checked.done; i++) await rest(40); },
    color: art('pencil', () => openSheet('color', 'Color', colorSheet)), 'color in a mood': art('pencil', () => { project.activeMood = project.moods[0].id; moodVer++; openSheet('color', 'Color', colorSheet); }), layers: art('pencil', look), 'layers of a room': room('pencil', look), settings: art('pencil', more), 'settings of a room': room('objects', more), 'settings of tiles': ground('pencil', more), history: () => { gameEdit(g => { g.title = 'Q'; }, 'Title'); openHistory(); },
    animations: () => openMoves(man()), 'few animations': () => { const a = man(); a.tags = a.tags.slice(0, 1); openMoves(a); }, movement: () => openMove(man(), movesFor(man(), paramsOf(man()), true)[0]), 'last movement': () => openMove(man(), movesFor(man(), paramsOf(man()), true).at(-1)), 'animation range': go(man, 'pencil', () => { openAnimation(); }),
    sound: () => openSound(soundsOf()[0].id), ...all(i => ['tune ' + i, () => { openSong(songsOf()[0].id); tn.track = i; tuneUI(); }], [0, 1, 2, 3]), 'empty tune': () => { newSong(); openSong(songsOf().at(-1).id); },
    rule: () => { const a = sprites().find(a => a.name === 'Villager'); openBehavior(a); openRule(spriteRules(a), 0); }, 'rule of the game': () => { gameRules().edit(l => l.push({ on: { e: 'start' }, do: [{ a: 'say', t: 'Hi' }] }), 'Rule'); openGame(); openRule(gameRules(), 0); }, 'rule of a room': () => { const r = roomRules(roomsOf()[0]); r.edit(l => l.push({ on: { e: 'start' }, do: [{ a: 'say', t: 'Hi' }] }), 'Rule'); openRoomSet(roomsOf()[0]); openRule(r, 0); },
    'one thing': () => { const r = roomsOf()[0], o = r.objects.find(o => roleOf(assetById(o.src)).k !== 'player'); openBehavior(assetById(o.src), r, o.id); }, doorway: () => { openBehavior(sprites().find(a => roleOf(a).k === 'door')); [...document.querySelectorAll('#sheet .gWhat')].find(b => /doorway/i.test(b.textContent)).click(); }, ...all(k => ['behavior ' + k, () => { const a = buildPart(k); addAssets([a]); openBehavior(a); }], PART_GROUPS.flatMap(g => g[1])),
    ...all(k => ['draw: ' + k, art(k)], ['pencil', 'eraser', 'dither', 'shade', 'fill', 'line', 'rect', 'ellipse', 'picker', 'select', 'move', 'spray', 'gradient', 'text']), selected: art('select', () => { cur.layer = 0; selectAll(); buildOpts(); }), lifted: art('move', () => { cur.layer = 0; selectAll(); strokeBegin(2, 2); strokeMove(4, 3); strokeEnd(); }), 'a line': art('line', () => { S.fg = project.palette[3]; strokeBegin(1, 1); strokeMove(9, 7); strokeEnd(); }),
    ...all(k => ['room: ' + k, room(k)], ['objects', 'tiles', 'pencil', 'eraser', 'fill', 'rect', 'select', 'move', 'text']), 'a thing chosen': room('objects', () => { objSel = doc.objects.find(o => roleOf(assetById(o.src)).k !== 'player').id; buildOpts(); req(); }), erasing: room('tiles', () => { S.tileMode = 'erase'; buildOpts(); }), 'a single tile': room('tiles', () => { S.tileIdx = 1; buildOpts(); buildPalette(); }), ...all(k => ['tiles: ' + k, ground(k)], ['pencil', 'select', 'tiles']),
    paused: async () => { room('objects')(); await openPlay(); await rest(120); if (run.api.mode === 'title') run.api.restart(); run.api.pause(true); await rest(40); }, 'paused on a thing': async () => { await PAGES.paused(); select({ ent: run.api.world.ents.find(e => e.id !== undefined && e.k !== 'player') }); },
    canvas: art('pencil', () => { resizeCanvas(); }), scale: art('pencil', () => { scaleSprite(); }), 'size of the tiles': ground('pencil', () => { resizeTileset(); }), 'size of the room': room('tiles', () => { resizeRoom(); }), 'draw a thing': () => { drawThing(); }, 'new room': () => { newRoomDialog(); }, counter: () => { newCounter(); }, words: () => { writeWords({ s: 'a\nb' }); }, 'play menu': () => { playMenu(); }, ...all(([n, a]) => ['menu of ' + n, () => { assetMenu(a()); }], [['a thing', man], ['a room', () => roomsOf()[0]], ['tiles', tiles]]),
    'adjust colors': go(man, 'pencil', () => { adjustDialog(); }), mood: () => { moodEditor(project.moods[0]); }, ramp: () => { rampBuilder(); }, transform: go(man, 'select', () => { selectAll(); transformDialog(); }), light: go(man, 'pencil', () => { openLight(); }), 'a photo to trace': art('pencil', () => { refEdit('Load reference', { src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', opacity: .5, visible: true, front: false }); more(); }),
  };

  // Opens a page, presses down the path and looks closely at the last press. A box that is open has not decided yet: what counts is how things were before it opened.
  window.trip = async (page, path) => {
    await reset(); let calm = now_(), from = H.cur; const bad = [], quiet = () => JSON.stringify([surface().innerHTML.replace(/\d{5,}/g, ''), S, cur, view, doc.id, project.id, objSel, playing, !!live, !!float, sel && [sel.x0, sel.y0, sel.x1, sel.y1], run && [run.hidden, run.api.paused, run.api.mode], tn && [tn.at, tn.track, tn.half, tn.view, tn.all, !!tn.deck], $('sheetTitle').textContent, $('app').innerHTML.length - $('toast').innerHTML.length * $('app').contains($('toast')) - $('hud').innerHTML.length, [...document.querySelectorAll('input, select, textarea')].map(e => e.value), [...document.querySelectorAll('.show')].map(e => e.id).filter(i => !['toast', 'hud'].includes(i))]);
    try { await PAGES[page](); } catch (e) { return { lost: 'cannot open: ' + (e.stack || e) }; } await rest(30); if (!box()) { calm = now_(); from = H.cur; }
    for (const q of path.slice(0, -1)) { const c = await find(q); if (!c) return { lost: 'nothing called ' + q[0] }; await press(c); await rest(45); if (!box()) { calm = now_(); from = H.cur; } }
    let still = false, no = ''; if (path.length) {
      const c = await find(path.at(-1)), id = project.id, h = H, loose = !!live || !!float; if (!c) return { lost: 'nothing called ' + path.at(-1)[0] }; const was = quiet(), before = now_(), at = H.cur; said.length = told.length = happened = 0; await press(c); await rest(45);
      const judge = () => project.id === id && H === h && !box() && !loose && !live && !float && !stroke; let d = judge() ? differ(calm, now_()) : [];
      if (d.length && H.cur === from) { await rest(260); if (judge() && H.cur === from) bad.push('changed without a step: ' + (d = differ(calm, now_())).join(' · ')); } still = was === quiet() && !differ(before, now_()).length; if (still && happened) { still = false; if (happened === told.length) no = told.join(' · '); }
      const word = (surface().innerText || '').match(/.{0,24}(undefined|\bNaN\b|\[object|\bnull\b).{0,24}/); if (word) bad.push('strange words: ' + word[0].replace(/\s+/g, ' ')); if (scrollX || scrollY || document.body.scrollTop || $('app').scrollTop) bad.push('the page itself has scrolled');
      const back = n => { for (let q = hn(at); q; q = hn(q.parent)) if (q.id === n) return true; return false; };
      if (judge() && H.cur !== from && !back(H.cur)) { // the step it made, taken back and done again
        const is = now_(), end = H.cur, list = controls(surface()).map(c => [kind(c[1], names()), c[2]]), where_ = where(); if (tn) closeTune(); if (run) closePlay(); for (let k = 0; H.cur !== from && canUndo() && k < 20; k++) undo(); if (H.cur !== from) bad.push('undo does not lead back'); else { const a = differ(calm, now_()); if (a.length) bad.push('undo is not exact: ' + a.join(' · ')); for (let k = 0; H.cur !== end && canRedo() && k < 20; k++) redo(); const b = differ(is, now_()); if (b.length) bad.push('redo is not exact: ' + b.join(' · ')); }
        return { bad: [...bad, ...well()], still, no, where: where_, list };
      }
    }
    const yes = box() && $('dlgBox').querySelector('.acts .pri:enabled'); return { bad: [...bad, ...well()], still, no, where: where(), list: controls(surface()).map(c => [kind(c[1], names()), c[2]]), yes: yes ? kind(label(yes), names()) : '' };
  };
  const well = () => { const out = said.splice(0); if (!project.assets.includes(doc)) out.push('the open page is not in the project'); else if (!doc.layers[cur.layer] || !doc.frames[cur.frame]) out.push('no such layer or picture: ' + JSON.stringify(cur)); if (stroke) out.push('a stroke goes on'); if (held) out.push('a button is still held'); return out; };
  const where = () => { const s = surface(); return kind(s.id === 'sheet' ? `sheet ${sheetName} ${$('sheetTitle').textContent}` : s.id === 'dlgBox' ? 'box ' + (s.querySelector('h3') || {}).textContent : s.id === 'app' ? `${doc.kind} page` : s.id || s.className, names()); };
  return Object.keys(PAGES);
};

process.on('SIGTERM', () => process.exit(143));
(async () => {
  const seen = new Set(), queue = [], bad = [], still = [], no = [], lost = []; let n = 0, busy = 0, begun = false; const t0 = Date.now(), late = (q, ms) => Promise.race([q, new Promise(r => setTimeout(() => r({ lost: `no answer in ${ms / 1000} seconds`, hung: true }), ms))]);
  const lane = async i => {
    let t, pages; const fresh = async () => { if (t) await late(t.browser.close().catch(() => {}), 3000); t = await phone(dev, { init: LISTEN }); const p = t.p; t.ctx.on('page', q => { if (q !== p) q.close().catch(() => {}); }); p.on('dialog', d => d.accept().catch(() => {})); await p.evaluate(ESSENCE); pages = await p.evaluate(SETUP, starter); }; await fresh();
    if (!i) { for (const k of pages) if (k.includes(only)) queue.push([k, []]); begun = true; }
    while (!begun || queue.length || busy) { // nobody goes home before the first one has said what there is to do
      const job = queue.shift(); if (!job) { await new Promise(r => setTimeout(r, 30)); continue; } busy++; const [page, path] = job, name = [page, ...path.map(q => q[0] + (q[1] === 'tap' ? '' : ` (${q[1]})`))].join(' › ');
      const r = await late(t.p.evaluate(([a, b]) => trip(a, b), [page, path]).catch(e => ({ lost: String(e).slice(0, 300), hung: true })), 20000); n++;
      if (r.lost) { lost.push(name + ': ' + r.lost); if (r.hung) await fresh(); } else {
        for (const [l] of r.list) if (/^no name/.test(l) && !seen.has(l + r.where)) { seen.add(l + r.where); r.bad.push(`on “${r.where}”, ${l}`); }
        for (const b of r.bad) { bad.push(name); console.log(`\n${name}\n   ${b.slice(0, 900)}`); } if (r.still) still.push(name); if (r.no) no.push(`${name}: “${r.no}”`);
        // each kind of control once: on a page of its own, or anywhere in a menu, a box or a deeper page
        const nth = {}; r.list.forEach(([l, how]) => { const c = l + '|' + how, i = nth[c] = (nth[c] ?? -1) + 1, k = `${path.length || r.where.endsWith(' page') && !/^(draw|room|tiles): |^(selected|lifted|a line|a thing chosen|erasing|a single tile)$/.test(page) ? r.where : page}|${c}|${i}`; if (path.length < DEPTH && i < 3 && !seen.has(k)) { seen.add(k); queue.push([page, [...path, [l, how, i]]]); } });
        const last = path.at(-1); if (r.yes && last && path.length <= DEPTH) { const k = `${r.where}|${last.join()} and then yes`; if (!seen.has(k)) { seen.add(k); queue.push([page, [...path, [r.yes, 'tap', 0]]]); } }
      }
      for (const e of t.errors.splice(0)) { bad.push(name); console.log(`\n${name}\n   ${(e.stack || e.message).slice(0, 900)}`); } busy--;
    }
    await t.browser.close();
  };
  const tick = process.stderr.isTTY ? 0 : 1, clock = setInterval(() => { if (tick) console.error(`${Math.round((Date.now() - t0) / 1000)} s: ${n} pressed, ${queue.length} to go, ${bad.length} found`); }, 20000);
  await Promise.all(Array.from({ length: LANES }, (_, i) => lane(i))); clearInterval(clock);
  if (process.argv.includes('--quiet')) console.log('\nSeemed to do nothing:\n   ' + still.join('\n   ') + '\n\nOnly said something:\n   ' + no.join('\n   ')); if (lost.length) console.log(`\nNot reached again (${lost.length}):\n   ` + lost.slice(0, 30).join('\n   '));
  console.log(`\n${dev}, ${starter}: ${n} presses in ${Math.round((Date.now() - t0) / 1000)} s, ${bad.length ? bad.length + ' found' : 'nothing broke, nothing changed unnoticed'}`); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
