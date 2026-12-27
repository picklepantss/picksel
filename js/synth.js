'use strict';
/* Picksel — Sound chip. Numbers in, samples out: no recordings, no downloads, identical everywhere.
   Self-contained, because exported games carry this function with them. */
function pickselSynth() {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  const WAVES = ['Pulse', 'Triangle', 'Saw', 'Sine', 'Noise'];

  /* One sound effect.
     w wave · p pitch (note number) · s slide (semitones by the end) · q note steps [semitones…] · qt seconds per step
     a attack · h hold · d decay · k punch · v vibrato · u pulse width · r repeat (seconds) · c crush · l low-pass · g volume */
  const BLANK = { w: 0, p: 60, s: 0, q: [], qt: .07, a: 0, h: .06, d: .18, k: 0, v: 0, u: .5, r: 0, c: 0, l: 0, g: .6 };
  const PRESETS = {
    Jump: { w: 0, p: 57, s: 14, h: .05, d: .16, u: .35 },
    Coin: { w: 0, p: 83, q: [0, 5], qt: .07, h: .08, d: .3, u: .5, g: .45 },
    Hurt: { w: 2, p: 58, s: -20, h: .04, d: .22, k: .4, c: .3 },
    Shoot: { w: 0, p: 84, s: -34, h: .02, d: .14, u: .25, g: .4 },
    Boom: { w: 4, p: 52, s: -20, h: .08, d: .5, k: .6, l: .35, g: .8 },
    Power: { w: 0, p: 64, q: [0, 4, 7, 12], qt: .075, h: .24, d: .35, v: .2, u: .4, g: .5 },
    Blip: { w: 1, p: 76, h: .015, d: .05, g: .55 },
    Door: { w: 1, p: 50, q: [0, -5], qt: .1, h: .14, d: .16, l: .2, g: .8 },
    Step: { w: 4, p: 66, h: .006, d: .035, l: .5, g: .3 },
    Spring: { w: 1, p: 52, s: 26, h: .06, d: .24, v: .5, g: .8 },
    Splash: { w: 4, p: 78, s: -26, a: .01, h: .05, d: .3, l: .45, g: .5 },
    Swim: { w: 4, p: 60, s: 16, a: .03, h: .02, d: .12, l: .6, g: .35 },
    Land: { w: 4, p: 48, s: -8, h: .01, d: .07, l: .6, g: .4 },
    Talk: { w: 0, p: 72, h: .012, d: .03, u: .5, l: .3, g: .25 },
    Win: { w: 0, p: 67, q: [0, 4, 7, 12, 7, 12], qt: .11, h: .55, d: .6, v: .15, u: .4, g: .5 },
    Lose: { w: 1, p: 60, q: [0, -1, -2, -7], qt: .16, h: .5, d: .7, v: .3, g: .8 },
  };
  const full = p => Object.assign({}, BLANK, p);
  function lfsr(seed = 0x5eed) { let s = seed; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; }; }
  // Band-limits the corners of pulse and saw waves, so high notes ring instead of hiss.
  const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
  function wave(w, ph, dt, u) {
    if (w === 1) return 4 * Math.abs(ph - .5) - 1;
    if (w === 2) return 2 * ph - 1 - blep(ph, dt);
    if (w === 3) return Math.sin(ph * 6.283185307);
    let p2 = ph + 1 - u; if (p2 >= 1) p2 -= 1;
    return (ph < u ? 1 : -1) + blep(ph, dt) - blep(p2, dt);
  }
  function sfx(params, sr = 32000) {
    const p = full(params), len = clamp(p.a + p.h + p.d, .01, 4), n = Math.ceil(len * sr), out = new Float32Array(n), rnd = lfsr();
    let ph = 0, held = rnd(), low = 0, crush = 0;
    const cut = p.l ? .02 + (1 - p.l) ** 3 * .9 : 1, every = 1 + Math.round(p.c * 14);
    for (let i = 0; i < n; i++) {
      const t = i / sr, tr = p.r > .02 ? t % p.r : t, prog = p.r > .02 ? tr / p.r : t / len;
      const st = p.q.length ? p.q[Math.min(p.q.length - 1, Math.floor(tr / p.qt))] : 0;
      const f = clamp(hz(p.p + st + p.s * prog + (p.v ? Math.sin(t * 44) * p.v * 1.6 : 0)), 12, sr * .45), dt = f / sr;
      ph += p.w === 4 ? dt * 12 : dt; if (ph >= 1) { ph -= Math.floor(ph); held = rnd(); }
      let v = p.w === 4 ? held : wave(p.w, ph, dt, clamp(p.u, .06, .94));
      if (cut < 1) { low += (v - low) * cut; v = low; }
      if (every > 1) { if (i % every === 0) crush = Math.round(v * 6) / 6; v = crush; }
      const e = t < p.a ? t / p.a : t < p.a + p.h ? 1 + p.k * (1 - (t - p.a) / Math.max(p.h, .001)) : (1 - (t - p.a - p.h) / Math.max(p.d, .001)) ** 1.6;
      out[i] = clamp(v * e * p.g * .5, -1, 1);
    }
    return out;
  }
  // A neighbor of a sound: same character, different throat.
  function mutate(params, amount = .3, rnd = Math.random) {
    const p = full(params), j = (v, r) => v + (rnd() * 2 - 1) * r * amount;
    return tidy({ ...p, p: Math.round(clamp(j(p.p, 24), 28, 100)), s: Math.round(clamp(j(p.s, 40), -48, 48)), h: clamp(j(p.h, .2), .005, 1), d: clamp(j(p.d, .5), .02, 1.5), u: clamp(j(p.u, .6), .1, .9), v: clamp(j(p.v, .6), 0, 1), l: clamp(j(p.l, .5), 0, .9), qt: clamp(j(p.qt, .1), .03, .3), k: clamp(j(p.k, .6), 0, 1) });
  }
  function tidy(p) { const o = {}; for (const k in BLANK) { const v = typeof p[k] === 'number' ? +p[k].toFixed(3) : p[k]; if (JSON.stringify(v) !== JSON.stringify(BLANK[k])) o[k] = v; } return o; }

  /* Music: four tracks of [step, pitch, length] notes in 16-step patterns, played in order, looping without a seam.
     Tracks: melody, chords, bass, drums (pitch 0–4 = kick, snare, hat, tom, crash). */
  const VOICES = [
    { Pulse: { w: 0, u: .5, a: .004, d: .25, s: .55, g: .3 }, Reed: { w: 0, u: .22, a: .006, d: .3, s: .6, v: .12, g: .3 }, Flute: { w: 1, a: .02, d: .2, s: .8, v: .1, g: .5 }, Bell: { w: 3, a: .002, d: .5, s: .15, o: 1, g: .55 }, Saw: { w: 2, a: .01, d: .2, s: .6, l: .5, g: .32 } },
    { Pluck: { w: 0, u: .35, a: .002, d: .16, s: .12, l: .3, g: .2 }, Pad: { w: 1, a: .06, d: .3, s: .8, g: .3 }, Organ: { w: 3, a: .01, d: .1, s: .9, o: 1, g: .24 }, Pulse: { w: 0, u: .5, a: .004, d: .3, s: .5, l: .35, g: .16 } },
    { Round: { w: 1, a: .004, d: .2, s: .75, g: .75 }, Pulse: { w: 0, u: .3, a: .004, d: .2, s: .6, l: .45, g: .4 }, Growl: { w: 2, a: .004, d: .2, s: .6, l: .62, g: .5 } },
    { Chip: { k: 1 }, Soft: { k: .6, l: .5 }, Hard: { k: 1.3, c: .3 } },
  ];
  const DRUMS = [{ w: 1, p: 50, s: -30, h: .02, d: .16, k: .5, g: 1.1 }, { w: 4, p: 72, s: -6, h: .02, d: .13, k: .3, g: .55 }, { w: 4, p: 98, h: .004, d: .035, g: .28 }, { w: 1, p: 57, s: -12, h: .02, d: .2, g: .8 }, { w: 4, p: 92, h: .03, d: .6, g: .4 }];
  const voice = (t, name) => { const v = VOICES[t]; return v[name] || v[Object.keys(v)[0]]; };
  function noteInto(out, at, note, secs, v, sr, gain) {
    const rel = .05, n = Math.ceil((secs + rel) * sr), f0 = hz(note), N = out.length, cut = v.l ? .02 + (1 - v.l) ** 3 * .9 : 1; let ph = 0, ph2 = 0, low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, f = f0 * (v.v && t > .18 ? 1 + Math.sin(t * 34) * v.v * .012 : 1), dt = f / sr;
      ph += dt; if (ph >= 1) ph -= 1; let x = wave(v.w, ph, dt, v.u || .5);
      if (v.o) { ph2 += dt * 2; if (ph2 >= 1) ph2 -= Math.floor(ph2); x = (x + wave(v.w, ph2, dt * 2, .5) * .5) * .75; }
      if (cut < 1) { low += (x - low) * cut; x = low; }
      let e = t < v.a ? t / v.a : t < v.a + v.d ? 1 - (1 - v.s) * (t - v.a) / v.d : v.s;
      if (t > secs) e *= Math.max(0, 1 - (t - secs) / rel);
      out[(at + i) % N] += x * e * v.g * gain;
    }
  }
  const stepSecs = song => 60 / clamp(song.bpm || 120, 40, 240) / 4;
  function songOrder(song) { const n = song.pats.length; return (song.order && song.order.length ? song.order : song.pats.map((_, i) => i)).filter(i => i >= 0 && i < n); }
  // only: render a single pattern (for editing) by passing its index
  function song(s, sr = 32000, only = -1) {
    const st = stepSecs(s), order = only >= 0 ? [only] : songOrder(s), steps = s.steps || 16, out = new Float32Array(Math.max(1, Math.round(order.length * steps * st * sr)));
    const kit = voice(3, (s.inst || [])[3]), hits = DRUMS.map(d => sfx({ ...d, k: (d.k || 0) * kit.k, l: kit.l || 0, c: kit.c || 0 }, sr)), mute = s.mute || [];
    order.forEach((pi, oi) => (s.pats[pi] || []).forEach((notes, t) => {
      if (mute[t]) return; const vol = ((s.vol || [])[t] ?? 1), v = t < 3 ? voice(t, (s.inst || [])[t]) : null;
      for (const [step, pitch, len] of notes) {
        if (step >= steps) continue; const at = Math.round((oi * steps + step) * st * sr);
        if (t === 3) { const h = hits[pitch % 5]; for (let i = 0; i < h.length; i++) out[(at + i) % out.length] += h[i] * vol; }
        else noteInto(out, at, pitch, Math.max(.04, (len || 1) * st - .012), v, sr, vol);
      }
    }));
    for (let i = 0; i < out.length; i++) { const x = out[i] * .62; out[i] = x / (1 + Math.abs(x) * .55); } // gentle limiter: loud passages round off instead of clipping
    return out;
  }
  return { WAVES, BLANK, PRESETS, VOICES, sfx, mutate, tidy, full, song, stepSecs, songOrder, hz };
}
const Synth = pickselSynth();
