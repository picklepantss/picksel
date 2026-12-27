'use strict';
/* Picksel — Shared: a project that Claude, or a second device, works on too. What is drawn here is there a few seconds after it was saved. What was made
   there comes in here as one step, in a calm moment, and ↶ takes it back. Nobody writes over anybody: a device puts its state under names of its own and
   then changes the one line that points to it, Claude only leaves what it has changed, and js/merge.js brings it together, always on the device.
     projects/{project}                     the line that points: { rev, hist, order, things: { id: [sum, name, parts, from, long] }, taken, drop, name, at, by }
     projects/{project}/things/{name}.{i}   things, packed: small ones lie one after another in the same document, a large one takes several
     changes/{change}.{i}                   what Claude has changed: { p: the project, i, n, s, note, at }
   What a project has to remember goes with it: { lines: the last states it came from, took: changes that are not in them yet, log }. */

const Shared = (() => {
  const PART = 200000, ROOM = PART * 3 / 4, STOP = { stop: 1 }, pause = ms => new Promise(f => setTimeout(f, ms)), again = text => Object.assign(Error(text), { again: 1 });
  const to64 = u => { let s = ''; for (let i = 0; i < u.length; i += 30000) s += btoa(String.fromCharCode(...u.subarray(i, i + 30000))); return s; }, from64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const inParts = (path, u8, more) => { const s = to64(u8), n = Math.max(1, Math.ceil(s.length / PART)); return Array.from({ length: n }, (_, i) => [path + '.' + i, { ...more, i, n, s: s.slice(i * PART, (i + 1) * PART) }]); };
  let t0 = 0; const breath = async () => { if (performance.now() - t0 > 7) { await pause(0); t0 = performance.now(); } }; // long work in short pieces, so that the finger is never kept waiting
  async function pool(list, n, fn) { const out = new Array(list.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } })); return out; }
  const nothing = () => Object.fromEntries(Merge.PARTS.map(k => [k, null])), put = (side, k, v) => { if (k === 'project') side.parts = v || nothing(); else side.assets.push([k, v]); };
  // A project as the things it consists of: what belongs to all of it, and every sprite, set of tiles and room by its id.
  const thingsOf = d => [['project', Object.fromEntries(Merge.PARTS.map(k => [k, d[k] ?? null]))], ...d.assets.map(({ ref, palette, ...a }) => [a.id, a])];
  const docsOf = (pid, q) => Array.from({ length: q[1] }, (_, i) => `projects/${pid}/things/${q[0]}.${i}`);

  /* ---------- writing and reading a state ---------- */
  // What has to be written so that others find this state. old: the line that points now. What has not changed since then stays where it is.
  async function build(d, old, by, packs) {
    const rev = nid(), next = { v: 1, rev, hist: old ? [old.rev, ...old.hist].slice(0, 30) : [], name: d.name, at: Date.now(), by, order: d.assets.map(a => a.id), things: {}, taken: old ? old.taken : [], drop: [] }, out = [], fresh = []; let k = 0, bag = [], size = 0;
    for (const [id, v] of thingsOf(d)) {
      await breath(); const sum = Merge.sum(v), had = old && old.things[id]; if (had && had[0] === sum) { next.things[id] = had; continue; }
      const u8 = packs.get(sum) || await Merge.pack(v); packs.set(sum, u8); fresh.push([id, sum, u8]);
    }
    const close = () => { if (!bag.length) return; const name = rev + '-' + k++, all = new Uint8Array(size), n = Math.max(1, Math.ceil(size / ROOM)); let at = 0; for (const [id, sum, u8] of bag) { all.set(u8, at); next.things[id] = [sum, name, n, at, u8.length]; at += u8.length; } out.push(...inParts(`projects/${d.id}/things/${name}`, all)); bag = []; size = 0; };
    for (const f of fresh) { if (size + f[2].length > ROOM) close(); bag.push(f); size += f[2].length; } close();
    const used = new Set(Object.values(next.things).map(q => q[1])); if (old) next.drop = [...new Map(Object.values(old.things).filter(q => !used.has(q[1])).map(q => [q[1], q[2]]))]; return { next, out };
  }
  function bytesOf(w, pid, [, name, n, at, long], seen) { // seen: what this round has fetched already
    if (!seen.has(name)) seen.set(name, Promise.all(docsOf(pid, [name, n]).map(p => w.get(p))).then(l => { if (l.some(q => !q)) throw again('It is just being written'); return from64(l.map(q => q.s).join('')); })); return seen.get(name).then(u8 => u8.slice(at, at + long));
  }
  async function read(w, pid, head, had = new Map()) { // the whole project behind a line
    const packs = new Map(), seen = new Map(), got = new Map(await pool(Object.entries(head.things), 4, async ([id, q]) => { const u8 = had.get(q[0]) || await bytesOf(w, pid, q, seen); packs.set(q[0], u8); return [id, await Merge.unpack(u8)]; }));
    const assets = head.order.map(id => got.get(id)).filter(Boolean); return { packs, d: { id: pid, created: Date.now(), activeMood: null, ...got.get('project'), assets, active: (assets.find(a => a.kind === 'map') || assets[0]).id, with: { lines: [lineOf(head)], took: [], log: [] } } };
  }
  const lineOf = ({ rev, hist, order, things, taken }) => ({ rev, hist, order, things, taken });
  // What Claude leaves: only what differs, in as many parts as it needs.
  async function changeDocs(pid, was, now, note) { return inParts('changes/' + nid(), await Merge.pack(Merge.diff(was, now)), { p: pid, note: String(note || '').slice(0, 300), at: Date.now() }); }
  function changesIn(list) { // [[id, doc]…] → the complete ones, the oldest first
    const all = new Map(); for (const [id, q] of list) { if (!q || typeof q.s !== 'string' || !q.p) continue; const at = id.lastIndexOf('.'), key = id.slice(0, at), c = all.get(key) || { id: key, p: q.p, note: String(q.note || ''), at: +q.at || 0, n: q.n, parts: [] }; c.parts[+id.slice(at + 1)] = q.s; all.set(key, c); }
    return [...all.values()].filter(c => c.parts.length === c.n && c.parts.filter(s => s != null).length === c.n).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  }
  // For a script (tools/picksel.cjs): opens the project as it is on the phone, together with what Claude has left and nobody has taken in yet. docs: [[path, doc]…]
  async function visit(docs, pid) {
    const all = new Map(docs), head = all.get('projects/' + pid); if (!head || !head.things) throw Error('This project is not shared'); const { d } = await read({ get: async p => all.get(p) }, pid, head); delete d.with; doc = hydrate(d); setupDoc();
    const waiting = changesIn(docs.filter(([p]) => p.startsWith('changes/')).map(([p, q]) => [p.slice(8), q])).filter(c => c.p === pid && !head.taken.includes(c.id)); for (const c of waiting) { const v = await Merge.unpack(from64(c.parts.join(''))); takeIn(v.was, v.now, 'Claude: ' + c.note, 'Claude'); } return { rev: head.rev, at: head.at, waiting: waiting.map(c => c.note) };
  }

  /* ---------- the connection ----------
     wire: { get(path), set(path, doc), del(path), watch(collection, fn([[id, doc]…]), lost) }. In Claude it is the storage of this page; tests and scripts bring their own. */
  let wire = null, heads = new Map(), left = [], busy = null, more = false, timer = 0, tries = 0, touched = 0, known = false;
  const st = { state: 'off', text: '', sent: 0, all: 0, at: 0 }, tell = (state, text = '') => { if (state) Object.assign(st, { state, text }); if (typeof showShared === 'function') showShared(); };
  const inTime = p => new Promise((yes, no) => { const t = setTimeout(() => no(Error('No answer')), 25000); p.then(v => { clearTimeout(t); yes(v); }, e => { clearTimeout(t); no(e); }); });
  function start(w) {
    wire = w; const lost = () => { wire = null; tell('off'); };
    w.watch('projects', l => { heads = new Map(l.filter(([, q]) => q && q.things && !q.gone)); known = true; tell(); soon(200); }, lost); w.watch('changes', l => { left = changesIn(l); tell(); soon(200); }, lost);
    for (const pid of Object.keys(S.ending || {})) forget(pid).catch(() => {}); soon(400);
  }
  const claudeWire = db => {
    const sure = s => { if (s.metadata && s.metadata.fromCache) throw Error('Not connected'); return s.exists ? s.data() : null; };
    return { get: p => inTime(db.doc(p).get()).then(sure), set: (p, v) => inTime(db.doc(p).set(v)), del: p => inTime(db.doc(p).delete()), watch: (p, fn, lost) => db.collection(p).onSnapshot(q => { if (p === 'changes' || !q.metadata.fromCache) fn(q.docs.map(s => [s.id, s.data()])); }, e => { console.warn(p, e); lost(e); }) };
  };
  async function begin() { try { if (window.claude && claude.use) { const db = await claude.use('db'); if (db) start(claudeWire(db)); } } catch (e) { console.warn(e); } }
  const me = () => { if (!S.device) { S.device = nid(); saveS(); } return S.device; }, KEY = pid => 'with:' + pid;
  const load = async pid => { const R = await DB.getHist(KEY(pid)).catch(() => null); return R && R.packs instanceof Map ? R : { packs: new Map(), news: new Map(), tries: [] }; };
  function keep(P, R) { // what a merge may still need, and a few more
    const use = new Set(P.with ? P.with.lines.flatMap(b => Object.values(b.things).map(q => q[0])) : []); let size = 0; for (const [sum, u8] of [...R.packs].reverse()) if (!use.has(sum) && (size += u8.length) > 6e6) R.packs.delete(sum);
    for (const id of [...R.news.keys()]) if (P.with && !P.with.took.includes(id) && P.with.lines.every(b => b.taken.includes(id))) R.news.delete(id); return DB.putHist(KEY(P.id), R);
  }

  /* ---------- one round: take in what others have done, then send what is new here ---------- */
  function soon(ms = 900) { if (!wire || !project || !project.with) return; clearTimeout(timer); timer = setTimeout(sync, ms); }
  // Nothing changes under a finger, in a game that is being played, or while something is being typed or decided.
  const calm = () => !stroke && !float && !live && !run && !held && now() - touched > 900 && !$('dlg').classList.contains('show') && (!sheetBuild || ['with', 'hub', 'file'].includes(sheetName)) && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(type, () => { touched = now(); }, { capture: true, passive: true });
  function sync() {
    if (busy) { more = true; return busy; } if (!wire || !project || !project.with) return Promise.resolve(); clearTimeout(timer);
    return busy = turn().then(() => { tries = 0; }, e => {
      if (e === STOP) return soon(300); const code = e && e.code; if (!e.again) console.warn('Shared', e);
      if (code === 'invalid_argument') return tell('no', 'This copy of Picksel belongs to someone else, so nothing can be shared from here.'); if (code === 'quota_exceeded') return tell('no', 'The shared place is full. End the sharing of a project you no longer work on.');
      if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(code)) { wire = null; return tell('off'); }
      if (!e.again) tell('wait', 'No connection. It goes on by itself.'); soon(e.again ? 700 : Math.min(60000, 2000 * 2 ** tries++) + Math.random() * 800);
    }).finally(() => { busy = null; if (more) { more = false; soon(300); } });
  }
  async function turn() {
    const P = project, W = P.with, here = () => { if (project !== P || P.with !== W) throw STOP; }, R = await load(P.id); here(); let head = await wire.get('projects/' + P.id); here();
    if (head && !head.things) { if (W.lines.length) { delete P.with; saveNow(); tell('off'); return toast('Sharing was ended on another device'); } head = null; } let late = false;
    if (head && (!W.lines[0] || head.rev !== W.lines[0].rev)) { if (!await follow(P, R, head, here)) { tell('later'); return soon(700); } await saveNow(); await keep(P, R); here(); }
    for (const c of left.filter(c => c.p === P.id && !W.took.includes(c.id) && !(head && head.taken.includes(c.id)))) { if (!calm() || !await take(P, R, c, here)) { late = true; break; } }
    await send(P, R, head, here); if (late) { tell('later'); soon(700); }
  }
  // Somebody else has gone on from a state that we both know.
  async function follow(P, R, head, here) {
    const W = P.with, base = [head.rev, ...head.hist].map(r => W.lines.find(b => b.rev === r)).find(Boolean) || null, d = serialize(), own = new Map(thingsOf(d)), sums = new Map(); for (const [id, v] of own) { await breath(); sums.set(id, Merge.sum(v)); } here();
    // Changes from Claude that both have taken in since then belong to what both know.
    const mine = new Set([...W.took, ...W.lines.flatMap(b => b.taken)]), both = []; for (const id of head.taken) if (mine.has(id) && !(base && base.taken.includes(id)) && R.news.has(id)) both.push(await Merge.unpack(R.news.get(id)));
    const old = base ? base.things : {}, ids = new Set([...Object.keys(old), ...Object.keys(head.things)].filter(id => (old[id] || [])[0] !== (head.things[id] || [])[0])); for (const c of both) for (const id of [...(Object.keys(c.now.parts).length ? ['project'] : []), ...c.now.assets.map(q => q[0])]) if (old[id] || head.things[id]) ids.add(id);
    const was = { parts: {}, order: base ? base.order : [], assets: [] }, now_ = { parts: {}, order: head.order, assets: [] }, seen = new Map(), got = await pool([...ids], 4, async id => {
      const w = old[id], n = head.things[id], same_ = q => sums.get(id) === q[0]; let u8 = null; if (n && !same_(n)) { u8 = R.packs.get(n[0]) || await bytesOf(wire, P.id, n, seen); R.packs.set(n[0], u8); }
      return [id, !w ? null : same_(w) ? own.get(id) : R.packs.has(w[0]) ? await Merge.unpack(R.packs.get(w[0])) : null, !n ? null : same_(n) ? own.get(id) : await Merge.unpack(u8)];
    }); here(); if (!calm()) return false; for (const [id, w, n] of got) { put(was, id, w); put(now_, id, n); }
    const m = serialize(); let w = Merge.whole(was, m); for (const c of both) w = Merge.projects(Merge.whole(c.was, w), w, Merge.whole(c.now, w)).d; const r = takeIn(w, Merge.whole(now_, m), 'From your other device', 'other device');
    onto(P, lineOf(head)); if (r.changed.length || r.parts.length) { note(P, { id: head.rev, at: head.at, text: 'From your other device', r }); arrived('Your other device', r); } return true;
  }
  async function take(P, R, c, here) { // one change from Claude
    const u8 = from64(c.parts.join('')), v = await Merge.unpack(u8).catch(() => null); here(); if (!v) { P.with.took.push(c.id); return true; } if (!calm()) return false; const r = takeIn(v.was, v.now, 'Claude: ' + (c.note || 'changes'), 'Claude');
    P.with.took.push(c.id); R.news.set(c.id, u8); note(P, { id: c.id, at: c.at, text: c.note, r, by: 'Claude' }); await saveNow(); await keep(P, R); here(); arrived('Claude', r, c.note); return true;
  }
  const note = (P, { id, at, text, r, by = '' }) => { P.with.log = [{ id, at, by, text, things: r.changed.slice(0, 12).map(q => [q.id, q.name, q.how]), kept: [...new Set(r.kept.map(k => k.thing))].slice(0, 6) }, ...P.with.log.filter(q => q.id !== id)].slice(0, 12); };
  const onto = (P, line) => { const W = P.with; W.lines = [line, ...W.lines.filter(b => b.rev !== line.rev)].slice(0, 3); W.took = W.took.filter(id => !line.taken.includes(id)); };
  async function send(P, R, head, here) {
    if (float || stroke) return soon(700); const W = P.with, began = Date.now(), { next, out } = await build(serialize(), head, me(), R.packs); here();
    if (head && !out.length && !W.took.length && !next.drop.length && next.order.join() === head.order.join()) { sweep(P.id, head); return tell('ok'); }
    next.taken = [...head ? head.taken : [], ...W.took].slice(-60); const path = 'projects/' + P.id;
    // What earlier attempts have left behind and no line points to. Not before it is certain that nobody is still writing it.
    const used = new Set((head ? [...Object.values(head.things).map(q => q.slice(1)), ...head.drop] : []).flatMap(q => docsOf(P.id, q))), stale = R.tries.filter(t => Date.now() - t.at > 9e5); for (const t of stale) for (const p of t.docs) if (!used.has(p)) await wire.del(p); R.tries = [...R.tries.filter(t => !stale.includes(t)), { rev: next.rev, at: began, docs: out.map(q => q[0]) }]; await keep(P, R); here();
    st.sent = 0; st.all = out.length; tell('send'); await pool(out, 3, async ([p, v]) => { await wire.set(p, v); st.sent++; tell(); }); here();
    for (const q of head ? head.drop : []) try { for (const p of docsOf(P.id, q)) await wire.del(p); } catch { next.drop.push(q); }
    const now_ = await wire.get(path), rev = q => (q && q.rev) || ''; if (rev(now_) !== rev(head) || Date.now() - began > 6e5) throw again('Someone else was faster'); await wire.set(path, next); if (project !== P || P.with !== W) return; // the project has been closed meanwhile: it finds this state again when it is opened
    onto(P, lineOf(next)); await keep(P, R); sweep(P.id, next); st.at = Date.now(); tell('ok'); scheduleSave();
  }
  const sweep = (pid, head) => { for (const c of left) if (c.p === pid && head.taken.includes(c.id)) for (let i = 0; i < c.n; i++) wire.del(`changes/${c.id}.${i}`).catch(() => {}); };

  /* ---------- beginning, opening, ending ---------- */
  function share() { if (!wire || project.with) return; if (S.ending) delete S.ending[project.id]; project.with = { lines: [], took: [], log: [] }; tell('send'); saveNow().then(() => soon(0)); }
  async function open_(pid) {
    if (project.id === pid) return closeSheet(); if (!wire || !await saveBeforeSwitch()) return; if (await DB.get(pid)) return openProject(pid); toast('Getting it…');
    const head = await wire.get('projects/' + pid); if (!head || head.gone) return toast('It is no longer there'); const R = await load(pid), { d, packs } = await read(wire, pid, head, R.packs); R.packs = packs;
    await DB.putHist(KEY(pid), R); await DB.put(d, asProject(structuredClone(d), a => thumbURL(a))); await openProject(pid); if (project.id === pid && doc.kind === 'map') setTool('objects'); soon(300); // in a room the finger begins with what stands in it
  }
  async function forget(pid) { // everything of it that others could see
    S.ending = { ...S.ending, [pid]: 1 }; saveS(); const path = 'projects/' + pid, head = await wire.get(path), R = await load(pid); await wire.set(path, { gone: Date.now() });
    const all = new Set([...(head && head.things ? [...Object.values(head.things).map(q => q.slice(1)), ...head.drop] : []).flatMap(q => docsOf(pid, q)), ...R.tries.flatMap(t => t.docs), ...left.filter(c => c.p === pid).flatMap(c => c.parts.map((_, i) => `changes/${c.id}.${i}`))]); await pool([...all], 3, p => wire.del(p)); delete S.ending[pid]; saveS();
  }
  async function end() { const P = project; if (!P.with) return; while (busy) await busy; delete P.with; tell('off'); await saveNow(); try { await forget(P.id); await DB.putHist(KEY(P.id), { packs: new Map(), news: new Map(), tries: [] }); toast('Only on this device again'); } catch (e) { console.warn(e); toast('Ended. What was sent is removed as soon as there is a connection.'); } }
  document.addEventListener('visibilitychange', () => soon(document.hidden ? 0 : 300)); addEventListener('online', () => { tries = 0; soon(300); });
  return { start, begin, sync, soon, visit, share, open: open_, end, st, build, read, changeDocs, changesIn, thingsOf, get on() { return !!wire; }, get known() { return known; }, get heads() { return heads; }, get left() { return left; }, get busy() { return busy; }, calm };
})();

/* ---------- the page ---------- */
let newsT = 0;
// Something has arrived that is not on the screen: one tap leads there.
function newsPill(text, fn) { const b = $('newsPill'); b.firstChild.textContent = text; b.style.display = 'flex'; const off = () => { clearTimeout(newsT); b.style.display = 'none'; }; b.onclick = () => { off(); fn(); }; clearTimeout(newsT); newsT = setTimeout(off, 15000); }
function arrived(who, r, text) {
  if (sheetName === 'with') renderSheet();
  const list = r.changed.filter(c => c.how !== 'gone'), here = list.some(c => c.id === doc.id), to = list.find(c => c.kind === 'map' && c.how === 'new') || list.find(c => c.kind === 'map') || list[0], what = text || (list.length > 1 ? list.length + ' things' : to ? alone(to.name) : 'the game');
  if (!list.length && !r.changed.length && !r.parts.length) return text ? newsPill(`${who}: ${text}`, openTogether) : undefined; if (here || !to) toast(`${who}: ${what} · ↶ takes it back`); else newsPill(`${who}: ${what}`, () => { const a = assetById(to.id); if (a) studioJump(a); });
}
const openTogether = () => openSheet('with', 'Together with Claude', togetherSheet), sharedWords = { off: 'Not connected', send: '', ok: 'Claude has the latest', wait: '', no: '', later: 'Something from Claude waits until your hands are free' };
let askText = '', askState = '', sharedLine = null;
function sharedText() { const q = Shared.st; return q.state === 'send' ? q.all ? `Sending ${Math.min(q.sent + 1, q.all)} of ${q.all}…` : 'Sending…' : q.text || sharedWords[q.state]; }
function showShared() { if (sharedLine && sharedLine.isConnected) { const [a, b] = sharedLine.children[1].children; a.textContent = sharedText(); b.textContent = sharedWhen(); sharedLine.firstChild.className = 'gDot ' + Shared.st.state; } else if (sheetName === 'with' && !sharedLine) renderSheet(); }
const sharedWhen = () => Shared.st.state === 'ok' && Shared.st.at ? 'Sent ' + ago(Shared.st.at) : 'It goes on while you draw';
function togetherSheet(b) {
  const P = project, W = P.with, p = t => h('p', { class: 'gHint' }, t), away = [...Shared.heads].filter(([id]) => id !== P.id && !(DB.shelf && DB.shelf.has(id))); sharedLine = null;
  if (!Shared.on) { // the app on its own: the same with a file
    b.append(p('Claude can work on this project with you: draw things, build rooms, write rules, and play it to see whether it works. Here it goes by file. Send the project to Claude in a chat and say what you would like. What comes back opens here and joins what you have done meanwhile, as one step.'),
      h('div', { class: 'gList' }, navRow('layers', 'Save it for Claude', 'The whole project in one file', madeFile(exportProject)), navRow('plus', 'Open what came back', 'Your own changes stay', () => pickFile('', importFile)))); return;
  }
  if (!W) b.append(p('Claude can work on this project with you: draw things, build rooms, write rules, and play it to see whether it works. What one of you does is there for the other after a few seconds, and ↶ takes back what came in.'), btn('Share it with Claude', () => { Shared.share(); renderSheet(); }, 'pri full'), p('Only you and your Claude can see it. You can end it at any time.'));
  else {
    sharedLine = h('div', { class: 'gNow gShared' }, h('i', { class: 'gDot ' + Shared.st.state }), h('div', { class: 't' }, h('b', {}, sharedText()), h('small', {}, sharedWhen())));
    const t = h('textarea', { rows: 3, placeholder: 'Make the night darker and put two cats on the wall', oninput: e => { askText = e.target.value; } }); t.value = askText;
    b.append(sharedLine, field('What should Claude do?', t, askWhere()), btn('Ask Claude', e => askClaude(e.currentTarget), 'pri full'), ...(askState ? [p(askState)] : []));
    if (W.log.length) b.append(h('h4', {}, 'What came in'), h('div', { class: 'gList' }, W.log.map(q => navRow(q.by ? 'talk' : 'share', q.text || 'Changes', [`${q.by || 'Your other device'}, ${ago(q.at)}`, q.things.length ? q.things.slice(0, 3).map(t => alone(t[1])).join(', ') + (q.things.length > 3 ? ` and ${q.things.length - 3} more` : '') : '', q.kept.length ? 'You both changed the same spot, yours stayed: ' + q.kept.map(alone).join(', ') : ''].filter(Boolean).join(' · '), () => { const a = q.things.map(t => assetById(t[0])).find(Boolean); if (a) studioJump(a); }))));
  }
  if (away.length) b.append(h('h4', {}, 'Shared, but not on this device'), h('div', { class: 'gList' }, away.map(([id, q]) => navRow('layers', q.name || 'Untitled', (q.by === 'claude' ? 'Made by Claude' : 'From your other device') + ', ' + ago(q.at), () => Shared.open(id)))));
  if (W) b.append(h('div', { class: 'gList gGap' }, navRow('close', 'End sharing', 'Claude no longer sees it. It stays here', async () => { if (await confirmBox('End sharing?', `“${P.name}” stays on this device. What was sent of it is removed, and Claude and your other devices no longer see it.`, 'End it', true)) { await Shared.end(); renderSheet(); } })));
}
// Where the finger was last, in words. Claude is told too.
function askPlace() { const o = doc.kind === 'map' && (doc.objects || []).find(o => o.id === objSel), a = o && assetById(o.src); return doc.kind === 'map' ? [doc.name, a && a.name] : [doc.name]; }
const askWhere = () => { const [a, b] = askPlace(); return `Claude is told that you are at ${alone(a)}${b ? ', ' + alone(b) : ''}.`; };
async function askClaude(el) {
  const text = askText.trim(); if (!text) return toast('Write what you would like first'); const say = t => { askState = t; if (sheetName === 'with') renderSheet(); };
  try {
    const c = window.claude && claude.use ? await claude.use('comments') : null, can = c ? await c.canSendToClaude() : 'off'; if (can !== 'available') return say('From here nobody can be reached right now. Write it in the chat with Claude: it sees this project.');
    const [a, o] = askPlace(); await c.sendToClaude({ anchor: await c.anchorFor(el), text: `${text.slice(0, 3000)}\n\n(Picksel: “${project.name}”, ${project.id}, at “${a}”${o ? `, “${o}”` : ''})` }); askText = ''; say('Sent. You can go on drawing: what Claude makes comes in here.'); Shared.soon(0);
  } catch (e) { say(e.code === 'consent_required' ? 'Not sent, because it was not allowed. Your words are still here.' : e.code === 'claude_unavailable' ? 'Claude cannot be reached from here right now. Write it in the chat with Claude: it sees this project.' : 'Not sent: ' + (e.message || e.code)); }
}
