'use strict';
/* Picksel — Poses: who somebody is in the game, what they do all the time and what else they can do, and a pose made with a finger.
   A pose is only a few directions (js/people.js): a hand goes where the finger takes it, and elbow and shoulder follow. */

const GOES = { stay: ['Idle', 'Talk'], player: ['Idle', 'Walk', 'Run', 'Jump', 'Fall', 'Hurt', 'Climb'] };
const ALWAYS = [['Idle', 'Stands'], ['Sit', 'Sits'], ['Cross', 'Sits cross-legged'], ['Reach', 'Reaches out'], ['Lie', 'Lies'], ['Eat', 'Eats'], ['Laugh', 'Laughs'], ['Talk', 'Talks'], ['Wave', 'Waves'], ['Cheer', 'Cheers'], ['Walk', 'Walks'], ['Run', 'Runs']];
const ALSO = [['Talk', 'Talk'], ['Wave', 'Wave'], ['Cheer', 'Cheer'], ['Laugh', 'Laugh'], ['Eat', 'Eat'], ['Sit', 'Sit'], ['Kick', 'Kick'], ['Walk', 'Walk'], ['Run', 'Run'], ['Jump', 'Jump'], ['Hurt', 'Get hurt']];
const IN_HAND = [['', 'Nothing'], ['icecream', 'Ice cream'], ['chips', 'Chips'], ['can', 'Drink'], ['bread', 'Bread'], ['ball', 'Ball'], ['bag', 'Bag'], ['flag', 'Flag']], FACES = [['', 'As always'], ['happy', 'Happy'], ['grin', 'Grins'], ['laugh', 'Laughs'], ['wow', 'Amazed'], ['sad', 'Sad'], ['angry', 'Angry'], ['hurt', 'Hurts']], LIMBS = ['arm', 'far', 'leg', 'back', 'lean', 'seat', 'dx'];
// The movements of a person as [name, what is different, what it is called], the one they do all the time first.
const doesOf = A => (pieceSet(A.made).moves || GOES.stay).map((m, i) => { const [n, more = {}, tag = i ? n : 'Idle'] = [m].flat(); return [n, more, tag]; });
const packMoves = list => list.map(([n, more, tag]) => Object.keys(more).length || tag !== n ? [n, more, tag] : n);
// Somebody in a pose, in small.
function posePic(look, pose, size, view = pose.view) {
  const L = { ...People.LOOK, ...look }, t = People.tallOf(L), W = 62, H_ = t + 12, b = new Board(W, H_); People.draw(b, 28, H_ - 4, L, pose, { view }); const k = Math.min(1, size / H_), c = lookAs(b.pixels(), W, H_); c.style.cssText = `width:${Math.round(W * k)}px;height:${Math.round(H_ * k)}px;image-rendering:${k < 1 ? 'auto' : 'pixelated'}`; return c;
}
const poseOf = ([n, more]) => { const M = People.MOVES[n]; return { view: M.view, ...M.frames[0], ...more }; };

/* ---------- the page: what they do ---------- */
function personDoes(b, st) {
  const { o, A } = lookOf(st), look = cleanLook(pieceSet(A.made).look), list = doesOf(A), [first, ...also] = list, p = paramsOf(A, o), one = o && !st.all && usesOf(A.id) > 1, set = (key, v) => one ? objChange(st.room, o.id, x => { x.p = { ...x.p, [key]: v }; }, A.name + ' behavior') : roleEdit(A, r => { r[key] = v || undefined; }, A.name + ' behavior');
  const moves = (l, label) => { lookPut(st, { o: { moves: packMoves(l) } }, label); renderSheet(); }, posed = LIMBS.some(k => k in first[1]), known = [['scenery', 'Stands there'], ['talk', 'Talks'], ['player', 'Is played']];
  if (p.k !== 'player') b.append(field('All the time', strip(...ALWAYS.map(([n, name]) => pickBtn(n === first[0], () => { const { hold, view, face } = first[1], keep = Object.fromEntries(Object.entries({ hold, view, face }).filter(([, v]) => v)); moves([[n, keep, 'Idle'], ...also], name); }, posePic(look, poseOf([n, n === first[0] ? first[1] : {}]), 64), name)))), btn(posed ? 'Change the pose' : 'Pose with a finger', () => pushSheet('pose', 'Pose', c => poseSheet(c, st)), 'full', 'pose'));
  b.append(field('In the game', segField(known.some(([k]) => k === p.k) ? known : [[p.k, ROLE_NAMES[p.k][0]], ...known], p.k, v => { personIs(st, v); renderSheet(); }), p.k === 'player' ? 'Stands, walks, runs, jumps, falls, climbs and gets hurt by themselves. Speed and jumps are under Behavior.' : null));
  if (p.k === 'talk') b.append(field('Name', lineField(p.name || '', v => set('name', v), 'Shown over what they say')), field('Says', textField(p.text || '', v => set('text', v), 'What you read when you talk to them')));
  b.append(field('Can also', strip(...ALSO.filter(([n]) => p.k !== 'player' || !GOES.player.includes(n)).map(([n, name]) => { const on = also.some(m => m[0] === n); return pickBtn(on, () => moves(on ? list.filter((m, i) => !i || m[0] !== n) : [...list, [n, {}, n]], name), posePic(look, poseOf([n, {}]), 64), name); })), 'A rule can ask for these: “Plays an animation”.'));
}
// One tap says who somebody is, and they get what this needs: the movements of a player, words to say.
function personIs(st, who) {
  const { o, A } = lookOf(st), was = paramsOf(A, o).k, room = st.room; if (was === who) return; together(A.name + ': ' + roleName(who), () => {
    const list = packMoves(doesOf(A)), have = list.map(m => [m].flat()[0]), moves = who === 'player' ? [...GOES.player, ...list.filter((m, i) => i && !GOES.player.includes([m].flat()[0]))] : was === 'player' ? GOES.stay : who === 'talk' && !have.includes('Talk') ? [...list, 'Talk'] : null;
    const B = lookPut(st, { o: { ...(moves ? { moves } : {}), ground: who === 'player' ? 0 : PIECES.person.o.ground } }) || A, q = room && room.objects.find(x => x.id === st.id), one = q && (!st.all || who === 'player') && usesOf(B.id) > 1; setRole(B, one ? q : null, room, who); if (!q) return; // there are two of them, and still only one is played
    const others = who === 'player' ? room.objects.filter(x => x.id !== q.id && paramsOf(objSrc(x), x).k === 'player') : []; for (const x of others) { setRole(objSrc(x), x, room, 'scenery'); if (!x.back) objChange(room, x.id, v => { v.back = true; }, 'Behind'); toast(objSrc(x).name + ' stands there now'); } // one at a time is played
    if (!!q.back === (who === 'player')) objChange(room, q.id, x => { x.back = who !== 'player'; }, 'In front');
  });
}

/* ---------- a pose, by finger ---------- */
function poseSheet(b, st) {
  const q = lookOf(st); if (!q) return popSheet(); const [first, ...also] = doesOf(q.A), more = first[1], set = (c, label = 'Pose') => { const m = { ...more, ...c }; for (const k of Object.keys(m)) if (m[k] == null || m[k] === '') delete m[k]; lookPut(st, { o: { moves: packMoves([[first[0], m, 'Idle'], ...also]) } }, label); };
  b.append(poseStage(st, first, set), h('p', { class: 'gHint gMid' }, 'Drag a hand, a foot, the head or the hips.'));
  if (LIMBS.some(k => k in more)) b.append(btn('As before', () => { set(Object.fromEntries(LIMBS.map(k => [k, null]))); renderSheet(); }, 'full', 'undo'));
  b.append(field('In the hand', strip(...IN_HAND.map(([k, name]) => { const w = new Board(34, 34); if (k) People.HOLD[k](w, 13, 18); const c = lookAs(w.pixels(), 34, 34); c.style.cssText = 'width:51px;height:51px;image-rendering:pixelated'; return pickBtn((more.hold || '') === k, () => { set({ hold: k }); renderSheet(); }, c, name); }))));
  const look = cleanLook(pieceSet(q.A.made).look); b.append(field('Face', strip(...FACES.map(([k, name]) => pickBtn((more.face || '') === k, () => { set({ face: k }); renderSheet(); }, bodyPic({ ...People.LOOK, ...look, ...(k ? { face: k } : {}) }, 60, true), name)))), field('Looks', segField([['side', 'Sideways'], ['front', 'At us'], ['back', 'Away']], more.view || People.MOVES[first[0]].view || 'side', v => { set({ view: v === (People.MOVES[first[0]].view || 'side') ? '' : v }); renderSheet(); })));
}
const POSE_JOINTS = ['back', 'far', 'root', 'head', 'leg', 'arm'];
function poseStage(st, first, set) {
  const { o, A } = lookOf(st), L = { ...People.LOOK, ...cleanLook(pieceSet(A.made).look) }, W = 86, H_ = People.tallOf(L) + 30, z = Math.max(2, Math.floor(Math.min((innerWidth - 24) / W, innerHeight * .46 / H_))), fx = W >> 1, fy = H_ - 10, d = Math.min(3, devicePixelRatio || 1), way = o && o.flip ? -1 : 1;
  const pic = h('canvas', { width: W, height: H_, 'aria-hidden': 'true' }), dots = h('canvas', { width: W * z * d, height: H_ * z * d, 'aria-hidden': 'true' }), box = h('div', { class: 'poseBox', role: 'img', 'aria-label': 'The pose. Drag a hand, a foot, the head or the hips' }, pic, dots), g = pic.getContext('2d'), c = dots.getContext('2d'); box.style.cssText = `width:${W * z}px;height:${H_ * z}px`; if (way < 0) pic.style.transform = 'scaleX(-1)';
  let more = first[1], J = null, held = null, due = 0; const at = k => k === 'head' ? People.headOf(J, 21) : k === 'root' ? J.root : k === 'arm' || k === 'far' ? J[k].h : J[k].foot, spot = k => { const [x, y] = at(k), X = (x + fx) * z; return [way < 0 ? W * z - X : X, (y + fy) * z]; };
  const show = () => {
    due = 0; const m = new Board(W, H_), pose = poseOf([first[0], more]); J = People.draw(m, fx, fy, L, pose, { view: pose.view }); const px = m.pixels(); g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer, px.byteOffset, px.byteLength), W, H_), 0, 0);
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W * z, H_ * z); c.fillStyle = '#ffffff2e'; c.fillRect(0, fy * z, W * z, 1); for (const k of POSE_JOINTS) { if (held && held.k !== k) continue; const [x, y] = spot(k), far = k === 'far' || k === 'back'; for (const [w, s] of [[5, '#14200ab0'], [2.5, held ? '#9bd45b' : far ? '#ffffff90' : '#fff']]) { c.beginPath(); c.arc(x, y, held ? 17 : far ? 7 : 9, 0, 7); c.lineWidth = w; c.strokeStyle = s; c.stroke(); } } // rings, so that nothing is hidden, and only the one that is held while it moves
  };
  const place = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.onpointerdown = e => { if (held) return; const [x, y] = place(e), near = POSE_JOINTS.map(k => { const [a, q] = spot(k); return [Math.hypot(a - x, q - y) + (k === 'far' || k === 'back' ? 6 : 0), k]; }).sort((m, n) => m[0] - n[0])[0]; if (near[0] > 70) return; e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch {} held = { k: near[1], id: e.pointerId, x, y, from: at(near[1]), pose: poseOf([first[0], more]), more, moved: false }; show(); };
  box.onpointermove = e => { if (!held || e.pointerId !== held.id) return; const [x, y] = place(e), dx = (x - held.x) / z * way, dy = (y - held.y) / z; if (!held.moved && Math.hypot(dx, dy) * z < 4) return; held.moved = true; more = { ...held.more, ...People.reach(L, held.pose, held.k, [held.from[0] + dx, held.from[1] + dy]) }; if (!due) due = requestAnimationFrame(show); };
  const end = keep => e => { if (!held || e.pointerId !== held.id) return; const q = held; held = null; if (due) { cancelAnimationFrame(due); due = 0; } if (!keep || !q.moved) { more = q.more; return show(); } show(); set(more); renderSheet(); };
  box.onpointerup = end(true); box.onpointercancel = end(false); show(); return box;
}
