/* A patient player for the tests: walks to one place after another through the real engine, jumping over whatever is in the way.
   Runs in the page. plan: [{x, y, room, use, wait(w), hold(w, hero), fall, close}] in tiles; y is where the feet stand. */
window.playThrough = (pack, plan, { max = 60 * 120, log = false, seed = 5, world = null, move = null } = {}) => { // world: go on in a game that is already running, move: how it takes a step
  const w = world || PK.world(pack, { seed }), notes = [], go_ = move || (I => { w.step(I); w.out.length = 0; }); let i = 0, t = 0, hold = 0, still = 0, lx = 0, ly = 0, hits = 0, hp = null, tries = 0, at = '';
  const cell = (cx, cy) => { const R = w.R, ts = pack.tilesets[R.ts]; if (cx < 0 || cx >= R.cols) return 1; if (cy < 0 || cy >= R.rows) return 0; const v = R.tiles[cy * R.cols + cx]; return v >= 0 ? ts.props[v] : 0; };
  while (t++ < max && !w.end) {
    if (world && i >= plan.length) break; const h = w.hero, I = {}, step = () => go_(I);
    if (w.say) { const s = w.say; if (world && s.opts && s.p >= s.pages.length - 1 && s.n >= s.pages[s.p].length) break; if (t % 12 === 0) I.a = I.b = 1; step(); continue; } if (!h || w.fade) { step(); continue; }
    if (hp != null && w.hearts < hp) { hits++; if (log) notes.push(['hit', w.R.name, +(h.x / 16).toFixed(1), i]); } if (hp != null && w.hearts > hp && w.hearts === (w.max)) { tries++; } hp = w.hearts;
    if (plan[i] && !plan[i].room && plan[i + 1] && plan[i + 1].room === w.R.name && plan[i + 1].room !== at) i++; if (plan[i] && plan[i].room) at = plan[i].room;
    const p = plan[i]; if (!p || (p.room && p.room !== w.R.name)) { step(); continue; }
    const T = w.R.tw, cx = (h.x + h.w / 2) / T, foot = (h.y + h.h) / T, dx = p.x - cx, side = w.side, next = () => { if (p.use) { if (t % 6) return; I.b = 1; } i++; still = 0; if (log) notes.push(['step ' + i, w.R.name, +cx.toFixed(1), +foot.toFixed(1), Math.round(t / 60) + 's']); };
    if (side) {
      const auto = w.abil.auto, near = auto ? dx <= 0 : Math.abs(dx) < (p.close || .35), there = auto ? near : (p.use ? w.near && Math.abs(dx) < 1 : near) && h.ground && (p.y == null || Math.abs(foot - p.y) < .3) && (!p.wait || p.wait(w, h)); if (there) { next(); step(); continue; }
      const dir = auto ? 1 : Math.sign(dx), go = auto || !near && !(p.hold && p.hold(w, h)); if (go) I[dir > 0 ? 'r' : 'l'] = 1;
      const fy = Math.floor(foot - .1), wall = go && cell(Math.floor(cx + dir * .9), fy) === 1, gap = go && h.ground && !p.fall && [0, 1, 2].every(k => !cell(Math.floor(cx + dir * .7), Math.floor(foot + .1) + k)) && !w.ents.some(e => e.k === 'block' && !e.hid && Math.abs(e.y / T - foot) < .4 && e.x / T <= cx + dir * .7 && (e.x + e.w) / T >= cx + dir * .7);
      const foe = w.ents.some(e => (e.k === 'enemy' || e.k === 'hazard') && !e.dead && !e.hid && Math.sign(e.x + e.w / 2 - h.x - h.w / 2) === dir && Math.abs(e.x + e.w / 2 - h.x - h.w / 2) < Math.max(T * 2.2, (e.w + h.w) / 2 + Math.abs(h.vx || 0) * 9) && Math.abs(e.y + e.h - h.y - h.h) < T * 1.2), climb = p.y != null && p.y < foot - .3 && Math.abs(dx) < (p.reach || 2.6);
      if (h.ground && !hold && (wall || gap || (foe && go) || climb || p.jump)) hold = 24; if (hold) { hold--; I.a = hold > 1 ? 1 : 0; }
    } else {
      const cy = (h.y + h.h / 2) / T, dy = p.y - cy; if ((p.use ? w.near && Math.hypot(dx, dy) < 1.4 : Math.hypot(dx, dy) < (p.close || .45)) && (!p.wait || p.wait(w, h))) { next(); step(); continue; } if (Math.abs(dx) > .12) I[dx > 0 ? 'r' : 'l'] = 1; if (Math.abs(dy) > .12) I[dy > 0 ? 'd' : 'u'] = 1;
    }
    still = Math.abs(h.x - lx) + Math.abs(h.y - ly) < .6 ? still + 1 : 0; lx = h.x; ly = h.y; if (still > 900) { notes.push(['stuck', w.R.name, cx, foot, i]); break; } step();
  }
  const h = w.hero; return { end: w.end || null, secs: Math.round(t / 60), step: i, of: plan.length, hits, tries, room: w.R.name, vars: [...w.vars], total: [...w.total], at: h && [+(h.x / 16).toFixed(1), +((h.y + h.h) / 16).toFixed(1)], notes };
};
