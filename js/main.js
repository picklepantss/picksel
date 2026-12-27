'use strict';
/* Picksel — Startup. Files share one global scope; load order is set in index.html. */
/* ---------------- init ---------------- */
async function init() {
  const firstVisit = !S.lastProject;
  buildStatic();
  try { if (S.lastProject) { const d = await DB.get(S.lastProject); if (d) { doc = hydrate(d); await loadHistory(project.id); } } } catch (e) { console.warn(e); setTimeout(() => toast('Could not read your last project. Files lists them all.'), 800); }
  if (!doc) { doc = newDoc(32, 32, 'My first sprite'); newHistory(); }
  if (!TOOLS.some(t => t[0] === S.tool)) S.tool = S.tool === 'curve' ? 'line' : 'pencil';
  setTool(S.tool);
  setupDoc(true); applyCursorMode(); previewTick();
  requestAnimationFrame(() => { homeView(); });
  if (firstVisit) openStart();
  guardBack();
  startWorker(); guardStorage();
  if (S.seenVersion !== VERSION) { if (S.seenVersion) setTimeout(() => toast('Updated to v' + VERSION + ' ✓'), 900); S.seenVersion = VERSION; saveS(); }
  setTimeout(() => checkForUpdate(false), 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(false); });
  window.__picksel = { get doc() { return doc; }, S, view, composite, setTool, undo, redo, Formats, get cur() { return cur; }, strokeBegin, strokeMove, strokeEnd, saveNow, DB, get H() { return H; }, get project() { return project; }, switchAsset, addAsset, mkAsset, recolorEverywhere, genRamp, shadeStep, setMood, MOOD_PRESETS, displayFn, openRing, snapLineEnd, snapPoint, addSnapPts, get snapHint() { return snapHint; }, toggleZoomMemory, navVisible, get navMem() { return navMem; }, transformPixels, polyMask, applyGradient, rampFrom, curvePts, ppFilter, blendColor, adjustPixel, commitLive, cancelLive, liveDrag, liveHandles, get live() { return live; }, tilesArr, tsOf, newRoomDialog, exportRoom, cycleCollision, computeLint, lintFix, makeBrush, pickLayerAt, trySnap, jumpTo, activeLine, exportProject, makePart, objHit, get objSel() { return objSel; }, objDuplicate, objDelete, roomArr };
}
init();
