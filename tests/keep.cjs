// Work survives: a backup brings back every pixel, room, rule and tune; nothing is ever overwritten. Run: node tests/keep.cjs
const assert = require('node:assert/strict');
const { phone } = require('./phone.cjs');

(async () => {
  const t = await phone('iphone15'), { p, wait } = t;
  try {
    const r = await p.evaluate(async () => {
      const out = {}, box = {}; deliver = async (blob, name) => { box.blob = blob; box.name = name; return true; }; dialog = async () => null;
      // what a project is, without the ids that change on every import
      const essence = d => { const ids = new Map(), n = v => { if (!ids.has(v)) ids.set(v, 'id' + ids.size); return ids.get(v); }; for (const a of d.assets) { n(a.id); for (const o of a.objects || []) n(o.id); }
        const plain = v => typeof v === 'string' ? (ids.has(v) ? ids.get(v) : v[0] === '#' && ids.has(v.slice(1)) ? '#' + ids.get(v.slice(1)) : v) : ArrayBuffer.isView(v) ? [...v] : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== undefined && !['lid'].includes(k)).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, plain(x)])) : v;
        return JSON.stringify(plain({ name: d.name, palette: d.palette, ramps: d.rampStarts, moods: d.moods, game: d.game, sounds: d.sounds || [], songs: d.songs || [], active: d.active, pending: d.pending || null, assets: d.assets.map(a => ({ ...a, palette: undefined, layers: a.layers.map(l => ({ ...l, id: undefined, cels: l.cels.map(c => c && c.some(v => v) ? c : null) })) })) })); };
      // three projects: a whole game, a drawing with see-through colors, and one with a lifted selection
      await openStarter('top'); closePlay(); gameEdit(g => { project.sounds.push({ id: nid(), name: 'Mine', p: { wave: 'pulse', f: 40, len: 5 } }); g.counters = [{ id: 'mine', name: 'Luck', from: 3 }]; }, 'x'); await saveNow(); const A1 = project.id;
      doc = newDoc(16, 12, 'Glass'); doc.layers[0].cels[0] = new Uint32Array(192).map((_, i) => ((i * 9973) & 0xffffff | (i % 256) << 24) >>> 0); setupDoc(); await saveNow(); const A2 = project.id;
      doc = newDoc(20, 20, 'Lifted'); doc.layers[0].cels[0] = new Uint32Array(400).fill(0xff3355aa); setupDoc(); setSel(new Uint8Array(400).fill(0).map((_, i) => i % 20 < 8 && i < 160 ? 1 : 0)); setTool('move'); strokeBegin(4, 4); strokeMove(9, 9); strokeEnd(); out.lifted = !!float; await saveNow(); const A3 = project.id; float = null; doc = newDoc(4, 4, 'Last'); setupDoc(); await saveNow(); // as if iOS had closed the app in the middle of a move
      const ids = [A1, A2, A3], before = {}; for (const id of ids) before[id] = essence(await DB.get(id)); const meta0 = Object.fromEntries((await DB.allMeta()).map(m => [m.id, m.updated]));
      await backupAll(); out.name = box.name; const whole = box.blob, file = new File([whole], box.name);
      // the same device: everything is already here
      await importFile(file); out.sameCount = (await DB.allMeta()).length; out.toast1 = $('toast').textContent;
      // an empty device
      for (const m of await DB.allMeta()) await DB.del(m.id); doc = newDoc(8, 8, 'Empty'); setupDoc(); await saveNow(); closeSheet(); await importFile(file); out.toast2 = $('toast').textContent;
      out.back = []; for (const id of ids) { const d = await DB.get(id), m = (await DB.allMeta()).find(x => x.id === id); const now = d ? essence(d) : '', at = [...now].findIndex((c, i) => c !== before[id][i]); out.back.push([JSON.parse(before[id]).name, now === before[id], !!m && m.updated === meta0[id], !!m && m.thumb.length > 100, at < 0 ? '' : before[id].slice(Math.max(0, at - 90), at + 60) + ' ≠ ' + now.slice(Math.max(0, at - 90), at + 60)]); }
      // a changed project is not overwritten: the backup arrives as a copy
      await openProject(A1); project.name = 'Changed since'; await saveNow(); await importFile(file); out.after = (await DB.allMeta()).map(m => m.name).sort(); out.kept = (await DB.get(A1)).name;
      // one project as a file opens as a new project and still packs into the same game
      await openProject(A1); const g0 = Codec.toText(Codec.encode(slimPack(buildPack({})))); await exportProject(); await importFile(new File([box.blob], 'x.picksel')); const g1 = Codec.toText(Codec.encode(slimPack(buildPack({})))); out.newId = project.id !== A1; const strip = t => { const q = Codec.decode(Codec.fromText(t)); return JSON.stringify(q, (k, v) => ['id', 'at'].includes(k) ? undefined : ArrayBuffer.isView(v) ? [...v] : v); }; out.sameGame = strip(g0) === strip(g1);
      return out;
    });
    assert.match(r.name, /^Picksel_backup_\d{4}-\d\d-\d\d\.zip$/); assert(r.lifted); assert.match(r.toast1, /5 already here/); assert.equal(r.sameCount, 5); assert.match(r.toast2, /5 projects brought back/);
    for (const [n, same, date, thumb, diff] of r.back) { assert(same, n + ' came back different: ' + diff); assert(date, n + ' lost its date'); assert(thumb, n + ' lost its picture'); }
    assert.equal(r.kept, 'Changed since'); assert(r.after.some(n => / \(backup\)$/.test(n))); assert(r.newId); assert(r.sameGame, 'a reopened project packs into the same game');
    // backups written by version 2.0.0, before there were games in here (tests/old, with what they looked like there)
    const fs = require('node:fs'), path = require('node:path'), old = path.join(__dirname, 'old'), looks = JSON.parse(fs.readFileSync(path.join(old, 'looks.json'), 'utf8'));
    for (const name in looks) {
      const now = await t.p.evaluate(async ([name, b64]) => { await importFile(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name + '.picksel')); const H_ = a => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (v >>> 0), 16777619); return h >>> 0; }; return project.assets.map(a => ({ name: a.name, kind: a.kind, w: a.w, h: a.h, frames: a.frames.map(f => f.dur), tags: a.tags.map(t => [t.name, t.from, t.to]), layers: a.layers.map(l => [l.name, l.visible, l.opacity, l.blend]), tiles: a.tiles ? H_(a.tiles) : 0, props: a.tileProps || {}, objects: (a.objects || []).map(o => [o.x, o.y, !!o.flip, !!o.back]), looks: a.frames.map((_, f) => H_(composite(f, { float: false }, a))) })); }, [name, fs.readFileSync(path.join(old, name + '.picksel')).toString('base64')]);
      assert.deepEqual(JSON.parse(JSON.stringify(now)), looks[name], 'the old backup “' + name + '” opens the same');
    }
    assert.deepEqual(t.errors, []); console.log('Backup and restore keep every pixel, room, rule and tune, also from version 2.0.0');
  } finally { await t.browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
