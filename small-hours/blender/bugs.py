"""The cast of Small Hours. Run: python bugs.py [names...]"""
from bugkit import *
BUGS = {}
def bug(f): BUGS[f.__name__] = f; return f
def spots(pts, rad, col, soft=.12, mirror=True):
    """Paint round spots given in part-local normalised coords."""
    P = nrm(np.array(pts, float)); P = np.vstack([P, P * A(-1, 1, 1)]) if mirror else P; rad = np.resize(rad, len(P)) if not mirror else np.concatenate([np.resize(rad, len(P) // 2)] * 2); C = hexc(col)
    def f(p, n, q, i, c):
        u = nrm(q); d = np.min(np.arccos(np.clip(u @ P.T, -1, 1)) / rad, 1); return mix(c, C, ss(1 + soft, 1 - soft, d))
    return f
def bands(k, col, w=.5, soft=.08, ph=0., axis=2, wob=.03):
    C = hexc(col)
    def f(p, n, q, i, c): z = (q[:, axis] * .5 + .5 + wob * (fbm(p, 2, 6) - .5)) * k + ph; z = np.abs(z % 1 - .5) * 2; return mix(c, C, ss(w + soft, w - soft, z))
    return f
def chain(*fs):
    def f(p, n, q, i, c):
        for g in fs: c = g(p, n, q, i, c)
        return c
    return f


BACK = lambda k=.1, top=-.4: (lambda D: np.minimum(k + .55 * np.clip(D[:, 1], 0, 1) - D[:, 2], D[:, 1] - top))   # wing cases, worn like a cape
def shell(b, c, r, mat='ely', k=.1, top=-.55, hinge=None, par='body', grow=1.07, lobes=(), n=13):
    h = hinge or (r[0] * .25, c[1] + r[1] * .8, c[2] + r[2] * .1)
    for sd, sx in (('R', 1), ('L', -1)): b.bone('ely' + sd, par, (sx * h[0], h[1], h[2])); b.half('ely' + sd, mat, c, r, sx, BACK(k, top), n, grow, lobes)
def belly(col, w=.62, lo=-.95, hi=.6, lines=0, dark=None):
    """A pale tummy, with or without folds."""
    C = hexc(col)
    def f(p, n, q, i, c):
        u = nrm(q); m = ss(w + .06, w - .02, np.hypot(u[:, 0], (u[:, 1] + .18) * .72)) * ss(.0, .15, u[:, 2]); d = np.tile(C, (len(p), 1))
        if lines: d = mix(d, d * .8, ss(.16, .06, np.abs((q[:, 1] * lines + .10 * q[:, 0] ** 2 * lines) % 1 - .5)) * .9)
        return mix(c, d, m)
    return f
def antlike(b):
    b.bone('body', None, (0, .62, 0)); b.bone('head', 'body', (0, 1.17, .04)); b.bone('abd', 'body', (0, .66, -.22))
    b.blob('body', 'body', (0, .82, .02), (.31, .43, .29), [((0, -1, .1), .10, .8)], n=8); b.blob('abd', 'abd', (0, .74, -.74), (.44, .42, .54), [((0, .2, -1), .06, .6)], n=10)
    H = b.blob('head', 'head', (0, 1.66, .12), (.62, .55, .55), [((.75, -.42, .55), .10, .55), ((-.75, -.42, .55), .10, .55), ((0, -.35, 1), .10, .5), ((0, 1, -.2), .05, .7)], n=13)
    b.antenna('head', [(.17, 2.1, .2), (.27, 2.45, .22), (.36, 2.62, .48), (.44, 2.55, .74)], .042, nb=3, seg=12, club=.082); b.arms('body', (.27, 1.05, .07), (.36, .34), .068, .118)
    b.feet('body', [(.16, .62, .12), (.18, .60, -.14)], [(.34, .34), (.40, -.30)], .078, .15); return H
@bug
def pip():
    b = Bug('pip', tile=(0, 0)); b.mat('bob', 'ffb84d', None, .35); H = antlike(b); b.face('head', (.245, 1.74, .50), (.235, .30, .21), 11, 7, iris='2f7fb8', lid='f07a3c', mouth=H.at((0, -.42, 1)), mw=.20, brow=(.17, .055, -.01, .3), blush=.5, rest=(0, .55), ir=1.05)
    b.mat('body', 'e8622c', 'f7a85a', .42, .15, fn=belly('ffd9a0', .55)); b.mat('head', 'f0692f', 'f9a552', .4, .15); b.mat('abd', 'd94f24', 'f08a40', .34, .1, fn=bands(4, 'a83418', .2, .06)); b.mat('leg', 'c24a22', None, .45); b.mat('foot', '8a2f1c', None, .4); b.mat('arm', 'd9552a', None, .45); b.mat('hand', 'f5934a', None, .45); b.mat('antenna', 'c24a22', None, .45); b.mat('brow', '8a2f1c', None, .7, .4)
    b.mat('scarf', '2f9c94', None, .9, .7, fn=lambda p, n, q, i, c: mix(c, hexc('f7ecc4'), ss(.25, .1, np.abs((p[:, 2] * 5 + p[:, 0] * 2.4) % 1 - .5)))); a = np.linspace(0, 2 * math.pi, 24, endpoint=False); C = np.stack([np.cos(a) * .27, 1.16 - np.sin(a) * .04, .06 + np.sin(a) * .27], 1); b.add(tube(np.vstack([C, C[:1]]), .135, 10), 'body', 'scarf'); par = 'body'
    for k in range(5): o = A(.1, 1.24, -.2) + A(.012, 0, -.135) * k; b.bone(f'scarf{k}', par, o); par = f'scarf{k}'; b.add(tube([o, o + A(.006, 0, -.07), o + A(.012, 0, -.15)], (.1 + .01 * k, .105 + .012 * k, .11 + .012 * k), 10, flat=.32), par, 'scarf')
    return b
@bug
def rhino():
    b = Bug('rhino', tile=(2, 0)); b.bone('body', None, (0, 1.1, 0)); b.bone('head', 'body', (0, 2.35, .62)); T = (0, 1.72, .02); R = (1.32, 1.22, 1.08); lb = [((0, .55, .5), .10, .9), ((0, -1, 0), -.10, .7)]
    b.blob('body', 'body', T, R, lb, n=15); shell(b, T, R, k=-.02, top=-.72, lobes=lb, n=17, hinge=(.35, 2.8, -.1))
    H = b.blob('head', 'head', (0, 2.62, 1.0), (.66, .52, .56), [((0, -.75, .7), .34, .62), ((.7, -.5, .5), .14, .5), ((-.7, -.5, .5), .14, .5)], n=13)
    P = curve([(0, 2.98, 1.12), (0, 3.45, 1.5), (0, 4.15, 1.72), (0, 4.72, 1.42)], 16); b.tube('head', 'horn', P, np.linspace(.27, .13, 16), 14); b.blob('head', 'horn', P[-1], (.14,) * 3, n=5)
    for sx in (1, -1): Q = curve([P[-1], P[-1] + A(sx * .22, .1, 0), P[-1] + A(sx * .42, .34, -.05)], 7); b.tube('head', 'horn', Q, np.linspace(.13, .07, 7), 10); b.blob('head', 'horn', Q[-1], (.075,) * 3, n=4)
    b.face('head', (.25, 2.82, 1.42), (.215, .245, .19), 10, 4, iris='8a5a1e', lid='8a2f22', mouth=H.at((0, -.66, 1)), mw=.34, brow=(.24, .085, .06, .18), rest=(0, .35))
    b.antenna('head', [(.5, 2.85, 1.1), (.78, 3.0, 1.2), (.98, 3.22, 1.22)], .055, club=.12, nb=2, seg=8); b.arms('body', (1.12, 2.18, .3), (.74, .66), .19, .31, bend=(.8, -.2, -.5), rest=(.5, -.8, .32)); b.feet('body', [(.55, .95, .2), (.6, .9, -.3)], [(.72, .5), (.85, -.55)], .24, .34)
    b.mat('body', '8f2f24', 'c9563a', .4, .05, fn=belly('f0b27a', .66, lines=2.6)); b.mat('ely', '7a1f1c', '5a1418', .18, 0, .22, fn=lambda p, n, q, i, c: mix(c, hexc('a8362a'), ss(.10, .04, np.abs((np.abs(q[:, 0]) * 3.4) % 1 - .5)) * .7)); b.mat('head', '962f26', 'bb4a34', .36); b.mat('horn', 'f1d6a6', 'd9a86a', .35, fn=lambda p, n, q, i, c: mix(c, hexc('b06a3a'), ss(3.45, 3.0, p[:, 1]) * .7)); b.mat('leg', '7a2320', None, .4); b.mat('arm', '8f2c24', None, .4); b.mat('hand', 'a83a2c', None, .4); b.mat('foot', '4a1618', None, .4); b.mat('antenna', '6a1e1c', None, .4); b.mat('brow', '3a1014', None, .8, .5); return b

@bug
def ant():
    b = Bug('ant', tile=(1, 0)); b.q = .7; b.mat('bob', 'c9a6d8', None, .35); H = antlike(b); b.face('head', (.24, 1.74, .50), (.205, .25, .20), 11, 7, iris='6a4a2a', lid='7a4a6a', mouth=H.at((0, -.42, 1)), mw=.18, brow=(.15, .045, -.01, .25))
    b.mat('body', '6a3f5e', 'a9708a', .42, .1, fn=belly('e2b7b0', .5)); b.mat('head', '744566', 'a86e8c', .4, .1); b.mat('abd', '5c3454', '8a5674', .32, .1, fn=bands(4, '3c2038', .2, .06)); b.mat('leg', '4e2c48'); b.mat('foot', '341c32'); b.mat('arm', '5c3454'); b.mat('hand', '9a6684'); b.mat('antenna', '4e2c48'); b.mat('brow', '341c32', None, .9, .3); return b
def orb(b, bone, mat, c, r, n=4): return b.blob(bone, mat, c, (r,) * 3 if np.isscalar(r) else r, n=n)
def ring(b, bone, mat, c, d, R, r, n=20, ry=1.0): x, y, z = frame(nrm(A(*d))); a = np.linspace(0, 2 * math.pi, n + 1); b.add(tube(A(*c) + np.outer(np.cos(a) * R, x) + np.outer(np.sin(a) * R * ry, y), r, 7, cap=False), bone, mat)
def walkers(b, par, L, r, foot, mats=('leg', 'leg', 'foot'), i0=0):
    """Long bent legs, for those who have them: (hip, knee, toe)."""
    for i, (h, k, t) in enumerate(L, i0):
        T = A(t[0], 0, t[1]); N = A(t[0], foot * 1.1, t[1])
        for sd, sx in (('R', 1), ('L', -1)):
            m = A(sx, 1, 1); nm = f'leg{i}{sd}'; H, K, n_, tt = A(*h) * m, A(*k) * m, N * m, T * m; b.bone(nm + 'a', par, H); b.bone(nm + 'b', nm + 'a', K); b.bone(nm + 'c', nm + 'b', n_); b.limb(nm, mats[0], H, K, n_, r, r * .62, 8, 17); b.blob(nm + 'c', mats[2], tt + A(0, foot * .62, foot * .3), (foot, foot * .68, foot * 1.35), n=4)
            b.legs.append(dict(n=nm, g=int((i + (sx < 0)) % 2), i=i, s=sx, hip=[*map(float, H)], knee=[*map(float, K)], ankle=[*map(float, n_)], toe=[*map(float, tt)], par=b.bi_of(par)))
CHK = lambda a, y=-.42, w=.52: [((.78, y, .55), a, w), ((-.78, y, .55), a, w)]
@bug
def spider():
    b = Bug('spider', tile=(3, 0)); b.bone('body', None, (0, 1.5, 0)); b.bone('head', 'body', (0, 1.78, .22)); b.bone('abd', 'body', (0, 1.65, -.3))
    b.blob('body', 'body', (0, 1.52, .06), (.40, .44, .42), n=8); b.blob('abd', 'abd', (0, 2.05, -1.12), (.92, .92, 1.0), [((0, .4, -1), .10, .6)], n=15); H = b.blob('head', 'head', (0, 2.12, .42), (.64, .55, .50), CHK(.09) + [((0, -.4, 1), .06, .5)], n=13)
    b.face('head', (.26, 2.20, .77), (.245, .315, .20), 11, 8, iris='2f9f98', lid='b06ac0', mouth=H.at((0, -.56, 1)), mw=.15, brow=(.15, .032, .02, .35), lash=.19, lip='c23a6a', blush=.55, ir=1.08)
    for x, y, z, r in ((.13, 2.60, .70, .072), (.33, 2.56, .60, .058)):
        for sx in (1, -1): orb(b, 'head', 'pearl', (sx * x, y, z), r)
    b.arms('body', (.33, 1.62, .32), (.58, .55), .055, .115); walkers(b, 'body', [((.28, 1.45, .22), (1.05, 2.95, .95), (1.55, 1.45)), ((.32, 1.45, 0), (1.45, 3.05, -.05), (2.2, -.1)), ((.28, 1.45, -.2), (1.05, 2.9, -1.0), (1.5, -1.75))], .075, .095)
    def pat(p, n, q, i, c):
        u = nrm(q); v = A(0, .62, -.78); x = u[:, 0]; y = u @ nrm(A(0, .78, .62)); f = u @ v; th = np.arctan2(y, x); r = np.arccos(np.clip(f, -1, 1)); pet = r / (.62 + .20 * np.abs(np.cos(th * 3.5))); c = mix(c, hexc('f29ac0'), ss(1.03, .97, pet)); c = mix(c, hexc('fff0d8'), ss(1.03, .96, r / (.30 + .11 * np.abs(np.cos(th * 3.5))))); c = mix(c, hexc('f2b441'), ss(.15, .12, r))
        return mix(c, hexc('fff0d8'), ss(.075, .055, np.abs(((th * 7 / (2 * math.pi)) % 1 - .5) * r * .9)) * ss(.07, .05, np.abs(r - 1.02)))
    b.mat('body', '7a3f94', 'a763ba', .5, .5); b.mat('head', '8d4ba8', 'bd7acb', .48, .45); b.mat('abd', '6d3588', '94509f', .42, .35, fn=pat); b.mat('leg', '6d3588', None, .5, .3, fn=lambda p, n, q, i, c: mix(c, hexc('f0a6c6'), ss(.13, .09, np.abs((p[:, 1] * 1.05 + .2) % 1 - .5)))); b.mat('foot', 'f0a6c6', None, .4); b.mat('arm', '8d4ba8', None, .5, .3); b.mat('hand', 'fbe6f0', None, .5); b.mat('pearl', 'f6ecff', None, .12, 0, .5); b.mat('brow', '4a2060', None, .9, .3); return b
@bug
def pillbug():
    b = Bug('pillbug', tile=(4, 0), size=256); N = 7; L = .30; b.bone('body', None, (0, .3, 0)); par = 'body'; b.meta['curl'] = dict(n=N, L=L)
    for k in range(N):
        z = .92 - k * L; b.bone(f'seg{k}', par, (0, .20, z)); par = f'seg{k}'; w = [.60, .72, .78, .78, .72, .60, .44][k]; h = [.62, .76, .82, .82, .74, .60, .42][k]; R = []
        for t in np.linspace(0, 1, 7):
            a = np.linspace(-.22, math.pi + .22, 17); e = 1 + .06 * math.sin(t * math.pi) + .05 * t; o = np.stack([np.cos(a) * w * e, .20 + np.sin(a) * h * e, np.full(17, z + .06 - t * (L + .12))], 1); R.append(np.vstack([o, o[::-1] * A(.88, 1, 1) - A(0, .07, 0)]))
        b.add(rings(R), par, 'plate', (0, .20, z - L / 2), (w, h, L / 2 + .06)); b.ball(par, 'under', (0, .24, z - L / 2), (w * .84, h * .6, L * .7), nz=6, na=12)
    b.bone('head', 'seg0', (0, .40, .94)); H = b.blob('head', 'head', (0, .56, 1.12), (.50, .44, .38), CHK(.09), n=10); b.face('head', (.19, .67, 1.36), (.185, .225, .15), 9, 6, iris='7a4a2a', lid='9fb6cc', mouth=H.at((0, -.50, 1)), mw=.16, brow=(.12, .036, -.01, .3), blush=.6, ir=1.05); b.antenna('head', [(.16, .92, 1.15), (.24, 1.12, 1.28), (.36, 1.16, 1.44)], .032, club=.055, nb=2, seg=7)
    for i in range(6):
        z = .84 - (i + .5) * L; w = .30 + .1 * (0 < i < 5)
        for sd, sx in (('R', 1), ('L', -1)):
            nm = f'leg{i}{sd}'; H_, K, Nn, T = A(sx * w, .22, z), A(sx * (w + .16), .2, z), A(sx * (w + .2), .06, z), A(sx * (w + .2), 0, z + .03); b.bone(nm + 'a', f'seg{i}', H_); b.bone(nm + 'b', nm + 'a', K); b.bone(nm + 'c', nm + 'b', Nn); b.limb(nm, 'leg', H_, K, Nn, .065, .055, 6, 7); orb(b, nm + 'c', 'foot', T + A(0, .05, .03), (.08, .055, .10), 3)
            b.legs.append(dict(n=nm, g=int((i + (sx < 0)) % 2), i=i, s=sx, hip=[*map(float, H_)], knee=[*map(float, K)], ankle=[*map(float, Nn)], toe=[*map(float, T)], par=b.bi_of(f'seg{i}')))
    b.mat('plate', '6f93b8', '9dbcd2', .32, 0, .12, fn=lambda p, n, q, i, c: mix(mix(c, hexc('46688f'), ss(-.35, -.8, q[:, 2]) * .8), hexc('f4e2ae'), ss(.20, .15, np.hypot(np.abs(q[:, 0]) - .62, q[:, 2] * .5)) * .85)); b.mat('head', '86a8c8', 'b7d0dd', .42, .1); b.mat('body', '6f93b8'); b.mat('under', 'e6d3b4'); b.mat('leg', 'd9c3a2'); b.mat('foot', 'b0977a'); b.mat('antenna', '6f93b8'); b.mat('brow', '3f5c80', None, .9, .3); return b
@bug
def bee():
    b = Bug('bee', tile=(5, 0)); b.bone('body', None, (0, 1.15, 0)); b.bone('head', 'body', (0, 1.35, .6)); b.blob('body', 'fur', (0, 1.28, -.12), (1.05, .98, 1.08), [((0, -.6, -.8), -.06, .6)], n=15, hair=(1500, .13, .1)); H = b.blob('head', 'head', (0, 1.60, .72), (.74, .64, .58), CHK(.10) + [((0, -.35, 1), .05, .5)], n=13)
    b.face('head', (.29, 1.72, 1.15), (.26, .33, .21), 12, 8, iris='8a4f1f', lid='6b4426', mouth=H.at((0, -.55, 1)), mw=.19, brow=(.17, .05, .0, .3), blush=.7, ir=1.08); b.antenna('head', [(.2, 2.14, .85), (.32, 2.48, 1.0), (.5, 2.52, 1.28)], .045, club=.09, nb=2, seg=9)
    b.arms('body', (.72, 1.12, .55), (.32, .28), .09, .14); b.feet('body', [(.36, .52, .28), (.38, .5, -.35)], [(.46, .45), (.5, -.42)], .10, .17); orb(b, 'body', 'foot', (0, 1.05, -1.2), (.09, .09, .22))
    b.wing('wingF', 'body', (.42, 2.02, -.15), (1.55, .45, -.25), (.15, .02, .85), 0); b.wing('wingH', 'body', (.40, 1.9, -.45), (1.05, .25, -.45), (.2, .02, .6), 1)
    def ab(p, n, q, i, c): z = p[:, 2] + .10 * p[:, 1] - .10; D, Y = hexc('3a2418'), hexc('ffc02e'); c = np.tile(Y, (len(p), 1)); c = mix(c, D, ss(-.02, -.08, z) * ss(-.46, -.40, z)); c = mix(c, D, ss(-.72, -.78, z)); return mix(c, hexc('fff4dc'), ss(-1.05, -1.12, z))
    b.mat('fur', 'ffc02e', None, .85, 1, fn=ab); b.mat('body', 'ffc02e'); b.mat('head', '5a3820', '8f6038', .6, .5, fn=lambda p, n, q, i, c: mix(c, hexc('ffcf5e'), ss(.86, .78, np.hypot(q[:, 0] * .95, (q[:, 1] + .42) * 1.15)) * ss(0, .3, q[:, 2]))); b.mat('leg', '3a2418', None, .5, .3); b.mat('arm', '3a2418', None, .5, .3); b.mat('hand', '5a3820', None, .5, .3); b.mat('foot', '2a1a12'); b.mat('antenna', '3a2418'); b.mat('brow', '2a1a12', None, .9, .4); return b
@bug
def cricket():
    b = Bug('cricket', tile=(0, 1)); b.bone('body', None, (0, 1.3, 0)); b.bone('head', 'body', (0, 2.72, .06)); T, R = (0, 1.92, -.04), (.45, .92, .42); b.blob('body', 'body', T, R, [((0, -1, 0), .06, .8), ((0, 1, 0), -.08, .6)], n=12); shell(b, (0, 1.72, -.14), (.52, 1.2, .46), k=-.12, top=-.97, hinge=(.12, 2.6, -.2), n=13)
    H = b.blob('head', 'head', (0, 3.30, .18), (.50, .64, .48), [((0, -.62, .85), .22, .55), ((0, 1, 0), .05, .6)] + CHK(.05), n=13); b.face('head', (.215, 3.52, .56), (.215, .29, .18), 11, 9, iris='5f8f2a', lid='7cc24a', mouth=H.at((0, -.72, 1)), mw=.17, brow=(.16, .045, .02, .2), ir=.98)
    b.antenna('head', [(.14, 3.86, .3), (.4, 4.7, .5), (.85, 5.05, -.4), (1.2, 4.4, -1.5)], .036, club=.055, seg=18, nb=5); b.arms('body', (.42, 2.45, .06), (.70, .64), .062, .135)
    for sx in (1, -1): orb(b, 'body', 'tie', (sx * .15, 2.60, .43), (.15, .115, .07))
    orb(b, 'body', 'tie', (0, 2.60, .47), .06); b.feet('body', [(.18, 1.22, .12)], [(.36, .42)], .085, .17, lift=.06)
    walkers(b, 'body', [((.30, 1.35, -.12), (.88, 2.5, -1.0), (.62, -.62))], .15, .17, i0=1); b.pinfo[-1]; 
    def fr(p, n, q, i, c): u = nrm(q); m = ss(.42, .36, np.abs(u[:, 0]) + .10 * (1 - q[:, 1])) * ss(.2, .3, u[:, 2]); c = mix(c, hexc('fff6e4'), m); return mix(c, hexc('3a2a2a'), ss(.030, .022, np.hypot(p[:, 0], (p[:, 1] * 3.6) % 1 / 3.6 - .14)) * ss(.5, .6, u[:, 2]))
    b.mat('body', '58a83a', 'b7db6a', .45, .1, fn=fr); b.mat('ely', '2f7a3a', '24603a', .4, .1, .08); b.mat('head', '6fbe42', 'c6e47c', .42, .1); b.mat('leg', '5cab3c', 'a7d560', .42); b.mat('foot', '3a2a2a', None, .3); b.mat('arm', '4c9a38', None, .45); b.mat('hand', 'fff6e4', None, .6); b.mat('tie', 'd8382e', None, .7, .3); b.mat('antenna', '4c8a34'); b.mat('brow', '2c5a26', None, .9, .3); return b
@bug
def snail():
    b = Bug('snail', tile=(1, 1)); b.bone('body', None, (0, .5, 0)); Z = (-2.0, -1.0, 0, 1.0, 1.75)
    for k, z in enumerate(Z): b.bone(f's{k}', 'body', (0, .3, z))
    ch = [(f's{k}', z) for k, z in enumerate(Z)]; R = []
    for t in np.linspace(0, 1, 30):
        z = -2.5 + 4.7 * t; w = (.10 + .78 * ss(0, .4, t)) * (1 - .15 * ss(.72, 1, t)); h = .1 + .7 * ss(0, .45, t)
        if t > .86: e = math.sqrt(max(1 - ((t - .86) / .145) ** 2, .02)); w *= e; h *= e
        a = np.linspace(0, 2 * math.pi, 26, endpoint=False); x, y = np.cos(a), np.sin(a); fl = np.where(y < .1, 1 + .22 * np.exp(-((y + .1) / .25) ** 2), 1); R.append(np.stack([x * w * fl, np.maximum(y * h * .62 + h * .5, 0), np.full(26, z)], 1))
    b.add(rings(R), ch, 'skin', (0, .5, 0), (.8, .6, 2.45)); b.bone('head', 's4', (0, .9, 1.6)); H = b.blob('head', 'skin2', (0, 1.12, 1.62), (.66, .80, .60), CHK(.12, -.25) + [((0, -1, 0), .15, .7), ((0, .0, 1), .06, .5)], n=13); m = H.at((0, -.22, 1))
    for sd, sx in (('R', 1), ('L', -1)):
        P = curve([(sx * .22, 1.6, 1.65), (sx * .30, 2.0, 1.8), (sx * .36, 2.4, 1.9)], 9); b.bone('stalk' + sd, 'head', P[0]); b.tube('stalk' + sd, 'skin2', P, np.linspace(.17, .12, 9), 10); orb(b, 'stalk' + sd, 'skin2', (sx * .37, 2.55, 1.86), (.33, .36, .28), 8)
        b.tube('head', 'tache', curve([m[0] + A(sx * .02, .15, .05), m[0] + A(sx * .22, .13, .06), m[0] + A(sx * .42, .10, -.02), m[0] + A(sx * .56, .27, -.10)], 12), .10 * np.sin(np.linspace(.35, 1, 12) * math.pi) ** .7 + .015, 9)
    b.face('head', (.375, 2.58, 1.99), (.285, .33, .22), 6, 4, iris='4f7f6a', lid='e6bd8e', mouth=m, mw=.19, brow=(.22, .075, .04, .35), stalk='stalk', rest=(0, 1.1), ir=.95)
    b.bone('shell', 's2', (0, .9, 0)); R = []; n = 22; turns = 2.6; C0 = A(0, 1.75, -.45)
    for t in np.linspace(0, 1, 84):
        th = t * turns * 2 * math.pi; g = math.exp(1.02 * (t - 1) * turns * .66); rr = 1.02 * g; tr = .98 * g; ang = th - turns * 2 * math.pi - .9; d = A(0, math.sin(ang), math.cos(ang)); cen = C0 + d * rr + A((1 - g) * .62, 0, 0); a = np.linspace(0, 2 * math.pi, n, endpoint=False); fl = 1 + .1 * ss(.97, 1, t); R.append(cen + tr * fl * (np.outer(np.cos(a), A(1, 0, 0)) * .95 + np.outer(np.sin(a), d)))
    b.add(rings(R), 'shell', 'shell', C0, (.95, 1.9, 1.9))
    def sh(p, n_, q, i, c): d = p - C0; r = np.hypot(d[:, 1], d[:, 2]) + 1e-6; an = np.arctan2(d[:, 1], d[:, 2]); s = (np.log(r / 2.0) * 1.49 - an / (2 * math.pi)); f = np.abs(s % 1 - .5) * 2; c = mix(hexc('ffcf7e'), hexc('ee8a4a'), ss(.0, 1, f)); c = mix(c, hexc('b8453a'), ss(.17, .10, np.abs(f - .45))); return mix(c, hexc('fff2d0'), ss(.09, .04, np.abs(f - .74)))
    b.mat('shell', 'ffcf7e', None, .28, 0, .08, fn=sh); b.mat('body', 'e2b284'); b.mat('skin', 'd9a677', 'f6d8b0', .32, 0, .05); b.mat('skin2', 'e0b081', 'f8dcb6', .34); b.mat('tache', 'fbf4e6', None, .95, .6); b.mat('brow', 'fbf4e6', None, .95, .6); return b
def crumpet(b, c, par='head'):
    """The same dear face, before and after."""
    c = A(*c); H = b.blob(par, 'head', c, (.84, .73, .70), CHK(.15, -.38, .5) + [((0, -.35, 1), .05, .5)], n=14); b.face(par, tuple(c + A(.31, .15, .57)), (.265, .335, .21), 11, 8, iris='3f8f4a', lid='f79a62', mouth=H.at((0, -.55, 1)), mw=.24, brow=(.17, .045, .01, .35), blush=.8, ir=1.1); return H
@bug
def caterpillar():
    b = Bug('caterpillar', tile=(2, 1)); N = 7; L = .68; b.bone('body', None, (0, .5, 0)); b.meta['chain'] = dict(n=N, L=L); up = [.62, .24, .03, 0, 0, 0, 0]
    for k in range(N):
        z = 1.75 - k * L; r = [.62, .70, .74, .76, .74, .66, .50][k]; b.bone(f'seg{k}', 'body', (0, .5 + up[k], z)); b.blob(f'seg{k}', 'seg', (0, r * .97 + up[k], z), (r, r, r * .80), n=10)
        if k > 1:
            for sx in (1, -1): orb(b, f'seg{k}', 'foot', (sx * .34, .10, z), (.17, .12, .19), 5)
    b.bone('head', 'seg0', (0, 1.6, 1.9)); crumpet(b, (0, 1.98, 2.12)); b.antenna('head', [(.24, 2.6, 2.12), (.34, 2.92, 2.2), (.48, 3.0, 2.42)], .05, club=.10, nb=2, seg=8); b.arms('seg0', (.55, 1.28, 1.95), (.28, .24), .09, .15)
    def sg(p, n, q, i, c): c = mix(c, hexc('f7f08a'), ss(.20, .10, np.abs(q[:, 2])) * ss(-.2, .1, q[:, 1])); return mix(c, hexc('4a7fd0'), ss(.23, .18, np.hypot(np.abs(q[:, 0]) - .58, q[:, 2] * .8)) * ss(.2, .5, q[:, 1]))
    b.mat('seg', '8fd13f', 'd5f090', .45, .2, fn=sg); b.mat('body', '8fd13f'); b.mat('foot', 'f2a04a', None, .5); b.mat('arm', '8fd13f', None, .5); b.mat('hand', 'f2a04a', None, .5); b.mat('head', 'f58a4c', 'fcc07e', .45, .15); b.mat('bob', '4a7fd0', None, .35); b.mat('antenna', '4a3a5a'); b.mat('brow', 'a84a26', None, .9, .3); return b
@bug
def moth():
    b = Bug('moth', tile=(3, 1)); b.bone('body', None, (0, .9, 0)); b.bone('head', 'body', (0, 1.95, .1)); b.bone('abd', 'body', (0, .95, -.2)); b.blob('body', 'fur', (0, 1.25, 0), (.56, .68, .52), n=9, hair=(500, .18, .2)); b.blob('abd', 'abd', (0, .85, -.75), (.46, .44, .78), n=9, hair=(300, .14, .3)); b.blob('body', 'fur', (0, 1.88, .02), (.82, .38, .72), n=10, hair=(1300, .30, .1))
    crumpet(b, (0, 2.52, .24)); b.arms('body', (.5, 1.55, .2), (.38, .34), .085, .15); b.feet('body', [(.24, .8, .15), (.26, .78, -.2)], [(.34, .36), (.4, -.36)], .09, .16)
    for sd, sx in (('R', 1), ('L', -1)):
        C = curve([(sx * .25, 3.12, .35), (sx * .62, 3.55, .7), (sx * 1.15, 3.65, .8)], 12); b.bone('ant' + sd + '0', 'head', C[0]); b.tube('ant' + sd + '0', 'antenna', C, np.linspace(.05, .025, 12), 7)
        for k in range(2, 12):
            l = .36 * math.sin((k - 1) / 11 * math.pi) + .08; d = nrm(C[k] - C[k - 1]); s_ = nrm(np.cross(d, A(0, 0, 1)))
            for g in (1, -1): b.tube('ant' + sd + '0', 'antenna', [C[k], C[k] + (s_ * g + d * .5) * l], [.032, .014], 5)
    b.wing('wingF', 'body', (.35, 1.75, -.25), (3.6, .7, -.1), (-.2, 0, 2.5), 6, curl=.05, off=.62); b.wing('wingH', 'body', (.35, 1.45, -.35), (2.6, -.25, -1.0), (.7, 0, 2.3), 7, curl=.04, off=.55)
    b.mat('fur', 'fff3dc', 'f7d8b4', .95, 1); b.mat('body', 'fff3dc'); b.mat('abd', 'f9dcb6', 'f0b98c', .9, 1, fn=bands(5, 'ec9a78', .3)); b.mat('head', 'f58a4c', 'fcc07e', .45, .15); b.mat('leg', 'e8a47a', None, .6, .4); b.mat('foot', 'b06a4a'); b.mat('arm', 'f7d8b4', None, .8, .7); b.mat('hand', 'f2a04a', None, .5); b.mat('antenna', 'd48a5c', None, .7, .5); b.mat('brow', 'a84a26', None, .9, .3); return b
@bug
def cicada():
    b = Bug('cicada', tile=(4, 1)); b.bone('body', None, (0, 1.0, 0)); b.bone('head', 'body', (0, 2.35, .12)); b.bone('abd', 'body', (0, 1.0, -.45)); b.blob('body', 'gown', (0, 1.45, 0), (1.02, 1.18, .90), [((0, .5, 1), .10, .6), ((0, -1, 0), .06, .9)], n=15); b.blob('abd', 'train', (0, .92, -1.15), (.78, .66, 1.05), n=12)
    H = b.blob('head', 'head', (0, 2.92, .22), (.98, .66, .64), CHK(.08) + [((0, -.4, 1), .08, .4), ((0, 1, 0), .06, .6)], n=14); b.face('head', (.40, 3.06, .70), (.32, .385, .23), 14, 8, iris='e0662a', lid='58b093', mouth=H.at((0, -.62, 1)), mw=.24, brow=(.21, .045, .02, .45), lash=.24, lip='d8374a', blush=.7, ir=1.02)
    for k in range(17): a = (k / 16 - .5) * 2.7; orb(b, 'body', 'pearl', (math.sin(a) * .80, 2.36 - .22 * math.cos(a), .08 + math.cos(a) * .68), .085, 3)
    for x in (-.24, 0, .24): orb(b, 'head', 'gem', (x, 3.60 - abs(x) * .16, .40), .10 - abs(x) * .1, 4)
    b.antenna('head', [(.42, 3.5, .4), (.6, 3.85, .5), (.86, 3.95, .72)], .04, nb=2, seg=8, club=.075); b.arms('body', (.86, 2.0, .15), (.52, .48), .115, .17); b.feet('body', [(.36, .5, .25), (.4, .5, -.25)], [(.46, .45), (.55, -.35)], .11, .19)
    b.wing('wingF', 'body', (.55, 2.15, -.45), (3.7, .35, -.2), (-.15, 0, 1.45), 2, curl=.05, off=.55); b.wing('wingH', 'body', (.5, 1.9, -.55), (2.4, .1, -.5), (.2, 0, 1.0), 1, curl=.05, off=.5)
    def gown(p, n, q, i, c): c = mix(c, hexc('f2c14e'), ss(.055, .03, np.abs((p[:, 1] * 2.2 + .22 * np.cos(np.arctan2(p[:, 0], p[:, 2]) * 9)) % 1 - .5)) * ss(1.75, 1.45, p[:, 1])); return mix(c, hexc('f6dfae'), ss(.62, .56, np.hypot(q[:, 0], (q[:, 1] - .72) * 1.1)) * ss(.1, .3, q[:, 2]))
    b.mat('gown', '1f8a70', '17705f', .35, .1, .25, fn=gown); b.mat('body', '1f8a70'); b.mat('train', '1f8a70', '17705f', .35, .1, .25, fn=bands(6, 'f2c14e', .16, .05)); b.mat('head', '3fa586', '8fd0a0', .42, .1); b.mat('pearl', 'fffaf0', None, .12, 0, .3); b.mat('gem', 'ff5a4a', None, .1, 0, .3, .25); b.mat('leg', '2f8a72'); b.mat('foot', 'd8374a', None, .25); b.mat('arm', '4fb596', None, .45); b.mat('hand', 'fff4e0', None, .55); b.mat('bob', 'f2c14e', None, .3); b.mat('antenna', '17604f'); b.mat('brow', '154a40', None, .9, .2); return b
def ladybird(name, tile, c1, c2, spotc, pts, rad, head, headlo, iris, lidc, specs=False):
    b = Bug(name, tile=tile, size=256); b.bone('body', None, (0, .7, 0)); b.bone('head', 'body', (0, 1.5, .28)); T, R = (0, 1.05, -.02), (.92, .92, .86); b.blob('body', 'body', T, R, n=11); shell(b, T, R, k=.08, top=-.86, hinge=(.2, 1.8, -.15), grow=1.09, n=13)
    H = b.blob('head', 'head', (0, 1.80, .46), (.60, .52, .48), CHK(.09), n=11); b.face('head', (.24, 1.92, .80), (.215, .27, .17), 11, 8, iris=iris, lid=lidc, mouth=H.at((0, -.56, 1)), mw=.17, brow=(.14, .036, .01, .35), lash=0 if specs else .15, lip='8f5468' if specs else 'e04a5a', blush=.6, ir=1.02); b.antenna('head', [(.2, 2.24, .5), (.3, 2.5, .6), (.44, 2.52, .8)], .035, nb=2, seg=7, club=.07)
    if specs:
        for sx in (1, -1): ring(b, 'head', 'specs', (sx * .245, 1.92, 1.0), (sx * .19, 0, 1), .27, .026)
        b.tube('head', 'specs', curve([(-.05, 1.96, 1.05), (0, 1.99, 1.06), (.05, 1.96, 1.05)], 5), .024, 6)
    b.arms('body', (.72, 1.28, .3), (.34, .30), .062, .11); b.feet('body', [(.34, .4, .2), (.38, .38, -.25)], [(.42, .42), (.5, -.36)], .075, .145); b.wing('wingF', 'body', (.3, 1.65, -.35), (1.9, .3, -.2), (.1, 0, .95), 0, off=.5)
    b.mat('ely', c1, c2, .16, 0, .06, fn=chain(spots(pts, rad, spotc, .05), lambda p, n, q, i, c: mix(c, hexc(spotc), ss(.030, .016, np.abs(q[:, 0]))))); b.mat('body', head, None, .45, .1, fn=belly('fbe9cc', .60, lines=2.4)); b.mat('head', head, headlo, .4, .1); b.mat('leg', head); b.mat('foot', spotc, None, .3); b.mat('arm', head); b.mat('hand', 'fff4e2', None, .5); b.mat('antenna', head); b.mat('bob', c1, None, .3); b.mat('specs', 'f2b83e', None, .2); b.mat('brow', '1c1218', None, .9, .3); return b
@bug
def ladybird_red(): return ladybird('ladybird_red', (5, 1), 'ea3324', 'c4221c', '2b1720', [(0, .82, -.55), (.62, .55, -.55), (.80, -.12, -.58), (.42, -.10, -.9)], [.24, .24, .23, .22], '453040', '6d4c60', '5a7f2a', 'a58aa0', True)
@bug
def ladybird_yellow(): return ladybird('ladybird_yellow', (5.5, 1), 'ffc72c', 'f2a21e', '4a2417', [(.32, .8, -.5), (.72, .55, -.4), (.30, .35, -.9), (.78, .15, -.62), (.95, -.1, -.25), (.42, -.12, -.9), (.75, -.4, -.5), (.25, -.55, -.8)], [.13, .14, .14, .13, .12, .14, .13, .12], '6a3f34', '93604c', '3f7fb0', 'e0a06a')
@bug
def mantis():
    b = Bug('mantis', tile=(0, 2)); b.bone('body', None, (0, 1.5, -.3)); b.bone('neck', 'body', (0, 1.7, -.1)); b.bone('head', 'neck', (0, 3.5, .75)); b.bone('abd', 'body', (0, 1.45, -.55)); P = curve([(0, 1.5, -.35), (0, 2.1, .1), (0, 2.9, .5), (0, 3.5, .75)], 16); b.tube('neck', 'body', P, np.interp(np.linspace(0, 1, 16), [0, .3, .65, .85, 1], [.34, .28, .30, .24, .13]), 14)
    b.blob('body', 'body', (0, 1.5, -.45), (.40, .38, .5), n=8); b.blob('abd', 'abd', (0, 1.45, -1.5), (.55, .50, 1.25), [((0, 0, -1), .08, .5)], n=11); H = b.blob('head', 'head', (0, 3.92, .92), (.74, .52, .44), [((0, -1, .35), .32, .55), ((1, .45, .2), .12, .5), ((-1, .45, .2), .12, .5)], n=13)
    b.face('head', (.36, 4.08, 1.18), (.27, .33, .20), 17, 16, iris='9a5fd0', lid='f7a9c4', mouth=H.at((0, -.78, 1)), mw=.15, brow=(.18, .034, .02, .4), lash=.20, lip='d8456f', blush=.6, rest=(0, 1.2)); b.antenna('head', [(.18, 4.42, .95), (.42, 5.05, 1.0), (.85, 5.3, .8)], .032, nb=3, seg=11, club=.06)
    b.arms('neck', (.27, 3.0, .55), (.80, .78), .105, 0, bend=(.45, -.8, .1), rest=(.2, .1, 1))
    for sd, sx in (('R', 1), ('L', -1)):
        a = b.meta['arms'][0 if sx > 0 else 1]; N, K = A(*a['ankle']), A(*a['knee']); d = nrm(N - K); dn = nrm(A(0, -1, -.3) - d * (A(0, -1, -.3) @ d)); b.tube(f'arm{sd}c', 'blade', curve([N - d * .05, N + d * .16 + dn * .16, N + d * .10 + dn * .48, N - d * .14 + dn * .72], 10), np.linspace(.12, .035, 10), 9)
        b.bone('ely' + sd, 'body', (sx * .12, 1.85, -.5)); b.half('ely' + sd, 'ely', (0, 1.52, -1.6), (.62, .56, 1.45), sx, lambda D: D[:, 1] - (-.12), 11)
    walkers(b, 'body', [((.25, 1.4, -.2), (1.0, 2.1, .3), (1.25, .75)), ((.25, 1.4, -.6), (1.0, 2.0, -1.1), (1.25, -1.6))], .085, .11)
    b.mat('body', 'f58fb2', 'ffd9d8', .5, .2); b.mat('head', 'f99fbd', 'ffe0dc', .45, .15); b.mat('abd', 'ffd3d6', 'f58fb2', .5, .2, fn=bands(6, 'f07ba4', .22)); b.mat('ely', 'fff0ea', 'f9b3c8', .4, .2, fn=lambda p, n, q, i, c: mix(c, hexc('9fdca8'), ss(.1, .9, q[:, 2]) * .7)); b.mat('leg', 'f7a0bc', None, .5, .1); b.mat('foot', 'd8658f'); b.mat('arm', 'ffc6d2', None, .5, .1); b.mat('blade', 'e26a95', None, .35); b.mat('antenna', 'd8658f'); b.mat('brow', 'a83f6c', None, .9, .2); return b
@bug
def strider():
    b = Bug('strider', tile=(1, 2), size=256); b.bone('body', None, (0, .75, 0)); b.bone('head', 'body', (0, 1.0, .5)); b.blob('body', 'body', (0, .78, -.15), (.30, .27, .85), [((0, 0, -1), .05, .5)], n=9); H = b.blob('head', 'head', (0, 1.28, .62), (.46, .42, .40), CHK(.08), n=10); b.half('head', 'cap', (0, 1.30, .58), (.47, .43, .42), 0, lambda D: D[:, 1] - (.22 + .42 * D[:, 2]), 11, 1.06)
    b.face('head', (.18, 1.33, .93), (.165, .205, .13), 10, 6, iris='2f8fb0', lid='8fa6c0', mouth=H.at((0, -.55, 1)), mw=.14, brow=(.10, .028, -.02, .3), blush=.4)
    for sx in (1, -1): ring(b, 'head', 'gog', (sx * .19, 1.33, 1.03), (sx * .17, 0, 1), .205, .032, 16)
    walkers(b, 'body', [((.18, .75, .35), (.62, 1.2, .85), (.75, 1.3)), ((.2, .75, 0), (1.2, 1.3, .35), (2.1, .55)), ((.2, .75, -.3), (1.1, 1.3, -1.0), (1.8, -1.7))], .045, .07)
    b.mat('body', '5f7f9f', 'c9dbe2', .3, .1, .15); b.mat('head', '86a2be', 'cfe0e6', .4); b.mat('cap', 'ff6a5a', None, .3, fn=lambda p, n, q, i, c: mix(c, hexc('fff6e6'), ss(.13, .10, np.abs((q[:, 0] * 1.7 + .5) % 1 - .5)))); b.mat('gog', '2a3f58', None, .25); b.mat('leg', '46627f'); b.mat('foot', 'ff6a5a', None, .35); b.mat('brow', '2a3f58', None, .9, .2); return b
@bug
def millipede():
    b = Bug('millipede', tile=(2, 2)); N = 17; L = .52; b.bone('body', None, (0, .5, 0)); b.meta['train'] = dict(n=N, L=L)
    for k in range(N):
        z = -k * L; b.bone(f'seg{k}', 'body', (0, .56, z)); r = .54 * (1 - .38 * ss(.75, 1, k / (N - 1))); b.blob(f'seg{k}', 'seg' if k % 2 else 'seg2', (0, .60, z - L / 2), (r, r * .96, L * .66), n=6)
        for j, dz in enumerate((-.13, -.39)):
            for sd, sx in (('R', 1), ('L', -1)): b.bone(f'l{k}_{j}{sd}', f'seg{k}', (sx * .3, .3, z + dz)); b.tube(f'l{k}_{j}{sd}', 'leg', [(sx * .3, .3, z + dz), (sx * .56, .26, z + dz), (sx * .60, .08, z + dz)], [.062, .056, .05], 6); orb(b, f'l{k}_{j}{sd}', 'foot', (sx * .60, .06, z + dz + .03), (.085, .062, .11), 3)
    b.bone('head', 'seg0', (0, .8, .05)); H = b.blob('head', 'head', (0, 1.12, .34), (.70, .62, .58), CHK(.12) + [((0, -.35, 1), .07, .4)], n=12); m = H.at((0, -.52, 1)); b.face('head', (.265, 1.24, .76), (.235, .29, .18), 11, 7, iris='4a3a8a', lid='d06a58', mouth=m, mw=.20, brow=(.17, .06, .0, .3), blush=.3)
    for sx in (1, -1): b.tube('head', 'tache', curve([m[0] + A(sx * .02, .15, .05), m[0] + A(sx * .2, .14, .06), m[0] + A(sx * .38, .06, -.02), m[0] + A(sx * .5, .14, -.10)], 11), .10 * np.sin(np.linspace(.35, 1, 11) * math.pi) ** .7 + .015, 9)
    b.add(lathe([(.02, 0), (.56, 0), (.60, .05), (.62, .30), (.74, .44), (.70, .52), (.02, .56)], 24), 'head', 'cap'); V = b.V[-1]; b.V[-1] = np.stack([V[:, 0], 1.56 + V[:, 2] - V[:, 1] * .12, .22 + V[:, 1]], 1); b.half('head', 'peak', (0, 1.60, .42), (.62, .10, .58), 0, lambda D: D[:, 2] - (.15), 9); orb(b, 'head', 'gold', (0, 1.76, .84), (.10, .10, .05)); V, F = tube(curve([(math.cos(a) * .625, 1.66 - math.sin(a) * .075, .22 + math.sin(a) * .625) for a in np.linspace(0, 2 * math.pi, 14)], 26), .045, 6); b.add((V, F), 'head', 'gold')
    b.mat('seg', 'c43f3a', 'e88a5a', .3, 0, .08); b.mat('seg2', 'e0703a', 'f7b26a', .3, 0, .08); b.mat('body', 'c43f3a'); b.mat('head', 'd4604a', 'f2a676', .4, .1); b.mat('leg', 'f7c67a'); b.mat('foot', '5a2a2a'); b.mat('cap', '2a3f7a', None, .6, .3); b.mat('peak', '1a2240', None, .25); b.mat('gold', 'f7c948', None, .2); b.mat('tache', '4a2a22', None, .95, .5); b.mat('brow', '4a2a22', None, .95, .5); return b
@bug
def dungbeetle():
    b = Bug('dungbeetle', tile=(3, 2)); b.bone('body', None, (0, .8, 0)); b.bone('head', 'body', (0, 1.35, .62)); T, R = (0, 1.12, -.05), (1.12, .92, .96); b.blob('body', 'body', T, R, [((0, -1, 0), -.08, .7)], n=13); shell(b, T, R, k=.02, top=-.8, hinge=(.3, 1.9, -.1), n=14); H = b.blob('head', 'head', (0, 1.62, .78), (.66, .50, .50), [((0, -.6, .8), .26, .6)] + CHK(.08), n=12)
    b.face('head', (.25, 1.80, 1.14), (.215, .245, .17), 10, 5, iris='c07a1e', lid='5a86d0', mouth=H.at((0, -.68, 1)), mw=.26, brow=(.23, .075, -.02, .12), rest=(0, .4))
    for k in range(5): a = (k - 2) * .42; orb(b, 'head', 'head', (math.sin(a) * .5, 2.04 - abs(k - 2) * .03, .72 + math.cos(a) * .12), (.09, .10, .08), 3)
    b.arms('body', (.95, 1.35, .32), (.44, .40), .13, .20); b.feet('body', [(.46, .55, .25), (.5, .5, -.3)], [(.58, .52), (.68, -.46)], .15, .23)
    st = lambda p, n, q, i, c: mix(c, hexc('5fd0d8'), ss(.07, .03, np.abs((np.abs(q[:, 0]) * 3.6) % 1 - .5)) * .55); b.mat('ely', '2a62c0', '2f9fa8', .2, 0, .5, fn=st); b.mat('head', '3f74cc', '6fb0d8', .36, .05, .15); b.mat('body', '3666b8', '6fb0d8', .4, 0, .1, fn=belly('c9e2e8', .62, lines=2.4)); b.mat('leg', '2a52a0'); b.mat('foot', '1c3468', None, .3); b.mat('arm', '3f74cc'); b.mat('hand', '6f9fe0'); b.mat('brow', '182848', None, .95, .4); return b
def leaf_blade(b, bone, mat, o, d, L, w):
    z = nrm(A(*d)); x = nrm(np.cross(z, A(0, 0, 1))); y = np.cross(z, x); t = np.linspace(0, 1, 8); R = [A(*o) + z * L * q + np.outer(np.cos(np.linspace(0, 2 * math.pi, 10, endpoint=False)), x) * (w * math.sin(q ** .8 * math.pi) + .008) + np.outer(np.sin(np.linspace(0, 2 * math.pi, 10, endpoint=False)), y) * .02 for q in t]; b.add(rings(R), bone, mat)
@bug
def stick():
    b = Bug('stick', tile=(4, 2), size=256); b.bone('body', None, (0, 1.4, 0)); b.bone('head', 'body', (0, 3.45, .05)); C = curve([(0, .75, -.45), (0, 1.3, -.08), (.05, 2.1, .02), (-.04, 2.8, 0), (0, 3.5, .04)], 30); r = .17 + .05 * np.abs(np.sin(np.linspace(0, 1, 30) * 11)) ** 8; r[:5] *= np.linspace(.35, 1, 5); b.tube('body', 'bark', C, r, 11)
    H = b.blob('head', 'bark', (0, 3.92, .12), (.40, .52, .36), [((0, -.5, .9), .08, .5)], n=10); b.face('head', (.215, 4.05, .40), (.205, .245, .16), 13, 8, iris='6a8f3a', lid='c09a68', mouth=H.at((0, -.62, 1)), mw=.13, brow=(.13, .042, .02, .1), ir=.8); b.antenna('head', [(.12, 4.38, .15), (.22, 4.9, .2), (.5, 5.2, .25)], .04, nb=2, seg=8); leaf_blade(b, 'antR1', 'leaf', (.5, 5.2, .25), (.7, .5, .2), .6, .19); leaf_blade(b, 'body', 'leaf', (-.15, 2.2, 0), (-.8, .6, .1), .5, .16)
    b.arms('body', (.17, 3.05, .04), (.78, .74), .058, .085, mats=('bark', 'bark', 'bark')); walkers(b, 'body', [((.12, 1.35, .05), (.62, 1.75, .45), (.75, .8)), ((.12, 1.25, -.1), (.62, 1.6, -.55), (.75, -.9))], .06, .085)
    bk = lambda p, n, q, i, c: mix(mix(c, hexc('8a6440'), ss(.52, .60, fbm(p * A(1, .35, 1), 3, 5)) * .8), hexc('8fb85a'), ss(.60, .66, fbm(p, 2, 2.0)) * .85); b.mat('bark', 'c49a68', 'a87c50', .8, .2, fn=bk); b.mat('body', 'c49a68'); b.mat('leg', 'a87c50', None, .8, .2, fn=bk); b.mat('foot', '7a5636'); b.mat('leaf', '7cc24a', 'a8dc6a', .45, .1); b.mat('antenna', '8a6440'); b.mat('brow', '5f452c', None, .95, .3); return b
@bug
def weevil():
    b = Bug('weevil', tile=(5, 2)); b.bone('body', None, (0, .9, 0)); b.bone('head', 'body', (0, 1.95, .2)); T, R = (0, 1.15, -.08), (.98, 1.05, .95); b.blob('body', 'body', T, R, [((0, -1, 0), .05, .8)], n=13); shell(b, T, R, k=.0, top=-.85, hinge=(.25, 2.0, -.2), n=14); b.blob('head', 'head', (0, 2.30, .28), (.60, .56, .52), CHK(.05), n=11)
    S = curve([(0, 2.18, .7), (0, 2.12, 1.15), (0, 1.75, 1.6), (0, 1.2, 1.72)], 20); par = 'head'; nb = 4; ids = [0, 5, 10, 15, 19]
    for k in range(nb): b.bone(f'nose{k}', par, S[ids[k]]); par = f'nose{k}'
    V, F = tube(S, np.linspace(.24, .15, 20) + .05 * np.exp(-((np.linspace(0, 1, 20) - 1) / .12) ** 2), 12); b.add((V, F), 'nose0', 'head'); t = np.concatenate([np.repeat(np.arange(20), 12), [0, 19]]).astype(float); k = np.clip(np.searchsorted(ids, t, 'right') - 1, 0, nb - 1); f = ss(.2, 1, (t - np.array(ids)[k]) / 5); bb = np.array([b.bi_of(f'nose{q}') for q in range(nb)]); b.bi[-1] = np.stack([bb[k], bb[np.minimum(k + 1, nb - 1)]], 1); b.bw[-1] = np.stack([1 - f, f], 1)
    b.face('head', (.27, 2.46, .64), (.25, .30, .20), 13, 9, iris='7a4fa0', lid='4fc0a4', brow=(.19, .055, -.03, .15), rest=(0, .8)); b.meta['nose'] = 1; b.antenna('nose1', [(.16, 2.12, 1.05), (.5, 2.42, 1.15), (.66, 2.36, 1.45)], .036, nb=2, seg=8, club=.07)
    b.half('head', 'cap', (0, 2.66, .10), (.62, .50, .58), 0, lambda D: D[:, 1] - (.46 - .1 * D[:, 2]), 11, 1.05); b.half('head', 'peak', (0, 2.88, .46), (.42, .08, .42), 0, lambda D: D[:, 2] - (.0), 8); orb(b, 'head', 'cap', (0, 3.16, .10), (.09, .06, .09), 3)
    b.arms('body', (.78, 1.6, .28), (.42, .38), .085, .15); b.feet('body', [(.38, .42, .25), (.42, .4, -.3)], [(.5, .5), (.6, -.45)], .11, .19)
    b.mat('ely', '1fa58c', '17809a', .28, .1, .35, fn=lambda p, n, q, i, c: mix(c, hexc('a8f5cc'), ss(.10, .06, np.hypot((np.arctan2(p[:, 0], -p[:, 2]) * 3.2) % 1 - .5, ((p[:, 1] * 3.4) % 1 - .5) * .9) - .06))); b.mat('body', '2fb498', '8fe0c0', .4, .1, .1, fn=belly('d9f5dc', .62)); b.mat('head', '33b89c', '86dcc0', .42, .1); b.mat('cap', '6a4a8f', None, .85, .5, fn=lambda p, n, q, i, c: mix(c, hexc('8a6ab0'), .5 * ss(.1, .0, np.abs((p[:, 0] * 5) % 1 - .5)) + .5 * ss(.1, .0, np.abs((p[:, 2] * 5) % 1 - .5)))); b.mat('peak', '4a3068', None, .7, .3); b.mat('leg', '1f8a7c'); b.mat('foot', '4a3068', None, .4); b.mat('arm', '2fae94'); b.mat('hand', '8fe0c0'); b.mat('antenna', '17705f'); b.mat('bob', 'f7c948'); b.mat('brow', '0f4a44', None, .95, .4); return b
@bug
def shieldbug():
    b = Bug('shieldbug', tile=(0, 3)); b.bone('body', None, (0, .8, 0)); b.bone('head', 'body', (0, 1.6, .28)); T, R = (0, 1.18, -.08), (.98, 1.02, .56); lb = [((1, .62, 0), .30, .34), ((-1, .62, 0), .30, .34), ((0, -1, 0), .10, .5)]; b.blob('body', 'body', T, R, lb, n=14); shell(b, T, R, k=.02, top=-.97, hinge=(.15, 2.0, -.2), lobes=lb, grow=1.08, n=16)
    H = b.blob('head', 'head', (0, 1.90, .42), (.58, .48, .46), CHK(.11), n=12); b.face('head', (.235, 2.0, .74), (.235, .29, .175), 11, 8, iris='b0582a', lid='8ed05a', mouth=H.at((0, -.55, 1)), mw=.15, brow=(.15, .042, .0, .3), blush=.7, ir=1.1); b.antenna('head', [(.2, 2.3, .45), (.42, 2.62, .6), (.72, 2.5, .85)], .036, nb=3, seg=10, club=.065); b.arms('body', (.70, 1.42, .28), (.40, .36), .066, .115); b.feet('body', [(.32, .42, .15), (.34, .4, -.2)], [(.4, .4), (.46, -.34)], .08, .155)
    def sh(p, n, q, i, c): x, y = np.abs(p[:, 0]), p[:, 1]; c = mix(c, hexc('a7dc5a'), ss(.035, -.01, x - (y - .95) * .55) * ss(.95, 1.0, y)); c = mix(c, hexc('f7e48a'), ss(.045, .02, np.abs(x - (y - .95) * .55)) * ss(.93, .99, y)); return mix(c, hexc('c0663a'), ss(.72, .62, y))
    b.mat('ely', '4fae3c', '3f9a3a', .32, 0, .06, fn=sh); b.mat('body', '63bd46', 'c0e67c', .42, .1, fn=belly('eaf7bc', .62, lines=2.2)); b.mat('head', '6cc44a', 'b5e276', .42, .1); b.mat('leg', '4fa03c'); b.mat('foot', '9a5030'); b.mat('arm', '63bd46'); b.mat('hand', 'c0e67c'); b.mat('antenna', '4a8a34'); b.mat('bob', 'f0924a'); b.mat('brow', '2f6426', None, .95, .3); return b
@bug
def earwig():
    b = Bug('earwig', tile=(1, 3)); b.bone('body', None, (0, .8, 0)); b.bone('head', 'body', (0, 1.72, .12)); b.blob('body', 'body', (0, 1.15, .02), (.60, .74, .52), [((0, -1, 0), .08, .8)], n=11); H = b.blob('head', 'head', (0, 2.22, .24), (.62, .55, .52), CHK(.10), n=12); b.face('head', (.25, 2.33, .62), (.235, .285, .19), 11, 8, iris='4f8f3f', lid='c9774a', mouth=H.at((0, -.56, 1)), mw=.18, brow=(.15, .04, .0, .4), lash=.13, lip='c9484a', blush=.7, rest=(0, .5)); par = 'body'
    b.half('head', 'scarf', (0, 2.24, .20), (.66, .60, .57), 0, lambda D: D[:, 1] - (.52 * D[:, 2] + .02), 13, 1.05); 
    for sx in (1, -1): leaf_blade(b, 'head', 'scarf', (sx * .04, 1.70, .58), (sx * .9, -.45, .3), .36, .11)
    orb(b, 'head', 'scarf', (0, 1.70, .58), .085)
    for k in range(4): z = -.45 - .46 * k; y = .80 - .05 * k; b.bone(f'ab{k}', par, (0, y, z + .15)); par = f'ab{k}'; w = (.52, .50, .44, .34)[k]; b.blob(par, 'abd', (0, y, z - .1), (w, w * .72, .40), n=8)
    for sd, sx in (('R', 1), ('L', -1)): b.bone('pin' + sd, par, (sx * .15, .66, -2.05)); b.tube('pin' + sd, 'pin', curve([(sx * .14, .66, -2.02), (sx * .48, .78, -2.35), (sx * .46, 1.02, -2.85), (sx * .10, 1.18, -3.05)], 13), np.linspace(.13, .05, 13), 9)
    b.antenna('head', [(.3, 2.72, .32), (.6, 3.05, .7), (.95, 2.9, 1.15)], .036, seg=11, nb=3, club=.055); b.arms('body', (.5, 1.52, .14), (.44, .40), .075, .125); b.feet('body', [(.26, .62, .18), (.3, .6, -.15)], [(.36, .4), (.44, -.3)], .09, .165)
    b.mat('body', 'b25a34', 'e8a468', .4, .1, fn=belly('ffe2b4', .6)); b.mat('head', 'c06a3c', 'ecae74', .42, .1); b.mat('abd', '9a4426', 'd07c48', .28, 0, .06); b.mat('scarf', 'fff2dc', None, .85, .4, fn=lambda p, n, q, i, c: mix(c, hexc('dc4a44'), ss(.17, .13, np.hypot((np.arctan2(p[:, 0], p[:, 1] - 1.9) * 3) % 1 - .5, (p[:, 2] * 3.6) % 1 - .5)))); b.mat('pin', 'e8a45a', None, .25); b.mat('leg', '9a4a2c'); b.mat('foot', '5a2a1e'); b.mat('arm', 'b25a34'); b.mat('hand', 'ecae74'); b.mat('antenna', '8a4226'); b.mat('brow', '5a2a1a', None, .95, .3); return b
@bug
def fly():
    b = Bug('fly', tile=(2, 3)); b.bone('body', None, (0, 1.0, 0)); b.bone('head', 'body', (0, 1.75, .12)); b.bone('abd', 'body', (0, .95, -.25)); b.blob('body', 'body', (0, 1.25, 0), (.52, .58, .48), n=10); b.blob('abd', 'abd', (0, .98, -.62), (.56, .52, .62), n=10); H = b.blob('head', 'head', (0, 2.14, .22), (.58, .50, .44), CHK(.06), n=11)
    b.face('head', (.33, 2.32, .46), (.355, .42, .26), 20, 10, iris='d8342a', lid='5a8f8a', mouth=H.at((0, -.72, 1)), mw=.15, brow=(.19, .036, .0, .3), rest=(0, .5), ir=.86); b.antenna('head', [(.06, 2.62, .5), (.12, 2.82, .62), (.24, 2.88, .74)], .03, nb=2, seg=6, club=.045)
    b.half('body', 'bib', (0, 1.36, .02), (.55, .58, .50), 0, lambda D: np.minimum(np.minimum(D[:, 2] - .25, .30 + .55 * np.clip(D[:, 1] + .35, 0, 1) - np.abs(D[:, 0])), np.minimum(.78 - D[:, 1], D[:, 1] + .62)), 14, 1.07); b.arms('body', (.44, 1.5, .14), (.42, .40), .05, .095); b.feet('body', [(.24, .82, .14), (.28, .8, -.1)], [(.38, .42), (.5, -.3)], .055, .13, lift=.18)
    b.wing('wingF', 'body', (.28, 1.6, -.35), (2.0, .35, -.15), (.1, 0, 1.0), 0, off=.5)
    b.mat('body', '2f8f86', '6cc8b4', .3, 0, .35); b.mat('abd', '3a9f7c', '2f6fb0', .22, 0, .7); b.mat('head', '3f8f8a', '9ad8c4', .4, .05, .1); b.mat('bib', 'fffaf0', None, .85, .2, fn=lambda p, n, q, i, c: mix(c, hexc('e2584a'), .75 * ss(.10, .07, np.abs((p[:, 0] * 3.2) % 1 - .5)) * .6 + .75 * ss(.10, .07, np.abs((p[:, 1] * 3.2) % 1 - .5)) * .6)); b.mat('leg', '2a3f48'); b.mat('foot', '1f2c34'); b.mat('arm', '2a3f48'); b.mat('hand', '6a8f94'); b.mat('antenna', '2a3f48'); b.mat('brow', '1f2c34', None, .95, .3); return b
@bug
def dragonfly():
    b = Bug('dragonfly', tile=(3, 3)); b.bone('body', None, (0, 1.3, 0)); b.bone('head', 'body', (0, 2.05, .3)); b.blob('body', 'jacket', (0, 1.5, .05), (.62, .72, .62), n=11); b.blob('body', 'ruff', (0, 2.0, .2), (.58, .24, .50), n=8, hair=(500, .13, 0)); H = b.blob('head', 'head', (0, 2.48, .46), (.66, .56, .52), CHK(.08) + [((0, -.7, .8), .12, .5)], n=12); par = 'body'
    b.half('head', 'helmet', (0, 2.52, .40), (.70, .60, .58), 0, lambda D: D[:, 1] - (.75 * D[:, 2] - .10), 13, 1.05); b.face('head', (.26, 2.56, .82), (.235, .285, .19), 11, 6, iris='1f9f8a', lid='6cc0d8', mouth=H.at((0, -.64, 1)), mw=.22, brow=(.18, .06, .0, .15), rest=(0, .35))
    for sx in (1, -1): ring(b, 'head', 'gold', (sx * .25, 3.0, .74), (sx * .15, .55, 1), .20, .045, 18); orb(b, 'head', 'lens', (sx * .245, 2.98, .71), (.18, .16, .10), 5)
    a = np.linspace(0, 2 * math.pi, 30); b.add(tube(np.stack([np.sin(a) * .74, 2.86 + np.cos(a) * .10, .40 + np.cos(a) * .62 - .30], 1), .045, 6), 'head', 'strap')
    for k in range(6): z = -.5 - .66 * k; y = 1.25 + .10 * k; b.bone(f'ab{k}', par, (0, y, z + .2)); par = f'ab{k}'; w = (.36, .30, .25, .24, .26, .28)[k]; b.blob(par, 'abd', (0, y, z - .12), (w, w, .42), n=6)
    b.arms('body', (.54, 1.8, .2), (.46, .42), .085, .14); b.feet('body', [(.26, .95, .3), (.3, .95, 0)], [(.36, .5), (.46, -.2)], .085, .16, lift=.12)
    b.wing('wingF', 'body', (.3, 2.0, -.25), (4.0, .7, .25), (0, 0, .95), 3, curl=.02, off=.6); b.wing('wingH', 'body', (.3, 1.7, -.4), (3.5, .1, -.45), (.1, 0, 1.15), 3, curl=.02, off=.6)
    b.mat('jacket', '9a5a34', 'b8743f', .6, .2, fn=lambda p, n, q, i, c: mix(c, hexc('f7e6c4'), ss(.05, .035, np.abs(q[:, 0])) * ss(.2, .4, q[:, 2]))); b.mat('ruff', 'fff3dc', None, .95, 1); b.mat('body', '2a9fc0'); b.mat('head', '46b8d4', 'a6e2dc', .4, .05, .1); b.mat('helmet', '8a4a2a', 'a8623a', .6, .2); b.mat('gold', 'f2bf4a', None, .2); b.mat('lens', '3a5f6a', None, .09, 0, .5); b.mat('strap', '5a2f1e', None, .7); b.mat('abd', '2f9fd0', '2f62b8', .25, 0, .5, fn=lambda p, n, q, i, c: mix(c, hexc('16305a'), ss(-.35, -.6, q[:, 2]))); b.mat('leg', '2a6f98'); b.mat('foot', '6a3a22', None, .4); b.mat('arm', '9a5a34', None, .6, .2); b.mat('hand', '46b8d4'); b.mat('brow', '1f4a5a', None, .95, .4); return b
@bug
def butterfly():
    b = Bug('butterfly', tile=(4, 3), size=256); b.bone('body', None, (0, .9, 0)); b.bone('head', 'body', (0, 1.72, .05)); b.bone('abd', 'body', (0, .95, -.12)); b.blob('body', 'dress', (0, 1.28, 0), (.30, .52, .28), [((0, -1, 0), .12, .8)], n=9); b.blob('abd', 'dress', (0, .88, -.5), (.26, .24, .55), n=8); H = b.blob('head', 'head', (0, 2.12, .14), (.52, .47, .44), CHK(.08), n=11)
    b.face('head', (.21, 2.21, .46), (.20, .255, .16), 11, 9, iris='7a4fd0', lid='a86ad8', mouth=H.at((0, -.55, 1)), mw=.13, brow=(.13, .026, .01, .5), lash=.20, lip='e0375f', blush=.7, rest=(0, .9), ir=1.05); b.antenna('head', [(.14, 2.54, .2), (.4, 3.05, .4), (.8, 3.1, .62)], .026, nb=3, seg=10, club=.075)
    for k in range(9): a = (k / 8 - .5) * 2.6; orb(b, 'body', 'pearl', (math.sin(a) * .22, 1.70 - .05 * math.cos(a), .02 + math.cos(a) * .22), .045, 3)
    b.arms('body', (.24, 1.55, .06), (.42, .38), .042, .078); b.feet('body', [(.14, .8, .1), (.16, .78, -.1)], [(.24, .3), (.3, -.25)], .048, .105, lift=.1); b.wing('wingF', 'body', (.16, 1.55, -.15), (2.7, .95, .1), (-.35, 0, 1.9), 4, off=.55, curl=.04); b.wing('wingH', 'body', (.16, 1.25, -.2), (2.0, -.35, -.7), (.4, 0, 1.8), 5, off=.5, curl=.04)
    b.mat('dress', '3f52b8', '7a6ae0', .55, .4); b.mat('body', '3f52b8'); b.mat('head', '8f9af0', 'd9d4ff', .45, .2); b.mat('pearl', 'fffaf0', None, .12, 0, .3); b.mat('leg', '3a3f7a'); b.mat('foot', 'e0375f', None, .25); b.mat('arm', '7a86e0'); b.mat('hand', 'e2e0ff'); b.mat('antenna', '2f2a5a'); b.mat('bob', 'f7c948'); b.mat('brow', '2f2a5a', None, .95, .2); return b
@bug
def firefly():
    b = Bug('firefly', tile=(4.5, 3), size=256); b.bone('body', None, (0, .7, 0)); b.bone('head', 'body', (0, 1.28, .06)); b.bone('abd', 'body', (0, .8, -.2)); b.blob('body', 'body', (0, .92, 0), (.42, .48, .38), n=9); b.blob('abd', 'lamp', (0, .78, -.62), (.48, .46, .56), n=10); H = b.blob('head', 'head', (0, 1.68, .14), (.54, .47, .45), CHK(.09), n=11)
    shell(b, (0, .95, -.06), (.46, .54, .42), k=-.2, top=-.45, hinge=(.1, 1.3, -.2), n=9); b.face('head', (.215, 1.74, .47), (.20, .25, .165), 11, 7, iris='c98a1e', lid='c06a4a', mouth=H.at((0, -.56, 1)), mw=.16, brow=(.13, .04, .0, .25), ir=1.05); b.half('head', 'hat', (0, 1.80, .10), (.57, .46, .50), 0, lambda D: D[:, 1] - (.26 + .1 * D[:, 2]), 11, 1.05)
    a = np.linspace(0, 2 * math.pi, 25); b.add(tube(np.stack([np.cos(a) * .60, 1.955 + np.sin(a) * .05, .10 + np.sin(a) * .56], 1), .045, 6), 'head', 'hat'); b.half('head', 'hat', (0, 1.98, .42), (.40, .07, .40), 0, lambda D: D[:, 2] - (0), 7); orb(b, 'head', 'torch', (0, 2.14, .56), (.11, .11, .08), 4); b.antenna('head', [(.36, 2.1, .1), (.52, 2.38, .16), (.7, 2.44, .36)], .03, nb=2, seg=7, club=.06)
    b.arms('body', (.36, 1.12, .1), (.32, .30), .055, .10); b.feet('body', [(.2, .52, .12), (.22, .5, -.12)], [(.28, .32), (.34, -.26)], .065, .13); b.wing('wingF', 'body', (.2, 1.2, -.28), (1.7, .3, -.2), (.1, 0, .85), 0, off=.5)
    b.mat('body', 'e2703a', 'f7b45e', .42, .1, fn=belly('fff0c0', .55)); b.mat('ely', '5a3444', '7a4a58', .4); b.mat('lamp', 'f4ff8a', None, .45, 0, 0, .9, fn=lambda p, n, q, i, c: mix(c, c * .72, ss(.12, .05, np.abs((q[:, 2] * 1.8) % 1 - .5)))); b.mat('head', 'd06444', 'f2a070', .42, .1); b.mat('hat', 'ffcf2e', None, .3); b.mat('torch', 'fffbe0', None, .2, 0, 0, .8); b.mat('leg', '6a3a40'); b.mat('foot', '3a2028'); b.mat('arm', 'c05c3e'); b.mat('hand', 'f2a070'); b.mat('antenna', '6a3a40'); b.mat('bob', 'f4ff8a', None, .3, 0, 0, .5); b.mat('brow', '5a2a24', None, .95, .3); return b
@bug
def worm():
    b = Bug('worm', tile=(5, 3), size=256); b.bone('body', None, (0, 0, 0)); N = 9
    par = 'body'
    for k in range(N): b.bone(f'seg{k}', par, (0, 0, k * .6)); par = f'seg{k}'
    ch = [(f'seg{k}', k * .6) for k in range(N)]; R = []; a = np.linspace(0, 2 * math.pi, 20, endpoint=False)
    for t in np.linspace(0, 1, 60): z = -.3 + 5.3 * t; r = .50 * (1 - .05 * abs(math.sin(t * 50))) * (1 + .20 * math.exp(-((t - .60) / .06) ** 2)); R.append(np.stack([np.cos(a) * r, np.sin(a) * r, np.full(20, z)], 1))
    b.add(rings(R), ch, 'skin', (0, 0, 2.5), (.45, .45, 2.8)); b.bone('head', f'seg{N-1}', (0, 0, 4.8)); H = b.blob('head', 'head', (0, .06, 5.0), (.66, .62, .62), CHK(.10), n=12); b.face('head', (.235, .28, 5.44), (.215, .27, .19), 11, 7, iris='7a4a6a', lid='f79a90', mouth=H.at((0, -.42, 1)), mw=.20, brow=(.14, .036, .0, .35), blush=.8, ir=1.05)
    b.mat('skin', 'f0857e', 'ffc4b0', .34, 0, .04, fn=lambda p, n, q, i, c: mix(mix(c, c * .84, ss(.3, .1, np.abs((p[:, 2] * 3.2) % 1 - .5)) * .7), hexc('ffab8c'), np.exp(-((p[:, 2] - 2.88) / .40) ** 2))); b.mat('head', 'f28c84', 'ffc9b6', .38); b.mat('body', 'f0857e'); b.mat('brow', 'a84a50', None, .95, .3); return b
@bug
def aphid():
    b = Bug('aphid', tile=(5.5, 3), size=256); b.q = .7; b.bone('body', None, (0, .3, 0)); b.bone('head', 'body', (0, .42, .18)); b.blob('body', 'body', (0, .42, -.10), (.36, .36, .42), [((0, .2, -1), .08, .6)], n=10); H = b.blob('head', 'head', (0, .56, .20), (.33, .30, .28), CHK(.08), n=9); b.face('head', (.125, .62, .40), (.115, .145, .095), 10, 7, iris='c0483a', lid='b4e26a', mouth=H.at((0, -.5, 1)), mw=.10, brow=(.075, .018, .0, .3), blush=.7, ir=1.1); b.antenna('head', [(.10, .83, .22), (.2, 1.0, .2), (.32, 1.02, .05)], .022, nb=2, seg=6, club=.036)
    for sx in (1, -1): b.tube('body', 'foot', [(sx * .14, .72, -.32), (sx * .19, .86, -.44)], [.04, .034], 6)
    b.arms('body', (.26, .42, .15), (.13, .12), .028, .045, thumb=False); b.feet('body', [(.14, .18, .1), (.16, .18, -.18)], [(.2, .18), (.22, -.22)], .035, .068); b.mat('body', 'a4e05a', 'dcf5a4', .4, .1, fn=spots([(.6, .6, -.3), (.2, .9, -.6), (.75, .1, -.7)], [.16, .13, .15], '7cc648', .2)); b.mat('head', 'aee668', 'e0f7b0', .4, .1); b.mat('leg', '86bf4a'); b.mat('foot', '6a9a3c'); b.mat('arm', '86bf4a'); b.mat('hand', 'c8ee8a'); b.mat('antenna', '6a9a3c'); b.mat('brow', '4a7a2c', None, .95, .2); return b
@bug
def harvestman():
    b = Bug('harvestman', tile=(3.5, 2.5) if False else (4.5, 2), size=256); H_ = 5.0; b.bone('body', None, (0, H_, 0)); b.bone('head', 'body', (0, H_, .05)); H = b.blob('head', 'head', (0, H_ + .12, 0), (.92, .80, .82), CHK(.07) + [((0, 1, 0), .06, .6)], n=13); b.face('head', (.32, H_ + .34, .66), (.29, .36, .22), 12, 8, iris='3a6fb8', lid='f0a45a', mouth=H.at((0, -.45, 1)), mw=.30, brow=(.20, .055, .01, .35), blush=.5)
    walkers(b, 'body', [((.55, H_, .4), (2.0, 6.9, 1.7), (2.7, 3.2)), ((.7, H_, .15), (3.0, 7.2, .8), (4.3, 1.3)), ((.7, H_, -.15), (3.0, 7.2, -.7), (4.2, -1.2)), ((.55, H_, -.4), (2.0, 6.9, -1.7), (2.7, -3.4))], .075, .12)
    for x, y, z, r in ((0, .95, 0, .34), ): b.add(lathe([(.02, 0), (.62, 0), (.64, .05), (.42, .08), (.36, .55), (.33, .60), (.02, .60)], 22), 'head', 'hat'); V = b.V[-1]; b.V[-1] = np.stack([V[:, 0] * .8, H_ + .84 + V[:, 2] * .9 + V[:, 0] * .12, V[:, 1] * .8 - .05], 1)
    b.mat('head', 'f2924a', 'ffcf8e', .45, .15); b.mat('body', 'f2924a'); b.mat('leg', '7a4a3a', None, .45, 0, fn=lambda p, n, q, i, c: mix(c, hexc('f2b46a'), ss(.12, .08, np.abs((p[:, 1] * .62) % 1 - .5)))); b.mat('foot', '5a3328'); b.mat('hat', '4a6a8a', None, .8, .4, fn=lambda p, n, q, i, c: mix(c, hexc('f7e2b0'), ss(.09, .06, np.abs(p[:, 1] - 6.0)))); b.mat('brow', '8a4a26', None, .95, .3); return b


if __name__ == '__main__':
    import sys, time, pickle, os
    OUT = os.environ.get('SH_CACHE', '/tmp/sh'); os.makedirs(OUT, exist_ok=True)
    for nm in sys.argv[1:] or BUGS:
        t = time.time(); reset(); b = BUGS[nm](); r = build(b, b.size); r.update(bones=b.bones, legs=b.legs, wings=b.wings, size=b.size, tile=b.meta['tile'], meta={k: v for k, v in b.meta.items() if k in ('face', 'arms', 'curl', 'chain', 'train', 'brow', 'nose')})
        pickle.dump(r, open(f'{OUT}/{nm}.pkl', 'wb')); print(nm, len(r['p']) // 3, 'tris', len(b.bones), 'bones', round(time.time() - t, 1), 's', flush=True)
