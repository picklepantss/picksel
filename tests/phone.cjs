// Shared harness: Picksel on an emulated iPhone, with real touch events and real safe-area insets.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const PHONES = {
  iphone15: { w: 393, h: 852, top: 59, bottom: 34, left: 0, right: 0 },
  se: { w: 375, h: 667, top: 20, bottom: 0, left: 0, right: 0 },
  max: { w: 430, h: 932, top: 59, bottom: 34, left: 0, right: 0 },
  landscape: { w: 852, h: 393, top: 0, bottom: 21, left: 59, right: 59 },
  seLandscape: { w: 667, h: 375, top: 0, bottom: 0, left: 0, right: 0 },
};
// What Safari may do to people it protects from being recognized: whatever is read back from a canvas is up to 3 off in every color. LIES=1 node tests/run.cjs runs every test like that.
const LIES = () => {
  const off = d => { for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const n = Math.imul((d[i] | d[i + 1] << 8 | d[i + 2] << 16 | d[i + 3] << 24) ^ 0x5bd1e995, 2654435761) >>> 0, by = (1 + n % 3) * (n & 16 ? 1 : -1); for (const k of d[i] | d[i + 1] | d[i + 2] ? [0, 1, 2, 3] : [3]) d[i + k] += by; } };
  const get = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (...a) { const r = get.apply(this, a); off(r.data); return r; };
  for (const k of ['toDataURL', 'toBlob']) { const real = HTMLCanvasElement.prototype[k]; HTMLCanvasElement.prototype[k] = function (...a) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = this.width; c.height = this.height; if (c.width && c.height) { x.drawImage(this, 0, 0); x.putImageData(x.getImageData(0, 0, c.width, c.height), 0, 0); } return real.apply(c, a); }; }
};
async function phone(name = 'iphone15', { url = '', init, scale = 1 } = {}) {
  const d = PHONES[name], browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h }, hasTouch: true, isMobile: true, deviceScaleFactor: scale, acceptDownloads: true });
  await ctx.route('http://test/**', route => {
    const file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname) || '/');
    const real = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    return fs.existsSync(real) ? route.fulfill({ path: real }) : route.abort();
  });
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => { errors.push(e); console.log('PAGE ERROR', e.stack || e.message); });
  p.setDefaultTimeout(6000);
  const cd = await ctx.newCDPSession(p);
  const insets = D => cd.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: D.top, bottom: D.bottom, left: D.left, right: D.right } });
  await insets(d); if (process.env.LIES) await p.addInitScript(LIES); if (init) await p.addInitScript(init);
  await p.goto('http://test/' + url); await p.waitForTimeout(250);
  const send = (type, pts) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: q[2] ?? i, force: 1, radiusX: 8, radiusY: 8 })) });
  const wait = ms => p.waitForTimeout(ms);
  return {
    browser, ctx, p, cd, errors, send, wait,
    async rotate(to) { const D = PHONES[to]; await p.setViewportSize({ width: D.w, height: D.h }); await insets(D); await wait(350); },
    async drag(pts, { steps = 8, hold = 0, dt = 0, end = true } = {}) {
      await send('touchStart', [pts[0]]); if (hold) await wait(hold);
      for (let k = 1; k < pts.length; k++) for (let i = 1; i <= steps; i++) { const a = pts[k - 1], b = pts[k]; await send('touchMove', [[a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps]]); if (dt) await wait(dt); }
      if (end) await send('touchEnd', []);
    },
    tap: (x, y) => send('touchStart', [[x, y]]).then(() => wait(40)).then(() => send('touchEnd', [])),
    // A finger on the button of this name: scrolled into sight first, and only if nothing lies over it.
    async press(name, { after = 260 } = {}) {
      const find = () => p.evaluate(name => { for (const el of [...document.querySelectorAll('button,label,[role=button],[role=switch]')].reverse()) { if (!el.offsetParent || !(el.textContent.trim() === name || el.getAttribute('aria-label') === name || el.getAttribute('role') === 'switch' && el.firstChild.firstChild.textContent.trim() === name)) continue; for (const block of ['nearest', 'center']) { el.scrollIntoView({ block, inline: 'nearest' }); const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); if (top && (el === top || el.contains(top))) return [x, y]; } } return null; }, name);
      if (!await find()) throw new Error('There is no ' + name + ' to press'); await wait(70); const [x, y] = await find(); await send('touchStart', [[x, y]]); await wait(40); await send('touchEnd', []); await wait(after);
    },
    // Two fingers move the page until this place of the document is comfortably in view, the way a person would.
    async see(x, y) { // never by less than 26 points: two fingers that hardly move are a tap, and that is Undo
      for (let i = 0; i < 6; i++) {
        const v = await p.evaluate(([x, y]) => { const q = docToScreen({ x, y }), b = document.querySelector('#stage').getBoundingClientRect(), m = 58, go = (v, a, z) => v < a + m ? a + m - v : v > z - m ? z - m - v : 0; return { dx: go(q.x, b.left, b.right), dy: go(q.y, b.top, b.bottom), cx: b.left + b.width / 2, cy: b.top + b.height / 2, w: b.width, h: b.height }; }, [x, y]); if (Math.abs(v.dx) < 1 && Math.abs(v.dy) < 1) return;
        const far = (d, most) => d && Math.sign(d) * Math.max(26, Math.min(most, Math.abs(d) * 1.1)), dx = far(v.dx, v.w * .3), dy = far(v.dy, v.h * .3), at = k => [[v.cx - 40 + dx * (k - .5), v.cy + dy * (k - .5), 1], [v.cx + 40 + dx * (k - .5), v.cy + dy * (k - .5), 2]];
        await send('touchStart', at(0)); for (let k = 1; k <= 10; k++) { await send('touchMove', at(k / 10)); await wait(12); } await wait(90); await send('touchEnd', []); await wait(120);
      }
    },
    at: (x, y) => p.evaluate(([x, y]) => { const q = docToScreen({ x, y }); return [q.x, q.y]; }, [x, y]), // document → screen
    // The area that really answers to a finger, not the painted box.
    targets: sel => p.evaluate(sel => [...document.querySelectorAll(sel)].map(el => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null;
      const box = el.parentElement.getBoundingClientRect(); if (r.left < box.left - 4 || r.right > box.right + 4 || r.top < box.top - 8 || r.bottom > box.bottom + 8) return null; // scrolled partly out of its bar
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight) return null;
      const hit = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)); };
      if (!hit(cx, cy)) return { name: el.id || el.title || el.textContent.trim().slice(0, 20), w: 0, h: 0 };
      const run = (dx, dy) => { let n = 0; while (n < 80 && hit(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
      return { name: el.id || el.title || el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20), w: run(-1, 0) + run(1, 0) + 1, h: run(0, -1) + run(0, 1) + 1 };
    }).filter(Boolean), sel),
  };
}
// The project as it would be stored, to compare two moments: p.evaluate(ESSENCE), then essence() and differ(before, after). An empty picture and none at all are the same, and so are a game nobody has touched and none.
const ESSENCE = () => {
  const plain = v => ArrayBuffer.isView(v) ? Formats.crc32(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) + ':' + v.length : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, plain(x)])) : v;
  window.essence = () => {
    gameOf(); soundsOf(); songsOf(); const d = serialize(); d.active = null; delete d.updated;
    for (const a of d.assets) { for (const l of a.layers) l.cels = l.cels.map(c => c && !isEmpty(c) ? c : null); if (a.objects && !a.objects.length) delete a.objects; if (!Object.keys(a.tileProps || {}).length) delete a.tileProps; if (!(a.terrains || []).length) delete a.terrains; }
    return plain(d);
  };
  const brief = v => (JSON.stringify(v ?? null) || '').slice(0, 80);
  window.differ = (x, y, at = '', out = []) => { if (out.length > 4) return out; if (x && y && typeof x === 'object' && typeof y === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) differ(x[k], y[k], at + '.' + k, out); else if (x !== y) out.push(`${at}: ${brief(x)} ≠ ${brief(y)}`); return out; };
};
module.exports = { phone, PHONES, ROOT, ESSENCE, LIES };
