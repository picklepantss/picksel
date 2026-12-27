'use strict';
/* Picksel — Startup. Files share one global scope; load order is set in index.html. */
/* ---------------- init ---------------- */
async function init() {
  let empty = !S.lastProject, lost = null;
  buildStatic();
  try { if (S.lastProject) { const d = await DB.get(S.lastProject), q = d && await readHistory(d.id); if (d) { doc = hydrate(d); takeHistory(q); } else empty = true; } } catch (e) { console.warn(e); lost = S.lastProject; }
  if (!doc) { doc = newDoc(32, 32, 'My first sprite'); newHistory(); }
  if (!TOOLS.some(t => t[0] === S.tool)) S.tool = S.tool === 'curve' ? 'line' : 'pencil';
  setTool(S.tool);
  setupDoc(true); applyCursorMode(); previewTick();
  requestAnimationFrame(() => { homeView(); });
  if (lost) dialog((box, close) => box.append(h('h3', {}, 'Your projects do not answer'), h('p', {}, 'The storage of this device is busy. Nothing is deleted. Trying again usually helps; if not, close the app completely and open it again.'), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close() }, 'Start something new'), h('button', { class: 'btn pri', onclick: () => { S.lastProject = lost; flushSettings(); location.reload(); } }, 'Try again'))));
  else if (empty) openStart();
  guardBack();
  startWorker(); guardStorage(); DB.allMeta().catch(() => {});
  if (S.seenVersion !== VERSION) { if (S.seenVersion) setTimeout(() => toast('Updated to v' + VERSION + ' ✓'), 900); S.seenVersion = VERSION; saveS(); }
  setTimeout(() => checkForUpdate(false), 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(false); });
  window.__picksel = { get doc() { return doc; }, S, view, composite, setTool, undo, redo, Formats, get cur() { return cur; }, strokeBegin, strokeMove, strokeEnd, saveNow, DB, get H() { return H; }, get project() { return project; }, switchAsset, addAsset, mkAsset, recolorEverywhere, genRamp, shadeStep, setMood, MOOD_PRESETS, displayFn, openRing, snapLineEnd, snapPoint, addSnapPts, get snapHint() { return snapHint; }, toggleZoomMemory, navVisible, get navMem() { return navMem; }, transformPixels, polyMask, applyGradient, rampFrom, curvePts, ppFilter, blendColor, adjustPixel, commitLive, cancelLive, liveDrag, liveHandles, get live() { return live; }, tilesArr, tsOf, newRoomDialog, exportRoom, cycleCollision, computeLint, lintFix, makeBrush, pickLayerAt, trySnap, jumpTo, activeLine, exportProject, makePart, objHit, get objSel() { return objSel; }, objDuplicate, objDelete, roomArr };
}
init();
