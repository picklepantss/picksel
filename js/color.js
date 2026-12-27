'use strict';
/* Picksel — Color system: living palette, ramps, moods, value view.
   Pixels keep full RGBA; the palette is linked to art BY COLOR. Editing a swatch recolors every pixel of that
   color in every asset. Moods and value view are display-time mappings, so art is never duplicated. */

const rgbKey = c => c & 0xFFFFFF;
const luma = c => 0.299 * R(c) + 0.587 * G(c) + 0.114 * B(c);
function rgb2hsl(c) {
  const r = R(c) / 255, g = G(c) / 255, b = B(c) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hh = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; }
  return [hh, s, l];
}
function hsl2rgb(hh, s, l, a = 255) {
  hh = ((hh % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  return pack(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255), a);
}

/* ---------- ramps ---------- */
const PRESET_RAMPS = { 'Endesga 32': 'be4a2f a22633 f77622 63c74d 124e89 ffffff ff0044 68386c e8b796' };
function defaultRampsFor(pal) {
  const keys = new Set(pal.map(rgbKey));
  return hexList(PRESET_RAMPS['Endesga 32']).map(rgbKey).filter(k => keys.has(k));
}
function isRampStart(i) { return i === 0 || project.rampStarts.includes(rgbKey(project.palette[i])); }
function rampOfIndex(i) { let a = i; while (a > 0 && !isRampStart(a)) a--; let b = i + 1; while (b < project.palette.length && !isRampStart(b)) b++; return [a, b]; }
function rampGroups() { const g = []; project.palette.forEach((c, i) => { if (!g.length || isRampStart(i)) g.push([]); g.at(-1).push(i); }); return g; }
// Shade: move one step lighter/darker by luminance, staying inside the pixel's ramp.
function shadeStep(old, dir) {
  const k = palIndex(old); if (k < 0) return;
  const [a, b] = rampOfIndex(k), idx = []; for (let i = a; i < b; i++) idx.push(i);
  idx.sort((x, y) => luma(project.palette[y]) - luma(project.palette[x]));
  const p = idx.indexOf(k) + dir; if (p < 0 || p >= idx.length) return;
  return ((project.palette[idx[p]] & 0xFFFFFF) | (old & 0xFF000000)) >>> 0;
}
// Hue-shifted ramp: shadows lean toward blue, highlights toward yellow.
function genRamp(base, n, hueShift, satMul, range) {
  const [hh, s, l] = rgb2hsl(base), toYellow = Math.sign(((60 - hh + 540) % 360) - 180) || 1, out = [];
  const lo = clamp(l - range / 2, 0.05, 0.9), hi = clamp(l + range / 2, lo + 0.05, 0.97);
  for (let t = 0; t < n; t++) {
    const u = n === 1 ? 0.5 : t / (n - 1);
    const sat = clamp(s * satMul * (1 - 0.35 * Math.abs(u - 0.5) * 2) + (u < 0.5 ? 0.06 : 0), 0, 1);
    out.push(hsl2rgb(hh + toYellow * hueShift * (u - 0.5), sat, lo + (hi - lo) * u));
  }
  return out;
}

/* ---------- moods ---------- */
const MOOD_PRESETS = {
  Night: { hue: 0, sat: 0.7, light: 0.62, tint: pack(27, 42, 96), tintAmt: 0.35 },
  Dusk: { hue: -8, sat: 0.95, light: 0.82, tint: pack(255, 122, 74), tintAmt: 0.22 },
  Overcast: { hue: 0, sat: 0.55, light: 0.86, tint: pack(108, 122, 137), tintAmt: 0.2 },
  'Bright noon': { hue: 0, sat: 1.1, light: 1.08, tint: pack(255, 242, 176), tintAmt: 0.12 },
  Sepia: { hue: 0, sat: 0.15, light: 0.95, tint: pack(138, 90, 43), tintAmt: 0.45 },
  Custom: { hue: 0, sat: 1, light: 1, tint: pack(255, 255, 255), tintAmt: 0 },
};
let moodVer = 0, mapCache = { key: '', fn: null }, swEdit = null;
const activeMood = () => (project.moods || []).find(m => m.id === project.activeMood) || null;
function moodColor(c, m) {
  const o = m.over[rgbKey(c)]; if (o != null) return (o | 0xFF000000) >>> 0;
  const a = m.adj, [hh, s, l] = rgb2hsl(c), t = hsl2rgb(hh + a.hue, s * a.sat, l * a.light), k = a.tintAmt;
  return pack(Math.round(R(t) * (1 - k) + R(a.tint) * k), Math.round(G(t) * (1 - k) + G(a.tint) * k), Math.round(B(t) * (1 - k) + B(a.tint) * k));
}
function makeMapFn(m, edit, value) {
  if (!m && !edit && !value) return null;
  const cache = new Map(), from = edit ? rgbKey(edit.from) : -1, to = edit ? rgbKey(S.fg) : 0;
  return c => {
    const a = c & 0xFF000000; if (!a) return c;
    const k = c & 0xFFFFFF; let v = cache.get(k);
    if (v === undefined) {
      let x = k === from ? to : k;
      if (m) x = rgbKey(moodColor(x | 0xFF000000, m));
      if (value) { const y = Math.round(luma(x)); x = y | (y << 8) | (y << 16); }
      v = x; cache.set(k, v);
    }
    return (v | a) >>> 0;
  };
}
// A room that has its own hour is shown the way the game shows it. '-' means: the colors as they were drawn.
const moodOf = a => { const own = a && a.kind === 'map' && roomSet(a).mood; return own === '-' ? null : own ? (project.moods || []).find(m => m.id === own) || null : activeMood(); };
function displayFn() {
  const m = moodOf(doc), key = moodVer + ':' + (m ? m.id : '') + ':' + (swEdit ? swEdit.from + '>' + S.fg : '') + ':' + !!S.valueView;
  if (mapCache.key !== key) mapCache = { key, fn: makeMapFn(m, swEdit, S.valueView) };
  return mapCache.fn;
}
function mapArr(arr, fn) { if (!fn) return arr; const o = new Uint32Array(arr.length); for (let i = 0; i < arr.length; i++) o[i] = fn(arr[i]); return o; }
const shown = c => { const fn = displayFn(); return fn ? fn(c | 0) : c; };
function moodFnById(id) { const m = (project.moods || []).find(x => x.id === id); return m ? makeMapFn(m, null, false) : null; }

/* ---------- project-level undo (palette, ramps, moods, recolors) ---------- */
function projState() { return { palette: project.palette.slice(), moods: JSON.parse(JSON.stringify(project.moods || [])), rampStarts: project.rampStarts.slice(), shown: project.activeMood || null }; }
function setProjState(st) { project.palette = st.palette.slice(); project.moods = JSON.parse(JSON.stringify(st.moods)); project.rampStarts = st.rampStarts.slice(); if (project.activeMood && !activeMood()) project.activeMood = null; moodVer++; }
function projUndo(label, fn) {
  commitFloat(); const before = projState(), cels = [];
  if (fn(cels) === false) return;
  pushUndo({ type: 'proj', aid: null, before, after: projState(), cels }, label);
  moodVer++; dirty(); refreshColorUI();
}
function applyProjEntry(e, dir) {
  const to = dir < 0 ? e.before : e.after; setProjState(to); if (e.before.shown !== e.after.shown) project.activeMood = to.shown; // the step that put a mood on or away; all others leave alone what you look at
  for (const ch of e.cels) {
    const a = project.assets.find(x => x.id === ch.aid), l = a && a.layers.find(x => x.id === ch.lid);
    if (l) l.cels[ch.f] = (dir < 0 ? ch.before : ch.after).slice();
  }
}
function refreshColorUI() { buildPalette(); updColors(); renderSheet(); updMoodPill(); req(); }

/* ---------- living palette ---------- */
function recolorEverywhere(from, to, label = 'Recolor') {
  const fk = rgbKey(from), tk = rgbKey(to); let px = 0;
  if (fk === tk && A(from) === A(to)) return;
  projUndo(label, cels => {
    for (const a of project.assets) for (const l of a.layers) l.cels.forEach((c, f) => {
      if (!c) return; let before = null;
      for (let i = 0; i < c.length; i++) { const v = c[i]; if ((v >>> 24) && (v & 0xFFFFFF) === fk) { if (!before) before = c.slice(); c[i] = (tk | (v & 0xFF000000)) >>> 0; px++; } }
      if (before) cels.push({ aid: a.id, lid: l.id, f, before, after: c.slice() });
    });
    project.palette = project.palette.map(c => rgbKey(c) === fk ? to : c);
    project.rampStarts = project.rampStarts.map(k => k === fk ? tk : k);
    for (const m of project.moods || []) if (m.over[fk] != null) { m.over[tk] = m.over[fk]; delete m.over[fk]; }
  });
  toast(px ? `Recolored ${px} pixel${px > 1 ? 's' : ''} across the project` : 'Swatch updated');
}
// Only in the thing on screen: all its layers and frames. The palette keeps the color, others may use it.
function recolorHere(from, to) {
  let n = 0; const fk = rgbKey(from), tk = rgbKey(to); structural(() => { for (const l of doc.layers) for (const c of l.cels) if (c) for (let i = 0; i < c.length; i++) if (c[i] >>> 24 && (c[i] & 0xFFFFFF) === fk) { c[i] = (tk | (c[i] & 0xFF000000)) >>> 0; n++; } return n > 0; }, 'Recolor ' + doc.name);
  toast(n ? `Recolored ${n} pixel${n > 1 ? 's' : ''} in ${doc.name}` : `${doc.name} does not use this color`);
}
function startSwatchEdit(i) {
  swEdit = { i, from: project.palette[i], prevFg: S.fg }; S.fg = project.palette[i]; saveS(); moodVer++;
  if (sheetName === 'color') renderSheet(); else openSheet('color', 'Color', colorSheet);
  updColors(); req();
}
function finishSwatchEdit(apply) { // leaving the page keeps what you see, as a step: only Cancel puts it back
  const e = swEdit; if (!e) return; swEdit = null; moodVer++;
  if (apply && S.fg !== e.from) recolorEverywhere(e.from, S.fg);
  else { S.fg = e.prevFg; saveS(); refreshColorUI(); }
}

/* ---------- ramp builder ---------- */
function rampBuilder() {
  const base = S.fg;
  return dialog((box, close) => {
    const st = { n: 5, hue: 40, sat: 1, range: 0.6 };
    const strip = h('div', { style: 'display:flex;height:48px;border-radius:10px;overflow:hidden;margin:6px 0 4px' });
    const draw = () => { strip.innerHTML = ''; for (const c of genRamp(base, st.n, st.hue, st.sat, st.range)) strip.append(h('div', { style: `flex:1;background:${css(c)}` })); };
    const slider = (label, key, min, max, step, fmt) => {
      const v = h('b', { style: 'float:right;font-weight:500' }, fmt(st[key]));
      const inp = h('input', { type: 'range', min, max, step, value: st[key] });
      inp.oninput = () => { st[key] = +inp.value; v.textContent = fmt(st[key]); draw(); };
      return h('label', { class: 'f' }, h('span', {}, label, v), inp);
    };
    box.append(h('h3', {}, 'New ramp'), h('p', {}, 'Built from your current color. Shadows lean cool, highlights lean warm, like hand-picked pixel art ramps.'), strip,
      slider('Steps', 'n', 2, 9, 1, v => v), slider('Hue shift', 'hue', 0, 90, 1, v => v + '°'), slider('Saturation', 'sat', 0.2, 1.6, 0.05, v => Math.round(v * 100) + '%'), slider('Value range', 'range', 0.2, 0.9, 0.02, v => Math.round(v * 100) + '%'),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => {
        const cols = genRamp(base, st.n, st.hue, st.sat, st.range);
        projUndo('New ramp', () => { const have = new Set(project.palette.map(rgbKey)); const add = cols.filter(c => !have.has(rgbKey(c))); if (!add.length) return false; project.palette.push(...add); project.rampStarts.push(rgbKey(add[0])); });
        close(); toast('Ramp added — the Shade tool now steps along it');
      } }, 'Add ramp')));
    draw();
  });
}

/* ---------- mood UI ---------- */
function setMood(id) { project.activeMood = id || null; moodVer++; refreshColorUI(); scheduleSave(); scheduleThumbs(); toast(id ? '◐ ' + activeMood().name : 'Base colors'); }
function newMood(k) { const m = { id: nid(), name: k, adj: { ...MOOD_PRESETS[k] }, over: {} }; projUndo('Add mood', () => { project.moods.push(m); project.activeMood = m.id; }); return m; }
function dropMood(id) { projUndo('Delete mood', () => { project.moods = project.moods.filter(m => m.id !== id); if (project.activeMood === id) project.activeMood = null; }); }
function addMood() { menu('New mood', Object.keys(MOOD_PRESETS).map(k => ({ label: k, fn: () => moodEditor(newMood(k)) }))); }
function moodEditor(m) {
  const before = projState(), nameIn = h('input', { type: 'text', value: m.name }); project.activeMood = m.id; moodVer++; refreshColorUI();
  return dialog((box, close) => {
    const live = () => { moodVer++; req(); buildPalette(); updColors(); scheduleThumbs(); };
    const slider = (label, key, min, max, step, fmt) => {
      const v = h('b', { style: 'float:right;font-weight:500' }, fmt(m.adj[key]));
      const inp = h('input', { type: 'range', min, max, step, value: m.adj[key] });
      inp.oninput = () => { m.adj[key] = +inp.value; v.textContent = fmt(m.adj[key]); live(); };
      return h('label', { class: 'f' }, h('span', {}, label, v), inp);
    };
    const tintSw = h('button', { class: 'sw', 'aria-label': 'Tint with the current color', style: `background:${css(m.adj.tint)};width:40px;height:40px` });
    tintSw.onclick = () => { m.adj.tint = S.fg | 0xFF000000; tintSw.style.background = css(m.adj.tint); live(); };
    box.append(h('h3', {}, 'Mood'), h('p', {}, 'Re-lights every asset in the project without touching the art. Long-press a swatch to set an exact color for this mood.'),
      h('label', { class: 'f' }, h('span', {}, 'Name'), nameIn),
      slider('Hue shift', 'hue', -180, 180, 1, v => v + '°'), slider('Saturation', 'sat', 0, 2, 0.02, v => Math.round(v * 100) + '%'), slider('Brightness', 'light', 0, 1.6, 0.02, v => Math.round(v * 100) + '%'),
      h('div', { class: 'row', style: 'flex-wrap:nowrap;align-items:center;margin-top:6px' }, tintSw, h('span', { style: 'flex:1;color:var(--dim);font-size:13px' }, 'Tint color — tap to use your current color')),
      slider('Tint amount', 'tintAmt', 0, 1, 0.01, v => Math.round(v * 100) + '%'),
      h('div', { class: 'acts' },
        h('button', { class: 'btn dan', onclick: () => close('drop') }, 'Delete'), h('button', { class: 'btn', onclick: () => close('back') }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => close('keep') }, 'Done')));
  }).then(how => { // a tap beside the box keeps what you see, as a step of its own: only Cancel puts it back
    m.name = nameIn.value.trim() || m.name; const after = projState(); setProjState(before); project.activeMood = m.id;
    if (how === 'drop') dropMood(m.id); else if (how !== 'back' && !same(after.moods, before.moods)) projUndo('Edit mood', () => setProjState(after)); else refreshColorUI();
  });
}
function moodMenu() {
  const ms = project.moods || [];
  menu('View colors as', [
    { label: (project.activeMood ? '' : '✓ ') + 'Base colors', fn: () => setMood(null) },
    ...ms.map(m => ({ label: (m.id === project.activeMood ? '✓ ' : '') + m.name, fn: () => setMood(m.id) })),
    { label: (S.valueView ? '✓ ' : '') + 'Value check (grayscale)', fn: () => { S.valueView = !S.valueView; saveS(); moodVer++; refreshColorUI(); } },
    { label: '+ New mood…', fn: addMood },
    activeMood() ? { label: `Edit "${activeMood().name}"…`, fn: () => moodEditor(activeMood()) } : null,
  ]);
}
function updMoodPill() {
  const p = $('moodPill'); if (!p || !project) return;
  const m = activeMood(), parts = [];
  if (m) parts.push('◐ ' + m.name); if (S.valueView) parts.push('Values'); if (swEdit) parts.push('Editing swatch');
  p.textContent = parts.join(' · '); p.style.display = parts.length ? 'block' : 'none';
}
