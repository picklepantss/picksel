'use strict';
/* Picksel — Storage (IndexedDB), import & export. Files share one global scope; load order is set in index.html. */
/* ---------------- storage ---------------- */
const DB = {
  db: null,
  shelf: null, // the projects as last seen: a page shows them at once, and nothing moves under the finger
  open() {
    if (this.db) return Promise.resolve(this.db);
    // Safari sometimes never answers the first request after a start. Ask once more before giving up.
    return this.ask(3000).catch(e => e.late ? this.ask(7000) : Promise.reject(e));
  },
  ask(ms) {
    return new Promise((res, rej) => {
      setTimeout(() => rej(Object.assign(Error('Storage does not answer'), { late: true })), ms);
      const r = indexedDB.open('picksel', 2);
      r.onupgradeneeded = () => { const db = r.result; for (const n of ['projects', 'meta']) if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' }); if (!db.objectStoreNames.contains('history')) db.createObjectStore('history'); };
      r.onsuccess = () => {
        const db = r.result;
        // Safari can close idle connections when a tab is suspended.
        db.onclose = db.onversionchange = () => {
          if (this.db === db) this.db = null;
          db.close();
        };
        this.db = db; res(db);
      };
      r.onerror = () => rej(r.error);
    });
  },
  async run(stores, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => { const t = db.transaction(stores, mode); let out; const r = fn(t); if (r && 'onsuccess' in r) r.onsuccess = () => out = r.result; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  },
  get(id) { return this.run(['projects'], 'readonly', t => t.objectStore('projects').get(id)); },
  put(d, thumb, when) {
    const a = d.assets ? (d.assets.find(x => x.id === d.active) || d.assets[0]) : d;
    const meta = { id: d.id, name: d.name, w: a.w, h: a.h, frames: a.frames.length, assets: d.assets ? d.assets.length : 1, updated: when || Date.now(), thumb: thumb || '' };
    return this.run(['projects', 'meta'], 'readwrite', t => { t.objectStore('projects').put(d); t.objectStore('meta').put(meta); }).then(() => { if (this.shelf) this.shelf.set(d.id, meta); });
  },
  del(id) { return this.run(['projects', 'meta', 'history'], 'readwrite', t => { t.objectStore('projects').delete(id); t.objectStore('meta').delete(id); t.objectStore('history').delete(id); t.objectStore('history').delete('with:' + id); }).then(() => { if (this.shelf) this.shelf.delete(id); }); },
  putHist(id, hist) { return this.run(['history'], 'readwrite', t => { t.objectStore('history').put(hist, id); }); },
  getHist(id) { return this.run(['history'], 'readonly', t => t.objectStore('history').get(id)); },
  allMeta() { return this.run(['meta'], 'readonly', t => t.objectStore('meta').getAll()).then(l => { this.shelf = new Map(l.map(m => [m.id, m])); return l; }); },
};
let saveT = 0, activeSave = null;
function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(() => saveNow(), 1500); }
function serializeAsset(a) {
  const extra = a.kind === 'map' ? { tilesetId: a.tilesetId, cols: a.cols, rows: a.rows, tiles: a.tiles.slice() } : {};
  if (a.tileProps) extra.tileProps = { ...a.tileProps };
  if (a.objects && a.objects.length) extra.objects = cloneObjs(a.objects);
  for (const k of ['role', 'rules', 'game', 'terrains', 'seam', 'made', 'foot']) if (a[k] != null) extra[k] = clone(a[k]); // made: the recipe it was drawn from (js/pieces.js), foot: the place that stands on the ground
  return { ...extra, id: a.id, name: a.name, kind: a.kind || 'sprite', w: a.w, h: a.h, tags: a.tags.map(t => ({ ...t })), tile: { ...a.tile }, ref: a.ref ? { ...a.ref } : null,
    frames: a.frames.map(f => ({ ...f })), layers: a.layers.map(l => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blend: l.blend, alphaLock: l.alphaLock, cels: l.cels.map(c => c && c.slice()) })) };
}
function serialize() {
  // A lifted selection leaves a hole in the source cel until accepted.
  // Keep the pending move recoverable even if iOS discards this tab.
  const pending = float && { ...float, data: float.data.slice(), mask: float.mask.slice(), before: float.before && float.before.slice() };
  return { pending, id: project.id, name: project.name, created: project.created, palette: project.palette.slice(), rampStarts: project.rampStarts.slice(), moods: JSON.parse(JSON.stringify(project.moods)), activeMood: project.activeMood, active: doc.id, assets: project.assets.map(serializeAsset),
    game: clone(project.game), sounds: clone(project.sounds), songs: clone(project.songs), ...(project.with ? { with: clone(project.with) } : {}) };
}
function thumbURL(a = doc) {
  const s = Math.max(1, Math.floor(96 / Math.max(a.w, a.h))), c = document.createElement('canvas');
  const sc = Math.min(1, 160 / Math.max(a.w, a.h));
  c.width = Math.max(1, Math.round(a.w * s * sc)); c.height = Math.max(1, Math.round(a.h * s * sc));
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; if (a.kind === 'map') { x.fillStyle = roomSky(a); x.fillRect(0, 0, c.width, c.height); } x.drawImage(arrToCanvas(composite(0, {}, a), a.w, a.h), 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
function warnUnsaved() {
  if (!$('saveRetry')) {
    const retry = h('button', { id: 'saveRetry', role: 'alert',
      style: 'position:absolute;top:8px;left:8px;padding:10px;border-radius:10px;background:#942642;color:white',
      onclick: () => saveNow(true) }, 'Unsaved · Retry');
    $('stage').append(retry);
  }
  toast('Save failed · Export a .picksel backup');
}
async function writeProject(source, announce) {
  try {
    await DB.put(serialize(), thumbURL());
    if (project !== source) return false;
    await saveHistory();
    if (project !== source) return false;
    S.lastProject = source.id; flushSettings();
    $('saveRetry')?.remove();
    if (announce) toast('Saved');
    Shared.soon(); return true;
  } catch (e) {
    console.error(e);
    if (project === source) warnUnsaved();
    return false;
  }
}
async function saveNow(announce) {
  if (!doc || !project) return false;
  const source = project;
  // A switch or pagehide during autosave needs its own fresh snapshot.
  while (activeSave) await activeSave;
  if (source !== project) return false;
  clearTimeout(saveT); saveT = 0;
  activeSave = writeProject(source, announce);
  try { return await activeSave; }
  finally { activeSave = null; }
}
async function saveBeforeSwitch() {
  const source = project;
  do {
    if (stroke) { toast('Finish drawing first'); return false; }
    commitFloat();
    if (!await saveNow() || source !== project) return false;
  } while (saveT);
  return true;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', () => saveNow());
function hydrateAsset(a) {
  a.kind = a.kind || 'sprite'; a.tags = a.tags || []; a.tile = a.tile || { w: 16, h: 16 }; a.ref = a.ref || null; a.frames = a.frames && a.frames.length ? a.frames : [{ dur: 100 }];
  a.id = a.id || nid(); a.name = a.name || 'Sprite'; if (a.foot && !(a.foot.length === 2 && a.foot.every(Number.isFinite))) delete a.foot; if (a.made) { const m = a.made; if (a.foot && Object.hasOwn(PIECES, m.by)) a.made = { ...cleanMade(m), sum: String(m.sum || '') }; else delete a.made; }
  if (a.kind === 'map') { a.tiles = a.tiles instanceof Int16Array ? a.tiles : Int16Array.from(a.tiles || new Array(a.cols * a.rows).fill(-1)); }
  for (const l of a.layers) { l.id = l.id || nid(); l.cels = l.cels || []; while (l.cels.length < a.frames.length) l.cels.push(null); l.opacity = l.opacity ?? 255; l.visible = l.visible !== false; }
  return bindPalette(a);
}
// Accepts a stored v2 project, a v1 single-sprite record, or a sprite-like object (imports). Sets `project`, returns the active asset.
function hydrate(d) {
  if (!d.assets) { const pal = d.palette; const a = { ...d }; delete a.palette; a.id = nid(); d = { id: d.id || nid(), name: d.name, created: d.created, palette: pal, assets: [a], active: a.id }; }
  const pal = d.palette && d.palette.length ? d.palette : DEFAULT_PAL();
  project = { id: d.id || nid(), name: d.name || 'Untitled', created: d.created || Date.now(), palette: pal, rampStarts: d.rampStarts || defaultRampsFor(pal), moods: d.moods || [], activeMood: d.activeMood || null, assets: d.assets.map(hydrateAsset), active: d.active,
    game: { ...defaultGame(), ...d.game }, sounds: d.sounds || [], songs: d.songs || [] };
  if (!d.game) oldPlayPrefs();
  if (d.pending) project.pending = d.pending; if (d.with) project.with = d.with; // who else works on it (js/shared.js)
  moodVer++;
  return project.assets.find(a => a.id === project.active) || project.assets[0];
}
const assetViews = new Map();
function setupDoc(keepHistory) {
  if (run) closePlay(); // a game that still waits belongs to the project that was open
  cur = { layer: clamp(doc.layers.length - 1, 0, 99), frame: 0 }; sel = null; float = null; stroke = null;
  live = null; stampSource = objSel = swEdit = null; pickLayerNext = false;
  if (project.pending) {
    const f = project.pending, layer = doc.layers.findIndex(l => l.id === f.lid);
    if (layer >= 0 && doc.frames[f.frame]) { float = f; cur = { layer, frame: f.frame }; }
    delete project.pending;
  }
  if (!keepHistory) newHistory();
  assetViews.clear(); project.active = doc.id;
  onionCache.clear(); compDirty = true; docVer++;
  stripFor(); homeView(); refreshAll(); saveNow();
}
async function openProject(id) {
  if (!await saveBeforeSwitch()) return;
  const source = project;
  let d, hist;
  try { d = await DB.get(id); hist = await readHistory(id); }
  catch (e) { console.error(e); return toast('Could not read project'); }
  if (source !== project || !d || saveT || stroke) return toast('Could not open · Try again');
  stopPlay();
  doc = hydrate(d); takeHistory(hist); setupDoc(true); closeSheet();
}
// Switch the active asset inside the project. fromHistory = called while walking history (no save/refresh).
function switchAsset(id, fromHistory) {
  if (doc && doc.id === id) return true;
  const a = project.assets.find(x => x.id === id); if (!a) return false;
  if (!fromHistory) commitFloat();
  if (playing) stopPlay();
  if (doc) assetViews.set(doc.id, { view: { ...view }, cur: { ...cur } });
  if (a.kind === 'map') cameFrom = null; else if (doc && doc.kind === 'map') cameFrom = { id: doc.id, tool: ['tiles', 'objects'].includes(S.tool) ? S.tool : 'objects' }; stampSource = objSel = null; pickLayerNext = false;
  doc = a; project.active = id; sel = null; float = null;
  onionCache.clear(); compDirty = true; docVer++; stripFor();
  const v = assetViews.get(id);
  if (v) { if (v.view) Object.assign(view, v.view); else homeView(); cur = { layer: clamp(v.cur.layer, 0, doc.layers.length - 1), frame: clamp(v.cur.frame, 0, doc.frames.length - 1) }; }
  else { cur = { layer: doc.layers.length - 1, frame: 0 }; homeView(); }
  if (!fromHistory) { refreshAll(); scheduleSave(); toast(doc.name); }
  return true;
}
let cameFrom = null; // the room a drawing was opened from: one tap leads back
// Back from drawing: what stands nowhere yet is in the hand, anything else is chosen where it stands.
function backInRoom(a) {
  const o = objsOf(doc).findLast(o => o.src === a.id); if (o) objSel = o.id; else if (!usesOf(a.id) && !isEmpty(firstLook(a))) { stampSource = S.objSrc = a.id; toast('Tap to place ' + a.name); } else return; buildPalette(); buildOpts(); req();
}
const addAsset = (a, label) => addAssets([a], a, label);
// A picture comes in together with its colors, and both go again with one step back.
function bringIn(a, cols) { let n = 0; together('Import ' + a.name, () => { if (cols.some(c => !project.palette.includes(c))) projUndo('Import colors', () => { n = mergePalette(cols); }); addAssets([a], a); }); return n ? ` · ${n} new color${n > 1 ? 's' : ''}` : ''; }
function mergePalette(cols) {
  const have = new Set(project.palette); let n = 0;
  for (const c of cols) if (!have.has(c)) { project.palette.push(c); have.add(c); n++; }
  return n;
}
function refreshAll() {
  if (cur.layer >= doc.layers.length) cur.layer = doc.layers.length - 1;
  if (cur.frame >= doc.frames.length) cur.frame = doc.frames.length - 1;
  compDirty = true; updTop(); buildOpts(); buildPalette(); buildTimeline(); renderSheet(); req();
}

/* ---------------- import ---------------- */
function pickFile(accept, cb) {
  const inp = $('fileIn'); inp.value = ''; inp.accept = accept || '';
  inp.onchange = () => { const f = inp.files[0]; if (f) Promise.resolve(cb(f)).catch(e => { console.error(e); toast('Import failed: ' + (e.message || e)); }); };
  inp.click();
}
function loadImage(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { res(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => rej(new Error('Not an image')); i.src = u; }); }
function imageArr(img, w = img.width, hh = img.height, sx = 0, sy = 0) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, sx, sy, w, hh, 0, 0, w, hh); return canvasToArr(c);
}
// A picture file as pixels: { w, h, frames: [{ px, dur }] }. PNG and GIF are read here and stay exactly what they are; anything else the browser has to read.
// One that is larger than `most` comes back without frames. A room may be wider than any picture that is let in from outside.
async function readPicture(file, most = 1 / 0) {
  const u8 = new Uint8Array(await file.arrayBuffer()), g = Formats.readGIF(u8); if (g) return g;
  const q = await Formats.readPNG(u8, most); if (q) return { w: q.w, h: q.h, frames: q.px ? [{ px: q.px, dur: 100 }] : [] };
  const img = await loadImage(file); if (img.width > most || img.height > most) return { w: img.width, h: img.height, frames: [] };
  if (canvasLies()) setTimeout(() => toast('Safari changes colors a little when it reads this kind of picture. PNG and GIF come in exactly.'), 1200); return { w: img.width, h: img.height, frames: [{ px: imageArr(img), dur: 100 }] };
}
// Some browsers give back slightly other colors than were drawn, to protect people from being recognized.
let lies = null;
function canvasLies() { if (lies == null) { const a = Uint32Array.from({ length: 64 }, (_, i) => 0xff000000 | (i * 0x3f1d2b + 0x204060) & 0xffffff); lies = !eqArr(a, canvasToArr(arrToCanvas(a, 8, 8))); } return lies; }
// The colors to draw with, from dark to light. A photo has too many.
const fewColors = frames => { const s = new Set(); for (const f of frames) for (const c of f.px) if (c >>> 24 === 255) { s.add(c); if (s.size > 128) return []; } return [...s].sort((a, b) => luma(a) - luma(b)); };
const cutOut = (px, w, x, y, cw, ch) => { const o = new Uint32Array(cw * ch); for (let j = 0; j < ch; j++) o.set(px.subarray((y + j) * w + x, (y + j) * w + x + cw), j * cw); return o; };
async function importFile(file, intoProject) {
  const name = file.name.replace(/\.[^.]+$/, ''), ext = (file.name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase();
  if (ext === 'aseprite' || ext === 'ase') {
    const a = await Formats.readAseprite(await file.arrayBuffer());
    const sprite = { id: nid(), name, kind: 'sprite', w: a.w, h: a.h, tags: a.tags, tile: a.grid || { w: 16, h: 16 }, ref: null, frames: a.frames,
      layers: a.layers.map(l => ({ id: nid(), name: l.name, visible: l.visible, locked: false, opacity: l.opacity, blend: l.blend, cels: l.cels })) };
    const msg = `${a.layers.length} layer${a.layers.length > 1 ? 's' : ''}, ${a.frames.length} frame${a.frames.length > 1 ? 's' : ''}`;
    const asNew = async () => { if (!await saveBeforeSwitch()) return; doc = hydrate({ ...sprite, palette: a.palette.length ? a.palette : DEFAULT_PAL(), created: Date.now() }); setupDoc(); closeSheet(); toast('Opened ' + msg); };
    const addIn = () => { const more = bringIn(hydrateAsset(sprite), a.palette); closeSheet(); toast(`Added ${name}${more}`); };
    if (intoProject) return addIn();
    return menu(`${alone(file.name)} · ${msg}`, [{ label: 'Open as new project', fn: asNew }, { label: `Add to "${project.name}"`, fn: addIn }]);
  }
  if (['gpl', 'hex', 'pal', 'txt'].includes(ext)) return importPaletteFile(file);
  if (ext === 'picksel' || ext === 'zip') return importPicksel(file);
  const { w, h: hh, frames } = await readPicture(file, 2048); if (w > 2048 || hh > 2048) return toast('Image too large (max 2048px)');
  const px = frames[0].px, many = frames.length > 1, cols = fewColors(frames);
  const fill = a => { a.frames = frames.map(f => ({ dur: f.dur })); a.layers[0].cels = frames.map(f => f.px); return a; }, more = () => { if (many && !S.showTimeline) { S.showTimeline = true; saveS(); buildTimeline(); } };
  const addSprite = () => { const c = bringIn(fill(mkAsset(w, hh, name)), cols); closeSheet(); more(); toast(`Added ${name}${c}`); };
  if (intoProject) return addSprite();
  menu(`${alone(file.name)} · ${w}×${hh}${many ? ` · ${frames.length} frames` : ''}`, [
    { label: 'Open as new project', fn: async () => { if (!await saveBeforeSwitch()) return; doc = fill(newDoc(w, hh, name, cols.length > 1 ? cols : null)); setupDoc(); closeSheet(); more(); } },
    { label: `Add as new sprite in "${project.name}"`, fn: addSprite },
    many ? null : { label: 'Add as new layer', fn: () => structural(() => { const l = mkLayer(name, doc.frames.length), c = new Uint32Array(doc.w * doc.h), k = Math.min(w, doc.w); for (let y = 0; y < Math.min(hh, doc.h); y++) c.set(px.subarray(y * w, y * w + k), y * doc.w); l.cels[cur.frame] = c; doc.layers.splice(cur.layer + 1, 0, l); cur.layer++; }, 'Import layer') },
    many ? null : { label: 'Spritesheet → animated sprite', fn: async () => {
      const guess = w > hh && w % hh === 0 ? hh : 32;
      const r = await ask('Slice spritesheet', [{ key: 'w', label: 'Frame width', type: 'number', value: guess }, { key: 'h', label: 'Frame height', type: 'number', value: hh < guess * 2 ? hh : guess }, { key: 'ms', label: 'Frame duration (ms)', type: 'number', value: 100 }]);
      if (!r || r.w < 1 || r.h < 1) return;
      const nx = Math.floor(w / r.w), ny = Math.floor(hh / r.h); if (!nx || !ny) return toast('Frame size larger than image');
      const a = mkAsset(r.w, r.h, name); a.frames = []; a.layers[0].cels = [];
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const c = cutOut(px, w, x * r.w, y * r.h, r.w, r.h); if (isEmpty(c) && a.frames.length) continue; a.frames.push({ dur: r.ms || 100 }); a.layers[0].cels.push(c); }
      bringIn(a, cols); closeSheet(); if (!S.showTimeline) { S.showTimeline = true; saveS(); buildTimeline(); } toast(`${a.frames.length} frames imported`);
    } },
    { label: 'Use as reference image', fn: () => loadRef(file) },
  ]);
}

async function importPicksel(file) {
  const files = await Formats.unzip(await file.arrayBuffer()), name = file.name.replace(/\.[^.]+$/, ''); if (!files['project.json']) return restoreBackup(files);
  const c = files['changes.bin'] && await Merge.unpack(files['changes.bin']).catch(e => { console.warn(e); return null; }), own = async () => { // what Claude has made of a project comes with what is different in it (js/merge.js)
    const d = await readPicksel(files, name, !!c && !have); if (!c || have) d.id = nid(); delete d.updated; delete d.print; if (!await saveBeforeSwitch()) return; doc = hydrate(d); setupDoc(); closeSheet(); toast(d.assets.length > 1 ? `Project opened · ${d.assets.length} assets` : 'Project opened');
  }, have = c && (c.p === project.id ? project : await DB.get(c.p)); if (!have) return own();
  menu(`Claude has worked on ${alone(have.name)}`, [{ label: 'Take the changes in', fn: async () => {
    if (project.id !== c.p) await openProject(c.p); if (project.id !== c.p) return; const r = takeIn(c.was, c.now, 'Claude: ' + (c.note || 'changes'), 'Claude'); closeSheet(); if (r.changed.length || r.parts.length) arrived('Claude', r, c.note); else toast('Everything in it is here already');
  } }, { label: 'Open it as a project of its own', fn: own }]);
}
// The files of a .picksel → a project as it is stored. Every id inside is made new, and whatever refers to one follows. keep: they stay, because it is the same project that comes back (js/merge.js).
async function readPicksel(files, name, keep) {
  const own = id => keep && id || nid();
  const pj = files['project.json']; if (!pj) throw new Error('Not a Picksel project');
  const p = JSON.parse(new TextDecoder().decode(pj)), layerOf = new Map();
  const loadAsset = async (A, ai) => {
    const layers = [];
    for (const [li, l] of A.layers.entries()) {
      const cels = [];
      for (const name of l.cels) {
        const u8 = name && files[name]; if (!u8) { cels.push(null); continue; }
        if (name.endsWith('.rgba')) { cels.push(new Uint32Array(u8.buffer.slice(u8.byteOffset, u8.byteOffset + A.w * A.h * 4))); continue; }
        const q = await readPicture(new Blob([u8], { type: 'image/png' })), c = new Uint32Array(A.w * A.h), k = Math.min(q.w, A.w); for (let y = 0; y < Math.min(q.h, A.h); y++) c.set(q.frames[0].px.subarray(y * q.w, y * q.w + k), y * A.w); cels.push(c);
      }
      const id = own(l.id); layerOf.set(ai + ':' + li, id); layers.push({ id, name: l.name, visible: l.visible !== false, locked: !!l.locked, opacity: l.opacity ?? 255, blend: l.blend, alphaLock: l.alphaLock, cels });
    }
    return { was: A.id, id: own(A.id), role: A.role, rules: A.rules, game: A.game, terrains: A.terrains, seam: A.seam, made: A.made, foot: A.foot, name: A.name, kind: A.kind || 'sprite', w: A.w, h: A.h, tags: A.tags || [], tile: A.tile, ref: A.ref || null, frames: A.frames, layers,
      tileProps: A.tileProps, cols: A.cols, rows: A.rows, tiles: A.tiles, tilesetIndex: A.tilesetIndex, objects: A.objects };
  };
  const assets = [];
  for (const [i, A] of (p.assets || [p]).entries()) assets.push(await loadAsset(A, i));
  const ids = new Map(); // the game refers to things by id, so every new id has to reach it
  for (const a of assets) { if (a.was) ids.set(a.was, a.id); delete a.was; if (a.kind === 'map' && assets[a.tilesetIndex]) a.tilesetId = assets[a.tilesetIndex].id; delete a.tilesetIndex;
    if (a.objects) a.objects = a.objects.filter(o => assets[o.src]).map(o => { const id = own(o.id); if (o.id) ids.set(o.id, id); return { ...o, id, src: assets[o.src].id }; }); else delete a.objects; for (const k of ['tileProps', 'role', 'rules', 'game', 'terrains', 'seam', 'made', 'foot']) if (!a[k]) delete a[k]; }
  for (const a of assets) { for (const k of ['role', 'rules', 'game']) if (a[k]) a[k] = remapIds(a[k], ids); for (const o of a.objects || []) { if (o.p) o.p = remapIds(o.p, ids); if (o.r) o.r = remapIds(o.r, ids); if (o.on) { if (ids.has(o.on)) o.on = ids.get(o.on); else delete o.on; } } }
  const at = clamp(p.active | 0, 0, assets.length - 1), out = { id: p.id || nid(), updated: p.updated, print: p.print, name: p.name || name || 'Untitled', created: p.created || Date.now(), palette: (p.palette || []).map(fromHex).filter(c => c != null), rampStarts: p.rampStarts ? p.rampStarts.map(x => rgbKey(fromHex(x))) : undefined, moods: p.moods || [], activeMood: p.activeMood || null, assets, active: assets[at].id, game: remapIds(p.game, ids), sounds: p.sounds, songs: p.songs };
  if (p.pending && layerOf.get(at + ':' + p.pending.layer)) { const f = p.pending; out.pending = { ...f, lid: layerOf.get(at + ':' + f.layer), data: Uint32Array.from(f.data), mask: Uint8Array.from(f.mask), before: f.before ? Uint32Array.from(f.before) : null }; delete out.pending.layer; }
  return out;
}

/* ---------------- export ---------------- */
// A file that could not be made says so.
const madeFile = fn => async () => { try { await fn(); } catch (e) { console.error(e); toast('Could not make the file: ' + (e.message || e)); } };
function deliver(blob, filename) {
  const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
  const kb = blob.size < 1024 * 1024 ? (blob.size / 1024).toFixed(1) + ' KB' : (blob.size / 1048576).toFixed(2) + ' MB';
  return dialog((box, close) => {
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    box.append(h('h3', {}, 'Export ready'), h('p', {}, `${alone(filename)} · ${kb}`));
    if (blob.type.startsWith('image/')) { const u = URL.createObjectURL(blob); box.append(h('img', { src: u, style: 'max-width:100%;max-height:200px;image-rendering:pixelated;display:block;margin:0 auto 6px;background:#0e0f12;border-radius:8px' })); }
    const acts = h('div', { class: 'acts', style: 'flex-direction:column' });
    if (canShare) acts.append(h('button', { class: 'btn pri full', onclick: async () => { try { await navigator.share({ files: [file] }); close(true); } catch (e) { if (e.name !== 'AbortError') toast('Share failed'); } } }, 'Share / Save to Files'));
    acts.append(h('button', { class: 'btn full' + (canShare ? '' : ' pri'), onclick: () => { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 40000); close(true); } }, 'Download'),
      h('button', { class: 'btn full', onclick: () => close() }, 'Close'));
    box.append(acts);
  });
}
const pngBlob = async (px, w, hh, k) => new Blob([await Formats.png(px, w, hh, k)], { type: 'image/png' });
const blobBytes = async b => new Uint8Array(await b.arrayBuffer());
// Only sizes that an iPhone can show: a picture of more than 16 777 216 pixels stays empty there.
const scaleField = (want, frames = 1) => { const l = [1, 2, 4, 8, 16].filter(v => v === 1 || doc.w * doc.h * v * v * frames <= 16777216); return { key: 's', label: 'Scale', type: 'select', value: String(l.filter(v => v <= want).at(-1) || 1), options: l.map(v => [String(v), v + '×' + (v === 1 ? ' (original)' : '')]) }; };
// A room is exported the way it looks here: in front of its sky, unless that should stay open.
const skyField = () => doc.kind === 'map' ? [{ key: 'sky', label: 'Sky', type: 'select', value: '1', options: [['1', 'As you see it'], ['', 'See-through']] }] : [];
function pictureOf(f, r) {
  const fn = moodFnById(r.mood), a = mapArr(composite(f), fn); if (!r.sky) return a;
  const sky = fromHex(roomSky(doc)), out = new Uint32Array(a.length).fill(fn ? fn(sky) : sky); for (let i = 0; i < a.length; i++) if (a[i] >>> 24) blendPx(out, i, a[i], 255); return out;
}
async function exportPNG() {
  commitFloat();
  const r = await ask('Export PNG', [...(doc.frames.length > 1 ? [{ key: 'which', label: 'What', type: 'select', value: 'cur', options: [['cur', 'This frame'], ['sheet', 'All frames in one picture'], ['all', 'All frames, one file each']] }] : []), scaleField(doc.w <= 64 ? 8 : 1), ...skyField(), ...moodField()], 'Export');
  if (!r) return; let s = +r.s; const base = safeName(doc.name) + moodSuffix(r.mood);
  if (r.which === 'sheet') { // side by side, the way every game engine reads them
    const { px, sw, sh } = buildSheet(doc.frames.length * doc.w > 2048 ? 'grid' : 'row', 0, moodFnById(r.mood)); while (s > 1 && sw * sh * s * s > 16777216) s /= 2;
    return deliver(await pngBlob(px, sw, sh, s), `${base}_sheet_${doc.w}x${doc.h}${s > 1 ? '@' + s + 'x' : ''}.png`);
  }
  if (r.which === 'all') {
    const files = []; for (let f = 0; f < doc.frames.length; f++) files.push({ name: `${base}_${String(f).padStart(3, '0')}.png`, data: await Formats.png(pictureOf(f, r), doc.w, doc.h, s) });
    return deliver(Formats.zip(files), base + '_frames.zip');
  }
  deliver(await pngBlob(pictureOf(cur.frame, r), doc.w, doc.h, s), `${base}${s > 1 ? '@' + s + 'x' : ''}.png`);
}
function moodField() { return project.moods.length ? [{ key: 'mood', label: 'Colors', type: 'select', value: project.activeMood || '', options: [['', 'Base colors'], ...project.moods.map(m => [m.id, m.name])] }] : []; }
function moodSuffix(id) { const m = project.moods.find(x => x.id === id); return m ? '_' + safeName(m.name).toLowerCase() : ''; }
function buildSheet(layout, pad, fn) {
  const n = doc.frames.length, cols = layout === 'row' ? n : layout === 'col' ? 1 : Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
  const sw = cols * doc.w + (cols - 1) * pad, sh = rows * doc.h + (rows - 1) * pad, px = new Uint32Array(sw * sh), rects = [];
  for (let f = 0; f < n; f++) { const x = (f % cols) * (doc.w + pad), y = Math.floor(f / cols) * (doc.h + pad), a = mapArr(composite(f), fn); for (let j = 0; j < doc.h; j++) px.set(a.subarray(j * doc.w, (j + 1) * doc.w), (y + j) * sw + x); rects.push({ x, y, w: doc.w, h: doc.h }); }
  return { px, rects, sw, sh };
}
async function exportGodot() {
  commitFloat();
  const r = await ask('Godot SpriteFrames', [{ key: 'layout', label: 'Sheet layout', type: 'select', value: 'grid', options: [['grid', 'Grid'], ['row', 'Single row'], ['col', 'Single column']] }, { key: 'pad', label: 'Padding (px)', type: 'number', value: 0 }, { key: 'dir', label: 'Godot folder', value: S.godotDir || 'res://' }, ...(project.moods.length ? [{ key: 'moods', label: 'Moods', type: 'select', value: 'all', options: [['all', 'Base + a sheet per mood (palette swaps)'], ['base', 'Base colors only']] }] : [])], 'Export',
    doc.tags.length ? `With its animations: ${doc.tags.map(t => t.name).join(', ')}` : 'Give it animations first (hold a frame, Animations…) and they arrive in Godot by name.');
  if (!r) return;
  const dir = godotDir(r.dir);
  const base = safeName(doc.name), { px, rects, sw, sh } = buildSheet(r.layout, Math.max(0, r.pad | 0)), durs = doc.frames.map(f => f.dur);
  const png = await Formats.png(px, sw, sh);
  const tres = Formats.godotSpriteFrames(dir + base + '.png', rects, durs, doc.tags), json = Formats.asepriteJSON(base + '.png', rects, durs, doc.tags, doc.w, doc.h, sw, sh);
  const te = new TextEncoder(), files = [{ name: base + '.png', data: png }, { name: base + '.tres', data: te.encode(tres) }, { name: base + '.json', data: te.encode(json) }];
  if (r.moods === 'all') for (const m of project.moods) files.push({ name: base + moodSuffix(m.id) + '.png', data: await Formats.png(buildSheet(r.layout, Math.max(0, r.pad | 0), moodFnById(m.id)).px, sw, sh) });
  deliver(Formats.zip(files), base + '_godot.zip');
}
function godotDir(v) { let d = (v || 'res://').trim(); if (!d.startsWith('res://')) d = 'res://' + d.replace(/^\/+/, ''); if (!d.endsWith('/')) d += '/'; S.godotDir = d; saveS(); return d.slice(6); }
async function exportTileset() {
  commitFloat();
  const rr = await ask('Godot TileSet', [{ key: 'dir', label: 'Godot folder', value: S.godotDir || 'res://' }], 'Export', `Tiles of ${doc.tile.w}×${doc.tile.h} pixels`);
  if (!rr) return; const dir = godotDir(rr.dir);
  const tw = doc.tile.w, th = doc.tile.h, cols = Math.floor(doc.w / tw), rows = Math.floor(doc.h / th);
  if (!cols || !rows) return toast('It is smaller than one tile');
  const arr = composite(cur.frame), coords = [];
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    let any = false; for (let y = 0; y < th && !any; y++) for (let x = 0; x < tw; x++) if (arr[(ty * th + y) * doc.w + tx * tw + x] >>> 24) { any = true; break; }
    if (any || (doc.tileProps && doc.tileProps[ty * cols + tx])) coords.push([tx, ty]);
  }
  const base = safeName(doc.name), png = await Formats.png(arr, doc.w, doc.h);
  deliver(Formats.zip([{ name: base + '.png', data: png }, { name: base + '_tileset.tres', data: new TextEncoder().encode(Formats.godotTileSet(dir + base + '.png', tw, th, coords, tilePropsByCoord(doc))) }]), base + '_tileset.zip');
}
async function exportGIF() {
  commitFloat();
  const r = await ask('Animated GIF', [scaleField(512 / Math.max(doc.w, doc.h, 1), Math.max(1, doc.frames.length / 2)), ...skyField(), ...moodField()], 'Export');
  if (!r) return; toast('Encoding GIF…');
  await new Promise(r => setTimeout(r, 30));
  deliver(Formats.gif(doc.frames.map((f, i) => pictureOf(i, r)), doc.w, doc.h, doc.frames.map(f => f.dur), +r.s), safeName(doc.name) + moodSuffix(r.mood) + '.gif');
}
async function exportProject() { commitFloat(); await deliver(await packProject(serialize(), Date.now()), safeName(project.name) + '.picksel'); }
// A number that changes when anything in the project does. Dates lie: they move every time the app saves.
function printOf(d) {
  let n = 7; const mix = v => { n = (Math.imul(n, 31) + v) >>> 0; }, te = new TextEncoder(), say = v => mix(Formats.crc32(te.encode(JSON.stringify(v, (k, x) => ArrayBuffer.isView(x) ? Array.from(x) : x))));
  say([d.name, d.palette, d.rampStarts, d.moods, d.activeMood || null, d.game || null, d.sounds || [], d.songs || [], d.pending || null]);
  for (const a of d.assets || [d]) { const { layers, palette, ...rest } = a; say(rest); for (const l of layers) { const { cels, ...m } = l; say(m); for (const c of cels) mix(c && !isEmpty(c) ? Formats.crc32(new Uint8Array(c.buffer, c.byteOffset, c.byteLength)) : 1); } } return n;
}
// Any stored project → a .picksel: a zip of plain PNGs and one readable project.json.
async function packProject(d, updated, more = []) {
  const print = printOf(d);
  if (!d.assets) { const a = { ...d }; delete a.palette; d = { ...d, assets: [a], active: a.id }; } const files = [], assets = [], idx = id => d.assets.findIndex(x => x.id === id);
  for (const [ai, A] of d.assets.entries()) {
    const layers = [];
    for (const [li, l] of A.layers.entries()) {
      const cels = [];
      for (let f = 0; f < A.frames.length; f++) {
        const c = l.cels[f]; if (!c || isEmpty(c)) { cels.push(null); continue; }
        const soft = c.some(v => { const a = v >>> 24; return a && a < 255; }), name = `assets/${ai}/${li}_${f}.${soft ? 'rgba' : 'png'}`; // older versions read a PNG through the browser, which rounds see-through colors, so those are kept raw
        files.push({ name, data: soft ? new Uint8Array(c.slice().buffer) : await Formats.png(c, A.w, A.h) }); cels.push(name);
      }
      layers.push({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blend: l.blend, alphaLock: l.alphaLock, cels });
    }
    assets.push({ id: A.id, name: A.name, kind: A.kind || 'sprite', w: A.w, h: A.h, tags: A.tags || [], tile: A.tile, frames: A.frames, ref: A.ref, layers, tileProps: A.tileProps, role: A.role, rules: A.rules, game: A.game, terrains: A.terrains, seam: A.seam, made: A.made, foot: A.foot,
      ...(A.kind === 'map' ? { cols: A.cols, rows: A.rows, tiles: Array.from(A.tiles), tilesetIndex: idx(A.tilesetId), objects: (A.objects || []).map(o => ({ ...o, src: idx(o.src) })).filter(o => o.src >= 0) } : {}) });
  }
  const f = d.pending, act = Math.max(0, idx(d.active)), pal = d.palette && d.palette.length ? d.palette : DEFAULT_PAL(), lifted = f && d.assets[act].layers.findIndex(l => l.id === f.lid);
  const proj = { format: 'picksel', version: 2, app: VERSION, id: d.id, created: d.created, updated, print, name: d.name, palette: pal.map(c => hex(c) + hex2(A(c))), rampStarts: d.rampStarts && d.rampStarts.map(k => hex(k)), moods: d.moods || [], activeMood: d.activeMood, active: act, assets, game: d.game, sounds: d.sounds || [], songs: d.songs || [],
    pending: f && lifted >= 0 ? { ...f, lid: undefined, layer: lifted, data: Array.from(f.data), mask: Array.from(f.mask), before: f.before ? Array.from(f.before) : null } : undefined };
  files.unshift({ name: 'project.json', data: new TextEncoder().encode(JSON.stringify(proj, null, 1)) }, ...more); return Formats.zip(files);
}
// The same file with what is different since `was` in it: opened on the device it came from, only that comes in.
async function packAnswer(was, note) { const d = serialize(); return packProject(d, Date.now(), [{ name: 'changes.bin', data: await Merge.pack({ p: d.id, note, at: Date.now(), ...Merge.diff(was, d) }) }]); }
async function exportAse() {
  commitFloat();
  if (typeof CompressionStream === 'undefined') return toast('Needs iOS 16.4+ / a newer browser');
  deliver(await Formats.writeAseprite(doc.kind === 'map' ? { w: doc.w, h: doc.h, frames: doc.frames, tags: doc.tags, tile: doc.tile, palette: project.palette, layers: roomLayers(doc) } : doc), safeName(doc.name) + '.aseprite');
}

