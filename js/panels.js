'use strict';
/* Picksel — Canvas & settings sheet, file sheet. Files share one global scope; load order is set in index.html. */
/* ---------------- sheets: canvas & settings ---------------- */
function moreSheet(b) {
  b.append(btn('Edit animation range…', openAnimation, 'full', 'film'));
  b.append(h('h4', {}, 'Canvas'), h('div', { class: 'row' }, btn('Resize…', resizeCanvas), btn('Scale…', scaleSprite), btn('Flip H', () => flipCanvas(true)), btn('Flip V', () => flipCanvas(false)), btn('Rotate 90°', rotateCanvas), btn('Fit view', fit)));
  b.append(h('h4', {}, 'Tile mode — for seamless walls & tilesets'));
  if (doc.kind !== 'map') {
    const upd = () => { doc.tile = { w: Math.max(1, +tw.value || 16), h: Math.max(1, +th.value || 16) }; dirty(); };
    const tw = numField(doc.tile.w, { min: 1, max: 512, on: upd }), th = numField(doc.tile.h, { min: 1, max: 512, on: upd });
    b.append(h('div', { class: 'grid2' }, h('div', { class: 'f' }, h('span', {}, 'Tile width'), tw), h('div', { class: 'f' }, h('span', {}, 'Tile height'), th)));
  }
  b.append(toggleRow('Tile grid', 'Shows tile boundaries', () => S.tileGrid, v => { S.tileGrid = v; saveS(); req(); }),
    toggleRow('Seamless wrap', 'Strokes, fills & move wrap around the edges', () => S.wrap, v => { S.wrap = v; saveS(); req(); buildOpts(); }),
    toggleRow('Tiled preview', 'Repeats the canvas 3×3 around itself', () => S.tiled, v => { S.tiled = v; saveS(); req(); }));
  b.append(h('h4', {}, 'View'),
    toggleRow('Pixel grid', 'When zoomed in', () => S.grid, v => { S.grid = v; saveS(); req(); }),
    toggleRow('Pixel lint', 'Flags corner pixels, strays and off-palette colors on the current layer', () => S.lint, v => { S.lint = v; saveS(); req(); }),
    toggleRow('Value check', 'Grayscale view to judge light and dark', () => S.valueView, v => { S.valueView = v; saveS(); moodVer++; refreshColorUI(); }),
    (() => { const ns = h('select', {}, h('option', { value: 'auto' }, 'Navigator: when zoomed in'), h('option', { value: 'on' }, 'Navigator: always'), h('option', { value: 'off' }, 'Navigator: off')); ns.value = S.nav || 'auto'; ns.onchange = () => { S.nav = ns.value; saveS(); req(); }; return h('label', { class: 'f' }, h('span', {}, 'Mini-map · tap/drag to move · hold for bird\'s-eye · double-tap for whole view'), ns); })(),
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
  b.append(h('p', { style: 'color:var(--dim);font-size:12px;margin:6px 0' }, '2-finger tap = undo · 3-finger tap = redo · 3-finger slide = scrub history · pinch = zoom · 2-finger drag = pan · 2-finger hold = quick ring · hold a tool while you draw to borrow it · long-press undo = history'));
  b.append(h('h4', {}, 'Reference image (not exported)'));
  b.append(h('div', { class: 'row' }, btn(doc.ref ? 'Replace…' : 'Load…', () => pickFile('image/*', loadRef)), doc.ref ? btn('Remove', () => { doc.ref = null; dirty(); renderSheet(); }, 'dan') : null));
  if (doc.ref) {
    const ro = h('input', { type: 'range', min: 5, max: 100, value: Math.round(doc.ref.opacity * 100) }); ro.oninput = () => { doc.ref.opacity = ro.value / 100; dirty(true); };
    b.append(h('label', { class: 'f' }, h('span', {}, 'Opacity'), ro),
      toggleRow('Show reference', null, () => doc.ref.visible, v => { doc.ref.visible = v; dirty(true); }),
      toggleRow('In front of art', 'Trace on top', () => doc.ref.front, v => { doc.ref.front = v; dirty(true); }));
  }
  b.append(h('h4', {}, 'Effects (current layer)'), h('div', { class: 'row' },
    btn('Lighting…', openLight), btn('Adjust colors…', adjustDialog), btn('Outline', () => effect('outline')), btn('Inner outline', () => effect('inline')), btn('Snap to palette', () => effect('snap')), btn('Replace color…', replaceColor)));
  b.append(h('p', { style: 'color:var(--dim);font-size:12px;margin-top:18px' }, `Picksel ${VERSION} · Shortcuts: B E D S G L U O I M V tools · X swap · [ ] size · , . frames · Space pan`));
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
async function resizeCanvas() {
  const anchors = [['tl', 'Top-left'], ['tc', 'Top-center'], ['tr', 'Top-right'], ['ml', 'Middle-left'], ['mc', 'Center'], ['mr', 'Middle-right'], ['bl', 'Bottom-left'], ['bc', 'Bottom-center'], ['br', 'Bottom-right']];
  const r = await ask('Resize canvas', [{ key: 'w', label: 'Width', type: 'number', value: doc.w }, { key: 'h', label: 'Height', type: 'number', value: doc.h }, { key: 'a', label: 'Anchor', type: 'select', value: 'mc', options: anchors }]);
  if (!r) return; const nw = clamp(Math.round(r.w), 1, 2048), nh = clamp(Math.round(r.h), 1, 2048);
  const ax = { l: 0, c: .5, r: 1 }[r.a[1]], ay = { t: 0, m: .5, b: 1 }[r.a[0]], dx = Math.round((nw - doc.w) * ax), dy = Math.round((nh - doc.h) * ay);
  nextLabel = 'Resize canvas'; structural(() => { const W = doc.w, H = doc.h; mapCels(c => { const o = new Uint32Array(nw * nh); for (let y = 0; y < H; y++) { const Y = y + dy; if (Y < 0 || Y >= nh) continue; for (let x = 0; x < W; x++) { const X = x + dx; if (X >= 0 && X < nw) o[Y * nw + X] = c[y * W + x]; } } return o; }, nw, nh); sel = null; });
  fit();
}
async function scaleSprite() {
  const r = await ask('Scale sprite (nearest neighbor)', [{ key: 's', label: 'Scale', type: 'select', value: '2', options: [['0.25', '25%'], ['0.5', '50%'], ['2', '200%'], ['3', '300%'], ['4', '400%']] }]);
  if (!r) return; const s = +r.s, nw = Math.max(1, Math.round(doc.w * s)), nh = Math.max(1, Math.round(doc.h * s));
  if (nw > 2048 || nh > 2048) return toast('Too large (max 2048)');
  nextLabel = 'Scale sprite'; structural(() => { const W = doc.w; mapCels(c => { const o = new Uint32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) o[y * nw + x] = c[Math.floor(y / s) * W + Math.floor(x / s)]; return o; }, nw, nh); sel = null; });
  fit();
}
function flipCanvas(horiz) { nextLabel = 'Flip canvas'; structural(() => { const W = doc.w, H = doc.h; mapCels(c => { const o = new Uint32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = horiz ? c[y * W + W - 1 - x] : c[(H - 1 - y) * W + x]; return o; }); }); }
function rotateCanvas() { nextLabel = 'Rotate canvas'; structural(() => { const W = doc.w, H = doc.h; mapCels(c => { const o = new Uint32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[x * H + (H - 1 - y)] = c[y * W + x]; return o; }, H, W); sel = null; }); fit(); }
function cropToSel() {
  if (!sel) return; const { x0, y0, x1, y1 } = sel, nw = x1 - x0 + 1, nh = y1 - y0 + 1;
  nextLabel = 'Crop'; structural(() => { const W = doc.w; mapCels(c => { const o = new Uint32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) o[y * nw + x] = c[(y0 + y) * W + x0 + x]; return o; }, nw, nh); sel = null; });
  fit(); buildOpts();
}
async function loadRef(file) {
  const img = await loadImage(file); const m = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * m); c.height = Math.round(img.height * m); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  doc.ref = { src: c.toDataURL('image/jpeg', 0.85), opacity: 0.5, visible: true, front: false }; dirty(); renderSheet(); toast('Reference loaded');
}

/* ---------------- file sheet ---------------- */
function fileSheet(b) {
  b.append(h('div', { class: 'item', style: 'margin-bottom:10px' }, h('div', { class: 't', style: 'white-space:normal' }, `You're on v${VERSION}`, h('small', {}, WHATS_NEW)),
    h('button', { class: 'btn', onclick: () => checkForUpdate(true) }, 'Check for update')));
  b.append(h('div', { class: 'row' }, btn('Game studio', openStudio), btn('New', newProjectDialog, 'pri', 'plus'), btn('Import…', () => pickFile('', importFile)), btn('Rename', renameDoc), btn('History', openHistory, '', 'undo')));
  b.append(h('h4', {}, 'Export'));
  b.append(h('div', { class: 'list' },
    exportItem('PNG image', 'Current frame or all frames, scaled up', exportPNG),
    exportItem('Godot SpriteFrames', 'Sheet PNG + .tres (tags → animations) + JSON, zipped', exportGodot),
    doc.kind === 'map' ? exportItem('Godot room', 'TileMap scene + TileSet with collision + tileset PNG, zipped', exportRoom) : null,
    exportItem('Godot TileSet', 'Tile atlas PNG + .tres using your tile size (with collision)', exportTileset),
    exportItem('Animated GIF', 'Loops, scaled for sharing', exportGIF),
    exportItem('Aseprite file', '.aseprite with layers, frames, tags & palette', exportAse),
    exportItem('Picksel project', '.picksel backup — everything, reopen on any device', exportProject)));
  b.append(h('h4', {}, 'Projects (saved on this device)'));
  const grid = h('div', { class: 'projects' }, 'Loading…'); b.append(grid);
  DB.allMeta().then(list => {
    grid.innerHTML = '';
    list.sort((a, b) => b.updated - a.updated).forEach(m => {
      const card = h('div', { class: 'proj' + (m.id === project.id ? ' cur' : '') }, h('img', { src: m.thumb || '', alt: '' }), h('div', {}, m.name), h('small', { style: 'color:var(--dim)' }, m.assets > 1 ? `${m.assets} assets` : `${m.w}×${m.h}${m.frames > 1 ? ' · ' + m.frames + 'f' : ''}`));
      longPress(card, () => projectMenu(m), () => { if (m.id !== project.id) openProject(m.id); });
      grid.append(card);
    });
    if (!list.length) grid.append('No saved projects yet');
  }).catch(() => { grid.textContent = 'Storage unavailable'; });
}
const exportItem = (title, sub, fn) => { const it = h('div', { class: 'item', style: 'cursor:pointer' }, h('div', { class: 't' }, title, h('small', {}, sub))); it.onclick = fn; return it; };
function projectMenu(m) {
  menu(m.name, [
    { label: 'Open', fn: () => openProject(m.id) },
    { label: 'Duplicate', fn: async () => { if (!await saveBeforeSwitch()) return; const d = await DB.get(m.id); if (!d) return; d.id = nid(); d.name = m.name + ' copy'; await DB.put(d); renderSheet(); } },
    { label: 'Delete', danger: true, fn: async () => { if (!await confirmBox('Delete project?', `"${m.name}" will be removed from this device.`, 'Delete', true)) return; await DB.del(m.id); if (m.id === project.id) { doc = newDoc(32, 32, 'Untitled'); setupDoc(); } renderSheet(); } },
  ]);
}
async function renameDoc() { const r = await ask('Project name', [{ key: 'n', label: 'Name', value: project.name }]); if (r && r.n.trim()) { const old = project.name; project.name = r.n.trim(); if (project.assets.length === 1 && doc.name === old) doc.name = project.name; dirty(); updTop(); renderSheet(); } }
async function renameAsset(a) { const r = await ask('Rename asset', [{ key: 'n', label: 'Name', value: a.name }]); if (r && r.n.trim()) { a.name = r.n.trim(); dirty(); updTop(); renderSheet(); } }

/* ---------------- project sheet: the assets in this project ---------------- */
function openProjectSheet() { openSheet('project', 'Project', projectSheet); }
function projectSheet(b) {
  b.append(h('div', { class: 'row', style: 'flex-wrap:nowrap' }, h('div', { style: 'flex:1;min-width:0;font-weight:700;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, project.name), btn('Rename', renameDoc)));
  b.append(h('p', { style: 'color:var(--dim);font-size:12px;margin:4px 0 10px' }, `${project.assets.length} asset${project.assets.length > 1 ? 's' : ''} · all share one ${project.palette.length}-color palette · tap to switch, long-press for options`));
  const grid = h('div', { class: 'projects' });
  for (const a of project.assets) {
    const th = arrToCanvas(composite(0, { float: false }, a), a.w, a.h);
    const sub = a.kind === 'map' ? `Room · ${a.cols}×${a.rows} tiles` : a.kind === 'tileset' ? `Tileset · ${a.tile.w}×${a.tile.h} tiles` : `${a.w}×${a.h}${a.frames.length > 1 ? ' · ' + a.frames.length + ' frames' : ''}`;
    const card = h('div', { class: 'proj' + (a === doc ? ' cur' : '') }, th, h('div', {}, a.name), h('small', { style: 'color:var(--dim)' }, sub));
    longPress(card, () => assetMenu(a), () => { if (a !== doc) { switchAsset(a.id); closeSheet(); } });
    grid.append(card);
  }
  b.append(grid);
  b.append(h('div', { class: 'row', style: 'margin-top:12px' }, btn('Sprite', () => newAssetDialog('sprite'), 'pri', 'plus'), btn('Tileset', () => newAssetDialog('tileset'), '', 'plus'), btn('Room', newRoomDialog, '', 'plus'), btn('From file…', () => pickFile('', f => importFile(f, true)))));
}
function assetMenu(a) {
  menu(a.name, [
    a !== doc ? { label: 'Open', fn: () => { switchAsset(a.id); closeSheet(); } } : null,
    { label: 'Rename…', fn: () => renameAsset(a) },
    { label: 'Duplicate', fn: () => { const c = hydrateAsset({ ...serializeAsset(a), id: nid(), name: a.name + ' copy' }); for (const l of c.layers) l.id = nid(); addAsset(c); renderSheet(); } },
    a.kind !== 'map' ? { label: a.kind === 'tileset' ? 'Treat as sprite' : 'Treat as tileset', fn: () => { a.kind = a.kind === 'tileset' ? 'sprite' : 'tileset'; dirty(); renderSheet(); } } : null,
    { label: 'Delete', danger: true, fn: async () => {
      if (project.assets.length < 2) return toast('A project needs at least one asset');
      commitFloat();
      const users = project.assets.filter(m => m.kind === 'map' && m.tilesetId === a.id).length;
      if (!await confirmBox('Delete asset?', `"${a.name}" will be removed from this project.${users ? ` ${users} room${users > 1 ? 's use' : ' uses'} it and will go blank.` : ''} History steps on it will be skipped.`, 'Delete', true)) return;
      project.assets = project.assets.filter(x => x !== a); assetViews.delete(a.id);
      if (a === doc) { doc = null; switchAsset(project.assets[0].id); }
      scheduleSave(); renderSheet();
    } },
  ]);
}
async function newAssetDialog(kind) {
  const n = project.assets.filter(a => a.kind === kind).length + 1;
  const fields = kind === 'tileset'
    ? [{ key: 'name', label: 'Name', value: 'Tileset ' + n }, { key: 'tw', label: 'Tile width', type: 'number', value: doc.tile.w || 16 }, { key: 'th', label: 'Tile height', type: 'number', value: doc.tile.h || 16 }, { key: 'cols', label: 'Columns', type: 'number', value: 8 }, { key: 'rows', label: 'Rows', type: 'number', value: 4 }]
    : [{ key: 'name', label: 'Name', value: 'Sprite ' + n }, { key: 'w', label: 'Width', type: 'number', value: doc.w }, { key: 'h', label: 'Height', type: 'number', value: doc.h }];
  const r = await ask(kind === 'tileset' ? 'New tileset' : 'New sprite', fields, 'Create', 'Uses the project palette.');
  if (!r) return;
  let a;
  if (kind === 'tileset') {
    const tw = clamp(Math.round(r.tw) || 16, 1, 512), th = clamp(Math.round(r.th) || 16, 1, 512);
    const w = clamp(tw * (Math.round(r.cols) || 8), 1, 2048), hh = clamp(th * (Math.round(r.rows) || 4), 1, 2048);
    a = mkAsset(w, hh, r.name.trim() || 'Tileset', 'tileset'); a.tile = { w: tw, h: th };
  } else a = mkAsset(clamp(Math.round(r.w) || 32, 1, 2048), clamp(Math.round(r.h) || 32, 1, 2048), r.name.trim() || 'Sprite');
  addAsset(a); closeSheet();
}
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

