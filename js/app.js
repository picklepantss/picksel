'use strict';
/* Picksel — touch-first pixel art & animation editor. */
(() => {
const VERSION = '1.1.0';
const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const now = () => performance.now();
const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const R = c => c & 255, G = c => (c >>> 8) & 255, B = c => (c >>> 16) & 255, A = c => c >>> 24;
const hex2 = v => v.toString(16).padStart(2, '0');
const hex = c => '#' + hex2(R(c)) + hex2(G(c)) + hex2(B(c));
const css = c => `rgba(${R(c)},${G(c)},${B(c)},${(A(c) / 255).toFixed(3)})`;
const fromHex = s => {
  s = (s || '').trim().replace('#', ''); if (s.length === 3) s = s.split('').map(x => x + x).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return null;
  const v = parseInt(s.slice(0, 6), 16); return pack(v >> 16, (v >> 8) & 255, v & 255, s.length === 8 ? parseInt(s.slice(6), 16) : 255);
};
const hexList = s => s.split(/\s+/).filter(Boolean).map(fromHex);
const safeName = s => (s || 'sprite').trim().replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'sprite';

const PALETTES = {
  'Endesga 32': 'be4a2f d77643 ead4aa e4a672 b86f50 733e39 3e2731 a22633 e43b44 f77622 feae34 fee761 63c74d 3e8948 265c42 193c3e 124e89 0099db 2ce8f5 ffffff c0cbdc 8b9bb4 5a6988 3a4466 262b44 181425 ff0044 68386c b55088 f6757a e8b796 c28569',
  'Sweetie 16': '1a1c2c 5d275d b13e53 ef7d57 ffcd75 a7f070 38b764 257179 29366f 3b5dc9 41a6f6 73eff7 f4f4f4 94b0c2 566c86 333c57',
  'PICO-8': '000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436 29adff 83769c ff77a8 ffccaa',
  'Game Boy': '0f380f 306230 8bac0f 9bbc0f',
  'Grayscale 8': '000000 242424 494949 6d6d6d 929292 b6b6b6 dbdbdb ffffff',
  '1-bit': '000000 ffffff',
};
const DEFAULT_PAL = () => hexList(PALETTES['Endesga 32']);

const ICONS = {
  pencil: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  eraser: '<path d="M8 20h12"/><path d="M4 15l9-9 6 6-7 7H8z"/><path d="M9 10l6 6"/>',
  dither: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8.5 8.5h0M12 12h0M15.5 8.5h0M8.5 15.5h0M15.5 15.5h0" stroke-width="3"/>',
  shade: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 010 16z" fill="currentColor"/>',
  fill: '<path d="M5 12l7-7 7 7-7 7z"/><path d="M5 12h14"/><path d="M20.5 15.5c0 1.5 1 2.4 1 3.4a1 1 0 01-2 0c0-1 1-1.9 1-3.4z" fill="currentColor"/>',
  line: '<path d="M5 19L19 5"/><rect x="3" y="17" width="4" height="4" fill="currentColor" stroke="none"/><rect x="17" y="3" width="4" height="4" fill="currentColor" stroke="none"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>',
  picker: '<path d="M14.5 3.5l6 6-2.5 2.5-6-6z"/><path d="M13 8l-8 8v3h3l8-8"/>',
  select: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M11 4h2M11 20h2M4 11v2M20 11v2"/>',
  move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
  more: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
  onion: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6" stroke-dasharray="2 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" opacity=".35"/><path d="M3 3l18 18"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2" opacity=".4"/><path d="M8 11V7a4 4 0 017.5-2" opacity=".4"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  merge: '<path d="M12 4v10M7 9l5 5 5-5M5 20h14"/>',
  mx: '<path d="M12 3v18" stroke-dasharray="2 2.5"/><path d="M9 7L4 12l5 5zM15 7l5 5-5 5z"/>',
  my: '<path d="M3 12h18" stroke-dasharray="2 2.5"/><path d="M7 9l5-5 5 5zM7 15l5 5 5-5z"/>',
  cursor: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
};
const I = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;

const TOOLS = [
  ['pencil', 'Pencil', 'b'], ['eraser', 'Eraser', 'e'], ['dither', 'Dither brush', 'd'], ['shade', 'Shade (palette ramp)', 's'],
  ['fill', 'Fill', 'g'], ['line', 'Line', 'l'], ['rect', 'Rectangle', 'u'], ['ellipse', 'Ellipse', 'o'],
  ['picker', 'Eyedropper', 'i'], ['select', 'Select', 'm'], ['move', 'Move', 'v'],
];
const BRUSH_TOOLS = ['pencil', 'eraser', 'dither', 'shade'];
const SHAPE_TOOLS = ['line', 'rect', 'ellipse'];

/* ---------------- settings ---------------- */
const S = Object.assign({
  tool: 'pencil', size: 1, round: false, pp: true, mirrorX: false, mirrorY: false, filled: false, contiguous: true,
  dither: 50, shadeDir: -1, selMode: 'rect', selAdd: false, fg: pack(24, 20, 37), bg: 0xFFFFFFFF,
  onion: true, onionN: 1, grid: true, tileGrid: false, wrap: false, tiled: false, preview: false,
  cursorMode: false, penOnly: 'auto', penSeen: false, longPress: true, autoPan: true, showTimeline: false,
  recent: [], lastProject: null,
}, (() => { try { return JSON.parse(localStorage.getItem('picksel.settings') || '{}'); } catch { return {}; } })());
let saveSTimer = 0;
const saveS = () => { clearTimeout(saveSTimer); saveSTimer = setTimeout(() => { try { localStorage.setItem('picksel.settings', JSON.stringify(S)); } catch {} }, 300); };

/* ---------------- document ---------------- */
let uidN = 1;
const nid = () => Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 5);
const mkLayer = (name, nF) => ({ id: nid(), name, visible: true, locked: false, opacity: 255, cels: new Array(nF).fill(null) });
const newDoc = (w, hgt, name) => ({ id: nid(), name: name || 'Untitled', w, h: hgt, layers: [mkLayer('Layer 1', 1)], frames: [{ dur: 100 }], palette: DEFAULT_PAL(), tags: [], tile: { w: 16, h: 16 }, ref: null, created: Date.now() });

let doc = null, cur = { layer: 0, frame: 0 };
let sel = null;      // {mask:Uint8Array, x0,y0,x1,y1}
let float = null;    // floating pixels: {lid, frame, x,y,w,h, data, mask, before}
let clip = null;     // clipboard {w,h,data,mask}
let stroke = null;
let docVer = 0;
const L = () => doc.layers[cur.layer];
function cel(li = cur.layer, f = cur.frame) {
  const l = doc.layers[li]; if (!l.cels[f]) l.cels[f] = new Uint32Array(doc.w * doc.h); return l.cels[f];
}

/* ---------------- compositing ---------------- */
function blendPx(dst, i, s, op) {
  let sa = s >>> 24; if (!sa) return;
  if (op !== 255) { sa = (sa * op / 255) | 0; if (!sa) return; }
  const d = dst[i], da = d >>> 24;
  if (sa === 255 || !da) { dst[i] = ((s & 0xFFFFFF) | (sa << 24)) >>> 0; return; }
  const sf = sa / 255, df = (da / 255) * (1 - sf), oa = sf + df;
  dst[i] = pack(((R(s) * sf + R(d) * df) / oa) | 0, ((G(s) * sf + G(d) * df) / oa) | 0, ((B(s) * sf + B(d) * df) / oa) | 0, Math.round(oa * 255));
}
function composite(f, opt = {}) {
  const W = doc.w, H = doc.h, out = new Uint32Array(W * H);
  doc.layers.forEach((l, li) => {
    if (!l.visible) return;
    const c = l.cels[f];
    if (c) for (let i = 0; i < c.length; i++) if (c[i] >>> 24) blendPx(out, i, c[i], l.opacity);
    if (float && opt.float !== false && float.lid === l.id && float.frame === f) {
      for (let y = 0; y < float.h; y++) {
        const Y = float.y + y; if (Y < 0 || Y >= H) continue;
        for (let x = 0; x < float.w; x++) {
          const X = float.x + x; if (X < 0 || X >= W) continue;
          const k = y * float.w + x; if (float.mask[k]) blendPx(out, Y * W + X, float.data[k], l.opacity);
        }
      }
    }
  });
  return out;
}
function arrToCanvas(arr, w, hh, canvas) {
  canvas = canvas || document.createElement('canvas');
  if (canvas.width !== w) canvas.width = w; if (canvas.height !== hh) canvas.height = hh;
  const ctx = canvas.getContext('2d');
  if (arr) ctx.putImageData(new ImageData(new Uint8ClampedArray(arr.buffer, arr.byteOffset, w * hh * 4), w, hh), 0, 0); else ctx.clearRect(0, 0, w, hh);
  return canvas;
}
function canvasToArr(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  return new Uint32Array(d.buffer.slice(0));
}

/* ---------------- view & render ---------------- */
const stage = $('stage'), cv = $('cv'), ctx = cv.getContext('2d');
const view = { zoom: 8, ox: 0, oy: 0 };
const compC = document.createElement('canvas');
let compArr = null, compDirty = true, needRender = false;
let hover = null, cursorPos = { x: 0, y: 0 }, drawHeld = false;
let checkerPat = null;
{ const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d');
  x.fillStyle = '#9a9ca3'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#7d8087'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
  checkerPat = ctx.createPattern(c, 'repeat'); }

function req() { if (!needRender) { needRender = true; requestAnimationFrame(render); } }
function dirty(local) { compDirty = true; if (!local) docVer++; req(); scheduleThumbs(); scheduleSave(); }
function ensureComp() { if (compDirty || !compArr) { compArr = composite(cur.frame); arrToCanvas(compArr, doc.w, doc.h, compC); compDirty = false; } }
const onionCache = new Map();
function onionCanvas(f, tint) {
  const key = f + ':' + docVer + ':' + tint;
  let c = onionCache.get(key); if (c) return c;
  if (onionCache.size > 12) onionCache.clear();
  c = arrToCanvas(composite(f, { float: false }), doc.w, doc.h);
  const x = c.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = tint; x.fillRect(0, 0, doc.w, doc.h);
  onionCache.set(key, c); return c;
}
let refImg = null, refSrc = null;
function render() {
  needRender = false;
  const dpr = window.devicePixelRatio || 1, W = stage.clientWidth, H = stage.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, W, H);
  if (!doc) return;
  ensureComp();
  const z = view.zoom, ox = view.ox, oy = view.oy, dw = doc.w * z, dh = doc.h * z;
  if (S.tiled) {
    ctx.globalAlpha = 0.6;
    for (let ty = -1; ty <= 1; ty++) for (let tx = -1; tx <= 1; tx++) if (tx || ty) {
      ctx.save(); ctx.translate(ox + tx * dw, oy + ty * dh); ctx.fillStyle = checkerPat; ctx.fillRect(0, 0, dw, dh); ctx.restore();
      ctx.drawImage(compC, ox + tx * dw, oy + ty * dh, dw, dh);
    }
    ctx.globalAlpha = 1;
  }
  ctx.save(); ctx.translate(ox, oy); ctx.fillStyle = checkerPat; ctx.fillRect(0, 0, dw, dh); ctx.restore();
  const drawRef = () => {
    if (!doc.ref || !doc.ref.visible) return;
    if (refSrc !== doc.ref.src) { refSrc = doc.ref.src; refImg = new Image(); refImg.onload = req; refImg.src = refSrc; }
    if (!refImg || !refImg.complete || !refImg.naturalWidth) return;
    const s = Math.min(dw / refImg.naturalWidth, dh / refImg.naturalHeight), rw = refImg.naturalWidth * s, rh = refImg.naturalHeight * s;
    ctx.save(); ctx.globalAlpha = doc.ref.opacity; ctx.imageSmoothingEnabled = true; ctx.drawImage(refImg, ox + (dw - rw) / 2, oy + (dh - rh) / 2, rw, rh); ctx.restore();
  };
  if (doc.ref && !doc.ref.front) drawRef();
  if (S.onion && doc.frames.length > 1 && !playing) {
    for (let k = S.onionN; k >= 1; k--) {
      const a = 0.42 / k;
      if (cur.frame - k >= 0) { ctx.globalAlpha = a; ctx.drawImage(onionCanvas(cur.frame - k, 'rgba(255,70,90,.55)'), ox, oy, dw, dh); }
      if (cur.frame + k < doc.frames.length) { ctx.globalAlpha = a; ctx.drawImage(onionCanvas(cur.frame + k, 'rgba(70,150,255,.55)'), ox, oy, dw, dh); }
    }
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(compC, ox, oy, dw, dh);
  if (doc.ref && doc.ref.front) drawRef();
  // grids
  const x0 = Math.max(0, Math.floor(-ox / z)), x1 = Math.min(doc.w, Math.ceil((W - ox) / z));
  const y0 = Math.max(0, Math.floor(-oy / z)), y1 = Math.min(doc.h, Math.ceil((H - oy) / z));
  ctx.lineWidth = 1;
  if (S.grid && z >= 8) {
    ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.beginPath();
    for (let x = x0; x <= x1; x++) { const X = Math.round(ox + x * z) + .5; ctx.moveTo(X, oy + y0 * z); ctx.lineTo(X, oy + y1 * z); }
    for (let y = y0; y <= y1; y++) { const Y = Math.round(oy + y * z) + .5; ctx.moveTo(ox + x0 * z, Y); ctx.lineTo(ox + x1 * z, Y); }
    ctx.stroke();
  }
  if (S.tileGrid && doc.tile.w > 0 && doc.tile.h > 0) {
    ctx.strokeStyle = 'rgba(155,211,90,.6)'; ctx.beginPath();
    for (let x = 0; x <= doc.w; x += doc.tile.w) { const X = Math.round(ox + x * z) + .5; ctx.moveTo(X, oy); ctx.lineTo(X, oy + dh); }
    for (let y = 0; y <= doc.h; y += doc.tile.h) { const Y = Math.round(oy + y * z) + .5; ctx.moveTo(ox, Y); ctx.lineTo(ox + dw, Y); }
    ctx.stroke();
  }
  ctx.strokeStyle = '#000'; ctx.strokeRect(Math.round(ox) - .5, Math.round(oy) - .5, Math.round(dw) + 1, Math.round(dh) + 1);
  // mirror axes
  if ((S.mirrorX || S.mirrorY) && ['pencil', 'eraser', 'dither', 'shade', 'line', 'rect', 'ellipse'].includes(S.tool)) {
    ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = 'rgba(155,211,90,.8)'; ctx.beginPath();
    if (S.mirrorX) { ctx.moveTo(ox + dw / 2, oy - 8); ctx.lineTo(ox + dw / 2, oy + dh + 8); }
    if (S.mirrorY) { ctx.moveTo(ox - 8, oy + dh / 2); ctx.lineTo(ox + dw + 8, oy + dh / 2); }
    ctx.stroke(); ctx.restore();
  }
  // selection
  if (stroke && stroke.tool === 'select' && !stroke.done && stroke.moved) {
    const a = Math.min(stroke.sx, stroke.ex), b = Math.min(stroke.sy, stroke.ey), c = Math.max(stroke.sx, stroke.ex), d = Math.max(stroke.sy, stroke.ey);
    ants(ctx => ctx.rect(ox + a * z, oy + b * z, (c - a + 1) * z, (d - b + 1) * z));
  }
  if (float) drawMaskOutline(float.mask, float.w, float.h, float.x, float.y);
  else if (sel) drawMaskOutline(sel.mask, doc.w, doc.h, 0, 0, sel);
  // brush preview / cursor
  const bp = S.cursorMode ? cursorPos : hover;
  if (bp && (BRUSH_TOOLS.includes(S.tool) || SHAPE_TOOLS.includes(S.tool) || S.tool === 'fill' || S.tool === 'picker')) {
    const s = BRUSH_TOOLS.includes(S.tool) || S.tool === 'line' ? S.size : 1, off = Math.floor((s - 1) / 2);
    const px = Math.floor(bp.x) - off, py = Math.floor(bp.y) - off;
    ctx.strokeStyle = '#fff'; ctx.strokeRect(ox + px * z - .5, oy + py * z - .5, s * z + 1, s * z + 1);
    ctx.strokeStyle = '#000'; ctx.strokeRect(ox + px * z - 1.5, oy + py * z - 1.5, s * z + 3, s * z + 3);
  }
  if (S.cursorMode) {
    const sx = ox + cursorPos.x * z, sy = oy + cursorPos.y * z;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(sx - 14, sy); ctx.lineTo(sx - 5, sy); ctx.moveTo(sx + 5, sy); ctx.lineTo(sx + 14, sy);
    ctx.moveTo(sx, sy - 14); ctx.lineTo(sx, sy - 5); ctx.moveTo(sx, sy + 5); ctx.lineTo(sx, sy + 14); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.lineWidth = 1;
  }
  if (S.preview && doc.frames.length === 1) drawPreview(compArr);
}
function ants(pathFn) {
  ctx.save(); ctx.beginPath(); pathFn(ctx); ctx.lineWidth = 1;
  ctx.strokeStyle = '#000'; ctx.setLineDash([]); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -(now() / 60 % 8); ctx.stroke(); ctx.restore();
}
function drawMaskOutline(mask, mw, mh, offX, offY, bounds) {
  const z = view.zoom, ox = view.ox + offX * z, oy = view.oy + offY * z;
  const bx0 = bounds ? bounds.x0 : 0, by0 = bounds ? bounds.y0 : 0, bx1 = bounds ? bounds.x1 : mw - 1, by1 = bounds ? bounds.y1 : mh - 1;
  const at = (x, y) => x >= 0 && y >= 0 && x < mw && y < mh && mask[y * mw + x];
  ants(c => {
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      if (!at(x, y)) continue;
      const X = ox + x * z, Y = oy + y * z;
      if (!at(x, y - 1)) { c.moveTo(X, Y); c.lineTo(X + z, Y); }
      if (!at(x, y + 1)) { c.moveTo(X, Y + z); c.lineTo(X + z, Y + z); }
      if (!at(x - 1, y)) { c.moveTo(X, Y); c.lineTo(X, Y + z); }
      if (!at(x + 1, y)) { c.moveTo(X + z, Y); c.lineTo(X + z, Y + z); }
    }
  });
  if (!antsTimer) antsTimer = setTimeout(() => { antsTimer = 0; if (sel || float) req(); }, 120);
}
let antsTimer = 0;

function stageRect() { return stage.getBoundingClientRect(); }
function screenToDoc(cx, cy) { const r = stageRect(); return { x: (cx - r.left - view.ox) / view.zoom, y: (cy - r.top - view.oy) / view.zoom }; }
function docToScreen(p) { const r = stageRect(); return { x: r.left + view.ox + p.x * view.zoom, y: r.top + view.oy + p.y * view.zoom }; }
let zoomLblT = 0;
function showZoom() { const z = $('zoomLbl'); z.textContent = Math.round(view.zoom * 100) + '%'; z.style.opacity = 1; clearTimeout(zoomLblT); zoomLblT = setTimeout(() => z.style.opacity = 0, 900); }
function zoomAt(sx, sy, nz) {
  nz = clamp(nz, 0.25, 96); const r = stageRect(); sx -= r.left; sy -= r.top;
  const dx = (sx - view.ox) / view.zoom, dy = (sy - view.oy) / view.zoom;
  view.zoom = nz; view.ox = sx - dx * nz; view.oy = sy - dy * nz; showZoom(); req();
}
function snapZoom(cx, cy) {
  let z = view.zoom; if (z >= 1.5) z = Math.round(z); else if (z > 0.75) z = 1;
  if (z !== view.zoom) zoomAt(cx, cy, z);
  view.ox = Math.round(view.ox); view.oy = Math.round(view.oy); req();
}
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
  let z = Math.min((W - 40) / doc.w, (H - 40) / doc.h); z = z >= 1 ? Math.floor(z) : Math.max(0.25, z);
  view.zoom = z; view.ox = Math.round((W - doc.w * z) / 2); view.oy = Math.round((H - doc.h * z) / 2);
  cursorPos = { x: doc.w / 2, y: doc.h / 2 }; showZoom(); req();
}
new ResizeObserver(() => req()).observe(stage);

/* ---------------- drawing primitives ---------------- */
let pattern = null;
const PATTERNS = { 25: (x, y) => !(x & 1) && !(y & 1), 50: (x, y) => !((x + y) & 1), 75: (x, y) => !((x & 1) && (y & 1)) };
function putPx(c, x, y, fn) {
  const W = doc.w, H = doc.h;
  if (S.wrap) { x = ((x % W) + W) % W; y = ((y % H) + H) % H; } else if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  if (sel && !sel.mask[i]) return;
  if (pattern && !pattern(x, y)) return;
  const v = fn(i, c[i]); if (v !== undefined) c[i] = v;
}
function plot(c, x, y, fn) {
  putPx(c, x, y, fn);
  if (S.mirrorX) putPx(c, doc.w - 1 - x, y, fn);
  if (S.mirrorY) putPx(c, x, doc.h - 1 - y, fn);
  if (S.mirrorX && S.mirrorY) putPx(c, doc.w - 1 - x, doc.h - 1 - y, fn);
}
let brushCache = { key: '', o: [] };
function brushOffsets(size) {
  const key = size + ':' + S.round; if (brushCache.key === key) return brushCache.o;
  const o = [], c = (size - 1) / 2, f = Math.floor(c);
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
    if (S.round && size > 2 && (dx - c) ** 2 + (dy - c) ** 2 > (size / 2) ** 2 + 0.01) continue;
    o.push([dx - f, dy - f]);
  }
  brushCache = { key, o }; return o;
}
function stamp(c, x, y, fn, size = S.size) { for (const [dx, dy] of brushOffsets(size)) plot(c, x + dx, y + dy, fn); }
function linePts(x0, y0, x1, y1) {
  const pts = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) { pts.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  return pts;
}
function ellipsePts(x0, y0, x1, y1) {
  const pts = [];
  let a = Math.abs(x1 - x0), b = Math.abs(y1 - y0), b1 = b & 1;
  let dx = 4 * (1 - a) * b * b, dy = 4 * (b1 + 1) * a * a, err = dx + dy + b1 * a * a, e2;
  if (x0 > x1) { x0 = x1; x1 += a; } if (y0 > y1) y0 = y1;
  y0 += (b + 1) >> 1; y1 = y0 - b1; a *= 8 * a; b1 = 8 * b * b;
  do {
    pts.push([x1, y0], [x0, y0], [x0, y1], [x1, y1]);
    e2 = 2 * err; if (e2 <= dy) { y0++; y1--; err += dy += a; } if (e2 >= dx || 2 * err > dy) { x0++; x1--; err += dx += b1; }
  } while (x0 <= x1);
  while (y0 - y1 <= b) { pts.push([x0 - 1, y0], [x1 + 1, y0++], [x0 - 1, y1], [x1 + 1, y1--]); }
  return pts;
}
function sameColor(a, b) { return a === b || (!(a >>> 24) && !(b >>> 24)); }
function flood(c, x, y, col) {
  const W = doc.w, H = doc.h; if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i0 = y * W + x, target = c[i0];
  if (sel && !sel.mask[i0]) return;
  const fill = i => { if (!pattern || pattern(i % W, (i / W) | 0)) c[i] = col; };
  if (!S.contiguous) { for (let i = 0; i < c.length; i++) if (sameColor(c[i], target) && (!sel || sel.mask[i])) fill(i); return; }
  if (sameColor(target, col) && !pattern) return;
  const seen = new Uint8Array(W * H), st = [i0];
  while (st.length) {
    const i = st.pop(); if (seen[i]) continue; seen[i] = 1;
    if (!sameColor(c[i], target) || (sel && !sel.mask[i])) continue;
    fill(i);
    const px = i % W, py = (i / W) | 0;
    if (px > 0) st.push(i - 1); else if (S.wrap) st.push(i + W - 1);
    if (px < W - 1) st.push(i + 1); else if (S.wrap) st.push(i - W + 1);
    if (py > 0) st.push(i - W); else if (S.wrap) st.push(i + W * (H - 1));
    if (py < H - 1) st.push(i + W); else if (S.wrap) st.push(i - W * (H - 1));
  }
}
function palIndex(c) { for (let i = 0; i < doc.palette.length; i++) if ((doc.palette[i] & 0xFFFFFF) === (c & 0xFFFFFF)) return i; return -1; }

/* ---------------- strokes ---------------- */
function canEdit() {
  const l = L();
  if (!l.visible) { toast('Layer is hidden'); return false; }
  if (l.locked) { toast('Layer is locked 🔒'); return false; }
  return true;
}
function toolFn(t) {
  if (t === 'eraser') return () => 0;
  if (t === 'shade') return (i, old) => {
    if (stroke.mask[i]) return; stroke.mask[i] = 1;
    if (!(old >>> 24)) return; const k = palIndex(old); if (k < 0) return;
    const n = k + S.shadeDir; if (n < 0 || n >= doc.palette.length) return;
    return ((doc.palette[n] & 0xFFFFFF) | (old & 0xFF000000)) >>> 0;
  };
  const col = S.fg; return () => col;
}
function strokeBegin(x, y, e) {
  if (playing) stopPlay();
  const t = S.tool, px = Math.floor(x), py = Math.floor(y);
  if (t === 'picker') { stroke = { tool: t, t0: now() }; pickDoc(px, py); return; }
  if (t === 'select') {
    commitFloat();
    stroke = { tool: t, sx: px, sy: py, ex: px, ey: py, t0: now(), moved: false };
    if (S.selMode === 'wand') { wandSelect(px, py, S.selAdd); stroke.done = true; }
    return;
  }
  if (t === 'move') {
    if (!canEdit()) { stroke = { tool: 'none' }; return; }
    if (sel || float) { liftSelection(); stroke = { tool: t, mode: 'float', sx: x, sy: y, fx: float.x, fy: float.y, t0: now() }; }
    else { const l = L(), wasNull = !l.cels[cur.frame], c = cel(); stroke = { tool: t, mode: 'cel', l, f: cur.frame, c, before: wasNull ? null : c.slice(), base: c.slice(), sx: x, sy: y, dx: 0, dy: 0, t0: now() }; }
    return;
  }
  if (!canEdit()) { stroke = { tool: 'none' }; return; }
  commitFloat();
  const l = L(), wasNull = !l.cels[cur.frame], c = cel();
  stroke = { tool: t, l, f: cur.frame, c, before: c.slice(), wasNull, sx: px, sy: py, lx: px, ly: py, ex: px, ey: py, ppts: [], mask: new Uint8Array(doc.w * doc.h), t0: now(), moved: false, fn: toolFn(t) };
  pattern = t === 'dither' || (t === 'fill' && S.ditherFill) ? PATTERNS[S.dither] : null;
  if (t === 'fill') flood(c, px, py, S.fg);
  else if (BRUSH_TOOLS.includes(t)) brushTo(px, py, true);
  else shapeTo(px, py, e && e.shiftKey);
  pattern = null;
  dirty(true);
}
function ppAdd(x, y) {
  const s = stroke, P = s.ppts, last = P[P.length - 1];
  if (last && last[0] === x && last[1] === y) return;
  P.push([x, y]); stamp(s.c, x, y, s.fn, 1);
  if (P.length >= 3) {
    const a = P[P.length - 3], b = P[P.length - 2], c = P[P.length - 1];
    if ((a[0] === b[0] || a[1] === b[1]) && (c[0] === b[0] || c[1] === b[1]) && a[0] !== c[0] && a[1] !== c[1]) {
      plot(s.c, b[0], b[1], i => s.before[i]); P.splice(P.length - 2, 1);
    }
  }
}
function brushTo(x, y, first) {
  const s = stroke, pts = first ? [[x, y]] : linePts(s.lx, s.ly, x, y).slice(1);
  const pp = s.tool === 'pencil' && S.pp && S.size === 1;
  for (const [px, py] of pts) { if (pp) ppAdd(px, py); else stamp(s.c, px, py, s.fn); }
  s.lx = x; s.ly = y;
}
function shapeTo(x, y, shift) {
  const s = stroke; s.c.set(s.before); s.ex = x; s.ey = y;
  let x0 = s.sx, y0 = s.sy, x1 = x, y1 = y;
  const dx = x1 - x0, dy = y1 - y0;
  if (shift) {
    if (s.tool === 'line') {
      if (Math.abs(dx) > 2 * Math.abs(dy)) y1 = y0; else if (Math.abs(dy) > 2 * Math.abs(dx)) x1 = x0;
      else { const m = Math.max(Math.abs(dx), Math.abs(dy)); x1 = x0 + Math.sign(dx) * m; y1 = y0 + Math.sign(dy) * m; }
    } else { const m = Math.max(Math.abs(dx), Math.abs(dy)); x1 = x0 + (Math.sign(dx) || 1) * m; y1 = y0 + (Math.sign(dy) || 1) * m; }
  }
  const fn = s.fn;
  if (s.tool === 'line') { for (const [px, py] of linePts(x0, y0, x1, y1)) stamp(s.c, px, py, fn); return; }
  const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
  if (s.tool === 'rect') {
    if (S.filled) { for (let yy = ay; yy <= by; yy++) for (let xx = ax; xx <= bx; xx++) plot(s.c, xx, yy, fn); }
    else for (const [p, q] of [...linePts(ax, ay, bx, ay), ...linePts(ax, by, bx, by), ...linePts(ax, ay, ax, by), ...linePts(bx, ay, bx, by)]) stamp(s.c, p, q, fn);
    return;
  }
  const pts = ellipsePts(ax, ay, bx, by);
  if (S.filled) {
    const rows = new Map(); for (const [p, q] of pts) { const r = rows.get(q); if (!r) rows.set(q, [p, p]); else { r[0] = Math.min(r[0], p); r[1] = Math.max(r[1], p); } }
    for (const [q, [a, b]] of rows) for (let p = a; p <= b; p++) plot(s.c, p, q, fn);
  } else for (const [p, q] of pts) stamp(s.c, p, q, fn);
}
function strokeMove(x, y, e) {
  const s = stroke; if (!s) return;
  const px = Math.floor(x), py = Math.floor(y);
  switch (s.tool) {
    case 'picker': pickDoc(px, py); return;
    case 'select': if (s.done) return; if (px !== s.ex || py !== s.ey) { s.ex = px; s.ey = py; s.moved = s.moved || px !== s.sx || py !== s.sy; req(); } return;
    case 'move': {
      const dx = Math.round(x - s.sx), dy = Math.round(y - s.sy);
      if (s.mode === 'float') { if (float.x !== s.fx + dx || float.y !== s.fy + dy) { float.x = s.fx + dx; float.y = s.fy + dy; dirty(true); } }
      else if (dx !== s.dx || dy !== s.dy) { s.dx = dx; s.dy = dy; shiftCel(s.c, s.base, dx, dy, S.wrap); dirty(true); }
      return;
    }
    case 'none': case 'fill': return;
  }
  if (BRUSH_TOOLS.includes(s.tool)) { if (px === s.lx && py === s.ly) return; s.moved = true; pattern = s.tool === 'dither' ? PATTERNS[S.dither] : null; brushTo(px, py); pattern = null; }
  else { if (px === s.ex && py === s.ey && !(e && e.shiftKey)) return; s.moved = true; shapeTo(px, py, e && e.shiftKey); }
  dirty(true);
}
function shiftCel(c, base, dx, dy, wrap) {
  const W = doc.w, H = doc.h;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sx = x - dx, sy = y - dy;
    if (wrap) { sx = ((sx % W) + W) % W; sy = ((sy % H) + H) % H; } else if (sx < 0 || sy < 0 || sx >= W || sy >= H) { c[y * W + x] = 0; continue; }
    c[y * W + x] = base[sy * W + sx];
  }
}
const TOOL_LABEL = { pencil: 'Pencil', eraser: 'Eraser', dither: 'Dither', shade: 'Shade', fill: 'Fill', line: 'Line', rect: 'Rectangle', ellipse: 'Ellipse' };
function strokeEnd() {
  const s = stroke; stroke = null; if (!s) return;
  switch (s.tool) {
    case 'select':
      if (!s.done) { if (!s.moved) { sel = null; } else rectSelect(s.sx, s.sy, s.ex, s.ey, S.selAdd); }
      buildOpts(); req(); return;
    case 'move': if (s.mode === 'cel') celUndo(s.l, s.f, s.before, 'Move layer'); buildOpts(); dirty(); return;
    case 'picker': case 'none': return;
  }
  celUndo(s.l, s.f, s.wasNull ? null : s.before, TOOL_LABEL[s.tool]);
  if (s.tool !== 'eraser' && s.tool !== 'shade') addRecent(S.fg);
  dirty();
}
function strokeCancel() {
  const s = stroke; stroke = null; if (!s) return;
  if (s.tool === 'move') { if (s.mode === 'float') { float.x = s.fx; float.y = s.fy; } else s.c.set(s.base); }
  else if (s.c && s.before) { s.c.set(s.before); if (s.wasNull) s.l.cels[s.f] = null; }
  dirty(true);
}
function addRecent(c) { if (S.recent[0] === c) return; S.recent = [c, ...S.recent.filter(x => x !== c)].slice(0, 16); saveS(); }

/* ---------------- color picking ---------------- */
function pickDoc(px, py) {
  if (px < 0 || py < 0 || px >= doc.w || py >= doc.h) return;
  ensureComp(); const c = compArr[py * doc.w + px];
  if (c >>> 24) setFG(c);
}
function pickAt(cx, cy) { const d = screenToDoc(cx, cy); pickDoc(Math.floor(d.x), Math.floor(d.y)); }

/* ---------------- selection ---------------- */
function boundsOf(mask, W, H) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}
function setSel(mask) { const b = mask && boundsOf(mask, doc.w, doc.h); sel = b ? { mask, ...b } : null; buildOpts(); req(); }
function rectSelect(ax, ay, bx, by, add) {
  const W = doc.w, H = doc.h, mask = add && sel ? sel.mask.slice() : new Uint8Array(W * H);
  const x0 = clamp(Math.min(ax, bx), 0, W - 1), x1 = clamp(Math.max(ax, bx), 0, W - 1), y0 = clamp(Math.min(ay, by), 0, H - 1), y1 = clamp(Math.max(ay, by), 0, H - 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mask[y * W + x] = 1;
  setSel(mask);
}
function wandSelect(x, y, add) {
  const W = doc.w, H = doc.h; if (x < 0 || y < 0 || x >= W || y >= H) return;
  const c = L().cels[cur.frame] || new Uint32Array(W * H), target = c[y * W + x];
  const mask = add && sel ? sel.mask.slice() : new Uint8Array(W * H);
  if (!S.contiguous) { for (let i = 0; i < c.length; i++) if (sameColor(c[i], target)) mask[i] = 1; }
  else {
    const seen = new Uint8Array(W * H), st = [y * W + x];
    while (st.length) {
      const i = st.pop(); if (seen[i]) continue; seen[i] = 1; if (!sameColor(c[i], target)) continue; mask[i] = 1;
      const px = i % W, py = (i / W) | 0;
      if (px > 0) st.push(i - 1); if (px < W - 1) st.push(i + 1); if (py > 0) st.push(i - W); if (py < H - 1) st.push(i + W);
    }
  }
  setSel(mask);
}
function selectAll() { commitFloat(); setSel(new Uint8Array(doc.w * doc.h).fill(1)); }
function deselect() { commitFloat(); sel = null; buildOpts(); req(); }
function invertSel() { commitFloat(); const m = sel ? sel.mask.map(v => v ? 0 : 1) : new Uint8Array(doc.w * doc.h).fill(1); setSel(m); }
function liftSelection() {
  if (float) return;
  if (!sel) selectAll();
  const l = L(), wasNull = !l.cels[cur.frame], c = cel(), W = doc.w;
  const { x0, y0, x1, y1 } = sel, fw = x1 - x0 + 1, fh = y1 - y0 + 1;
  const data = new Uint32Array(fw * fh), mask = new Uint8Array(fw * fh), before = wasNull ? null : c.slice();
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const i = (y0 + y) * W + x0 + x; if (!sel.mask[i]) continue;
    const k = y * fw + x; data[k] = c[i]; mask[k] = 1; c[i] = 0;
  }
  float = { lid: l.id, frame: cur.frame, x: x0, y: y0, w: fw, h: fh, data, mask, before };
  dirty(true);
}
function commitFloat() {
  if (!float || stroke) return;
  const f = float; float = null;
  const li = doc.layers.findIndex(l => l.id === f.lid); if (li < 0) { sel = null; return; }
  const l = doc.layers[li], W = doc.w, H = doc.h;
  const c = l.cels[f.frame] || (l.cels[f.frame] = new Uint32Array(W * H));
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const k = y * f.w + x; if (!f.mask[k]) continue;
    const X = f.x + x, Y = f.y + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const i = Y * W + X; mask[i] = 1; if (f.data[k] >>> 24) c[i] = f.data[k];
  }
  celUndo(l, f.frame, f.before, f.label || 'Move selection');
  const b = boundsOf(mask, W, H); sel = b ? { mask, ...b } : null;
  dirty(); buildOpts();
}
function discardFloatPixels() {
  if (!float) return; const f = float; float = null;
  const l = doc.layers.find(l => l.id === f.lid); if (l) celUndo(l, f.frame, f.before, 'Delete selection');
  sel = null; dirty(); buildOpts();
}
function copySel(cut) {
  if (float) { clip = { w: float.w, h: float.h, data: float.data.slice(), mask: float.mask.slice() }; if (cut) discardFloatPixels(); toast(cut ? 'Cut' : 'Copied'); return; }
  const c = L().cels[cur.frame]; const W = doc.w;
  const s = sel || { mask: new Uint8Array(doc.w * doc.h).fill(1), x0: 0, y0: 0, x1: doc.w - 1, y1: doc.h - 1 };
  const fw = s.x1 - s.x0 + 1, fh = s.y1 - s.y0 + 1, data = new Uint32Array(fw * fh), mask = new Uint8Array(fw * fh);
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const i = (s.y0 + y) * W + s.x0 + x; if (!s.mask[i]) continue; mask[y * fw + x] = 1; data[y * fw + x] = c ? c[i] : 0; }
  clip = { w: fw, h: fh, data, mask };
  if (cut) deleteSel(); toast(cut ? 'Cut' : 'Copied');
}
function deleteSel() {
  if (float) return discardFloatPixels();
  if (!canEdit()) return;
  const l = L(), c = l.cels[cur.frame]; if (!c) return;
  const before = c.slice();
  for (let i = 0; i < c.length; i++) if (!sel || sel.mask[i]) c[i] = 0;
  celUndo(l, cur.frame, before, 'Delete'); dirty();
}
function paste() {
  if (!clip) return toast('Clipboard is empty');
  if (!canEdit()) return;
  commitFloat();
  const l = L(), wasNull = !l.cels[cur.frame], c = cel();
  let x, y;
  if (sel) { x = sel.x0; y = sel.y0; }
  else { const r = stageRect(), d = screenToDoc(r.left + r.width / 2, r.top + r.height / 2); x = clamp(Math.round(d.x - clip.w / 2), 0, Math.max(0, doc.w - clip.w)); y = clamp(Math.round(d.y - clip.h / 2), 0, Math.max(0, doc.h - clip.h)); }
  float = { lid: l.id, frame: cur.frame, x, y, w: clip.w, h: clip.h, data: clip.data.slice(), mask: clip.mask.slice(), before: wasNull ? null : c.slice(), label: 'Paste' };
  sel = null; setTool('move', true); dirty(true); toast('Pasted — drag to place');
}
function transformFloat(kind) {
  if (!canEdit()) return;
  if (!float) liftSelection();
  const f = float, { w, h } = f;
  let nw = w, nh = h; const nd = new Uint32Array(w * h), nm = new Uint8Array(w * h);
  if (kind === 'rot') { nw = h; nh = w; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let X = x, Y = y;
    if (kind === 'fh') X = w - 1 - x; else if (kind === 'fv') Y = h - 1 - y; else { X = h - 1 - y; Y = x; }
    nd[Y * nw + X] = f.data[y * w + x]; nm[Y * nw + X] = f.mask[y * w + x];
  }
  if (kind === 'rot') { f.x += Math.floor((w - h) / 2); f.y += Math.floor((h - w) / 2); }
  f.w = nw; f.h = nh; f.data = nd; f.mask = nm; dirty(true); buildOpts();
}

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
function pushUndo(e, label) {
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
  pushUndo({ type: 'cel', lid: l.id, f, before, after: after ? after.slice() : null }, label);
}
function snap() {
  return { w: doc.w, h: doc.h, layers: doc.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })), frames: doc.frames.map(f => ({ ...f })),
    tags: doc.tags.map(t => ({ ...t })), palette: doc.palette.slice(), tile: { ...doc.tile }, cur: { ...cur } };
}
function restoreSnap(s) {
  const sizeChanged = s.w !== doc.w || s.h !== doc.h;
  doc.w = s.w; doc.h = s.h; doc.layers = s.layers.map(l => ({ ...l, cels: l.cels.map(c => c && c.slice()) })); doc.frames = s.frames.map(f => ({ ...f }));
  doc.tags = s.tags.map(t => ({ ...t })); doc.palette = s.palette.slice(); doc.tile = { ...s.tile };
  cur = { layer: clamp(s.cur.layer, 0, doc.layers.length - 1), frame: clamp(s.cur.frame, 0, doc.frames.length - 1) };
  sel = null; if (sizeChanged) fit();
}
function structural(fn, label) {
  commitFloat(); const lbl = label || nextLabel; nextLabel = null;
  const b = snap();
  if (fn() === false) return;
  pushUndo({ type: 'doc', before: b, after: snap() }, lbl); dirty(); refreshAll();
}
function applyEntry(e, dir) {
  if (!e) return;
  if (e.type === 'cel') {
    const li = doc.layers.findIndex(l => l.id === e.lid); if (li < 0) return;
    const v = dir < 0 ? e.before : e.after; doc.layers[li].cels[e.f] = v ? v.slice() : null;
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
  sel = null; dirty(); refreshAll(); updTop(); scheduleHistSave();
}
function canUndo() { return !!H && hn(H.cur).parent >= 0; }
function canRedo() { return !!H && redoChild(hn(H.cur)) != null; }
function undo() {
  if (stroke) return;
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
  try { await DB.putHist(doc.id, { root: H.root, cur: H.cur, seq: H.seq, nodes: [...H.nodes.values()] }); } catch (e) { console.warn('history save', e); }
}
async function loadHistory(id) {
  try {
    const d = await DB.getHist(id);
    if (d && d.nodes && d.nodes.length) {
      H = { nodes: new Map(d.nodes.map(n => [n.id, n])), root: d.root, cur: d.cur, seq: d.seq };
      if (H.nodes.has(H.cur) && H.nodes.has(H.root)) return;
    }
  } catch (e) { console.warn('history load', e); }
  newHistory();
}

/* history HUD + 3-finger scrub */
let hudT = 0;
function flashHUD(scrub) {
  const el = $('hud'); if (!el || !H) return;
  const line = activeLine(), i = line.indexOf(H.cur), n = hn(H.cur);
  const branches = [...line].filter(k => hn(k).children.length > 1).length;
  el.innerHTML = `<b>${i} / ${line.length - 1}</b> ${n.name ? '★ ' + n.name : n.label}${branches ? ` <i>⑂ ${branches}</i>` : ''}${scrub ? '<small>slide to travel · lift to land</small>' : ''}`;
  el.classList.add('show'); clearTimeout(hudT); hudT = setTimeout(() => el.classList.remove('show'), scrub ? 99999 : 1100);
}
function scrubStart() { commitFloat(); gest.scrub = { x0: avgX(), line: activeLine(), i0: activeLine().indexOf(H.cur), i: activeLine().indexOf(H.cur) }; flashHUD(true); }
function avgX() { const t = touches(); return t.reduce((a, p) => a + p.x, 0) / (t.length || 1); }
function scrubMove() {
  const s = gest.scrub; if (!s) return;
  const step = clamp(Math.round((avgX() - s.x0) / 22), -s.i0, s.line.length - 1 - s.i0), target = s.i0 + step;
  if (target === s.i) return;
  while (s.i > target) { if (!stepBack()) break; s.i--; }
  while (s.i < target) { const nx = s.line[s.i + 1]; hn(H.cur).redo = nx; if (!stepFwd()) break; s.i++; }
  gest.moved = true; compDirty = true; req(); flashHUD(true);
}
function scrubEnd() { gest.scrub = null; afterHistoryMove(); flashHUD(); }

/* history sheet */
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
function historySheet(b) {
  const line = activeLine(), named = [...H.nodes.values()].filter(n => n.name).sort((a, c) => c.t - a.t);
  b.append(h('p', { style: 'color:var(--dim);margin:0 0 8px;font-size:13px' }, 'Nothing is ever lost. Undo, then draw, and the old future becomes a branch. Drag three fingers sideways on the canvas to scrub. Long-press a step to name it.'));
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
  const d = serialize(); d.id = nid(); d.name = doc.name + (hn(id).name ? ' — ' + hn(id).name : ' (variation)');
  const th = thumbURL(); jumpTo(back);
  await DB.put(d, th); toast('Saved as "' + d.name + '"'); 
}

/* ---------------- input ---------------- */
const ptrs = new Map();
let gmode = null, gest = null, lpTimer = 0, strokePtr = null, lastScreen = null, spaceDown = false, penSeen = !!S.penSeen, autoPanOn = false;
const penOnly = () => S.penOnly === 'on' || (S.penOnly === 'auto' && penSeen);
const touches = () => [...ptrs.values()].filter(p => p.type === 'touch');

function beginAt(e) {
  const d = screenToDoc(e.clientX, e.clientY);
  lastScreen = { x: e.clientX, y: e.clientY, type: e.pointerType };
  strokeBegin(d.x, d.y, e); startAutoPan();
}
function startLP(id) {
  clearTimeout(lpTimer);
  if (!S.longPress) return;
  if (!['pencil', 'eraser', 'dither', 'shade', 'fill', 'picker'].includes(S.tool) && !penOnly()) return;
  lpTimer = setTimeout(() => {
    const p = ptrs.get(id); if (!p || Math.hypot(p.x - p.sx, p.y - p.sy) > 8) return;
    if (gmode === 'draw' && stroke) strokeCancel();
    strokePtr = null; gmode = 'pick'; pickAt(p.x, p.y); toast('Eyedropper — slide to pick');
  }, 420);
}
function gestureBase() {
  const t = touches(); if (t.length < 2) return;
  const r = stageRect();
  gest.c0 = { x: (t[0].x + t[1].x) / 2 - r.left, y: (t[0].y + t[1].y) / 2 - r.top };
  gest.d0 = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1;
  gest.z0 = view.zoom; gest.ox0 = view.ox; gest.oy0 = view.oy;
}
function gestureMove() {
  const t = touches(); if (t.length < 2 || !gest.c0) return;
  const r = stageRect();
  const c = { x: (t[0].x + t[1].x) / 2 - r.left, y: (t[0].y + t[1].y) / 2 - r.top }, d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y) || 1;
  if (Math.hypot(c.x - gest.c0.x, c.y - gest.c0.y) > 12 || Math.abs(d - gest.d0) > 14) gest.moved = true;
  if (!gest.moved) return;
  const z = clamp(gest.z0 * d / gest.d0, 0.25, 96), px = (gest.c0.x - gest.ox0) / gest.z0, py = (gest.c0.y - gest.oy0) / gest.z0;
  view.zoom = z; view.ox = c.x - px * z; view.oy = c.y - py * z; gest.lc = c; showZoom(); req();
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'pen' && !penSeen) { penSeen = true; S.penSeen = true; saveS(); if (S.penOnly === 'auto') toast('Pencil detected ✏️ fingers now pan & zoom'); }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, type: e.pointerType, t: now() });
  if (e.pointerType === 'touch') {
    if (strokePtr != null && ptrs.get(strokePtr) && ptrs.get(strokePtr).type !== 'touch') { ptrs.delete(e.pointerId); return; } // palm rejection
    if (drawHeld) return;
    const t = touches();
    if (t.length === 1) {
      if (S.cursorMode) { gmode = 'cursor'; return; }
      if (penOnly()) { gmode = 'pan'; startLP(e.pointerId); return; }
      gmode = 'draw'; strokePtr = e.pointerId; beginAt(e); startLP(e.pointerId); return;
    }
    clearTimeout(lpTimer);
    if (gmode === 'draw' && stroke) { if (now() - stroke.t0 < 400 || !stroke.moved) strokeCancel(); else strokeEnd(); }
    strokePtr = null; lastScreen = null;
    if (gmode !== 'gesture') gest = { n: t.length, t0: now(), moved: false };
    else gest.n = Math.max(gest.n, t.length);
    gmode = 'gesture';
    if (t.length >= 3 && !gest.scrub) scrubStart(); else if (!gest.scrub) gestureBase();
    return;
  }
  if (e.pointerType === 'mouse' && (e.button === 1 || spaceDown)) { gmode = 'pan'; return; }
  if (e.pointerType === 'mouse' && e.button === 2) { gmode = 'pick'; pickAt(e.clientX, e.clientY); return; }
  if (stroke) return;
  gmode = 'draw'; strokePtr = e.pointerId; beginAt(e);
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) { if (e.pointerType !== 'touch') { hover = screenToDoc(e.clientX, e.clientY); req(); } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) clearTimeout(lpTimer);
  if (e.pointerType !== 'touch') hover = screenToDoc(e.clientX, e.clientY);
  switch (gmode) {
    case 'draw': {
      if (e.pointerId !== strokePtr) return;
      lastScreen = { x: e.clientX, y: e.clientY, type: e.pointerType };
      const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      for (const ev of (evs.length ? evs : [e])) { const d = screenToDoc(ev.clientX, ev.clientY); strokeMove(d.x, d.y, e); }
      if (e.pointerType !== 'touch') req();
      break;
    }
    case 'pan': view.ox += dx; view.oy += dy; req(); break;
    case 'cursor':
      cursorPos.x = clamp(cursorPos.x + dx / view.zoom, -0.5, doc.w - 0.01 + 0.5); cursorPos.y = clamp(cursorPos.y + dy / view.zoom, -0.5, doc.h - 0.01 + 0.5);
      keepCursorVisible();
      if (drawHeld) strokeMove(cursorPos.x, cursorPos.y, e);
      req(); break;
    case 'gesture': if (gest.scrub) scrubMove(); else gestureMove(); break;
    case 'pick': pickAt(e.clientX, e.clientY); break;
    case 'gestureEnd': if (gest && gest.scrub) scrubMove(); break;
  }
});
function pointerUp(e) {
  const p = ptrs.get(e.pointerId); if (!p) return;
  ptrs.delete(e.pointerId); clearTimeout(lpTimer);
  if (gmode === 'draw') { if (e.pointerId === strokePtr) { strokeEnd(); strokePtr = null; lastScreen = null; gmode = null; } }
  else if (gmode === 'gesture' || gmode === 'gestureEnd') {
    const rem = touches().length;
    if (rem >= 2 && !gest.scrub) gestureBase();
    else if (rem >= 1) gmode = 'gestureEnd';
    else {
      if (gest.scrub) { if (gest.moved) { scrubEnd(); gmode = null; gest = null; return; } gest.scrub = null; $('hud').classList.remove('show'); }
      if (!gest.moved && now() - gest.t0 < 380) { if (gest.n === 2) undo(); else if (gest.n >= 3) redo(); }
      else if (gest.lc) { const r = stageRect(); snapZoom(gest.lc.x + r.left, gest.lc.y + r.top); }
      gmode = null; gest = null;
    }
  } else if (!ptrs.size) gmode = null;
  if (!ptrs.size && gmode !== 'draw') gmode = null;
}
cv.addEventListener('pointerup', pointerUp);
cv.addEventListener('pointercancel', pointerUp);
cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && !ptrs.has(e.pointerId)) { hover = null; req(); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey || !e.shiftKey) {
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.metaKey) { view.ox -= e.deltaX; req(); return; }
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)); zoomAt(e.clientX, e.clientY, view.zoom * f);
  } else { view.ox -= e.deltaY; req(); }
}, { passive: false });
// iOS Safari pinch on canvas fallback
document.addEventListener('gesturestart', e => e.preventDefault());

// auto-pan when drawing near the edge
function startAutoPan() { if (autoPanOn || !S.autoPan) return; autoPanOn = true; requestAnimationFrame(autoPanTick); }
function autoPanTick() {
  if (!stroke || !S.autoPan || S.cursorMode || !lastScreen || lastScreen.type === 'mouse') { autoPanOn = false; return; }
  const r = stageRect(), m = 48, x = lastScreen.x - r.left, y = lastScreen.y - r.top;
  const dw = doc.w * view.zoom, dh = doc.h * view.zoom;
  let vx = 0, vy = 0;
  if (x < m && view.ox < 0) vx = (m - x) / m * 9; else if (x > r.width - m && view.ox + dw > r.width) vx = -(x - (r.width - m)) / m * 9;
  if (y < m && view.oy < 0) vy = (m - y) / m * 9; else if (y > r.height - m && view.oy + dh > r.height) vy = -(y - (r.height - m)) / m * 9;
  if (vx || vy) { view.ox += vx; view.oy += vy; const d = screenToDoc(lastScreen.x, lastScreen.y); strokeMove(d.x, d.y); req(); }
  requestAnimationFrame(autoPanTick);
}
function keepCursorVisible() {
  const r = stageRect(), m = 60, sx = view.ox + cursorPos.x * view.zoom, sy = view.oy + cursorPos.y * view.zoom;
  if (sx < m) view.ox += m - sx; else if (sx > r.width - m) view.ox -= sx - (r.width - m);
  if (sy < m) view.oy += m - sy; else if (sy > r.height - m - 90) view.oy -= sy - (r.height - m - 90);
}
// precision cursor DRAW button
const drawBtn = $('drawBtn');
drawBtn.addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation(); try { drawBtn.setPointerCapture(e.pointerId); } catch {}
  if (stroke) return;
  drawHeld = true; drawBtn.classList.add('held'); strokeBegin(cursorPos.x, cursorPos.y, e);
});
const dbUp = () => { if (!drawHeld) return; drawHeld = false; drawBtn.classList.remove('held'); strokeEnd(); };
drawBtn.addEventListener('pointerup', dbUp); drawBtn.addEventListener('pointercancel', dbUp);

// keyboard
window.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (k === ' ') { spaceDown = true; e.preventDefault(); return; }
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 'c') { e.preventDefault(); copySel(false); return; }
  if (mod && k === 'x') { e.preventDefault(); copySel(true); return; }
  if (mod && k === 'v') { e.preventDefault(); paste(); return; }
  if (mod && k === 'a') { e.preventDefault(); selectAll(); return; }
  if (mod && k === 'd') { e.preventDefault(); deselect(); return; }
  if (mod && k === 's') { e.preventDefault(); saveNow(true); return; }
  if (mod) return;
  const t = TOOLS.find(t => t[2] === k); if (t) { setTool(t[0]); return; }
  if (k === 'x') swapColors();
  else if (k === '[') setSize(S.size - 1); else if (k === ']') setSize(S.size + 1);
  else if (k === 'delete' || k === 'backspace') deleteSel();
  else if (k === 'escape' || k === 'enter') deselect();
  else if (k === ',') setFrame(cur.frame - 1); else if (k === '.') setFrame(cur.frame + 1);
  else if (k === '+' || k === '=') { const r = stageRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, view.zoom * 2); snapZoom(r.left + r.width / 2, r.top + r.height / 2); }
  else if (k === '-') { const r = stageRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, view.zoom / 2); snapZoom(r.left + r.width / 2, r.top + r.height / 2); }
  else if (k === '0') fit();
  else if (k === 'p') togglePlay();
  else if (k === 'h') openHistory();
});
window.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });

/* ---------------- UI helpers ---------------- */
let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1600); }
function longPress(el, onLong, onTap) {
  let t = 0, sx = 0, sy = 0, fired = false, active = false;
  el.addEventListener('pointerdown', e => { active = true; fired = false; sx = e.clientX; sy = e.clientY; clearTimeout(t); t = setTimeout(() => { if (active) { fired = true; onLong(e); } }, 480); });
  el.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { active = false; clearTimeout(t); } });
  el.addEventListener('pointerup', e => { clearTimeout(t); if (active && !fired && onTap) onTap(e); active = false; });
  el.addEventListener('pointercancel', () => { clearTimeout(t); active = false; });
  el.addEventListener('contextmenu', e => { e.preventDefault(); });
}
function dialog(build) {
  return new Promise(res => {
    const d = $('dlg'), box = $('dlgBox'); box.innerHTML = ''; box.className = 'box';
    const close = v => { d.classList.remove('show'); d.onclick = null; res(v); };
    build(box, close); d.classList.add('show');
    d.onclick = e => { if (e.target === d) close(null); };
  });
}
function ask(title, fields, okLabel = 'OK', msg) {
  return dialog((box, close) => {
    box.append(h('h3', {}, title)); if (msg) box.append(h('p', {}, msg));
    const inputs = {};
    for (const f of fields) {
      let inp;
      if (f.type === 'select') { inp = h('select', {}, f.options.map(o => h('option', { value: o[0] }, o[1]))); inp.value = f.value; }
      else inp = h('input', { type: f.type || 'text', value: f.value ?? '', inputmode: f.type === 'number' ? 'numeric' : null, min: f.min, max: f.max });
      inputs[f.key] = inp; box.append(h('label', { class: 'f' }, h('span', {}, f.label), inp));
    }
    const ok = () => { const o = {}; for (const f of fields) { let v = inputs[f.key].value; if (f.type === 'number') v = +v; o[f.key] = v; } close(o); };
    box.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    box.append(h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(null) }, 'Cancel'), h('button', { class: 'btn pri', onclick: ok }, okLabel)));
  });
}
function confirmBox(title, msg, okLabel = 'OK', danger) {
  return dialog((box, close) => {
    box.append(h('h3', {}, title), h('p', {}, msg), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close(false) }, 'Cancel'), h('button', { class: 'btn ' + (danger ? 'dan' : 'pri'), onclick: () => close(true) }, okLabel)));
  });
}
function menu(title, items) {
  return dialog((box, close) => {
    box.classList.add('menu'); box.append(h('h3', {}, title));
    for (const it of items) if (it) box.append(h('button', { class: 'btn' + (it.danger ? ' dan' : ''), onclick: () => { close(null); it.fn(); } }, it.label));
    box.append(h('button', { class: 'btn', style: 'justify-content:center;margin-top:14px', onclick: () => close(null) }, 'Cancel'));
  });
}
let sheetBuild = null, sheetName = '';
const wide = () => matchMedia('(min-width:820px)').matches;
function openSheet(name, title, build) {
  if (sheetName === name && $('sheet').classList.contains('show')) return closeSheet();
  sheetName = name; sheetBuild = build; $('sheetTitle').textContent = title; $('sheetBody').scrollTop = 0; renderSheet();
  $('sheet').classList.add('show'); if (!wide()) $('scrim').classList.add('show');
}
function renderSheet() { colorSync = null; if (!sheetBuild) return; const b = $('sheetBody'), st = b.scrollTop; b.innerHTML = ''; sheetBuild(b); b.scrollTop = st; }
function closeSheet() { colorSync = null; sheetBuild = null; sheetName = ''; $('sheet').classList.remove('show'); $('scrim').classList.remove('show'); }
$('scrim').onclick = closeSheet; $('sheetClose').innerHTML = I('close'); $('sheetClose').onclick = closeSheet;
const toggleRow = (label, sub, get, set) => {
  const t = h('div', { class: 'sw-t' + (get() ? ' on' : '') });
  return h('div', { class: 'toggle', onclick: () => { set(!get()); t.classList.toggle('on', !!get()); } }, h('span', {}, label, sub ? h('small', {}, sub) : null), t);
};
const btn = (label, fn, cls = '', icon) => h('button', { class: 'btn ' + cls, onclick: fn, html: (icon ? I(icon) : '') + `<span>${label}</span>` });

/* ---------------- top bar & tools ---------------- */
function buildStatic() {
  $('bFile').innerHTML = I('menu'); $('bUndo').innerHTML = I('undo'); $('bRedo').innerHTML = I('redo');
  $('bAnim').innerHTML = I('film'); $('bLayers').innerHTML = I('layers'); $('bMore').innerHTML = I('more');
  $('bOnion').innerHTML = I('onion'); $('bAddFrame').innerHTML = I('plus');
  longPress($('bUndo'), () => openHistory(), undo); longPress($('bRedo'), () => openHistory(), redo);
  $('bFile').onclick = () => openSheet('file', 'Picksel', fileSheet);
  $('bLayers').onclick = () => openSheet('layers', 'Layers', layersSheet);
  $('bMore').onclick = () => openSheet('more', 'Canvas & settings', moreSheet);
  $('bAnim').onclick = () => { S.showTimeline = !S.showTimeline; saveS(); buildTimeline(); };
  $('bPlay').onclick = togglePlay;
  longPress($('bOnion'), () => menu('Onion skin frames', [1, 2, 3].map(n => ({ label: `${n} frame${n > 1 ? 's' : ''} each side`, fn: () => { S.onionN = n; S.onion = true; saveS(); buildTimeline(); req(); } }))),
    () => { S.onion = !S.onion; saveS(); buildTimeline(); req(); });
  $('bAddFrame').onclick = () => addFrame(false);
  $('docName').onclick = renameDoc;
  $('fgc').onclick = () => openSheet('color', 'Color', colorSheet);
  $('bgc').onclick = swapColors;
  const tb = $('tools'); tb.innerHTML = '';
  for (const [id, name, key] of TOOLS) {
    const b = h('button', { class: 'ib', id: 'tool-' + id, title: `${name} (${key.toUpperCase()})`, html: I(id) });
    b.onclick = () => setTool(id); tb.append(b);
  }
  const pv = $('preview'); pv.onclick = () => { previewPlaying = !previewPlaying; toast(previewPlaying ? 'Preview playing' : 'Preview paused'); };
}
function openHistory() { openSheet('history', 'History', historySheet); }
function updTop() {
  $('bUndo').classList.toggle('dis', !canUndo() && !float); $('bRedo').classList.toggle('dis', !canRedo());
  $('docName').innerHTML = ''; $('docName').append(doc.name, h('small', {}, `${doc.w}×${doc.h}`));
  $('bAnim').classList.toggle('on', !!S.showTimeline);
}
function setTool(id, keepFloat) {
  if (!keepFloat && float && id !== 'move' && id !== 'select') commitFloat();
  S.tool = id; saveS();
  for (const [t] of TOOLS) $('tool-' + t).classList.toggle('on', t === id);
  buildOpts(); req();
}
function setSize(n) { S.size = clamp(n, 1, 32); saveS(); buildOpts(); req(); }
function chip(label, on, fn, icon, title) { const c = h('button', { class: 'chip' + (on ? ' on' : ''), title, html: (icon ? I(icon) : '') + (label ? `<span>${label}</span>` : '') }); c.onclick = fn; return c; }
function buildOpts() {
  const o = $('opts'); o.innerHTML = ''; const t = S.tool;
  const sep = () => h('div', { class: 'sep' });
  if (BRUSH_TOOLS.includes(t) || t === 'line' || ((t === 'rect' || t === 'ellipse') && !S.filled)) {
    o.append(h('div', { class: 'stepper' }, h('button', { onclick: () => setSize(S.size - 1) }, '−'), h('b', {}, S.size + 'px'), h('button', { onclick: () => setSize(S.size + 1) }, '+')));
    if (S.size > 2) o.append(chip(S.round ? '● Round' : '■ Square', false, () => { S.round = !S.round; saveS(); buildOpts(); }));
  }
  if (t === 'pencil') o.append(chip('Pixel-perfect', S.pp, () => { S.pp = !S.pp; saveS(); buildOpts(); }));
  if (t === 'dither') for (const p of [25, 50, 75]) o.append(chip(p + '%', S.dither === p, () => { S.dither = p; saveS(); buildOpts(); }));
  if (t === 'shade') { o.append(chip('Darker', S.shadeDir === 1, () => { S.shadeDir = 1; saveS(); buildOpts(); }), chip('Lighter', S.shadeDir === -1, () => { S.shadeDir = -1; saveS(); buildOpts(); })); o.append(h('span', { class: 'chip', style: 'background:none;color:var(--dim)' }, 'Steps along palette order')); }
  if (t === 'rect' || t === 'ellipse') o.append(chip('Filled', S.filled, () => { S.filled = !S.filled; saveS(); buildOpts(); }));
  if (t === 'fill') o.append(chip('Contiguous', S.contiguous, () => { S.contiguous = !S.contiguous; saveS(); buildOpts(); }), chip('Dither fill', !!S.ditherFill, () => { S.ditherFill = !S.ditherFill; saveS(); buildOpts(); }));
  if ([...BRUSH_TOOLS, ...SHAPE_TOOLS].includes(t)) {
    o.append(sep(), chip('', S.mirrorX, () => { S.mirrorX = !S.mirrorX; saveS(); buildOpts(); req(); }, 'mx', 'Mirror horizontally'),
      chip('', S.mirrorY, () => { S.mirrorY = !S.mirrorY; saveS(); buildOpts(); req(); }, 'my', 'Mirror vertically'));
  }
  if (t === 'picker') o.append(h('span', { class: 'chip', style: 'background:none;color:var(--dim)' }, 'Tap to pick · tip: long-press with any brush'));
  if (t === 'select') {
    o.append(chip('Rect', S.selMode === 'rect', () => { S.selMode = 'rect'; saveS(); buildOpts(); }), chip('Wand', S.selMode === 'wand', () => { S.selMode = 'wand'; saveS(); buildOpts(); }),
      chip('+ Add', S.selAdd, () => { S.selAdd = !S.selAdd; saveS(); buildOpts(); }), sep(),
      chip('All', false, selectAll), chip('None', false, deselect), chip('Invert', false, invertSel));
  }
  if (t === 'select' || t === 'move') {
    o.append(sep(), chip('Copy', false, () => copySel(false)), chip('Cut', false, () => copySel(true)), chip('Paste', false, paste));
    if (sel || float) o.append(chip('Delete', false, deleteSel), chip('Flip H', false, () => transformFloat('fh')), chip('Flip V', false, () => transformFloat('fv')), chip('Rotate', false, () => transformFloat('rot')));
    if (sel && !float && t === 'select') o.append(chip('Crop', false, cropToSel));
    if (float) o.append(chip('✓ Done', true, () => { commitFloat(); }));
    if (t === 'move' && !sel && !float) o.append(h('span', { class: 'chip', style: 'background:none;color:var(--dim)' }, S.wrap ? 'Drag to offset layer (wraps — check seams!)' : 'Drag to move layer'));
  }
}

/* ---------------- colors & palette bar ---------------- */
let colorSync = null;
function setFG(c) { S.fg = c >>> 0; saveS(); updColors(); if (colorSync) colorSync(); }
function swapColors() { const t = S.fg; S.fg = S.bg; S.bg = t; saveS(); updColors(); if (colorSync) colorSync(); }
function updColors() {
  $('fgc').style.background = css(S.fg); $('bgc').style.background = css(S.bg);
  const k = palIndex(S.fg);
  [...$('swatches').children].forEach((el, i) => el.classList.toggle('cur', i === k && doc.palette[i] === S.fg));
}
function swatchMenu(i) {
  menu('Swatch ' + hex(doc.palette[i]), [
    { label: 'Set as secondary color', fn: () => { S.bg = doc.palette[i]; saveS(); updColors(); } },
    { label: 'Replace with current color', fn: () => { doc.palette[i] = S.fg; dirty(); buildPalette(); renderSheet(); } },
    { label: 'Insert current color after', fn: () => { doc.palette.splice(i + 1, 0, S.fg); dirty(); buildPalette(); renderSheet(); } },
    { label: 'Move left', fn: () => { if (i > 0) { const p = doc.palette; [p[i - 1], p[i]] = [p[i], p[i - 1]]; dirty(); buildPalette(); renderSheet(); } } },
    { label: 'Delete swatch', danger: true, fn: () => { doc.palette.splice(i, 1); dirty(); buildPalette(); renderSheet(); } },
  ]);
}
function buildPalette() {
  const w = $('swatches'); w.innerHTML = '';
  doc.palette.forEach((c, i) => {
    const s = h('button', { class: 'sw', style: `background:${css(c)}` });
    longPress(s, () => swatchMenu(i), () => setFG(c));
    w.append(s);
  });
  const add = h('button', { class: 'sw', style: 'background:var(--panel2);display:grid;place-items:center', html: I('plus') });
  add.onclick = () => { if (palIndex(S.fg) >= 0 && doc.palette.includes(S.fg)) return toast('Already in palette'); doc.palette.push(S.fg); dirty(); buildPalette(); toast('Added to palette'); };
  w.append(add); updColors();
}

/* ---------------- timeline ---------------- */
let playing = false, playT = 0;
function setFrame(f) {
  if (!doc.frames.length) return;
  f = clamp(f, 0, doc.frames.length - 1); if (f === cur.frame) return;
  commitFloat(); cur.frame = f; compDirty = true; req(); markFrames();
  if (sheetName === 'layers') renderSheet();
}
function markFrames() {
  [...$('frames').children].forEach((el, i) => el.classList.toggle('cur', i === cur.frame));
  const c = $('frames').children[cur.frame]; if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function buildTimeline() {
  const tl = $('timeline'); tl.classList.toggle('show', !!S.showTimeline); updTop();
  $('bOnion').classList.toggle('on', !!S.onion); $('bPlay').innerHTML = I(playing ? 'pause' : 'play');
  if (!S.showTimeline) return;
  const fr = $('frames'); fr.innerHTML = '';
  doc.frames.forEach((F, i) => {
    const tag = doc.tags.find(t => i >= t.from && i <= t.to);
    const c = h('canvas', { width: doc.w, height: doc.h });
    const el = h('div', { class: 'fr' + (i === cur.frame ? ' cur' : ''), title: tag ? tag.name : '' }, c, h('span', {}, String(i + 1)), tag ? h('i', {}) : null);
    longPress(el, () => frameMenu(i), () => { if (i === cur.frame) frameMenu(i); else setFrame(i); });
    fr.append(el);
  });
  drawThumbs(); markFrames();
}
let thumbT = 0;
function scheduleThumbs() { clearTimeout(thumbT); thumbT = setTimeout(drawThumbs, 350); }
function drawThumbs() {
  if (!S.showTimeline) return;
  const els = $('frames').children; if (els.length !== doc.frames.length) return buildTimeline();
  doc.frames.forEach((F, i) => { const c = els[i].querySelector('canvas'); if (c.width !== doc.w || c.height !== doc.h) { c.width = doc.w; c.height = doc.h; } arrToCanvas(i === cur.frame ? (ensureComp(), compArr) : composite(i), doc.w, doc.h, c); });
}
function shiftTagsInsert(k) { for (const t of doc.tags) { if (t.from >= k) t.from++; if (t.to >= k) t.to++; } }
function shiftTagsDelete(k) { for (const t of doc.tags) { if (t.from > k) t.from--; if (t.to >= k) t.to--; } doc.tags = doc.tags.filter(t => t.to >= t.from); }
function addFrame(copy, at = cur.frame) {
  nextLabel = copy ? 'Duplicate frame' : 'Add frame'; structural(() => {
    const k = at + 1; doc.frames.splice(k, 0, { dur: doc.frames[at].dur });
    for (const l of doc.layers) l.cels.splice(k, 0, copy && l.cels[at] ? l.cels[at].slice() : null);
    shiftTagsInsert(k); cur.frame = k;
  });
  if (!S.showTimeline) { S.showTimeline = true; saveS(); buildTimeline(); }
}
function deleteFrame(i) {
  if (doc.frames.length < 2) return toast('Need at least one frame');
  nextLabel = 'Delete frame'; structural(() => { doc.frames.splice(i, 1); for (const l of doc.layers) l.cels.splice(i, 1); shiftTagsDelete(i); cur.frame = clamp(cur.frame >= i ? cur.frame - 1 : cur.frame, 0, doc.frames.length - 1); });
}
function moveFrame(i, d) {
  const j = i + d; if (j < 0 || j >= doc.frames.length) return;
  nextLabel = 'Move frame'; structural(() => { const sw = a => { [a[i], a[j]] = [a[j], a[i]]; }; sw(doc.frames); for (const l of doc.layers) sw(l.cels); cur.frame = j; });
}
async function frameMenu(i) {
  setFrame(i);
  menu(`Frame ${i + 1} · ${doc.frames[i].dur}ms`, [
    { label: 'Duplicate frame', fn: () => addFrame(true, i) },
    { label: 'Insert empty frame after', fn: () => addFrame(false, i) },
    { label: 'Duration…', fn: async () => { const r = await ask('Frame duration', [{ key: 'ms', label: 'Milliseconds', type: 'number', value: doc.frames[i].dur }, { key: 'all', label: 'Apply to', type: 'select', value: 'one', options: [['one', 'This frame'], ['all', 'All frames']] }]); if (r && r.ms > 0) structural(() => { for (let k = 0; k < doc.frames.length; k++) if (r.all === 'all' || k === i) doc.frames[k].dur = Math.round(r.ms); }, 'Frame timing'); } },
    { label: 'Move left', fn: () => moveFrame(i, -1) },
    { label: 'Move right', fn: () => moveFrame(i, 1) },
    { label: 'New tag (animation)…', fn: newTag },
    doc.tags.length ? { label: 'Manage tags…', fn: manageTags } : null,
    { label: 'Delete frame', danger: true, fn: () => deleteFrame(i) },
  ]);
}
async function newTag() {
  const r = await ask('New tag', [{ key: 'name', label: 'Name (becomes Godot animation)', value: ['idle', 'walk', 'run', 'jump'][doc.tags.length] || 'anim' + (doc.tags.length + 1) },
    { key: 'from', label: 'From frame', type: 'number', value: cur.frame + 1 }, { key: 'to', label: 'To frame', type: 'number', value: doc.frames.length }]);
  if (!r || !r.name) return;
  const from = clamp(Math.min(r.from, r.to) - 1, 0, doc.frames.length - 1), to = clamp(Math.max(r.from, r.to) - 1, 0, doc.frames.length - 1);
  nextLabel = 'Add tag'; structural(() => { doc.tags.push({ name: r.name.trim(), from, to }); });
}
function manageTags() {
  menu('Tags', doc.tags.map((t, i) => ({ label: `🗑 ${t.name} (${t.from + 1}–${t.to + 1})`, danger: true, fn: () => structural(() => { doc.tags.splice(i, 1); }, 'Delete tag') })));
}
function togglePlay() { playing ? stopPlay() : startPlay(); }
function startPlay() {
  if (doc.frames.length < 2) return toast('Add frames to animate');
  commitFloat(); playing = true; buildTimelineBtn();
  const tag = doc.tags.find(t => cur.frame >= t.from && cur.frame <= t.to);
  const from = tag ? tag.from : 0, to = tag ? tag.to : doc.frames.length - 1;
  const step = () => {
    if (!playing) return;
    cur.frame = cur.frame >= to || cur.frame < from ? from : cur.frame + 1;
    compDirty = true; req(); markFrames();
    playT = setTimeout(step, doc.frames[cur.frame].dur);
  };
  playT = setTimeout(step, doc.frames[cur.frame].dur);
}
function stopPlay() { playing = false; clearTimeout(playT); buildTimelineBtn(); req(); }
function buildTimelineBtn() { $('bPlay').innerHTML = I(playing ? 'pause' : 'play'); $('bPlay').classList.toggle('on', playing); }

/* preview window */
let previewPlaying = true, previewIdx = 0, previewT = 0;
function drawPreview(arr) {
  const pv = $('preview'); if (!S.preview) { pv.style.display = 'none'; return; }
  pv.style.display = 'block';
  const s = Math.max(1, Math.floor(120 / Math.max(doc.w, doc.h))), cw = doc.w * s, ch = doc.h * s;
  const scaleDown = Math.min(1, 150 / Math.max(doc.w, doc.h));
  pv.style.width = Math.round((s > 1 ? cw : doc.w * scaleDown)) + 'px'; pv.style.height = Math.round((s > 1 ? ch : doc.h * scaleDown)) + 'px';
  arrToCanvas(arr, doc.w, doc.h, pv);
}
function previewTick() {
  clearTimeout(previewT);
  if (!S.preview || !doc) { $('preview').style.display = 'none'; previewT = setTimeout(previewTick, 500); return; }
  if (doc.frames.length > 1) {
    if (previewPlaying) previewIdx = (previewIdx + 1) % doc.frames.length; else previewIdx = cur.frame;
    if (previewIdx >= doc.frames.length) previewIdx = 0;
    drawPreview(previewIdx === cur.frame ? (ensureComp(), compArr) : composite(previewIdx));
    previewT = setTimeout(previewTick, previewPlaying ? doc.frames[previewIdx].dur : 200);
  } else { req(); previewT = setTimeout(previewTick, 400); }
}

/* ---------------- sheets: layers ---------------- */
function layersSheet(b) {
  const list = h('div', { class: 'list' });
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const l = doc.layers[i];
    const th = arrToCanvas(l.cels[cur.frame], doc.w, doc.h); th.className = 'thumb';
    const row = h('div', { class: 'item' + (i === cur.layer ? ' cur' : '') },
      h('button', { class: 'ib', onclick: e => { e.stopPropagation(); l.visible = !l.visible; dirty(); renderSheet(); }, html: I(l.visible ? 'eye' : 'eyeoff') }),
      th, h('div', { class: 't' }, l.name, h('small', {}, `${Math.round(l.opacity / 2.55)}%${i === cur.layer ? ' · tap to rename' : ''}`)),
      h('button', { class: 'ib', onclick: e => { e.stopPropagation(); l.locked = !l.locked; renderSheet(); }, html: I(l.locked ? 'lock' : 'unlock') }));
    row.onclick = async () => {
      if (cur.layer === i) { const r = await ask('Rename layer', [{ key: 'n', label: 'Name', value: l.name }]); if (r && r.n.trim()) { l.name = r.n.trim(); dirty(); renderSheet(); } }
      else { commitFloat(); cur.layer = i; renderSheet(); }
    };
    list.append(row);
  }
  b.append(list);
  const op = h('input', { type: 'range', min: 0, max: 255, value: L().opacity });
  op.oninput = () => { L().opacity = +op.value; dirty(); };
  op.onchange = () => renderSheet();
  b.append(h('h4', {}, `Opacity — ${L().name}`), op);
  b.append(h('div', { class: 'row', style: 'margin-top:10px' },
    btn('Add', addLayer, 'pri', 'plus'), btn('Duplicate', dupLayer, '', 'dup'), btn('', () => moveLayer(1), '', 'up'), btn('', () => moveLayer(-1), '', 'down'),
    btn('Merge down', mergeDown, '', 'merge'), btn('Delete', deleteLayer, 'dan', 'trash')));
}
function addLayer() { nextLabel = 'Add layer'; structural(() => { const n = doc.layers.length + 1; doc.layers.splice(cur.layer + 1, 0, mkLayer('Layer ' + n, doc.frames.length)); cur.layer++; }); }
function dupLayer() { nextLabel = 'Duplicate layer'; structural(() => { const s = L(); const l = { ...mkLayer(s.name + ' copy', 0), opacity: s.opacity, visible: s.visible, cels: s.cels.map(c => c && c.slice()) }; doc.layers.splice(cur.layer + 1, 0, l); cur.layer++; }); }
function deleteLayer() { if (doc.layers.length < 2) return toast('Need at least one layer'); nextLabel = 'Delete layer'; structural(() => { doc.layers.splice(cur.layer, 1); cur.layer = Math.max(0, cur.layer - 1); }); }
function moveLayer(d) { const j = cur.layer + d; if (j < 0 || j >= doc.layers.length) return; nextLabel = 'Reorder layers'; structural(() => { const a = doc.layers; [a[cur.layer], a[j]] = [a[j], a[cur.layer]]; cur.layer = j; }); }
function mergeDown() {
  if (cur.layer === 0) return toast('No layer below');
  nextLabel = 'Merge down'; structural(() => {
    const top = L(), bot = doc.layers[cur.layer - 1];
    for (let f = 0; f < doc.frames.length; f++) {
      const c = top.cels[f]; if (!c || !top.visible) continue;
      const d = bot.cels[f] || (bot.cels[f] = new Uint32Array(doc.w * doc.h));
      if (bot.opacity !== 255) { for (let i = 0; i < d.length; i++) { const a = Math.round(A(d[i]) * bot.opacity / 255); d[i] = ((d[i] & 0xFFFFFF) | (a << 24)) >>> 0; } }
      for (let i = 0; i < c.length; i++) if (c[i] >>> 24) blendPx(d, i, c[i], top.opacity);
    }
    bot.opacity = 255; doc.layers.splice(cur.layer, 1); cur.layer--;
  });
}

/* ---------------- sheets: color ---------------- */
function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let hh = 0;
  if (d) { if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; }
  return [hh, mx ? d / mx : 0, mx]; }
function hsv2rgb(hh, s, v) { const c = v * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = v - c; let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0]; else if (hh < 120) [r, g, b] = [x, c, 0]; else if (hh < 180) [r, g, b] = [0, c, x]; else if (hh < 240) [r, g, b] = [0, x, c]; else if (hh < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]; }
function colorSheet(b) {
  let [hh, ss, vv] = rgb2hsv(R(S.fg), G(S.fg), B(S.fg)), aa = A(S.fg);
  const sv = h('canvas', { id: 'sv', width: 256, height: 170 }), hue = h('canvas', { class: 'bar', width: 360, height: 28 }), al = h('canvas', { class: 'bar', width: 256, height: 28 });
  const prev = h('div', { style: 'height:40px;border-radius:10px;flex:1;border:1px solid var(--line)' });
  const hexIn = h('input', { type: 'text', style: 'width:120px', spellcheck: 'false', autocapitalize: 'off' });
  const paint = () => {
    let x = sv.getContext('2d'); x.fillStyle = `hsl(${hh},100%,50%)`; x.fillRect(0, 0, 256, 170);
    let g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 170);
    g = x.createLinearGradient(0, 0, 0, 170); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 170);
    x.strokeStyle = vv > .5 ? '#000' : '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(ss * 256, (1 - vv) * 170, 7, 0, 7); x.stroke();
    x = hue.getContext('2d'); g = x.createLinearGradient(0, 0, 360, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${i * 60},100%,50%)`); x.fillStyle = g; x.fillRect(0, 0, 360, 28);
    x.fillStyle = '#fff'; x.fillRect(hh - 2, 0, 4, 28); x.strokeStyle = '#000'; x.strokeRect(hh - 2.5, .5, 5, 27);
    x = al.getContext('2d'); for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) & 1 ? '#555' : '#888'; x.fillRect(i * 8, j * 7, 8, 7); }
    const [r, gg, bb] = hsv2rgb(hh, ss, vv); g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, `rgba(${r},${gg},${bb},0)`); g.addColorStop(1, `rgb(${r},${gg},${bb})`); x.fillStyle = g; x.fillRect(0, 0, 256, 28);
    x.fillStyle = '#fff'; x.fillRect(aa - 2, 0, 4, 28); x.strokeStyle = '#000'; x.strokeRect(aa - 2.5, .5, 5, 27);
    prev.style.background = css(S.fg);
    if (document.activeElement !== hexIn) hexIn.value = hex(S.fg) + (aa < 255 ? hex2(aa) : '');
  };
  const apply = () => { const [r, g, bb] = hsv2rgb(hh, ss, vv); S.fg = pack(r, g, bb, aa); saveS(); updColors(); paint(); };
  const drag = (el, fn) => {
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); fn(e); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) fn(e); });
  };
  const rel = (el, e) => { const r = el.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
  drag(sv, e => { const [x, y] = rel(sv, e); ss = x; vv = 1 - y; apply(); });
  drag(hue, e => { hh = rel(hue, e)[0] * 359.9; apply(); });
  drag(al, e => { aa = Math.round(rel(al, e)[0] * 255); apply(); });
  hexIn.oninput = () => { const c = fromHex(hexIn.value); if (c != null) { S.fg = c; [hh, ss, vv] = rgb2hsv(R(c), G(c), B(c)); aa = A(c); saveS(); updColors(); paint(); } };
  colorSync = () => { [hh, ss, vv] = rgb2hsv(R(S.fg), G(S.fg), B(S.fg)); aa = A(S.fg); paint(); };
  b.append(h('div', { id: 'svwrap' }, sv), hue, al, h('div', { class: 'row', style: 'margin-top:10px;flex-wrap:nowrap' }, prev, hexIn));
  b.append(h('div', { class: 'row', style: 'margin-top:8px' }, btn('Add to palette', () => { doc.palette.push(S.fg); dirty(); buildPalette(); renderSheet(); }, 'pri', 'plus'), btn('Swap ⇄ secondary', () => { swapColors(); })));
  if (S.recent.length) {
    b.append(h('h4', {}, 'Recent'));
    const rg = h('div', { class: 'palgrid' }); for (const c of S.recent) { const s = h('button', { class: 'sw', style: `background:${css(c)}` }); s.onclick = () => setFG(c); rg.append(s); } b.append(rg);
  }
  b.append(h('h4', {}, `Palette · ${doc.palette.length} colors · long-press to edit`));
  const pg = h('div', { class: 'palgrid' });
  doc.palette.forEach((c, i) => { const s = h('button', { class: 'sw' + (c === S.fg ? ' cur' : ''), style: `background:${css(c)}` }); longPress(s, () => swatchMenu(i), () => setFG(c)); pg.append(s); });
  b.append(pg);
  b.append(h('div', { class: 'row', style: 'margin-top:10px' },
    btn('Presets', () => menu('Load palette', Object.keys(PALETTES).map(k => ({ label: k, fn: () => { doc.palette = hexList(PALETTES[k]); dirty(); buildPalette(); renderSheet(); } })))),
    btn('From sprite', extractPalette), btn('Import', () => pickFile('.gpl,.hex,.pal,.txt', importPaletteFile)),
    btn('Export .gpl', () => deliver(new Blob([Formats.gpl(doc.name, doc.palette)], { type: 'text/plain' }), safeName(doc.name) + '.gpl')),
    btn('Sort by hue', () => { doc.palette.sort((a, b) => { const x = rgb2hsv(R(a), G(a), B(a)), y = rgb2hsv(R(b), G(b), B(b)); return (x[1] < .1) - (y[1] < .1) || x[0] - y[0] || x[2] - y[2]; }); dirty(); buildPalette(); renderSheet(); }),
    btn('Clear', async () => { if (await confirmBox('Clear palette?', 'Removes all swatches (your art is untouched).', 'Clear', true)) { doc.palette = []; dirty(); buildPalette(); renderSheet(); } }, 'dan')));
  paint();
}
function extractPalette() {
  const set = new Set(doc.palette.map(c => c & 0xFFFFFF)), add = [];
  for (let f = 0; f < doc.frames.length; f++) { const a = composite(f, { float: false }); for (const c of a) if (c >>> 24 === 255 && !set.has(c & 0xFFFFFF)) { set.add(c & 0xFFFFFF); add.push(c); if (add.length > 256) break; } }
  if (!add.length) return toast('No new colors found');
  doc.palette.push(...add); dirty(); buildPalette(); renderSheet(); toast(`Added ${add.length} colors`);
}
async function importPaletteFile(file) {
  const cols = Formats.parsePalette(await file.text());
  if (!cols.length) return toast('No colors found in file');
  const r = await menu(`${cols.length} colors found`, [
    { label: 'Replace palette', fn: () => { doc.palette = cols; dirty(); buildPalette(); renderSheet(); } },
    { label: 'Append to palette', fn: () => { doc.palette.push(...cols); dirty(); buildPalette(); renderSheet(); } },
  ]);
}

/* ---------------- sheets: canvas & settings ---------------- */
function moreSheet(b) {
  b.append(h('h4', {}, 'Canvas'), h('div', { class: 'row' }, btn('Resize…', resizeCanvas), btn('Scale…', scaleSprite), btn('Flip H', () => flipCanvas(true)), btn('Flip V', () => flipCanvas(false)), btn('Rotate 90°', rotateCanvas), btn('Fit view', fit)));
  b.append(h('h4', {}, 'Tile mode — for seamless walls & tilesets'));
  const tw = h('input', { type: 'number', value: doc.tile.w, min: 1, inputmode: 'numeric' }), th = h('input', { type: 'number', value: doc.tile.h, min: 1, inputmode: 'numeric' });
  const upd = () => { doc.tile = { w: Math.max(1, +tw.value || 16), h: Math.max(1, +th.value || 16) }; dirty(); };
  tw.onchange = upd; th.onchange = upd;
  b.append(h('div', { class: 'grid2' }, h('label', { class: 'f' }, h('span', {}, 'Tile width'), tw), h('label', { class: 'f' }, h('span', {}, 'Tile height'), th)));
  b.append(toggleRow('Tile grid', 'Shows tile boundaries', () => S.tileGrid, v => { S.tileGrid = v; saveS(); req(); }),
    toggleRow('Seamless wrap', 'Strokes, fills & move wrap around the edges', () => S.wrap, v => { S.wrap = v; saveS(); req(); buildOpts(); }),
    toggleRow('Tiled preview', 'Repeats the canvas 3×3 around itself', () => S.tiled, v => { S.tiled = v; saveS(); req(); }));
  b.append(h('h4', {}, 'View'),
    toggleRow('Pixel grid', 'When zoomed in', () => S.grid, v => { S.grid = v; saveS(); req(); }),
    toggleRow('Preview window', 'Live mini preview; tap it to play/pause the loop', () => S.preview, v => { S.preview = v; saveS(); previewTick(); req(); }));
  b.append(h('h4', {}, 'Touch & Pencil'),
    toggleRow('Precision cursor', 'iPhone mode: drag anywhere to aim, hold DRAW to paint', () => S.cursorMode, v => { S.cursorMode = v; saveS(); applyCursorMode(); }),
    toggleRow('Long-press eyedropper', 'Hold a finger still to pick a color', () => S.longPress, v => { S.longPress = v; saveS(); }),
    toggleRow('Follow while drawing', 'View pans when your stroke reaches the edge', () => S.autoPan, v => { S.autoPan = v; saveS(); }));
  const po = h('select', {}, h('option', { value: 'auto' }, 'Auto (when a Pencil is used)'), h('option', { value: 'on' }, 'Always — fingers only pan'), h('option', { value: 'off' }, 'Never — fingers draw too'));
  po.value = S.penOnly; po.onchange = () => { S.penOnly = po.value; saveS(); };
  b.append(h('label', { class: 'f' }, h('span', {}, 'Pencil-only drawing'), po));
  b.append(h('p', { style: 'color:var(--dim);font-size:12px;margin:6px 0' }, '2-finger tap = undo · 3-finger tap = redo · 3-finger slide = scrub history · pinch = zoom · 2-finger drag = pan · long-press undo = history'));
  b.append(h('h4', {}, 'Reference image (not exported)'));
  b.append(h('div', { class: 'row' }, btn(doc.ref ? 'Replace…' : 'Load…', () => pickFile('image/*', loadRef)), doc.ref ? btn('Remove', () => { doc.ref = null; dirty(); renderSheet(); }, 'dan') : null));
  if (doc.ref) {
    const ro = h('input', { type: 'range', min: 5, max: 100, value: Math.round(doc.ref.opacity * 100) }); ro.oninput = () => { doc.ref.opacity = ro.value / 100; dirty(true); };
    b.append(h('label', { class: 'f' }, h('span', {}, 'Opacity'), ro),
      toggleRow('Show reference', null, () => doc.ref.visible, v => { doc.ref.visible = v; dirty(true); }),
      toggleRow('In front of art', 'Trace on top', () => doc.ref.front, v => { doc.ref.front = v; dirty(true); }));
  }
  b.append(h('h4', {}, 'Effects (current layer)'), h('div', { class: 'row' },
    btn('Outline', () => effect('outline')), btn('Inner outline', () => effect('inline')), btn('Snap to palette', () => effect('snap')), btn('Replace color…', replaceColor)));
  b.append(h('p', { style: 'color:var(--dim);font-size:12px;margin-top:18px' }, `Picksel ${VERSION} · Shortcuts: B E D S G L U O I M V tools · X swap · [ ] size · , . frames · Space pan`));
}
function applyCursorMode() { drawBtn.style.display = S.cursorMode ? 'block' : 'none'; req(); }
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
  b.append(h('div', { class: 'row' }, btn('New', newProjectDialog, 'pri', 'plus'), btn('Import…', () => pickFile('', importFile)), btn('Rename', renameDoc), btn('History', openHistory, '', 'undo')));
  b.append(h('h4', {}, 'Export'));
  b.append(h('div', { class: 'list' },
    exportItem('PNG image', 'Current frame or all frames, scaled up', exportPNG),
    exportItem('Godot SpriteFrames', 'Sheet PNG + .tres (tags → animations) + JSON, zipped', exportGodot),
    exportItem('Godot TileSet', 'Tile atlas PNG + .tres using your tile size', exportTileset),
    exportItem('Animated GIF', 'Loops, scaled for sharing', exportGIF),
    exportItem('Aseprite file', '.aseprite with layers, frames, tags & palette', exportAse),
    exportItem('Picksel project', '.picksel backup — everything, reopen on any device', exportProject)));
  b.append(h('h4', {}, 'Projects (saved on this device)'));
  const grid = h('div', { class: 'projects' }, 'Loading…'); b.append(grid);
  DB.allMeta().then(list => {
    grid.innerHTML = '';
    list.sort((a, b) => b.updated - a.updated).forEach(m => {
      const card = h('div', { class: 'proj' + (m.id === doc.id ? ' cur' : '') }, h('img', { src: m.thumb || '', alt: '' }), h('div', {}, m.name), h('small', { style: 'color:var(--dim)' }, `${m.w}×${m.h}${m.frames > 1 ? ' · ' + m.frames + 'f' : ''}`));
      longPress(card, () => projectMenu(m), () => { if (m.id !== doc.id) openProject(m.id); });
      grid.append(card);
    });
    if (!list.length) grid.append('No saved projects yet');
  }).catch(() => { grid.textContent = 'Storage unavailable'; });
}
const exportItem = (title, sub, fn) => { const it = h('div', { class: 'item', style: 'cursor:pointer' }, h('div', { class: 't' }, title, h('small', {}, sub))); it.onclick = fn; return it; };
function projectMenu(m) {
  menu(m.name, [
    { label: 'Open', fn: () => openProject(m.id) },
    { label: 'Duplicate', fn: async () => { await saveNow(); const d = await DB.get(m.id); if (!d) return; d.id = nid(); d.name = m.name + ' copy'; await DB.put(d); renderSheet(); } },
    { label: 'Delete', danger: true, fn: async () => { if (!await confirmBox('Delete project?', `"${m.name}" will be removed from this device.`, 'Delete', true)) return; await DB.del(m.id); if (m.id === doc.id) { doc = newDoc(32, 32, 'Untitled'); setupDoc(); } renderSheet(); } },
  ]);
}
async function renameDoc() { const r = await ask('Project name', [{ key: 'n', label: 'Name', value: doc.name }]); if (r && r.n.trim()) { doc.name = r.n.trim(); dirty(); updTop(); renderSheet(); } }
function newProjectDialog() {
  return dialog((box, close) => {
    const wI = h('input', { type: 'number', value: 32, inputmode: 'numeric' }), hI = h('input', { type: 'number', value: 32, inputmode: 'numeric' }), nI = h('input', { type: 'text', value: 'Untitled' });
    const bgI = h('select', {}, h('option', { value: 't' }, 'Transparent'), h('option', { value: 'w' }, 'White'), h('option', { value: 'c' }, 'Current color'));
    const pre = h('div', { class: 'presets' });
    for (const [w, hh, lbl] of [[16, 16], [24, 24], [32, 32], [48, 48], [64, 64], [128, 128], [256, 256], [320, 180, '320×180'], [480, 270, '480×270']]) pre.append(chip(lbl || w + '', false, () => { wI.value = w; hI.value = hh; }));
    box.append(h('h3', {}, 'New project'), pre, h('label', { class: 'f' }, h('span', {}, 'Name'), nI), h('div', { class: 'grid2' }, h('label', { class: 'f' }, h('span', {}, 'Width'), wI), h('label', { class: 'f' }, h('span', {}, 'Height'), hI)), h('label', { class: 'f' }, h('span', {}, 'Background'), bgI),
      h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn pri', onclick: async () => {
        const w = clamp(Math.round(+wI.value || 32), 1, 2048), hh = clamp(Math.round(+hI.value || 32), 1, 2048);
        await saveNow(); doc = newDoc(w, hh, nI.value.trim() || 'Untitled');
        if (bgI.value !== 't') doc.layers[0].cels[0] = new Uint32Array(w * hh).fill(bgI.value === 'w' ? 0xFFFFFFFF : S.fg);
        setupDoc(); closeSheet(); close();
      } }, 'Create')));
  });
}

/* ---------------- storage ---------------- */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('picksel', 2);
      r.onupgradeneeded = () => { const db = r.result; for (const n of ['projects', 'meta']) if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' }); if (!db.objectStoreNames.contains('history')) db.createObjectStore('history'); };
      r.onsuccess = () => { this.db = r.result; res(this.db); }; r.onerror = () => rej(r.error);
    });
  },
  async run(stores, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => { const t = db.transaction(stores, mode); let out; const r = fn(t); if (r && 'onsuccess' in r) r.onsuccess = () => out = r.result; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  },
  get(id) { return this.run(['projects'], 'readonly', t => t.objectStore('projects').get(id)); },
  put(d, thumb) {
    const meta = { id: d.id, name: d.name, w: d.w, h: d.h, frames: d.frames.length, updated: Date.now(), thumb: thumb || '' };
    return this.run(['projects', 'meta'], 'readwrite', t => { t.objectStore('projects').put(d); t.objectStore('meta').put(meta); });
  },
  del(id) { return this.run(['projects', 'meta', 'history'], 'readwrite', t => { t.objectStore('projects').delete(id); t.objectStore('meta').delete(id); t.objectStore('history').delete(id); }); },
  putHist(id, hist) { return this.run(['history'], 'readwrite', t => { t.objectStore('history').put(hist, id); }); },
  getHist(id) { return this.run(['history'], 'readonly', t => t.objectStore('history').get(id)); },
  allMeta() { return this.run(['meta'], 'readonly', t => t.objectStore('meta').getAll()); },
};
let saveT = 0, saving = false;
function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(() => saveNow(), 1500); }
function serialize() {
  return { id: doc.id, name: doc.name, w: doc.w, h: doc.h, created: doc.created, palette: doc.palette.slice(), tags: doc.tags.map(t => ({ ...t })), tile: { ...doc.tile }, ref: doc.ref ? { ...doc.ref } : null,
    frames: doc.frames.map(f => ({ ...f })), layers: doc.layers.map(l => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, cels: l.cels.map(c => c && c.slice()) })) };
}
function thumbURL() {
  const s = Math.max(1, Math.floor(96 / Math.max(doc.w, doc.h))), c = document.createElement('canvas');
  const sc = Math.min(1, 160 / Math.max(doc.w, doc.h));
  c.width = Math.max(1, Math.round(doc.w * s * sc)); c.height = Math.max(1, Math.round(doc.h * s * sc));
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(arrToCanvas(composite(0, { float: false }), doc.w, doc.h), 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
async function saveNow(announce) {
  clearTimeout(saveT); if (!doc || saving) return; saving = true;
  try { await DB.put(serialize(), thumbURL()); await saveHistory(); S.lastProject = doc.id; saveS(); if (announce) toast('Saved'); }
  catch (e) { console.error(e); if (announce) toast('Save failed'); }
  finally { saving = false; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', () => saveNow());
function hydrate(d) {
  d.palette = d.palette || DEFAULT_PAL(); d.tags = d.tags || []; d.tile = d.tile || { w: 16, h: 16 }; d.ref = d.ref || null; d.frames = d.frames && d.frames.length ? d.frames : [{ dur: 100 }];
  for (const l of d.layers) { l.id = l.id || nid(); l.cels = l.cels || []; while (l.cels.length < d.frames.length) l.cels.push(null); l.opacity = l.opacity ?? 255; l.visible = l.visible !== false; }
  return d;
}
function setupDoc(keepHistory) {
  cur = { layer: clamp(doc.layers.length - 1, 0, 99), frame: 0 }; sel = null; float = null; stroke = null;
  if (!keepHistory) newHistory();
  onionCache.clear(); compDirty = true; docVer++;
  if (doc.frames.length > 1 && !S.showTimeline) S.showTimeline = true;
  S.lastProject = doc.id; saveS(); fit(); refreshAll(); saveNow();
}
async function openProject(id) {
  await saveNow(); stopPlay();
  const d = await DB.get(id); if (!d) return toast('Could not open');
  doc = hydrate(d); await loadHistory(doc.id); setupDoc(true); closeSheet();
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
async function importFile(file) {
  const name = file.name.replace(/\.[^.]+$/, ''), ext = (file.name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase();
  if (ext === 'aseprite' || ext === 'ase') {
    const a = await Formats.readAseprite(await file.arrayBuffer());
    await saveNow();
    doc = hydrate({ id: nid(), name, w: a.w, h: a.h, created: Date.now(), palette: a.palette.length ? a.palette : DEFAULT_PAL(), tags: a.tags, tile: a.grid || { w: 16, h: 16 }, ref: null, frames: a.frames,
      layers: a.layers.map(l => ({ id: nid(), name: l.name, visible: l.visible, locked: false, opacity: l.opacity, cels: l.cels })) });
    setupDoc(); closeSheet(); toast(`Opened ${a.layers.length} layer${a.layers.length > 1 ? 's' : ''}, ${a.frames.length} frame${a.frames.length > 1 ? 's' : ''}`); return;
  }
  if (['gpl', 'hex', 'pal', 'txt'].includes(ext)) return importPaletteFile(file);
  if (ext === 'picksel' || ext === 'zip') return importPicksel(file);
  const img = await loadImage(file);
  if (img.width > 2048 || img.height > 2048) return toast('Image too large (max 2048px)');
  menu(`${file.name} · ${img.width}×${img.height}`, [
    { label: 'Open as new project', fn: async () => { await saveNow(); doc = newDoc(img.width, img.height, name); doc.layers[0].cels[0] = imageArr(img); setupDoc(); closeSheet(); } },
    { label: 'Add as new layer', fn: () => structural(() => { const l = mkLayer(name, doc.frames.length); const c = new Uint32Array(doc.w * doc.h); const a = imageArr(img); for (let y = 0; y < Math.min(img.height, doc.h); y++) for (let x = 0; x < Math.min(img.width, doc.w); x++) c[y * doc.w + x] = a[y * img.width + x]; l.cels[cur.frame] = c; doc.layers.splice(cur.layer + 1, 0, l); cur.layer++; }, 'Import layer') },
    { label: 'Spritesheet → animation frames', fn: async () => {
      const guess = img.width > img.height && img.width % img.height === 0 ? img.height : 32;
      const r = await ask('Slice spritesheet', [{ key: 'w', label: 'Frame width', type: 'number', value: guess }, { key: 'h', label: 'Frame height', type: 'number', value: img.height < guess * 2 ? img.height : guess }, { key: 'ms', label: 'Frame duration (ms)', type: 'number', value: 100 }]);
      if (!r || r.w < 1 || r.h < 1) return;
      const cols = Math.floor(img.width / r.w), rows = Math.floor(img.height / r.h); if (!cols || !rows) return toast('Frame size larger than image');
      await saveNow(); doc = newDoc(r.w, r.h, name); doc.frames = []; doc.layers[0].cels = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const a = imageArr(img, r.w, r.h, x * r.w, y * r.h); if (isEmpty(a) && doc.frames.length) continue; doc.frames.push({ dur: r.ms || 100 }); doc.layers[0].cels.push(a); }
      setupDoc(); closeSheet(); toast(`${doc.frames.length} frames imported`);
    } },
    { label: 'Use as reference image', fn: () => loadRef(file) },
  ]);
}

async function importPicksel(file) {
  const files = await Formats.unzip(await file.arrayBuffer()), pj = files['project.json'];
  if (!pj) throw new Error('Not a Picksel project');
  const p = JSON.parse(new TextDecoder().decode(pj)), layers = [];
  for (const l of p.layers) {
    const cels = [];
    for (const name of l.cels) {
      if (!name || !files[name]) { cels.push(null); continue; }
      const bmp = await createImageBitmap(new Blob([files[name]], { type: 'image/png' }));
      const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.getContext('2d').drawImage(bmp, 0, 0); cels.push(canvasToArr(c));
    }
    layers.push({ id: nid(), name: l.name, visible: l.visible !== false, locked: !!l.locked, opacity: l.opacity ?? 255, cels });
  }
  await saveNow();
  doc = hydrate({ id: nid(), name: p.name || file.name.replace(/\.[^.]+$/, ''), w: p.w, h: p.h, created: Date.now(), palette: (p.palette || []).map(fromHex).filter(c => c != null), tags: p.tags || [], tile: p.tile, ref: p.ref || null, frames: p.frames, layers });
  setupDoc(); closeSheet(); toast('Project opened');
}

/* ---------------- export ---------------- */
function deliver(blob, filename) {
  const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
  const kb = blob.size < 1024 * 1024 ? (blob.size / 1024).toFixed(1) + ' KB' : (blob.size / 1048576).toFixed(2) + ' MB';
  return dialog((box, close) => {
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    box.append(h('h3', {}, 'Export ready'), h('p', {}, `${filename} · ${kb}`));
    if (blob.type.startsWith('image/')) { const u = URL.createObjectURL(blob); box.append(h('img', { src: u, style: 'max-width:100%;max-height:200px;image-rendering:pixelated;display:block;margin:0 auto 6px;background:#0e0f12;border-radius:8px' })); }
    const acts = h('div', { class: 'acts', style: 'flex-direction:column' });
    if (canShare) acts.append(h('button', { class: 'btn pri full', onclick: async () => { try { await navigator.share({ files: [file] }); close(); } catch (e) { if (e.name !== 'AbortError') toast('Share failed'); } } }, 'Share / Save to Files'));
    acts.append(h('button', { class: 'btn full' + (canShare ? '' : ' pri'), onclick: () => { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); close(); } }, 'Download'),
      h('button', { class: 'btn full', onclick: () => close() }, 'Close'));
    box.append(acts);
  });
}
const canvasBlob = c => new Promise(res => c.toBlob(res, 'image/png'));
const blobBytes = async b => new Uint8Array(await b.arrayBuffer());
function scaledCanvas(arr, s) {
  const src = arrToCanvas(arr, doc.w, doc.h); if (s === 1) return src;
  const c = document.createElement('canvas'); c.width = doc.w * s; c.height = doc.h * s; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height); return c;
}
const scaleOpts = [['1', '1× (original)'], ['2', '2×'], ['4', '4×'], ['8', '8×'], ['16', '16×']];
async function exportPNG() {
  commitFloat();
  const r = await ask('Export PNG', [{ key: 's', label: 'Scale', type: 'select', value: doc.w <= 64 ? '8' : '1', options: scaleOpts },
    { key: 'which', label: 'Frames', type: 'select', value: 'cur', options: [['cur', 'Current frame'], ...(doc.frames.length > 1 ? [['all', 'All frames (zip of PNGs)']] : [])] }], 'Export');
  if (!r) return; const s = +r.s, base = safeName(doc.name);
  if (r.which === 'all') {
    const files = []; for (let f = 0; f < doc.frames.length; f++) files.push({ name: `${base}_${String(f).padStart(3, '0')}.png`, data: await blobBytes(await canvasBlob(scaledCanvas(composite(f), s))) });
    return deliver(Formats.zip(files), base + '_frames.zip');
  }
  deliver(await canvasBlob(scaledCanvas(composite(cur.frame), s)), `${base}${s > 1 ? '@' + s + 'x' : ''}.png`);
}
function buildSheet(layout, pad) {
  const n = doc.frames.length, cols = layout === 'row' ? n : layout === 'col' ? 1 : Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
  const sw = cols * doc.w + (cols - 1) * pad, sh = rows * doc.h + (rows - 1) * pad, c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const x = c.getContext('2d'), rects = [];
  for (let f = 0; f < n; f++) { const cx = (f % cols) * (doc.w + pad), cy = Math.floor(f / cols) * (doc.h + pad); x.drawImage(arrToCanvas(composite(f), doc.w, doc.h), cx, cy); rects.push({ x: cx, y: cy, w: doc.w, h: doc.h }); }
  return { c, rects, sw, sh };
}
async function exportGodot() {
  commitFloat();
  const r = await ask('Godot SpriteFrames', [{ key: 'layout', label: 'Sheet layout', type: 'select', value: 'grid', options: [['grid', 'Grid'], ['row', 'Single row'], ['col', 'Single column']] }, { key: 'pad', label: 'Padding (px)', type: 'number', value: 0 }, { key: 'dir', label: 'Godot folder', value: S.godotDir || 'res://' }], 'Export',
    doc.tags.length ? `Tags → animations: ${doc.tags.map(t => t.name).join(', ')}` : 'Tip: add tags in the timeline (frame menu) to get named animations like idle / walk.');
  if (!r) return;
  const dir = godotDir(r.dir);
  const base = safeName(doc.name), { c, rects, sw, sh } = buildSheet(r.layout, Math.max(0, r.pad | 0)), durs = doc.frames.map(f => f.dur);
  const png = await blobBytes(await canvasBlob(c));
  const tres = Formats.godotSpriteFrames(dir + base + '.png', rects, durs, doc.tags), json = Formats.asepriteJSON(base + '.png', rects, durs, doc.tags, doc.w, doc.h, sw, sh);
  const te = new TextEncoder();
  deliver(Formats.zip([{ name: base + '.png', data: png }, { name: base + '.tres', data: te.encode(tres) }, { name: base + '.json', data: te.encode(json) }]), base + '_godot.zip');
}
function godotDir(v) { let d = (v || 'res://').trim(); if (!d.startsWith('res://')) d = 'res://' + d.replace(/^\/+/, ''); if (!d.endsWith('/')) d += '/'; S.godotDir = d; saveS(); return d.slice(6); }
async function exportTileset() {
  commitFloat();
  const rr = await ask('Godot TileSet', [{ key: 'dir', label: 'Godot folder', value: S.godotDir || 'res://' }], 'Export', `Tile size ${doc.tile.w}×${doc.tile.h} (change in Canvas & settings → Tile mode)`);
  if (!rr) return; const dir = godotDir(rr.dir);
  const tw = doc.tile.w, th = doc.tile.h, cols = Math.floor(doc.w / tw), rows = Math.floor(doc.h / th);
  if (!cols || !rows) return toast('Canvas smaller than tile size');
  const arr = composite(cur.frame), coords = [];
  for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
    let any = false; for (let y = 0; y < th && !any; y++) for (let x = 0; x < tw; x++) if (arr[(ty * th + y) * doc.w + tx * tw + x] >>> 24) { any = true; break; }
    if (any) coords.push([tx, ty]);
  }
  const base = safeName(doc.name), png = await blobBytes(await canvasBlob(arrToCanvas(arr, doc.w, doc.h)));
  deliver(Formats.zip([{ name: base + '.png', data: png }, { name: base + '_tileset.tres', data: new TextEncoder().encode(Formats.godotTileSet(dir + base + '.png', tw, th, coords)) }]), base + '_tileset.zip');
}
async function exportGIF() {
  commitFloat();
  const r = await ask('Animated GIF', [{ key: 's', label: 'Scale', type: 'select', value: String([16, 8, 4, 2, 1].find(v => v * Math.max(doc.w, doc.h) <= 512) || 1), options: scaleOpts }], 'Export');
  if (!r) return; toast('Encoding GIF…');
  await new Promise(r => setTimeout(r, 30));
  const frames = doc.frames.map((f, i) => composite(i));
  deliver(Formats.gif(frames, doc.w, doc.h, doc.frames.map(f => f.dur), +r.s), safeName(doc.name) + '.gif');
}
async function exportProject() {
  commitFloat(); const files = [], layers = [];
  for (const [li, l] of doc.layers.entries()) {
    const cels = [];
    for (let f = 0; f < doc.frames.length; f++) {
      const c = l.cels[f]; if (!c || isEmpty(c)) { cels.push(null); continue; }
      const name = `cels/${li}_${f}.png`; files.push({ name, data: await blobBytes(await canvasBlob(arrToCanvas(c, doc.w, doc.h))) }); cels.push(name);
    }
    layers.push({ name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, cels });
  }
  const proj = { format: 'picksel', version: 1, app: VERSION, name: doc.name, w: doc.w, h: doc.h, palette: doc.palette.map(c => hex(c) + hex2(A(c))), tags: doc.tags, tile: doc.tile, frames: doc.frames, layers, ref: doc.ref };
  files.unshift({ name: 'project.json', data: new TextEncoder().encode(JSON.stringify(proj, null, 1)) });
  deliver(Formats.zip(files), safeName(doc.name) + '.picksel');
}
async function exportAse() {
  commitFloat();
  if (typeof CompressionStream === 'undefined') return toast('Needs iOS 16.4+ / a newer browser');
  deliver(await Formats.writeAseprite(doc), safeName(doc.name) + '.aseprite');
}

/* ---------------- init ---------------- */
async function init() {
  buildStatic();
  try { if (S.lastProject) { const d = await DB.get(S.lastProject); if (d) { doc = hydrate(d); await loadHistory(doc.id); } } } catch (e) { console.warn(e); }
  if (!doc) { doc = newDoc(32, 32, 'My first sprite'); newHistory(); }
  setTool(S.tool);
  setupDoc(true); applyCursorMode(); previewTick();
  requestAnimationFrame(() => { fit(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__picksel = { get doc() { return doc; }, S, view, composite, setTool, undo, redo, Formats, get cur() { return cur; }, strokeBegin, strokeMove, strokeEnd, saveNow, DB, get H() { return H; }, jumpTo, activeLine, exportProject };
}
init();
})();
