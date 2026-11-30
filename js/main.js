'use strict';
/* Picksel — Startup. Files share one global scope; load order is set in index.html. */
/* ---------------- init ---------------- */
async function init() {
  buildStatic();
  try { if (S.lastProject) { const d = await DB.get(S.lastProject); if (d) { doc = hydrate(d); await loadHistory(project.id); } } } catch (e) { console.warn(e); }
  if (!doc) { doc = newDoc(32, 32, 'My first sprite'); newHistory(); }
  setTool(S.tool);
  setupDoc(true); applyCursorMode(); previewTick();
  requestAnimationFrame(() => { fit(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__picksel = { get doc() { return doc; }, S, view, composite, setTool, undo, redo, Formats, get cur() { return cur; }, strokeBegin, strokeMove, strokeEnd, saveNow, DB, get H() { return H; }, get project() { return project; }, switchAsset, addAsset, mkAsset, recolorEverywhere, genRamp, shadeStep, setMood, MOOD_PRESETS, displayFn, openRing, tilesArr, tsOf, newRoomDialog, exportRoom, cycleCollision, computeLint, lintFix, makeBrush, pickLayerAt, trySnap, jumpTo, activeLine, exportProject };
}
init();
