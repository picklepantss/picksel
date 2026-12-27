'use strict';
/* Picksel — Plan: a room written down as a list, and the list read back out of a room.
   A thumb puts things into a room one by one. A script, or Claude, writes what should stand where and gets the same things:
   sprites that remember their recipe, one step to undo. Read back, the list shows at once what a thumb has changed. */

/* One entry: { piece: 'house', x: 22, w: 226, h: 190, look: { color: 'cream' } }
     piece        a name in PIECES. Or art: the name of a sprite that is in the project already
     x            its left edge. People, animals and what one collects: their middle. Without x a sprite is made, but not put anywhere
     y            the height of its foot. Left out: where it belongs, houses at the back of the sidewalk, people on the street
     w, h         the box it fills. Left out: its usual size
     look         what its Look page offers. For a person: hair, top, topColor … and moves: ['Idle', 'Talk'] beside it
     flip, front  1: turned around, before the player
     name         what the sprite is called
     role, rules  what it does in the game, for this sprite wherever it stands. p, r: the same for this one thing only
     stand        1: one can stand on it
     id           a name for this one thing. If it is there already it is changed: only what is written changes
     gone         1: it is taken away
   Ground: { ground: 'solid' | 'ledge' | 'hurt' | 'none', x, y, w, h }, in steps of a tile.
   In roles and rules '@Name' stands for the sprite or room of that name, and '#@Name' for how many of it one has. */
const Plan = (() => {
  const live = () => !!doc && project.assets.includes(doc), fail = t => { throw new Error(t); }, GROUND = { solid: 0, ledge: 1, hurt: 2, none: -1 }, KEYS = ['piece', 'art', 'ground', 'x', 'y', 'w', 'h', 'look', 'moves', 'flip', 'front', 'name', 'role', 'rules', 'p', 'r', 'stand', 'id', 'gone'];
  const called = (name, room) => { const l = project.assets.filter(a => a.name === name || a.id === name); return l.find(a => (a.kind === 'map') === room) || l[0]; }; // a room and a sprite may have the same name
  // '@Name' → its id, everywhere in a role or a rule. r is where a door or a rule leads: a room.
  const named = (v, key) => { if (typeof v === 'string') { const m = /^(#?)@(.+)$/s.exec(v); if (!m || ['t', 'text', 'name'].includes(key)) return v; const a = called(m[2], key === 'r' || key === 'to'); return a ? m[1] + a.id : fail(`Nothing here is called “${m[2]}”`); } if (Array.isArray(v)) return v.map(q => named(q)); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = named(v[k], k); return o; } return v; };
  // Who is played has no shadow of their own: the game draws it.
  const hero = e => e.role ? e.role.k === 'player' : !!e.name && project.assets.some(a => a.name === e.name && a.role && a.role.k === 'player');
  // What is asked for, checked: a word that is not known says which ones there are.
  function recipe(e, had = null) {
    const by = e.piece || (had && had.made.by), P = Object.hasOwn(PIECES, by) ? PIECES[by] : fail(`There is no piece called “${by}”. There are: ${Object.keys(PIECES).join(', ')}`), person = P.page === 'person', known = person ? People.LOOK : P.o, look = e.look || {}, bad = Object.keys(look).filter(k => !(k in known)); if (bad.length) fail(`A ${by} has no “${bad.join('”, “')}”. It has: ${Object.keys(known).join(', ') || 'nothing to choose'}`);
    if (e.moves) for (const m of e.moves) if (!Object.hasOwn(People.MOVES, [m].flat()[0])) fail(`Nobody can “${[m].flat()[0]}”. They can: ${Object.keys(People.MOVES).join(', ')}`); const was = had ? had.made.o : {}, o = person ? { ...was, look: { ...was.look, ...look }, ...(e.moves ? { moves: e.moves } : {}), ...(hero(e) ? { ground: 0 } : {}) } : { ...was, ...look };
    return cleanMade({ by, w: e.w ?? (had ? had.made.w : P.size[0]), h: e.h ?? (had ? had.made.h : P.size[1]), o });
  }
  function check(list) {
    if (!Array.isArray(list)) fail('A plan is a list'); for (const e of list) {
      const odd = Object.keys(e).filter(k => !KEYS.includes(k)); if (odd.length) fail(`“${odd.join('”, “')}” means nothing in ${JSON.stringify(e).slice(0, 90)}. What can be written: ${KEYS.join(', ')}`); for (const k of ['x', 'y', 'w', 'h']) if (e[k] != null && !Number.isFinite(e[k])) fail(`${k} is not a number in ${JSON.stringify(e).slice(0, 90)}`);
      if (e.ground != null) { if (!(e.ground in GROUND)) fail(`Ground is ${Object.keys(GROUND).join(', ')}, not “${e.ground}”`); if ([e.x, e.y, e.w].some(v => v == null)) fail('Ground needs x, y and w'); } else if (e.piece) recipe(e); else if (!e.art && !e.id) fail(`Neither piece nor art nor id in ${JSON.stringify(e).slice(0, 90)}`);
    }
  }
  // Does nothing but what every piece of its kind does.
  const plain = a => { const P = pieceOf(a); return !(a.rules || []).length && (a.made.by === 'person' ? !a.role || a.role.k === 'talk' && !a.role.text : P.fixed || !P.role ? (a.role || {}).k === (P.role || a.role || {}).k : same({ ...a.role, area: 0 }, { ...P.role, area: 0 })); };
  // Where its foot goes when nobody says.
  const footOf = (r, P, x) => { const line = streetLine(r), floor = floorBelow(r, clamp(x, 0, r.w - 1), 0); return P.at === 'pitch' || P.at === 'room' ? r.h : P.at === 'wall' ? line ?? floor : P.at === 'hang' ? (line ?? floor) - 40 : P.at === 'air' ? Math.round((line ?? floor) * .4) : floor; };

  function write(room, list, label = 'Build') {
    check(list); const now_ = live(), fresh = [], out = [], go = () => {
      // Things that are there already and look different now.
      for (const e of list) { const o = e.id && (room.objects || []).find(o => o.id === e.id), A = o && objSrc(o); if (!o || e.gone || !isMade(A) || !(e.look || e.moves || e.w || e.h)) continue; const m = recipe(e, A); if (now_) remake(room, o.id, m, { label, replace: true }); else fail('Things are changed in an open project'); }
      const before = cloneObjs(room.objects || []), cells = room.tiles.slice(), objs = room.objects || (room.objects = []), roles = []; try { put(before, cells, objs, roles); } catch (e) { room.objects = before; room.tiles = cells; throw e; }
    }, put = (before, cells, objs, roles) => {
      for (const e of list) {
        if (e.ground != null) { const T = room.tile; Kit.fill(room, e.x, e.y, e.w, e.h ?? T.h, GROUND[e.ground]); out.push(null); continue; }
        let o = e.id && objs.find(o => o.id === e.id); if (e.gone) { if (o) { const all = [o, ...hangers(objs, o.id)]; room.objects = objs.filter(q => !all.includes(q)); objs.splice(0, objs.length, ...room.objects); room.objects = objs; } out.push(null); continue; }
        let A = o ? objSrc(o) : null; if (!o && e.art) A = project.assets.find(a => a.kind === 'sprite' && a.name === e.art) || fail(`There is no sprite called “${e.art}”`); if (!o && !A && e.id && !e.piece) fail(`Nothing here has the id “${e.id}”`);
        if (!o && e.piece) { // the same recipe under the same name is the same sprite
          const m = recipe(e); A = project.assets.find(a => isMade(a) && sameRecipe(a.made, m) && (e.name ? a.name === e.name : !e.role && !e.rules && plain(a)) && (fresh.includes(a) || asMade(a))); if (A) { if (e.role || e.rules) roles.push([A, e]); } else { A = makePiece(m, freeName(e.name || PIECES[m.by].name)); fresh.push(A); if (now_) addAssets([A]); else project.assets.push(A); if (e.role || e.rules) roles.push([A, e]); }
        } else if (o && (e.role || e.rules || e.name)) roles.push([A, e]);
        const P = isMade(A) ? pieceOf(A) : { at: 'floor' }; if (!o) { if (e.x == null && P.at !== 'room') { out.push(A); continue; } o = { id: e.id || nid(), src: A.id, x: 0, y: 0, flip: false, back: !(e.front ?? (P.front || (e.role && e.role.k === 'player'))) }; if (P.at === 'room') { const [, q] = pieceForRoom(room, A.made.by, A.made.o, A); Object.assign(o, { x: q.x, y: q.y }); } else { o.flip = !!e.flip; set(room, o, A, e.x, e.y ?? footOf(room, P, e.x)); } stackIn(objs, o, hostOf(room, o, A), room); }
        else { const [x, y] = at(o, A); if (e.flip != null) o.flip = !!e.flip; if (e.front != null) o.back = !e.front; if (e.x != null || e.y != null || e.flip != null) { const dx = o.x, dy = o.y; set(room, o, A, e.x ?? x, e.y ?? y); for (const q of hangers(objs, o.id)) { q.x += o.x - dx; q.y += o.y - dy; } } }
        if (e.stand != null) { if (e.stand) o.p = standRole(A); else delete o.p; } out.push(o); if (e.p || e.r) roles.push([o, e]);
      }
      // What they do comes last, when everything has its name.
      for (const [t, e] of roles) if (t.src) { if (e.p) t.p = named(e.p); if (e.r) t.r = named(e.r); } else { const act = () => { if (e.role) t.role = { ...(t.role && t.role.shine && e.role.shine == null ? { shine: t.role.shine, wide: t.role.wide } : {}), ...named(e.role) }; if (e.rules) { t.rules = named(e.rules); if (!t.rules.length) delete t.rules; } if (e.name) t.name = e.name; }; if (now_) assetEdit(t, act, label); else act(); }
      if (now_) { if (!eqArr(cells, room.tiles)) pushUndo({ type: 'rtiles', aid: room.id, stay: true, before: cells, after: room.tiles.slice() }); if (!same(before, room.objects)) pushUndo({ type: 'objs', aid: room.id, stay: true, before, after: cloneObjs(room.objects) }); }
    };
    if (now_) { together(label, go); docVer++; dirty(); buildPalette(); buildOpts(); } else go(); return out;
  }
  // Its left edge or middle, and its foot.
  const at = (o, A) => { if (!isMade(A)) { const [bx, by, bw, bh] = pictureBox(A); return [o.x + (o.flip ? A.w - bx - bw : bx), o.y + by + bh]; } if (fixedSize(A)) return [o.x + (o.flip ? A.w - A.foot[0] : A.foot[0]), o.y + A.foot[1]]; const [x, y, , h] = pieceBox(o, A); return [x, y + h]; };
  function set(room, o, A, x, y) { if (isMade(A)) return void boxTo(o, A, x, y); const [bx, by, bw, bh] = pictureBox(A); o.x = Math.round(x - (o.flip ? A.w - bx - bw : bx)); o.y = Math.round(y - by - bh); }

  /* ---------- reading ---------- */
  const short = o => { const c = {}; for (const k of Object.keys(o)) if (o[k] !== '' && o[k] != null && o[k] !== false && !(Array.isArray(o[k]) && !o[k].length)) c[k] = o[k]; return c; };
  function read(room) {
    return (room.objects || []).map(o => {
      const A = objSrc(o); if (!A) return null; const [x, y] = at(o, A), e = { id: o.id }; if (isMade(A)) { const { by, w, h, o: q } = A.made; e.piece = by; e.x = x; e.y = y; if (!fixedSize(A)) { e.w = w; e.h = h; } if (by === 'person') { if (q.look && Object.keys(q.look).length) e.look = q.look; if (q.moves) e.moves = q.moves; } else if (Object.keys(q || {}).length) e.look = q; if (A.name !== PIECES[by].name || !plain(A)) e.name = A.name; if (!asMade(A)) e.drawn = 1; } // drawn: a hand has painted on it
      else { e.art = A.name; e.x = x; e.y = y; } if (o.flip) e.flip = 1; if (!o.back) e.front = 1; if (o.p) { if (isMade(A) && canStand(A) && same(o.p, standRole(A))) e.stand = 1; else e.p = o.p; } if (o.r && o.r.length) e.r = o.r; return e;
    }).filter(Boolean);
  }
  // The whole project in words, for whoever cannot see it.
  function tell() {
    const g = gameOf(), L = [`“${project.name}”: ${project.assets.length} things in it, seen from ${g.view === 'top' ? 'above' : 'the side'}.${g.title ? ` Title: “${g.title}”.` : ''}`], vars = (g.vars || []).map(v => `${v.name} (${v.id}, starts at ${v.start || 0})`), id = v => JSON.stringify(v).replace(/"(#?)([\w-]{6,})"/g, (m, n, i) => { const a = assetById(i); return a ? `"${n}@${a.name}"` : m; }); if (vars.length) L.push('Counters: ' + vars.join(', ')); if ((g.rules || []).length) L.push('Rules of the game: ' + id(g.rules));
    for (const r of roomsOf()) { const s = roomSet(r), line = streetLine(r); L.push('', `Room “${r.name}”${r === startRoom() ? ', where the game starts' : ''}: ${r.w} × ${r.h} px, tiles of ${r.tile.w}${line != null ? `, street from ${line}, people walk at ${floorBelow(r, r.w / 2, 0)}` : ''}, ${timeOf(r) || 'own colors'}`); if ((s.rules || []).length) L.push('  its rules: ' + id(s.rules)); for (const e of read(r)) L.push('  ' + id(e)); }
    const does = project.assets.filter(a => a.kind === 'sprite' && ((a.role && a.role.k !== 'scenery') || (a.rules || []).length)); if (does.length) { L.push('', 'What sprites do:'); for (const a of does) L.push(`  ${a.name}: ${id(short(roleOf(a)))}${(a.rules || []).length ? ' rules ' + id(a.rules) : ''}`); } const rest_ = project.assets.filter(a => a.kind !== 'map' && !does.includes(a)); if (rest_.length) L.push('', 'Also: ' + rest_.map(a => `${a.name} (${a.kind}, ${a.w}×${a.h})`).join(', ')); return L.join('\n');
  }
  // What there is to build with.
  const choices = (P, by) => by === 'person' ? Object.entries({ hair: HEADS, top: TOPS, stripes: [['', 'plain'], ['vertical'], ['hoops'], ['band'], ['half']], legs: [['shorts'], ['pants']], shoes: [['sneakers'], ['sandals'], ['none']], extra: [[''], ['glasses'], ['cap'], ['stache'], ['beard']], face: [['happy'], ['calm'], ['grin'], ['sad'], ['angry']] }).map(([k, l]) => `${k}: ${l.map(q => q[0] || '""').join('|')}`).concat('skin, hairColor, topColor, trim, legColor, shoeColor, extraColor: a color', 'number: on the shirt', 'tall: .8 to 1.24', 'wide: .9 to 1.14', 'moves (beside look): ' + Object.keys(People.MOVES).join('|')) : [...P.looks.map(([k, , kind, more]) => `${k}: ${kind === 'paint' ? 'a color' : kind === 'pick' ? more.map(q => JSON.stringify(q[0])).join('|') : kind === 'yes' ? '0|1' : kind === 'crew' ? 'up to five looks of a person' : 'words'}`), ...('seed' in P.o && P.vary ? ['seed: a number, another one of its kind'] : [])];
  const catalog = () => Object.entries(PIECES).map(([by, P]) => `${by} (${P.name}, ${P.fixed ? 'one size' : `usually ${P.size.join('×')}`}, ${{ wall: 'stands where houses do', floor: 'stands on the street', hang: 'hangs on a wall: give y', air: 'anywhere: give y', room: 'fills the room', pitch: 'at the end of a street' }[P.at]})${choices(P, by).length ? ' look: ' + choices(P, by).join('; ') : ''}`).join('\n') + '\nColors: ' + Object.keys(Town.C).join(', ') + ' or any like e07a2c';

  // A street with all of this on it, from the sky to the curb.
  function street({ name = 'Street', long = 960, time = 'day', floor = STREET.floor, curb = '' } = {}, list = []) { check(list); const made = streetRoom(name, long, time, { floor, curb }), r = made.at(-1); if (live()) addAssets(made, null, 'New ' + name); else project.assets.push(...made); write(r, list); return r; }
  return { write, read, tell, catalog, street, named, KEYS };
})();
