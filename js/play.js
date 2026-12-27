'use strict';
// Snapshot only the playable room. All movement, pickups and resets stay outside the document.
async function openPlay() {
  const room = doc, ts = tsOf(room);
  if (!ts) return toast('Open a room with a tileset first');
  stopPlay();
  const sprites = partSources(), placed = sprites.filter(a => room.objects?.some(o => o.src === a.id));
  const foreground = placed.filter(a => room.objects.some(o => !o.back && o.src === a.id));
  const candidates = foreground.filter(a => !/^(coins?|spikes?)\b/i.test(a.name));
  const named = a => /^(hero|player)\b/i.test(a.name);
  const suggested = candidates.find(named) || (candidates.length === 1 ? candidates[0] : sprites.find(a => named(a) && !placed.includes(a)));
  const key = 'picksel.play.' + room.id;
  let prefs;
  try { prefs = JSON.parse(localStorage.getItem(key)); } catch {}
  // Offer the newly placed player after a first run with the test bot.
  if (prefs && !prefs.hero && suggested && prefs.suggestion !== suggested.id) prefs.hero = suggested.id;
  const field = (key, label, options, fallback) => ({ key, label, type: 'select', options,
    value: options.some(([id]) => id === prefs?.[key]) ? prefs[key] : fallback });
  const choices = list => list.map(a => [a.id, a.name]);
  const objects = [['', 'None'], ...choices(placed)];
  const r = await ask('Play room', [
    field('mode', 'Movement', [['jump','Platformer'],['walk','Top-down']], 'jump'),
    field('hero', 'Player', [['','Test bot'], ...choices(sprites)], suggested?.id || ''),
    field('coin', 'Collect all', objects, foreground.find(a => /^coins?\b/i.test(a.name))?.id || ''),
    field('trap', 'Hazard', objects, foreground.find(a => /^spikes?\b/i.test(a.name))?.id || '')
  ], 'Play', 'Place a player with Objects to set the start. Use Tiles → Collision for walls and platforms. Press ▼ to drop through one-way ledges. Collect every pickup to win. Hazards restart the run. Tag player frames Idle, Run or Jump to animate movement.');
  if (!r || room !== doc) return;
  const roles = [r.hero, r.coin, r.trap].filter(Boolean);
  if (new Set(roles).size !== roles.length) return toast('Choose a different sprite for each role');
  const hero = sprites.find(a => a.id === r.hero);
  if (hero && (hero.w > room.w || hero.h > room.h)) return toast('Player is bigger than the room');
  try { localStorage.setItem(key, JSON.stringify({...r,suggestion:suggested?.id})); } catch {}
  closeSheet();
  try {
    const game = gameSnapshot(room, ts, r);
    await runPickselGame(game, () => {
      const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Picksel</title><body><script>('
        + runPickselGame.toString() + ')(' + JSON.stringify(game).replace(/</g, '\\u003c') + ')</script>';
      deliver(new Blob([html], {type:'text/html'}), safeName(room.name) + '.html');
    });
  } catch (err) { toast(err.message || 'Cannot load game'); }
}

function gameSnapshot(room, ts, r) {
  const {w,h,cols,rows,tiles,tile:{w:tw,h:th}} = room, fn = displayFn();
  const png = (a, i) => {
    const pixels = mapArr(composite(i, {float:false}, a), fn);
    const canvas = arrToCanvas(pixels, a.w, a.h);
    const url = canvas.toDataURL();
    canvas.width = 0;
    if (url === 'data:,') throw Error('Image too large to play');
    return url;
  };
  const actors = {}, items = [];
  let start, budget = 8000000;
  for (const role of ['hero','coin','trap']) {
    const a = partSources().find(a => a.id === r[role]);
    if (!a) continue;
    budget -= a.w * a.h * a.frames.length;
    if (budget < 0) throw Error('Try smaller animated sprites');
    actors[role] = {w:a.w,h:a.h,tags:a.tags || [],frames:a.frames.map((f,i) => ({url:png(a,i), dur:Math.max(10,f.dur || 100)}))};
  }
  const objects = (room.objects || []).filter(o => {
    const pos = {x:o.x,y:o.y,flip:!!o.flip};
    if (o.src === r.hero && !start) { start = pos; return false; }
    if (o.src === r.coin || o.src === r.trap) {
      items.push({...pos, role:o.src === r.coin ? 'coin' : 'trap'});
      return false;
    }
    return true;
  });
  const walls = Array.from(tiles, t => t < 0 ? 0 : COLL.indexOf(ts.tileProps?.[t] || null));
  return {w,h,cols,rows,tw,th,walls,start,actors,items,platform:r.mode === 'jump',name:room.name,background:png({...room,objects},0)};
}

// Kept self-contained so exported games share the exact same renderer, controls and physics.
async function runPickselGame(game, download) {
  const {w,h,tw,th,cols,rows,walls,start,platform,actors,items} = game;
  const load = async url => { const img = new Image(); img.src = url; await img.decode(); return img; };
  const bg = await load(game.background);
  const animation = {};
  for (const [role, a] of Object.entries(actors)) {
    const frames = await Promise.all(a.frames.map(f => load(f.url)));
    function clip(from,to) {
      const durations = a.frames.slice(from,to+1).map(f => f.dur);
      const total = durations.reduce((v,d) => v+d,0);
      return time => {
        let t = time % total;
        const i = durations.findIndex(d => (t -= d) < 0);
        return frames[from+Math.max(0,i)];
      };
    }
    const all = clip(0,frames.length-1);
    const tagged = name => {
      const tag = a.tags.find(t => name.test(t.name));
      return tag && tag.from >= 0 && tag.to >= tag.from && tag.to < frames.length ? clip(tag.from,tag.to) : null;
    };
    const idle = tagged(/^idle$/i), run = tagged(/^(run|walk)$/i), jump = tagged(/^jump$/i);
    animation[role] = time => {
      if (role !== 'hero') return all(time);
      if (platform && vy && jump) return jump(time);
      if (down(0) || down(1) || vy) return (run || all)(time);
      return idle ? idle(time) : frames[0];
    };
  }
  // A thin collision strip should not shrink the bot, jump or viewport.
  const unitY = Math.max(th, Math.min(tw, Math.ceil(h/11)));
  const W = actors.hero?.w || Math.min(w,Math.ceil(tw*.7)), H = actors.hero?.h || Math.min(h,unitY);
  const inset = Math.floor(W*.14), top = Math.floor(H*.08);
  let dropRow = -1;
  // Half-open AABBs. Only downward sweeps from above can hit one-way platforms.
  function blocked(x,y,prevBottom = Infinity) {
    if (x < 0 || y < 0 || x+W > w || y+H > h) return true;
    for (let ty = Math.floor((y+top)/th); ty < rows && ty*th < y+H; ty++) {
      for (let tx = Math.floor((x+inset)/tw); tx < cols && tx*tw < x+W-inset; tx++) {
        const type = walls[ty*cols+tx];
        if (type === 1 || (platform && type === 2 && ty !== dropRow && prevBottom <= ty*th)) return true;
      }
    }
    return false;
  }
  let spawn = start;
  if (!spawn || blocked(spawn.x,spawn.y)) {
    spawn = null;
    for (let i=0; i<cols && !spawn; i++) for (let j=rows; j>0; j--) {
      const x = i*tw, y = j*th-H;
      if (!blocked(x,y)) { spawn = {x,y}; break; }
    }
  }
  if (!spawn) throw Error('No free space for this player');
  const root = document.createElement('div');
  root.id = 'pkGame';
  root.innerHTML = `<style>
    #pkGame {position:fixed;inset:0;z-index:45;display:grid;grid-template-rows:auto minmax(0,1fr) auto;
      background:#101216;color:#e8eaef;font:600 14px system-ui,sans-serif;touch-action:none;user-select:none;
      -webkit-user-select:none;-webkit-touch-callout:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
    #pkGame header,#pkGame footer {display:flex;align-items:center;padding:8px;gap:6px;background:#1f2228}
    #pkGame b {flex:1;text-align:center;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
    #pkGame button {border:none;border-radius:14px;background:#323741;color:inherit;padding:0 13px;
      height:44px;font:inherit;cursor:pointer;touch-action:none}
    #pkGame footer {gap:8px;padding:12px;justify-content:center}
    #pkGame footer button {height:clamp(48px,10vh,80px);width:min(20vw,92px);font-size:23px}
    #pkGame button.jump {background:#9bd35a;color:#14200a;font-size:17px;width:min(29vw,132px)}
    #pkGame button:active,#pkGame button.held {background:#fff;color:#16181c}
    #pkGame i {flex:1;max-width:240px}
    #pkGame section {display:grid;place-items:center;min-height:0;overflow:hidden}
    #pkGame canvas {image-rendering:pixelated;background:#19223b}
    @media(max-height:450px){#pkGame footer,#pkGame header{padding:4px 12px}}
  </style><header><b></b><button>Restart</button></header><section><canvas></canvas></section>
  <footer><button aria-label="Left">◀</button><button aria-label="Right">▶</button><i></i>${platform ?
    '<button class="jump">Jump</button><button aria-label="Drop through platform">▼</button>' : '<button aria-label="Up">▲</button><button aria-label="Down">▼</button>'}</footer>`;
  document.body.append(root);
  const header = root.querySelector('header'), label = root.querySelector('b');
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const pad = [...root.querySelectorAll('footer button')];
  const count = items.filter(o => o.role === 'coin').length;
  const held = new Map(), collected = new Set();
  let x,y,vy,flip,grace,buffer,won,elapsed,raf,last,acc = 0;
  function score() {
    won = count > 0 && collected.size === count;
    label.textContent = won ? '★ Clear! ' + (elapsed/1000).toFixed(1) + 's' :
      count ? '◆ ' + collected.size + ' / ' + count : game.name;
  }
  function reset() {
    x = spawn.x; y = spawn.y; flip = !!spawn.flip;
    dropRow = -1; buffer = vy = elapsed = 0;
    grace = blocked(x,y+.01,y+H) ? .1 : 0;
    collected.clear(); score();
  }
  reset();
  header.querySelector('button').onclick = reset;
  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown',keyboard,true);
    window.removeEventListener('keyup',keyboard,true);
    window.removeEventListener('blur',blur);
    root.remove();
  }
  if (download) {
    const back = document.createElement('button'), save = document.createElement('button');
    back.textContent = 'Edit'; back.onclick = close;
    save.textContent = 'HTML ↓'; save.onclick = () => { close(); download(); };
    header.prepend(back); header.append(save);
  } else document.title = game.name;
  const down = i => pad[i]?.classList.contains('held');
  function press(id,i) {
    if (i === 3 && platform && grace > 0) {
      dropRow = Math.round((y+H)/th);
      grace = buffer = 0;
    }
    if (i === 2 && platform && !down(2)) buffer = .13;
    if (i == null) held.delete(id); else held.set(id,i);
    const active = new Set(held.values());
    pad.forEach((btn,j) => btn.classList.toggle('held',active.has(j)));
  }
  pad.forEach((btn,i) => {
    btn.onpointerdown = e => { e.preventDefault(); btn.setPointerCapture(e.pointerId); press(e.pointerId,i); };
    btn.onpointermove = e => {
      if (!held.has(e.pointerId)) return;
      const j = pad.indexOf(document.elementFromPoint(e.clientX,e.clientY));
      if (j >= 0 && j !== held.get(e.pointerId)) press(e.pointerId,j);
    };
    btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = e => press(e.pointerId,null);
  });
  function keyboard(e) {
    e.stopImmediatePropagation();
    if (e.key === 'Escape' && download) return close();
    const i = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key);
    const j = e.code === 'Space' ? 2 : i >= 0 ? i : ['KeyA','KeyD','KeyW','KeyS'].indexOf(e.code);
    if (j < 0) return;
    e.preventDefault(); if (!e.repeat) press(e.code,e.type === 'keydown' ? j : null);
  }
  function blur() { held.clear(); press(null,null); buffer = 0; }
  window.addEventListener('keydown',keyboard,true);
  window.addEventListener('keyup',keyboard,true);
  window.addEventListener('blur',blur);

  // Fixed 120 Hz simulation with subpixel steps even on very large tiles.
  const dt = 1/120;
  function step() {
    if (won) return;
    elapsed += dt*1000;
    const dx = +down(1) - +down(0);
    if (dx) flip = dx < 0;
    if (platform) {
      if (y+H > dropRow*th+1) dropRow = -1;
      if (buffer > 0 && grace > 0) { vy = -15.4; grace = buffer = 0; }
      grace -= dt; buffer -= dt;
      vy = Math.min(22,vy+36*dt);
    } else vy = (+down(3) - +down(2))*6;
    const scale = dt / (!platform && dx && vy ? Math.SQRT2 : 1);
    const mx = dx*6*tw*scale, my = vy*unitY*scale;
    const n = Math.max(1,Math.ceil(Math.max(Math.abs(mx),Math.abs(my))));
    for (let i=0;i<n;i++) {
      if (!blocked(x+mx/n,y)) x += mx/n;
      if (!blocked(x,y+my/n,y+H)) y += my/n;
      else { if (my>0) grace = .1; vy = 0; }
    }
    for (const o of items) {
      const a = actors[o.role];
      if (collected.has(o) || x+W-inset <= o.x || x+inset >= o.x+a.w || y+H <= o.y || y+top >= o.y+a.h) continue;
      if (o.role === 'trap') return reset();
      collected.add(o); score();
    }
  }
  function render(time) {
    acc += Math.min(.08,(time-(last ?? time))/1000); last = time;
    while (acc >= dt) { step(); acc -= dt; }
    const area = canvas.parentElement, portrait = area.clientHeight > area.clientWidth;
    const vw = Math.min(w,Math.max((portrait ? 13 : 20)*tw,2*W)), vh = Math.min(h,Math.max(12*unitY,2*H));
    if (canvas.width !== vw || canvas.height !== vh) { canvas.width = vw; canvas.height = vh; }
    const zoom = Math.min(area.clientWidth/vw,area.clientHeight/vh);
    canvas.style.width = vw*zoom+'px'; canvas.style.height = vh*zoom+'px';
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0,0,vw,vh);
    ctx.save();
    ctx.translate(-Math.max(0,Math.min(w-vw,Math.round(x+(W-vw)/2))),-Math.max(0,Math.min(h-vh,Math.round(y+(H-vh)/2))));
    ctx.drawImage(bg,0,0);
    function draw(role,x,y,flip) {
      ctx.save();
      const width = actors[role]?.w || W;
      ctx.translate(Math.round(x)+(flip ? width : 0),Math.round(y));
      if (flip) ctx.scale(-1,1);
      if (animation[role]) ctx.drawImage(animation[role](elapsed),0,0);
      else {
        ctx.fillStyle = '#9bd35a'; ctx.fillRect(0,0,W,H);
        ctx.fillStyle = '#16181c'; ctx.fillRect(Math.floor(W*.5),Math.floor(H*.25),Math.ceil(W*.4),Math.floor(H*.25));
      }
      ctx.restore();
    }
    for (const o of items) if (!collected.has(o)) draw(o.role,o.x,o.y,o.flip);
    draw('hero',x,y,flip);
    ctx.restore();
    raf = requestAnimationFrame(render);
  }
  raf = requestAnimationFrame(render);
}
