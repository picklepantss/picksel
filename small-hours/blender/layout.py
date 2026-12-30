# ================= the junk =================
GLASS = []   # rendered with their own shader: (name, VF, matrix, tint, collide)
A1 = dict(atlas='A')
# --- old light bulb, screw-end down, the middle of everything
Mb = at(0, 8.5, -1.7, ry=5, rx=-6)
prof = [(1.28, 1.2), (1.3, 1.6)]; 
thr = [(.55, -1.1), (.62, -1.0)] + [(1.22 + .1 * math.sin(t * 5 * 2 * math.pi), -.9 + 2.7 * t) for t in np.linspace(0, 1, 50)] + [(1.3, 1.9), (1.32, 2.4), (1.2, 2.5), (0.05, 2.5)]
add('bulb_screw', lathe(thr, 40), rusty(solid('b9a77c', '8f7d58', 2), .45, 1.), Mb, k=(.35, 1, 0, .2), **A1)
g = [(1.22, 2.35)] + [(1.22 + 2.35 * ss(0, 1, t) ** 1.1, 2.4 + 3.9 * t) for t in np.linspace(0, 1, 14)] + [(3.57 * math.cos(t), 6.3 + 3.75 * math.sin(t)) for t in np.linspace(.12, math.pi / 2 - .02, 16)]
GLASS.append(('bulb', lathe(g, 48), Mb, (1, .93, .8), True))
add('bulb_stem', lathe([(.05, 2.4), (.7, 2.45), (.5, 3.2), (.32, 4.4), (.36, 4.8), (.05, 4.9)], 16), solid('cfe0d8'), Mb, k=(.1, 0, 0, 0), collide=False, dirt=0, **A1)
fil = [(math.sin(a) * .95, .25 * math.cos(a * 9), 6.5 + .3 * math.cos(a * 2)) for a in np.linspace(-1.35, 1.35, 60)]
add('filament', join(tube(fil, .05, 6), tube([(-.3, 0, 4.7), fil[0]], .035, 6), tube([(.3, 0, 4.7), fil[-1]], .035, 6)), solid('8a7a5a'), Mb, k=(.4, 1, 0, 0), collide=False, dirt=0, **A1)
# --- the stage: a cassette
Mc = at(0, .6, .52, rz=-4, rx=1.5)
add('cassette', join(rbox(10, 6.4, .95, .12, 2, 0), mv(rbox(5.2, 1.5, 1.25, .1), (0, -2.35, 0))), lambda p, P, n, ao: np.where(((p[:, 2] > .4) & (p[:, 1] > -3.2))[:, None], labels.sample(labels.get('cassette'), p[:, 0] / 10 + .5, p[:, 1] / 6.4 + .5), hexc('3a3c42')), Mc, k=(.35, 0, 0, .15), ts=1.7, dirt=.35, **A1)
# --- soda can
def can():
    p = [(.05, .45), (2.2, .42), (2.55, .02), (2.75, .0), (3.25, .8)] + [(3.3, z) for z in np.linspace(1.0, 10.6, 26)] + [(3.2, 11.0), (2.75, 11.75), (2.68, 11.95), (2.78, 12.05), (2.66, 12.08), (2.52, 11.8), (2.3, 11.62), (.05, 11.66)]
    V, F = lathe(p, 64); a = np.arctan2(V[:, 1], V[:, 0]); d = 1.15 * np.exp(-((a + 1.9) / .55) ** 2 - ((V[:, 2] - 6.6) / 1.9) ** 2) + .5 * np.exp(-((a - .4) / .4) ** 2 - ((V[:, 2] - 3.6) / 1.2) ** 2); r = np.hypot(V[:, 0], V[:, 1]); k = (r - d * ss(1.5, 3, r)) / np.maximum(r, 1e-6); V[:, :2] *= k[:, None]; return V, F
Ms = at(-21, 21, -.7, rx=5, ry=-7, rz=150)
add('soda', can(), dimg(cyl('soda', 3.3, .9, 11.0, 'b9bec2'), lambda p, P, n, ao, c: rusty(lambda *_: c, .16, .9)(p, P, n, ao)), Ms, k=(.3, .75, 0, .1), ts=1.25, dirt=.45, **A1)
add('tab', join(mv(torus(.42, .1, 20, 8), (0, .55, 11.86)), mv(rbox(.8, .9, .1, .05), (0, -.15, 11.82)), mv(torus(.95, .05, 28, 6), (0, -1.0, 11.67))), solid('c3c7ca'), Ms, k=(.25, 1, 0, 0), **A1)
# --- bean tin on its side: Odette's
def tin():
    out = [(3.95, z) if i % 2 else (3.86, z) for i, z in enumerate(np.linspace(1.6, 9.4, 27))]; p = [(4.05, .02), (4.12, .12), (4.05, .3), (3.95, .5)] + out + [(3.95, 10.7), (4.05, 10.85), (4.1, 11), (4.0, 11.12), (.05, 11.05), (.05, 10.9), (3.8, 10.85)] + [(r - .13, z) for r, z in out[::-1]] + [(3.82, .5), (3.95, .1), (4.02, 0)]; return lathe(p, 60, cap=False)
Mt = at(36, -1, 3.15, ry=90, rz=6) @ T3(z=-5.5, rz=205)
add('beans', tin(), dimg(cyl('beans', 3.7, 1.2, 9.8, 'a9a597'), lambda p, P, n, ao, c: rusty(lambda *_: np.where((np.hypot(p[:, 0], p[:, 1]) > 3.8)[:, None], np.where((fbm(p + 40, 4, .45) + .02 * p[:, 2] > .64)[:, None], hexc('a9a597'), c), hexc('8d8776')), .42, .55, lambda p: .22 * ss(1.4, .3, p[:, 2]) + .22 * ss(9.8, 10.8, p[:, 2]))(p, P, n, ao)), Mt, k=(.42, .6, 0, .3), ts=1.05, dirt=.55, **A1)
a = np.linspace(0, 2 * math.pi, 64, endpoint=False); lr = 3.7 + .12 * np.sin(a * 17) * np.sin(a * 5)
add('beanlid', rings([np.stack([np.cos(a) * lr * s, np.sin(a) * lr * s, .1 * np.cos(s * 14) + .25 * np.cos(a) * s * s + z], 1) for s, z in ((.05, 0), (.3, 0), (.5, 0), (.7, 0), (.85, 0), (1, 0), (1, .1), (.85, .1), (.5, .1), (.05, .1))], False), rusty(solid('b0ab9c'), .5, .7), at(28.2, 5.2, 2.5, ry=62, rz=-38), k=(.4, .9, 0, .2), **A1)
# --- wristwatch: the town clock
Mw = at(13.6, -8.6, 1.75, rx=56, rz=52)
add('watch', join(lathe([(.05, -.42), (1.7, -.42), (1.95, -.3), (2.0, 0), (1.95, .3), (1.78, .42), (1.68, .36), (1.66, .16), (.05, .16)], 56), *[mv(rbox(.32, .8, .4, .08), (sx * 1.0, sy * 2.0, -.08)) for sx in (1, -1) for sy in (1, -1)], mv(lathe([(.05, 0), (.24, 0), (.26, .3), (.05, .32)], 16), (1.95, 0, 0), rotm('Y', 90))), lambda p, P, n, ao: np.where(((np.hypot(p[:, 0], p[:, 1]) < 1.665) & (p[:, 2] > .1))[:, None], labels.sample(labels.get('dial'), p[:, 0] / 3.4 + .5, p[:, 1] / 3.4 + .5), mix(hexc('d9b76a'), hexc('a57c3a'), fbm(p, 3, 2))), Mw, k=(.3, .55, 0, .05), ts=2.1, dirt=.2, **A1)
def strap(sy, n, P): 
    C = curve(P, n); R = []
    for i, c in enumerate(C): d = nrm(C[min(i + 1, n - 1)] - C[max(i - 1, 0)]); u = nrm(np.cross(A(1, 0, 0), d)); w = .82 - .14 * i / n; R.append(np.array([c + A(s * w, 0, 0) + u * t for s, t in ((-1, -.08), (-.9, -.1), (.9, -.1), (1, -.08), (1, .08), (.9, .12), (-.9, .12), (-1, .08))]))
    return rings(R)
lea = lambda p, P, n, ao: mix(mix(hexc('7a3f24'), hexc('4f2617'), ss(.4, .65, fbm(p, 4, 1.6))), hexc('e0b070'), ss(.05, .02, np.abs(np.abs(p[:, 0]) - .62)) * ss(.45, .4, np.abs((p[:, 1] * 4) % 1 - .5)) * .8)
add('strapA', strap(1, 26, [(0, 2.1, 0), (0, 3.0, -.5), (0, 3.6, -1.6), (0, 4.6, -2.6), (0, 6.4, -2.9)]), lea, Mw, k=(.6, 0, 0, .3), **A1); add('strapB', strap(-1, 22, [(0, -2.1, 0), (0, -2.7, .2), (0, -3.4, 1.2), (0, -4.4, 2.6), (0, -5.6, 4.4)]), lea, Mw, k=(.6, 0, 0, .3), **A1)
# --- matchbox, home
Mm = at(1.5, -40, .95, rz=14)
W_, D_, H_ = 5.3, 3.6, 1.55
add('matchbox', join(mv(rbox(W_, D_, .09, .02, 1), (0, 0, H_ / 2)), mv(rbox(W_, D_, .09, .02, 1), (0, 0, -H_ / 2)), mv(rbox(W_, .09, H_, .02, 1), (0, D_ / 2, 0)), mv(rbox(W_, .09, H_, .02, 1), (0, -D_ / 2, 0))), lambda p, P, n, ao: np.where((p[:, 2] > H_ / 2 + .02)[:, None], labels.sample(labels.get('matchbox'), p[:, 0] / W_ + .5, p[:, 1] / D_ + .5), np.where((np.abs(p[:, 1]) > D_ / 2 + .02)[:, None], mix(hexc('5b3a30'), hexc('3c241f'), vnoise(p * 14)), hexc('c9a878'))), Mm, k=(.8, 0, 0, .1), ts=2., dirt=.3, **A1)
Mt2 = Mm @ T3(-3.4, 0, -.04)
add('tray', join(mv(rbox(W_ - .1, D_ - .25, .08, .02, 1), (0, 0, -.62)), *[mv(rbox(W_ - .1, .08, 1.25, .02, 1), (0, s * (D_ / 2 - .16), 0)) for s in (1, -1)], *[mv(rbox(.08, D_ - .25, 1.25, .02, 1), (s * (W_ / 2 - .08), 0, 0)) for s in (1, -1)]), solid('d8b98a', 'c39f6e', 1.5), Mt2, k=(.85, 0, 0, .15), dirt=.3, **A1)
def match(burnt=False): return join(rbox(.2, 4.3, .2, .02, 1, 1), mv(ball((0, 0, 0), (.17, .17, .3), 8, 12), (0, 2.2, 0), rotm('X', 90)))
def mpaint(b): return lambda p, P, n, ao: np.where((p[:, 1] > 1.92)[:, None], hexc('2a2422') if b else hexc('d23a2a'), mix(mix(hexc('e2c08a'), hexc('c79a5e'), fbm(p * A(6, .6, 6), 3, 1)), hexc('2a2422'), (ss(.2, 1.6, p[:, 1] + .5 * fbm(p, 2, 3)) if b else 0)))
for i, (x, y, dz, rx, ry, rz, b) in enumerate([(-5.8, -5.6, .12, 0, 0, 62, 0), (6.2, -5.2, .12, 0, 0, -48, 1), (7.4, -4.6, .3, 4, 0, -30, 0), (-10.5, 17, .1, 0, 0, 100, 1), (5, -32, .1, 0, 0, 20, 0), (-2.2, -31, .12, 3, 0, -70, 0), (17, 13, .12, 0, 0, 10, 1), (-30, -9, .1, 0, 0, 40, 0)]): add(f'match{i}', match(), mpaint(b), at(x, y, dz, rx=rx, ry=ry, rz=rz), k=(.8, 0, 0, .1), **A1)
# --- bottle caps, buttons, coins, dice around the plaza
def bcap():
    n = 84; a = np.linspace(0, 2 * math.pi, n, endpoint=False); fl = np.cos(a * 21); R = []
    for r, z, f in ((.05, .58), (1.0, .58), (1.18, .54), (1.3, .4), (1.38, .2), (1.5, 0), (1.44, .0), (1.3, .22), (1.2, .38), (1.05, .47), (.05, .48)) and [(q[0], q[1], ss(.5, 0, q[1])) for q in ((.05, .58), (1.0, .58), (1.18, .54), (1.3, .4), (1.38, .2), (1.5, 0), (1.44, .0), (1.3, .22), (1.2, .38), (1.05, .47), (.05, .48))]: rr = r + .07 * f * fl; R.append(np.stack([np.cos(a) * rr, np.sin(a) * rr, np.full(n, z)], 1))
    return rings(R, False)
def cpaint(i): return lambda p, P, n, ao: rusty(lambda *_: np.where((p[:, 2] + .08 * np.maximum(np.hypot(p[:, 0], p[:, 1]) - 1, 0) > .5 * ss(1.6, 1.1, np.hypot(p[:, 0], p[:, 1])) - .02)[:, None], labels.sample(labels.get('cap', i), p[:, 0] / 2.7 + .5, p[:, 1] / 2.7 + .5), hexc('b9b2a2')), .3, .8)(p, P, n, ao)
for i, (x, y, dz, rx, ry, rz) in enumerate([(-6.4, -9.2, .05, 0, 0, 20), (3.6, -11.2, .02, 0, 4, 100), (-12.2, -3.6, .55, 180, 3, 0), (11.4, 1.8, .05, 3, 0, 200), (-1.8, -15.8, .5, 184, 0, 0), (19, -17, .0, 6, 4, 60), (-27, 13.5, .7, 62, 0, 30), (12, 25, .05, 0, 6, 10), (-17, -36, .05, -5, 0, 0)]): add(f'cap{i}', bcap(), cpaint(i), at(x, y, dz, rx=rx, ry=ry, rz=rz), k=(.35, .6, 0, .15), ts=1.35, dirt=.4, **A1)
def button(r, h):
    V, F = lathe([(.05, .0), (r * .95, 0), (r, .06), (r, h * .8), (r * .94, h), (r * .8, h), (r * .7, h * .72), (.05, h * .68)], 44); return V, F
def bpaint(c, r, c2): return lambda p, P, n, ao: mix(mix(hexc(c), hexc(c2), ss(.4, .6, fbm(p, 3, 1.4))), hexc('1a1210'), ss(r * .15, r * .11, np.min([np.hypot(p[:, 0] - sx * r * .24, p[:, 1] - sy * r * .24) for sx in (1, -1) for sy in (1, -1)], 0)))
for i, (x, y, r, c, c2, rx, dz) in enumerate([(-9.4, 3.2, 1.05, '3f7fa8', '2a5a80', 0, 0), (9.2, -3.4, .9, 'd8562f', 'b03e22', 0, 0), (7.6, -11.6, 1.2, 'ede0c4', 'cdb892', 5, 0), (-15.8, -9.8, 1.0, '6a9a4a', '4a7a34', -6, 0), (-3.2, -22, .85, 'c2547a', '96345a', 0, 0), (27, 17, 1.2, '3a3440', '5a5060', 0, 0), (-33, -24, 1.1, 'e8b23a', 'c08a20', 68, .7), (16, -36, 1.0, '7a5aa0', '5a3a80', 0, 0)]): add(f'button{i}', button(r, .34), bpaint(c, r, c2), at(x, y, dz, rx=rx), k=(.18, 0, .15, .1), ts=1.2, dirt=.35, **A1)
def coin(r=1.15): a = np.linspace(0, 1, 9); return lathe([(.05, 0), (r * .96, 0), (r, .03), (r, .15), (r * .96, .18), (r * .88, .18), (r * .86, .14), (.05, .14)], 56)
def coinp(c, d, t): 
    def f(p, P, n, ao):
        x, y = p[:, 0], p[:, 1]; r = np.hypot(x, y); a = np.arctan2(y, x); leaf = np.minimum(np.hypot(x * 1.5, (y - .1) * .9) - .55, np.abs(x) * 3 + np.abs(y + .55) * .8 - .28); m = ss(.05, -.03, leaf) + ss(.06, .03, np.abs(r - .93)) * (np.sin(a * 40) > 0) * .6; return mix(mix(hexc(c), hexc(d), ss(.4, .65, fbm(p, 3, 2.2))), hexc(c) * 1.25, m * .7) * (1 - .35 * ss(.05, .0, np.abs(leaf))[:, None])
    return f
for i, (x, y, dz, rx, rz, c, d) in enumerate([(5.2, -20, 0, 0, 0, 'c9a24a', '8a6a2a'), (5.9, -19.4, .16, 4, 30, 'b0764a', '6a3f24'), (-19, 6, .55, 38, 80, 'c4c4bc', '86867e'), (-14, 29, .95, 78, 20, 'c9a24a', '8a6a2a'), (22, 31, 0, 3, 0, 'b0764a', '6a3f24'), (40, -13, .6, 55, -70, 'c4c4bc', '86867e')]): add(f'coin{i}', coin(), coinp(c, d, 0), at(x, y, dz, rx=rx, rz=rz), k=(.32, 1, 0, .1), ts=1.4, dirt=.35, **A1)
def dicep(c='f4ead6', d='2a2024'):
    pip = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (1, -1), (-1, 1)], 5: [(-1, -1), (1, 1), (1, -1), (-1, 1), (0, 0)], 6: [(-1, -1), (1, 1), (1, -1), (-1, 1), (-1, 0), (1, 0)]}
    def f(p, P, n, ao):
        c_ = np.tile(hexc(c), (len(p), 1)); ax = np.argmax(np.abs(p), 1); sg = np.take_along_axis(p, ax[:, None], 1)[:, 0] > 0
        for a in range(3):
            for s, num in ((True, a + 1), (False, 6 - a)):
                k = (ax == a) & (sg == s); q = np.delete(p[k], a, 1); dd = np.min([np.hypot(q[:, 0] - x * .42, q[:, 1] - y * .42) for x, y in pip[num]], 0) if k.any() else q; c_[k] = mix(c_[k], hexc(d), ss(.17, .14, dd)) if k.any() else c_[k]
        return c_
    return f
add('dice0', rbox(1.7, 1.7, 1.7, .22, 3), dicep(), at(-14.5, 1.4, .75, rz=24), k=(.2, 0, .15, .05), ts=1.4, **A1); add('dice1', rbox(1.7, 1.7, 1.7, .22, 3), dicep('c23a34', 'f8efdc'), at(-17.3, -1.1, .7, rx=90, rz=60), k=(.2, 0, .15, .05), ts=1.4, **A1)
# --- playing card propped on the dice: a roof
def cardm(): 
    x, y = np.meshgrid(np.linspace(-3.15, 3.15, 18), np.linspace(-4.4, 4.4, 24)); f = lambda dz: np.stack([x, y, .035 * x * x - .012 * y * y * (y > 0) + dz], -1).reshape(-1, 3); V = np.vstack([f(.02), f(-.02)]); n = 18 * 24; F = grid_faces(24, 18, False) + [q[::-1] for q in grid_faces(24, 18, False, n)]; return V, F
cz = lambda p: p[:, 2] - (.035 * p[:, 0] ** 2 - .012 * p[:, 1] ** 2 * (p[:, 1] > 0))
add('card', cardm(), lambda p, P, n, ao: np.where((cz(p) > 0)[:, None], labels.sample(labels.get('card'), p[:, 0] / 6.3 + .5, p[:, 1] / 8.8 + .5), labels.sample(labels.get('cardback'), p[:, 0] / 6.3 + .5, p[:, 1] / 8.8 + .5)), at(-16.6, -2.2, 1.62, ry=-27, rz=16), k=(.6, 0, .5, .1), ts=1.6, dirt=.3, **A1)
# --- ruler ramp up to the half brick
add('brick', join(rbox(11, 10.2, 6.5, .35, 3, 2)), dimg(stone('a5472c', 'c4683f'), lambda p, P, n, ao, c: mix(c, hexc('d9cdb8'), ss(.55, .75, fbm(p, 4, .6)) * .6 * ss(-3.2, -2, p[:, 2]))), at(-40, 4, 2.2, rz=8, ry=2), k=(.95, 0, 0, .8), moss=.9, dirt=.6)
add('ruler', rbox(17.1, 3.04, .32, .05, 1, 3), dimg(flat('ruler', 17.1, 3.04, 'c99a50'), lambda p, P, n, ao, c: c), at(-27.6, 2.6, 2.95, ry=20.5, rz=8), k=(.5, 0, 0, .15), ts=1.5, dirt=.4, **A1)
# --- pencil, lollipop, fork: the tall things
def pencil():
    a = np.arange(6) * math.pi / 3 + .5; h = lambda r, z: np.stack([np.cos(a) * r, np.sin(a) * r, np.full(6, z)], 1); return join(rings([h(.42, z) for z in np.linspace(0, 11, 12)] + [h(.12, 12.2), h(.02, 12.6)]), mv(lathe([(.05, -1.9), (.36, -1.9), (.42, -1.8), (.42, -1.1), (.46, -1.05), (.44, -.9), (.48, -.8), (.44, -.6), (.48, -.45), (.44, -.3), (.46, 0), (.05, 0)], 24)))
add('pencil', pencil(), lambda p, P, n, ao: np.select([(p[:, 2] < -1.05)[:, None], (p[:, 2] < 0)[:, None], (p[:, 2] < 10.85 + .18 * np.cos(np.arctan2(p[:, 1], p[:, 0]) * 6 - 3))[:, None], (p[:, 2] < 12.15)[:, None]], [hexc('e58a8a') * np.ones((len(p), 1)), hexc('c0a050') * np.ones((len(p), 1)), mix(hexc('e8a92e'), hexc('c9851c'), fbm(p, 3, 1.5)), mix(hexc('e6bf86'), hexc('c99a5e'), fbm(p * A(4, 4, .5), 3, 1))], hexc('2c2a2e')), at(12.5, 34, 4.0, rx=-16, ry=152, rz=15), k=(.35, 0, 0, .1), ts=1.1, dirt=.3, **A1)
Ml = at(-8.5, 31.5, -1.2, rx=7, ry=6, rz=20)
add('lollystick', lathe([(.05, 0), (.24, 0)] + [(.24, z) for z in np.linspace(.2, 9.6, 12)] + [(.05, 9.7)], 14), solid('f0e6d2', 'd9c9a8', 1), Ml, k=(.7, 0, 0, .1), **A1)
LV, LF = lathe([(.05, -.62), (1.3, -.6), (1.85, -.42), (2.05, 0), (1.85, .42), (1.3, .6), (.05, .62)], 56); bite = np.linalg.norm(LV - A(1.9, 1.1, .2), axis=1); LV = LV - nrm(LV - A(1.9, 1.1, .2)) * 0; 
def lolp(p, P, n, ao): r, a = np.hypot(p[:, 0], p[:, 1]), np.arctan2(p[:, 1], p[:, 0]); s = ((a / (2 * math.pi) * 2 + r * .62) % 1); return mix(hexc('e8324a'), hexc('fff0dc'), ss(.44, .5, s) * ss(1, .94, s))
add('lolly', (LV, LF), lolp, Ml @ T3(0, 0, 11.2, rx=90, rz=0), k=(.08, 0, .8, 0), ts=1.4, dirt=.2, **A1)
def fork():
    C = curve([(0, 0, 0), (0, -.25, 3), (0, -.1, 7), (0, .25, 10.5), (0, .3, 12)], 26); w = np.interp(np.linspace(0, 1, 26), [0, .2, .5, .8, .92, 1], [.75, .5, .3, .45, 1.15, 1.2]); R = []; a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    for c, ww in zip(C, w): R.append(c + np.stack([np.cos(a) * ww, np.sin(a) * .13 - .22 * (np.cos(a) * ww) ** 2 * .5, 0 * a], 1))
    return join(rings(R), *[tube(curve([(x, .22 - .1 * abs(x), 11.8), (x * 1.02, -.02, 14), (x * 1.0, .35, 16.2)], 9), np.linspace(.17, .06, 9), 8) for x in (-1.02, -.34, .34, 1.02)])
add('fork', fork(), rusty(solid('c9c9c4', 'a4a49c', 1), .3, .9), at(28, 33, -1.8, rx=-9, ry=8, rz=30), k=(.28, 1, 0, .1), dirt=.4, **A1)
# --- crayon, battery, key, clip, pins, bolt
rz90 = rotm('Y', 90)
add('crayon', lathe([(.05, -3.6), (.5, -3.6), (.52, -3.5), (.52, 2.1), (.45, 2.3), (.2, 3.2), (.05, 3.25)], 26), dimg(cyl('crayon', .5, -2.9, 1.5, 'ee7a34'), lambda p, P, n, ao, c: c), at(14.6, 6.8, .42, ry=88, rz=72), k=(.5, 0, .1, .1), ts=1.4, **A1)
add('battery', lathe([(.05, -2.5), (.68, -2.5), (.7, -2.42), (.7, 2.3), (.66, 2.38), (.3, 2.4), (.28, 2.62), (.05, 2.64)], 32), dimg(cyl('battery', .69, -2.42, 2.3, 'c9c6bc'), lambda p, P, n, ao, c: rusty(lambda *_: c, .25, 1., lambda p: .35 * ss(-1.6, -2.4, p[:, 2]))(p, P, n, ao)), at(-24.5, -10.5, .55, ry=86, rz=-28), k=(.35, .4, 0, .1), ts=1.4, **A1)
def key(): return join(torus(1.15, .2, 36, 10), mv(rbox(4.4, .42, .34, .1), (3.2, 0, 0)), *[mv(rbox(.32, l, .28, .05), (x, -l / 2 - .1, 0)) for x, l in ((4.2, .8), (4.75, 1.1), (5.2, .7))], mv(torus(.33, .08, 16, 6), (1.35, 0, 0), rotm('Y', 90)))
add('key', key(), rusty(solid('b8964e', '8a6a30', 1), .45, .9), at(-6.6, 24.6, .75, rx=14, ry=-9, rz=-30), k=(.35, 1, 0, .1), **A1)
clip = lambda s=1.: tube(curve([(x * s, y * s, 0) for x, y in ((-.45, -1.0), (-.45, 1.5), (0, 2.0), (.45, 1.5), (.45, -1.6), (0, -2.1), (-.62, -1.6), (-.68, 1.2))], 50), .075, 8, up=(0, 0, 1))
for i, (x, y, dz, rx, ry, rz, c) in enumerate([(17.5, -3.4, .1, 0, 0, 40, 'c9ccd0'), (-22, -16.4, .2, 12, 0, -20, '3a8ab0'), (4.5, 20.5, .1, 0, 0, 80, 'd8432c'), (30, -14, .15, 8, 0, 10, 'c9ccd0')]): add(f'clip{i}', clip(1.1), solid(c), at(x, y, dz, rx=rx, ry=ry, rz=rz), k=(.25, 1 if c == 'c9ccd0' else .1, 0, 0), collide=False, dirt=.2, **A1)
def spin(): return join(tube(curve([(0, 0, 0), (-.3, .3, 0), (-.05, .55, 0), (.25, .3, 0), (.1, .0, 0), (2, -.05, 0), (4.4, .05, 0)], 40), .07, 8, up=(0, 0, 1)), tube([(0, 0, .02), (4.3, .75, .05)], .055, 8), mv(rbox(1.0, 1.0, .22, .1), (4.55, .42, 0)))
add('safetypin', spin(), solid('d0c9a8', 'a89a6a'), at(22.5, -9.4, .14, rz=128), k=(.25, 1, 0, .05), dirt=.2, **A1)
def bolt():
    a = np.arange(6) * math.pi / 3; h = lambda r, z: np.stack([np.cos(a) * r, np.sin(a) * r, np.full(6, z)], 1); th = lathe([(.05, .6)] + [(.5 + .06 * math.sin(t * 16 * 2 * math.pi), .6 + 3.4 * t) for t in np.linspace(0, 1, 97)] + [(.05, 4.05)], 22); return join(rings([h(.9, 0), h(1.0, .08), h(1.0, .55), h(.92, .62)]), th)
add('bolt', bolt(), rusty(solid('9a9a94', '77756c', 1), .75, .9), at(-13, 14, .85, ry=84, rz=205), k=(.55, .7, 0, .4), **A1)
nu = np.arange(6) * math.pi / 3
add('nut', rings([np.stack([np.cos(nu) * r, np.sin(nu) * r, np.full(6, z)], 1) for r, z in ((.55, 0), (1.0, 0), (1.05, .1), (1.05, .7), (1.0, .8), (.55, .8), (.55, 0))], False), rusty(solid('9a9a94', '77756c', 1), .8, .9), at(-9.6, 15.6, .02, rx=6), k=(.55, .7, 0, .4), **A1)
# --- spool of thread, thimble, marbles, comb, clothes-peg
def spool(): return lathe([(.05, 0), (1.5, 0), (1.62, .12), (1.62, .5), (1.5, .62), (.85, .7), (.85, .8)] + [(1.28 + .05 * math.sin(t * 24 * math.pi * 2), .8 + 2.7 * t) for t in np.linspace(0, 1, 120)] + [(.85, 3.5), (.85, 3.6), (1.5, 3.68), (1.62, 3.8), (1.62, 4.2), (1.5, 4.3), (.3, 4.3), (.3, 3.6), (.05, 3.6)], 40)
add('spool', spool(), lambda p, P, n, ao: np.where(((p[:, 2] > .76) & (p[:, 2] < 3.54) & (np.hypot(p[:, 0], p[:, 1]) > 1.0))[:, None], mix(hexc('2f8f8a'), hexc('1f6a68'), ss(.3, .7, fbm(p, 2, 3))), mix(hexc('e0b67c'), hexc('b9874c'), fbm(p * A(1, 1, 5), 3, 1))), at(18.5, 18.5, -.15, rx=4), k=(.75, 0, 0, .1), dirt=.35, **A1)
add('thread', tube(curve([(19.9, 17.8, 1.6), (20.6, 16.6, .5), (20.2, 15, .28), (18.2, 14.6, .28), (17.8, 12.7, .28), (19.7, 11.2, .28), (22, 11.6, .3), (23.5, 10, .25)], 60) + np.stack([0 * np.zeros(60), np.zeros(60), np.array([float(height(p[0], p[1])) if i > 6 else 0 for i, p in enumerate(curve([(19.9, 17.8, 1.6), (20.6, 16.6, .5), (20.2, 15, .28), (18.2, 14.6, .28), (17.8, 12.7, .28), (19.7, 11.2, .28), (22, 11.6, .3), (23.5, 10, .25)], 60))])], 1), .07, 6, up=(0, 0, 1)), solid('2f8f8a'), T3(), k=(.9, 0, 0, 0), collide=False, dirt=.2, **A1)
def thimble(): return lathe([(1.0, 0), (1.06, .03), (1.06, .2), (.98, .26)] + [(.98 - .2 * t - .025 * (i % 2), .3 + 1.7 * t) for i, t in enumerate(np.linspace(0, 1, 23))] + [(.72, 2.12), (.5, 2.24), (.05, 2.28), (.05, 2.16), (.5, 2.1), (.65, 1.95), (.9, .2), (.98, .02)], 44, False)
add('thimble', thimble(), solid('cfcbbb', 'a09a86', 2), at(11.6, -15.4, 0, rx=3), k=(.28, 1, 0, .1), **A1)
def marb(c1, c2, c3): return lambda p, P, n, ao: mix(mix(hexc(c1), hexc(c2), ss(.4, .6, np.sin(p[:, 0] * 3 + p[:, 2] * 4 + 3 * fbm(p, 2, 1.2)) * .5 + .5)), hexc(c3), ss(.75, .95, np.sin(p[:, 1] * 5 + 2 * np.sin(p[:, 0] * 3)) * .5 + .5))
for i, (x, y, r, c) in enumerate([(-24.5, -27, .95, ('2a6fae', '7fd0e8', 'fff0dc')), (-22.3, -28.4, .8, ('c23a34', 'f0a83a', 'fff0dc')), (-25.6, -30.0, .85, ('2f8f5a', 'bfe07a', 'fff0dc')), (16.8, -20.5, .8, ('6a3a8a', 'd07ac0', 'fff0dc')), (33, 20, .9, ('e8762a', 'ffd87a', 'fff0dc')), (-36, 22, .85, ('22355a', '4a90c0', 'ffe0a0'))]): add(f'marble{i}', ball((0, 0, 0), r, 24, 32), marb(*c), at(x, y, r * .75, rx=40 * i, rz=70 * i), k=(.04, 0, .2, 0), ts=1.2, dirt=.12, **A1)
add('comb', join(mv(rbox(11, .8, .32, .1), (0, 0, 2.2)), *[mv(rbox(.2, .3, 2.2, .04, 1), (-5 + k * .4, 0, 1)) for k in range(26) if k not in (7, 8, 17)], *[mv(rbox(.4, .4, 2.3, .08), (s * 5.3, 0, 1)) for s in (1, -1)]), solid('b05a72', '96405a', 1), at(-17, -40, -.35, rx=5, rz=-14), k=(.3, 0, .25, .1), **A1)
add('peg', join(mv(rbox(7.2, .9, .5, .1, 2, 1), (0, 0, .36), rotm('Y', 4)), mv(rbox(7.2, .9, .5, .1, 2, 1), (0, 0, -.36), rotm('Y', -4)), mv(torus(.46, .09, 20, 7), (.2, .3, 0), rotm('X', 90)), mv(torus(.46, .09, 20, 7), (.2, 0, 0), rotm('X', 90)), mv(torus(.46, .09, 20, 7), (.2, -.3, 0), rotm('X', 90))), lambda p, P, n, ao: np.where(((np.abs(p[:, 0] - .2) < .56) & (np.abs(p[:, 1]) < .4) & (np.abs(p[:, 2]) < .56) & (np.hypot(p[:, 0] - .2, p[:, 2]) > .36))[:, None], hexc('9a978c'), mix(hexc('dcb888'), hexc('b88a54'), fbm(p * A(.5, 5, 5), 3, 1))), at(8, 27.5, .75, rz=22, rx=88), k=(.75, 0, 0, .2), **A1)
# --- teacup on its side by a cracked saucer
cup = [(.05, .3), (1.5, .3), (1.6, 0), (1.85, 0), (1.9, .35), (2.7, 1.1), (3.4, 2.4), (3.65, 4.0), (3.9, 5.1), (3.86, 5.2), (3.76, 5.12), (3.5, 4.0), (3.25, 2.5), (2.55, 1.3), (1.6, .62), (.05, .5)]
def cupp(p, P, n, ao):
    r, a = np.hypot(p[:, 0], p[:, 1]), np.arctan2(p[:, 1], p[:, 0]); c = np.tile(hexc('f3ecdc'), (len(p), 1)); z = p[:, 2]; c = mix(c, hexc('2f5f9a'), ss(.1, .06, np.abs(z - 4.75)) + ss(.05, .02, np.abs(z - 4.45))); q = (a * 7 / (2 * math.pi)) % 1 - .5; f = np.hypot(q * 2.8, (z - 3.1)); pet = .42 + .17 * np.cos(5 * np.arctan2(z - 3.1, q * 2.8)); c = mix(c, hexc('3f74b4'), ss(.04, -.04, f - pet) * .9); c = mix(c, hexc('e8b23a'), ss(.17, .12, f)); return mix(c, hexc('8a5f3a'), ss(.7, .8, fbm(p, 4, .7)) * .5)
Mu = at(-27.5, 30.5, 1.7, rx=68, rz=-160)
add('teacup', join(lathe(cup, 56, False), mv(torus(1.25, .28, 26, 12, 4.4, -2.2), (3.9, 0, 3.0), rotm('X', 90))), cupp, Mu, k=(.12, 0, .1, .1), dirt=.35, **A1)
def saucer(): V, F = lathe([(.05, .12), (2.0, .12), (2.1, 0), (2.4, 0), (2.5, .16), (4.4, .62), (6.1, 1.15), (6.2, 1.24), (6.05, 1.3), (4.2, .82), (2.4, .36), (.05, .34)], 64, False); return V, F
add('saucer', saucer(), lambda p, P, n, ao: mix(mix(hexc('f3ecdc'), hexc('2f5f9a'), ss(.12, .08, np.abs(np.hypot(p[:, 0], p[:, 1]) - 5.6)) + ss(.05, .02, np.abs(np.hypot(p[:, 0], p[:, 1]) - 5.2))), hexc('5a4030'), ss(.05, .015, np.abs(p[:, 1] - .5 * np.sin(p[:, 0] * 2) * .5 - .2 * p[:, 0]))), at(-20.5, 36, .05, rx=4, ry=3), k=(.12, 0, .1, .1), dirt=.4, **A1)
# --- toy car
def car():
    b = rbox(3.0, 6.2, 1.2, .38, 4, 1); V = b[0]; V[:, 2] += np.where(V[:, 1] > 0, -.12 * (V[:, 1] / 3) ** 2, 0) * (V[:, 2] > 0); cab = rbox(2.5, 3.0, 1.15, .42, 4, 1); C = cab[0]; C[:, 1] *= np.where(C[:, 2] > 0, .74, 1.0); C[:, 0] *= np.where(C[:, 2] > 0, .86, 1.0); wh = [(.05, -.28), (.55, -.28), (.68, -.2), (.7, 0), (.68, .2), (.55, .28), (.4, .2), (.36, .26), (.05, .28)]
    return join((V, b[1]), mv((C, cab[1]), (0, -.35, 1.0)), *[mv(lathe(wh, 26), (sx * 1.42, y, -.42), rotm('Y', 90 * sx)) for sx in (1, -1) for y in (1.9, -1.9)], mv(rbox(3.1, .3, .3, .1), (0, 3.08, -.3)), mv(rbox(3.1, .3, .3, .1), (0, -3.08, -.3)))
def carp(p, P, n, ao):
    x, y, z = p.T; c = np.tile(hexc('d23c2c'), (len(p), 1)); cx, cy = np.abs(x), y + .35; c = np.where(((z > .78) & (z < 1.34) & ((cx > .9) & (np.abs(cy) < 1.02) & (np.abs(cy) > .1) | (cx < .92) & (np.abs(cy) > .9)))[:, None], hexc('1e2630'), c); w = np.min([np.hypot(y - s, z + .42) for s in (1.9, -1.9)], 0); c = np.where(((w < .72) & (cx > 1.12))[:, None], np.where((w < .4)[:, None], hexc('d8d4c8'), hexc('2a2628')), c)
    c = np.where((np.abs(y) > 2.98)[:, None], np.where((np.abs(np.abs(x) - 1.0) < .3)[:, None], hexc('ffe9a8'), hexc('c9c6bc')), c); r = np.hypot(x, y - 1.9); c = np.where(((r < .62) & (z > .3))[:, None], hexc('f6ead0'), c); c = np.where(((np.abs(x) < .38) & (z > .3) & (y < 1.0) & (y > -3))[:, None] & (z > .3)[:, None], c, c); s = ((np.abs(y - 2.2) < .07) & (np.abs(x) < .24)) | (np.abs((x - .0) * .9 - (y - 1.9) * .45 - .0) < .075) & (y < 2.27) & (y > 1.5); c = np.where((s & (r < .62) & (z > .3))[:, None], hexc('2a2628'), c); return mix(c, hexc('9a9a96'), ss(.7, .76, fbm(p, 4, 1.4) + .1 * (1 - ao)))
add('car', car(), carp, at(17.5, -31, .95, rx=-7, ry=5, rz=-128), k=(.22, .1, 0, .1), ts=1.3, dirt=.45, **A1)
# --- toy brick, cork, glass bottle, spectacles, spoon
add('toybrick', join(rbox(3.2, 1.6, .96, .05, 2), *[mv(lathe([(.05, 0), (.24, 0), (.24, .16), (.21, .19), (.05, .19)], 20), (x * .8 - 1.2, y * .8 - .4, .48)) for x in range(4) for y in range(2)]), solid('e8b52a', 'd99c14', 1), at(-3.6, 14.6, .42, rz=-24, rx=3), k=(.2, 0, .15, .05), **A1); add('toybrick2', join(rbox(1.6, 1.6, .96, .05, 2), *[mv(lathe([(.05, 0), (.24, 0), (.24, .16), (.21, .19), (.05, .19)], 20), (x * .8 - .4, y * .8 - .4, .48)) for x in range(2) for y in range(2)]), solid('3a7fc0', '2a64a0', 1), at(-4.4, 14.4, 1.38, rz=20, rx=3), k=(.2, 0, .15, .05), **A1)
add('cork', lathe([(.05, 0), (1.05, 0), (1.12, .08), (1.18, 1.9), (1.2, 3.8), (1.12, 3.95), (.05, 3.95)], 30), dimg(solid('cfa271', 'b5824f', 1.5), lambda p, P, n, ao, c: mix(c, hexc('5a3820'), ss(.64, .72, vnoise(p * 4.5)))), at(30.5, -20, .9, ry=86, rz=120), k=(.9, 0, 0, .4), **A1)
bot = [(.05, .5), (2.0, .3), (2.9, .0), (3.35, .3), (3.45, 1.0)] + [(3.45, z) for z in np.linspace(2, 11, 8)] + [(3.3, 12.4), (2.6, 13.9), (1.6, 15.2), (1.25, 16.4), (1.2, 18.8), (1.4, 19.0), (1.42, 19.6), (1.2, 19.75), (1.0, 19.6), (1.0, 18.4)]
GLASS.append(('bottle', lathe(bot, 48, False), at(43, -28, 1.0, ry=84, rz=118), (.35, .75, .42), True))
Mg = at(-34, -36, 1.15, rx=74, rz=36)
add('specs', join(*[mv(torus(2.3, .16, 44, 9), (sx * 2.85, 0, 0)) for sx in (1, -1)], tube(curve([(-.6, .5, 0), (0, .95, .1), (.6, .5, 0)], 9), .15, 8), *[tube(curve([(sx * 5.1, .6, 0), (sx * 5.3, .7, -1), (sx * 5.2, .5, -6), (sx * 5.0, -.6, -9.5)], 20), .15, 8) for sx in (1, -1)]), solid('6a4a2a', '3a261a', 1), Mg, k=(.2, 0, .3, .05), dirt=.3, **A1)
for sx in (1, -1): GLASS.append((f'lens{sx}', mv(lathe([(.02, .12), (1.2, .09), (2.2, .0)], 40, False), (sx * 2.85, 0, 0)), Mg, (.85, .95, 1), False))
# --- the boot
def boot():
    R, n = [], 60; a = np.linspace(0, 2 * math.pi, n, endpoint=False); ca, sa = np.cos(a), np.sin(a)
    def ring(z, fr, bk, w, e=2.4, waist=0.): cy, ly = (fr + bk) / 2, (fr - bk) / 2; x = np.sign(ca) * np.abs(ca) ** (2 / e) * w; y = np.sign(sa) * np.abs(sa) ** (2 / 2.2) * ly; k = y / ly; x = x * (1 - waist * np.exp(-((k + .25) / .35) ** 2)) * (1 + .1 * np.exp(-((k - .5) / .4) ** 2)); return np.stack([x, y + cy, np.full(n, z)], 1)
    S = [ring(z, 17.3 + d, -9.2 - d, 5.0 + d, waist=.2) for z, d in ((-.2, -.3), (0, 0), (1.3, .1), (1.45, .25), (1.9, .25), (2.0, 0), (2.0, -.45))]
    Z = np.array([2.0, 2.6, 3.4, 4.4, 5.4, 6.2, 6.8, 7.3, 7.8, 8.5, 9.4, 10.6, 12, 14, 16, 18, 20, 22, 23.6, 24.4]); FR = np.array([16.7, 17.1, 17.0, 16.3, 14.8, 12.8, 10.6, 8.6, 6.8, 5.0, 3.6, 2.4, 1.6, 1.0, .8, .8, .9, 1.1, 1.3, 1.4]); BK = np.array([-8.7, -8.9, -8.9, -8.7, -8.5, -8.3, -8.2, -8.1, -8.1, -8.1, -8.2, -8.3, -8.5, -8.9, -9.2, -9.4, -9.5, -9.6, -9.7, -9.8]); WD = np.array([4.6, 4.9, 4.9, 4.7, 4.45, 4.25, 4.1, 4.0, 3.95, 3.9, 3.9, 3.95, 4.1, 4.4, 4.7, 4.9, 5.0, 5.1, 5.2, 5.25])
    zz = np.concatenate([np.linspace(2, 9, 26), np.linspace(9.4, 24.4, 26)]); U = []
    for z in zz: r = ring(z, np.interp(z, Z, FR), np.interp(z, Z, BK), np.interp(z, Z, WD), 2.2); U.append(r)
    U = np.array(U); d = nrm(U - U.mean(1, keepdims=True)); cr = .3 * np.exp(-((U[..., 2] - 8.6) / 2.6) ** 2) * np.sin(U[..., 2] * 3.1 + U[..., 1] * .8 + 1.2 * np.sin(U[..., 0])) + .5 * (fbm(U.reshape(-1, 3), 3, .28).reshape(U.shape[:2]) - .5); U = U + d * cr[..., None]; U[..., 2] += np.where(U[..., 2] > 20, .5 * np.sin(np.arctan2(U[..., 1] + 4, U[..., 0]) * 2 + 1) * (U[..., 2] - 20) / 4, 0)
    top = U[-1]; c = top.mean(0); I = [c + (top - c) * A(.93, .94, 1) + A(0, 0, .12), c + (top - c) * A(.88, .9, 1)] + [c + (u - c) * A(.86, .88, 1) for u in (U[-6] * 1, U[-12] * 1, U[-18] * 1)]; I = [I[0], I[1]] + [np.stack([(u[:, 0]) * .88, (u[:, 1] - u[:, 1].mean()) * .9 + u[:, 1].mean(), u[:, 2]], 1) for u in (U[-5], U[-10], U[-16], U[-22])]
    return rings(S), rings(list(U) + I), rings([ring(z, -3.0 - .1 * z, -9.3, 4.6, 2.6) for z in (-1.7, -1.5, -.1)])
Mbo = at(29, 27, 1.2, rz=146, rx=-2, ry=3); sole, upper, heel = boot()
bl = lambda p, P, n, ao: mix(mix(mix(hexc('8a5530'), hexc('5e3820'), ss(.35, .65, fbm(p, 4, .35))), hexc('b98352'), ss(.55, .75, fbm(p + 9, 4, .9)) * ss(.5, 1, ao) * .7), hexc('e0c08a'), ss(.09, .04, np.abs(np.hypot(p[:, 1] - 9.2, p[:, 0] * .6 + (p[:, 2] - 4) * .4) - 3.4)) * ss(.42, .36, np.abs((p[:, 0] * 2.4) % 1 - .5)) * .75 * (p[:, 1] > 5) + ss(.12, .05, np.abs(p[:, 2] - 2.35)) * ss(.42, .36, np.abs((p[:, 1] * 1.6 + p[:, 0]) % 1 - .5)) * .8)
add('boot', upper, bl, Mbo, k=(.55, 0, 0, .45), dirt=.45, moss=.15, ts=1.05); add('bootsole', join(sole, heel), solid('3f3028', '2a201c', .5), Mbo, k=(.85, 0, 0, .6), dirt=.6, moss=.2, ts=.8)
ey = []; lac = []; fy = lambda z: np.interp(z, [6.2, 6.8, 7.3, 7.8, 8.5, 9.4, 10.6, 12, 14, 16, 18, 20, 22, 23.6], [12.8, 10.6, 8.6, 6.8, 5.0, 3.6, 2.4, 1.6, 1.0, .8, .8, .9, 1.1, 1.3])
EZ = [7.0, 8.0, 9.4, 11.4, 13.6, 15.9, 18.2, 20.5]; EP = [A(1.35, fy(z) + .1 - .12, z + .35) for z in EZ]
for q in EP:
    nn = nrm(A(.35, 1, .75 if q[2] < 9 else .25 if q[2] < 12 else 0.02)); x, y, z = frame(nn, (1, 0, 0))
    for sx in (1, -1): V, F = torus(.3, .1, 18, 7); Rm = np.stack([x, y, z]) * A(sx, 1, 1); ey.append((V @ Rm + q * A(sx, 1, 1), F))
for i in range(len(EP) - 1):
    for sx in (1, -1): p0, p1 = EP[i] * A(sx, 1, 1), EP[i + 1] * A(-sx, 1, 1); m = (p0 + p1) / 2 + A(0, .42 + .06 * sx, .25); lac.append(tube(curve([p0, m, p1], 12), .19, 8, flat=.6))
lac.append(tube(curve([EP[-1] * A(1, 1, 1), EP[-1] + A(1.2, 1.4, .1), EP[-1] + A(2.0, 1.6, -4), EP[-1] + A(2.9, 2.2, -10), A(5.6, 4.6, 6), A(6.6, 7.6, .3), A(8.6, 10.4, -.9), A(12, 11, -.95)], 70), .2, 8)); lac.append(tube(curve([EP[-1] * A(-1, 1, 1), EP[-1] * A(-1, 1, 1) + A(-.8, 1.2, -1), A(-2.6, 2.4, 15), A(-2.9, 2.8, 11.5)], 24), .2, 8))
add('eyelets', join(*ey), solid('c9a85a', '8a6a30', 1), Mbo, k=(.3, 1, 0, .1), collide=False, **A1); add('laces', join(*lac), dimg(solid('d8432c', 'a8321f', .6), lambda p, P, n, ao, c: mix(c, hexc('f3e3c0'), ss(.18, .1, np.abs((p[:, 2] * 1.3 + p[:, 0] * .8) % 1 - .5)) * .7)), Mbo, k=(.85, 0, 0, .2), **A1)
# --- terracotta pot, broken on its side
def pot():
    n = 72; p = [(3.4, 0), (3.9, 0), (4.3, .3), (6.1, 9.6), (6.9, 9.7), (7.2, 12.4), (6.8, 12.6), (6.5, 12.4), (6.2, 9.9), (5.7, 9.4), (3.8, .9), (.05, .8), (.05, 0), (3.4, 0)]; q = [(np.interp(t, range(len(p)), [a for a, _ in p]), np.interp(t, range(len(p)), [b for _, b in p])) for t in np.linspace(0, len(p) - 1, 53)]; V, F = lathe(q, n, False); C = np.array([V[list(f)].mean(0) for f in F]); a = np.arctan2(C[:, 1], C[:, 0]); lim = 9.2 - 5.8 * np.exp(-((a - 1.45) / .62) ** 2) + 1.0 * np.sin(a * 9) * np.exp(-((a - 1.45) / .8) ** 2); return V, [f for f, k in zip(F, (C[:, 2] < lim) | (np.abs(a - 1.45) > .95)) if k]
tc = lambda p, P, n, ao: mix(mix(hexc('c0673f'), hexc('9a4a2c'), ss(.35, .65, fbm(p, 4, .5))), hexc('e8cdb0'), ss(.52, .7, fbm(p + 13, 4, .7)) * .65)
Mp = at(-33, -20, 3.4, rx=78, rz=-62); add('pot', pot(), tc, Mp, k=(.95, 0, 0, .7), dirt=.5, moss=.6)
def shard(sd, s): g = np.random.default_rng(sd); a = np.sort(g.random(7)) * 6.28; P = [(math.cos(t) * s * g.uniform(.7, 1.1), math.sin(t) * s * g.uniform(.6, 1)) for t in a]; f = lambda z, k: np.array([(x * k, y * k, z + .05 * x * x) for x, y in P]); return rings([f(-.28, .95), f(-.2, 1), f(.2, 1), f(.28, .95)])
for i, (x, y, s, rx, rz) in enumerate([(-22.5, -20.5, 2.1, 12, 30), (-20.5, -24.4, 1.5, -8, 100), (-27.4, -12.4, 1.7, 24, 200), (-19, -18.4, 1.0, 5, 0)]): add(f'shard{i}', shard(i + 3, s), tc, at(x, y, .22, rx=rx, rz=rz), k=(.95, 0, 0, .7), dirt=.4)
# ================= growing things =================
ST = [stone('8f8a80', '6a6660'), stone('b0987a', '8a7258'), stone('6d7076', '4f5258', 'c9c6bc'), stone('a8a298', '857c70')]
for i, (x, y, r, sk) in enumerate([(-15.5, 26, 3.0, .4), (-25.5, 17.5, 2.2, .3), (21.5, 6, 2.0, .35), (38, 10, 4.5, .4), (47, -10, 5.5, .4), (-48, -12, 6.0, .4), (-9, -31, 1.9, .35), (9, -44, 3.2, .4), (30, -40, 4.5, .4), (-28, -44, 4.0, .4), (2, 46, 5.0, .4), (-46, 28, 5.5, .4), (15.6, -11.8, 1.5, .4), (26, -6.5, 1.3, .3), (-34, 12, 1.8, .4), (46, 38, 7, .4), (-13, 38.5, 1.7, .3), (18, -44, 1.6, .3), (-42, -30, 3.0, .35), (33.5, -30, 1.5, .3), (17.2, -27.4, 1.1, .3), (32.4, -27.2, 1.2, .3), (22, -35.5, 1.4, .3), (19.0, -22.0, 1.0, .3)]): add(f'rock{i}', rock(i + 1, A(1, .85, .72) * r, 4 if r > 2.5 else 3), ST[i % 4], at(x, y, r * .72 * (.5 - sk), rz=i * 71), k=(.88, 0, 0, .55), dirt=.45, moss=[.0, .35, .7][i % 3], ts=.62 if r > 4 else .85, sharp=60)
H = lambda x, y, d=0.: (x, y, float(height(x, y)) + d)
RT = [([H(-60, 48, 2), H(-44, 40, 3.4), H(-34, 38, 4.4), H(-24, 41, 2.6), H(-14, 46, .2), H(-6, 52, -2)], [4.2, 3.6, 3.0, 2.6, 2.1, 1.4]), ([H(62, 6, 4), H(52, 14, 4.6), H(44, 19.5, 3.0), H(37, 16, .6), H(30, 13.2, -.4), H(24, 14.6, -1.2)], [4.2, 3.4, 2.6, 1.8, 1.3, .8]), ([H(-62, -4, 3), H(-54, 2, 3), H(-49, 10, 1.8), H(-47, 18, 0), H(-44, 25, -1.6)], [3.4, 3.0, 2.4, 1.8, 1.0]), ([H(8, 62, 4), H(6, 50, 6.5), H(9, 42, 6.2), H(16, 38.5, 2.4), H(22, 39, -.8)], [3.6, 2.8, 2.2, 1.7, 1.1]), ([H(-8, -60, 3), H(-14, -52, 4.4), H(-22, -49, 2.6), H(-30, -50, -1)], [3.0, 2.4, 1.8, 1.1])]
for i, (P, r) in enumerate(RT): add(f'root{i}', bark_tube(P, r, 24, i, .16, 70), bark(), T3(), k=(.95, 0, 0, .7), moss=.62, dirt=.4, ts=.62, sharp=70)
for i, (P, r) in enumerate([([H(-3, 19, .3), H(4, 17.4, .5), H(10, 18.6, .3), H(15, 22, .35)], [.42, .5, .4, .22]), ([H(-36, -5, .3), H(-30, -8, .8), H(-24, -7, .3), H(-19, -8.4, .1)], [.55, .5, .38, .2]), ([H(24, -14, .3), H(31, -10.5, .9), H(39, -8, .5)], [.3, .5, .55]), ([H(-10, -25, .2), H(-3, -27.5, .7), H(6, -26, .35), H(11, -23, .2)], [.25, .4, .46, .3]), ([H(34, -36, .3), H(26, -44, 1.2), H(16, -49, .6)], [.5, .8, .9]), ([H(-44, -38, .3), H(-38, -30, 1.8), H(-34, -29, 3.2)], [.7, .6, .3]), ([H(-12, 20, .2), H(-15, 19, 1.8), H(-17, 17, 3.6)], [.3, .24, .1])]): add(f'twig{i}', bark_tube(P, r, 12, i + 9, .22, 34, freq=2), bark('7a5a40', '4a3324', 'a89070'), T3(), k=(.92, 0, 0, .5), moss=.35, dirt=.3, sharp=70)
def shroom(h, r, cr=.62, lean=.0):
    st = tube(curve([(0, 0, -.6), (lean * .3, 0, h * .4), (lean, 0, h)], 12), np.linspace(r * .26, r * .17, 12) + r * .1 * np.exp(-(np.linspace(0, 1, 12) / .15) ** 2), 14); cap = [(.03, h + r * cr)] + [(r * math.sin(t), h + r * cr * math.cos(t) ** 1.0 if t < math.pi / 2 else h) for t in np.linspace(.12, 1.5, 11)] + [(r * 1.0, h - .06 * r), (r * .94, h - .07 * r), (r * .55, h + .04 * r), (r * .18, h + .08 * r)]; return st, mv(lathe(cap, 34), (lean, 0, 0))
MUSH = []
def capp(c1, c2, spot, h, r):
    def f(p, P, n, ao):
        c = mix(hexc(c1), hexc(c2), ss(.3, 1.0, (p[:, 2] - h) / (r * .62))); rr = np.hypot(p[:, 0], p[:, 1]); un = ss(-.1, -.35, n[:, 2]); 
        if spot: c = mix(c, hexc(spot), ss(.72, .76, vnoise(p * (3.2 / max(r, .6)) + 9)))
        g = mix(hexc('f4e2c4'), hexc('c99c72'), (np.sin(np.arctan2(p[:, 1], p[:, 0]) * 70) * .5 + .5) * .6); return mix(c, g, un)
    return f
for i, (x, y, h, r, cs, ln) in enumerate([(-23, -34, 7.5, 3.4, 0, .5), (-19.6, -31.5, 4.6, 2.1, 0, -.3), (-26.4, -37.4, 3.2, 1.5, 0, .2), (24.5, 9.6, 4.4, 2.2, 1, .3), (26.6, 7.4, 3.0, 1.5, 1, -.2), (22.6, 11.8, 2.2, 1.0, 1, .1), (-41, 14.6, 5.2, 2.4, 1, .4), (-38, 17.6, 3.2, 1.4, 1, 0), (9.6, 13.4, 2.6, 1.2, 2, .1), (11.2, 12.2, 1.8, .8, 2, 0), (41.5, 4.4, 5.6, 2.6, 2, .3), (8.4, -34, 3.0, 1.4, 1, .2), (-7.5, 36, 3.8, 1.8, 2, .2), (38, -20, 4.0, 1.9, 0, -.3), (-1, 40, 2.4, 1.1, 2, 0), (47, 14, 7, 3.6, 0, .4), (-50, -24, 6.5, 3.2, 1, .3)]):
    s_, c_ = shroom(h, r, (.62, .5, .85)[cs], ln); M = at(x, y, -.1, rz=i * 47, rx=(i % 3 - 1) * 4); add(f'stem{i}', s_, solid('efdcc0', 'cdb08a', 1.2), M, k=(.8, 0, .4, .2), dirt=.4, ts=.8); c1, c2, sp = (('b8321f', 'e0532f', 'f8ecd4'), ('8a5230', 'c98a50', None), ('d9c6e0', 'a68cc0', None))[cs]; add(f'capm{i}', c_, capp(c1, c2, sp, h, r), M, k=(.35, 0, .55, .1), dirt=.12, ts=.8); MUSH.append((x, y, h, r, cs))
def leafm(L, w, curl, cup, lobes=0, seed=0, nu=26, nv=13):
    g = np.random.default_rng(seed); u = np.linspace(0, 1, nu); v = np.linspace(-1, 1, nv); V = []; ph = g.random(3) * 6
    for t in u:
        W = w * math.sin(math.pi * min(t * 1.02 + .02, 1) ** .8) ** .75; W *= 1 + (.42 * math.sin(t * lobes * 2 * math.pi) * ss(.05, .2, t) * ss(1, .9, t) if lobes else 0); W = max(W, .06)
        for s in v: x = s * W; y = (t - .5) * L + (abs(s) * .18 * L * .3 if lobes else 0); z = curl * (t - .5) ** 2 * L + cup * (abs(s) ** 1.6) * w + .18 * math.sin(t * 7 + ph[0]) * s + .1 * math.sin(s * 5 + t * 9 + ph[1]); V.append((x, y, z))
    V = np.array(V); V2 = V - A(0, 0, .035); n = nu * nv; F = grid_faces(nu, nv, False) + [q[::-1] for q in grid_faces(nu, nv, False, n)]; st = tube([(0, -.5 * L, V[nv // 2][2]), (0, -.62 * L, V[nv // 2][2] + .1), (.1, -.74 * L, V[nv // 2][2] + .5)], [.09, .07, .08], 6); return join((np.vstack([V, V2]), F), st)
def leafp(c1, c2, c3, L, w, n=8):
    def f(p, P, nn, ao): v = np.abs(p[:, 0]); t = p[:, 1] / L + .5; vein = ss(.09, .03, v) + ss(.12, .05, np.abs(((t - v / w * .32) * n) % 1 - .5) * L / n * .9) * .7; b = fbm(p, 4, .8); c = mix(hexc(c1), hexc(c2), ss(.35, .65, b)); c = mix(c, hexc(c2) * .55, ss(.66, .74, fbm(p + 21, 4, 1.1)) * .8); return mix(c, hexc(c3), np.clip(vein, 0, 1) * .75)
    return f
LEAF = [('c9742c', '8a4420', 'f0bc74'), ('a8562a', '6a321c', 'd99a5e'), ('d99a34', 'a8622a', 'f6d694'), ('8a4a34', '5a2c24', 'c08a6a'), ('b8882e', '7a5a22', 'e8cc80')]
for i, (x, y, L, w, rx, ry, rz, dz, lb) in enumerate([(-6, -26, 8, 2.5, 4, 3, 30, .3, 5), (9, -27, 7, 2.3, -5, 6, 110, .5, 0), (-12.5, -14.5, 6, 2.0, 0, 8, -60, .4, 0), (23, 0.5, 8, 2.6, 6, -4, 65, .5, 5), (-31, 25, 8.5, 2.8, 5, 4, 15, .5, 5), (4.5, 28, 7, 2.2, -4, 9, 200, .5, 0), (36, -13, 7.5, 2.5, 7, 5, 140, .5, 5), (-37, -10, 7, 2.4, 8, -6, 85, .6, 0), (-14, -46, 8, 2.6, -6, 5, 50, .6, 5), (22, -48, 8, 2.6, 5, 5, 10, .6, 0), (45, 26, 9, 2.8, 5, 8, 100, .7, 5), (-23, 6.5, 6, 1.9, 7, 0, 20, .4, 0), (-33, 40, 8, 2.6, 5, 5, 80, 5.4, 5), (19, 26, 6.5, 2.1, 10, 4, -30, .5, 0), (-3.4, -41, 4.2, 1.7, 0, 0, 104, .0, 0), (31, 41, 8, 2.6, 0, 9, 30, .5, 5), (-44, -20, 8, 2.5, 14, 0, 130, .7, 5), (13, -39, 6, 2, -8, 6, 75, .4, 0), (0, 32, 6, 1.9, 8, 5, -80, .4, 0)]):
    if i == 14: continue
    add(f'leaf{i}', leafm(L, w, .55 + .3 * (i % 3), .22 + .1 * (i % 2), lb, i), leafp(*LEAF[i % 5], L, w), at(x, y, dz, rx=rx, ry=ry, rz=rz), k=(.6, 0, .85, .15), dirt=.18, ts=.85, sharp=180)
gl = ('5f9a34', '3f7a2a', 'cfe08a')
add('blanket', leafm(3.2, 1.35, .15, -.25, 0, 5, 14, 9), leafp(*gl, 3.2, 1.35, 6), Mt2 @ T3(-.2, 0, .1, rz=90), k=(.5, 0, .8, .1), dirt=0, ts=1, sharp=180)
# Dot's plant: broad leaves on a bent stem, climbable
Pst = curve([H(-14, 9.5, -.5), H(-14.6, 9.8, 3), H(-15.2, 9.2, 6.2), H(-13.6, 8.0, 8.6)], 20); add('dotstem', tube(Pst, np.linspace(.42, .22, 20), 12), solid('7aa040', '56802e', .8), T3(), k=(.5, 0, .4, .1), dirt=.2)
for i, (t, L, w, rz, rx) in enumerate([(5, 6.5, 2.3, 100, -8), (10, 7.5, 2.7, -60, -4), (15, 6.5, 2.4, 170, -6), (19, 5.5, 1.9, 30, -14)]): x, y, z = Pst[t]; add(f'dotleaf{i}', leafm(L, w, -.5, .2, 0, i + 40), leafp(*gl, L, w), T3(x, y, z, rz=rz) @ T3(rx=rx) @ T3(0, L * .66, -.3), k=(.45, 0, .9, .05), dirt=.05, sharp=180)
add('acorn', join(ball((0, 0, 0), (.95, .95, 1.35), 18, 24), mv(lathe([(.05, 1.35), (.7, 1.25), (1.1, .85), (1.16, .35), (1.02, .3), (.05, .5)], 28), (0, 0, 0)), tube([(0, 0, 1.3), (.05, 0, 1.7), (.2, 0, 1.95)], .12, 6)), lambda p, P, n, ao: np.where((np.hypot(p[:, 0], p[:, 1]) > .97)[:, None] | (p[:, 2] > .86)[:, None], mix(hexc('8a6a44'), hexc('5a4028'), (np.sin(p[:, 2] * 22 + np.arctan2(p[:, 1], p[:, 0]) * 9) > 0) * .8), mix(hexc('b9813e'), hexc('8a5826'), fbm(p * A(3, 3, .4), 3, 1))), at(20.5, -25 + 11, .75, rx=78, rz=30), k=(.35, 0, 0, .2)); add('acorn2', join(ball((0, 0, 0), (.95, .95, 1.35), 18, 24)), lambda p, P, n, ao: mix(hexc('b9813e'), hexc('8a5826'), fbm(p * A(3, 3, .4), 3, 1)), at(-29, 20, .7, rx=70, rz=120), k=(.3, 0, 0, .2))
def core(): 
    a = np.linspace(0, 2 * math.pi, 40, endpoint=False); R = [np.stack([np.cos(a) * r * (1 + .1 * np.sin(a * 5 + z * 3)), np.sin(a) * r * (1 + .1 * np.cos(a * 4 + z * 2)), np.full(40, z)], 1) for r, z in ((.05, -2.5), (.9, -2.75), (2.0, -2.5), (2.25, -2.0), (1.9, -1.4), (1.15, -.8), (.95, 0), (1.05, .7), (1.7, 1.3), (2.35, 1.9), (2.3, 2.5), (1.4, 2.85), (.5, 2.6), (.05, 2.4))]; return join(rings(R), tube(curve([(0, 0, 2.3), (.1, 0, 3.2), (.45, 0, 4.1)], 8), .13, 7))
add('apple', core(), lambda p, P, n, ao: np.where((p[:, 2] > 2.75)[:, None] & (np.hypot(p[:, 0], p[:, 1]) < .7)[:, None], hexc('5a3a22'), mix(mix(hexc('f0dca0'), hexc('b5793a'), ss(.4, .68, fbm(p, 4, 1.1))), mix(hexc('c23a2a'), hexc('e0a03a'), ss(.5, .7, fbm(p, 3, .6))), ss(1.42, 1.75, np.abs(p[:, 2]) + .35 * (fbm(p, 3, 1.2) - .5)))), at(17.5, 29.5, 1.35, rx=72, rz=35), k=(.4, 0, .3, .2), dirt=.25)

# ================= a dead string of fairy lights, hung up by someone with ambition =================
FAIRY = []; FCOL = ['f2603c', 'f7b53a', '39b8a6', 'f48aa8', 'fff0c8']
def sagline(a, b, sag, n, k): 
    a, b = A(*a), A(*b); t = np.linspace(0, 1, n); P = a + (b - a) * t[:, None]; P[:, 2] -= sag * 4 * t * (1 - t); add(f'cord{len(FAIRY)}', tube(P, .085, 6), solid('2f5a3c'), T3(), k=(.6, 0, 0, 0), collide=False, dirt=.1, **A1); L = np.linalg.norm(b - a)
    for i in range(k):
        f = (i + .5) / k; p = a + (b - a) * f; p[2] -= sag * 4 * f * (1 - f); c = len(FAIRY) % 5; sw = 18 * math.sin(len(FAIRY) * 2.1); M = T3(*p) @ T3(rx=180 + sw, rz=len(FAIRY) * 50); add(f'sock{len(FAIRY)}', lathe([(.05, -.12), (.2, -.12), (.23, .0), (.23, .42), (.17, .46), (.05, .46)], 12), solid('2f5a3c'), M, k=(.5, 0, 0, 0), collide=False, dirt=.1, ts=.7, **A1); q = np.array(M @ Vector((0, 0, .85))); FAIRY.append((q, np.array(M.to_3x3()), c))
sagline((-20.4, 20.0, 11.4), (-8.6, 31.3, 9.4), 2.4, 30, 6); sagline((-8.2, 31.2, 9.4), (11.0, 35, 10.6), 2.6, 34, 7); sagline((11.0, 35, 10.6), (22.6, 28.5, 13.0), 2.2, 26, 5); sagline((26.4, 22.4, 12.2), (35.2, 1.4, 7.4), 2.6, 34, 7); sagline((-22.6, 19.2, 11.2), (-36.4, 7.4, 5.8), 2.0, 28, 6)
fv, ff = lathe([(.05, -.1), (.17, -.08), (.27, .12), (.29, .34), (.22, .62), (.1, .86), (.01, .95)], 12)
FAIRYMESH = (fv - A(0, 0, .35), ff)
