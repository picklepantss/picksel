// Picksel by script: the app itself without a finger. What happens in here is what the app does, with its own code and its own files. GAMES.md says how a game is made with it.
//   node tools/picksel.cjs catalog                                   what there is to build with
//   node tools/picksel.cjs tell street.picksel                       a project in words
//   node tools/picksel.cjs look street.picksel Night night.png 2     a picture of a thing or a room, here twice as large
//   node tools/picksel.cjs check street.picksel                      can it be won, is anything broken
//   node tools/picksel.cjs run street.picksel cats.cjs --note "Two cats on the wall" [--out answer.picksel]
//                                                                    module.exports = async P => { … }; then writes what is to go back to the phone
//   node tools/picksel.cjs fetch documents.txt …                     the shared projects in documents that were downloaded, put into work/shared
//   node tools/picksel.cjs give street.picksel [work/give]           a new project for the shared place, as documents
// Where a file can stand, work/shared can too (with --project and a name, if there are several). Then the answer is documents as well: work/answer.
// In a script:
//   const { picksel } = require('./tools/picksel.cjs');
//   const P = await picksel('games/street.picksel');   // or picksel() for an empty project
//   await P.run(() => { … });                          // code inside the app; every function of js/ is there
//   await P.look('Pickup', 'out.png', { zoom: 4 });    // a picture to look at; ruler: 20 writes the places on it
//   await P.picture('photo.png', { as: 'room', name: 'Street', floor: 270 }); // a picture of any kind as pixels, and a room of it
//   await P.lift('Street', [[40, 180], [90, 170], [95, 260], [38, 262]], { name: 'Cat', test: 'cat.png' }); // what is in this loop as a thing of its own
//   const G = await P.play();                          // play it; time stands still between calls
//   await G.walk([{ x: 30 }, { x: 42, y: 13, use: 1 }]); console.log(await G.talk()); await G.shot('now.png');
//   await P.save('games/street.picksel'); await P.close();
const fs = require('node:fs'), path = require('node:path'), ROOT = path.resolve(__dirname, '..'), WORK = process.env.PICKSEL_WORK || path.join(ROOT, 'work');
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
    from: null, // where it came from: { file } or { dir, pid, rev, at, waiting: notes of what the phone has not taken in yet }
    // Opens it as the same project, not as a copy: whatever is changed here can go back to where it came from.
    async open(f, pid) {
      if (fs.statSync(f).isDirectory()) {
        const { docs, heads } = readDocs(f); if (!heads.length) throw new Error('There is no shared project in ' + f); const own = pid ? heads.find(q => q.id === pid || q.name === pid) : heads.length === 1 && heads[0]; if (!own) throw new Error('Which one? --project ' + heads.map(q => `${q.id} (${q.name})`).join(' or '));
        if (own.missing.length) throw new Error(`${own.missing.length} documents of ${own.name} are missing: list projects/${own.id}/things again, to its end`); P.from = { dir: f, pid: own.id, ...await p.evaluate(([d, pid]) => Shared.visit(d, pid), [docs, own.id]) };
      } else { await p.evaluate(openFile, [fs.readFileSync(f).toString('base64'), path.basename(f).replace(/\.[^.]+$/, '')]); P.from = { file: f }; }
      await p.evaluate(async file => { closeSheet(); window.before_ = file ? window.before_ : structuredClone(serialize()); await saveNow(); }, !P.from.dir); return P;
    },
    async save(f) { return write(f, await p.evaluate(async () => { commitFloat(); return bytesText(new Uint8Array(await (await packProject(serialize(), 1)).arrayBuffer())); })); },
    // What has been changed since it was opened: [name, what]
    changes: () => p.evaluate(() => { const v = Merge.diff(before_, serialize()), was = new Map(v.was.assets), have = new Map(before_.assets.map(a => [a.id, a])); return [...Object.keys(v.now.parts).map(k => [k, 'changed']), ...v.now.assets.filter(([id, a]) => !(have.has(id) && a && Merge.sum(have.get(id)) === Merge.sum(a))).map(([id, a]) => [(a || was.get(id)).name, !a ? 'gone' : have.has(id) ? 'changed' : 'new'])]; }),
    // What goes back to the phone. From a file: a file, which holds the whole project and what is different in it. From the shared place: documents, to be written there.
    async answer(out, note = '') {
      if (P.from && P.from.dir) return writeDocs(out, await p.evaluate(note => { commitFloat(); return Shared.changeDocs(project.id, before_, serialize(), note); }, note));
      return write(out, await p.evaluate(async note => { commitFloat(); return bytesText(new Uint8Array(await (await packAnswer(before_, note)).arrayBuffer())); }, note));
    },
    // A project that the shared place does not have yet: all of it as documents. The last one is the line that points to the others and has to be written last.
    give: out => p.evaluate(async () => { commitFloat(); const d = serialize(); delete d.pending; delete d.with; const { next, out } = await Shared.build(d, null, 'claude', new Map()); return [...out, ['projects/' + d.id, next]]; }).then(l => writeDocs(out, l)),
    // A picture of a thing or a room: { zoom, frame, crop: [x, y, w, h], sheet: true for every frame, per: frames in a row, back: '#6f9fdc', ruler: 20 for a line every 20 pixels with its number }
    async look(name, out, o = {}) { const b = await p.evaluate(lookAt, [name, o]); fs.writeFileSync(out, Buffer.from(b, 'base64')); return out; },
    /* A picture from a file (PNG, JPG, WebP, GIF) becomes pixels. size: how many of its pixels make one (nothing: its own grid if it has one, else so that about 300 fit into its height), colors: 64 or how many, 0 as they are, mine: in the palette of the project.
       as: 'sprite', or 'room' with name, floor (where the feet stand), x (where the player begins), view: 'side' or 'top'. Without as nothing is added: look at it first with out: 'file.png' and zoom. → { size, grid, w, h, colors, name } */
    async picture(f, o = {}) { const r = await p.evaluate(pictureIn, [fs.readFileSync(f).toString('base64'), path.basename(f), { ...o, png: !!o.out }]); if (o.out) fs.writeFileSync(o.out, Buffer.from(r.png, 'base64')); delete r.png; return r; },
    /* Takes what is inside a loop out of a room or a drawing. loop: places in its pixels, roughly around it; its outline is found (outline: false takes the loop as it is). It becomes a sprite and stands where it was, and the gap behind it closes.
       name: how it is called, keep: false throws it away, test: 'file.png' only shows what would come out. What stands in front first. → { name, id, x, y, w, h, outline } */
    async lift(where, loop, o = {}) { const r = await p.evaluate(liftIn, [where, loop, { ...o, test: !!o.test }]); if (o.test) fs.writeFileSync(o.test, Buffer.from(r.png, 'base64')); delete r.png; return r; },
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
  const [cx, cy, cw, ch] = o.crop || [0, 0, W, H], cut = o.crop ? cutOut(px, W, cx, cy, cw, ch) : px, z = o.zoom || 1; if (!o.ruler) return bytesText(await Formats.png(cut, cw, ch, z));
  const m = 26, c = document.createElement('canvas'); c.width = cw * z + m; c.height = ch * z + m; const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; g.drawImage(arrToCanvas(cut, cw, ch), m, m, cw * z, ch * z); g.font = '11px sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = '#fff6'; g.lineWidth = 1; // the places are written at the top and at the left
  for (let x = Math.ceil(cx / o.ruler) * o.ruler; x < cx + cw; x += o.ruler) { const X = m + (x - cx) * z + .5; g.fillText(x, X + 2, 16); g.beginPath(); g.moveTo(X, 6); g.lineTo(X, c.height); g.stroke(); } for (let y = Math.ceil(cy / o.ruler) * o.ruler; y < cy + ch; y += o.ruler) { const Y = m + (y - cy) * z + .5; g.fillText(y, 1, Y + 11); g.beginPath(); g.moveTo(0, Y); g.lineTo(c.width, Y); g.stroke(); } return c.toDataURL().split(',')[1];
}
async function pictureIn([b64, file, o]) { // runs in the app
  const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], file), pic = await readPicture(f, PIC_MOST, true), src = pic.frames.length ? { px: pic.frames[0].px, w: pic.w, h: pic.h } : await smallerPicture(f), st = startPicture(src, { name: o.name || picName(file) });
  if (o.size) st.size = o.size; if (o.colors !== undefined) st.n = o.colors; if (o.mine) st.mine = true; const q = madePicture(st), r = { size: st.size, grid: st.grid ? st.grid.size : null, w: q.w, h: q.h, colors: q.cols.length || 'many', name: null };
  if (o.png) r.png = bytesText(await Formats.png(q.px, q.w, q.h, o.zoom || 1)); if (o.view) st.view = o.view; if (o.as === 'room') { st.floor = o.floor || Math.round(q.h * .86); st.x = o.x ?? Math.round(q.w * .3); r.name = (await makePictureRoom(st)).name; }
  if (o.as === 'sprite') { const a = mkAsset(q.w, q.h, freeName(st.name)); a.layers[0].cels[0] = q.px.slice(); bringIn(a, q.cols); r.name = a.name; } return r;
}
async function liftIn([where, loop, o]) { // runs in the app
  const a = project.assets.find(q => q.name === where || q.id === where); if (!a) throw new Error('There is nothing called ' + where); if (doc !== a) switchAsset(a.id); commitFloat(); const rough = polyMask(loop), found = o.outline === false ? null : findThing(rough); setSel(found || rough); if (!sel) throw new Error('There is nothing in this loop');
  const { x0, y0, x1, y1, mask } = sel, w = x1 - x0 + 1, hh = y1 - y0 + 1, r = { name: null, x: x0, y: y0, w, h: hh, outline: !!found };
  if (o.test) { const s = composite(cur.frame, { float: false }), px = new Uint32Array(w * hh); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = (y0 + y) * a.w + x0 + x; px[y * w + x] = mask[i] ? s[i] : 0xffff00ff; } sel = null; r.png = bytesText(await Formats.png(px, w, hh, o.zoom || 4)); return r; }
  const T = liftNow(o.keep !== false); if (!T) { if (o.keep !== false) throw new Error($('toast').textContent); return r; } if (o.name) assetEdit(T, t => { t.name = freeName(o.name); }, 'Rename'); const it = (doc.objects || []).find(q => q.src === T.id); return { ...r, name: T.name, id: it ? it.id : null, x: it ? it.x : x0, y: it ? it.y : y0, w: T.w, h: T.h };
}
async function openFile([b64, name]) { // runs in the app: the file is opened as what it is, every id stays
  const files = await Formats.unzip(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); if (!files['project.json']) throw Error('This is not a Picksel project'); const p = JSON.parse(new TextDecoder().decode(files['project.json'])), whole = p.id && (p.assets || []).every(a => a.id && a.layers.every(l => l.id));
  const d = await readPicksel(files, name, true); if (!whole) d.id = nid(); delete d.updated; delete d.print; doc = hydrate(d); setupDoc(); if (!whole) console.log('This file was written by an older version, so the phone will open the answer as a project of its own'); // nothing in it can be told apart for certain
  const c = files['changes.bin'] && await Merge.unpack(files['changes.bin']), now_ = structuredClone(serialize()); window.before_ = c && c.p === d.id ? Merge.whole(c.was, now_) : now_; // an answer that is gone on with: what it had changed belongs to the next one too
}

/* ---------- files and documents ---------- */
function write(f, b64) { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, 'base64')); return fs.statSync(f).size; }
// One JSON file for each document, and a list of them: [{ op: 'set', path, file_path }]
function writeDocs(dir, docs) {
  fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (/^\d{3}\.json$|^list\.json$/.test(f)) fs.unlinkSync(path.join(dir, f)); let size = 0;
  const list = docs.map(([p, v], i) => { const f = path.resolve(dir, String(i).padStart(3, '0') + '.json'), s = JSON.stringify(v); fs.writeFileSync(f, s); size += s.length; return { op: 'set', path: p, file_path: f, size: s.length }; }); fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify(list, null, 1)); return { list, size };
}
// Documents as they were downloaded: one JSON object a line, { id, data }. What each one is can be seen from what is in it. → { docs: [[path, data]…], heads: [{ id, name, at, by, things, missing: [what it points to and is not there] }] }
function readDocs(dir) {
  const lines = fs.readdirSync(dir).sort().flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n')).filter(l => l.trimStart().startsWith('{')).map(l => JSON.parse(l)).filter(q => q.id && q.data), docs = [], parts = new Map(lines.filter(q => q.data.s && !q.data.p).map(q => [q.id, q.data])), heads = [];
  for (const { id, data } of lines) { if (data.s && data.p) docs.push(['changes/' + id, data]); if (!data.things) continue; const need = [...new Map(Object.values(data.things).map(q => [q[1], q[2]]))].flatMap(([n, k]) => Array.from({ length: k }, (_, i) => n + '.' + i)); docs.push(['projects/' + id, data], ...need.filter(n => parts.has(n)).map(n => [`projects/${id}/things/${n}`, parts.get(n)])); heads.push({ id, name: data.name, at: data.at, by: data.by, things: data.order.length, missing: need.filter(n => !parts.has(n)) }); }
  return { docs, heads };
}

/* ---------- from the command line ---------- */
async function main([what, ...rest]) {
  const o = {}, a = []; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[++i]; else a.push(rest[i]); const file = what === 'catalog' ? null : a.shift(), size = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1000) + ' KB';
  if (!['catalog', 'tell', 'look', 'check', 'run', 'give', 'fetch'].includes(what) || what !== 'catalog' && !file) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 10).map(l => l.slice(3)).join('\n')); process.exitCode = 1; return; }
  if (what === 'fetch') {
    const all = [file, ...a].map(f => [path.basename(f), fs.readFileSync(f)]), dir = path.join(WORK, 'shared'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); for (const [n, b] of all) fs.writeFileSync(path.join(dir, n), b);
    const { heads, docs } = readDocs(dir); for (const q of heads) console.log(`${q.name} (${q.id}): ${q.things} things, ${q.by === 'claude' ? 'as Claude gave it' : 'from the phone'} ${new Date(q.at).toISOString().slice(0, 16).replace('T', ' ')} UTC${q.missing.length ? `, ${q.missing.length} documents not here: list projects/${q.id}/things, to its end` : ''}`); if (!heads.length) console.log('There is no shared project in it'); const left = docs.filter(([p]) => p.startsWith('changes/')).length; if (left) console.log(left + ' documents of changes that may still wait for the phone'); return;
  }
  const P = await picksel(); try {
    if (file) await P.open(file, o.project); const f = P.from; if (f && f.dir) console.log(`As it was on the phone ${new Date(f.at).toISOString().slice(0, 16).replace('T', ' ')} UTC${f.waiting.length ? ', and not taken in there yet: ' + f.waiting.join(' · ') : ''}`);
    if (what === 'catalog') console.log(await P.run(() => Plan.catalog())); if (what === 'tell') console.log(await P.run(() => Plan.tell()));
    if (what === 'look') { const out = a[1] || path.join(WORK, a[0] + '.png'); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); console.log(await P.look(a[0], out, { zoom: +a[2] || 1, sheet: !!o.sheet })); }
    if (what === 'check') { const c = await P.check(); console.log([...c.error ? [c.error] : [], ...c.ends || [], ...c.notes || []].join('\n') || 'Nothing to say'); }
    if (what === 'give') { const r = await P.give(a[0] || path.join(WORK, 'give')); console.log(`${r.list.length} documents, ${size(r.size)}: ${path.join(path.dirname(r.list[0].file_path), 'list.json')}`); }
    if (what === 'run') {
      await require(path.resolve(a[0]))(P, a.slice(1)); const l = await P.changes(); console.log(l.length ? 'Changed: ' + l.map(([n, how]) => `${n} (${how})`).join(', ') : 'Nothing was changed'); if (P.errors.length) { console.log('Not written: there were errors in the app'); process.exitCode = 1; } else if (l.length) {
        const r = await P.answer(o.out || path.join(WORK, f.dir ? 'answer' : path.basename(file)), o.note || ''); console.log(f.dir ? r.list.map(q => `${q.path} ${q.file_path} ${size(q.size)}`).join('\n') : `${path.resolve(o.out || path.join(WORK, path.basename(file)))} ${size(r)}`); }
    }
  } finally { await P.close(); }
}
module.exports = { picksel, readDocs, writeDocs, ROOT };
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e.message || e); process.exitCode = 1; });
