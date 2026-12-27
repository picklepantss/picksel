'use strict';
/* Picksel — Startup. Files share one global scope; load order is set in index.html. */
/* ---------------- init ---------------- */
async function init() {
  const firstVisit = !S.lastProject;
  buildStatic();
  try { if (S.lastProject) { const d = await DB.get(S.lastProject); if (d) { doc = hydrate(d); await loadHistory(project.id); } } } catch (e) { console.warn(e); }
  if (!doc) { doc = newDoc(32, 32, 'My first sprite'); newHistory(); }
  if (!TOOLS.some(t => t[0] === S.tool)) S.tool = S.tool === 'curve' ? 'line' : 'pencil';
  setTool(S.tool);
  setupDoc(true); applyCursorMode(); previewTick();
  requestAnimationFrame(() => { homeView(); });
  if (firstVisit) openStudio();
  guardBack();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.seenVersion !== VERSION) { if (S.seenVersion) setTimeout(() => toast('Updated to v' + VERSION + ' ✓'), 900); S.seenVersion = VERSION; saveS(); }
  setTimeout(() => checkForUpdate(false), 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(false); });
  window.__picksel = { get doc() { return doc; }, S, view, composite, setTool, undo, redo, Formats, get cur() { return cur; }, strokeBegin, strokeMove, strokeEnd, saveNow, DB, get H() { return H; }, get project() { return project; }, switchAsset, addAsset, mkAsset, recolorEverywhere, genRamp, shadeStep, setMood, MOOD_PRESETS, displayFn, openRing, snapLineEnd, snapPoint, addSnapPts, get snapHint() { return snapHint; }, toggleZoomMemory, navVisible, get navMem() { return navMem; }, transformPixels, polyMask, applyGradient, rampFrom, curvePts, ppFilter, blendColor, adjustPixel, commitLive, cancelLive, liveDrag, liveHandles, get live() { return live; }, tilesArr, tsOf, newRoomDialog, exportRoom, cycleCollision, computeLint, lintFix, makeBrush, pickLayerAt, trySnap, jumpTo, activeLine, exportProject, makePart, objHit, get objSel() { return objSel; }, objDuplicate, objDelete, roomArr };
}
/* Updates: version.json on the server says what's live. If it's newer than this build, offer a one-tap update. */
const verNum = v => String(v).split('.').map(n => +n || 0).reduce((a, n) => a * 1000 + n, 0);
async function checkForUpdate(manual) {
  if (!/^https?:/.test(location.protocol)) return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0;
    const live = (await r.json()).version;
    if (verNum(live) > verNum(VERSION)) {
      const p = $('updPill'); p.textContent = `Update to v${live} — tap`; p.style.display = 'block'; p.onclick = applyUpdate;
      if (manual) applyUpdate();
    } else if (manual) toast(`You're on the latest version (v${VERSION})`);
  } catch { if (manual) toast("Couldn't check — are you online?"); }
}
async function applyUpdate() {
  toast('Updating…'); if (!await saveBeforeSwitch()) return;
  try { if (window.caches) for (const k of await caches.keys()) if (k.startsWith('picksel-')) await caches.delete(k); } catch {}
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await reg.update(); } catch {}
  location.reload();
}
init();
