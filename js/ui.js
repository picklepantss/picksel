'use strict';
/* Picksel — UI helpers, top bar, tools, palette bar, timeline, preview, layers & color sheets. Files share one global scope; load order is set in index.html. */
/* ---------------- UI helpers ---------------- */
let toastT = 0;
// Long enough to read, at the top of the canvas where no finger is.
function hush() { clearTimeout(toastT); $('toast').classList.remove('show'); }
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); $('hud').classList.remove('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), clamp(900 + String(msg).length * 42, 1500, 4200)); }
function longPress(el, onLong, onTap) {
  let t = 0, sx = 0, sy = 0, fired = false, active = false;
  el.addEventListener('pointerdown', e => { active = true; fired = false; sx = e.clientX; sy = e.clientY; clearTimeout(t); t = setTimeout(() => { if (active) { fired = true; onLong(e); } }, 480); });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { active = false; clearTimeout(t); } });
  el.addEventListener('pointerup', e => { clearTimeout(t); if (active && !fired && onTap) onTap(e); active = false; });
  el.addEventListener('pointercancel', () => { clearTimeout(t); active = false; });
  el.addEventListener('contextmenu', e => { e.preventDefault(); });
}
function dialog(build) {
  return new Promise(res => {
    const d = $('dlg'), box = $('dlgBox'); box.innerHTML = ''; box.className = 'box';
    const close = v => { d.classList.remove('show'); d.onclick = null; res(v); };
    build(box, close); d.classList.add('show'); placeRows(box); nameFields(box);
    d.onclick = e => { if (e.target === d) close(null); };
  });
}
function ask(title, fields, okLabel = 'OK', msg) {
  return dialog((box, close) => {
    box.append(h('h3', {}, title)); if (msg) box.append(h('p', {}, msg));
    const inputs = {};
    for (const f of fields) {
      let inp;
      const few = f.type === 'select' && f.options.length > 1 && f.options.length <= 5 && f.options.reduce((n, o) => n + o[1].length, 0) <= 44;
      if (few) inp = segField(f.options, f.value);
      else if (f.type === 'select') { inp = h('select', {}, f.options.map(o => h('option', { value: o[0] }, o[1]))); inp.value = f.value; }
      else if (f.type === 'number') inp = numField(f.value ?? 0, { min: f.min ?? 0, max: f.max ?? 9999, step: f.step || 1 });
      else inp = h('input', { type: f.type || 'text', value: f.value ?? '', enterkeyhint: 'done', autocomplete: 'off', placeholder: f.placeholder });
      inputs[f.key] = inp; box.append(h(few || f.type === 'number' ? 'div' : 'label', { class: 'f' }, h('span', {}, f.label), inp));
    }
    const ok = () => { const o = {}; for (const f of fields) { let v = inputs[f.key].value; if (f.type === 'number') v = +v; o[f.key] = v; } close(o); };
    box.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    box.append(h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: ok }, okLabel)));
  });
}
function confirmBox(title, msg, okLabel = 'OK', danger) {
  return dialog((box, close) => {
    box.append(h('h3', {}, title), h('p', {}, msg), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(false) }, 'Cancel'), h('button', { class: 'btn ' + (danger ? 'dan' : 'pri'), onclick: () => close(true) }, okLabel)));
  });
}
function menu(title, items) {
  return dialog((box, close) => {
    box.classList.add('menu'); box.append(h('h3', {}, title));
    for (const it of items) if (it) box.append(h('button', { class: 'btn' + (it.danger ? ' dan' : ''), onclick: () => { close(null); it.fn(); } }, it.label));
    box.append(h('button', { class: 'btn', style: 'justify-content:center;margin-top:14px', onclick: () => close(null) }, 'Cancel'));
  });
}
let sheetBuild = null, sheetName = '', sheetPages = [], sheetFrom = null;
const wide = () => matchMedia('(min-width:820px) and (min-height:501px)').matches;
function openSheet(name, title, build) {
  if (sheetName === name && $('sheet').classList.contains('show')) return closeSheet();
  sheetPages = []; sheetFrom = H && H.cur; showPage(name, title, build);
}
// A page deeper in the same sheet, with a way back.
function pushSheet(name, title, build) {
  if (!$('sheet').classList.contains('show')) return openSheet(name, title, build);
  sheetPages.push({ name: sheetName, title: $('sheetTitle').textContent, build: sheetBuild, at: $('sheetBody').scrollTop, rows: rowsAt($('sheetBody')) }); showPage(name, title, build);
}
function popSheet() { const s = sheetPages.pop(); if (!s) return closeSheet(); showPage(s.name, s.title, s.build, s.rows); $('sheetBody').scrollTop = s.at; }
function showPage(name, title, build, rows = {}) {
  if (name !== 'color') finishSwatchEdit(true);
  sheetName = name; sheetBuild = build; $('sheetTitle').textContent = title; $('sheetBody').scrollTop = 0; $('sheetBack').style.display = sheetPages.length ? '' : 'none'; $('sheet').classList.toggle('deep', !!sheetPages.length); $('sheet').classList.add('show'); if (!wide()) $('scrim').classList.add('show'); renderSheet(rows);
}
function renderSheet(rows) { if (held) { held.late = true; return; } colorSync = null; if (!sheetBuild) return; const b = $('sheetBody'), st = b.scrollTop; rows = rows || rowsAt(b); b.innerHTML = ''; sheetBuild(b); placeRows(b, rows); nameFields(b); b.scrollTop = st; updSheetUndo(); }
// A field is called what the text in front of it says, for VoiceOver and Voice Control too.
function nameFields(b) {
  for (const i of b.querySelectorAll('input:not([aria-label]), select:not([aria-label]), textarea:not([aria-label])')) {
    if (i.closest('label')) continue; const row = i.closest('.f, .gDial, .row'), t = row && row.querySelector('span'); i.setAttribute('aria-label', t && t.firstChild ? t.firstChild.textContent : i.placeholder || '');
  }
}
// Rows of pictures scroll sideways. They stay where they were left, and what was just chosen in them is in sight.
function rowsIn(b) { const seen = {}; return [...b.querySelectorAll('.gStrip')].map(s => { const l = (s.previousElementSibling || s.parentElement).textContent.slice(0, 40); seen[l] = (seen[l] || 0) + 1; return [l + seen[l], s, [...s.children].findIndex(c => c.matches('.on,.cur'))]; }); }
const rowsAt = b => Object.fromEntries(rowsIn(b).map(([k, s, on]) => [k, [s.scrollLeft, on]]));
function placeRows(b, was = {}) {
  for (const [k, s, on] of rowsIn(b)) {
    const w = was[k]; if (w && w[0]) s.scrollLeft = w[0]; if (on < 0 || (w && w[1] === on)) continue;
    const a = s.children[on].getBoundingClientRect(), q = s.getBoundingClientRect(); s.scrollLeft += a.right > q.right ? a.right - q.right + 40 : a.left < q.left ? a.left - q.left - 40 : 0;
  }
}
function updSheetUndo() { $('sheetUndo').style.display = sheetBuild && ['behavior', 'moves', 'move', 'rule', 'game', 'sound', 'song', 'songs', 'rules', 'counters', 'roomset', 'area', 'look', 'pose'].includes(sheetName) && H && sheetFrom != null && H.cur !== sheetFrom && canUndo() ? '' : 'none'; }
function closeSheet() { const had = !!sheetBuild; colorSync = null; sheetBuild = null; sheetName = ''; sheetPages = []; $('sheet').classList.remove('show'); $('scrim').classList.remove('show'); if (had && document.activeElement && $('sheet').contains(document.activeElement)) document.activeElement.blur(); if (had) finishSwatchEdit(true); if (had && typeof sheetGone === 'function') sheetGone(); }
$('scrim').onclick = closeSheet; $('sheetClose').innerHTML = I('close'); $('sheetClose').onclick = closeSheet;
$('sheetBack').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>`; $('sheetBack').onclick = popSheet; $('sheetUndo').innerHTML = I('undo'); $('sheetUndo').onclick = () => { undo(); renderSheet(); };
const toggleRow = (label, sub, get, set) => {
  const t = h('div', { class: 'sw-t' + (get() ? ' on' : '') }), flip = () => { set(!get()); const on = !!get(); t.classList.toggle('on', on); el.setAttribute('aria-checked', on); };
  const el = h('div', { class: 'toggle', role: 'switch', tabindex: '0', 'aria-checked': get() ? 'true' : 'false', onclick: flip, onkeydown: e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } } }, h('span', {}, label, sub ? h('small', {}, sub) : null), t); return el;
};
// Labels are text, never HTML: names people type or import end up in them.
const btn = (label, fn, cls = '', icon, name) => { const b = h('button', { class: 'btn ' + cls, 'aria-label': name, onclick: fn, html: icon ? I(icon) : '' }); b.append(h('span', {}, label)); return b; };

/* ---------------- top bar & tools ---------------- */
function buildStatic() {
  $('bFile').innerHTML = I('menu'); $('bUndo').innerHTML = I('undo'); $('bRedo').innerHTML = I('redo');
  $('bAnim').innerHTML = I('film'); $('bLayers').innerHTML = I('layers'); $('bMore').innerHTML = I('more');
  $('bOnion').innerHTML = I('onion'); $('bAddFrame').innerHTML = I('plus');
  stepsBtn($('bUndo'), -1, undo); stepsBtn($('bRedo'), 1, redo);
  $('bFile').onclick = openFiles;
  $('bLayers').onclick = () => openSheet('layers', 'Layers', layersSheet);
  $('bMore').onclick = () => openSheet('more', 'Canvas & settings', moreSheet);
  applyHand();
  $('bAnim').onclick = () => { S.showTimeline = !S.showTimeline; saveS(); buildTimeline(); };
  longPress($('bPlay'), openAnimation, togglePlay);
  $('bPlay').onclick = e => { if (!e.detail) togglePlay(); };
  $('bGame').innerHTML = I('play'); longPress($('bGame'), playMenu, () => openPlay()); $('bGame').onclick = e => { if (!e.detail) openPlay(); };
  longPress($('bOnion'), () => menu('Onion skin frames', [1, 2, 3].map(n => ({ label: `${n} frame${n > 1 ? 's' : ''} each side`, fn: () => { S.onionN = n; S.onion = true; saveS(); buildTimeline(); req(); } }))),
    () => { S.onion = !S.onion; saveS(); buildTimeline(); req(); });
  $('bAddFrame').onclick = () => addFrame(false);
  $('docName').onclick = openHub;
  $('fgc').onclick = () => openSheet('color', 'Color', colorSheet);
  $('bgc').onclick = swapColors;
  $('moodPill').onclick = moodMenu;
  buildToolbar();

  const pv = $('preview'); pv.onclick = () => { previewPlaying = !previewPlaying; toast(previewPlaying ? 'Preview playing' : 'Preview paused'); };
}
function openHistory() { openSheet('history', 'History', historySheet); }
function updToolVisibility() {
  const isMap = doc && doc.kind === 'map';
  if (!isMap && (S.tool === 'tiles' || S.tool === 'objects')) setTool('pencil'); else buildToolbar();
}
function updTop() {
  updToolVisibility();
  if (doc.kind === 'map') lastRoomId = doc.id;
  $('bUndo').classList.toggle('dis', !canUndo() && !float); $('bRedo').classList.toggle('dis', !canRedo());
  $('docName').innerHTML = ''; $('docName').append(doc.name, h('small', {}, project.assets.length > 1 ? `${project.assets.indexOf(doc) + 1} of ${project.assets.length} ▾` : `${doc.w}×${doc.h} ▾`));
  $('bAnim').classList.toggle('on', !!S.showTimeline); peUndo();
}
function setTool(id, keepFloat) {
  if (!keepFloat && float && id !== 'move' && id !== 'select') commitFloat();
  if (live && id !== S.tool) commitLive();
  if (id !== 'objects') stampSource = null; pickLayerNext = false;
  S.tool = id;
  const g = toolGroups().find(g => g.includes(id)); if (g) { S.groupSel = S.groupSel || {}; S.groupSel[g[0]] = id; }
  saveS(); buildToolbar();
  buildOpts(); if (doc && project && ($('pal').classList.contains('tray') || id === 'objects' || id === 'tiles')) buildPalette(); req();
}
function setSize(n) { S.size = clamp(n, 1, 32); saveS(); if (live) liveDraw(); buildOpts(); req(); }
function chip(label, on, fn, icon, title) { const c = h('button', { class: 'chip' + (on ? ' on' : ''), title, html: icon ? I(icon) : '' }); if (label) c.append(h('span', {}, label)); c.onclick = fn; return c; }
function buildOpts() { const o = $('opts'), key = [S.tool, doc.id, live && live.kind, !!(sel || float)].join(), at = o.dataset.key === key ? o.scrollLeft : 0; fillOpts(o); o.dataset.key = key; o.scrollLeft = at; fadeOpts(); }
function fillOpts(o) {
  o.innerHTML = ''; const t = S.tool, home = !live && !float && !sel && cameFrom && assetById(cameFrom.id);
  const sep = () => h('div', { class: 'sep' }); if (home && home !== doc) o.append(chip('', false, () => studioJump(home, cameFrom.tool), 'back', 'Back to ' + home.name), sep());
  const cb = ['pencil', 'eraser', 'dither'].includes(t) ? customBrush() : null;
  if (['pencil', 'eraser', 'dither'].includes(t) && (S.brushes || []).length) {
    o.append(chip(cb ? '■' : '■ Std', !cb, () => { S.brush = null; saveS(); buildOpts(); req(); }));
    for (const b of S.brushes) { const c = h('button', { class: 'chip' + (S.brush === b.id ? ' on' : ''), 'aria-label': `Brush of my own ${S.brushes.indexOf(b) + 1}` }, brushThumb(b)); longPress(c, () => menu('Custom brush', [{ label: 'Delete brush', danger: true, fn: () => { S.brushes = S.brushes.filter(x => x !== b); if (S.brush === b.id) S.brush = null; saveS(); buildOpts(); } }]), () => { S.brush = b.id; saveS(); buildOpts(); req(); }); o.append(c); }
    if (cb && t === 'pencil') o.append(chip('Brush colors', S.brushColor, () => { S.brushColor = !S.brushColor; saveS(); buildOpts(); }));
    o.append(h('div', { class: 'sep' }));
  }
  if (live) liveOpts(o); if (live && ['repeat', 'text'].includes(live.kind)) return;
  if (t === 'text') o.append(h('span', { class: 'chip note' }, doc.kind === 'map' ? 'Tap where the words go · they become a thing' : 'Tap where the words go'));
  if (SHAPE_TOOLS.includes(t)) o.append(chip('Snap', S.snap !== false, () => { S.snap = S.snap === false; saveS(); buildOpts(); }, null, 'Lock onto ends and clean pixel angles'));
  if (!cb && (BRUSH_TOOLS.includes(t) || ['line', 'spray'].includes(t) || ((t === 'rect' || t === 'ellipse') && !S.filled))) {
    const n = h('b', {}, S.size + 'px'), step = d => { const was = S.size; S.size = clamp(S.size + d, 1, 32); saveS(); n.textContent = S.size + 'px'; if (live) liveDraw(); req(); if ((was > 2) !== (S.size > 2)) setTimeout(buildOpts, 420); };
    o.append(h('div', { class: 'stepper' }, holdBtn('−', () => step(-1), { 'aria-label': 'Smaller brush' }), n, holdBtn('+', () => step(1), { 'aria-label': 'Bigger brush' })));
    if (S.size > 2) o.append(chip(S.round ? '● Round' : '■ Square', false, () => { S.round = !S.round; saveS(); buildOpts(); }));
  }
  if (['pencil', 'eraser', 'dither', 'shade'].includes(t)) {
    const lv = { 0: 'Off', 3: 'Low', 6: 'Med', 10: 'High' }, nx = { 0: 3, 3: 6, 6: 10, 10: 0 };
    o.append(chip('Smooth: ' + (lv[S.smooth] || 'Off'), !!S.smooth, () => { S.smooth = nx[S.smooth] ?? 0; saveS(); buildOpts(); }, null, 'Stabilizer: steadies shaky strokes'));
    if (penSeen && S.size > 1) o.append(chip('Pressure', S.pressure, () => { S.pressure = !S.pressure; saveS(); buildOpts(); }, null, 'Pencil pressure changes size'));
  }
  if (t === 'spray') o.append(chip('Density ' + ['', 'low', 'med', 'high'][S.sprayDensity || 1], false, () => { S.sprayDensity = (S.sprayDensity || 1) % 3 + 1; saveS(); buildOpts(); }));
  if (t === 'gradient') { for (const [m, lbl] of [['dither', 'Dither'], ['ramp', 'Palette ramp']]) o.append(chip(lbl, S.gradMode === m, () => { S.gradMode = m; saveS(); buildOpts(); })); o.append(h('span', { class: 'chip note' }, sel ? 'Fills the selection' : 'Fills the area you start in · main → secondary color')); }
  if (t === 'pencil' && !cb) o.append(chip('Pixel-perfect', S.pp, () => { S.pp = !S.pp; saveS(); buildOpts(); }));
  if (t === 'dither') for (const p of [25, 50, 75]) o.append(chip(p + '%', S.dither === p, () => { S.dither = p; saveS(); buildOpts(); }));
  if (t === 'shade') { o.append(chip('Darker', S.shadeDir === 1, () => { S.shadeDir = 1; saveS(); buildOpts(); }), chip('Lighter', S.shadeDir === -1, () => { S.shadeDir = -1; saveS(); buildOpts(); })); o.append(h('span', { class: 'chip note' }, 'Steps along palette order')); }
  if (!live && (t === 'rect' || t === 'ellipse')) o.append(chip('Filled', S.filled, () => { S.filled = !S.filled; saveS(); buildOpts(); }));
  if (t === 'fill' && doc.kind==='tileset') o.append(chip('This tile',S.tileFill!==false,()=>{S.tileFill=S.tileFill===false;saveS();buildOpts();}));
  if (t === 'fill') o.append(chip('This area only', S.contiguous, () => { S.contiguous = !S.contiguous; saveS(); buildOpts(); }), chip('Dither fill', !!S.ditherFill, () => { S.ditherFill = !S.ditherFill; saveS(); buildOpts(); }));
  if ([...BRUSH_TOOLS, ...SHAPE_TOOLS, 'spray'].includes(t)) {
    o.append(sep(), chip('', S.mirrorX, () => { S.mirrorX = !S.mirrorX; saveS(); buildOpts(); req(); }, 'mx', 'Mirror horizontally'),
      chip('', S.mirrorY, () => { S.mirrorY = !S.mirrorY; saveS(); buildOpts(); req(); }, 'my', 'Mirror vertically'));
  }
  if (t === 'tiles') return tilesOpts(o);
  if (t === 'objects') return objOpts(o);
  if (doc.kind === 'map' && [...BRUSH_TOOLS, ...SHAPE_TOOLS, 'fill', 'spray', 'gradient'].includes(t)) o.append(chip(S.paintTiles !== false ? 'Drawing on: tiles (all copies)' : 'Drawing on: room layer', S.paintTiles !== false, () => { S.paintTiles = S.paintTiles === false; saveS(); buildOpts(); }), h('div', { class: 'sep' }));
  if (t === 'picker') o.append(h('span', { class: 'chip note' }, 'Holding a finger still picks a color with any brush'));
  if (t === 'select' || t === 'move') {
    if (float) o.append(chip('✓ Done', true, () => { commitFloat(); }));
    const some = sel || float, drawn = some && !onThings(); // what stands in a room can only come out of it
    if (some) o.append(chip('Lift out', t === 'select', () => liftOut(), 'up', 'It becomes a thing of its own, and the gap behind it closes'), doc.kind === 'tileset' ? '' : chip('Clean up', false, () => liftOut(false), null, 'It goes, and what is around it closes the gap'));
    if (drawn) o.append(chip('Copy', false, () => copySel(false)), ...(doc.kind === 'map' ? [] : [chip('Repeat', false, () => startRepeat())]), chip('Cut', false, () => copySel(true)), chip('Delete', false, deleteSel), chip('Flip H', false, () => transformFloat('fh')), chip('Flip V', false, () => transformFloat('fv')), chip('Rotate', false, () => transformFloat('rot')), chip('Transform…', false, transformDialog));
    if (clip) o.append(chip('Paste', false, paste));
    if (drawn) o.append(chip('Make brush', false, makeBrush));
    if (sel && !float && t === 'select' && doc.kind !== 'tileset') o.append(chip('Crop', false, cropToSel));
    if (sel || float || clip) o.append(sep());
  }
  if (t === 'select') {
    for (const [m, lbl] of [['rect', 'Box'], ['lasso', 'Lasso'], ['thing', 'Thing'], ['wand', 'Wand']]) o.append(chip(lbl, S.selMode === m, () => { S.selMode = m; saveS(); buildOpts(); req(); }));
    if (S.selMode === 'thing' && !sel && !float) o.append(h('span', { class: 'chip note' }, 'Go around something roughly: its outline is found'));
    o.append(chip('+ Add', S.selAdd, () => { S.selAdd = !S.selAdd; S.selLess = false; saveS(); buildOpts(); }), ...(sel || S.selLess ? [chip('− Less', S.selLess, () => { S.selLess = !S.selLess; S.selAdd = false; saveS(); buildOpts(); })] : []), sep(), chip('All', false, selectAll));
    if (sel || float) o.append(chip('None', false, deselect), chip('Invert', false, invertSel));
  }
  if (t === 'move' && !sel && !float) o.append(h('span', { class: 'chip note' }, doc.seam ? 'Drag: what leaves at one edge comes back at the other' : doc.layers.length > 1 ? `Drag to move “${L().name}”` : 'Drag to move layer'));
}

/* ---------------- colors & palette bar ---------------- */
let colorSync = null;
function setFG(c) { if (live && !['repeat', 'text'].includes(live.kind) && c >>> 0 !== S.fg) commitLive(); S.fg = c >>> 0; // another color is for the next shape
  saveS(); updColors(); if (colorSync) colorSync(); }
function swapColors() { const t = S.fg; S.fg = S.bg; S.bg = t; saveS(); updColors(); if (colorSync) colorSync(); }
function updColors() {
  if (live && live.kind === 'text') textFit(); // words wear the colors as they are
  for (const [id, c, what] of [['fgc', S.fg, 'Color to draw with'], ['bgc', S.bg, 'Second color, tap to swap']]) { $(id).style.background = css(shown(c)); $(id).setAttribute('aria-label', `${what}, ${hex(c)}`); }
  const k = palIndex(S.fg);
  $('swatches').querySelectorAll('.sw[data-i]').forEach(el => el.classList.toggle('cur', +el.dataset.i === k && project.palette[k] === S.fg));
  const had = project.palette.includes(S.fg), plus = $('swatches').querySelector('.add'); if (plus) plus.style.display = had ? 'none' : 'grid'; if ($('addColor')) $('addColor').disabled = had;
}
function palOp(label, fn) { projUndo(label, fn); }
function swatchMenu(i) {
  const c = project.palette[i], m = activeMood();
  menu('Swatch ' + hex(c) + (m ? ` · ${m.name}: ${hex(moodColor(c, m))}` : ''), [
    { label: 'Edit color everywhere…', fn: () => startSwatchEdit(i) },
    S.fg !== c ? { label: 'Recolor everywhere with current color', fn: () => recolorEverywhere(c, S.fg) } : null,
    S.fg !== c && doc.kind !== 'map' ? { label: `Recolor only in “${doc.name}”`, fn: () => recolorHere(c, S.fg) } : null,
    { label: 'Set as secondary color', fn: () => { S.bg = c; saveS(); updColors(); } },
    { label: 'Insert current color after', fn: () => palOp('Add color', () => { project.palette.splice(i + 1, 0, S.fg); }) },
    i > 0 ? (isRampStart(i)
      ? { label: 'Join the previous ramp', fn: () => palOp('Join ramp', () => { project.rampStarts = project.rampStarts.filter(k => k !== rgbKey(c)); }) }
      : { label: 'Start a new ramp here', fn: () => palOp('Split ramp', () => { project.rampStarts.push(rgbKey(c)); }) }) : null,
    m ? { label: `Set ${m.name} color to current color`, fn: () => palOp('Mood color', () => { activeMood().over[rgbKey(c)] = rgbKey(S.fg); }) } : null,
    m && m.over[rgbKey(c)] != null ? { label: `Clear ${m.name} override`, fn: () => palOp('Mood color', () => { delete activeMood().over[rgbKey(c)]; }) } : null,
    { label: 'Delete swatch (art keeps its pixels)', danger: true, fn: () => palOp('Delete color', () => {
      const wasStart = isRampStart(i) && i > 0, next = project.palette[i + 1];
      project.palette.splice(i, 1);
      if (wasStart && next != null && !project.rampStarts.includes(rgbKey(next))) project.rampStarts.push(rgbKey(next));
    }) },
  ]);
}
// The strip above the tools holds what the current tool paints with: colors, or things and tiles to build a room from.
function buildPalette() {
  const w = $('swatches'), room = doc.kind === 'map' && (S.tool === 'objects' || S.tool === 'tiles'), key = room ? S.tool : 'pal', at = w.dataset.key === key ? w.scrollLeft + w.scrollTop : 0;
  w.innerHTML = ''; $('pal').classList.toggle('tray', room); w.dataset.key = key;
  if (room) { (S.tool === 'objects' ? objTray : tileTray)(w); w.scrollLeft = w.scrollTop = at; updMoodPill(); return; }
  project.palette.forEach((c, i) => {
    const s = h('button', { class: 'sw', 'data-i': i, 'aria-label': 'Color ' + hex(c), style: `background:${css(shown(c))}${i > 0 && isRampStart(i) ? ';margin-left:7px' : ''}` });
    longPress(s, () => swatchMenu(i), () => setFG(c));
    w.append(s);
  });
  const add = h('button', { class: 'sw add', 'aria-label': 'Add this color to the palette', style: 'background:var(--panel2);place-items:center;margin-left:7px', html: I('plus') });
  add.onclick = () => { palOp('Add color', () => { project.palette.push(S.fg); }); toast('Added to palette'); };
  w.append(add); w.scrollLeft = w.scrollTop = at; updColors(); updMoodPill();
}

/* ---------------- timeline ---------------- */
let playing = false, playT = 0;
function setFrame(f) {
  if (!doc.frames.length) return;
  f = clamp(f, 0, doc.frames.length - 1); if (f === cur.frame) return;
  commitFloat(); cur.frame = f; compDirty = true; req(); markFrames();
  if (sheetName === 'layers') renderSheet();
}
function markFrames() {
  const all = $('frames').querySelectorAll('.fr'); all.forEach((el, i) => el.classList.toggle('cur', i === cur.frame)); const t = doc.tags.find(t => cur.frame >= t.from && cur.frame <= t.to); for (const el of $('frames').querySelectorAll('.frTag')) el.classList.toggle('on', el.tag === t);
  const c = all[cur.frame]; if (c && c.scrollIntoView) { if (t && t.from === cur.frame && c.previousElementSibling) c.previousElementSibling.scrollIntoView({ block: 'nearest', inline: 'nearest' }); c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
// The strip comes with a picture that has several frames and leaves with it, so a room keeps its height. In between its button shows and hides it.
function stripFor() { const on = doc.frames.length > 1; if (on !== !!S.showTimeline) { S.showTimeline = on; saveS(); } $('timeline').classList.toggle('show', on); }
function buildTimeline() {
  const tl = $('timeline'); tl.classList.toggle('show', !!S.showTimeline); updTop();
  $('bOnion').classList.toggle('on', !!S.onion); $('bPlay').innerHTML = I(playing ? 'pause' : 'play'); for (const id of ['bOnion', 'bPlay']) rest($(id), doc.frames.length < 2);
  if (!S.showTimeline) return;
  const fr = $('frames'); fr.innerHTML = ''; const head = t => { const b = h('button', { type: 'button', class: 'frTag', 'aria-label': t ? t.name + ': animation' : 'Animations', onclick: () => openTag(t) }, h('span', {}, t ? t.name : 'Anima­tions')); b.tag = t; return b; };
  if (doc.kind === 'sprite' && !doc.tags.length) fr.append(head(null));
  doc.frames.forEach((F, i) => {
    const tag = doc.tags.find(t => i >= t.from && i <= t.to); for (const t of doc.tags) if (t.from === i) fr.append(head(t));
    const c = h('canvas', { width: doc.w, height: doc.h });
    const el = h('div', { class: 'fr' + (i === cur.frame ? ' cur' : ''), title: tag ? tag.name : '' }, c, h('span', {}, String(tag ? i - tag.from + 1 : i + 1)), tag ? h('i', {}) : null);
    longPress(el, () => frameMenu(i), () => { if (i === cur.frame) frameMenu(i); else setFrame(i); });
    fr.append(el);
  });
  drawThumbs(); markFrames();
}
let thumbT = 0;
function scheduleThumbs() { clearTimeout(thumbT); thumbT = setTimeout(() => { drawThumbs(); restAgain(); }, 350); }
function drawThumbs() {
  if (!S.showTimeline) return;
  const els = $('frames').querySelectorAll('.fr'); if (els.length !== doc.frames.length) return buildTimeline();
  doc.frames.forEach((F, i) => { const c = els[i].querySelector('canvas'); if (c.width !== doc.w || c.height !== doc.h) { c.width = doc.w; c.height = doc.h; } arrToCanvas(mapArr(i === cur.frame ? (ensureComp(), compArr) : composite(i), displayFn()), doc.w, doc.h, c); });
}
function shiftTagsInsert(k) { for (const t of doc.tags) { if (t.from >= k) t.from++; if (t.to >= k) t.to++; } }
function shiftTagsDelete(k) { for (const t of doc.tags) { if (t.from > k) t.from--; if (t.to >= k) t.to--; } doc.tags = doc.tags.filter(t => t.to >= t.from); }
function addFrame(copy, at = cur.frame) {
  nextLabel = copy ? 'Duplicate frame' : 'Add frame'; structural(() => {
    const k = at + 1; doc.frames.splice(k, 0, { dur: doc.frames[at].dur });
    for (const l of doc.layers) l.cels.splice(k, 0, copy && l.cels[at] ? l.cels[at].slice() : null);
    shiftTagsInsert(k); cur.frame = k;
  });
  if (!S.showTimeline) { S.showTimeline = true; saveS(); buildTimeline(); }
}
function deleteFrame(i) {
  if (doc.frames.length < 2) return toast('Need at least one frame');
  nextLabel = 'Delete frame'; structural(() => { doc.frames.splice(i, 1); for (const l of doc.layers) l.cels.splice(i, 1); shiftTagsDelete(i); cur.frame = clamp(cur.frame >= i ? cur.frame - 1 : cur.frame, 0, doc.frames.length - 1); });
}
function moveFrame(i, d) {
  const j = i + d; if (j < 0 || j >= doc.frames.length) return;
  nextLabel = 'Move frame'; structural(() => { const sw = a => { [a[i], a[j]] = [a[j], a[i]]; }; sw(doc.frames); for (const l of doc.layers) sw(l.cels); cur.frame = j; });
}
async function frameMenu(i) {
  setFrame(i); const many = doc.frames.length > 1;
  menu(`Frame ${i + 1}${many ? ` · ${doc.frames[i].dur} ms` : ''}`, [
    many ? { label: 'Edit animation range…', fn: openAnimation } : null,
    { label: 'Duplicate frame', fn: () => addFrame(true, i) },
    { label: 'Insert empty frame after', fn: () => addFrame(false, i) },
    many ? { label: 'Duration…', fn: async () => { const r = await ask('Frame duration', [{ key: 'ms', label: 'Milliseconds', type: 'number', value: doc.frames[i].dur }, { key: 'all', label: 'Apply to', type: 'select', value: 'one', options: [['one', 'This frame'], ['all', 'All frames']] }]); if (r && r.ms > 0) structural(() => { for (let k = 0; k < doc.frames.length; k++) if (r.all === 'all' || k === i) doc.frames[k].dur = Math.round(r.ms); }, 'Frame timing'); } } : null,
    i ? { label: 'Move left', fn: () => moveFrame(i, -1) } : null,
    i < doc.frames.length - 1 ? { label: 'Move right', fn: () => moveFrame(i, 1) } : null,
    doc.kind === 'sprite' ? { label: 'Animations…', fn: () => openTag(null) } : null,
    many ? { label: 'Delete frame', danger: true, fn: () => deleteFrame(i) } : null,
  ]);
}
function togglePlay() { playing ? stopPlay() : startPlay(); }
function startPlay() {
  if (doc.frames.length < 2) return toast('Add frames to animate');
  commitFloat(); playing = true; buildTimelineBtn();
  const of = doc, [from, to] = stretchAt(cur.frame); if (from === to) { playing = false; buildTimelineBtn(); return toast('This one has a single picture. + adds the next'); }
  const step = () => {
    if (!playing) return; if (doc !== of || to >= doc.frames.length) return stopPlay(); // an undo took the picture away
    cur.frame = cur.frame >= to || cur.frame < from ? from : cur.frame + 1;
    compDirty = true; req(); markFrames();
    playT = setTimeout(step, doc.frames[cur.frame].dur);
  };
  playT = setTimeout(step, doc.frames[cur.frame].dur);
}
function stopPlay() { playing = false; clearTimeout(playT); buildTimelineBtn(); req(); }
function buildTimelineBtn() { $('bPlay').innerHTML = I(playing ? 'pause' : 'play'); $('bPlay').classList.toggle('on', playing); }

/* preview window */
let previewPlaying = true, previewIdx = 0, previewT = 0;
function drawPreview(arr) {
  const pv = $('preview'); if (!S.preview) { pv.style.display = 'none'; return; }
  pv.style.display = 'block'; pv.style.top = navVisible() && !navBig ? (navBox()[1] + 18) + 'px' : '8px';
  const s = Math.max(1, Math.floor(120 / Math.max(doc.w, doc.h))), cw = doc.w * s, ch = doc.h * s;
  const scaleDown = Math.min(1, 150 / Math.max(doc.w, doc.h));
  pv.style.width = Math.round((s > 1 ? cw : doc.w * scaleDown)) + 'px'; pv.style.height = Math.round((s > 1 ? ch : doc.h * scaleDown)) + 'px';
  arrToCanvas(mapArr(arr, displayFn()), doc.w, doc.h, pv);
}
function previewTick() {
  clearTimeout(previewT);
  if (!S.preview || !doc) { $('preview').style.display = 'none'; previewT = setTimeout(previewTick, 500); return; }
  if (doc.frames.length > 1) {
    const [from, to] = stretchAt(Math.min(cur.frame, doc.frames.length - 1)); previewIdx = !previewPlaying ? cur.frame : previewIdx >= from && previewIdx < to ? previewIdx + 1 : from;
    drawPreview(previewIdx === cur.frame ? (ensureComp(), compArr) : composite(previewIdx));
    previewT = setTimeout(previewTick, previewPlaying ? doc.frames[previewIdx].dur : 200);
  } else { req(); previewT = setTimeout(previewTick, 400); }
}

/* ---------------- sheets: layers ---------------- */
const rest = (b, off) => { b.disabled = typeof off === 'function' ? (b.off = off)() : off; return b; }; // it keeps its place, but cannot be pressed
function restAgain() { for (const b of $('sheetBody').querySelectorAll('button')) if (b.off) b.disabled = b.off(); } // on a large screen the page stays open while you draw
function layersSheet(b) {
  const list = h('div', { class: 'list' });
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const l = doc.layers[i];
    const th = arrToCanvas(l.cels[cur.frame], doc.w, doc.h); th.className = 'thumb';
    const row = h('div', { class: 'item' + (i === cur.layer ? ' cur' : '') },
      h('button', { class: 'ib', 'aria-label': (l.visible ? 'Hide ' : 'Show ') + l.name, onclick: e => { e.stopPropagation(); lookEdit((l.visible ? 'Hide ' : 'Show ') + l.name, () => { l.visible = !l.visible; }); renderSheet(); }, html: I(l.visible ? 'eye' : 'eyeoff') }),
      th, h('div', { class: 't' }, l.name, h('small', {}, `${Math.round(l.opacity / 2.55)}%${l.blend && l.blend !== 'normal' ? ' · ' + l.blend : ''}${l.alphaLock ? ' · α-lock' : ''}${i === cur.layer ? ' · tap to rename' : ''}`)),
      h('button', { class: 'ib', 'aria-label': (l.locked ? 'Unlock ' : 'Lock ') + l.name, onclick: e => { e.stopPropagation(); lookEdit((l.locked ? 'Unlock ' : 'Lock ') + l.name, () => { l.locked = !l.locked; }); renderSheet(); }, html: I(l.locked ? 'lock' : 'unlock') }));
    row.onclick = async () => {
      if (cur.layer === i) { const r = await ask('Rename layer', [{ key: 'n', label: 'Name', value: l.name }]); if (r && r.n.trim()) { lookEdit('Rename layer', () => { l.name = r.n.trim(); }); renderSheet(); } }
      else { commitFloat(); cur.layer = i; renderSheet(); }
    };
    list.append(row);
  }
  b.append(list);
  const op = h('input', { type: 'range', min: 0, max: 255, value: L().opacity, 'aria-label': 'Opacity' });
  op.oninput = () => lookEdit('Opacity', () => { L().opacity = +op.value; });
  op.onchange = () => renderSheet();
  const bl = h('select', { 'aria-label': 'Blend mode' }, BLENDS.map(m => h('option', { value: m }, m[0].toUpperCase() + m.slice(1))));
  bl.value = L().blend || 'normal'; bl.onchange = () => { lookEdit('Blend mode', () => { L().blend = bl.value; }); renderSheet(); };
  b.append(h('h4', {}, `Opacity — ${L().name}`), op, h('div', { class: 'grid2', style: 'margin-top:8px;align-items:center' }, bl,
    chip(L().alphaLock ? '🔒 Transparency locked' : 'Lock transparency', !!L().alphaLock, () => { lookEdit('Lock transparency', () => { L().alphaLock = !L().alphaLock; }); renderSheet(); toast(L().alphaLock ? 'Painting only where pixels exist' : 'Transparency unlocked'); })));
  b.append(h('div', { class: 'row', style: 'margin-top:10px' },
    btn('Add', addLayer, 'pri', 'plus'), btn('Duplicate', dupLayer, '', 'dup'), ...(doc.layers.length < 2 ? [] : [rest(btn('', () => moveLayer(1), '', 'up', 'Move the layer up'), cur.layer === doc.layers.length - 1), rest(btn('', () => moveLayer(-1), '', 'down', 'Move the layer down'), !cur.layer),
      rest(btn('Merge down', mergeDown, '', 'merge'), !cur.layer), btn('Delete', deleteLayer, 'dan', 'trash'), btn('Pick by touch', () => { pickLayerNext = true; if (!wide()) closeSheet(); toast('Tap the art to select its layer'); })])));
}
function addLayer() { nextLabel = 'Add layer'; structural(() => { const n = doc.layers.length + 1; doc.layers.splice(cur.layer + 1, 0, mkLayer('Layer ' + n, doc.frames.length)); cur.layer++; }); }
function dupLayer() { nextLabel = 'Duplicate layer'; structural(() => { const s = L(); const { id, cels, ...look } = s, l = { ...mkLayer('', 0), ...look, name: s.name + ' copy', cels: cels.map(c => c && c.slice()) }; doc.layers.splice(cur.layer + 1, 0, l); cur.layer++; }); }
function deleteLayer() { if (doc.layers.length < 2) return toast('Need at least one layer'); nextLabel = 'Delete layer'; structural(() => { doc.layers.splice(cur.layer, 1); cur.layer = Math.max(0, cur.layer - 1); }); }
function moveLayer(d) { const j = cur.layer + d; if (j < 0 || j >= doc.layers.length) return; nextLabel = 'Reorder layers'; structural(() => { const a = doc.layers; [a[cur.layer], a[j]] = [a[j], a[cur.layer]]; cur.layer = j; }); }
function mergeDown() {
  if (cur.layer === 0) return toast('No layer below');
  nextLabel = 'Merge down'; structural(() => {
    const top = L(), bot = doc.layers[cur.layer - 1];
    for (let f = 0; f < doc.frames.length; f++) {
      const c = top.cels[f]; if (!c || !top.visible) continue;
      const d = bot.cels[f] || (bot.cels[f] = new Uint32Array(doc.w * doc.h));
      if (bot.opacity !== 255) { for (let i = 0; i < d.length; i++) { const a = Math.round(A(d[i]) * bot.opacity / 255); d[i] = ((d[i] & 0xFFFFFF) | (a << 24)) >>> 0; } }
      for (let i = 0; i < c.length; i++) if (c[i] >>> 24) blendPx(d, i, c[i], top.opacity, top.blend);
    }
    bot.opacity = 255; doc.layers.splice(cur.layer, 1); cur.layer--;
  });
}

/* ---------------- sheets: color ---------------- */
function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hh = 0;
  if (d) { if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; }
  return [hh, mx ? d / mx : 0, mx]; }
function hsv2rgb(hh, s, v) { const c = v * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = v - c; let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0]; else if (hh < 120) [r, g, b] = [x, c, 0]; else if (hh < 180) [r, g, b] = [0, c, x]; else if (hh < 240) [r, g, b] = [0, x, c]; else if (hh < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]; }
function colorSheet(b) {
  let [hh, ss, vv] = rgb2hsv(R(S.fg), G(S.fg), B(S.fg)), aa = A(S.fg);
  const sv = h('canvas', { id: 'sv', width: 256, height: 170 }), hue = h('canvas', { class: 'bar', width: 360, height: 28 }), al = h('canvas', { class: 'bar', width: 256, height: 28 });
  const prev = h('div', { style: 'height:40px;border-radius:10px;flex:1;border:1px solid var(--line)' });
  const hexIn = h('input', { type: 'text', 'aria-label': 'Color code', style: 'width:120px', spellcheck: 'false', autocapitalize: 'off' });
  const paint = () => {
    let x = sv.getContext('2d'); x.fillStyle = `hsl(${hh},100%,50%)`; x.fillRect(0, 0, 256, 170);
    let g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 170);
    g = x.createLinearGradient(0, 0, 0, 170); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 170);
    x.strokeStyle = vv > .5 ? '#000' : '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(ss * 256, (1 - vv) * 170, 7, 0, 7); x.stroke();
    x = hue.getContext('2d'); g = x.createLinearGradient(0, 0, 360, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${i * 60},100%,50%)`); x.fillStyle = g; x.fillRect(0, 0, 360, 28);
    x.fillStyle = '#fff'; x.fillRect(hh - 2, 0, 4, 28); x.strokeStyle = '#000'; x.strokeRect(hh - 2.5, .5, 5, 27);
    x = al.getContext('2d'); for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) & 1 ? '#555' : '#888'; x.fillRect(i * 8, j * 7, 8, 7); }
    const [r, gg, bb] = hsv2rgb(hh, ss, vv); g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, `rgba(${r},${gg},${bb},0)`); g.addColorStop(1, `rgb(${r},${gg},${bb})`); x.fillStyle = g; x.fillRect(0, 0, 256, 28);
    x.fillStyle = '#fff'; x.fillRect(aa - 2, 0, 4, 28); x.strokeStyle = '#000'; x.strokeRect(aa - 2.5, .5, 5, 27);
    prev.style.background = css(S.fg);
    if (document.activeElement !== hexIn) hexIn.value = hex(S.fg) + (aa < 255 ? hex2(aa) : '');
  };
  const apply = () => { if (live && live.kind !== 'text') commitLive(); const [r, g, bb] = hsv2rgb(hh, ss, vv); S.fg = pack(r, g, bb, aa); saveS(); updColors(); paint(); if (swEdit) req(); };
  const drag = (el, fn) => {
    ownTouch(el).addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); fn(e); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) fn(e); });
  };
  const rel = (el, e) => { const r = el.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
  drag(sv, e => { const [x, y] = rel(sv, e); ss = x; vv = 1 - y; apply(); });
  drag(hue, e => { hh = rel(hue, e)[0] * 359.9; apply(); });
  drag(al, e => { aa = Math.round(rel(al, e)[0] * 255); apply(); });
  hexIn.oninput = () => { const c = fromHex(hexIn.value); if (c != null) { S.fg = c; [hh, ss, vv] = rgb2hsv(R(c), G(c), B(c)); aa = A(c); saveS(); updColors(); paint(); if (swEdit) req(); } };
  if (swEdit) {
    b.append(h('div', { style: 'background:var(--panel2);border:2px solid var(--acc);border-radius:12px;padding:10px;margin-bottom:10px' },
      h('div', { style: 'font-weight:600;margin-bottom:2px' }, 'Editing a palette color'),
      h('div', { style: 'color:var(--dim);font-size:13px;margin-bottom:8px' }, 'Every pixel of this color, in every asset, previews live. Apply to make it real (undoable).'),
      h('div', { class: 'row' }, btn('Apply everywhere', () => finishSwatchEdit(true), 'pri'), btn('Cancel', () => finishSwatchEdit(false)))));
  }
  colorSync = () => { [hh, ss, vv] = rgb2hsv(R(S.fg), G(S.fg), B(S.fg)); aa = A(S.fg); paint(); };
  // The palette comes first: any color in it is two taps away. Ramps stay together and share a line when they fit.
  const take = c => { setFG(c); if (!swEdit) closeSheet(); }, ramps = h('div', { class: 'ramps' });
  for (const g of rampGroups()) { const row = h('div', { class: 'ramp' }); for (const i of g) { const c = project.palette[i], s = h('button', { class: 'sw' + (c === S.fg ? ' cur' : ''), 'aria-label': hex(c), style: `background:${css(shown(c))}` }); longPress(s, () => swatchMenu(i), () => take(c)); row.append(s); } ramps.append(row); }
  const palette_ = [ramps, h('p', { class: 'gHint' }, project.palette.length ? 'Tap a color to draw with it. Hold it to change it everywhere.' : 'The palette is empty. Mix a color and add it, or load one below.')];
  if (!swEdit) { b.append(...palette_); if (project.palette.length > 56) b.append(btn('Mix a color', () => $('svwrap').scrollIntoView({ behavior: 'smooth' }), 'full')); }
  b.append(h('div', { id: 'svwrap' }, sv), hue, al, h('div', { class: 'row', style: 'margin-top:10px;flex-wrap:nowrap' }, prev, hexIn));
  const add = rest(btn('Add to palette', () => palOp('Add color', () => { project.palette.push(S.fg); }), 'pri', 'plus'), project.palette.includes(S.fg)); add.id = 'addColor';
  if (!swEdit) b.append(h('div', { class: 'row', style: 'margin-top:8px' }, add, btn('New ramp…', rampBuilder), btn('Swap ⇄', swapColors)));
  if (S.recent.length && !swEdit) b.append(h('h4', {}, 'Used lately'), h('div', { class: 'ramps' }, h('div', { class: 'ramp' }, ...S.recent.map(c => h('button', { class: 'sw', 'aria-label': hex(c), style: `background:${css(shown(c))}`, onclick: () => take(c) })))));
  if (swEdit) b.append(h('h4', {}, 'Palette'), ...palette_);
  b.append(h('h4', {}, 'This palette'), h('div', { class: 'row' },
    btn('Presets', () => menu('Load palette (art is untouched)', Object.keys(PALETTES).map(k => ({ label: k, fn: () => palOp('Load palette', () => { project.palette = hexList(PALETTES[k]); project.rampStarts = PRESET_RAMPS[k] ? hexList(PRESET_RAMPS[k]).map(rgbKey) : []; }) })))),
    btn('From sprite', extractPalette), btn('Import', () => pickFile('.gpl,.hex,.pal,.txt', importPaletteFile)),
    btn('Export .gpl', () => deliver(new Blob([Formats.gpl(project.name, project.palette)], { type: 'text/plain' }), safeName(project.name) + '.gpl'))));
  b.append(h('h4', {}, 'Moods — re-light the whole project'));
  const mr = h('div', { class: 'row' });
  mr.append(chip('Base', !project.activeMood, () => setMood(null)));
  for (const m of project.moods) { const c = chip(m.name, m.id === project.activeMood, () => {}); longPress(c, () => moodEditor(m), () => setMood(m.id)); mr.append(c); }
  mr.append(chip('+ Mood', false, addMood));
  b.append(mr, h('p', { style: 'color:var(--dim);font-size:12px;margin:6px 0' }, project.moods.length ? 'Draw normally while a mood is on. Hold a mood to edit it. A room can have its own, and exports can use any.' : 'Night, dusk or bright noon, and no pixel changes.'));
  b.append(toggleRow('Value check', 'Grayscale view to judge light and dark', () => S.valueView, v => { S.valueView = v; saveS(); moodVer++; refreshColorUI(); }));
  paint();
}
function extractPalette() {
  const set = new Set(project.palette.map(rgbKey)), add = [];
  for (let f = 0; f < doc.frames.length; f++) { const a = composite(f, { float: false }); for (const c of a) if (c >>> 24 === 255 && !set.has(rgbKey(c))) { set.add(rgbKey(c)); add.push(c); if (add.length > 256) break; } }
  if (!add.length) return toast('No new colors found');
  palOp('Colors from sprite', () => { project.palette.push(...add); }); toast(`Added ${add.length} colors`);
}
async function importPaletteFile(file) {
  const cols = Formats.parsePalette(await file.text());
  if (!cols.length) return toast('No colors found in file');
  menu(`${cols.length} colors found`, [
    { label: 'Replace palette', fn: () => palOp('Import palette', () => { project.palette = cols; project.rampStarts = []; }) },
    { label: 'Append as a new ramp', fn: () => palOp('Import palette', () => { const have = new Set(project.palette.map(rgbKey)); const add = cols.filter(c => !have.has(rgbKey(c))); if (!add.length) return false; project.palette.push(...add); project.rampStarts.push(rgbKey(add[0])); }) },
  ]);
}

