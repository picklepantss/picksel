"""Bug builder. Bugs are authored y-up, facing +z, standing on y=0, in centimetres."""
from kit import *

def cube_sphere(n):
    P, F, ix = [], [], {}; t = np.tan(np.linspace(-math.pi / 4, math.pi / 4, n + 1))
    def add(p):
        k = tuple(np.round(p, 5)); 
        if k not in ix: ix[k] = len(P); P.append(p)
        return ix[k]
    for ax in range(3):
        for sg in (1, -1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; g = np.empty((n + 1, n + 1), int)
            for i in range(n + 1):
                for j in range(n + 1): p = np.zeros(3); p[ax], p[u], p[v] = sg, t[i], t[j]; g[i, j] = add(p)
            for i in range(n):
                for j in range(n): q = (g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1]); F.append(tuple(map(int, q if sg > 0 else q[::-1])))
    return nrm(np.array(P)), F
class Blob:
    """A ball with soft bumps pushed out of (or into) it. lobes: (direction, amount, width)."""
    def __init__(s, c, r, lobes=(), rot=None): s.c, s.r, s.rot = A(*c), A(*np.broadcast_to(r, 3)), rot; s.lobes = [(nrm(A(*d)), a, w) for d, a, w in lobes]
    def pt(s, d):
        d = nrm(np.asarray(d, float)); k = np.ones(d.shape[:-1])
        for v, a, w in s.lobes: k = k + a * np.exp(-(np.arccos(np.clip(d @ v, -1, 1)) / w) ** 2)
        p = d * s.r * k[..., None]; return s.c + (p @ s.rot.T if s.rot is not None else p)
    def at(s, d, e=.01):
        """Surface point and outward normal in direction d."""
        d = nrm(A(*d)); x, y, z = frame(d); p = s.pt(d); n = nrm(np.cross(s.pt(d + x * e) - s.pt(d - x * e), s.pt(d + y * e) - s.pt(d - y * e))); return p, n if n @ (p - s.c) > 0 else -n
    def mesh(s, n): D, F = cube_sphere(n); return s.pt(D), F
class Bug:
    def __init__(s, name, size=512, hair=0, **meta):
        s.name, s.size, s.meta = name, size, meta
        s.V, s.F, s.bi, s.bw, s.pid, s.n = [], [], [], [], [], 0
        s.bones, s.legs, s.mats, s.pinfo, s.wings, s.hairs = [], [], [], [], [], []
    # --- skeleton
    def bone(s, name, parent=None, p=(0, 0, 0)):
        s.bones.append(dict(n=name, p=s.bi_of(parent) if parent else -1, o=[float(x) for x in p])); return name
    def bi_of(s, n): return next(i for i, b in enumerate(s.bones) if b['n'] == n)
    # --- geometry. bone: name, or [(name, z)] sorted along z for a smooth chain
    def add(s, VF, bone, mat, c=None, r=None, hair=None):
        V, F = VF; V = np.asarray(V, float)
        if isinstance(bone, str): bi = np.tile([s.bi_of(bone), 0], (len(V), 1)); bw = np.tile([1., 0.], (len(V), 1))
        else:
            zs = np.array([z for _, z in bone]); ids = np.array([s.bi_of(b) for b, _ in bone]); o = np.argsort(zs); zs, ids = zs[o], ids[o]
            k = np.clip(np.searchsorted(zs, V[:, 2]) - 1, 0, len(zs) - 2); t = np.clip((V[:, 2] - zs[k]) / (zs[k + 1] - zs[k]), 0, 1); t = t * t * (3 - 2 * t)
            bi = np.stack([ids[k], ids[k + 1]], 1); bw = np.stack([1 - t, t], 1)
        i = len(s.pinfo); lo, hi = V.min(0), V.max(0)
        s.pinfo.append(dict(mat=mat, c=np.asarray(c if c is not None else (lo + hi) / 2, float), r=np.asarray(np.broadcast_to(r if r is not None else np.maximum((hi - lo) / 2, 1e-3), 3), float)))
        s.V.append(V); s.F += [tuple(q + s.n for q in f) for f in F]; s.bi.append(bi); s.bw.append(bw); s.pid.append(np.full(len(V), i)); s.n += len(V)
        if hair: s.hairs.append((i,) + hair)
        return i
    q = 1.0
    def ball(s, bone, mat, c, r, hair=None, **k):
        k['nz'] = max(4, round(k.get('nz', 16) * s.q)); k['na'] = max(6, round(k.get('na', 20) * s.q)); return s.add(ball(c, r, **k), bone, mat, c, r, hair)
    def tube(s, bone, mat, P, rad, n=8, **k):
        n = max(3, round(n * s.q)); return s.add(tube(P, rad, n, **k), bone, mat)
    # --- anatomy
    def blob(s, bone, mat, c, r, lobes=(), n=11, hair=None, **k): B = Blob(c, r, lobes, **k); B.i = s.add(B.mesh(max(4, round(n * s.q))), bone, mat, c, r, hair); return B
    def half(s, bone, mat, c, r, side=0, cut=None, n=12, grow=1.0, lobes=(), inner=True, **k):
        """Part of a blob's skin, thickened: wing cases, helmets, caps. cut(d) keeps directions."""
        B = Blob(c, A(*r) * grow, lobes, **k); D, F = cube_sphere(max(4, round(n * s.q))); g = cut(D); near = {}
        for f in F:
            for i in range(len(f)): a_, b_ = f[i], f[(i + 1) % len(f)]; near.setdefault(a_, []).append(b_); near.setdefault(b_, []).append(a_)
        fringe = [i for i in range(len(D)) if g[i] < 0 and any(g[j] >= 0 for j in near[i])]; D2 = D.copy()
        for i in fringe:   # slide the ragged edge onto the cut line
            q = nrm(np.mean([D[j] for j in near[i] if g[j] >= 0], 0)); lo, hi = D[i], q
            for _ in range(14): m = nrm(lo + hi); lo, hi = (m, hi) if cut(m[None])[0] < 0 else (lo, m)
            D2[i] = hi
        keep = g >= 0; keep[fringe] = True; D = D2; inside = g >= 0; F = [f for f in F if any(inside[list(f)])]
        if side: keep &= D[:, 0] * side >= -.02
        V = B.pt(D); 
        if side: V[:, 0] = np.where(D[:, 0] * side < .02, B.c[0] + .012 * side, V[:, 0])
        F = [f for f in F if keep[list(f)].all()]; E = {}
        for f in F:
            for i in range(len(f)): e = (f[i], f[(i + 1) % len(f)]); E[e] = 1
        m = len(V); W = B.c + (V - B.c) * .93; G = list(F) + ([tuple(q + m for q in f[::-1]) for f in F] if inner else []) + [(b_, a_, a_ + m, b_ + m) for a_, b_ in E if (b_, a_) not in E]
        V = np.vstack([V, W]); u = np.unique(np.array([q for f in G for q in f])); r_ = -np.ones(len(V), int); r_[u] = np.arange(len(u)); return s.add((V[u], [tuple(int(r_[q]) for q in f) for f in G]), bone, mat, c, r)
    # --- a face the game can act with: the eyes and mouth are drawn live by the shader, from these measurements
    def face(s, parent, c, r, yaw=10, roll=8, iris='7a4a2a', lid='c06030', white='fff8ee', mouth=None, mw=.2, brow=None, lash=0, stalk=None, lip=None, blush=0., rest=(0., .25), ir=1.):
        cy, sy, cr, sr = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), math.cos(math.radians(roll)), math.sin(math.radians(roll))
        X, Y, Z = A(cy, 0, -sy), A(0, 1, 0), A(sy, 0, cy); X2, Y2 = X * cr - Y * sr, X * sr + Y * cr; M = np.stack([X2, Y2, Z])   # rows: the right eye's own axes
        for sd, sx in (('R', 1), ('L', -1)):
            par = (stalk + sd) if stalk else parent; D, F = cube_sphere(max(5, round(8 * s.q))); V = (D * A(*r)) @ M + A(*c); V[:, 0] *= sx; s.add((V, F if sx > 0 else [f[::-1] for f in F]), par, 'eye', A(c[0] * sx, c[1], c[2]), r); s.pinfo[-1]['d'] = 1
            if brow:
                L, th, up, arch = brow; o = A(*c) + M[1] * (r[1] * 1.06 + up) + M[2] * r[2] * .62; o[0] *= sx; s.bone('brow' + sd, par, o); t = np.linspace(-1, 1, 9); P = o + np.outer(t * L * sx, A(1, 0, 0)) + np.outer(-arch * t * t * L, A(0, 1, 0)) + np.outer(-.35 * t * t * L, A(0, 0, 1)); s.tube('brow' + sd, 'brow', P, th * (1 - .55 * np.abs(t) ** 2.5), 8)
            if lash:
                for k in range(3): a = .5 + .33 * k; p = A(*c) + (A(math.cos(a), math.sin(a), .52) * A(*r) * 1.0) @ M; d = nrm((A(math.cos(a), math.sin(a) * .9, .5)) @ M); q = [p, p + d * lash * .6, p + d * lash + A(0, lash * .35, 0)]; s.tube(par, 'lash', [x * A(sx, 1, 1) for x in q], [lash * .13, lash * .1, lash * .02], 5)
        m = dict(c=[*map(float, c)], r=[*map(float, r)], M=[float(v) for v in M.ravel()], yaw=yaw, iris=[*map(float, hexc(iris))], lid=[*map(float, hexc(lid))], white=[*map(float, hexc(white))], blush=blush, rest=list(rest), ir=ir)
        if mouth is not None: p, no = mouth; m.update(m=[*map(float, p)], mn=[*map(float, no)], mw=mw, lip=[*map(float, hexc(lip))] if lip else None)
        s.meta['face'] = m; s.mat('eye', white, None, .05); s.meta['mats'].setdefault('lash', dict(c=hexc('22141c'), c2=None, k=(.4, 0, 0, 0), fn=None))
    def limb(s, nm, mat, H, K, N, r0, r1, n=10, m=15):
        """A bendy arm or leg: one soft tube whose weights slide from the upper bone to the lower one around the joint."""
        la, lb = np.linalg.norm(K - H), np.linalg.norm(N - K); d = np.linspace(0, la + lb, m); P = np.array([H + (K - H) * x / la if x < la else K + (N - K) * (x - la) / lb for x in d]); 
        for _ in range(2): P[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25
        n = max(6, round(n * s.q)); rr = r0 + (r1 - r0) * d / d[-1]; V, F = tube(P, rr, n); s.add((V, F), nm + 'a', mat); t = np.concatenate([np.repeat(d, n), [0, d[-1]]])[:len(V)]; w = ss(la - r0 * 1.9, la + r0 * 1.9, t); s.bi[-1] = np.tile([s.bi_of(nm + 'a'), s.bi_of(nm + 'b')], (len(V), 1)); s.bw[-1] = np.stack([1 - w, w], 1)
    def arms(s, parent, S, l, r, hand, mats=('arm', 'arm', 'hand'), bend=(.5, -.4, -.5), rest=(.32, -.78, .3), thumb=True):
        """Shoulder, (upper, lower) length, radius, mitten size. The game poses them; here they just hang."""
        for sd, sx in (('R', 1), ('L', -1)):
            H = A(S[0] * sx, S[1], S[2]); d = nrm(A(rest[0] * sx, rest[1], rest[2])); N = H + d * (l[0] + l[1]) * .9; po = nrm(A(bend[0] * sx, bend[1], bend[2])); po = nrm(po - d * po.dot(d)); L = np.linalg.norm(N - H); a_ = (l[0] ** 2 - l[1] ** 2 + L * L) / (2 * L); K = H + d * a_ + po * math.sqrt(max(l[0] ** 2 - a_ * a_, 0)); nm = 'arm' + sd
            s.bone(nm + 'a', parent, H); s.bone(nm + 'b', nm + 'a', K); s.bone(nm + 'c', nm + 'b', N); s.limb(nm, mats[0], H, K, N, r, r * .84, 10)
            f = nrm(N - K); x, y, z = frame(f); h = hand
            if h:
                s.blob(nm + 'c', mats[2], N + f * h * .55, (h, h * .92, h), n=5); g = nrm(A(-sx * .8, .3, .6)); g = nrm(g - f * g.dot(f) * .6)
                if thumb: s.blob(nm + 'c', mats[2], N + f * h * .5 + g * h * .95, (h * .42,) * 3, n=3)
            s.meta.setdefault('arms', []).append(dict(n=nm, s=sx, hip=[*map(float, H)], knee=[*map(float, K)], ankle=[*map(float, N)], toe=[*map(float, N)], par=s.bi_of(parent), g=0, i=9))
    def feet(s, parent, hips, toes, r, shoe=.12, kout=.55, lift=None, mats=('leg', 'leg', 'foot'), n=8, shoes=True):
        """Short legs with a soft round foot at the end of each."""
        for i, (H, T) in enumerate(zip(hips, toes)):
            H, T = A(*H), A(T[0], 0, T[1]); N = A(T[0], shoe * .9, T[2] - shoe * .25); K = H + (N - H) * .5 + A(kout * r * 3, (lift if lift is not None else r * 1.2), r * .6)
            for sd, sx in (('R', 1), ('L', -1)):
                m = A(sx, 1, 1); h, k, a_, tt = H * m, K * m, N * m, T * m; nm = f'leg{i}{sd}'; s.bone(nm + 'a', parent, h); s.bone(nm + 'b', nm + 'a', k); s.bone(nm + 'c', nm + 'b', a_); s.limb(nm, mats[0], h, k, a_, r * 1.15, r * .85, n + 1)
                if shoes: s.blob(nm + 'c', mats[2], (tt[0], shoe * .62, tt[2] + shoe * .22), (shoe * .92, shoe * .66, shoe * 1.32), [((0, -1, 0), -.12, .8)], n=5)
                s.legs.append(dict(n=nm, g=int((i + (sx < 0)) % 2), i=i, s=sx, hip=[*map(float, h)], knee=[*map(float, k)], ankle=[*map(float, a_)], toe=[*map(float, tt)], par=s.bi_of(parent)))
    def antenna(s, parent, P, rad, mat='antenna', nb=4, club=None, seg=14, side=True):
        """P: control points for the right side."""
        for sd, sx in (('R', 1), ('L', -1)) if side else (('', 1),):
            C = curve([(p[0] * sx, p[1], p[2]) for p in P], seg); par = parent; ids = np.linspace(0, seg - 1, nb + 1).astype(int); names = []
            for k in range(nb): names.append(s.bone(f'ant{sd}{k}', par, C[ids[k]])); par = names[-1]
            rr = np.linspace(rad, rad * .55, seg)
            tip = C[-1]
            V, F = tube(C, rr, 6); s.add((V, F), names[0], mat)
            # weight verts to their segment with blending
            t = np.concatenate([np.repeat(np.arange(seg), 6), [0, seg - 1]]).astype(float); k = np.clip(np.searchsorted(ids, t, 'right') - 1, 0, nb - 1)
            f = (t - ids[k]) / np.maximum(ids[np.minimum(k + 1, nb)] - ids[k], 1); f = ss(.3, 1.0, f); b = np.array([s.bi_of(x) for x in names])
            s.bi[-1] = np.stack([b[k], b[np.minimum(k + 1, nb - 1)]], 1); s.bw[-1] = np.stack([1 - f, f], 1)
            if club: s.blob(names[-1], 'bob' if 'bob' in s.meta.get('mats', {}) else mat, tip, (club,) * 3, n=4)
    def leg(s, i, parent, hip, knee, ankle, toe, r=(.05, .04, .025, .014), group=0, mats=('leg', 'leg', 'foot'), spikes=0, both=True, n=7, thigh=1.0):
        for sd, sx in (('R', 1), ('L', -1)):
            H, K, N, T = [A(p[0] * sx, p[1], p[2]) for p in (hip, knee, ankle, toe)]; nm = f'leg{i}{sd}'
            s.bone(nm + 'a', parent, H); s.bone(nm + 'b', nm + 'a', K); s.bone(nm + 'c', nm + 'b', N)
            t = np.linspace(0, 1, 7); bulge = np.sin(np.clip(t * 1.15, 0, 1) * math.pi) ** .7
            s.tube(nm + 'a', mats[0], H + (K - H) * t[:, None], r[0] * (.62 + .5 * thigh * bulge * (1 - .35 * t)), n)
            s.ball(nm + 'b', mats[1], K, r[1] * 1.12, nz=5, na=n)
            t = np.linspace(0, 1, 5); s.tube(nm + 'b', mats[1], K + (N - K) * t[:, None], r[1] + (r[2] - r[1]) * t, n)
            for q in range(spikes):
                f = .25 + .65 * q / max(spikes - 1, 1); p = K + (N - K) * f; d = nrm(N - K); o = nrm(np.cross(d, A(0, 0, 1)) * (1 if q % 2 else -1) + d * .8 + A(0, 0, .5 - q % 2))
                s.tube(nm + 'b', mats[1], [p, p + o * r[1] * 2.4], [r[2] * .6, r[2] * .08], 4)
            t = np.linspace(0, 1, 6); s.tube(nm + 'c', mats[2], N + (T - N) * t[:, None], np.array([r[2], r[3] * 1.3, r[3] * .9, r[3] * 1.25, r[3] * .9, r[3] * 1.2]), 6)
            d = nrm(T - N)
            for sg in (-1, 1): x = nrm(np.cross(d, A(0, 1, 0))); s.tube(nm + 'c', mats[2], [T, T + d * r[3] * 2 + x * sg * r[3] * 1.8 - A(0, r[3], 0)], [r[3] * .7, r[3] * .15], 4)
            s.legs.append(dict(n=nm, g=int((group + (sx < 0)) % 2), i=i, s=sx, hip=[*map(float, H)], knee=[*map(float, K)], ankle=[*map(float, N)], toe=[*map(float, T)], par=s.bi_of(parent)))
    def legs6(s, parent, hips, feet, kh, hy, r, group0=0, hx=.1, toe=.22, kout=.5, **k):
        """hips: z of each hip; feet: (x, z) of each toe; kh: knee heights."""
        for i, (hz, (fx, fz), h) in enumerate(zip(hips, feet, kh)):
            hip = A(hx, hy, hz); T = A(fx, 0, fz); o = nrm(A(fx - hx, 0, fz - hz)); N = T - o * toe + A(0, toe * .38, 0)
            K = hip + (N - hip) * kout; K[1] = h; s.leg(i, parent, hip, K, N, T, r, group=group0 + i, **k)
    def wing(s, bone, parent, root, a, b, tile, curl=.06, sx_pair=True, nu=8, nv=4, off=.12):
        """Quad patch: root + u*a + v*b. tile: slot in the wing atlas."""
        for sd, sx in (('R', 1), ('L', -1)):
            m = A(sx, 1, 1); o = A(*root) * m; aa, bb = A(*a) * m, A(*b) * m; s.bone(bone + sd, parent, o); V, UV = [], []
            up = nrm(np.cross(aa, bb)) * (1 if np.cross(aa, bb)[1] >= 0 else -1)
            for i in range(nu + 1):
                for j in range(nv + 1):
                    u, v = i / nu, j / nv; V.append(o + aa * u + bb * (v - off) + up * np.linalg.norm(aa) * (curl * math.sin(u * math.pi) - curl * .6 * u * u - .03 * math.sin(v * math.pi))); UV.append((u, v))
            F = []
            for i in range(nu):
                for j in range(nv): q = i * (nv + 1) + j; F += [(q, q + 1, q + nv + 2), (q, q + nv + 2, q + nv + 1)]
            s.wings.append(dict(V=np.array(V), UV=np.array(UV), F=F, b=s.bi_of(bone + sd), tile=tile))
    def mat(s, tag, c, c2=None, rough=.45, fuzz=0., irid=0., glow=0., fn=None): s.meta.setdefault('mats', {})[tag] = dict(c=hexc(c), c2=hexc(c2) if c2 else None, k=(rough, fuzz, irid, glow), fn=fn)

# ---------- painting ----------
def eye_paint(iris, dark='#140c10', ring=.62, white=None):
    I, D = hexc(iris), hexc(dark)
    def f(p, n, q, info):
        d = info['d']; c = (nrm(q) * d).sum(-1); a = np.arccos(np.clip(c, -1, 1)); k = ss(1.3, .75, a) * ss(.5, .7, a)
        lo = ss(.9, -.7, nrm(q)[:, 1]); col = mix(D, I, k * (.45 + .75 * lo)); col = mix(col, I * .55 + .1, ss(1.2, 1.5, a) * .5); 
        return mix(col, D * .5, ss(.68, .52, a))
    return f
def build(b, tile_px, portrait=False):
    """Mesh -> Blender -> UV -> Cycles bakes -> painted tile. Returns dict of arrays."""
    V = np.concatenate(b.V); T = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)  # to Blender z-up
    ob = mesh_obj(b.name, T, b.F); import bmesh; bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); ob.data.shade_smooth()
    pid = np.concatenate(b.pid); at = ob.data.attributes.new('pid', 'FLOAT_COLOR', 'POINT'); col = np.zeros((len(V), 4), np.float32); col[:, 0] = pid; col[:, 1:3] = 1; col[:, 3] = 1; at.data.foreach_set('color', col.ravel())
    smart_uv(ob, 60, .006)
    pos = bake(ob, 'POSITION', tile_px); nor = bake(ob, 'NORMAL', tile_px); idm = bake(ob, 'EMIT', tile_px, attr='pid')
    s = bpy.context.scene
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = .6; ao = np.repeat(np.repeat(bake(ob, 'AO', tile_px // 2, 24, margin=3)[..., 0], 2, 0), 2, 1)
    ok = idm[..., 1] > .5; P = pos[ok][:, :3]; P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = nor[ok][:, :3] * 2 - 1; N = nrm(np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)); I = np.round(idm[ok][:, 0]).astype(int)
    out = np.zeros((len(P), 3)); mats = b.meta['mats']; ka = np.zeros((len(b.pinfo), 4))
    for i, inf in enumerate(b.pinfo):
        m = mats.get(inf['mat']) or mats['body']; ka[i] = m['k']; k = I == i
        if not k.any(): continue
        p, n = P[k], N[k]; q = (p - inf['c']) / inf['r']
        c = np.tile(m['c'], (len(p), 1))
        if m['c2'] is not None: c = mix(c, m['c2'], ss(.55, -.85, q[:, 1]))
        if m['fn']: c = m['fn'](p, n, q, inf) if m['fn'].__code__.co_argcount == 4 else m['fn'](p, n, q, inf, c)
        if 'd' not in inf:
            c = c * (.965 + .07 * fbm(p, 2, 3)[:, None]); c = mix(c, c * 1.1 + .03, ss(.2, 1, n[:, 1]) * .6)
        a = ao[ok][k]; a = np.clip(.35 + .65 * a, 0, 1)
        out[k] = c * mix(np.array([.62, .5, .55]), np.ones(3), a) if 'd' not in inf else c * (.7 + .3 * a[:, None])
    img = np.zeros((tile_px, tile_px, 3)); img[ok] = np.clip(out, 0, 1)
    import cv2  # bleed colours into the gutters
    mk = (~ok).astype(np.uint8); u8 = (img * 255).astype(np.uint8); u8 = cv2.inpaint(u8, mk * 255, 3, cv2.INPAINT_TELEA) if mk.mean() < .9 else u8
    lt, lv, co, cn, uv = corner_data(ob); vi = lv[lt]; pp = V[vi]; nn = cn[lt]; nn = np.stack([nn[:, 0], nn[:, 2], -nn[:, 1]], 1); uu = uv[lt]
    BI, BW = np.concatenate(b.bi)[vi], np.concatenate(b.bw)[vi]; K = ka[pid[vi]]
    # hair: single-triangle tufts that borrow the root's texel and bones
    for (part, count, length, droop) in b.hairs:
        tri = np.nonzero(pid[vi[::3]] == part)[0]; e1 = pp[tri * 3 + 1] - pp[tri * 3]; e2 = pp[tri * 3 + 2] - pp[tri * 3]; ar = np.linalg.norm(np.cross(e1, e2), axis=1); r = np.random.default_rng(part)
        t = r.choice(tri, count, p=ar / ar.sum()); w = r.random((count, 2)); f = w.sum(1) > 1; w[f] = 1 - w[f]; w = np.column_stack([1 - w.sum(1), w])
        g = lambda X: sum(X[t * 3 + j] * w[:, j:j + 1] for j in range(3))
        root, no, u = g(pp), nrm(g(nn)), g(uu); no = nrm(no + r.normal(0, .3, no.shape) + A(0, -droop, -droop * .8)); L = length * r.uniform(.5, 1.1, (count, 1)); sidev = nrm(np.cross(no, r.normal(size=no.shape))) * L * .09
        hp = np.stack([root - sidev, root + sidev, root + no * L + A(0, -droop, 0) * L * .3], 1).reshape(-1, 3); hn = np.repeat(nrm(g(nn)), 3, 0)
        pp = np.vstack([pp, hp]); nn = np.vstack([nn, hn]); uu = np.vstack([uu, np.repeat(u, 3, 0)]); BI = np.vstack([BI, np.repeat(BI[t * 3], 3, 0)]); BW = np.vstack([BW, np.repeat(BW[t * 3], 3, 0)]); K = np.vstack([K, np.repeat(K[t * 3], 3, 0)])
    bpy.data.objects.remove(ob)
    return dict(p=pp, n=nn, uv=uu, bi=BI, bw=BW, k=K, img=u8, ok=ok)
