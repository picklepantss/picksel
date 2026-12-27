// Picksel by script: the app itself without a finger. What happens in here is what the app does, with its own code and its own files.
//   const { picksel } = require('./tools/picksel.cjs');
//   const P = await picksel('games/street.picksel');   // or picksel() for an empty project
//   await P.run(() => { … });                          // code inside the app; every function of js/ is there
//   await P.look('Pickup', 'out.png', { zoom: 4 });    // a picture to look at
//   await P.save('games/street.picksel'); await P.close();
const fs = require('node:fs'), path = require('node:path'), ROOT = path.resolve(__dirname, '..');
let chromium; for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) try { ({ chromium } = require(m)); break; } catch {}

async function picksel(file, { w = 393, h = 852, scale = 1, touch = true, top = 0, bottom = 0, left = 0, right = 0 } = {}) {
  if (!chromium) throw new Error('This needs Playwright and its browser'); const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: scale, acceptDownloads: true });
  await ctx.route('http://picksel/**', r => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)), q = fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, 'index.html') : f; return fs.existsSync(q) ? r.fulfill({ path: q }) : r.abort(); });
  const p = await ctx.newPage(), errors = []; p.on('pageerror', e => { errors.push(e); console.log('ERROR IN THE APP', e.stack || e.message); }); p.on('console', m => { if (m.type() === 'log') console.log('·', m.text()); });
  if (top || bottom || left || right) await (await ctx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left, right } });
  await p.goto('http://picksel/'); await p.waitForFunction(() => typeof doc !== 'undefined' && !!doc); await p.evaluate(() => { closeSheet(); });
  const P = {
    page: p, browser, errors, run: (fn, arg) => p.evaluate(fn, arg), wait: ms => p.waitForTimeout(ms),
    async open(f) { const b = fs.readFileSync(f).toString('base64'); await p.evaluate(async ([b, n]) => { await importPicksel(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], n)); closeSheet(); }, [b, path.basename(f)]); return P; },
    async save(f) { const b = await p.evaluate(async () => { const blob = await packProject(serialize(), 1); return bytesText(new Uint8Array(await blob.arrayBuffer())); }); fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, Buffer.from(b, 'base64')); return fs.statSync(f).size; },
    // A picture of a thing or a room: { zoom, frame, crop: [x, y, w, h], sheet: true for every frame, per: frames in a row, back: '#6f9fdc' }
    async look(name, out, o = {}) { const b = await p.evaluate(lookAt, [name, o]); fs.writeFileSync(out, Buffer.from(b, 'base64')); return out; },
    shot: (out, o = {}) => p.screenshot({ path: out, ...o }),
    close: () => browser.close(),
  };
  await p.evaluate(() => { window.bytesText = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); }; });
  if (file) await P.open(file); return P;
}
async function lookAt([name, o]) { // runs in the app
  const a = typeof name === 'object' && name ? name : project.assets.find(q => q.name === name || q.id === name) || doc, n = a.frames.length, all = o.sheet ? [...Array(n).keys()] : [o.frame || 0], per = o.per || Math.min(all.length, 8), gap = o.sheet ? 2 : 0;
  const shot = f => composite(f, { float: false }, a), W = all.length > 1 ? per * (a.w + gap) + gap : a.w, H = all.length > 1 ? Math.ceil(all.length / per) * (a.h + gap) + gap : a.h, px = new Uint32Array(W * H), back = o.back ? fromHex(o.back) : 0;
  if (back) px.fill(back); all.forEach((f, i) => { const s = shot(f), x0 = all.length > 1 ? gap + i % per * (a.w + gap) : 0, y0 = all.length > 1 ? gap + Math.floor(i / per) * (a.h + gap) : 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const c = s[y * a.w + x]; if (c >>> 24) px[(y0 + y) * W + x0 + x] = c >>> 24 === 255 || !back ? c : (() => { const q = new Uint32Array([back]); blendPx(q, 0, c, 255, 'normal'); return q[0]; })(); } });
  const [cx, cy, cw, ch] = o.crop || [0, 0, W, H], cut = o.crop ? cutOut(px, W, cx, cy, cw, ch) : px; return bytesText(await Formats.png(cut, cw, ch, o.zoom || 1));
}
module.exports = { picksel, ROOT };
