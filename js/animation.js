'use strict';
/* A preview is a list of source indices and holds. Apply exactly that list to
   every layer, so the result also travels through GIF, Aseprite and Godot. */
function planLoop(from, to, order, timing) {
  const indices = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (order === 'reverse') indices.reverse();
  if (order === 'repeat') indices.push(...indices);
  if (order === 'bounce') indices.push(...indices.slice(1, -1).reverse());
  return indices.map(i => {
    const old = doc.frames[i].dur;
    const ms = timing === 'slow' ? old * 2 : timing === 'fast' ? old / 2 : 1000 / +timing;
    return { i, dur: timing ? clamp(Math.round(ms), 10, 65535) : old };
  });
}

function applyLoop(from, to, plan) {
  const count = to - from + 1, added = plan.length - count;
  structural(() => {
    const frames = plan.map(({ i, dur }) => ({ ...doc.frames[i], dur }));
    doc.frames.splice(from, count, ...frames);
    for (const layer of doc.layers) {
      const cels = plan.map(({ i }, k) => {
        const source = layer.cels[i];
        return k >= count && source ? source.slice() : source;
      });
      layer.cels.splice(from, count, ...cels);
    }
    // Like moving a frame, reverse changes the art in fixed timeline slots.
    // Inserted frames extend tags containing the end, shifting later tags.
    for (const tag of doc.tags) {
      if (tag.from > to) tag.from += added;
      if (tag.to >= to) tag.to += added;
    }
    cur.frame = from;
  }, 'Edit animation range');
}

function openAnimation() {
  stopPlay();
  commitLive();
  commitFloat();
  const last = doc.frames.length - 1;
  const tag = doc.tags.find(t => cur.frame >= t.from && cur.frame <= t.to);
  let timer, running = false;
  function pause() { running = false; clearTimeout(timer); }

  // A keyboard undo behind the modal could invalidate preview indices.
  const guard = e => {
    if (e.key === 'Escape') $('dlg').click();
    e.stopPropagation();
  };
  window.addEventListener('keydown', guard, true);
  return dialog((box, close) => {
    let from = 0, to = last, plan, pos;
    const canvas = h('canvas', { style: 'display:block;width:100%;height:clamp(82px,18vh,180px);object-fit:contain;image-rendering:pixelated;background:repeating-conic-gradient(#242931 0 25%,#30353e 0 50%) 0 0/16px 16px;border-radius:10px' });
    const readout = h('div', { style: 'font-variant-numeric:tabular-nums;font-size:12px;flex:1' });
    const slider = h('input', { type:'range', min:0, 'aria-label':'Preview frame', style:'height:36px;margin:0;touch-action:none' });
    const play = btn('Play', () => { if (running) pause(); else running = true; show(pos); }, 'pri');
    const select = (name, options) => h('select', { 'aria-label': name }, options.map(([value, label]) => h('option', { value }, label)));
    const range = select('Frame range', [['all', 'All frames'], ['one', 'Current frame'], ...doc.tags.map((t,i) => [i, t.name]), ['custom', 'Custom range']]);
    const order = select('Frame order', [['forward', 'Forward'], ['reverse', 'Reverse'], ['repeat', 'Repeat twice'], ['bounce', 'Ping-pong']]);
    const timing = select('Speed', [['', 'Keep timing'], ['slow', '½ speed'], ['fast', '2× speed'], ...[6,8,10,12,15,20,24,30,60].map(n => [n, n + ' fps'])]);
    const field = (name, control) => h('label', { class:'f', style:'margin:5px 0' }, h('span', {}, name), control);
    const number = () => h('input', { type:'number', inputmode:'numeric', min:1, max:last+1 });
    const first = number(), end = number();
    const summary = h('div', { style:'font-size:13px;color:var(--dim);margin-top:6px' });
    const apply = btn('Apply', () => {
      if (apply.disabled) return;
      pause();
      applyLoop(from, to, plan);
      close();
      closeSheet();
      toast('Updated ' + plan.length + ' frames');
    }, 'pri');

    function show(n) {
      clearTimeout(timer);
      pos = n;
      const { i, dur } = plan[n];
      slider.value = n;
      play.textContent = running ? 'Pause' : 'Play';
      readout.textContent = (n + 1) + ' / ' + plan.length + ' · ' + dur + ' ms';
      arrToCanvas(mapArr(composite(i, { float:false }), displayFn()), doc.w, doc.h, canvas);
      if (running) timer = setTimeout(() => show((pos + 1) % plan.length), dur);
    }
    function preview() {
      first.value = from + 1;
      end.value = to + 1;
      plan = planLoop(from, to, order.value, timing.value);
      slider.max = plan.length - 1;
      const changed = plan.some(({ i, dur }, k) => i !== from + k || dur !== doc.frames[i].dur);
      apply.disabled = !changed;
      apply.style.opacity = changed ? 1 : .45;
      summary.textContent = order.value === 'bounce' && to - from < 2
        ? 'Ping-pong needs 3 frames to add a return trip.'
        : plan.length + ' frames · ' + (plan.reduce((sum, f) => sum + f.dur, 0) / 1000).toFixed(3) + ' s · All layers';
      if (plan.length === 1) pause();
      play.disabled = plan.length === 1;
      show(0);
    }
    range.onchange = () => {
      const t = doc.tags[range.value];
      if (t) { from = clamp(Math.floor(t.from), 0, last); to = clamp(Math.floor(t.to), from, last); }
      if (range.value === 'one') from = to = cur.frame;
      if (range.value === 'all') { from = 0; to = last; }
      preview();
    };
    first.onchange = end.onchange = e => {
      range.value = 'custom';
      const frame = clamp(Math.round(+e.target.value) - 1, 0, last);
      if (e.target === first) { from = frame; to = Math.max(to, from); }
      else { to = frame; from = Math.min(from, to); }
      preview();
    };
    order.onchange = timing.onchange = preview;
    slider.oninput = () => { pause(); show(+slider.value); };
    box.append(h('h3', {}, 'Animation range'), canvas, slider,
      h('div', { class:'row' }, readout, play),
      h('div', { style:'display:grid;grid-template-columns:minmax(0,2fr) 1fr 1fr;gap:6px' }, field('Range', range), field('From', first), field('To', end)),
      h('div', { class:'grid2' }, field('Order', order), field('Speed', timing)), summary,
      h('div', { class:'acts' }, btn('Cancel', () => close()), apply));
    range.value = tag ? String(doc.tags.indexOf(tag)) : 'all';
    range.onchange();
  }).finally(() => {
    pause();
    window.removeEventListener('keydown', guard, true);
  });
}
