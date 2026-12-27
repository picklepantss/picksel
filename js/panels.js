'use strict';
/* Picksel — Canvas & settings sheet, file sheet. Files share one global scope; load order is set in index.html. */
/* ---------------- sheets: canvas & settings ----------------
   First what changes the picture, then how you look at it, then how it answers to your fingers. */
function moreSheet(b) {
  const room = doc.kind === 'map', bare = () => !float && L().cels.every(c => !c || isEmpty(c)), choice = (label, ...els) => h('div', { class: 'f' }, h('span', {}, label), ...els);
  b.append(h('h4', {}, room ? 'This room' : 'This picture'), h('div', { class: 'row' }, room ? btn('Room size…', resizeRoom) : doc.kind === 'tileset' ? btn('Size…', resizeTileset) : [btn('Size…', resizeCanvas), rest(btn('Trim', trimCanvas), () => !float && !trims(artBox())), btn('Scale…', scaleSprite), btn('Flip H', () => flipCanvas(true)), btn('Flip V', () => flipCanvas(false)), btn('Rotate 90°', rotateCanvas)]));
  b.append(h('h4', {}, `On the layer “${L().name}”`), h('div', { class: 'row' }, btn('Lighting…', openLight), ...[btn('Adjust colors…', adjustDialog), btn('Outline…', outlineLayer), btn('Snap to palette', snapToPalette)].map(q => rest(q, bare))));
  if (doc.kind === 'sprite') b.append(h('h4', {}, 'It repeats, like a wall or hills'), choice('You see its neighbors, and strokes go on at the other edge', segField([[0, 'No'], [1, 'Sideways'], [2, 'All around']], doc.seam || 0, v => {
    lookEdit('Repeating picture', () => { if (v) doc.seam = v; else delete doc.seam; }); buildOpts(); if (v) zoomBox(-doc.w / 2, v > 1 ? -doc.h / 2 : 0, doc.w * 2, v > 1 ? doc.h * 2 : doc.h); else fit();
  })));
  b.append(h('h4', {}, 'A picture to draw from'), h('div', { class: 'row' }, btn(doc.ref ? 'Replace…' : 'Load…', () => pickFile('image/*', loadRef)), doc.ref ? btn('Remove', () => { refEdit('Remove reference', null); renderSheet(); }, 'dan') : null));
  if (doc.ref) {
    const ro = h('input', { type: 'range', min: 5, max: 100, value: Math.round(doc.ref.opacity * 100) }); ro.oninput = () => { doc.ref.opacity = ro.value / 100; dirty(true); };
    b.append(h('label', { class: 'f' }, h('span', {}, 'How strongly it shows'), ro),
      toggleRow('Show it', 'It never gets into your exports', () => doc.ref.visible, v => { doc.ref.visible = v; dirty(true); }),
      toggleRow('In front of your drawing', 'To trace it', () => doc.ref.front, v => { doc.ref.front = v; dirty(true); }));
  } else b.append(h('p', { class: 'gHint' }, 'A photo or sketch behind your drawing. It never gets into your exports.'));
  b.append(h('h4', {}, 'What you see'), toggleRow(doc.kind === 'sprite' ? 'Pixel grid' : 'Grid', doc.kind === 'sprite' ? 'When you are close' : 'Its tiles, and single pixels when you are close', () => S.grid, v => { S.grid = v; saveS(); req(); }));
  if (doc.kind === 'sprite') {
    const { w, h: hh } = doc.tile, own = w === hh ? w : `${w}×${hh}`, sizes = [8, 16, 32]; if (S.tileGrid && !sizes.includes(own)) sizes.push(own);
    b.append(choice('Guide lines, every … pixels', segField([[0, 'Off'], ...sizes.map(n => [n, n])], S.tileGrid ? own : 0, v => { S.tileGrid = !!v; saveS(); if (+v) lookEdit('Guide lines', () => { doc.tile = { w: +v, h: +v }; }); req(); })));
  }
  b.append(toggleRow('Small map', 'In the corner while you are close. Drag it to move, hold it for a look from above', () => S.nav !== 'off', v => { S.nav = v ? 'auto' : 'off'; saveS(); req(); }),
    toggleRow('Preview window', 'The whole picture, small and moving. Tap it to pause', () => S.preview, v => { S.preview = v; saveS(); previewTick(); req(); }));
  b.append(h('h4', {}, 'Your fingers'),
    choice('Drawing hand · Undo and zoom come under its thumb', segField([['left', 'Left'], ['right', 'Right']], S.hand || 'right', v => { S.hand = v; saveS(); applyHand(); req(); })),
    toggleRow('Precision cursor', 'Drag to aim · tap DRAW for a dot, drag DRAW to paint', () => S.cursorMode, v => { S.cursorMode = v; saveS(); applyCursorMode(); }),
    toggleRow('Loupe', 'Shows what is under your finger', () => S.loupe, v => { S.loupe = v; saveS(); }),
    toggleRow('Hold to pick a color', 'Keep a finger still on the picture', () => S.longPress, v => { S.longPress = v; saveS(); }),
    toggleRow('Follow while drawing', 'The view moves on when your stroke reaches the edge', () => S.autoPan, v => { S.autoPan = v; saveS(); }));
  if (penSeen || S.penOnly === 'on') b.append(toggleRow('Only the Pencil draws', 'Fingers move the view', penOnly, v => { S.penOnly = v ? 'auto' : 'off'; saveS(); }));
  b.append(h('h4', {}, 'What fingers can do'), h('dl', { class: 'gKeys' }, [['Two, tap', 'Undo'], ['Two, drag or pinch', 'Move and zoom'], ['Pull away from Undo', 'The farther, the more steps'], ['Hold Undo', 'Every step as a list'], ['Hold a tool', 'Borrow it while you draw'], ['Slide on the lens', 'Zoom with one thumb']].flatMap(([a, c]) => [h('dt', {}, a), h('dd', {}, c)])));
  if (matchMedia('(any-hover:hover)').matches) b.append(h('p', { class: 'gHint' }, 'Keys: B E D S G L U O W I M V tools · X swap colors · [ ] size · , . frames · Space moves the view'));
}
function applyCursorMode() { drawBtn.style.display = S.cursorMode ? 'block' : 'none'; document.body.classList.toggle('cursor', !!S.cursorMode); req(); }
// One change to the drawing on this layer, in the selection if there is one: in this frame, or in all of them.
async function onLayer(title, label, fields, change) {
  if (!canEdit()) return; const l = L(); if (!l.cels.some(c => c)) return toast('Nothing is drawn on this layer');
  const all = [...fields, ...(doc.frames.length > 1 ? [{ key: 'all', label: 'In', type: 'select', value: '', options: [['', 'This frame'], ['1', 'All frames']] }] : [])], r = all.length ? await ask(title, all) : {};
  if (!r) return; commitFloat(); let n = 0; const c = l.cels[cur.frame]; if (!r.all && !c) return toast('Nothing is drawn in this frame');
  const work = c => { const src = c.slice(); change(c, src, r); for (let i = 0; i < c.length; i++) if (c[i] !== src[i]) { if (sel && !sel.mask[i]) c[i] = src[i]; else n++; } return src; };
  if (r.all) structural(() => { for (const c of l.cels) if (c) work(c); return n > 0; }, label); else { celUndo(l, cur.frame, work(c), label); dirty(); }
  toast(n ? `${label} · ${n} pixel${n > 1 ? 's' : ''}` : 'Nothing to change');
}
const outlineLayer = () => onLayer('Outline in your color', 'Outline', [{ key: 'where', label: 'Where', type: 'select', value: 'out', options: [['out', 'Around it'], ['in', 'On its edge']] }], (c, src, { where }) => {
  const W = doc.w, H = doc.h, out = where === 'out', full = i => src[i] >>> 24 > 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (full(i) !== out && [x > 0 && full(i - 1), x < W - 1 && full(i + 1), y > 0 && full(i - W), y < H - 1 && full(i + W)].includes(out)) c[i] = S.fg; }
});
const snapToPalette = () => { const p = project.palette; if (!p.length) return toast('The palette is empty'); return onLayer('Snap to palette', 'Snap to palette', [], (c, src) => { const near = new Map(); for (let i = 0; i < c.length; i++) { const v = src[i]; if (!(v >>> 24)) continue; const k = v & 0xFFFFFF; if (!near.has(k)) near.set(k, nearest(v, p) & 0xFFFFFF); c[i] = (near.get(k) | (v & 0xFF000000)) >>> 0; } }); };
function mapCels(fn, nw = doc.w, nh = doc.h) { for (const l of doc.layers) l.cels = l.cels.map(c => c ? fn(c) : null); doc.w = nw; doc.h = nh; }
// A new canvas around the same picture, which moves by dx,dy in it. Rooms where the sprite stands follow, so nothing jumps there.
function reframe(nw, nh, dx, dy, label) {
  commitFloat(); const W = doc.w, Hh = doc.h, before = snap(), entries = [];
  mapCels(c => { const o = new Uint32Array(nw * nh); for (let y = Math.max(0, -dy); y < Hh && y + dy < nh; y++) for (let x = Math.max(0, -dx); x < W && x + dx < nw; x++) o[(y + dy) * nw + x + dx] = c[y * W + x]; return o; }, nw, nh); sel = null; if (doc.foot) doc.foot = [doc.foot[0] + dx, doc.foot[1] + dy];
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
function artBox() { // what is drawn, in all frames together
  let x0 = doc.w, y0 = doc.h, x1 = -1, y1 = -1; for (const l of doc.layers) for (const c of l.cels) if (c) for (let i = 0; i < c.length; i++) if (c[i] >>> 24) { const x = i % doc.w, y = (i - x) / doc.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1, y1];
}
const trims = q => !!q && (q[0] || q[1] || q[2] < doc.w - 1 || q[3] < doc.h - 1);
function trimCanvas() { commitFloat(); const q = artBox(); if (trims(q)) reframe(q[2] - q[0] + 1, q[3] - q[1] + 1, -q[0], -q[1], 'Trim'); } // cut away the empty border around every frame
async function scaleSprite() {
  const r = await ask('Scale sprite (nearest neighbor)', [{ key: 's', label: 'Scale', type: 'select', value: '2', options: [['0.25', '25%'], ['0.5', '50%'], ['2', '200%'], ['3', '300%'], ['4', '400%']] }]);
  if (!r) return; const s = +r.s, nw = Math.max(1, Math.round(doc.w * s)), nh = Math.max(1, Math.round(doc.h * s));
  if (nw > 2048 || nh > 2048) return toast('Too large (max 2048)');
  const W = doc.w, Hh = doc.h; reshape('Scale sprite', c => { const o = new Uint32Array(nw * nh); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) o[y * nw + x] = c[Math.floor(y / s) * W + Math.floor(x / s)]; return o; }, nw, nh, q => q.map(v => v * s));
  if (doc.kind === 'sprite') toast(`${doc.w} × ${doc.h} pixels · in the rooms it still stands where it stood`);
}
// The whole picture turned, mirrored or scaled. Where it stands in a room, its feet stay in place.
function reshape(label, fn, nw, nh, area) {
  commitFloat(); const W = doc.w, Hh = doc.h, before = snap(); mapCels(fn, nw, nh); sel = null; delete doc.made; if (doc.foot) doc.foot = area([doc.foot[0], doc.foot[1], 0, 0]).slice(0, 2).map(Math.round); /* turned around, it is a drawing like any other */ const entries = [{ type: 'doc', aid: doc.id, before, after: snap() }, ...areaEntries(doc, area)]; if (nw !== W || nh !== Hh) entries.push(...followFrame(doc, W, Math.floor((nw - W) / 2), nh - Hh, false));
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
const openFiles = () => openSheet('file', 'Files and projects', fileSheet);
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
  const many = doc.frames.length > 1, kind = doc.kind;
  b.append(h('div', { class: 'list' },
    exportItem('PNG', many ? 'This frame, all frames side by side, or one file each' : 'In any size, every pixel sharp', exportPNG),
    many ? exportItem('Animated GIF', 'It moves everywhere, also in messages', exportGIF) : null,
    exportItem('Aseprite', many ? '.aseprite with its layers, frames and animations' : '.aseprite with its layers and colors', exportAse),
    kind === 'map' ? exportItem('Godot 4 room', 'A scene with its tiles, collision and things, in one zip', exportRoom)
      : kind === 'tileset' ? exportItem('Godot 4 TileSet', 'The tiles as PNG and .tres, with collision, in one zip', exportTileset)
      : exportItem('Godot 4 SpriteFrames', 'A sheet as PNG, .tres and .json, in one zip', exportGodot)));
}
const exportItem = (title, sub, fn) => { const it = h('div', { class: 'item', role: 'button', tabindex: '0', style: 'cursor:pointer' }, h('div', { class: 't' }, title, h('small', {}, sub))); it.onclick = madeFile(fn); return it; };
function projectMenu(m) {
  menu(m.name, [
    { label: 'Open', fn: () => openProject(m.id) },
    { label: 'Duplicate', fn: async () => { if (!await saveBeforeSwitch()) return; const d = await DB.get(m.id); if (!d) return; d.id = nid(); delete d.with; d.name = m.name + ' copy'; await DB.put(d); renderSheet(); } },
    { label: 'Delete', danger: true, fn: async () => { if (!await confirmBox('Delete project?', `"${m.name}" will be removed from this device.`, 'Delete', true)) return; await DB.del(m.id); if (m.id === project.id) { doc = newDoc(32, 32, 'Untitled'); setupDoc(); } renderSheet(); } },
  ]);
}
async function renameDoc() { const r = await ask('Project name', [{ key: 'n', label: 'Name', value: project.name }]); if (r && r.n.trim()) { const old = project.name; project.name = r.n.trim(); if (project.assets.length === 1 && doc.name === old) doc.name = project.name; dirty(); updTop(); renderSheet(); } }
async function renameAsset(a) { const r = await ask('Rename asset', [{ key: 'n', label: 'Name', value: a.name }]); if (r && r.n.trim()) { assetEdit(a, () => { a.name = r.n.trim(); }, 'Rename'); dirty(); updTop(); renderSheet(); } }

function newProjectDialog() {
  return dialog((box, close) => {
    const w = numField(32, { min: 1, max: 2048 }), hh = numField(32, { min: 1, max: 2048 }), name = h('input', { type: 'text', value: 'Untitled', enterkeyhint: 'done' });
    box.append(h('h3', {}, 'New drawing'), h('div', { class: 'presets' }, [[256, 256], [320, 180], [480, 270]].map(([x, y]) => chip(`${x}×${y}`, false, () => { w.value = x; hh.value = y; }))), h('div', { class: 'grid2' }, field('Width', w), field('Height', hh)), h('label', { class: 'f' }, h('span', {}, 'Name'), name),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn pri', onclick: async () => {
        const x = +w.value, y = +hh.value, n = name.value.trim() || 'Untitled'; if (!await saveBeforeSwitch()) return; doc = newDoc(x, y, n); setupDoc(); closeSheet(); close();
      } }, 'Create')));
  });
}
