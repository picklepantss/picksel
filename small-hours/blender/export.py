"""Pack caches into the files the game loads: the shapes, one manifest, a handful of textures."""
import os, sys, json, pickle, numpy as np, io
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); CACHE = os.environ['SH_CACHE']; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); os.makedirs(OUT, exist_ok=True)
buf = io.BytesIO(); man = dict(v=1, static={}, clutter={}, bugs={}); FL = -1
def put(a): 
    a = np.ascontiguousarray(a); pad = (-buf.tell()) % 4; buf.write(b'\0' * pad); o = buf.tell(); buf.write(a.tobytes()); return [o, int(a.size), {'int16': 'i2', 'int8': 'i1', 'uint8': 'u1', 'uint16': 'u2', 'uint32': 'u4', 'float32': 'f4'}[a.dtype.name]]
def three(v): return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def mesh(p, n, extra, scale):
    """dedupe corners -> indexed; extra: list of integer arrays"""
    q = [np.round(p / scale * 32767).clip(-32767, 32767).astype(np.int32), np.round(n * 127).clip(-127, 127).astype(np.int32)] + [e.astype(np.int32) for e in extra]; w = [x.shape[1] for x in q]; M = np.concatenate(q, 1).astype(np.int32); v = np.ascontiguousarray(M).view([('', np.int32)] * M.shape[1]).ravel(); _, first, inv = np.unique(v, return_index=True, return_inverse=True); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); idx = rank[inv.ravel()]; T = idx.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; U = M[first[order]]; out, c = [], 0
    for k in w: out.append(U[:, c:c + k]); c += k
    return T.ravel(), out
def pack(p, n, extra, types, names, scale):
    I, a = mesh(p, n, extra, scale); nv = len(a[0]); d = dict(s=scale, nv=nv, i=put(I.astype(np.uint16 if nv < 65536 else np.uint32)), p=put(np.column_stack([a[0], np.zeros(nv, int)]).astype(np.int16)), n=put(np.column_stack([a[1], np.zeros(nv, int)]).astype(np.int8)))
    for nm, x, t in zip(names, a[2:], types): d[nm] = put(x.astype(t))
    return d
def jpg(name, a, q, gray=False, size=None):
    im = Image.fromarray(a[::-1]); im = im.resize(size, Image.LANCZOS) if size else im; im.save(f'{OUT}/{name}.jpg', quality=q, subsampling=0 if q >= 88 else 2, optimize=True, progressive=True)
# ---- static world
import world as W
from world import *; from mathutils.bvhtree import BVHTree; import clutter as C
geo = pickle.load(open(f'{CACHE}/geo.pkl', 'rb')); sc, SUN, MOON = pickle.load(open(f'{CACHE}/scatter.pkl', 'rb')); K = np.array([o.k for o in W.OBJ]); col = np.array([o.collide for o in W.OBJ]); P, N_ = [], []
V, F, n = [], [], 0
for o in W.OBJ: M = np.array(o.M); V.append(o.V @ M[:3, :3].T + M[:3, 3]); F += [tuple(q + n for q in f) for f in o.F]; n += len(o.V)
bvh = BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F); S = Vector(SUN)
for k, g in geo.items():
    p, nn, uv = g['p'].astype(float), g['n'].astype(float), g['uv']; kk = np.tile([.95, 0, 0, 1.], (len(p), 1)) if k == 'G' else K[g['pid']].copy()
    if k != 'G':  # translucent things glow only where the sun can really reach them
        tr = np.nonzero(kk[:, 2] > .3)[0]; u_, ix = np.unique(np.round(p[tr], 2), axis=0, return_inverse=True); vis = np.array([0. if bvh.ray_cast(Vector(q) + S * .45, S)[0] is not None else 1. for q in u_]); kk[tr, 2] *= .12 + .88 * vis[ix.ravel()]; cl = col[g['pid'][::3]]
        o = np.argsort(~cl, kind='stable'); o3 = (o[:, None] * 3 + np.arange(3)).ravel(); p, nn, uv, kk = p[o3], nn[o3], uv[o3], kk[o3]
    d = pack(three(p), three(nn), [np.round(uv * 65535).clip(0, 65535), np.round(kk * 255).clip(0, 255)], [np.uint16, np.uint8], ['uv', 'k'], 100.); 
    if k != 'G': d['collide'] = int(cl.sum() * 3)
    man['static'][k] = d; print(k, d['nv'], d['i'][1] // 3)
def tri(F): return np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)])
def smooth(V, F): T = tri(F); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V); [np.add.at(N, T[:, i], fn) for i in range(3)]; return T, nrm(N)
for nm, VF, M, tint, c in W.GLASS:
    V, T = np.asarray(VF[0], float), None; T, N = smooth(V, VF[1]); M = np.array(M); V = V @ M[:3, :3].T + M[:3, 3]; N = N @ M[:3, :3].T; man.setdefault('glass', {})[nm] = dict(pack(three(V[T.ravel()]), three(N[T.ravel()]), [], [], [], 100.), tint=tint, collide=c)
# ---- instanced clutter
for k, ((V, F, c), sway, tr, ro) in C.KINDS.items():
    V = np.asarray(V, float); T, N = smooth(V, F); 
    if k.startswith('grass') or k == 'fern': N = nrm(N * .55 + A(0, 0, .6))
    sc_ = float(np.abs(V).max()); I = np.array(sc[k], np.float32).reshape(-1, 10); R = np.random.default_rng(1).permutation(len(I)); I = I[R]; uv = guv(I[:, 0], I[:, 1]); pos = np.column_stack([I[:, 0], I[:, 2], -I[:, 1], I[:, 6]]); rot = I[:, 3:6]
    man['clutter'][k] = dict(pack(three(V[T.ravel()]), three(N[T.ravel()]), [np.round(np.clip(c, 0, 1)[T.ravel()] * 255)], [np.uint8], ['c'], sc_), sway=sway, tr=tr, rough=ro, count=len(I), at=put(pos.astype(np.float32)), rot=put(rot.astype(np.float32)), tint=put(np.column_stack([np.clip(I[:, 7:10] * 128, 0, 255), np.zeros(len(I))]).astype(np.uint8)), luv=put(np.round(uv * 65535).astype(np.uint16)))
V, F = W.FAIRYMESH; T, N = smooth(V, F); man['fairy'] = dict(pack(three(V[T.ravel()]), three(N[T.ravel()]), [], [], [], 1.), at=[[*map(float, three(q[None])[0])] for q, _, _ in W.FAIRY], down=[[*map(float, three((R @ A(0, 0, 1))[None])[0])] for _, R, _ in W.FAIRY], col=[W.FCOL[c] for *_, c in W.FAIRY])
man['sun'] = [*map(float, three(SUN[None])[0])]; man['moon'] = [*map(float, three(MOON[None])[0])]; Mx = lambda M: [float(x) for x in (np.array(Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))) @ M @ Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))).T.ravel()]
man['marks'] = dict(watch=Mx(W.Mw), bulb=Mx(W.Mb), cassette=Mx(W.Mc), beans=Mx(W.Mt), boot=Mx(W.Mbo), soda=Mx(W.Ms), teacup=Mx(W.Mu), matchbox=Mx(W.Mm), tray=Mx(W.Mt2), lolly=Mx(W.Ml), ruler=Mx([o.M for o in W.OBJ if o.name == 'ruler'][0]))
hx = np.linspace(-90, 90, 181); X, Y = np.meshgrid(hx, hx); man['height'] = dict(n=181, ext=90, d=put(height(X, Y).astype(np.float32)))
# ---- bugs
import wings; TS, AW, AH = 512, 3072, 2048; atlas = np.zeros((AH, AW, 3), np.uint8); atlas[:] = (90, 60, 50)
for f in sorted(os.listdir(CACHE)):
    nm = f[:-4]
    if not f.endswith('.pkl') or nm in ('geo', 'scatter', 'light'): continue
    r = pickle.load(open(f'{CACHE}/{f}', 'rb')); s = r['size']; px, py = int(r['tile'][0] * TS), int(r['tile'][1] * TS); atlas[py:py + s, px:px + s] = r['img']; uv = (r['uv'] * (s - 2) + 1 + A(px, py)) / A(AW, AH); w = np.round(r['bw'] * 255); sc_ = float(np.abs(r['p']).max()); d = pack(r['p'], r['n'], [np.round(uv * 65535), np.column_stack([r['bi'], w]), np.round(r['k'] * 255)], [np.uint16, np.uint8, np.uint8], ['uv', 'b', 'k'], sc_)
    d.update(bones=[[b['n'], b['p'], [round(x, 4) for x in b['o']]] for b in r['bones']], legs=[{k: ([round(x, 4) for x in v] if isinstance(v, list) else v) for k, v in l.items()} for l in r['legs']], **r['meta'])
    if r['wings']:
        P, N, U, B = [], [], [], []
        for w_ in r['wings']: T, N0 = smooth(w_['V'], w_['F']); q = T.ravel(); P.append(w_['V'][q]); N.append(N0[q] * np.where(N0[q][:, 1:2].mean() < 0, -1, 1)); U.append(wings.tile_uv(w_['UV'], w_['tile'])[q]); B.append(np.tile([w_['b'], 0, 255, 0], (len(q), 1)))
        ws = float(max(np.abs(p).max() for p in P)); d['wing'] = pack(np.concatenate(P), np.concatenate(N), [np.round(np.concatenate(U) * 65535), np.concatenate(B)], [np.uint16, np.uint8], ['uv', 'b'], ws); d['clear'] = r['wings'][0]['tile'] < 4
    man['bugs'][nm] = d
jpg('bugs', atlas, 88); Image.fromarray(wings.atlas()[::-1], 'RGBA').save(f'{OUT}/wings.png', optimize=True)
# ---- textures
for k, q in (('A', 84), ('B', 82), ('G', 84)): jpg('alb' + k, np.load(f'{CACHE}/alb{k}.npy'), q)
jpg('soilc', np.load(f'{CACHE}/soilc.npy'), 86); jpg('soiln', np.load(f'{CACHE}/soiln.npy'), 90); jpg('skyD', np.load(f'{CACHE}/skyD.npy'), 88); jpg('skyN', np.load(f'{CACHE}/skyN.npy'), 90)
L = pickle.load(open(f'{CACHE}/light.pkl', 'rb')); import cv2; RNG = dict(sky=1.0, suni=.15, sund=1.0, bulb=.9, fairy=.8, moon=1.0); man['range'] = RNG
def dn(a, h): s = np.sqrt(np.clip(a, 0, None)).astype(np.float32); g = cv2.bilateralFilter(s, 7, h, 2.0); return cv2.bilateralFilter(g, 5, h * .6, 1.5) ** 2
for k, v in L.items():
    e = lambda nm, h: np.sqrt(np.clip(dn(v[nm], h) / RNG[nm], 0, 1)); D = np.dstack([e('sky', .12), e('suni', .12), e('sund', .1)]); Nt = np.dstack([e('bulb', .1), e('fairy', .12), e('moon', .1)]); jpg('lmD' + k, (D * 255).astype(np.uint8), 90); jpg('lmN' + k, (Nt * 255).astype(np.uint8), 90)
import base64; raw = buf.getvalue(); ST = 3 << 18; rows = [json.dumps(dict(part=i // ST, bytes=len(raw[i:i + ST]), data=base64.b64encode(raw[i:i + ST]).decode()), separators=(',', ':')) for i in range(0, len(raw), ST)]; open(f'{OUT}/shapes.json', 'w').write('[\n' + ',\n'.join(rows) + '\n]\n'); json.dump(man, open(f'{OUT}/world.json', 'w'), separators=(',', ':'))
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
