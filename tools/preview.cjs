// The app as a page on claude.ai: node tools/preview.cjs → work/preview, ready to be sent. Everything is the app as it is, plus js/preview.js for what is different in that frame.
const fs = require('node:fs'), path = require('node:path'), ROOT = path.resolve(__dirname, '..'), OUT = path.join(process.env.PICKSEL_WORK || path.join(ROOT, 'work'), 'preview');
const ONLINE = 'https://picklepantss.github.io/picksel/'; // where games play that were sent as a link

const FRAME = `'use strict';
/* Only on the page on claude.ai. Its frame has no downloads of its own and no share sheet. */
let saver = null; if (window.claude && claude.use) claude.use('downloads').then(d => { saver = d; }).catch(() => {});
deliver = async (blob, name) => {
  if (!saver) { toast('Files cannot be saved here'); return false; }
  const known = /\\.(gif|png|jpe?g|webp|mp4|webm|txt|json|md|html|svg|zip|csv)$/i.test(name), data = known || /\\.picksel$/i.test(name) ? blob : Formats.zip([{ name, data: new Uint8Array(await blob.arrayBuffer()) }]);
  try { await saver.save({ filename: known ? name : name + '.zip', data }); return true; } catch (e) { if (e.code !== 'declined') toast('Could not save here: ' + (e.message || e.code)); return false; }
};
`;

function build(note = '') {
  fs.mkdirSync(path.join(OUT, 'js'), { recursive: true }); const names = fs.readdirSync(ROOT).filter(f => /\.(html|css|png|webmanifest)$/.test(f) || f === 'version.json'); for (const f of names) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
  const js = fs.readdirSync(path.join(ROOT, 'js')); for (const f of js) fs.copyFileSync(path.join(ROOT, 'js', f), path.join(OUT, 'js', f)); for (const f of fs.readdirSync(path.join(OUT, 'js'))) if (!js.includes(f)) fs.unlinkSync(path.join(OUT, 'js', f));
  const change = (f, a, b) => { const p = path.join(OUT, f), s = fs.readFileSync(p, 'utf8'); if (s.split(a).length !== 2) throw new Error(`${f} has changed: “${a.slice(0, 60)}” is not in it once`); fs.writeFileSync(p, s.replace(a, () => b)); };
  change('index.html', '<title>Picksel</title>', `<title>Picksel</title>\n<meta name="claude:search" content="A pixel art game maker for the phone: draw sprites with a finger, animate them, build rooms and streets, give things behavior and rules, write sounds and tunes, and play the game at once. Dark interface with large touch controls, like GB Studio or Pulp made for one thumb. Projects can be shared with Claude, who works on them too.">`);
  change('index.html', '<script src="js/main.js"></script>', '<script src="js/preview.js"></script>\n<script src="js/main.js"></script>'); change('js/share.js', "const playerPage = () => new URL('play.html', location.href.split(/[?#]/)[0]).href;", `const playerPage = () => '${ONLINE}play.html';`);
  fs.writeFileSync(path.join(OUT, 'js', 'preview.js'), FRAME + (note ? `const sharePage = shareSheet; shareSheet = b => { sharePage(b); const p = b.querySelector('.gHint'); if (p) p.textContent = ${JSON.stringify(note)}; };\n` : ''));
  return [...names, ...js.map(f => 'js/' + f), 'js/preview.js'].map(f => ({ as: f, path: path.join(OUT, f) }));
}
module.exports = { build, OUT };
if (require.main === module) { const l = build(process.argv[2]); console.log(`${l.length} files in ${OUT}`); }
