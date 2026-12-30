// Pip: a thumb, a pair of eyes, and six feet that stick to anything.
import * as T from 'three';
import { U } from './gfx.js';
import { Bug, Mover } from './bug.js';
import { clamp, damp, lerp, ss } from './world.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), q = new T.Quaternion(), a = V(), b = V(), c = V(), e = V(), dw = V(), ROOM = [[0, .5], [.45, .1], [-.45, .1], [0, -.3], [.8, .3], [-.8, .3], [0, 1.4]];

export class Input {
  constructor(el, stick) {
    this.x = this.y = 0; this.dx = this.dy = 0; this.taps = 0; this.keys = new Set(); this.on = false; this.el = el; const P = this.p = new Map(), knob = stick.firstElementChild;
    const down = ev => { if (!this.on) return; ev.preventDefault(); el.setPointerCapture?.(ev.pointerId); const touch = ev.pointerType !== 'mouse', left = touch && ev.clientX < innerWidth * .55 && ![...P.values()].some(p => p.s); P.set(ev.pointerId, { s: left, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, t: performance.now(), m: 0 }); };
    const move = ev => { const p = P.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY; p.m = Math.max(p.m, Math.hypot(p.x - p.x0, p.y - p.y0)); if (!p.s) { this.dx += dx; this.dy += dy; return; } const R = 52; let X = p.x - p.x0, Y = p.y - p.y0, l = Math.hypot(X, Y); if (l > R * 1.25) { p.x0 += X * (1 - R * 1.25 / l); p.y0 += Y * (1 - R * 1.25 / l); X = p.x - p.x0; Y = p.y - p.y0; l = Math.hypot(X, Y); } const k = l < 9 ? 0 : Math.min(1, (l - 9) / (R - 14)) / l; this.x = X * k; this.y = -Y * k; if (l > 9) { stick.classList.add('on'); stick.style.transform = `translate(${p.x0}px,${p.y0}px)`; knob.style.transform = `translate(${X * Math.min(1, R / l)}px,${Y * Math.min(1, R / l)}px)`; } };
    const up = ev => { const p = P.get(ev.pointerId); if (!p) return; P.delete(ev.pointerId); if (p.s) { this.x = this.y = 0; stick.classList.remove('on'); } if (ev.type === 'pointerup' && p.m < 10 && performance.now() - p.t < 350) this.taps++; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', ev => ev.preventDefault()); el.addEventListener('wheel', ev => { ev.preventDefault(); this.zoom = clamp((this.zoom ?? 0) + ev.deltaY * .002, -.35, .6); }, { passive: false });
    addEventListener('keydown', ev => { if (ev.repeat || ev.metaKey || ev.ctrlKey) return; const k = ev.key.toLowerCase(); this.keys.add(k); if (this.on && (k === 'e' || k === ' ' || k === 'enter') && !(document.activeElement?.tagName === 'BUTTON')) { this.taps++; ev.preventDefault(); } if (k.startsWith('arrow')) ev.preventDefault(); this.kb = true; }); addEventListener('keyup', ev => this.keys.delete(ev.key.toLowerCase())); addEventListener('blur', () => { this.keys.clear(); P.clear(); this.x = this.y = 0; stick.classList.remove('on'); });
  }
  read() { const k = this.keys, h = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0), v = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0); if (h || v) { const l = Math.hypot(h, v), s = k.has('shift') ? .4 : 1; return [h / l * s, v / l * s]; } if (this.force) return this.force; return [this.x, this.y]; }
}

export class Player {
  constructor(g) {
    this.g = g; this.w = g.w; this.bug = new Bug(g.w, 'pip').add(g.w.scene); this.m = new Mover(g.w, .4); this.m.minY = -2; this.qf = new T.Quaternion(); this.un0 = V(0, 1, 0); this.sp = 0; this.speed = 0; this.dir = V(0, 0, -1); this.mode = 'walk'; this.hop = 0; this.hv = 0; this.carry = [];
    this.yaw = 0; this.pitch = .34; this.dist = 9; this.d = 9; this.tgt = V(); this.eye = V(); this.cu = V(0, 1, 0); this.shot = null; this.sk = 0; this.shake = 0; this.see = 0; this.bug.onStep = (p, i) => { if (this.sp > 1) g.snd.step(this.hard); if (g.w.onPond(p)) { g.w.ripple(p.x, p.z, .45); if (i % 3 === 0) g.snd.plop(); } };
  }
  put(x, z, yaw = 0, y) { this.m.set(x, z, y); this.dir.set(Math.sin(yaw), 0, Math.cos(yaw)); this.bug.place(this.m.p, this.dir, this.m.n); this.yaw = yaw; this.tgt.copy(this.m.p); }
  get pos() { return this.bug.pos; }
  // stick up means "away from the camera", and on a wall that means up the wall
  move(dt, ix, iy) {
    if (this.goal) { this.auto(dt); return; }
    const l = Math.min(1, Math.hypot(ix, iy)), B = this.bug, m = this.m; const want = l * 8.6 * (this.slow ?? 1); this.sp = damp(this.sp, want, want > this.sp ? 9 : 14, dt);
    if (l > .02) { a.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).negate(); b.set(-a.z, 0, a.x); c.copy(a).multiplyScalar(iy).addScaledVector(b, ix).normalize(); const fw = dw.copy(a), n = m.n, wl = Math.hypot(n.x, n.z), into = wl > .01 ? -(n.x * fw.x + n.z * fw.z) / wl : 0; c.applyQuaternion(this.frame(dt));
      // on anything steep, forward is straight up it (or straight down the far side), so a thin stem doesn't turn Pip round it
      const steep = ss(.8, .5, Math.abs(n.y)) * ss(.02, .22, Math.abs(into)); if (steep > 0) { a.copy(UP).addScaledVector(n, -n.y).normalize(); b.crossVectors(a, n); if (b.x * -fw.z + b.z * fw.x < 0) b.negate(); dw.copy(a).multiplyScalar(iy * Math.sign(into)).addScaledVector(b, ix); if (dw.lengthSq() > 1e-4) c.lerp(dw.normalize(), steep); }
      if (steep < .5) m.tangent(c, c); c.normalize(); this.dir.lerp(c, 1 - Math.exp(-(13 + 45 * steep) * dt)); if (this.dir.lengthSq() < .01) this.dir.copy(c); if (steep < .5) m.tangent(this.dir, this.dir); this.dir.normalize(); }
    let gone = 0; if (this.sp > .05) gone = m.go(this.dir, this.sp * dt); if (gone < this.sp * dt * .3) this.sp *= .7; m.smooth(dt, 10); this.speed = gone / Math.max(dt, 1e-3);
    B.fwd.lerp(this.dir, 1 - Math.exp(-14 * dt)); B.up.copy(m.un); B.pos.lerp(m.p, 1 - Math.exp(-26 * dt)); if (B.pos.distanceTo(m.p) > 2) B.pos.copy(m.p);
    if (this.hop > 0 || this.hv > 0) { this.hv -= 34 * dt; this.hop += this.hv * dt; if (this.hop <= 0) { this.hop = 0; this.hv = 0; B.bounce(1.6); this.g.snd.step(true); } B.pose.y = this.hop; B.legMode = this.hop > .12 ? 'tuck' : 'walk'; } else { B.pose.y = damp(B.pose.y, 0, 20, dt); if (B.legMode === 'tuck') { B.legMode = 'walk'; } }
    this.yaw -= ix * l * dt * 1.15 * (this.turning ? 0 : 1);
  }
  // which way is "forward" on a wall or a ceiling: carried along as the ground tilts, and eased back to true whenever it isn't overhead
  frame(dt) { const n = this.m.un, f = this.qf; q.setFromUnitVectors(this.un0, n); f.premultiply(q); this.un0.copy(n); if (n.y > -.35) { q.setFromUnitVectors(UP, n); f.slerp(q, 1 - Math.exp(-(n.y > .3 ? 14 : 6) * dt)); } return f.normalize(); }
  // the story walks Pip somewhere
  auto(dt) { const m = this.m, B = this.bug, d = a.copy(this.goal).sub(m.p).setY(0).length(); this.gt = (this.gt || 0) + dt; const lim = this.goalFor || 4; if (d < .3 || this.gt > lim) { if (this.gt > lim && !this.goalFor) m.set(this.goal.x, this.goal.z); this.goal = null; this.goalFor = 0; this.gt = 0; this.sp = 0; return; } a.normalize(); m.tangent(a, a).normalize(); this.dir.lerp(a, 1 - Math.exp(-10 * dt)); m.tangent(this.dir, this.dir).normalize(); m.go(this.dir, Math.min(d, 6 * dt)); m.smooth(dt, 10); B.fwd.copy(this.dir); B.up.copy(m.un); B.pos.lerp(m.p, 1 - Math.exp(-26 * dt)); }
  turnTo(p, dt) { a.copy(p).sub(this.pos); this.m.tangent(a, a); if (a.lengthSq() > .02) { this.dir.lerp(a.normalize(), 1 - Math.exp(-7 * dt)); this.m.tangent(this.dir, this.dir).normalize(); } }
  // on somebody's back
  hold(o, y, z) { const l = V(0, y, z), p = V(); this.mode = 'ride'; this.bug.legMode = 'sit'; this.seat = () => ({ p: o.bug.toW(l, p), f: o.bug.fwd, u: o.bug.up }); this.g.riding = null; }
  riding(dt) { const s = this.seat?.(), B = this.bug; if (!s) return; B.pos.copy(s.p); B.up.copy(s.u); B.fwd.copy(s.f); this.dir.copy(s.f); B.pose.y = damp(B.pose.y, 0, 9, dt); B.legMode = 'sit'; this.speed = 0; const w = Math.atan2(s.f.x, s.f.z); let d = w - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.tt = this.turning ? 1.6 : Math.max(0, (this.tt || 0) - dt); if (!this.tt) this.yaw += d * (1 - Math.exp(-1.5 * dt)); }
  drop(x, y) { this.mode = 'walk'; this.far = 1; this.deep = 1; this.bug.legMode = 'walk'; const z = -y; this.m.set(x, z); this.bug.pos.copy(this.m.p); this.bug.up.copy(this.m.un); this.dir.copy(this.bug.fwd); this.m.tangent(this.dir, this.dir).normalize(); this.bug.plant(); this.bug.bounce(2); this.g.riding = null; this.sp = 0; }
  jump(v = 7.5) { if (this.hop > 0) return false; this.hv = v; this.hop = .01; this.bug.S.v_sq = 3; this.g.snd.boing(1.5); return true; }
  camera(dt, cam, inp) {
    const g = this.g, w = this.w, B = this.bug; this.yaw -= inp.dx * .0052; this.pitch = clamp(this.pitch + inp.dy * .0036, -.05, 1.25); this.turning = Math.abs(inp.dx) > .5; inp.dx = inp.dy = 0; if (inp.keys.has('q')) this.yaw += dt * 1.8; if (inp.keys.has('r')) this.yaw -= dt * 1.8;
    const port = cam.aspect < 1, up = B.up, want = (port ? 10.6 : 9.4) * (1 + (inp.zoom || 0)) * (this.far ?? 1); a.copy(B.pos).addScaledVector(up, (port ? 2.1 : 1.6) + this.hop * .5); { const k = (port ? 2.1 : 1.6) + this.hop * .5, r = w.ray(e.copy(B.pos).addScaledVector(up, .5), up, k); if (r && r.distance < k - .15) a.copy(e).addScaledVector(up, Math.max(0, r.distance - .35)); } const kt = this.mode === 'ride' ? 14 : 9; this.tgt.lerp(a, 1 - Math.exp(-kt * dt)); if (this.tgt.distanceTo(a) > 6) this.tgt.copy(a);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch); a.set(-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp); const side = 1 - clamp(up.y); this.cu.lerp(up, 1 - Math.exp(-4 * dt)); const f = a.dot(this.cu); if (f < .42) { a.addScaledVector(this.cu, (.42 - f) * 1.25); a.normalize(); } if (side > .3) a.y += .12, a.normalize();
    // keep the lens out of the furniture
    let d = want; const h = w.ray(this.tgt, a, want + .6); if (h) d = Math.max(1.9, h.distance - .55);
    // boxed in: look for a roomier angle close to the one you chose
    if (d < 3.6) { let bd = d; c.copy(a); for (const [ry, ly] of ROOM) { const cs = Math.cos(ry), sn = Math.sin(ry); e.set(a.x * cs + a.z * sn, a.y + ly, a.z * cs - a.x * sn).normalize(); const r = w.ray(this.tgt, e, want + .6), k = r ? r.distance - .55 : want; if (k > bd + .6) { bd = k; c.copy(e); if (k > 5) break; } } a.copy(c); d = bd; }
    this.d = d < this.d ? damp(this.d, d, 16, dt) : damp(this.d, d, 2.2, dt); b.copy(this.tgt).addScaledVector(a, this.d); const near = w.closest(b, .7); if (near && near.distance < .6) { c.copy(b).sub(near.point); if (c.lengthSq() > 1e-6) b.addScaledVector(c.normalize(), .6 - near.distance); }
    this.eye.lerp(b, 1 - Math.exp(-18 * dt)); if (this.eye.distanceTo(b) > 14) this.eye.copy(b); { const L = c.copy(this.eye).sub(this.tgt).length(), r = L > .1 && w.ray(this.tgt, c.divideScalar(L), L + .3); if (r) this.eye.copy(this.tgt).addScaledVector(c, Math.max(1.5, r.distance - .32)); } c.copy(this.tgt); let foc = this.eye.distanceTo(this.tgt), fov = port ? 60 : 44;
    // a story shot blends over the top of the ordinary camera
    if (this.shot) { this.sk = Math.min(1, this.sk + dt / (this.shot.in ?? .9)); this.last = this.shot; } else this.sk = Math.max(0, this.sk - dt / .8); const s = this.last, k = ss(0, 1, this.sk);
    if (s && k > 0) { const E = s.live ? s.live(dt) : s; const g1 = g.still ? 0 : .06, t = U.uTime.value; e.copy(E.eye); e.x += Math.sin(t * .31) * g1; e.y += Math.sin(t * .43) * g1; if (this.cutTo) { this.sk = 1; this.cutTo = false; } b.copy(this.eye).lerp(e, k); c.lerp(E.at, k); foc = lerp(foc, E.focus ?? e.distanceTo(E.at), k); fov = lerp(fov, (E.fov ?? 40) * (port ? 1.32 : 1), k); } else b.copy(this.eye);
    cam.position.copy(b); cam.up.set(0, 1, 0); cam.lookAt(c); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); g.post.focus.value = damp(g.post.focus.value, foc * (this.deep || 1), 8, dt); this.lookAt = c;
    a.copy(B.pos).addScaledVector(up, 1.1).project(cam); const W = g.post.w, H = g.post.h; e.copy(B.pos).applyMatrix4(cam.matrixWorldInverse); U.uSee.value.set((a.x * .5 + .5) * W, (a.y * .5 + .5) * H, s && k > .5 ? foc : -e.z, H);
  }
}
