"""Hedge End: the patch of soil where the game happens. Z-up, centimetres, +y north."""
from kit import *
import labels, bmesh, sys, pickle, time

reset()
# ================= terrain =================
def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.hypot(x, y); p = np.stack([x, y, 0 * x], -1)
    h = 5.0 * (fbm(p, 3, .035) - .5) + 1.5 * (fbm(p + 9, 3, .11) - .5)
    h = h * ss(9, 24, r) + .15                                   # the plaza is trodden flat
    h += 9 * ss(58, 92, r) ** 1.3 + 2.2 * ss(56, 72, r) * fbm(p, 2, .09)          # banks at the edge
    d = np.hypot(x - 25, y + 27); h = h * ss(6, 13, d) - 1.25 * ss(10, 5.5, d) # puddle bowl
    d = np.hypot(x + 9.5, y + 10.5); h += .55 * np.exp(-((d - 2.3) / .8) ** 2) - 1.8 * ss(1.7, .8, d)  # Magda's exit hole
    t = (y - 22) + 5 * np.sin(x * .07); h -= 1.3 * np.exp(-(t / 3.2) ** 2) * ss(8, 16, np.abs(x + 2)) * ss(60, 45, r) * .6  # dry rill to the north
    return h
EXT, WC = 100.0, .56
def warp(u): return EXT * (WC * u + (1 - WC) * u ** 3)
def unwarp(x):
    x = np.asarray(x, float) / EXT; u = np.clip(x / WC, -1, 1)
    for _ in range(12): u = u - (WC * u + (1 - WC) * u ** 3 - x) / (WC + 3 * (1 - WC) * u * u)
    return u
def guv(x, y): return np.stack([unwarp(x) * .5 + .5, unwarp(y) * .5 + .5], -1)

# ================= object registry =================
OBJ = []
class O: pass
def T3(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Diagonal((s, s, s, 1))
def at(x, y, dz=0, **k): return T3(x, y, float(height(x, y)) + dz, **k)
def add(name, VF, paint, M, atlas='B', k=(.7, 0, 0, .5), ts=1., sharp=40, dirt=.5, moss=0., collide=True, group='', smooth=True):
    """k: roughness, metal, translucency, soil-grain amount."""
    o = O(); V, F = VF; o.name, o.V, o.F, o.paint, o.M, o.atlas, o.k, o.ts, o.sharp, o.dirt, o.moss, o.collide, o.group, o.smooth = name, np.asarray(V, float), F, paint, M, atlas, k, ts, sharp, dirt, moss, collide, group, smooth; OBJ.append(o); return o
def join(*VFs):
    V, F, n = [], [], 0
    for v, f in VFs: V.append(np.asarray(v, float)); F += [tuple(i + n for i in q) for q in f]; n += len(v)
    return np.concatenate(V), F
def mv(VF, t=(0, 0, 0), R=None): V, F = VF; V = np.asarray(V, float); V = V @ R.T if R is not None else V; return V + np.asarray(t, float), F
def rbox(w, d, h, r=.1, seg=2, sub=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * w, v.co.y * d, v.co.z * h))) for v in bm.verts]
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect='EDGES')
    if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, use_grid_fill=True)
    bm.verts.ensure_lookup_table(); bm.verts.index_update(); out = np.array([v.co[:] for v in bm.verts]), [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return out
def torus(R, r, n=32, m=10, arc=2 * math.pi, a0=0):
    a = np.linspace(a0, a0 + arc, n, endpoint=arc < 6.28); P = np.stack([np.cos(a) * R, np.sin(a) * R, 0 * a], 1)
    if arc < 6.28: return tube(P, r, m, up=(0, 0, 1))
    R_ = []; b = np.linspace(0, 2 * math.pi, m, endpoint=False)
    for t in a: R_.append(np.stack([np.cos(t) * (R + r * np.cos(b)), np.sin(t) * (R + r * np.cos(b)), r * np.sin(b)], 1))
    V = np.concatenate(R_); F = grid_faces(n, m); L = (n - 1) * m; F += [(L + j, L + (j + 1) % m, (j + 1) % m, j) for j in range(m)]; return V, F
def ico(sub=3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); bm.verts.index_update(); o = np.array([v.co[:] for v in bm.verts]), [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return o
def rock(seed, r, sub=4, rough=.35):
    V, F = ico(sub); g = np.random.default_rng(seed); o = g.random(3) * 50; n = (fbm(V + o, 3, .9) - .5) * 1.1 + (fbm(V + o + 7, 3, 3) - .5) * rough
    for _ in range(5): d = nrm(g.normal(size=3)); c = V @ d; V = V - np.outer(np.maximum(c - .72, 0) * .8, d)   # knock some faces flat
    return V * (1 + n)[:, None] * np.asarray(r), F
def bark_tube(P, rad, n=22, seed=0, amp=.12, seg=60, cap=True, freq=1.):
    C = curve(P, seg); rr = np.interp(np.linspace(0, 1, seg), np.linspace(0, 1, len(rad)), rad); V, F = tube(C, rr, n, cap, up=(.2, .3, 1)); cen = np.vstack([np.repeat(C, n, 0)] + ([C[:1], C[-1:]] if cap else [])); d = V - cen; l = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(l, 1e-6)
    a = np.concatenate([np.tile(np.arange(n), seg), [0, 0]][: 2 if cap else 1]) / n * 2 * math.pi; s = np.concatenate([np.repeat(np.arange(seg), n), [0, 0]][: 2 if cap else 1]) / 6.
    q = np.stack([np.cos(a) * 2.2, np.sin(a) * 2.2, s * .35 * freq], 1) + seed * 3.7; return V + d * l * ((fbm(q, 3, 1.6) - .5) * 2 * amp)[:, None], F
# ================= painters: f(p local, P world, n world, ao) -> rgb =================
def solid(c, c2=None, s=1., a=.5):
    C, D = hexc(c), hexc(c2 or c); return lambda p, P, n, ao: mix(C, D, ss(.35, .65, fbm(p, 3, s)) * a * 2)
def cyl(img, r0, z0, z1, side, *a, turn=0., rr=None, capc=None):
    """wrap a label round local z between z0 and z1"""
    im = labels.get(img, *a); S = hexc(side)
    def f(p, P, n, ao):
        r = np.hypot(p[:, 0], p[:, 1]); u = (np.arctan2(p[:, 1], p[:, 0]) / (2 * math.pi) + turn) % 1; v = (p[:, 2] - z0) / (z1 - z0); c = labels.sample(im, u, v); ok = (v > 0) & (v < 1) & (r > r0 * .93)
        return np.where(ok[:, None], c, mix(S, S * .75, fbm(p, 3, 2)))
    return f
def flat(img, w, d, side, *a, back=None, up=2):
    im = labels.get(img, *a); bk = labels.get(back) if back else None; S = hexc(side)
    def f(p, P, n, ao, ln=None):
        c = labels.sample(im, p[:, 0] / w + .5, p[:, 1] / d + .5); zc = p[:, 2]
        if bk is not None: return np.where((zc > 0)[:, None], c, labels.sample(bk, .5 - p[:, 0] / w, p[:, 1] / d + .5))
        t = zc > zc.max() - .04; return np.where(t[:, None], c, S)
    return f
def rusty(f, amt=.5, s=.6, z=None):
    R1, R2, R3 = hexc('8a3f1d'), hexc('4d2314'), hexc('c4692c')
    def g(p, P, n, ao): c = f(p, P, n, ao); k = fbm(p, 4, s) + .25 * (1 - ao) + (0 if z is None else z(p)); m = ss(1 - amt * .55 - .08, 1 - amt * .55 + .05, k); r = mix(mix(R1, R3, fbm(p + 5, 3, 3)), R2, ss(.5, .7, fbm(p + 11, 3, 2.2))); return mix(c, r, m)
    return g
def stone(c1, c2, vein=None):
    A_, B_ = hexc(c1), hexc(c2)
    def f(p, P, n, ao):
        c = mix(A_, B_, ss(.35, .65, fbm(p, 4, .7))); c = c * (.86 + .28 * vnoise(p * 11)[:, None]); c = mix(c, c * .6, ss(.7, .85, vnoise(p * 17 + 4)))
        return mix(c, hexc(vein), ss(.03, .012, np.abs(fbm(p + 3, 3, .5) - .5)) * .8) if vein else c
    return f
def bark(c1='6a4a34', c2='3d2a20', c3='8f7258'):
    def f(p, P, n, ao): q = fbm(P * A(1, 1, 1), 4, 1.3); c = mix(hexc(c1), hexc(c2), ss(.42, .62, q)); return mix(c, hexc(c3), ss(.55, .75, fbm(P + 20, 4, 2.4)) * .6 * ss(.4, .9, ao))
    return f
def dimg(f, g): return lambda p, P, n, ao: g(p, P, n, ao, f(p, P, n, ao))
def weather(o, c, p, P, n, ao):
    """Everything here has been outside for years."""
    hg = height(P[:, 0], P[:, 1]); z = P[:, 2] - hg; soil = mix(hexc('5d4029'), hexc('8a6644'), fbm(P, 3, 2.2)); g = fbm(P, 4, 1.7)
    c = mix(c, soil, o.dirt * ss(.75, .25, ao + .35 * (g - .5)) * .85); c = mix(c, soil, min(o.dirt * 1.5, 1) * ss(1.6, .0, z + 1.6 * (g - .5)) * .8)                 # grime in the corners, splash at the bottom
    c = mix(c, soil * 1.25, o.dirt * ss(.55, .95, n[:, 2]) * ss(.42, .68, fbm(P + 31, 4, 1.1)) * .6)                                        # dust on top
    if o.moss: m = ss(.69 - .2 * o.moss, .78 - .2 * o.moss, fbm(P + 57, 4, .5) * .75 + .25 * vnoise(P * 6)) * ss(-.2, .5, n[:, 2] - .25 * n[:, 0]); c = mix(c, mix(hexc('5f7a2c'), hexc('a2b04a'), vnoise(P * 5)) * (.75 + .5 * vnoise(P * 16)[:, None]), m * .95)
    return c
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'layout.py')).read())
