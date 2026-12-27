'use strict';
/* Picksel — Canvas & settings sheet, file sheet. Files share one global scope; load order is set in index.html. */
/* ---------------- sheets: canvas & settings ---------------- */
function moreSheet(b) {
  b.append(btn('Edit animation range…', openAnimation, 'full', 'film'));
  b.append(h('h4', {}, 'Canvas'), h('div', { class: 'row' }, doc.kind === 'map' ? btn('Room size…', resizeRoom) : doc.kind === 'tileset' ? btn('Size…', resizeTileset) : [btn('Size…', resizeCanvas), btn('Trim', trimCanvas), btn('Scale…', scaleSprite), btn('Flip H', () => flipCanvas(true)), btn('Flip V', () => flipCanvas(false)), btn('Rotate 90°', rotateCanvas)], btn('Fit view', fit)));
  b.append(h('h4', {}, doc.kind === 'map' ? 'Tiles' : 'Tile mode — for seamless walls & tilesets'));
  if (doc.kind === 'sprite') {
    const upd = () => lookEdit('Tile size', () => { doc.tile = { w: Math.max(1, +tw.value || 16), h: Math.max(1, +th.value || 16) }; });
    const tw = numField(doc.tile.w, { min: 1, max: 512, on: upd }), th = numField(doc.tile.h, { min: 1, max: 512, on: upd });
    b.append(h('div', { class: 'grid2' }, h('div', { class: 'f' }, h('span', {}, 'Tile width'), tw), h('div', { class: 'f' }, h('span', {}, 'Tile height'), th)));
  }
  b.append(toggleRow('Tile grid', 'Shows tile boundaries', () => S.tileGrid, v => { S.tileGrid = v; saveS(); req(); }));
  if (doc.kind !== 'map') b.append(toggleRow('Seamless wrap', 'Strokes, fills & move wrap around the edges', () => S.wrap, v => { S.wrap = v; saveS(); req(); buildOpts(); }),
    toggleRow('Tiled preview', 'Repeats the canvas 3×3 around itself', () => S.tiled, v => { S.tiled = v; saveS(); req(); }));
  b.append(h('h4', {}, 'View'),
    toggleRow('Pixel grid', 'When zoomed in', () => S.grid, v => { S.grid = v; saveS(); req(); }),
    toggleRow('Pixel lint', 'Flags corner pixels, strays and off-palette colors on the current layer', () => S.lint, v => { S.lint = v; saveS(); req(); }),
    toggleRow('Value check', 'Grayscale view to judge light and dark', () => S.valueView, v => { S.valueView = v; saveS(); moodVer++; refreshColorUI(); }),
    (() => { const ns = h('select', {}, h('option', { value: 'auto' }, 'Navigator: when zoomed in'), h('option', { value: 'on' }, 'Navigator: always'), h('option', { value: 'off' }, 'Navigator: off')); ns.value = S.nav || 'auto'; ns.onchange = () => { S.nav = ns.value; saveS(); req(); }; return h('label', { class: 'f' }, h('span', {}, 'Small map in the corner · tap it to open · drag to move · hold for a bird\'s-eye view · double-tap for everything'), ns); })(),
    toggleRow('Preview window', 'Live mini preview; tap it to play/pause the loop', () => S.preview, v => { S.preview = v; saveS(); previewTick(); req(); }));
  b.append(h('h4', {}, 'Touch & Pencil'),
    h('div', { class: 'f' }, h('span', {}, 'Drawing hand · puts Undo, zoom and DRAW under your thumb'), segField([['left', 'Left'], ['right', 'Right']], S.hand || 'right', v => { S.hand = v; saveS(); applyHand(); req(); })),
    toggleRow('Precision cursor', 'Drag to aim · tap DRAW for a dot, drag DRAW to paint', () => S.cursorMode, v => { S.cursorMode = v; saveS(); applyCursorMode(); }),
    toggleRow('Smart snapping', 'Lines lock onto existing ends and clean pixel-art angles (2:1, 45°…)', () => S.snap !== false, v => { S.snap = v; saveS(); }),
    toggleRow('Precision loupe', 'Magnifier above your finger while drawing and picking', () => S.loupe, v => { S.loupe = v; saveS(); }),
    toggleRow('Smart shapes', 'Hold still at the end of a stroke to snap it to a line, rectangle or ellipse', () => S.smartSnap, v => { S.smartSnap = v; saveS(); }),
    toggleRow('Long-press eyedropper', 'Hold a finger still to pick a color', () => S.longPress, v => { S.longPress = v; saveS(); }),
    toggleRow('Follow while drawing', 'View pans when your stroke reaches the edge', () => S.autoPan, v => { S.autoPan = v; saveS(); }));
  const po = h('select', {}, h('option', { value: 'auto' }, 'Auto (when a Pencil is used)'), h('option', { value: 'on' }, 'Always — fingers only pan'), h('option', { value: 'off' }, 'Never — fingers draw too'));
  po.value = S.penOnly; po.onchange = () => { S.penOnly = po.value; saveS(); };
  b.append(h('label', { class: 'f' }, h('span', {}, 'Pencil-only drawing'), po));
  b.append(h('h4', {}, 'What fingers can do'), h('dl', { class: 'gKeys' }, [['Two, tap', 'Undo'], ['Three, tap', 'Redo'], ['Three, slide', 'Back and forth in time'], ['Pinch', 'Zoom'], ['Two, drag', 'Move the view'], ['Two, hold', 'A ring of tools and colors'], ['Hold a tool', 'Borrow it while you draw'], ['Hold Undo', 'Every step as a list']].flatMap(([a, c]) => [h('dt', {}, a), h('dd', {}, c)])));
  b.append(h('h4', {}, 'Reference image (not exported)'));
  b.append(h('div', { class: 'row' }, btn(doc.ref ? 'Replace…' : 'Load…', () => pickFile('image/*', loadRef)), doc.ref ? btn('Remove', () => { refEdit('Remove reference', null); renderSheet(); }, 'dan') : null));
  if (doc.ref) {
    const ro = h('input', { type: 'range', min: 5, max: 100, value: Math.round(doc.ref.opacity * 100) }); ro.oninput = () => { doc.ref.opacity = ro.value / 100; dirty(true); };
    b.append(h('label', { class: 'f' }, h('span', {}, 'Opacity'), ro),
      toggleRow('Show reference', null, () => doc.ref.visible, v => { doc.ref.visible = v; dirty(true); }),
      toggleRow('In front of art', 'Trace on top', () => doc.ref.front, v => { doc.ref.front = v; dirty(true); }));
  }
  b.append(h('h4', {}, 'Effects (current layer)'), h('div', { class: 'row' },
    btn('Lighting…', openLight), btn('Adjust colors…', adjustDialog), btn('Outline', () => effect('outline')), btn('Inner outline', () => effect('inline')), btn('Snap to palette', () => effect('snap')), btn('Replace color…', replaceColor)));
  b.append(h('p', { style: 'color:var(--dim);font-size:12px;margin-top:18px' }, `Picksel ${VERSION} · Shortcuts: B E D S G L U O W I M V tools · X swap · [ ] size · , . frames · Space pan`));
}
function applyCursorMode() { drawBtn.style.display = S.cursorMode ? 'block' : 'none'; document.body.classList.toggle('cursor', !!S.cursorMode); req(); }
async function effect(kind) {
  if (!canEdit()) return;
  const r = await ask(kind === 'snap' ? 'Snap to palette' : kind === 'outline' ? 'Outline (uses current color)' : 'Inner outline (current color)', [{ key: 'scope', label: 'Apply to', type: 'select', value: 'cel', options: [['cel', 'This frame'], ['layer', 'All frames of this layer']] }]);
  if (!r) return;
  const W = doc.w, H = doc.h, l = L();
  const run = c => {
    if (kind === 'snap') { const p = doc.palette; if (!p.length) return; for (let i = 0; i < c.length; i++) { const v = c[i]; if (!(v >>> 24)) continue; let best = 0, bd = Infinity; for (let k = 0; k < p.length; k++) { const d = (R(v) - R(p[k])) ** 2 * 3 + (G(v) - G(p[k])) ** 2 * 4 + (B(v) - B(p[k])) ** 2 * 2; if (d < bd) { bd = d; best = k; } } c[i] = ((p[best] & 0xFFFFFF) | (v & 0xFF000000)) >>> 0; } return; }
    const src = c.slice(), op = i => src[i] >>> 24;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, n = [x > 0 && op(i - 1), x < W - 1 && op(i + 1), y > 0 && op(i - W), y < H - 1 && op(i + W)];
      if (kind === 'outline') { if (!op(i) && n.some(Boolean)) c[i] = S.fg; }
      else if (op(i) && (n.some(v => !v) )) c[i] = S.fg;
    }
  };
  nextLabel = { outline: 'Outline', inline: 'Inner outline', snap: 'Snap to palette' }[kind];
  if (r.scope === 'cel') { const c = l.cels[cur.frame]; if (!c) return toast('Nothing here'); const before = c.slice(); run(c); celUndo(l, cur.frame, before); dirty(); }
  else structural(() => { for (const c of l.cels) if (c) run(c); });
}
async function replaceColor() {
  if (!canEdit()) return;
  const r = await ask('Replace color on this layer', [{ key: 'from', label: 'Find (hex)', value: hex(S.bg) }, { key: 'to', label: 'Replace with (hex)', value: hex(S.fg) }, { key: 'scope', label: 'Apply to', type: 'select', value: 'layer', options: [['cel', 'This frame'], ['layer', 'All frames'], ['all', 'All layers & frames']] }]);
  if (!r) return; const a = fromHex(r.from), b = fromHex(r.to); if (a == null || b == null) return toast('Invalid hex');
  nextLabel = 'Replace color'; structural(() => { for (const l of r.scope === 'all' ? doc.layers : [L()]) l.cels.forEach((c, f) => { if (!c || (r.scope === 'cel' && f !== cur.frame)) return; for (let i = 0; i < c.length; i++) if ((c[i] & 0xFFFFFF) === (a & 0xFFFFFF) && c[i] >>> 24) c[i] = ((b & 0xFFFFFF) | (c[i] & 0xFF000000)) >>> 0; }); });
}
function mapCels(fn, nw = doc.w, nh = doc.h) { for (const l of doc.layers) l.cels = l.cels.map(c => c ? fn(c) : null); doc.w = nw; doc.h = nh; }
// A new canvas around the same picture, which moves by dx,dy in it. Rooms where the sprite stands follow, so nothing jumps there.
function reframe(nw, nh, dx, dy, label) {
  commitFloat(); const W = doc.w, Hh = doc.h, before = snap(), entries = [];
  mapCels(c => { const o = new Uint32Array(nw * nh); for (let y = Math.max(0, -dy); y < Hh && y + dy < nh; y++) for (let x = Math.max(0, -dx); x < W && x + dx < nw; x++) o[(y + dy) * nw + x + dx] = c[y * W + x]; return o; }, nw, nh); sel = null;
  entries.push({ type: 'doc', aid: doc.id, before, after: snap() }, ...followFrame(doc, W, dx, dy));
  pushUndo({ type: 'multi', aid: doc.id, entries }, label); dirty(); refreshAll(); fit();
}
const followFrame = (a, W, dx, dy, area = true) => [...roomsOf().filter(r => (r.objects || []).some(o => o.src === a.id)).map(r => { const before = cloneObjs(r.objects); for (const o of r.objects) if (o.src === a.id) { o.x -= o.flip ? a.w - W - dx : dx; o.y -= dy; } return { type: 'objs', aid: r.id, stay: true, before, after: cloneObjs(r.objects) }; }), ...(area ? areaEntries(a, q => [q[0] + dx, q[1] + dy, q[2], q[3]]) : [])];
async function resizeCanvas() {
  const st = { w: doc.w, h: doc.h, a: 4 };
  if (!await dialog((box, close) => {
    const grid = h('div', { class: 'anchor', role: 'radiogroup', 'aria-label': 'Where the drawing stays' }), names = ['top left', 'top', 'top right', 'left', 'middle', 'right', 'bottom left', 'bottom', 'bottom right'];
    const draw = () => grid.replaceChildren(...names.map((n, i) => h('button', { type: 'button', role: 'radio', class: i === st.a ? 'on' : '', 'aria-checked': i === st.a, 'aria-label': n, onclick: () => { st.a = i; draw(); } }))); draw();
    box.append(h('h3', {}, 'Canvas size'), h('div', { class: 'grid2' }, h('div', { class: 'f' }, h('span', {}, 'Width'), numField(st.w, { min: 1, max: 2048, on: v => { st.w = v; } })), h('div', { class: 'f' }, h('span', {}, 'Height'), numField(st.h, { min: 1, max: 2048, on: v => { st.h = v; } }))),
      h('div', { class: 'f' }, h('span', {}, 'The drawing stays at the'), grid), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: () => { if (document.activeElement) document.activeElement.blur(); close(true); } }, 'Resize')));
  })) return;
  if (st.w !== doc.w || st.h !== doc.h) reframe(st.w, st.h, Math.round((st.w - doc.w) * (st.a % 3) / 2), Math.round((st.h - doc.h) * Math.floor(st.a / 3) / 2), 'Resize canvas');
}
function trimCanvas() { // cut away the empty border around every frame
  let x0 = doc.w, y0 = doc.h, x1 = -1, y1 = -1; for (const l of doc.layers) for (const c of l.cels) if (c) for (let i = 0; i < c.length; i++) if (c[i] >>> 24) { const x = i % doc.w, y = (i - x) / doc.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return toast('Nothing is drawn yet'); if (!x0 && !y0 && x1 === doc.w - 1 && y1 === doc.h - 1) return toast('It already fits'); reframe(x1 - x0 + 1, y1 - y0 + 1, -x0, -y0, 'Trim');
}
async function scaleSprite() {
  const r = await ask('Scale sprite (nearest neighbor)', [{ key: 's', label: 'Scale', type: 'select', value: '2', options: [['0.25', '25%'], ['0.5', '50%'], ['2', '200%'], ['3', '300%'], ['4', '400%']] }]);
  if (!r) return; const s = +r.s, nw = Math.max(1, Math.round(doc.w * s)), nh = Math.max(1, Math.round(doc.h * s));
  if (nw > 2048 || nh > 2048) return toast('Too large (max 2048)');
  const W = doc.w, Hh = doc.h; reshape('Scale sprite', c => { const o = new Uint32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) o[y * nw + x] = c[Math.floor(y / s) * W + Math.floor(x / s)]; return o; }, nw, nh, q => q.map(v => v * s));
  if (doc.kind === 'sprite') toast(`${doc.w} × ${doc.h} pixels · in the rooms it still stands where it stood`);
}
// The whole picture turned, mirrored or scaled. Where it stands in a room, its feet stay in place.
function reshape(label, fn, nw, nh, area) {
  commitFloat(); const W = doc.w, Hh = doc.h, before = snap(); mapCels(fn, nw, nh); sel = null; const entries = [{ type: 'doc', aid: doc.id, before, after: snap() }, ...areaEntries(doc, area)]; if (nw !== W || nh !== Hh) entries.push(...followFrame(doc, W, Math.floor((nw - W) / 2), nh - Hh, false));
  pushUndo(entries.length > 1 ? { type: 'multi', aid: doc.id, entries } : entries[0], label); dirty(); refreshAll(); if (nw !== W || nh !== Hh) fit();
}
function flipCanvas(horiz) { const W = doc.w, H_ = doc.h; reshape('Flip canvas', c => { const o = new Uint32Array(W * H_); for (let y = 0; y < H_; y++) for (let x = 0; x < W; x++) o[y * W + x] = horiz ? c[y * W + W - 1 - x] : c[(H_ - 1 - y) * W + x]; return o; }, W, H_, ([x, y, w, hh]) => horiz ? [W - x - w, y, w, hh] : [x, H_ - y - hh, w, hh]); }
function rotateCanvas() { const W = doc.w, H_ = doc.h; reshape('Rotate canvas', c => { const o = new Uint32Array(W * H_); for (let y = 0; y < H_; y++) for (let x = 0; x < W; x++) o[x * H_ + (H_ - 1 - y)] = c[y * W + x]; return o; }, H_, W, ([x, y, w, hh]) => [H_ - y - hh, x, hh, w]); }
function cropToSel() {
  if (!sel) return; const { x0, y0, x1, y1 } = sel;
  if (doc.kind === 'map') { const T = doc.tile, a = Math.floor(x0 / T.w), b = Math.floor(y0 / T.h), c = Math.ceil((x1 + 1) / T.w), d = Math.ceil((y1 + 1) / T.h); if (growRoom(doc, -a, -b, c - doc.cols, d - doc.rows)) homeView(); return buildOpts(); }
  reframe(x1 - x0 + 1, y1 - y0 + 1, -x0, -y0, 'Crop'); buildOpts();
}
async function loadRef(file) {
  const img = await loadImage(file); const m = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * m); c.height = Math.round(img.height * m); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  refEdit('Load reference', { src: c.toDataURL('image/jpeg', 0.85), opacity: 0.5, visible: true, front: false }); renderSheet(); toast('Reference loaded');
}
// The photo itself is a step. How strongly it shows is not: undo is for your last stroke, not for a look at the photo.
function refEdit(label, ref) { const before = doc.ref && { ...doc.ref }; doc.ref = ref && { ...ref }; pushUndo({ type: 'ref', aid: doc.id, before: before || null, after: ref || null }, label); dirty(); updTop(); }

/* ---------------- file sheet ---------------- */
function fileSheet(b) {
  b.append(h('div', { class: 'gRow' }, btn('New', () => pushSheet('start', 'Start something', startSheet), 'pri', 'plus'), btn('Open a file', () => pickFile('', importFile)), btn('Rename', renameDoc)));
  b.append(h('h4', {}, 'Your projects, on this device'));
  const grid = h('div', { class: 'projects' }, 'Loading…'); b.append(grid); let seen = '';
  const show = list => {
    const key = JSON.stringify(list.sort((a, b) => b.updated - a.updated)); if (key === seen) return; seen = key; grid.innerHTML = '';
    list.forEach(m => {
      const card = h('div', { class: 'proj' + (m.id === project.id ? ' cur' : ''), role: 'button', tabindex: '0', 'aria-label': m.name }, h('img', { src: m.thumb || '', alt: '' }), h('div', {}, m.name), h('small', { style: 'color:var(--dim)' }, m.assets > 1 ? `${m.assets} assets` : `${m.w}×${m.h}${m.frames > 1 ? ' · ' + m.frames + 'f' : ''}`));
      longPress(card, () => projectMenu(m), () => { if (m.id !== project.id) openProject(m.id); else closeSheet(); });
      grid.append(card);
    });
    if (!list.length) grid.append('No saved projects yet');
  }; if (DB.shelf) show([...DB.shelf.values()]); DB.allMeta().then(show).catch(() => { grid.textContent = 'Storage unavailable'; });
  b.append(h('div', { class: 'gList' }, roomsOf().length ? navRow('share', 'Share the game', 'A link that plays, itch.io, one file', openShare) : null, navRow('more', 'Export ' + doc.name, 'PNG, GIF, Aseprite, Godot', () => pushSheet('export', 'Export ' + doc.name, exportSheet)), navRow('layers', 'Save the project as a file', 'Everything in one .picksel, opens on any device', madeFile(exportProject)), navRow('undo', 'History', 'Every step, also the ones you undid', () => pushSheet('history', 'History', historySheet)), ...keepRows()));
  b.append(h('div', { class: 'item gGap' }, h('div', { class: 't', style: 'white-space:normal' }, 'Picksel ' + VERSION, h('small', {}, WHATS_NEW)), h('button', { class: 'btn', onclick: () => checkForUpdate(true) }, 'Check')));
}
function exportSheet(b) {
  b.append(h('div', { class: 'list' },
    exportItem('PNG image', 'Current frame or all frames, scaled up', exportPNG),
    exportItem('Animated GIF', 'Loops, scaled for sharing', exportGIF),
    exportItem('Aseprite file', '.aseprite with layers, frames, tags & palette', exportAse),
    exportItem('Godot SpriteFrames', 'Sheet PNG + .tres (tags → animations) + JSON, zipped', exportGodot),
    doc.kind === 'map' ? exportItem('Godot room', 'TileMap scene + TileSet with collision + tileset PNG, zipped', exportRoom) : null,
    exportItem('Godot TileSet', 'Tile atlas PNG + .tres using your tile size (with collision)', exportTileset),
    exportItem('Picksel project', '.picksel backup — everything, reopen on any device', exportProject)));
}
const exportItem = (title, sub, fn) => { const it = h('div', { class: 'item', role: 'button', tabindex: '0', style: 'cursor:pointer' }, h('div', { class: 't' }, title, h('small', {}, sub))); it.onclick = madeFile(fn); return it; };
function projectMenu(m) {
  menu(m.name, [
    { label: 'Open', fn: () => openProject(m.id) },
    { label: 'Duplicate', fn: async () => { if (!await saveBeforeSwitch()) return; const d = await DB.get(m.id); if (!d) return; d.id = nid(); d.name = m.name + ' copy'; await DB.put(d); renderSheet(); } },
    { label: 'Delete', danger: true, fn: async () => { if (!await confirmBox('Delete project?', `"${m.name}" will be removed from this device.`, 'Delete', true)) return; await DB.del(m.id); if (m.id === project.id) { doc = newDoc(32, 32, 'Untitled'); setupDoc(); } renderSheet(); } },
  ]);
}
async function renameDoc() { const r = await ask('Project name', [{ key: 'n', label: 'Name', value: project.name }]); if (r && r.n.trim()) { const old = project.name; project.name = r.n.trim(); if (project.assets.length === 1 && doc.name === old) doc.name = project.name; dirty(); updTop(); renderSheet(); } }
async function renameAsset(a) { const r = await ask('Rename asset', [{ key: 'n', label: 'Name', value: a.name }]); if (r && r.n.trim()) { assetEdit(a, () => { a.name = r.n.trim(); }, 'Rename'); dirty(); updTop(); renderSheet(); } }

function newProjectDialog() {
  return dialog((box, close) => {
    const wI = h('input', { type: 'number', value: 32, inputmode: 'numeric' }), hI = h('input', { type: 'number', value: 32, inputmode: 'numeric' }), nI = h('input', { type: 'text', value: 'Untitled' });
    const bgI = h('select', {}, h('option', { value: 't' }, 'Transparent'), h('option', { value: 'w' }, 'White'), h('option', { value: 'c' }, 'Current color'));
    const pre = h('div', { class: 'presets' });
    for (const [w, hh, lbl] of [[16, 16], [24, 24], [32, 32], [48, 48], [64, 64], [128, 128], [256, 256], [320, 180, '320×180'], [480, 270, '480×270']]) pre.append(chip(lbl || w + '', false, () => { wI.value = w; hI.value = hh; }));
    box.append(h('h3', {}, 'New project'), pre, h('label', { class: 'f' }, h('span', {}, 'Name'), nI), h('div', { class: 'grid2' }, h('label', { class: 'f' }, h('span', {}, 'Width'), wI), h('label', { class: 'f' }, h('span', {}, 'Height'), hI)), h('label', { class: 'f' }, h('span', {}, 'Background'), bgI),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn pri', onclick: async () => {
        const w = clamp(Math.round(+wI.value || 32), 1, 2048), hh = clamp(Math.round(+hI.value || 32), 1, 2048);
        if (!await saveBeforeSwitch()) return; doc = newDoc(w, hh, nI.value.trim() || 'Untitled');
        if (bgI.value !== 't') doc.layers[0].cels[0] = new Uint32Array(w * hh).fill(bgI.value === 'w' ? 0xFFFFFFFF : S.fg);
        setupDoc(); closeSheet(); close();
      } }, 'Create')));
  });
}

