// Picksel by script: the app itself without a finger. What happens in here is what the app does, with its own code and its own files.
//   const { picksel } = require('./tools/picksel.cjs');
//   const P = await picksel('games/street.picksel');   // or picksel() for an empty project
//   await P.run(() => { … });                          // code inside the app; every function of js/ is there
//   await P.look('Pickup', 'out.png', { zoom: 4 });    // a picture to look at
//   const G = await P.play();                          // play it; time stands still between calls
//   await G.walk([{ x: 30 }, { x: 42, y: 13, use: 1 }]); console.log(await G.talk()); await G.shot('now.png');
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
    /* Plays on the screen of the phone. room: its name, or nothing for the whole game from the start. Nothing moves until a call says so.
       walk: places to go to one after another, in tiles, y where the feet stand, use: talk or open there. It jumps over what is in the way. */
    async play(room) {
      await p.evaluate(fs.readFileSync(path.join(ROOT, 'tests', 'bot.js'), 'utf8')); await p.evaluate(r => playFrom(r), room || ''); const G = {
        run: (fn, arg) => p.evaluate(fn, arg), state: () => p.evaluate(() => playState()), hold: (keys, frames = 1) => p.evaluate(([k, n]) => playHold(k, n), [keys, frames]), walk: (plan, o = {}) => p.evaluate(([plan, o]) => playWalk(plan, o), [plan, o]), talk: () => p.evaluate(() => playTalk()), pick: n => p.evaluate(n => { playHold({ pick: n }, 1); playHold('', 4); return playState(); }, n),
        async shot(out) { await p.waitForTimeout(260); return p.screenshot({ path: out }); }, close: () => p.evaluate(() => closePlay()) }; return G;
    },
    // What the game check finds: can it be won, is anything broken or out of reach
    check: () => p.evaluate(async () => { startCheck(); for (let i = 0; i < 1200 && !checked.done; i++) await new Promise(f => setTimeout(f, 50)); if (checked.err) return { error: checked.err }; const n = gameNotes(checked); return { late: checked.late, ends: n.ends.map(e => (e.ok ? 'yes: ' : 'NO: ') + e.text + (e.why ? ' — ' + e.why : '')), notes: n.notes.map(n => n.text + ' · ' + n.sub) }; }),
    close: () => browser.close(),
  };
  await p.evaluate(playTools); await p.evaluate(() => { window.bytesText = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); }; });
  if (file) await P.open(file); return P;
}
function playTools() { // runs in the app: the hands that play for a script
  const real = () => { const w = run.api.world; if (!w.real) { w.real = w.step; w.step = () => {}; } return w; }, names = { right: 'r', left: 'l', up: 'u', down: 'd', jump: 'a', use: 'b' }, keys = k => typeof k === 'string' ? Object.fromEntries(k.split(/[ +]+/).filter(Boolean).map(n => [names[n] || n, 1])) : k || {};
  window.playFrom = async room => { closePlay(); if (room) { const a = project.assets.find(a => a.kind === 'map' && (a.name === room || a.id === room)); if (!a) throw new Error('There is no room called ' + room); switchAsset(a.id); await openPlay('room'); } else await openPlay('start'); if (!run) throw new Error('This cannot be played yet'); if (run.api.mode === 'title') run.api.restart(); run.api.sound.set('sfx', false); run.api.sound.set('music', false); real(); };
  window.playHold = (k, n) => { const w = real(), I = keys(k); for (let i = 0; i < n; i++) w.real(I); };
  window.playState = () => { const w = real(), h = w.hero, T = w.R.tw, s = w.say; return { room: w.R.name, x: h && +((h.x + h.w / 2) / T).toFixed(1), y: h && +((h.y + h.h) / T).toFixed(1), hearts: w.hearts, time: Math.round(w.time / 60), end: w.end ? w.state : '', vars: Object.fromEntries((run.pack.vars || []).map((v, i) => [v.name, w.vars[i]]).filter(v => v[1])), near: w.near ? w.label(w.near) : '', says: s ? [s.name, s.pages.join('\n\n'), ...(s.opts || []).map(o => o.t + (o.v >= 0 ? ` (${o.n || 1} ${run.pack.vars[o.v].name}${w.pays(o) ? '' : ', not enough'})` : ''))] : null }; };
  window.playWalk = (plan, o) => { const w = real(), r = playThrough(run.pack, plan, { max: 60 * 60, ...o, world: w, move: w.real }); return { ...playState(), steps: r.step + '/' + plan.length, hits: r.hits, notes: r.notes }; };
  window.playTalk = () => { const w = real(), said = []; let n = 0; while (w.say && n++ < 9000) { const s = w.say, last = s.p >= s.pages.length - 1, full = s.n >= s.pages[s.p].length; if (last && full) { said.push([s.name, s.pages.join('\n\n'), ...(s.opts || []).map(o => o.t)]); if (s.opts) break; } if (full) { for (let i = 0; i < 10; i++) w.real({}); w.real({ b: 1 }); w.real({}); for (let i = 0; i < 40 && !w.say; i++) w.real({}); } else w.real({}); } return said; };
}
async function lookAt([name, o]) { // runs in the app
  const a = typeof name === 'object' && name ? name : project.assets.find(q => q.name === name || q.id === name) || doc, n = a.frames.length, all = o.sheet ? [...Array(n).keys()] : [o.frame || 0], per = o.per || Math.min(all.length, 8), gap = o.sheet ? 2 : 0;
  const shot = f => composite(f, { float: false }, a), W = all.length > 1 ? per * (a.w + gap) + gap : a.w, H = all.length > 1 ? Math.ceil(all.length / per) * (a.h + gap) + gap : a.h, px = new Uint32Array(W * H), back = o.back ? fromHex(o.back) : 0;
  if (back) px.fill(back); all.forEach((f, i) => { const s = shot(f), x0 = all.length > 1 ? gap + i % per * (a.w + gap) : 0, y0 = all.length > 1 ? gap + Math.floor(i / per) * (a.h + gap) : 0; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const c = s[y * a.w + x]; if (c >>> 24) px[(y0 + y) * W + x0 + x] = c >>> 24 === 255 || !back ? c : (() => { const q = new Uint32Array([back]); blendPx(q, 0, c, 255, 'normal'); return q[0]; })(); } });
  const [cx, cy, cw, ch] = o.crop || [0, 0, W, H], cut = o.crop ? cutOut(px, W, cx, cy, cw, ch) : px; return bytesText(await Formats.png(cut, cw, ch, o.zoom || 1));
}
module.exports = { picksel, ROOT };
