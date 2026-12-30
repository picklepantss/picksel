"""The Hedge End waltz, one stem per musician. Synthesised from scratch with numpy, no samples."""
import numpy as np, subprocess, os, sys
SR = 32000; BPM = 138; B = 60 / BPM; BARS = 32; L = BARS * 3 * B; N = int(round(L * SR)); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); g = np.random.default_rng(5)
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(n): return 440 * 2 ** ((NOTE[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)
CH = dict(Am=['A', 'C', 'E'], Dm=['D', 'F', 'A'], F=['F', 'A', 'C'], C=['C', 'E', 'G'], E7=['E', 'G#', 'B', 'D'], G=['G', 'B', 'D'], Bo=['B', 'D', 'F'])
A_ = ['Am', 'Am', 'Dm', 'Am', 'F', 'C', 'E7', 'Am']; B_ = ['F', 'C', 'G', 'C', 'F', 'C', 'Bo', 'E7']; PROG = A_ + A_ + B_ + A_
mA = [('A4', 1), ('C5', 1), ('E5', 1), ('A5', 2), ('G#5', 1), ('F5', 1.5), ('E5', .5), ('D5', 1), ('E5', 3), ('F5', 1), ('A5', 1), ('C6', 1), ('B5', 1), ('G5', 1), ('E5', 1), ('G#5', 1.5), ('F5', .5), ('D5', 1), ('C5', 1), ('A4', 2)]
mA2 = mA[:-5] + [('G#5', 1), ('B5', 1), ('D5', 1), ('A5', 3)]
mB = [('C6', 1.5), ('B5', .5), ('A5', 1), ('G5', 2), ('E5', 1), ('B5', 1.5), ('A5', .5), ('G5', 1), ('E5', 3), ('A5', 1), ('C6', 1), ('E6', 1), ('D6', 1), ('C6', 1), ('G5', 1), ('F5', 1), ('A5', 1), ('B5', 1), ('G#5', 3)]
MEL = mA + mA2 + mB + mA2
def add(buf, t, s): i = int(round(t * SR)) % N; k = np.arange(i, i + len(s)) % N; np.add.at(buf, k, s)
def env(n, a, r, sus=1.): e = np.ones(n) * sus; na, nr = min(int(a * SR), n // 2), min(int(r * SR), n // 2); e[:na] *= np.sin(np.linspace(0, np.pi / 2, na)); e[-nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)); return e
def lp(x, f): # one-pole, twice
    from scipy.signal import butter, lfilter; b, a = butter(2, min(f / (SR / 2), .99)); return lfilter(b, a, x)
def bp(x, lo, hi): from scipy.signal import butter, lfilter; b, a = butter(2, [lo / (SR / 2), min(hi / (SR / 2), .99)], 'band'); return lfilter(b, a, x)
def pluck(f, dur, bright=.5, seed=0):
    n = int(dur * SR); p = SR / f; r = np.random.default_rng(seed); k = np.arange(1, int(min(26, SR / 2.2 / f))); t = np.arange(n) / SR; pos = .19; s = 0
    for h in k: s = s + np.sin(2 * np.pi * f * h * (1 + .00012 * h * h) * t + r.random() * .3) * np.sin(np.pi * h * pos) / h ** (1.45 - bright * .5) * np.exp(-t * (1.5 + .55 * h * (f / 300) ** .6))
    s += bp(r.normal(size=n), 900, 5000) * np.exp(-t * 130) * .16; return s * env(n, .001, .05)
def fiddle():
    buf = np.zeros(N); t0 = 0; last = None
    for j, (nn, d) in enumerate(MEL):
        f = hz(nn); dur = d * B * 1.04; n = int(dur * SR); t = np.arange(n) / SR; vib = .0055 * np.clip((t - .14) / .25, 0, 1) * np.sin(2 * np.pi * 5.6 * t + j); sl = 0 if last is None else np.log2(last / f) * np.exp(-t / .022) * .7; ph = 2 * np.pi * np.cumsum(f * 2 ** (vib + sl + .0008 * np.cumsum(g.normal(0, 1, n)) / np.sqrt(np.arange(n) + 1))) / SR; s = 0
        for h in range(1, int(min(22, SR / 2.3 / f)) + 1): fr = f * h; body = 1 + 1.6 * np.exp(-((fr - 480) / 120) ** 2) + 1.3 * np.exp(-((fr - 1050) / 260) ** 2) + 1.7 * np.exp(-((fr - 2700) / 700) ** 2); s = s + np.sin(ph * h + h * h * .7) / h ** 1.12 * body * (1 + .18 * np.sin(2 * np.pi * 5.6 * t + j + h))
        s += bp(g.normal(size=n), 2200, 6500) * .22 * (np.exp(-t * 22) + .1); sw = .72 + .28 * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** .7; add(buf, t0, s * sw * env(n, .028, .07) * .1); last = f; t0 += d * B
    return lp(buf, 7000)
def harp():
    buf = np.zeros(N)
    for b, c in enumerate(PROG):
        T = CH[c]; seq = [T[0] + '3', T[1] + '4', T[2] + '4', T[0] + '5', T[2] + '4', T[1] + '4'] if b % 4 != 3 else [T[0] + '3', T[2] + '3', T[1] + '4', T[2] + '4', T[0] + '5', T[1] + '5']
        for i, n in enumerate(seq): add(buf, (b * 3 + i * .5) * B + g.normal(0, .004), pluck(hz(n), 1.7, .55, b * 7 + i) * (.34 if i else .44) * g.uniform(.85, 1.1))
    return buf
def bass():
    buf = np.zeros(N)
    for b, c in enumerate(PROG):
        T = CH[c]
        for q, (n, d) in enumerate(((T[0], 1.7), (T[2] if b % 2 else T[0], .9))):
            f = hz(n + ('2' if NOTE[n] > 3 else '3')) ; f = f / 2 if f > 190 else f; dur = d * B; m = int(dur * SR); t = np.arange(m) / SR; ph = 2 * np.pi * np.cumsum(f * (1 + .006 * np.sin(2 * np.pi * 6 * t))) / SR; s = sum(np.sin(ph * h + h) / h ** .9 * a for h, a in ((1, 1), (2, .9), (3, .55), (4, .42), (5, .3), (6, .22), (8, .12), (10, .06))); s *= 1 + .3 * np.sin(2 * np.pi * 27 * t); add(buf, (b * 3 + q * 2) * B, lp(s, 1100) * env(m, .05, .09) * .2)
    return buf
def drums():
    buf = np.zeros(N)
    def tom(f, d, k): n = int(d * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * np.exp(-t * 34))) / SR) * np.exp(-t * k) + lp(g.normal(size=n), 900) * np.exp(-t * 60) * .5) * env(n, .001, .02)
    def tin(d=.07, f=2100): n = int(d * SR); t = np.arange(n) / SR; return (sum(np.sin(2 * np.pi * f * r * t) * a for r, a in ((1, 1), (1.48, .7), (2.13, .5), (3.02, .35))) * np.exp(-t * 62) * .3 + bp(g.normal(size=n), 2500, 8000) * np.exp(-t * 90) * .5) * env(n, .0005, .01)
    for b in range(BARS):
        t = b * 3 * B; add(buf, t, tom(74, .5, 8.5) * .8); add(buf, t + B, tin() * .3); add(buf, t + 2 * B, tin(.06, 2350) * .24)
        if b % 2: add(buf, t + 2.5 * B, tom(118, .3, 14) * .32)
        if b % 8 == 7:
            for i, f in enumerate((190, 160, 135, 110, 92, 80)): add(buf, t + i * .5 * B, tom(f, .32, 12) * .42)
    return buf
def shaker():
    buf = np.zeros(N)
    for b in range(BARS):
        for i in range(6):
            n = int(.085 * SR); t = np.arange(n) / SR; e = np.sin(np.pi * np.clip(t / .06, 0, 1)) ** 2 if i % 2 else np.exp(-t * 48); add(buf, (b * 3 + i * .5 + (.05 if i % 2 else 0)) * B, bp(g.normal(size=n), 4200, 11500) * e * (.3 if i in (2, 4) else .2 if i % 2 == 0 else .11))
        if b % 4 == 3: 
            for i in range(3): add(buf, (b * 3 + 2 + i / 3) * B, pluck(hz(('E6', 'G6', 'A6')[i]), .22, .1, i) * .13)
    return buf
def voice():
    """Magda, seventeen years late and worth it: a warm hummed line under the melody."""
    buf = np.zeros(N); line = [('A4', 6), ('A4', 3), ('C5', 3), ('A4', 3), ('G4', 3), ('G#4', 3), ('A4', 3), ('E5', 6), ('D5', 3), ('C5', 3), ('C5', 3), ('E5', 3), ('D5', 3), ('C5', 3), ('A4', 3), ('C5', 3), ('D5', 3), ('E5', 3), ('F5', 3), ('E5', 3), ('D5', 3), ('E5', 3), ('E5', 6), ('F5', 3), ('E5', 3), ('A5', 3), ('G5', 3), ('G#5', 3), ('A5', 3)]; t0 = 0
    for j, (nn, d) in enumerate(line):
        f = hz(nn); dur = d * B * 1.02; n = int(dur * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f * 2 ** (.009 * np.clip((t - .3) / .5, 0, 1) * np.sin(2 * np.pi * 5.1 * t) - .035 * np.exp(-t / .07))) / SR; s = 0
        for h in range(1, 15): fr = f * h; s = s + np.sin(ph * h) / h ** 1.1 * (.25 + 1.9 * np.exp(-((fr - 560) / 170) ** 2) + 1.0 * np.exp(-((fr - 1050) / 220) ** 2) + .5 * np.exp(-((fr - 2700) / 400) ** 2))
        s *= 1 + .12 * np.sin(2 * np.pi * 31 * t); s += bp(g.normal(size=n), 1500, 5000) * .02; add(buf, t0, s * env(n, .11, .16) * .13); t0 += d * B
    return lp(buf, 5200)
def room(x, wet=.22, dec=1.3):
    n = int(dec * SR); r = np.random.default_rng(1); t = np.arange(n) / SR; ir = r.normal(size=n) * np.exp(-t * 5.2 / dec); ir = lp(ir, 4200); ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); y = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(np.pad(ir, (0, max(0, N - n)))[:N]), N); return x + wet * y
PAD = int(.12 * SR)
for nm, fn, wet in (('fiddle', fiddle, .3), ('harp', harp, .34), ('bass', bass, .1), ('drums', drums, .14), ('shaker', shaker, .12), ('voice', voice, .4)):
    s = room(fn(), wet); s = s / np.abs(s).max() * .82; s = np.concatenate([s[-PAD:], s, s[:PAD * 2]]); w = (s * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', f'{OUT}/{nm}.mp3'], input=w, check=True); print(nm, os.path.getsize(f'{OUT}/{nm}.mp3') // 1024, 'KB', round(L, 3), 's')
