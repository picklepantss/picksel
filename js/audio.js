'use strict';
/* Picksel — Sound: effects shaped by ear and tunes written with a finger.
   The tune editor only offers notes that fit together: tap to add one, slide to make it longer or higher, tap it again to remove it. */
Object.assign(ICONS, { stop: '<rect x="6" y="6" width="12" height="12" rx="1.500"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.500 8.500h0M15.500 8.500h0M12 12h0M8.500 15.500h0M15.500 15.500h0" stroke-width="3"/>' });
const audio = () => Synth, RATE = 32000;

/* ---------- the app's own speaker (a running game has another) ---------- */
let earAc = null, earOut = null, hearing = null;
function ear() {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!earAc) { earAc = new C(); earOut = earAc.createGain(); earOut.gain.value = .9; earOut.connect(earAc.destination); }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // you asked to hear it, so the silent switch does not apply
  if (earAc.state !== 'running') { const r = earAc.resume(); if (r && r.catch) r.catch(() => {}); } return earAc;
}
function earBuffer(data) { const b = earAc.createBuffer(1, data.length, RATE); b.getChannelData(0).set(data); return b; }
function earOnce(data) { if (!ear()) return; const s = earAc.createBufferSource(); s.buffer = earBuffer(data); s.connect(earOut); if (hearing) try { hearing.stop(); } catch {} s.start(); hearing = s; }
const hear = p => earOnce(Synth.sfx(p, RATE));
function wavBlob(d, sr = RATE) {
  const b = new DataView(new ArrayBuffer(44 + d.length * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); b.setUint32(4, 36 + d.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) b.setInt16(44 + i * 2, clamp(d[i], -1, 1) * 32767, true); return new Blob([b.buffer], { type: 'audio/wav' });
}
// A whole tune takes a moment to compute, so it happens beside the app and a finger never waits for it.
let mill = null, millId = 0; const milled = new Map();
function renderSong(s, only = -1) {
  const here = () => Synth.song(s, RATE, only); if (mill === 0) return Promise.resolve(here());
  return new Promise(res => {
    try {
      if (!mill) { mill = new Worker(URL.createObjectURL(new Blob([`const S=(${pickselSynth})();onmessage=e=>{const m=e.data,d=S.song(m.s,${RATE},m.only);postMessage({id:m.id,d},[d.buffer])}`], { type: 'text/javascript' }))); mill.onmessage = e => { const f = milled.get(e.data.id); milled.delete(e.data.id); if (f) f.res(e.data.d); }; mill.onerror = () => { mill = 0; for (const f of milled.values()) f.res(f.here()); milled.clear(); }; }
      const id = ++millId; milled.set(id, { res, here }); mill.postMessage({ id, s: clone(s), only });
    } catch { mill = 0; res(here()); }
  });
}

/* ---------- a dial as wide as the sheet: drag anywhere on it ---------- */
function dragBar(label, v, { min = 0, max = 1, step = .01, zero = min, fmt = x => x, on, done } = {}) {
  const fill = h('i'), val = h('b'), el = h('div', { class: 'gBar', role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max }, fill, h('span', {}, label), val); let d = null;
  const part = x => (x - min) / (max - min) * 100, paint = () => { const a = part(Math.min(v, zero)), b = part(Math.max(v, zero)); fill.style.left = a + '%'; fill.style.width = Math.max(b - a, .8) + '%'; val.textContent = fmt(v); el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', fmt(v)); };
  const set = x => { const q = +clamp(Math.round(x / step) * step, min, max).toFixed(4); if (q === v) return false; v = q; paint(); if (on) on(v); return true; };
  el.addEventListener('pointerdown', e => { d = { id: e.pointerId, x: e.clientX, v, from: v, moved: false, w: el.clientWidth }; });
  el.addEventListener('pointermove', e => { if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x; if (!d.moved) { if (Math.abs(dx) < 5) return; d.moved = true; try { el.setPointerCapture(e.pointerId); } catch {} } set(d.v + dx / d.w * (max - min)); });
  el.addEventListener('pointerup', e => { if (!d || d.id !== e.pointerId) return; const q = d; d = null; if (!q.moved) set(min + (e.clientX - el.getBoundingClientRect().left) / q.w * (max - min)); if (v !== q.from && done) done(v); });
  el.addEventListener('pointercancel', () => { if (!d) return; const q = d; d = null; if (v !== q.from) { v = q.from; paint(); if (on) on(v); } });
  el.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (k && set(v + k * Math.max(step, (max - min) / 50))) { e.preventDefault(); if (done) done(v); } });
  paint(); return ownTouch(el, () => d && d.moved);
}

/* ---------- the list of everything that can be heard ---------- */
const EVENT_SOUNDS = [['jump', 'Jump'], ['land', 'Land'], ['coin', 'Take something'], ['power', 'Get a power'], ['heart', 'Get a heart'], ['hurt', 'Get hurt'], ['hit', 'Hit something'], ['boom', 'Beat or break something'], ['swing', 'Swing the sword'], ['shoot', 'Shoot'], ['dash', 'Dash'], ['spring', 'Bounce on a spring'], ['splash', 'Fall into water'], ['swim', 'A stroke in water'], ['talk', 'Someone speaks'], ['door', 'Go through a door'], ['switch', 'Turn a switch'], ['check', 'Reach a checkpoint'], ['win', 'Win'], ['lose', 'Lose'], ['blip', 'Choose in a menu']];
const evSound = k => { const i = gameOf().ev[k]; return i === '-' ? null : !i ? Synth.PRESETS[PK.EV[k]] : i[0] === '!' ? Synth.PRESETS[i.slice(1)] : (soundsOf().find(s => s.id === i) || {}).p; };
const evName = k => { const i = gameOf().ev[k]; return i === '-' ? 'Silent' : !i ? 'By itself' : soundName(i); };
const playBtn = (label, fn) => h('button', { type: 'button', class: 'ib', 'aria-label': 'Hear ' + label, html: I('play'), onclick: fn });
const soundRow = (label, sub, play, open) => h('div', { class: 'gHear' }, playBtn(label, play), h('button', { type: 'button', class: 'gNav', onclick: open }, h('span', {}, h('b', {}, label), sub ? h('small', {}, sub) : null), h('em', {}, '›')));
function openSounds() { pushSheet('songs', 'Sound and music', soundsSheet); }
function tuneWhere(id) { const g = gameOf(), out = g.song === id ? ['The whole game'] : []; for (const r of roomsOf()) if (roomSet(r).song === id) out.push(r.name); return out.length ? 'Plays in: ' + out.join(', ') : 'Not used yet'; }
function soundsSheet(b) {
  b.append(h('h4', {}, 'Tunes'), h('div', { class: 'gList' }, songsOf().map(s => soundRow(s.name, tuneWhere(s.id), async () => { if (!ear()) return; earOnce(await renderSong(s)); }, () => openSong(s.id)))), h('div', { class: 'row gGap' }, btn('New tune', () => openSong(newSong().id), 'pri', 'plus'), hearing ? btn('Stop', () => { try { hearing.stop(); } catch {} hearing = null; renderSheet(); }, '', 'stop') : null));
  if (songsOf().length) b.append(field('Music of the game', songPick(gameOf().song || '', v => { gameEdit(g => { if (v) g.song = v; else delete g.song; }, 'Music'); renderSheet(); }, 'Silence', false), 'Every room plays it, unless the room has its own.'));
  b.append(h('h4', {}, 'Your sounds'), h('div', { class: 'gList' }, soundsOf().map(s => soundRow(s.name, null, () => hear(s.p), () => openSound(s.id)))), btn('New sound', () => { const s = newSound('Sound ' + (soundsOf().length + 1), Synth.mutate(Synth.PRESETS.Coin, .6)); openSound(s.id); hear(s.p); }, 'full gGap', 'plus'));
  b.append(h('h4', {}, 'What plays when'), h('div', { class: 'gList' }, EVENT_SOUNDS.map(([k, label]) => soundRow(label, evName(k), () => { const p = evSound(k); if (p) hear(p); }, () => openEvent(k, label)))));
}
function openEvent(k, label) {
  pushSheet('sound', label, b => {
    const i = gameOf().ev[k] || '', put = v => { gameEdit(g => { if (v) g.ev[k] = v; else delete g.ev[k]; }, 'Sound: ' + label); renderSheet(); }, own = soundsOf().find(s => s.id === i), p = evSound(k);
    b.append(h('div', { class: 'gGrid sounds' }, [['', 'By itself'], ['-', 'Silent'], ...soundsOf().map(s => [s.id, s.name]), ...Object.keys(Synth.PRESETS).map(n => ['!' + n, n])].map(([v, name]) => h('button', { type: 'button', class: 'gOpt' + (v === i ? ' on' : ''), 'aria-pressed': v === i ? 'true' : 'false', onclick: () => { put(v); const q = evSound(k); if (q) hear(q); } }, iconBox(v === '-' ? 'mute' : 'sound'), h('span', {}, name)))));
    b.append(own ? btn('Change this sound', () => openSound(own.id), 'pri full gGap', 'sound') : btn('Make my own from this one', () => { const s = newSound(label, clone(p || {})); put(s.id); openSound(s.id); }, 'pri full gGap', 'plus'));
  });
}

/* ---------- one effect ---------- */
function newSound(name, p) { const s = { id: nid(), name, p: Synth.tidy(Synth.full(p)) }; gameEdit(() => soundsOf().push(s), 'New sound'); return s; }
function openSound(id) { const s = soundsOf().find(s => s.id === id); if (s) pushSheet('sound', s.name, b => soundSheet(b, id)); }
const NOTE_RUNS = [['', 'One note', []], ['up', 'Up', [0, 5]], ['down', 'Down', [0, -5]], ['ta', 'Fanfare', [0, 4, 7, 12]], ['fall', 'Falling', [12, 7, 4, 0]], ['trill', 'Trill', [0, 2, 0, 2, 0, 2]]], NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], noteName = n => NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
function soundSheet(b, id) {
  const s = soundsOf().find(s => s.id === id); if (!s) return popSheet(); let p = Synth.full(s.p); const cv = h('canvas', { class: 'gWave', 'aria-hidden': 'true' }), hz_ = x => x < 1 ? Math.round(x * 1000) + ' ms' : x.toFixed(2) + ' s', pc = x => Math.round(x * 100) + '%';
  const draw = () => { const W = cv.width = Math.max(200, cv.clientWidth) * 2, Hh = cv.height = 136, c = cv.getContext('2d'), d = Synth.sfx(p, 8000), n = d.length; c.fillStyle = '#9bd35a'; for (let x = 0; x < W; x += 6) { let m = 0; for (let i = Math.floor(x / W * n); i < Math.min(n, (x + 6) / W * n); i++) m = Math.max(m, Math.abs(d[i])); const q = Math.max(2, m * Hh * 1.6); c.fillRect(x, (Hh - q) / 2, 4, q); } };
  const keep = label => gameEdit(() => { const q = soundsOf().find(s => s.id === id); if (q) q.p = Synth.tidy(p); }, label || 'Sound: ' + s.name), swap = q => { p = Synth.full(q); keep('New shape for ' + s.name); renderSheet(); hear(p); };
  const bar = (label, k, o) => dragBar(label, p[k], { ...o, on: v => { p[k] = v; draw(); }, done: () => { keep(); hear(p); updSheetUndo(); } });
  b.append(h('button', { type: 'button', class: 'gScreen', 'aria-label': 'Hear it', onclick: () => hear(p) }, cv, h('i', { html: I('play') })));
  b.append(h('div', { class: 'gRow' }, btn('A little different', () => swap(Synth.mutate(p, .25)), '', 'restart'), btn('Very different', () => swap(Synth.mutate(Synth.PRESETS[Object.keys(Synth.PRESETS)[Math.floor(Math.random() * 12)]], 1)), '', 'dice')));
  b.append(field('Start from', strip(...Object.keys(Synth.PRESETS).map(n => pickBtn(false, () => swap(Synth.PRESETS[n]), null, n)))));
  b.append(field('Voice', segField(Synth.WAVES.map((n, i) => [i, n]), p.w, v => { p.w = +v; keep(); hear(p); renderSheet(); })));
  b.append(field('Shape', h('div', { class: 'gBars' }, bar('Pitch', 'p', { min: 28, max: 100, step: 1, fmt: noteName }), bar('Slides', 's', { min: -48, max: 48, step: 1, zero: 0, fmt: v => v ? (v > 0 ? 'up ' : 'down ') + Math.abs(v) : 'no' }), bar('Length', 'h', { min: .005, max: 1, step: .005, fmt: hz_ }), bar('Fades out', 'd', { min: .02, max: 1.5, step: .01, fmt: hz_ }), bar('Loudness', 'g', { min: .1, max: 1, step: .05, fmt: pc }))));
  const run_ = NOTE_RUNS.find(r => same(r[2], p.q)); b.append(field('Notes', segField([...NOTE_RUNS.map(r => [r[0], r[1]]), ...(run_ ? [] : [['own', 'Its own']])], run_ ? run_[0] : 'own', v => { const r = NOTE_RUNS.find(r => r[0] === v); if (r) { p.q = r[2].slice(); if (r[2].length && p.h < p.qt * (r[2].length - 1)) p.h = +(p.qt * (r[2].length - .5)).toFixed(3); } keep(); hear(p); renderSheet(); }), null));
  b.append(field('Character', h('div', { class: 'gBars' }, p.q.length ? bar('Time per note', 'qt', { min: .02, max: .3, step: .005, fmt: hz_ }) : null, bar('Punch', 'k', { fmt: pc }), bar('Wobble', 'v', { fmt: pc }), bar('Muffled', 'l', { max: .9, fmt: pc }), bar('Gritty', 'c', { fmt: pc }), p.w === 0 ? bar('Thin or full', 'u', { min: .08, max: .5, fmt: pc }) : null, bar('Repeats every', 'r', { max: .5, fmt: v => v > .02 ? hz_(v) : 'no' }), bar('Fades in', 'a', { max: .5, fmt: v => v ? hz_(v) : 'no' }))));
  b.append(h('div', { class: 'row gGap' }, btn('Rename…', async () => { const r = await ask('Rename sound', [{ key: 'n', label: 'Name', value: s.name }]); if (r && r.n.trim()) { gameEdit(() => { soundsOf().find(s => s.id === id).name = r.n.trim(); }, 'Rename sound'); $('sheetTitle').textContent = r.n.trim(); renderSheet(); } }), btn('Duplicate', () => { const c = newSound(s.name + ' 2', p); popSheet(); openSound(c.id); }), btn('Save as WAV', () => deliver(wavBlob(Synth.sfx(p, 44100), 44100), safeName(s.name) + '.wav')), btn('Delete', () => { gameEdit(g => { project.sounds = soundsOf().filter(q => q.id !== id); for (const k of Object.keys(g.ev)) if (g.ev[k] === id) delete g.ev[k]; }, 'Delete sound'); popSheet(); toast(s.name + ' deleted · ↶ brings it back'); }, 'dan', 'trash')));
  requestAnimationFrame(draw);
}

/* ================= tunes ================= */
const SCALES = { bright: ['Bright', [0, 2, 4, 5, 7, 9, 11]], dark: ['Dark', [0, 2, 3, 5, 7, 8, 10]], brave: ['Brave', [0, 2, 4, 5, 7, 9, 10]], cool: ['Cool', [0, 2, 3, 5, 7, 9, 10]], eerie: ['Eerie', [0, 2, 3, 5, 7, 8, 11]] };
const TRACKS = [['Melody', '#ffcf40'], ['Chords', '#63c74d'], ['Bass', '#4aa3ff'], ['Drums', '#ff7ac0']], DRUM_NAMES = ['Kick', 'Snare', 'Hat', 'Tom', 'Crash'], PART_COLORS = ['#9bd35a', '#4aa3ff', '#ffcf40', '#ff7ac0', '#b48cff', '#ff9a4a', '#4fd6c4', '#e8455f'], letter = i => String.fromCharCode(65 + i);
const blankPart = () => [[], [], [], []], scaleOf = s => (SCALES[s.scale] || SCALES.bright)[1], keyOf_ = s => s.key || 0;
function newSong(feel) { const s = { id: nid(), name: 'Tune ' + (songsOf().length + 1), ...(feel ? makeTune(feel) : { bpm: 112, key: 0, scale: 'bright', pats: [blankPart()], order: [0], inst: ['Pulse', 'Pluck', 'Round', 'Chip'], vol: [1, 1, 1, 1] }) }; gameEdit(() => songsOf().push(s), 'New tune'); return s; }
// Pitches that belong to the key, low to high. Chords are named by their place in it.
function pitchRows(s, track) { if (track === 3) return [0, 1, 2, 3, 4]; if (track === 1) return [0, 1, 2, 3, 4, 5, 6]; const sc = scaleOf(s), out = [], base = keyOf_(s) + (track === 2 ? 24 : 48); for (let o = 0; o < (track === 2 ? 3 : 4); o++) for (const d of sc) { const n = base + o * 12 + d; if (n <= (track === 2 ? 60 : 96)) out.push(n); } return out; }
function chordNotes(s, deg) { const sc = scaleOf(s), at = i => sc[i % 7] + 12 * Math.floor(i / 7); return [0, 2, 4].map(k => { let n = 48 + keyOf_(s) + at(deg + k); while (n > 67) n -= 12; while (n < 53) n += 12; return n; }).sort((a, b) => a - b); }
function chordAt(s, notes) { const pcs = n => [...new Set(n.map(x => x % 12))].sort((a, b) => a - b).join(), k = pcs(notes); for (let d = 0; d < 7; d++) if (pcs(chordNotes(s, d)) === k) return d; return -1; }
function chordName(s, d) { const sc = scaleOf(s), at = i => sc[i % 7] + 12 * Math.floor(i / 7), r = at(d), t = at(d + 2) - r, f = at(d + 4) - r; return NOTES[(keyOf_(s) + r) % 12] + (t === 3 ? (f === 6 ? '°' : 'm') : f === 8 ? '+' : ''); }
// Whatever is stored becomes a list the grid can show: {s step, l length, r row}
function readTrack(s, notes, track) {
  if (track === 3) return notes.map(([a, p]) => ({ s: a, l: 1, r: p })); const rows = pitchRows(s, track);
  if (track === 1) { const at = new Map(); for (const [a, p, l] of notes) { if (!at.has(a)) at.set(a, { p: [], l: l || 1 }); at.get(a).p.push(p); } return [...at].map(([a, q]) => ({ s: a, l: q.l, r: chordAt(s, q.p), raw: q.p })); }
  return notes.map(([a, p, l]) => { const r = rows.indexOf(p); return { s: a, l: l || 1, r: r >= 0 ? r : rows.findIndex(x => x > p), raw: r >= 0 ? null : [p] }; });
}
function writeTrack(s, list, track) { const rows = pitchRows(s, track), out = []; for (const n of [...list].sort((a, b) => a.s - b.s || a.r - b.r)) if (track === 3) out.push([n.s, n.r, 1]); else if (n.raw) for (const p of n.raw) out.push([n.s, p, n.l]); else if (track === 1) for (const p of chordNotes(s, n.r)) out.push([n.s, p, n.l]); else out.push([n.s, rows[n.r], n.l]); return out; }
// A new key or mood keeps the tune: every note moves to the same step of the new scale.
function rekey(s, key, scale) { const next = { ...s, key, scale }; s.pats = s.pats.map(p => p.map((notes, t) => t === 3 ? notes : writeTrack(next, readTrack(s, notes, t).map(n => ({ ...n, raw: null, r: Math.max(0, n.r) })), t))); s.key = key; s.scale = scale; }

let tn = null; // the tune on the table
function openSong(id) {
  if (tn) closeTune(); const s = songsOf().find(s => s.id === id); if (!s) return; if (hearing) try { hearing.stop(); } catch {}
  const el = h('section', { id: 'tune', role: 'dialog', 'aria-label': 'Tune' }); document.body.append(el); tn = { id, el, at: 0, track: 0, half: 0, view: [null, 0, null, 0], len: 2, all: false, deck: null, start: H.cur, g: null }; tuneUI(); const f = () => { if (!tn) return; tuneTick(); tn.raf = requestAnimationFrame(f); }; f(); tn.size = new ResizeObserver(() => tn && !tn.g && tuneGrid()); tn.size.observe(tn.box);
}
const tuneSong = () => songsOf().find(s => s.id === tn.id), tunePart = s => { const o = s.order && s.order.length ? s.order : s.pats.map((_, i) => i); tn.at = clamp(tn.at, 0, o.length - 1); return clamp(o[tn.at], 0, s.pats.length - 1); };
function closeTune() { if (!tn) return; stopTune(); cancelAnimationFrame(tn.raf); tn.size.disconnect(); tn.el.remove(); tn = null; if (sheetBuild) renderSheet(); }
function tuneEdit(fn, label = 'Tune') { gameEdit(() => fn(tuneSong()), label); tuneUI(); tuneChanged(); }

function tuneUI() {
  const s = tuneSong(); if (!s) return closeTune(); const el = tn.el, pi = tunePart(s), order = s.order && s.order.length ? s.order : s.pats.map((_, i) => i), ib = (ic, label, fn, on, dis) => h('button', { type: 'button', class: 'ib' + (on ? ' on' : '') + (dis ? ' dis' : ''), 'aria-label': label, title: label, html: I(ic), onclick: fn }), at = tn.partsAt || 0;
  tn.cv = h('canvas'); tn.head = h('i', { class: 'tHead' }); tn.box = h('div', { class: 'tGrid' }, tn.cv, tn.head); tn.map = h('canvas', { class: 'tMap', role: 'button', 'aria-label': 'Other half of this part' }); const parts = h('div', { class: 'tParts' });
  el.innerHTML = ''; el.style.setProperty('--tc', TRACKS[tn.track][1]);
  el.append(h('div', { class: 'tTop' }, ib('back', 'Done', closeTune), h('button', { type: 'button', class: 'tName', onclick: renameTune }, s.name), ib('undo', 'Undo', () => { if (H.cur === tn.start) return toast('Nothing more to undo here'); undo(); tuneUI(); tuneChanged(); }, false, H.cur === tn.start), ib('redo', 'Redo', () => { redo(); tuneUI(); tuneChanged(); }, false, !canRedo()), ib('dots', 'More', tuneMenu)),
    h('div', { class: 'tTabs', role: 'tablist' }, TRACKS.map(([n, c], i) => h('button', { type: 'button', role: 'tab', 'aria-selected': i === tn.track ? 'true' : 'false', class: (i === tn.track ? 'on' : '') + (s.mute && s.mute[i] ? ' off' : ''), style: '--c:' + c, onclick: () => { if (i === tn.track) return voiceBox(); tn.track = i; tuneUI(); } }, n, i === tn.track ? h('small', {}, (s.mute && s.mute[i] ? 'muted' : (s.inst || [])[i] || '') + ' ▾') : null))),
    tn.box, h('div', { class: 'tMid' }, tn.map, tn.track % 2 ? null : h('div', { class: 'tOct' }, ib('down', 'Lower notes', () => shiftRows(-1)), ib('up', 'Higher notes', () => shiftRows(1)))),
    parts, h('div', { class: 'tBar' }, h('button', { type: 'button', class: 'tPlay', 'aria-label': tn.deck ? 'Stop' : 'Play', html: I(tn.deck ? 'stop' : 'play'), onclick: () => { if (tn.deck) { stopTune(); tuneUI(); } else playTune(); } }), segField([['', 'Part ' + letter(pi)], ['all', 'Whole tune']], tn.all ? 'all' : '', v => { tn.all = v === 'all'; if (tn.deck) playTune(); }), h('div', { class: 'stepper' }, holdBtn('−', () => tempo(-2), { 'aria-label': 'Slower' }), tn.bpm = h('b', {}, String(s.bpm)), holdBtn('+', () => tempo(2), { 'aria-label': 'Faster' }))));
  order.forEach((p, i) => { const c = h('button', { type: 'button', class: 'tPart' + (i === tn.at ? ' on' : ''), style: '--c:' + PART_COLORS[p % 8], 'aria-label': `Place ${i + 1}, part ${letter(p)}` }, letter(p)); longPress(c, () => { tn.at = i; tuneUI(); partMenu(); }, () => { if (i === tn.at) return partMenu(); tn.at = i; tuneUI(); if (tn.deck && !tn.all) playTune(); }); c.addEventListener('click', e => { if (!e.detail) { tn.at = i; tuneUI(); } }); parts.append(c); });
  parts.append(h('button', { type: 'button', class: 'tPart plus', 'aria-label': 'Add a part', html: I('plus'), onclick: addPart })); parts.scrollLeft = at; parts.onscroll = () => { if (tn) tn.partsAt = parts.scrollLeft; };
  if (s.pats.every(p => p.every(t => !t.length))) tn.box.append(h('div', { class: 'tStart' }, h('p', {}, 'Tap the grid to write, or start from a tune and change it:'), h('div', {}, Object.keys(FEELS).map(f => h('button', { type: 'button', class: 'btn', onclick: () => { gameEdit(() => Object.assign(tuneSong(), makeTune(f)), 'Start: ' + f); tn.at = 0; tn.all = true; tuneUI(); playTune(); } }, f)))));
  tn.map.onclick = e => { const r = tn.map.getBoundingClientRect(); tn.half = e.clientX > r.left + r.width / 2 ? 1 : 0; tuneGrid(); }; gridTouch(tn.box); if (tn.size) { tn.size.disconnect(); tn.size.observe(tn.box); } tuneGrid();
}
const renameTune = async () => { const r = await ask('Rename tune', [{ key: 'n', label: 'Name', value: tuneSong().name }]); if (r && r.n.trim() && tn) tuneEdit(s => { s.name = r.n.trim(); }, 'Rename tune'); };
function tempo(d) { const s = tuneSong(), v = clamp((s.bpm || 120) + d, 50, 220); gameEdit(() => { tuneSong().bpm = v; }, 'Tempo'); tn.bpm.textContent = v; clearTimeout(tn.slow); tn.slow = setTimeout(() => tn && tuneChanged(), 160); }
function shiftRows(d) { const s = tuneSong(), all = pitchRows(s, tn.track).length; tn.view[tn.track] = clamp((tn.view[tn.track] ?? 0) + d * 4, 0, Math.max(0, all - tn.rows)); tuneGrid(); }
function voiceBox() {
  const t = tn.track; dialog((box, close) => { const s = tuneSong(); box.append(h('h3', {}, TRACKS[t][0]), field('Instrument', segField(Object.keys(Synth.VOICES[t]).map(n => [n, n]), (s.inst || [])[t], v => { tuneEdit(s => { s.inst = [...(s.inst || [])]; for (let i = 0; i < 4; i++) s.inst[i] = s.inst[i] || Object.keys(Synth.VOICES[i])[0]; s.inst[t] = v; }, 'Instrument'); if (!tn.deck) hearNote(t, t === 3 ? 1 : t === 1 ? 0 : 7, 2); })),
    dragBar('Loudness', (s.vol || [])[t] ?? 1, { max: 1.5, step: .05, fmt: v => Math.round(v * 100) + '%', done: v => tuneEdit(s => { s.vol = [0, 1, 2, 3].map(i => (s.vol || [])[i] ?? 1); s.vol[t] = v; }, 'Loudness') }), toggleRow('Muted', null, () => !!(tuneSong().mute || [])[t], v => tuneEdit(s => { s.mute = [0, 1, 2, 3].map(i => (s.mute || [])[i] ? 1 : 0); s.mute[t] = v ? 1 : 0; if (!s.mute.some(Boolean)) delete s.mute; }, 'Mute')), h('div', { class: 'acts' }, h('button', { class: 'btn pri', onclick: () => close(null) }, 'Done'))); });
}
function tuneMenu() {
  menu(tuneSong().name, [{ label: 'Key and mood…', fn: keyBox }, { label: 'Write me another one…', fn: () => menu('What should it feel like?', Object.keys(FEELS).map(f => ({ label: f, fn: () => { gameEdit(() => Object.assign(tuneSong(), makeTune(f)), 'New tune: ' + f); tn.at = 0; tn.all = true; tuneUI(); playTune(); } }))) }, { label: 'Another melody over the same chords', fn: () => { tuneEdit(s => { const rnd = Math.random; s.pats = s.pats.map((p, i) => [inventMelody(s, p, i, rnd), p[1], p[2], p[3]]); }, 'New melody'); } },
    { label: 'Rename…', fn: renameTune }, { label: 'Duplicate', fn: () => { const c = { ...clone(tuneSong()), id: nid(), name: tuneSong().name + ' 2' }; gameEdit(() => songsOf().push(c), 'Duplicate tune'); openSong(c.id); } }, { label: 'Save as WAV', fn: async () => { const s = tuneSong(); toast('Making the file…'); deliver(wavBlob(await renderSong(s)), safeName(s.name) + '.wav'); } }, { label: 'Play it in the whole game', fn: () => { gameEdit(g => { g.song = tn.id; }, 'Music'); toast('Every room without its own tune plays this one'); } },
    { label: 'Delete', danger: true, fn: () => { const id = tn.id; closeTune(); gameEdit(g => { project.songs = songsOf().filter(s => s.id !== id); if (g.song === id) delete g.song; }, 'Delete tune'); if (sheetBuild) renderSheet(); toast('Tune deleted · ↶ brings it back'); } }]);
}
function keyBox() { dialog((box, close) => { const s = tuneSong(); box.append(h('h3', {}, 'Key and mood'), field('Mood', segField(Object.entries(SCALES).map(([k, v]) => [k, v[0]]), s.scale || 'bright', v => tuneEdit(s => rekey(s, keyOf_(s), v), 'Mood'))), field('Key', segField(NOTES.map((n, i) => [i, n]), keyOf_(s), v => tuneEdit(s => rekey(s, +v, s.scale || 'bright'), 'Key'))), h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { if (tn.deck) { stopTune(); tuneUI(); } else playTune(); } }, 'Play / stop'), h('button', { class: 'btn pri', onclick: () => close(null) }, 'Done'))); }); }
const orderOf = s => (s.order && s.order.length ? s.order : s.order = s.pats.map((_, i) => i));
function addPart() {
  const s = tuneSong(), pi = tunePart(s), put = (fn, label) => { tuneEdit(s => { const o = orderOf(s); o.splice(tn.at + 1, 0, fn(s)); tn.at++; }, label); };
  menu('After this part', [{ label: 'A copy of ' + letter(pi) + ' to change', fn: () => put(s => s.pats.push(clone(s.pats[pi])) - 1, 'Copy part') }, { label: 'An empty part', fn: () => put(s => s.pats.push(blankPart()) - 1, 'Empty part') }, ...s.pats.map((_, i) => ({ label: 'Part ' + letter(i) + ' again', fn: () => put(() => i, 'Repeat part') }))].slice(0, 9));
}
function partMenu() {
  const s = tuneSong(), pi = tunePart(s), o = orderOf(s), at = tn.at, swap_ = d => tuneEdit(s => { const o = orderOf(s);[o[at], o[at + d]] = [o[at + d], o[at]]; tn.at = at + d; }, 'Move part');
  menu(`Part ${letter(pi)}, place ${at + 1}`, [at > 0 ? { label: '← Play it earlier', fn: () => swap_(-1) } : null, at < o.length - 1 ? { label: '→ Play it later', fn: () => swap_(1) } : null, { label: 'Make it different from the other ' + letter(pi) + 's', fn: () => tuneEdit(s => { orderOf(s)[at] = s.pats.push(clone(s.pats[pi])) - 1; }, 'New version') }, { label: 'Another melody here', fn: () => tuneEdit(s => { s.pats[pi][0] = inventMelody(s, s.pats[pi], at, Math.random); }, 'New melody') }, { label: 'Clear ' + TRACKS[tn.track][0].toLowerCase(), fn: () => tuneEdit(s => { s.pats[pi][tn.track] = []; }, 'Clear track') },
    o.length > 1 ? { label: 'Take it out here', danger: true, fn: () => tuneEdit(s => { const o = orderOf(s), gone = o.splice(at, 1)[0]; if (!o.includes(gone)) { s.pats.splice(gone, 1); s.order = o.map(x => x > gone ? x - 1 : x); } }, 'Remove part') } : null]);
}

/* ---------- the grid ---------- */
function gridSize() {
  const w = tn.box.clientWidth, hh = tn.box.clientHeight, s = tuneSong(), all = pitchRows(s, tn.track).length, cols = w >= 450 ? 16 : 8, key = tn.track === 3 ? 41 : 33, rows = tn.track % 2 ? all : clamp(Math.floor(hh / 30), 5, Math.min(all, 15)); tn.rows = rows; tn.cols = cols;
  if (tn.view[tn.track] == null) { const list = readTrack(s, s.pats[tunePart(s)][tn.track], tn.track), lo = list.length ? Math.min(...list.map(n => n.r)) : tn.track === 2 ? 7 : 7; tn.view[tn.track] = clamp(lo - 1, 0, Math.max(0, all - rows)); }
  tn.view[tn.track] = tn.track % 2 ? 0 : clamp(tn.view[tn.track], 0, Math.max(0, all - rows)); return { w, h: hh, cols, rows, key, cw: (w - key) / cols, rh: hh / rows, low: tn.view[tn.track], from: cols === 16 ? 0 : tn.half * 8 };
}
function tuneGrid() {
  if (!tn || !tn.box || !tn.box.clientWidth) return; const s = tuneSong(); if (!s) return; const z = gridSize(), k = Math.min(3, devicePixelRatio || 1), cv = tn.cv, c = cv.getContext('2d'), t = tn.track, part = s.pats[tunePart(s)], list = tn.g ? tn.g.list : readTrack(s, part[t], t), rows = pitchRows(s, t), color = TRACKS[t][1];
  cv.width = Math.round(z.w * k); cv.height = Math.round(z.h * k); c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#14171d'; c.fillRect(0, 0, z.w, z.h); const Y = r => z.h - (r - z.low + 1) * z.rh, chords = readTrack(s, part[1], 1).filter(n => n.r >= 0).sort((a, b) => a.s - b.s), names = r => t === 3 ? DRUM_NAMES[r] : t === 1 ? chordName(s, r) : NOTES[rows[r] % 12];
  for (let r = z.low; r < z.low + z.rows; r++) for (let i = 0; i < z.cols; i++) { // lighter squares are notes of the chord that sounds there
    const st = z.from + i, ch = t === 0 || t === 2 ? chords.filter(n => n.s <= st).pop() || chords[0] : null, fits = ch && chordNotes(s, ch.r).some(p => p % 12 === rows[r] % 12), root = t !== 3 && t !== 1 && (rows[r] - keyOf_(s)) % 12 === 0; c.fillStyle = fits ? '#38435c' : Math.floor(st / 4) % 2 ? '#1d212a' : '#232833'; c.fillRect(z.key + i * z.cw + .5, Y(r) + .5, z.cw - 1, z.rh - 1); if (root) { c.fillStyle = '#ffffff10'; c.fillRect(z.key + i * z.cw + .5, Y(r) + .5, z.cw - 1, z.rh - 1); }
  }
  c.font = `600 ${t === 3 ? 11 : 12}px -apple-system,system-ui,sans-serif`; c.textBaseline = 'middle'; for (let r = z.low; r < z.low + z.rows; r++) { const root = t !== 3 && t !== 1 && (rows[r] - keyOf_(s)) % 12 === 0; c.fillStyle = root ? '#e8eaef' : '#8b93a3'; c.fillText(names(r), 4, Y(r) + z.rh / 2); }
  c.fillStyle = '#343944'; for (let i = 0; i <= z.cols; i += 4) c.fillRect(z.key + i * z.cw - .5, 0, 1, z.h);
  for (const n of list) {
    const x = z.key + (n.s - z.from) * z.cw, w = n.l * z.cw, y = Y(n.r); if (x + w <= z.key || x >= z.w || n.r < 0) continue; const left = Math.max(x, z.key), q = Math.min(x + w, z.w) - left; if (y < -z.rh || y > z.h) { c.fillStyle = color; c.globalAlpha = .6; c.fillRect(left + 2, y < 0 ? 0 : z.h - 4, q - 4, 4); c.globalAlpha = 1; continue; }
    c.fillStyle = color; c.beginPath(); if (c.roundRect) c.roundRect(left + 1.5, y + 1.5, q - 3, z.rh - 3, 6); else c.rect(left + 1.5, y + 1.5, q - 3, z.rh - 3); c.fill(); c.fillStyle = '#0005'; if (t !== 3 && x + w <= z.w) c.fillRect(x + w - 8, y + z.rh * .3, 2.5, z.rh * .4); if (tn.g && tn.g.n === n) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
    if (t === 1 && q > 26) { c.fillStyle = '#10130c'; c.fillText(chordName(s, n.r), left + 8, y + z.rh / 2); }
  }
  const m = tn.map, mc = m.getContext('2d'), mw = m.clientWidth, mh = m.clientHeight; if (!mw) return; m.width = mw * k; m.height = mh * k; mc.setTransform(k, 0, 0, k, 0, 0); mc.fillStyle = '#14171d'; mc.fillRect(0, 0, mw, mh); const step = mw / 16; // the whole part in small, all four tracks
  if (z.cols < 16) { mc.fillStyle = '#ffffff1c'; mc.fillRect(z.from * step, 0, 8 * step, mh); } part.forEach((notes, q) => { const l = readTrack(s, notes, q), n = pitchRows(s, q).length; mc.fillStyle = TRACKS[q][1]; mc.globalAlpha = q === t ? 1 : .4; for (const a of l) mc.fillRect(a.s * step + .5, 5 + q * ((mh - 10) / 4) + (1 - Math.max(0, a.r) / n) * ((mh - 10) / 4 - 3), Math.max(2, a.l * step - 1), 3); }); mc.globalAlpha = 1; if (z.cols < 16) { mc.strokeStyle = '#e8eaef'; mc.lineWidth = 1.5; mc.strokeRect(z.from * step + 1, 1, 8 * step - 2, mh - 2); }
}
// One finger writes: down makes a note, sliding right makes it longer, up or down changes it. Down on a note picks it up; a tap takes it away.
function gridTouch(box) {
  const cell = e => { const z = gridSize(), r = tn.box.getBoundingClientRect(), x = e.clientX - r.left - z.key, y = e.clientY - r.top; return { z, s: clamp(Math.floor(x / z.cw), 0, z.cols - 1) + z.from, r: clamp(z.low + z.rows - 1 - Math.floor(y / z.rh), z.low, z.low + z.rows - 1), onKey: x < -4 }; };
  const trim = g => { if (tn.track === 0) { g.list = g.base.filter(n => n === g.n || !(n.r === g.n.r && n.s < g.n.s + g.n.l && n.s + n.l > g.n.s)); return; } g.list = []; for (const n of g.base) { if (n === g.n) { g.list.push(n); continue; } if (n.s >= g.n.s && n.s < g.n.s + g.n.l) continue; if (n.s < g.n.s && n.s + n.l > g.n.s) g.list.push({ ...n, l: g.n.s - n.s }); else g.list.push(n); } }; // one chord and one bass note at a time
  ownTouch(box).addEventListener('pointerdown', e => {
    if (e.target.closest('button') || tn.g) return; e.preventDefault(); const st = box.querySelector('.tStart'); if (st) st.remove(); const s = tuneSong(), c = cell(e), t = tn.track, base = readTrack(s, s.pats[tunePart(s)][t], t); if (c.onKey) { hearNote(t, c.r, 2); return; } try { box.setPointerCapture(e.pointerId); } catch {}
    if (t === 3) { const on = !base.some(n => n.s === c.s && n.r === c.r); tn.g = { id: e.pointerId, list: base, on, r: c.r, seen: new Set() }; dab(c); return; }
    const hit = base.filter(n => n.r === c.r && c.s >= n.s && c.s < n.s + n.l).pop(), n = hit || { s: c.s, l: Math.min(tn.len, 16 - c.s), r: c.r }; if (!hit) base.push(n); n.raw = null; tn.g = { id: e.pointerId, base, list: base, n, hit: !!hit, x: e.clientX, y: e.clientY, l: n.l, r: n.r, moved: false }; trim(tn.g); hearNote(t, n.r, n.l); tuneGrid();
  });
  const dab = c => { const g = tn.g, k = c.s; if (g.seen.has(k)) return; g.seen.add(k); g.list = g.list.filter(n => !(n.s === c.s && n.r === g.r)); if (g.on) { g.list.push({ s: c.s, l: 1, r: g.r }); if (!tn.deck || g.seen.size === 1) hearNote(3, g.r, 1); } tuneGrid(); };
  box.addEventListener('pointermove', e => {
    const g = tn && tn.g; if (!g || g.id !== e.pointerId) return; if (tn.track === 3) return dab(cell(e)); const z = gridSize(), dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.moved && Math.hypot(dx, dy) < 9) return; g.moved = true;
    const all = pitchRows(tuneSong(), tn.track).length, l = clamp(g.l + Math.round(dx / z.cw), 1, 16 - g.n.s), r = clamp(g.r - Math.round(dy / z.rh), 0, all - 1); if (l === g.n.l && r === g.n.r) return; const was = g.n.r; g.n.l = l; g.n.r = r; trim(g); if (r !== was) hearNote(tn.track, r, l); tuneGrid();
  });
  const up = e => {
    const g = tn && tn.g; if (!g || g.id !== e.pointerId) return; tn.g = null; if (e.type === 'pointercancel') return tuneGrid(); const t = tn.track; let list = g.list, label = 'Notes'; if (t !== 3) { if (g.hit && !g.moved) { list = g.base.filter(n => n !== g.n); label = 'Remove note'; } else tn.len = g.n.l; }
    const s0 = tuneSong(), pi = tunePart(s0); lastEdit = null; gameEdit(() => { const s = tuneSong(); s.pats[pi][t] = writeTrack(s, list, t); }, label); const u = tn.el.querySelector('.tTop .dis[aria-label="Undo"]'); if (u) u.classList.remove('dis'); tuneGrid(); tuneChanged();
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
}
function hearNote(t, r, l) { const s = tuneSong(), pats = [blankPart()]; pats[0][t] = writeTrack(s, [{ s: 0, l: Math.min(l, 6), r }], t); earOnce(Synth.song({ bpm: 120, steps: 8, pats, inst: s.inst, vol: s.vol }, RATE)); }

/* ---------- the loop ---------- */
async function playTune() {
  if (!tn || !ear()) return; const me = tn, s = tuneSong(), job = me.job = {}, all = me.all, pi = tunePart(s), d = await renderSong(s, all ? -1 : pi); if (tn !== me || me.job !== job) return; const c = earAc, t = c.currentTime + .03, src = c.createBufferSource(), g = c.createGain(), dur = d.length / RATE, was = me.deck, what = all ? 'all' : 'p' + pi, off = was && was.what === what ? (((t - was.t0) % was.dur + was.dur) % was.dur) / was.dur * dur : 0;
  src.buffer = earBuffer(d); src.loop = true; src.connect(g); g.connect(earOut); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, t + .012); src.start(t, off); if (was) fadeDeck(was, t); me.deck = { src, g, t0: t - off, dur, what, n: all ? Synth.songOrder(s).length : 1 }; const b = me.el.querySelector('.tPlay'); b.innerHTML = I('stop'); b.setAttribute('aria-label', 'Stop');
}
function fadeDeck(k, t) { try { k.g.gain.cancelScheduledValues(t); k.g.gain.setValueAtTime(1, t); k.g.gain.linearRampToValueAtTime(0, t + .015); k.src.stop(t + .05); } catch {} }
function stopTune() { if (!tn) return; tn.job = null; if (tn.deck) fadeDeck(tn.deck, earAc.currentTime); tn.deck = null; }
function tuneChanged() { if (tn && tn.deck) playTune(); } // the loop goes on, with the new notes in it
function tuneTick() {
  const k = tn.deck, el = tn.head; if (!k || !tn.box.clientWidth) { el.style.display = 'none'; return; } const at = ((earAc.currentTime - (earAc.outputLatency || 0) - k.t0) % k.dur + k.dur) % k.dur / k.dur * k.n, i = Math.floor(at), st = (at - i) * 16;
  if (tn.all && !tn.g && i !== tn.seen) { tn.seen = i; [...tn.el.querySelectorAll('.tPart')].forEach((p, j) => p.classList.toggle('now', j === i)); } const here = !tn.all || i === tn.at, z = here ? gridSize() : null, x = here ? z.key + (Math.floor(st) - z.from) * z.cw : 0; el.style.display = here && x >= z.key && x < z.w ? 'block' : 'none'; if (here) { el.style.width = z.cw + 'px'; el.style.transform = `translateX(${x}px)`; }
}

/* ---------- something to start from ----------
   Chords first, then a rhythm that repeats, then a melody that lands on the chord when it matters. All of it ordinary notes to change. */
const FEELS = {
  Adventure: { scale: 'bright', keys: [0, 2, 7], bpm: [126, 140], prog: [[0, 4, 5, 3, 0, 4, 3, 4], [0, 3, 5, 4, 0, 3, 4, 0]], inst: ['Pulse', 'Pluck', 'Round', 'Chip'], bass: 'gallop', chords: 'stab', drums: 'rock', beats: [[0, 3, 6], [0, 2, 3, 6], [0, 4, 6, 7]] },
  Happy: { scale: 'bright', keys: [5, 7, 0], bpm: [108, 122], prog: [[0, 3, 4, 0, 0, 5, 1, 4], [0, 0, 3, 4, 5, 3, 4, 0]], inst: ['Flute', 'Pluck', 'Round', 'Soft'], bass: 'bounce', chords: 'offbeat', drums: 'light', beats: [[0, 2, 4, 6], [0, 2, 4], [0, 3, 4, 6]] },
  Calm: { scale: 'bright', keys: [2, 5, 9], bpm: [72, 86], prog: [[0, 5, 3, 4, 0, 5, 1, 4], [3, 0, 3, 4, 3, 0, 1, 0]], inst: ['Bell', 'Pad', 'Round', 'Soft'], bass: 'long', chords: 'long', drums: 'none', beats: [[0, 4], [0, 3, 4], [0, 6]] },
  Mystery: { scale: 'eerie', keys: [9, 4, 2], bpm: [84, 98], prog: [[0, 5, 3, 4, 0, 5, 4, 0], [0, 3, 0, 4, 5, 3, 4, 0]], inst: ['Reed', 'Organ', 'Growl', 'Soft'], bass: 'pulse', chords: 'long', drums: 'sparse', beats: [[0, 3], [0, 3, 6], [0, 5]] },
  Danger: { scale: 'dark', keys: [4, 9, 2], bpm: [148, 168], prog: [[0, 0, 5, 6, 0, 0, 3, 4], [0, 5, 6, 0, 0, 5, 3, 4]], inst: ['Saw', 'Pulse', 'Growl', 'Hard'], bass: 'drive', chords: 'stab', drums: 'drive', beats: [[0, 2, 3, 4, 6], [0, 1, 2, 4, 6], [0, 3, 4, 7]] },
  Night: { scale: 'cool', keys: [2, 9, 7], bpm: [88, 102], prog: [[0, 3, 0, 3, 6, 3, 4, 0], [0, 6, 3, 0, 0, 6, 3, 4]], inst: ['Reed', 'Pad', 'Pulse', 'Chip'], bass: 'bounce', chords: 'long', drums: 'light', beats: [[0, 3, 5], [0, 2, 5], [0, 5, 6]] },
};
const BASS = { gallop: [[0, 2, 0], [3, 1, 0], [4, 2, 7], [6, 2, 0]], bounce: [[0, 2, 0], [4, 2, 4]], long: [[0, 8, 0]], pulse: [[0, 3, 0], [6, 2, 0]], drive: [[0, 1, 0], [2, 1, 0], [3, 1, 0], [4, 1, 7], [6, 1, 0], [7, 1, 0]] }, CHORD = { stab: [[0, 2], [3, 1], [6, 2]], offbeat: [[2, 1], [6, 1]], long: [[0, 8]] };
const DRUM = { rock: [[0, 0], [8, 0], [10, 0], [4, 1], [12, 1], [0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]], light: [[0, 0], [8, 0], [4, 1], [12, 1], [2, 2], [6, 2], [10, 2], [14, 2]], sparse: [[0, 0], [11, 0], [8, 1], [4, 2], [12, 2]], drive: [[0, 0], [3, 0], [8, 0], [10, 0], [4, 1], [12, 1], [0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2], [15, 2]], none: [] };
function makeTune(feel, rnd = Math.random) {
  const F = FEELS[feel] || FEELS.Adventure, pick = l => l[Math.floor(rnd() * l.length)], s = { bpm: Math.round((F.bpm[0] + rnd() * (F.bpm[1] - F.bpm[0])) / 2) * 2, key: pick(F.keys), scale: F.scale, inst: F.inst.slice(), vol: [1, 1, 1, 1], pats: [], order: [0, 1, 0, 2, 0, 1, 0, 3] }, prog = pick(F.prog); s.beats = pick(F.beats);
  for (let i = 0; i < 4; i++) { const p = blankPart(); [prog[i * 2], prog[i * 2 + 1]].forEach((d, half) => { const at = half * 8; for (const [a, l] of CHORD[F.chords]) p[1].push(...writeTrack(s, [{ s: at + a, l, r: d }], 1)); const root = 24 + s.key + scaleOf(s)[d % 7]; for (const [a, l, up] of BASS[F.bass]) { let n = (root < 31 ? root + 12 : root) + (up === 7 ? 12 : up === 4 ? 7 : 0); if (up === 4 && !scaleOf(s).includes((n - s.key) % 12)) n = root < 31 ? root + 12 : root; p[2].push([at + a, n, l]); } }); p[3] = DRUM[F.drums].map(([a, n]) => [a, n, 1]); if (i === 3 && F.drums !== 'none') p[3].push([14, 1, 1], [15, 3, 1]); if (i === 0 && F.drums === 'drive') p[3].push([0, 4, 1]); s.pats.push(p); }
  s.pats.forEach((p, i) => { p[0] = inventMelody(s, p, i, rnd); }); delete s.beats; return s;
}
// Two halves that answer each other: the same rhythm moved along with the chords. It walks more than it stands, and rests on the chord.
function inventMelody(s, part, i, rnd) {
  const rows = pitchRows(s, 0), mid = rows.findIndex(p => p >= 65 + keyOf_(s) % 5), lo = mid - 3, hi = mid + 8, chords = readTrack(s, part[1], 1).filter(c => c.r >= 0).sort((a, b) => a.s - b.s), beats = s.beats || [[0, 3, 6], [0, 2, 4, 6], [0, 4, 6]][Math.floor(rnd() * 3)], out = [], up = rnd() < .5 ? 1 : -1;
  const bend = [0, 1, 2, 3, 4, 5, 6, 7].map(j => up * (j % 4 < 2 ? 1 : -1) * (1 + Math.floor(rnd() * 2.4))); let at = mid + [0, 2, 4, 5][Math.floor(rnd() * 4)], before = -1;
  for (let half = 0; half < 2; half++) {
    const ch = chords.filter(c => c.s < half * 8 + 8).pop(), tones = ch ? new Set(chordNotes(s, ch.r).map(p => p % 12)) : null, last = i % 4 === 3 && half === 1, list = last ? beats.slice(0, 2) : beats;
    list.forEach((b, j) => {
      let r = at + (j ? bend[j] : half ? -up : 0); if (r < lo) r = lo + (lo - r); if (r > hi) r = hi - (r - hi); const strong = b % 4 === 0 || j === list.length - 1;
      if (tones && strong) { let best = r, d = 99; for (let q = lo; q <= hi; q++) { if (!rows[q] || !tones.has(rows[q] % 12)) continue; const far = Math.abs(q - r) + (q === at ? 1.6 : 0) + (q === before ? .4 : 0) + (last && j === list.length - 1 && rows[q] % 12 !== keyOf_(s) % 12 ? 2 : 0); if (far < d) { d = far; best = q; } } r = best; }
      const next = j < list.length - 1 ? list[j + 1] : 8; out.push([half * 8 + b, rows[r], Math.max(1, Math.min(next - b, last && j ? 6 : 4))]); before = at; at = r;
    });
  } return out;
}
