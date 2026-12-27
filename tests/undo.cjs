// Every kind of edit can be undone and redone exactly, whatever is on screen, also after closing the app. Run: node tests/undo.cjs [seed]
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const seed = +process.argv[2] || 7, t = await phone('iphone15'), { p } = t;
  const setup = () => p.evaluate(() => {
    const plain = v => ArrayBuffer.isView(v) ? Formats.crc32(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) + ':' + v.length : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, plain(x)])) : v;
    // the project as it would be stored; an empty cel and no cel at all are the same picture
    window.essence = () => { const d = serialize(); d.active = null; for (const a of d.assets) { for (const l of a.layers) l.cels = l.cels.map(c => c && !isEmpty(c) ? c : null); if (a.objects && !a.objects.length) delete a.objects; if (!Object.keys(a.tileProps || {}).length) delete a.tileProps; if (!(a.terrains || []).length) delete a.terrains; } return JSON.stringify(plain(d)); };
    window.differs = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= a.length && a.length === b.length ? '' : a.slice(Math.max(0, i - 120), i + 80) + ' ≠ ' + b.slice(Math.max(0, i - 120), i + 80); };
    toast = () => {}; openPlay = async () => {};
  });
  try {
    await p.evaluate(async () => { await openStarter('side'); closePlay(); closeSheet(); }); await setup();
    const r = await p.evaluate(async seed => {
      let s = seed; const rnd = n => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; const v = (s ^ s >>> 13) >>> 0; return n ? v % n : v / 4294967296; }, pick = l => l[rnd(l.length)];
      const things = () => project.assets.filter(a => a.kind === 'sprite'), rooms = () => roomsOf(), sets = () => project.assets.filter(a => a.kind === 'tileset'), placed = () => rooms().flatMap(r => (r.objects || []).filter(o => assetById(o.src)).map(o => [r, o]));
      const answer = v => { ask = async () => v; dialog = async () => v; }, line = () => { strokeBegin(rnd(doc.w), rnd(doc.h)); strokeMove(rnd(doc.w), rnd(doc.h)); strokeEnd(); };
      const EDITS = {
        role: () => roleEdit(pick(things()), r => { r.speed = 1 + rnd(12) / 2; r.k = pick(Object.keys(ROLE_NAMES)); }), place: () => { const [r, o] = pick(placed()); objChange(r, o.id, x => { x.x += 1 + rnd(20); x.p = { ...x.p, text: 'n' + rnd(99) }; }, 'Move'); },
        rule: () => { const own = pick([spriteRules(pick(things())), roomRules(pick(rooms())), gameRules()]); own.edit(l => l.push({ on: { e: 'start' }, do: [{ a: 'say', t: 'r' + rnd(99) }] }), 'Rule'); }, game: () => gameEdit(g => { g.title = 'T' + rnd(999); g.vars.push({ id: nid(), name: 'v' + rnd(99), start: rnd(9) }); }, 'Game' + rnd(99)),
        exit: () => { const r = pick(rooms()); setExit(r, 'r', pick([null, ...rooms().map(q => q.id)]), 'l'); }, tune: () => { newSong(pick(Object.keys(FEELS))); }, sound: () => newSound('S', Synth.mutate(Synth.PRESETS.Coin, 1)),
        add: () => { usePart(pick(PART_GROUPS.flatMap(g => g[1]))); }, copy: () => addAsset(copyAsset(pick(project.assets)), 'Duplicate'), remove: () => { deleteAsset(pick(project.assets.filter(a => a.kind === 'sprite' || rooms().length > 1 && a.kind === 'map'))); }, rename: () => { const a = pick(project.assets); assetEdit(a, () => { a.name = 'N' + rnd(999); }, 'Rename'); },
        next: () => { roomBeside(pick(rooms()), 'r', 'l'); }, ground: async () => { const ts = pick(sets()), st = pick(['Rock', 'Water', 'Sand']); if (ts.h > 900) return; answer({ style: st, px: groundPixels(ts.tile.w, ts.tile.h, st, project.palette[3], project.palette[9], 1) }); await newTerrain(ts); }, tile: async () => { const ts = pick(sets()); if (ts.h < 900) await newTile(ts); },
        flow: () => { const ts = pick(sets()), q = pick(terrainsOf(ts)); if (q) setFlow(ts, q, rnd(6)); }, coll: () => setCollision(pick(sets()), rnd(20), pick(COLL)), paint: () => { switchAsset(pick(rooms()).id); setTool('tiles'); S.tileMode = pick(['paint', 'erase', 'rect']); S.tileIdx = pick([0, 3, TERR]); line(); }, grow: () => { switchAsset(pick(rooms()).id); if (doc.cols < 90) growRoom(doc, rnd(3), rnd(3), rnd(3) - 1, rnd(2)); },
        tilesize: async () => { const ts = pick(sets()); switchAsset(ts.id); answer({ c: tsCols(ts) + 1, r: Math.min(40, Math.floor(ts.h / ts.tile.h) + 1) }); await resizeTileset(); }, draw: () => { switchAsset(pick(things()).id); setTool(pick(['pencil', 'eraser', 'line', 'rect', 'ellipse', 'fill'])); S.fg = pick(project.palette); line(); if (live) commitLive(); },
        roomdraw: () => { switchAsset(pick(rooms()).id); setTool('pencil'); S.fg = pick(project.palette); S.paintTiles = !!rnd(2); const full = [...doc.tiles].flatMap((v, i) => v >= 0 ? [i] : []), i = full.length ? pick(full) : 0, x = i % doc.cols * doc.tile.w + rnd(doc.tile.w), y = Math.floor(i / doc.cols) * doc.tile.h + rnd(doc.tile.h); strokeBegin(x, y); strokeMove(x + 5, y + 2); strokeEnd(); if (live) commitLive(); }, frame: () => { switchAsset(pick(things()).id); structural(() => { doc.frames.push({ dur: 90 }); for (const l of doc.layers) l.cels.push(null); }, 'Frame'); }, crop: () => { switchAsset(pick(things()).id); if (doc.w > 6 && doc.w < 200) reframe(doc.w + 2, doc.h + 1, 1, 1, 'Canvas'); },
        move: () => { const a = pick(things()), side = seesSide(a), q = pick(movesOf(a, paramsOf(a), side).flat()); if (a.w < 90) putMove(a, q, side, pick(['', ...Object.keys(MOTIONS)]), pick([undefined, 1, 3])); }, moves: () => { const a = pick(things().filter(a => missingMoves(a, paramsOf(a), seesSide(a)).length)); if (a) makeMissing(a, paramsOf(a), seesSide(a)); }, pictures: () => { const a = pick(things()), side = seesSide(a); countMove(a, pick(movesFor(a, paramsOf(a), side)), side, 1 + rnd(6)); },
        moveout: () => { const a = pick(things().filter(a => a.tags.length)); if (a) dropMove(a, pick(a.tags)); }, around: () => turnAround(pick(things())),
        area: () => { const a = pick(things()); roleEdit(a, r => { r.area = inPicture(a, [rnd(a.w), rnd(a.h), 1 + rnd(a.w), 1 + rnd(a.h)]); }); }, behind: () => { const [r, o] = pick(placed()); if (rooms().length < 9) roomBehind(r, o, assetById(o.src)); },
        turn: async () => { switchAsset(pick(things().filter(a => a.w < 60 && a.h < 60)).id); answer({ s: doc.w < 40 ? '2' : '0.5' }); await pick([() => flipCanvas(true), () => flipCanvas(false), rotateCanvas, scaleSprite])(); },
        repeat: () => { switchAsset(pick(things().filter(a => a.w > 11)).id); setTool('select'); const c = cel(), y = c.findIndex(v => v >>> 24) / doc.w | 0, m = new Uint8Array(c.length); for (let q = y; q < y + 4; q++) m.fill(1, q * doc.w + 1, q * doc.w + 6); sel = { x0: 1, y0: y, x1: 5, y1: y + 3, mask: m }; if (startRepeat()) { repSet('X', 2 + rnd(3)); commitLive(); } },
        mood: () => projUndo('Add mood', () => { project.moods.push({ id: nid(), name: 'Night', adj: { ...MOOD_PRESETS.Night }, over: {} }); }), color: () => projUndo('Palette', () => { project.palette = [...project.palette, (0xff000000 | rnd(0xffffff)) >>> 0]; }), nudge: () => { switchAsset(pick(things()).id); setTool('move'); if (!sel) selectAll(); strokeBegin(2, 2); strokeMove(4, 3); strokeEnd(); commitFloat(); },
      };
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
    console.log(`${r.steps} edits of every kind, undone and redone exactly, also after a reload`);
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
