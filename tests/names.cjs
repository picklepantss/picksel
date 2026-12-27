// All files share one global scope: no name twice, and the page, the offline copy and the folder know the same files. Run: node tests/names.cjs
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict'), ROOT = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const page = [...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m => m[1]), folder = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f), sw = read('sw.js');
assert.deepEqual([...page].sort(), folder.sort(), 'index.html loads every file of js/ once'); for (const f of page) assert(new RegExp('\\b' + path.basename(f, '.js') + '\\b').test(sw), f + ' is missing in sw.js');
let all = "'use strict';\n", line = 2; const from = []; for (const f of page) { const s = read(f); from.push([line, f]); all += s + '\n;\n'; line += s.split('\n').length + 1; }
try { new vm.Script(all, { filename: 'all.js' }); } catch (e) { const n = +(/all\.js:(\d+)/.exec(e.stack) || [])[1], [a, f] = from.findLast(q => q[0] <= n); assert.fail(`${f}:${n - a + 1} ${e.message}`); }
// Two functions of the same name are no mistake to the browser: the later one wins without a word.
const seen = new Map(); for (const f of page) for (const m of read(f).matchAll(/^(?:async )?function\*? ([\w$]+)/gm)) { assert(!seen.has(m[1]), `${m[1]} is a function in ${seen.get(m[1])} and in ${f}`); seen.set(m[1], f); }
const version = [/VERSION = '([\d.]+)'/.exec(read('js/core.js'))[1], /([\d]+\.[\d]+\.[\d]+)/.exec(sw)[1], JSON.parse(read('version.json')).version]; assert(version.every(v => v === version[0]), 'one version: ' + version);
console.log(`${page.length} files, ${seen.size} functions, no name twice, version ${version[0]} everywhere`);
