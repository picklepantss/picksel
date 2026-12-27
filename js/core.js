'use strict';
/* Picksel — Core: utilities, constants, icons, settings, document model, compositing. Files share one global scope; load order is set in index.html. */
const VERSION = '2.2.0';
const WHATS_NEW = 'Make whole games: rooms, people, enemies, rules, animations, sounds and music. Water to swim in, houses with doors, words as pixels. Tap play, pause, tap what you want to change and go on. Send the game as a link.';
const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  if ((tag === 'textarea' || tag === 'input' && e.type === 'text') && !e.dir) e.dir = 'auto'; // Arabic is typed from the right
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
// A name next to numbers and other words: one that is read from the right would otherwise pull them along.
const alone = s => /[\u0590-\u08ff]/.test(s) ? '\u2068' + s + '\u2069' : s;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const now = () => performance.now();
// What is dragged keeps its touches to itself. Saying so in the stylesheet is not enough: after a fast flick, some browsers would swallow the next tap.
const ownTouch = (el, when) => { el.addEventListener('touchmove', e => { if (e.cancelable && (!when || when())) e.preventDefault(); }, { passive: false }); return el; };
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
  pose: '<circle cx="12" cy="4.5" r="2.2"/><path d="M12 8v6M12 9.5L6.5 7M12 9.5l5.5 3M12 14l-4 7M12 14l5 6"/>',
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
  curve: '<path d="M4 19C6 6 18 6 20 19"/><circle cx="4" cy="19" r="1.8" fill="currentColor"/><circle cx="20" cy="19" r="1.8" fill="currentColor"/><path d="M4 19L8 8M20 19l-4-11" stroke-dasharray="1.5 2" opacity=".7"/>',
  gradient: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7.5 7.5h0M7.5 11h0M7.5 14.5h0M11 9h0M11 13h0M14.5 11h0" stroke-width="3"/>',
  spray: '<path d="M7 11h6v9H7z"/><path d="M9 11V8h2v3"/><path d="M15.5 6.5h0M18 4.5h0M18 8.5h0M20.5 6.5h0M16 10.5h0" stroke-width="2.6"/>',
  objects: '<path d="M4 20h16"/><rect x="6" y="9" width="7" height="11" rx="1"/><path d="M15 20v-7l3-3 3 3v7" fill="currentColor" stroke="none" opacity=".8"/><path d="M9.5 9V5"/>',
  tiles: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1"/><rect x="13" y="13" width="7.5" height="7.5" rx="1" fill="currentColor"/>',
  text: '<path d="M5 8V5h14v3M12 5v14M9 19h6"/>',
  zoom: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M10.5 8v5M8 10.5h5"/>',
  cursor: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
};
const I = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;

const TOOLS = [
  ['pencil', 'Pencil', 'b'], ['eraser', 'Eraser', 'e'], ['dither', 'Dither brush', 'd'], ['shade', 'Shade (palette ramp)', 's'],
  ['fill', 'Fill', 'g'], ['line', 'Line', 'l'], ['rect', 'Rectangle', 'u'], ['ellipse', 'Ellipse', 'o'],
  ['picker', 'Eyedropper', 'i'], ['select', 'Select', 'm'], ['move', 'Move', 'v'], ['tiles', 'Tiles (rooms)', 't'], ['objects', 'Objects (rooms)', 'k'], ['spray', 'Spray', 'a'], ['gradient', 'Gradient', 'j'], ['text', 'Text', 'w'],
];
const BRUSH_TOOLS = ['pencil', 'eraser', 'dither', 'shade'];
const SHAPE_TOOLS = ['line', 'rect', 'ellipse'];

/* ---------------- settings ---------------- */
const S = Object.assign({
  tool: 'pencil', size: 1, round: false, pp: true, mirrorX: false, mirrorY: false, filled: false, contiguous: true,
  dither: 50, shadeDir: -1, selMode: 'rect', selAdd: false, selLess: false, fg: pack(24, 20, 37), bg: 0xFFFFFFFF,
  onion: true, onionN: 1, grid: true, tileGrid: false, preview: false,
  cursorMode: false, penOnly: 'auto', penSeen: false, longPress: true, autoPan: true, showTimeline: false,
  recent: [], lastProject: null, smooth: 0, pressure: true, gradMode: 'dither', nav: 'auto', snap: true, objGrid: false, objSrc: null, sprayDensity: 1, groupSel: {}, tileMode: 'paint', tileIdx: 0, paintTiles: true, showColl: false, showReach: false, reachBare: false, loupe: true, brushes: [], brush: null, brushColor: true, hand: 'right',
}, (() => { try { return JSON.parse(localStorage.getItem('picksel.settings') || '{}'); } catch { return {}; } })());
// Tools and switches that are gone: what a phone still remembers of them must not stay switched on.
for (const k of ['wrap', 'tiled', 'chain', 'smartSnap', 'lint', 'toolUse', 'pickLayer', 'isolate']) delete S[k];
if (S.selMode === 'poly') S.selMode = 'lasso'; if (S.gradMode === 'smooth') S.gradMode = 'dither'; if (S.nav === 'on') S.nav = 'auto';
let saveSTimer = 0;
function flushSettings() {
  clearTimeout(saveSTimer);
  try { localStorage.setItem('picksel.settings', JSON.stringify(S)); } catch {}
}
const saveS = () => { clearTimeout(saveSTimer); saveSTimer = setTimeout(flushSettings, 300); };
window.addEventListener('pagehide', flushSettings);

/* ---------------- document ---------------- */
let uidN = 1;
const nid = () => Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 5);
const mkLayer = (name, nF) => ({ id: nid(), name, visible: true, locked: false, opacity: 255, cels: new Array(nF).fill(null) });
/* A project holds many assets (sprites, tilesets) that share ONE palette.
   `doc` is always the active asset; asset.palette is a live view of project.palette. */
let project = null;
function bindPalette(a) {
  if (Object.prototype.hasOwnProperty.call(a, 'palette')) delete a.palette;
  Object.defineProperty(a, 'palette', { get() { return project.palette; }, set(v) { project.palette = v; }, enumerable: false, configurable: true });
  return a;
}
const mkAsset = (w, hgt, name, kind = 'sprite') => bindPalette({ id: nid(), name: name || 'Sprite', kind, w, h: hgt, layers: [mkLayer('Layer 1', 1)], frames: [{ dur: 100 }], tags: [], tile: { w: 16, h: 16 }, ref: null });
function newDoc(w, hgt, name, palette) { // new project with one asset; returns the asset
  const a = mkAsset(w, hgt, name || 'Untitled');
  const pal = palette || DEFAULT_PAL();
  project = { id: nid(), name: name || 'Untitled', palette: pal, rampStarts: defaultRampsFor(pal), moods: [], activeMood: null, assets: [a], active: a.id, created: Date.now() };
  return a;
}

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
function blendPx(dst, i, s, op, mode) {
  let sa = s >>> 24; if (!sa) return;
  if (mode && mode !== 'normal') s = blendColor(dst[i], s, mode);
  if (op !== 255) { sa = (sa * op / 255) | 0; if (!sa) return; }
  const d = dst[i], da = d >>> 24;
  if (sa === 255 || !da) { dst[i] = ((s & 0xFFFFFF) | (sa << 24)) >>> 0; return; }
  const sf = sa / 255, df = (da / 255) * (1 - sf), oa = sf + df;
  dst[i] = pack(((R(s) * sf + R(d) * df) / oa) | 0, ((G(s) * sf + G(d) * df) / oa) | 0, ((B(s) * sf + B(d) * df) / oa) | 0, Math.round(oa * 255));
}
function composite(f, opt = {}, a = doc) {
  const W = a.w, H = a.h, from = opt.from ?? 0, to = opt.to ?? a.layers.length - 1, out = a.kind === 'map' && from === 0 ? roomArr(a) : new Uint32Array(W * H);
  a.layers.forEach((l, li) => {
    if (!l.visible || li < from || li > to) return;
    const c = l.cels[f], op = l.opacity;
    if (c) for (let i = 0; i < c.length; i++) if (c[i] >>> 24) blendPx(out, i, c[i], op, l.blend);
    if (float && a === doc && opt.float !== false && float.lid === l.id && float.frame === f) {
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
// Draws boxes and stamps like the pen of a canvas, but straight into pixels. What is read back from a canvas is not always the color that was drawn: see Formats.png.
function pixelPen(w, hh) {
  const px = new Uint32Array(w * hh); let ink = 0; const box = (x, y, a, b, c) => { const l = Math.max(0, x), r = Math.min(w, x + a); if (r > l) for (let j = Math.max(0, y); j < Math.min(hh, y + b); j++) px.fill(c, j * w + l, j * w + r); };
  return { px, save() {}, restore() {}, set fillStyle(c) { ink = fromHex(c); }, fillRect: (x, y, a, b) => box(x, y, a, b, ink), clearRect: (x, y, a, b) => box(x, y, a, b, 0),
    stamp(s, sw, sh, x, y) { for (let j = Math.max(0, -y); j < sh && y + j < hh; j++) for (let i = Math.max(0, -x); i < sw && x + i < w; i++) { const c = s[j * sw + i]; if (c >>> 24) px[(y + j) * w + x + i] = c; } } };
}
function canvasToArr(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  return new Uint32Array(d.buffer.slice(0));
}

