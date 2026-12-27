// The app opens without a network, on a hanging one, and through a broken update; a good update arrives whole. Run: node tests/offline.cjs
const http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright'), { ROOT } = require('./phone.cjs');

// What the worker keeps is what the pages load, and the three version numbers agree.
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), worker = read('sw.js'), kept = new Function(worker.slice(worker.indexOf('const VERSION'), worker.indexOf('self.addEventListener')) + 'return { VERSION, FILES }')();
const loads = f => [...read(f).matchAll(/(?:src|href)="([^":#]+)"/g)].map(m => m[1]).filter(f => f !== './');
for (const f of [...loads('index.html'), ...loads('play.html')]) assert(kept.FILES.includes(f), f + ' is missing from sw.js');
for (const f of kept.FILES) assert(f === './' || fs.existsSync(path.join(ROOT, f)), f + ' in sw.js does not exist');
for (const f of fs.readdirSync(path.join(ROOT, 'js'))) assert(kept.FILES.includes('js/' + f), 'js/' + f + ' is never loaded');
assert.equal(kept.VERSION, JSON.parse(read('version.json')).version); assert.equal(kept.VERSION, read('js/core.js').match(/VERSION = '([^']+)'/)[1]);

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picksel-')), TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webmanifest: 'application/manifest+json' };
  for (const f of [...kept.FILES.filter(f => f !== './'), 'sw.js', 'version.json']) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); }
  let mode = 'ok'; const open = new Set(), server = http.createServer((q, r) => {
    const f = path.join(dir, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html')); if (mode === 'hang') return; if (mode === 'off') return q.socket.destroy();
    if (!fs.existsSync(f) || (mode === 'half' && f.endsWith('synth.js'))) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(fs.readFileSync(f));
  }); server.on('connection', s => { open.add(s); s.on('close', () => open.delete(s)); });
  await new Promise(done => server.listen(0, '127.0.0.1', done)); const url = `http://localhost:${server.address().port}/`, browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e)); p.setDefaultTimeout(9000);
    const state = () => p.evaluate(() => ({ v: VERSION, project: project.name, dots: doc.layers[0].cels[0] && doc.layers[0].cels[0].filter(Boolean).length })), boot = async () => { const t0 = Date.now(); await p.reload(); await p.waitForFunction(() => typeof doc !== 'undefined' && doc && document.querySelector('#swatches .sw')); return Date.now() - t0; };
    await p.goto(url + '?sw'); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.evaluate(async () => { doc = newDoc(16, 16, 'Mine'); doc.layers[0].cels[0] = new Uint32Array(256).fill(0, 0, 200).fill(0xff00ff00, 200); setupDoc(); closeSheet(); await saveNow(); });
    const mine = { v: kept.VERSION, project: 'Mine', dots: 56 };
    mode = 'off'; const off = await boot(); assert.deepEqual(await state(), mine, 'opens with no network');
    mode = 'hang'; const hang = await boot(); assert.deepEqual(await state(), mine, 'opens on a network that never answers'); assert(hang < 5000, 'hanging network: ' + hang + ' ms');
    // a game link plays without a network too
    mode = 'ok'; const link = await p.evaluate(async () => { await openStarter('run'); closePlay(); const t = await packText(gamePack()); await openProject((await DB.allMeta()).find(m => m.name === 'Mine').id); return t; });
    mode = 'off'; const g = await ctx.newPage(); await g.goto(url + 'play.html#' + link); await g.waitForSelector('#pkGame'); assert.equal(await g.title(), 'One Thumb'); await g.close();
    // the next version, first published with a file missing
    for (const [f, a, b] of [['js/core.js', `VERSION = '${kept.VERSION}'`, "VERSION = '9.9.9'"], ['sw.js', `VERSION = '${kept.VERSION}'`, "VERSION = '9.9.9'"], ['version.json', kept.VERSION, '9.9.9']]) { const t = fs.readFileSync(path.join(dir, f), 'utf8'); assert(t.includes(a)); fs.writeFileSync(path.join(dir, f), t.replace(a, b)); }
    mode = 'half'; await p.evaluate(() => checkForUpdate(true)).catch(() => {}); await p.waitForFunction(() => /did not arrive whole/.test($('toast').textContent)); await boot(); assert.deepEqual(await state(), mine, 'a broken update changes nothing');
    mode = 'ok'; await p.evaluate(() => checkForUpdate(false)); await p.waitForFunction(() => $('updPill').offsetHeight > 0); assert.match(await p.textContent('#updPill'), /9\.9\.9 is ready/); assert.equal((await state()).v, kept.VERSION, 'nothing changes until you say so');
    await p.tap('#updPill'); await p.waitForFunction(() => typeof VERSION !== 'undefined' && VERSION === '9.9.9' && doc); assert.deepEqual(await state(), { ...mine, v: '9.9.9' }, 'the new version, with the same drawing');
    mode = 'off'; await boot(); assert.equal((await state()).v, '9.9.9'); assert.deepEqual(errors, []);
    console.log(`Opens with no network (${off} ms) and a hanging one (${hang} ms), survives a broken update, takes a whole one`);
  } finally { await browser.close(); for (const s of open) s.destroy(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
