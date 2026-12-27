'use strict';
/* Picksel — Navigator: a live mini-map of the whole canvas while you're zoomed in.
   Tap or drag it to move · hold it for a big bird's-eye view (slide, lift to land there at the same zoom) ·
   double-tap it to see everything, double-tap again to jump back to where you were.
   It is large only while the view moves. Then it folds into a small chip, so the corner is yours to draw in; a tap unfolds it. */
let navBig = false, navMem = null, navTap = 0, navLP = 0, navDown = null;
let navDoc = null, navTapOrigin = null, navTill = 0, navView = '', navNap = 0;
const navSmall = () => !navBig && S.nav !== 'on' && !wide() && !(navDown && !navDown.woke) && now() >= navTill, navWake = (ms = 1900) => { navTill = Math.max(navTill, now() + ms); };
const fitZoom = () => { const z = Math.min((stage.clientWidth - 40) / doc.w, (stage.clientHeight - 40) / doc.h); return z >= 1 ? Math.floor(z) : Math.max(.25, z); };
const canvasFits = () => doc.w * view.zoom <= stage.clientWidth + 1 && doc.h * view.zoom <= stage.clientHeight + 1;
function navVisible() {
  if (doc !== navDoc) { navDoc = doc; navMem = navTapOrigin = null; navTap = 0; }
  if (!doc || S.nav === 'off') return navBig;
  return navBig || S.nav === 'on' || !!navMem || !canvasFits();
}
function navBox() {
  const W = stage.clientWidth, H = stage.clientHeight; if (navSmall()) return [44, 44];
  const max = navBig ? Math.min(W - 40, H - 40) : (wide() ? 190 : 128);
  // Keep the navigator clear of DRAW and leave drawing space on short screens.
  const height = navBig ? max : Math.min(max, H * .34, H - (S.cursorMode ? 110 : 16));
  const s = Math.min(max / doc.w, Math.max(28, height) / doc.h);
  return [Math.max(28, Math.round(doc.w * s)), Math.max(28, Math.round(doc.h * s))];
}
function drawNav(src) {
  const n = $('nav');
  if (!navVisible()) { n.style.display = 'none'; return; }
  // A second finger near the map belongs to the canvas pinch.
  n.style.pointerEvents = !navDown && (ptrs.size || drawHeld) ? 'none' : 'auto';
  n.style.opacity = !navDown && (loupePt || drawHeld) ? '0.16' : '1'; n.classList.toggle('small', navSmall());
  const at = doc.id + ':' + view.ox + ':' + view.oy + ':' + view.zoom; if (at !== navView) { navView = at; navWake(); } clearTimeout(navNap); if (now() < navTill) navNap = setTimeout(req, navTill - now() + 20);
  const small = navSmall(), [cw, ch] = navBox(), dpr = window.devicePixelRatio || 1, W = stage.clientWidth, H = stage.clientHeight;
  n.style.display = 'block'; n.style.width = cw + 'px'; n.style.height = ch + 'px';
  if (navBig) { n.style.left = Math.round((W - cw) / 2) + 'px'; n.style.top = Math.round((H - ch) / 2) + 'px'; n.style.right = 'auto'; }
  else {
    n.style.left = 'auto';
    n.style.right = S.cursorMode && H < ch + 110 ? '104px' : '8px';
    n.style.top = '8px';
  }
  n.classList.toggle('big', navBig);
  const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
  if (n.width !== pw) n.width = pw; if (n.height !== ph) n.height = ph;
  const x = n.getContext('2d'); x.imageSmoothingEnabled = false;
  const s = Math.min((pw - 6 * dpr) / doc.w, (ph - 6 * dpr) / doc.h), w = small ? doc.w * s : pw, hh = small ? Math.max(4 * dpr, doc.h * s) : ph, X = (pw - w) / 2, Y = (ph - hh) / 2; if (small) x.clearRect(0, 0, pw, ph);
  x.fillStyle = doc.kind === 'map' ? roomSky(doc) : checkerPat; x.fillRect(X, Y, w, hh);
  x.drawImage(src, X, Y, w, hh);
  const k = w / doc.w, ky = hh / doc.h, z = view.zoom, in_ = (v, a, b) => Math.max(a, Math.min(b, v));
  const rx = in_(X - view.ox / z * k, X, X + w), ry = in_(Y - view.oy / z * ky, Y, Y + hh), rw = in_(X + (W - view.ox) / z * k, X, X + w) - rx, rh = in_(Y + (H - view.oy) / z * ky, Y, Y + hh) - ry;
  x.fillStyle = 'rgba(0,0,0,.38)';
  x.fillRect(X, Y, w, ry - Y); x.fillRect(X, ry + rh, w, Y + hh - ry - rh); x.fillRect(X, ry, rx - X, rh); x.fillRect(rx + rw, ry, X + w - rx - rw, rh);
  x.lineWidth = small ? dpr : Math.max(1.5, dpr * 1.5); x.strokeStyle = '#9bd35a'; x.strokeRect(rx, ry, rw, rh);
}
function navPanTo(e) {
  const r = $('nav').getBoundingClientRect();
  const dx = clamp((e.clientX - r.left) / r.width, 0, 1) * doc.w, dy = clamp((e.clientY - r.top) / r.height, 0, 1) * doc.h;
  view.ox = Math.round(stage.clientWidth / 2 - dx * view.zoom); view.oy = Math.round(stage.clientHeight / 2 - dy * view.zoom); req();
}
function toggleZoomMemory() {
  if (navMem && canvasFits()) { Object.assign(view, navMem); navMem = null; locateCursor(); showZoom(); req(); toast('Back where you were'); return; }
  if (canvasFits() && Math.abs(view.zoom - fitZoom()) < .01) { // already whole: go in, to where you last drew
    const z = doc.kind === 'map' ? Math.max(2, Math.ceil(32 / doc.tile.w)) : view.zoom * 2.5, r = stageRect(), p = zoomFocus && zoomFocus.x < doc.w && zoomFocus.y < doc.h ? zoomFocus : { x: doc.w / 2, y: doc.h / 2 };
    view.zoom = clamp(Math.round(z), 1, 96); view.ox = Math.round(r.width / 2 - p.x * view.zoom); view.oy = Math.round(r.height / 2 - p.y * view.zoom); locateCursor(); showZoom(); req(); return;
  }
  navMem = { zoom: view.zoom, ox: view.ox, oy: view.oy }; fit(); toast('Whole canvas · tap again to go back');
}
{
  const n = ownTouch($('nav'));
  n.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); try { n.setPointerCapture(e.pointerId); } catch {}
    if (navDown || drawHeld || ptrs.size) return;
    const woke = navSmall(); navDown = { woke, id: e.pointerId, origin: { ...view }, x: e.clientX, y: e.clientY, t: now(), moved: false };
    clearTimeout(navLP);
    navLP = setTimeout(() => { if (navDown && !navDown.moved) { navBig = true; navDown.big = true; req(); toast('Slide to look around · lift to land there'); } }, 380);
  });
  n.addEventListener('pointermove', e => {
    if (!navDown || navDown.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - navDown.x, e.clientY - navDown.y) > 6) { navDown.moved = true; if (!navDown.big) clearTimeout(navLP); }
    if (navDown.big || (navDown.moved && !navDown.woke)) navPanTo(e);
  });
  const up = e => {
    if (!navDown || navDown.id !== e.pointerId) return; clearTimeout(navLP);
    const d = navDown; navDown = null; navWake(d.woke ? 2600 : 1900); req();
    if (e.type !== 'pointerup') { navBig = false; navTap = 0; Object.assign(view, d.origin); req(); return; }
    if (d.big) { navBig = false; navMem = null; navPanTo(e); locateCursor(); return; }
    if (!d.moved) {
      if (navTap && now() - navTap < 320) {
        // Undo the first tap's pan before saving the original viewport.
        Object.assign(view, navTapOrigin); navTap = 0; toggleZoomMemory();
      }
      else { navTapOrigin = d.origin; navTap = now(); if (!canvasFits() && !d.woke) navPanTo(e); }
    }
    locateCursor();
  };
  n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); n.addEventListener('lostpointercapture', up);
}
