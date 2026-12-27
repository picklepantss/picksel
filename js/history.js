'use strict';
/* Picksel — Branching history tree, travelling through it with one thumb, history sheet. Files share one global scope; load order is set in index.html. */
/* ---------------- history tree ----------------
   Every edit is a node. Undo walks to the parent, redo to the most recently visited child.
   Undoing and then editing starts a new branch: the old future is kept, never discarded. */
const HMAX = 320;
let H = null, nextLabel = null, histSaveT = 0;
function newHistory() {
  H = { nodes: new Map(), root: 0, cur: 0, seq: 1 };
  H.nodes.set(0, { id: 0, parent: -1, children: [], entry: null, label: 'Opened', t: Date.now(), redo: -1, name: '' });
}
function eqArr(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
function isEmpty(a) { for (let i = 0; i < a.length; i++) if (a[i] >>> 24) return false; return true; }
const hn = id => H.nodes.get(id);
let bundle = null; // edits gathered into one step
function pushUndo(e, label) {
  if (e && e.aid === undefined) e.aid = doc.id;
  if (bundle) { bundle.push(e); return; }
  const p = hn(H.cur), id = H.seq++;
  H.nodes.set(id, { id, parent: H.cur, children: [], entry: e, label: label || nextLabel || 'Edit', t: Date.now(), redo: -1, name: '' });
  nextLabel = null;
  p.children.push(id); p.redo = id; H.cur = id;
  pruneHistory(); updTop(); scheduleHistSave();
  if (sheetName === 'history') renderSheet();
}
function celUndo(l, f, before, label) {
  let after = l.cels[f];
  if (after && isEmpty(after) && !before) { l.cels[f] = null; after = null; }
  if (!before && !after) { nextLabel = null; return; }
  if (before && after && eqArr(before, after)) { nextLabel = null; return; }
  pushUndo(celStep({ lid: l.id, f, before, after }, doc.w), label);
}
// A step on pixels keeps only the part that has changed: a picture can be large, and a stroke is small.
function celStep(e, w) {
  const { before, after } = e, size = (before || after).length; let x0 = w, y0 = 1e9, x1 = 0, y1 = 0; for (let i = 0; i < size; i++) if ((before ? before[i] : 0) !== (after ? after[i] : 0)) { const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (y0 > y1) x0 = y0 = 0;
  const at = [x0, y0, x1 - x0 + 1, y1 - y0 + 1], part = c => c && cutOut(c, w, ...at); return { ...e, type: 'cel', w, size, at, before: part(before), after: part(after) };
}
function putCel(l, e, dir) { // steps of earlier versions hold whole pictures
  const v = dir < 0 ? e.before : e.after; if (!v || !e.at) { l.cels[e.f] = v ? v.slice() : null; return; }
  const [x, y, w, hh] = e.at, c = l.cels[e.f] ? l.cels[e.f].slice() : new Uint32Array(e.size); for (let j = 0; j < hh; j++) c.set(v.subarray(j * w, j * w + w), (y + j) * e.w + x); l.cels[e.f] = c;
}
function snap(a = doc) {
  return { w: a.w, h: a.h, layers: a.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })), frames: a.frames.map(f => ({ ...f })),
    tags: a.tags.map(t => ({ ...t })), tile: { ...a.tile }, made: a.made ? clone(a.made) : null, foot: a.foot ? a.foot.slice() : null, cur: { ...(a === doc ? cur : (assetViews.get(a.id) || {}).cur || { layer: 0, frame: 0 }) } };
}
function restoreSnap(s, a = doc) {
  const sizeChanged = s.w !== a.w || s.h !== a.h;
  a.w = s.w; a.h = s.h; a.layers = s.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })); a.frames = s.frames.map(f => ({ ...f }));
  a.tags = s.tags.map(t => ({ ...t })); a.tile = { ...s.tile }; if (s.made !== undefined) for (const k of ['made', 'foot']) if (s[k]) a[k] = clone(s[k]); else delete a[k]; // the recipe goes with the picture it made
  if (a !== doc) return;
  cur = { layer: clamp(s.cur.layer, 0, doc.layers.length - 1), frame: clamp(s.cur.frame, 0, doc.frames.length - 1) };
  sel = null; if (sizeChanged) fit();
}
function structural(fn, label) {
  commitFloat(); const lbl = label || nextLabel; nextLabel = null;
  const b = snap();
  if (fn() === false) return;
  pushUndo({ type: 'doc', before: b, after: snap() }, lbl); dirty(); refreshAll();
}
// Several changes, one step back. If something breaks halfway, what was done so far is taken back.
function together(label, fn) {
  if (bundle) return fn(); const list = bundle = []; let r; try { r = fn(); } catch (e) { bundle = null; for (const q of list.reverse()) applyEntry(q, -1); throw e; } finally { bundle = null; }
  if (list.length) pushUndo(list.length > 1 ? { type: 'multi', aid: null, entries: list } : list[0], label); return r;
}
// Adding or deleting a whole thing is a step like any other. While it is gone, its entry holds it, with everything in it.
function putAsset(e, there) {
  const i = project.assets.findIndex(a => a.id === e.id);
  if (there) { if (i < 0 && e.a) { project.assets.splice(Math.min(e.at, project.assets.length), 0, hydrateAsset(e.a)); e.a = null; } if (e.open) switchAsset(e.id, true); }
  else if (i >= 0 && project.assets.length > 1) {
    const a = e.a = project.assets[i]; e.at = i; if (playing) stopPlay(); project.assets.splice(i, 1); if (stampSource === a.id) stampSource = null;
    if (doc === a) { doc = null; if (!switchAsset(e.from, true)) switchAsset(project.assets[Math.min(i, project.assets.length - 1)].id, true); } assetViews.delete(a.id);
  }
  compDirty = true; docVer++;
}
function addAssets(list, open, label) { // open: the one to show
  if (doc) commitFloat(); const from = doc && doc.id;
  together(label || 'New ' + (open || list.at(-1)).name, () => { for (const a of list) { if (!project.assets.includes(a)) project.assets.push(a); pushUndo({ type: 'asset', aid: null, id: a.id, add: 1, at: project.assets.indexOf(a), a: null, from, open: a === open ? 1 : 0 }); } });
  if (open) switchAsset(open.id); scheduleSave();
}
function deleteAsset(a) {
  if (project.assets.length < 2) return toast('A project needs at least one thing in it'); commitFloat();
  const e = { type: 'asset', aid: null, id: a.id, add: 0, from: doc === a ? null : doc.id, open: doc === a ? 1 : 0 }; putAsset(e, false); pushUndo(e, 'Delete ' + a.name); dirty(); refreshAll(); toast(a.name + ' deleted · ↶ brings it back');
}
function applyEntry(e, dir) {
  if (!e) return;
  if (e.type === 'proj') { applyProjEntry(e, dir); compDirty = true; docVer++; return; }
  if (e.type === 'asset') return putAsset(e, (dir > 0) === !!e.add);
  if (e.type === 'take') return putTake(dir < 0 ? e.before : e.after);
  if (e.type === 'game') { putGame(dir < 0 ? e.before : e.after); return; }
  if (e.type === 'multi') { for (const q of dir < 0 ? [...e.entries].reverse() : e.entries) applyEntry(q, dir); return; }
  if (e.stay) { // change to another asset made from here (e.g. drawing through a room into its tileset): apply without switching
    const A = project.assets.find(x => x.id === e.aid); if (!A) return;
    if (e.type === 'tprops') A.tileProps = { ...(dir < 0 ? e.before : e.after) };
    else if (e.type === 'meta') putMeta(A, dir < 0 ? e.before : e.after);
    else if (e.type === 'ts') putTsState(A, dir < 0 ? e.before : e.after);
    else if (e.type === 'objs') A.objects = cloneObjs(dir < 0 ? e.before : e.after);
    else if (e.type === 'rtiles') A.tiles = (dir < 0 ? e.before : e.after).slice();
    else if (e.type === 'doc') restoreSnap(dir < 0 ? e.before : e.after, A);
    else { const l = A.layers.find(x => x.id === e.lid); if (l) putCel(l, e, dir); }
    compDirty = true; docVer++; return;
  }
  if (e.aid && e.aid !== doc.id && !switchAsset(e.aid, true)) return;
  if (e.type === 'objs') { doc.objects = cloneObjs(dir < 0 ? e.before : e.after); if (!doc.objects.some(o => o.id === objSel)) objSel = null; compDirty = true; docVer++; buildOpts(); return; }
  if (e.type === 'room') { putRoomState(doc, dir < 0 ? e.before : e.after); compDirty = true; docVer++; return; }
  if (e.type === 'ref') { const r = dir < 0 ? e.before : e.after; doc.ref = r && { ...r }; return; }
  if (e.type === 'look') { putLook(doc, dir < 0 ? e.before : e.after); compDirty = true; docVer++; return; }
  if (e.type === 'tiles') { doc.tiles = (dir < 0 ? e.before : e.after).slice(); compDirty = true; docVer++; return; }
  if (e.type === 'cel') {
    const li = doc.layers.findIndex(l => l.id === e.lid); if (li < 0) return;
    putCel(doc.layers[li], e, dir);
    if (e.f < doc.frames.length) cur.frame = e.f;
  } else restoreSnap(dir < 0 ? e.before : e.after);
  compDirty = true; docVer++;
}
function stepBack() {
  const n = hn(H.cur); if (n.parent < 0 || !H.nodes.has(n.parent)) return false;
  applyEntry(n.entry, -1); hn(n.parent).redo = n.id; H.cur = n.parent; return true;
}
function redoChild(n) { return n.redo >= 0 && H.nodes.has(n.redo) && n.children.includes(n.redo) ? n.redo : n.children.at(-1); }
function stepFwd() {
  const c = redoChild(hn(H.cur)); if (c == null) return false;
  applyEntry(hn(c).entry, 1); H.cur = c; return true;
}
function afterHistoryMove() {
  sel = null; cur.layer = clamp(cur.layer, 0, doc.layers.length - 1); cur.frame = clamp(cur.frame, 0, doc.frames.length - 1); dirty(); refreshAll(); updMoodPill(); updTop(); scheduleHistSave();
}
function canUndo() { return !!H && hn(H.cur).parent >= 0; }
function canRedo() { return !!H && redoChild(hn(H.cur)) != null; }
function undo() {
  if (stroke) return;
  if (live) return cancelLive();
  if (float) { const f = float; float = null; const l = doc.layers.find(l => l.id === f.lid); if (l) l.cels[f.frame] = f.before ? f.before.slice() : null; sel = null; dirty(); buildOpts(); updTop(); return; }
  if (!stepBack()) return toast('Nothing to undo');
  afterHistoryMove(); flashHUD();
}
function redo() {
  if (stroke) return; commitFloat();
  if (!stepFwd()) return toast('Nothing to redo');
  afterHistoryMove(); flashHUD();
}
function activeLine() { // root → … → cur → … → tip (following redo pointers)
  const line = []; for (let k = H.cur; k >= 0 && H.nodes.has(k); k = hn(k).parent) line.push(k);
  line.reverse();
  for (let k = H.cur, c; (c = redoChild(hn(k))) != null; k = c) line.push(c);
  return line;
}
function jumpTo(id) {
  if (stroke || !H.nodes.has(id)) return; commitFloat();
  const anc = new Set(); for (let k = id; k >= 0 && H.nodes.has(k); k = hn(k).parent) anc.add(k);
  while (!anc.has(H.cur)) if (!stepBack()) break;
  const path = []; for (let k = id; k !== H.cur && k >= 0; k = hn(k).parent) path.push(k);
  for (let i = path.length - 1; i >= 0; i--) { const n = hn(path[i]); hn(n.parent).redo = n.id; stepFwd(); }
  afterHistoryMove();
}
function branchTip(id) { let k = id; for (let c; (c = redoChild(hn(k))) != null; k = c); return k; }
function removeSubtree(id) { const n = hn(id); if (!n) return; for (const c of n.children) removeSubtree(c); H.nodes.delete(id); }
function pruneHistory() {
  if (H.nodes.size <= HMAX) return;
  const keep = new Set(activeLine());
  for (const n of H.nodes.values()) if (n.name) for (let k = n.id; k >= 0 && H.nodes.has(k); k = hn(k).parent) keep.add(k);
  while (H.nodes.size > HMAX) {
    let oldest = null;
    for (const n of H.nodes.values()) if (!n.children.length && !keep.has(n.id) && (!oldest || n.t < oldest.t)) oldest = n;
    if (!oldest) break;
    const p = hn(oldest.parent); if (p) p.children = p.children.filter(c => c !== oldest.id);
    H.nodes.delete(oldest.id);
  }
  while (H.nodes.size > HMAX && H.root !== H.cur) {
    const r = hn(H.root), line = activeLine(), next = line[1]; if (next == null) break;
    for (const c of r.children) if (c !== next) removeSubtree(c);
    H.nodes.delete(H.root); const n = hn(next); n.parent = -1; n.entry = null; H.root = next;
  }
}
function scheduleHistSave() { clearTimeout(histSaveT); histSaveT = setTimeout(saveHistory, 2500); }
async function saveHistory() {
  clearTimeout(histSaveT); if (!H || !doc) return;
  try { await DB.putHist(project.id, { root: H.root, cur: H.cur, seq: H.seq, nodes: [...H.nodes.values()] }); } catch (e) { console.warn('history save', e); }
}
// Read first, switch afterwards: a drawing is never on screen without the history it belongs to.
async function readHistory(id) {
  try {
    const d = await DB.getHist(id), q = d && d.nodes && d.nodes.length ? { nodes: new Map(d.nodes.map(n => [n.id, n])), root: d.root, cur: d.cur, seq: d.seq } : null;
    return q && q.nodes.has(q.cur) && q.nodes.has(q.root) ? q : null;
  } catch (e) { console.warn('history load', e); return null; }
}
const takeHistory = q => { if (q) H = q; else newHistory(); };

/* where you are in it, for a moment */
let hudT = 0;
function flashHUD(stay) {
  const el = $('hud'); if (!el || !H) return; const line = activeLine(), n = hn(H.cur);
  el.replaceChildren(h('b', {}, `${line.indexOf(H.cur)} / ${line.length - 1}`), n.name ? '★ ' + n.name : n.label, ...(stay ? [h('small', {}, 'farther for more · back to the button for none')] : []));
  el.classList.add('show'); $('toast').classList.remove('show'); clearTimeout(hudT); if (!stay) hudT = setTimeout(() => el.classList.remove('show'), 1100);
}
/* Undo and Redo: a tap is one step, holding still opens the list. Pull the thumb away, in any direction, and it takes more of them:
   the farther the more, while the picture follows. Back at the button everything is as it was. */
let journey = null;
const strides = d => Math.floor(d < 106 ? (d + 2) / 18 : 6 + (d - 106) / 7); // exact at first, quicker farther out
function travel(to) {
  const s = journey; if (to === s.i) return;
  while (s.i > to && stepBack()) s.i--;
  while (s.i < to) { hn(H.cur).redo = s.line[s.i + 1]; if (!stepFwd()) break; s.i++; }
  afterHistoryMove(); flashHUD(true);
}
function stepsBtn(el, dir, tap) {
  let d = null, hold = 0;
  ownTouch(el).addEventListener('pointerdown', e => {
    if (d || journey) return; try { el.setPointerCapture(e.pointerId); } catch {}
    d = { id: e.pointerId, x: e.clientX, y: e.clientY, listed: false }; hold = setTimeout(() => { if (d && !journey) { d.listed = true; openHistory(); } }, 480);
  });
  el.addEventListener('pointermove', e => {
    if (!d || d.id !== e.pointerId || d.listed) return; const far = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (!journey) { if (far < 16 || stroke) return; clearTimeout(hold); commitFloat(); const line = activeLine(), i = line.indexOf(H.cur); journey = { line, i, from: i }; flashHUD(true); }
    travel(clamp(journey.from + dir * strides(far), 0, journey.line.length - 1));
  });
  const up = e => {
    if (!d || d.id !== e.pointerId) return; const k = d; d = null; clearTimeout(hold);
    if (journey) { journey = null; flashHUD(); } else if (e.type === 'pointerup' && !k.listed) tap();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, up);
  el.addEventListener('click', e => { if (!e.detail) tap(); }); // keyboard and VoiceOver
  el.addEventListener('contextmenu', e => e.preventDefault());
}

/* history sheet */
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
function historySheet(b) {
  const line = activeLine(), named = [...H.nodes.values()].filter(n => n.name).sort((a, c) => c.t - a.t);
  b.append(h('p', { style: 'color:var(--dim);margin:0 0 8px;font-size:13px' }, 'Nothing is ever lost. Undo, then draw, and what you had undone stays here as a branch. Press Undo and pull your thumb away: the farther, the more steps. Hold a step here to name it.'));
  if (named.length) {
    b.append(h('h4', {}, 'Named states'));
    const l = h('div', { class: 'list' });
    for (const n of named) { const it = h('div', { class: 'item' + (n.id === H.cur ? ' cur' : '') }, h('div', { class: 't' }, '★ ' + n.name, h('small', {}, `${n.label} · ${ago(n.t)}`))); longPress(it, () => nodeMenu(n), () => { jumpTo(n.id); renderSheet(); }); l.append(it); }
    b.append(l);
  }
  b.append(h('h4', {}, `Timeline · ${line.length - 1} steps`));
  const l = h('div', { class: 'list' });
  for (let i = line.length - 1; i >= 0; i--) {
    const n = hn(line[i]), future = i > line.indexOf(H.cur), others = n.children.filter(c => c !== line[i + 1]);
    const it = h('div', { class: 'item' + (n.id === H.cur ? ' cur' : ''), style: future ? 'opacity:.5' : '' },
      h('div', { class: 't' }, (n.name ? '★ ' + n.name + ' — ' : '') + n.label, h('small', {}, `${i === 0 ? 'start' : 'step ' + i} · ${ago(n.t)}${n.id === H.cur ? ' · you are here' : ''}`)),
      others.length ? h('button', { class: 'chip', onclick: e => { e.stopPropagation(); branchMenu(n, others); } }, `⑂ ${others.length} branch${others.length > 1 ? 'es' : ''}`) : null);
    longPress(it, () => nodeMenu(n), () => { jumpTo(n.id); renderSheet(); });
    l.append(it);
  }
  b.append(l);
}
function branchMenu(n, others) {
  menu(`Branches after "${n.label}"`, others.map(c => { const tip = branchTip(c); let len = 0; for (let k = tip; k !== n.id; k = hn(k).parent) len++;
    return { label: `${hn(c).name ? '★ ' + hn(c).name + ' · ' : ''}${hn(c).label} → ${hn(tip).label} · ${len} step${len > 1 ? 's' : ''} · ${ago(hn(tip).t)}`, fn: () => { jumpTo(tip); renderSheet(); toast('Switched branch'); } }; }));
}
function nodeMenu(n) {
  menu(n.name ? '★ ' + n.name : n.label, [
    { label: 'Go to this state', fn: () => { jumpTo(n.id); renderSheet(); } },
    { label: n.name ? 'Rename…' : 'Name this state…', fn: async () => { const r = await ask('Name this state', [{ key: 'n', label: 'Name (e.g. "before recolor")', value: n.name || '' }]); if (r) { n.name = r.n.trim(); scheduleHistSave(); renderSheet(); } } },
    n.name ? { label: 'Remove name', fn: () => { n.name = ''; scheduleHistSave(); renderSheet(); } } : null,
    { label: 'Duplicate as new project', fn: () => forkProject(n.id) },
  ]);
}
async function forkProject(id) {
  const back = H.cur; jumpTo(id);
  const d = serialize(); d.id = nid(); delete d.with; d.name = project.name + (hn(id).name ? ' — ' + hn(id).name : ' (variation)');
  const th = thumbURL(); jumpTo(back);
  await DB.put(d, th); toast('Saved as "' + d.name + '"'); 
}

