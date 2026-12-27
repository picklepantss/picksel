// Runs every test at once: node tests/run.cjs [name …]
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const pick = process.argv.slice(2), all = fs.readdirSync(__dirname).filter(f => f.endsWith('.cjs') && !['run.cjs', 'phone.cjs', 'toy.cjs'].includes(f) && (!pick.length || pick.some(n => f.startsWith(n))));
const slow = ['rules', 'fight', 'check', 'make', 'sheets', 'touch', 'ground', 'pause', 'tune'], rank = f => { const i = slow.findIndex(n => f.startsWith(n)); return i < 0 ? 99 : i; }; all.sort((a, b) => rank(a) - rank(b)); // the longest first, so that nothing waits for them at the end
let next = 0, failed = 0;
const lane = async () => { while (next < all.length) { const f = all[next++], t0 = Date.now(); await new Promise(done => { let out = ''; const c = spawn(process.execPath, [path.join(__dirname, f)], { cwd: path.resolve(__dirname, '..') }); c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d); c.on('close', code => { if (code) failed++; console.log(`${code ? 'FAIL' : 'ok  '} ${f} ${((Date.now() - t0) / 1000).toFixed(1)}s ${code ? '\n' + out : out.trim()}`); done(); }); }); } };
Promise.all(Array.from({ length: Math.max(2, Math.min(4, os.cpus().length)) }, lane)).then(() => { console.log(failed ? failed + ' failed' : 'All ' + all.length + ' passed'); process.exit(failed ? 1 : 0); });
