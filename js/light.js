'use strict';
/* A single source generates a transparent cel. Preview and final composite
   use the same pixels and blend mode, including for rooms and active moods. */
function lightPixels(out, w, height, p, mask) {
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const angle = p.angle * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
  const shadow = p.mode === 'Shadow', cone = p.mode === 'Lamp';
  const rgb = p.color & 0xffffff, width = p.width / 100;
  const radius = Math.ceil(p.size * (cone ? 1.6 : 1));
  out.fill(0);
  for (let y = Math.max(0, p.y - radius); y <= Math.min(height - 1, p.y + radius); y++) {
    const dy = (y - p.y) / p.size;
    for (let x = Math.max(0, p.x - radius); x <= Math.min(w - 1, p.x + radius); x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const dx = (x - p.x) / p.size;
      const u = dx * cos - dy * sin, v = dy * cos + dx * sin;
      let value;
      if (cone) {
        // Bulb halo, widening beam and reflected pool on the ground.
        const halo = 1 / (1 + 200 * (u*u + v*v));
        const edge = Math.abs(u) / (.025 + Math.max(0, v) * width);
        const beam = v > 0 && v < 1 ? clamp((1 - edge) * 4, 0, 1) * (.68 - .49*v) : 0;
        const pool = Math.max(0, 1 - u*u/(width*width) - 180*(v-.96)**2);
        value = Math.min(1, halo + beam + pool * .35);
      } else if (shadow) {
        value = clamp(2 * (1 - u*u - v*v/(width*width)), 0, 1);
      } else {
        value = Math.max(0, 1 - Math.sqrt(dx*dx + dy*dy)) ** 2;
      }
      if (!value) continue;
      if (p.finish !== 'Soft') {
        const threshold = p.finish === 'Dither' ? (bayer[(y & 3)*4 + (x & 3)] + .5) / 16 : .5;
        value = Math.floor(value * 8 + threshold) / 8;
      }
      const alpha = Math.round(2.55 * p.power * value);
      if (alpha) out[i] = (alpha << 24) | rgb;
    }
  }
}

async function openLight() {
  if (stroke) return;
  stopPlay(); commitFloat(); closeSheet();
  const {w, h: height} = doc, bounds = sel || {x0:0, x1:w-1, y0:0, y1:height-1};
  const span = bounds.y1 - bounds.y0 + 1;
  const p = { mode:'Lamp', color:fromHex('ffb653'), finish:'Dither', power:76,
    x:Math.floor((bounds.x0 + bounds.x1)/2), y:bounds.y0 + Math.floor(span*.15),
    size:Math.max(1, Math.round(span*.7)), angle:0, width:42, all:false };
  const base = composite(cur.frame), pixels = new Uint32Array(base.length), preview = base.slice();
  const blend = () => p.mode === 'Shadow' ? 'multiply' : 'screen';
  const canvas = h('canvas', {style:'display:block;image-rendering:pixelated;touch-action:none;cursor:crosshair;background:#151723;margin:auto;width:min(100%, '+(w / height * 29)+'vh);height:auto'});
  let raf = 0;
  function paint() {
    raf = 0;
    lightPixels(pixels, w, height, p, sel?.mask);
    preview.set(base);
    const mode = blend();
    for (let i = 0; i < pixels.length; i++) if (pixels[i]) blendPx(preview, i, pixels[i], 255, mode);
    arrToCanvas(mapArr(preview, displayFn()), w, height, canvas);
  }
  function update() { if (!raf) raf = requestAnimationFrame(paint); }
  function position(e) {
    const r = canvas.getBoundingClientRect();
    p.x = clamp(Math.floor((e.clientX-r.left)*w/r.width), 0, w-1);
    p.y = clamp(Math.floor((e.clientY-r.top)*height/r.height), 0, height-1);
    update();
  }
  ownTouch(canvas).onpointerdown = e => { canvas.setPointerCapture(e.pointerId); position(e); };
  canvas.onpointermove = e => { if (canvas.hasPointerCapture(e.pointerId)) position(e); };
  function keys(e) {
    e.stopPropagation();
    if (e.key === 'Escape') $('dlg').click();
  }
  window.addEventListener('keydown', keys, true);
  try {
    await dialog((box, close) => {
      const palette = h('div', {style:'display:flex;gap:5px;overflow-x:auto;padding:6px 0;touch-action:pan-x'});
      const warm = p.color, night = fromHex('171331');
      const colors = [...new Set([warm, fromHex('9edcff'), night, S.fg, ...project.palette])];
      function markColor() {
        colors.forEach((c, i) => palette.children[i].style.borderColor = c === p.color ? 'white' : 'transparent');
      }
      colors.forEach(c => palette.append(h('button', {class:'sw', 'aria-label':hex(c),
        style:'width:36px;height:36px;background:'+hex(c), onclick:() => { p.color = c; markColor(); update(); }})));
      markColor();
      function choices(key, values) {
        const row = h('div', {class:'row', style:'flex-wrap:nowrap'});
        function mark() {
          values.forEach((s,i) => row.children[i].classList.toggle('on', p[key] === s));
        }
        values.forEach(s => row.append(h('button', {class:'chip', style:'flex:1;justify-content:center;height:38px;padding:0 3px',
          onclick:() => {
            if (key === 'mode') {
              if (s === 'Shadow' && p.mode !== s) p.color = night;
              else if (p.mode === 'Shadow' && s !== p.mode) p.color = warm;
              markColor();

              angle.style.display = width.style.display = s === 'Glow' ? 'none' : 'flex';
            }
            p[key] = s; mark(); update();
          }}, s)));
        mark(); return row;
      }
      function slider(label, key, min, max, unit) {
        const val = h('span', {style:'width:51px;text-align:right;font-variant-numeric:tabular-nums'}, p[key]+unit);
        const input = h('input', {type:'range', min, max, value:p[key], style:'flex:1;min-width:0;height:34px', 'aria-label':label});
        input.oninput = () => { p[key] = +input.value; val.textContent = p[key]+unit; update(); };
        return h('label', {class:'row', style:'font-size:13px;flex-wrap:nowrap'}, h('span', {style:'width:57px'}, label), input, val);
      }
      const angle = slider('Angle','angle',-180,180,'°'), width = slider('Spread','width',5,100,'%');
      function apply() {
        lightPixels(pixels, w, height, p, sel?.mask);
        if (isEmpty(pixels)) return toast('Move the light onto your art');
        structural(() => {
          const layer = mkLayer(p.mode, doc.frames.length);
          layer.blend = blend();
          layer.cels = layer.cels.map((_, i) => p.all || i === cur.frame ? pixels.slice() : null);
          cur.layer = doc.layers.push(layer) - 1;
        }, 'Add ' + p.mode.toLowerCase());
        close(true);
        toast(p.mode + ' layer added');
      }
      box.append(h('h3', {}, 'Lighting'), canvas,
        h('p', {style:'font-size:12px;text-align:center'}, 'Drag to place' + (sel ? ' · Inside selection only' : '')),
        choices('mode', ['Lamp','Glow','Shadow']), palette,
        slider('Size','size',1,Math.ceil(Math.hypot(w,height)),'px'),
        slider('Power','power',1,100,'%'), angle, width, choices('finish',['Dither','Bands','Soft']));
      if (doc.frames.length > 1) box.append(toggleRow('All frames', null, () => p.all, v => { p.all = v; }));
      box.append(h('div', {class:'acts'}, btn('Cancel', () => close(null)), btn('Add layer', apply, 'pri')));
      paint();
    });
  } finally {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', keys, true);
    if (canvas.isConnected) canvas.parentElement.replaceChildren();
  }
}
