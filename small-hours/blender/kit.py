"""Shared modelling + painting helpers. Everything is built from code in Blender (bpy) and numpy."""
import bpy, numpy as np, math, os
from mathutils import Matrix, Vector

rng = np.random.default_rng(7)
A = lambda *v: np.array(v, dtype=float)
def nrm(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def mix(a, b, t):
    t = np.clip(np.asarray(t, float), 0, 1)
    if t.ndim and (max(np.ndim(a), np.ndim(b)) <= 1 or t.ndim == max(np.ndim(a), np.ndim(b)) - 1): t = t[..., None]
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hexc(h): h = h.lstrip('#'); return A(*[int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

# ---------- value noise (vectorised, any N x 3 array) ----------
_P = np.random.default_rng(3).random((64, 64, 64)).astype(np.float32)
def vnoise(p):
    p = np.asarray(p, float); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f)
    r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = np.abs(1 - dx - f[..., 0]) * np.abs(1 - dy - f[..., 1]) * np.abs(1 - dz - f[..., 2])
                r = r + w * _P[(i[..., 0] + dx) & 63, (i[..., 1] + dy) & 63, (i[..., 2] + dz) & 63]
    return r
def fbm(p, o=4, s=1.0):
    p = np.asarray(p, float) * s; r = 0; a = .5; n = 0
    for k in range(o): r = r + a * vnoise(p + 17.3 * k); n += a; a *= .5; p = p * 2.03
    return r / n

# ---------- primitive surfaces: return (V, F) ----------
def grid_faces(nu, nv, wrap=True, base=0):
    F = []
    for i in range(nu - 1):
        for j in range(nv if wrap else nv - 1):
            a = i * nv + j; b = i * nv + (j + 1) % nv
            F.append((base + a, base + b, base + b + nv, base + a + nv))
    return F
def rings(R, cap=True):
    """R: list of (nv x 3) rings; closes the ends with a fan."""
    nv = len(R[0]); V = np.concatenate(R); F = grid_faces(len(R), nv)
    if cap:
        n = len(V); V = np.vstack([V, R[0].mean(0), R[-1].mean(0)])
        F += [(n, (j + 1) % nv, j) for j in range(nv)]
        b = (len(R) - 1) * nv; F += [(n + 1, b + j, b + (j + 1) % nv) for j in range(nv)]
    return V, F
def ball(c, r, nz=16, na=20, prof=None, belly=1.0, sq=2.0, groove=None, rot=None, bend=0.0):
    """Ellipsoid along z with an optional radius profile, flattened belly, superellipse section, grooves."""
    r = np.broadcast_to(np.asarray(r, float), 3); R = []
    th = np.linspace(0, math.pi, nz + 2)[1:-1]
    a = np.linspace(0, 2 * math.pi, na, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)
    ex = 2.0 / sq; X = np.sign(ca) * np.abs(ca) ** ex; Y = np.sign(sa) * np.abs(sa) ** ex
    for t in th:
        z = -math.cos(t); k = math.sin(t)
        if prof: k *= prof((z + 1) / 2)
        if groove: k *= 1 - groove[1] * math.exp(-((((z + 1) / 2 * groove[0]) % 1 - .5) / .13) ** 2)
        y = Y * k * r[1]; y = np.where(y < 0, y * belly, y)
        R.append(np.stack([X * k * r[0], y + bend * z * z * r[1], np.full(na, z * r[2])], 1))
    V, F = rings(R); V[-2] = (0, bend * r[1], -r[2]); V[-1] = (0, bend * r[1], r[2])
    if rot is not None: V = V @ np.asarray(rot).T
    return V + np.asarray(c, float), F
def frame(d, up=(0, 1, 0)):
    d = nrm(d); u = np.asarray(up, float)
    if abs(d @ u) > .97: u = A(0, 0, 1) if abs(d[2]) < .9 else A(1, 0, 0)
    x = nrm(np.cross(u, d)); return x, np.cross(d, x), d
def tube(P, rad, n=8, cap=True, flat=1.0, up=(0, 1, 0)):
    P = np.asarray(P, float); rad = np.broadcast_to(rad, len(P)); a = np.linspace(0, 2 * math.pi, n, endpoint=False); R = []
    x0 = None
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]
        if x0 is None: x, y, _ = frame(d, up)
        else: d = nrm(d); x = nrm(x0 - d * (x0 @ d)); y = np.cross(d, x)
        x0 = x; R.append(p + rad[i] * (np.outer(np.cos(a), x) + flat * np.outer(np.sin(a), y)))
    return rings(R, cap)
def curve(P, n=12):
    """Catmull-Rom through points."""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    ts = np.linspace(0, len(P) - 1, n)
    for t in ts:
        i = min(int(t), len(P) - 2); f = t - i; a, b, c, d = Q[i:i + 4]
        out.append(.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f ** 3))
    return np.array(out)
def lathe(prof, n=48, cap=True):
    """Revolve (r, z) pairs round z."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    R = [np.stack([np.cos(a) * r, np.sin(a) * r, np.full(n, z)], 1) for r, z in prof]
    return rings(R, cap)
def rotm(axis, deg): return np.array(Matrix.Rotation(math.radians(deg), 3, axis))
def euler(x=0, y=0, z=0): return rotm('Z', z) @ rotm('Y', y) @ rotm('X', x)

# ---------- bpy glue ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True
    
    t = int(os.environ.get('SH_THREADS', 0)); s.render.threads_mode = 'FIXED' if t else 'AUTO'
    if t: s.render.threads = t
    return s
def mesh_obj(name, V, F, smooth=True, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); me.update()
    if smooth: me.shade_smooth()
    ob = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(ob); return ob
def select(*obs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data; ob.modifiers.clear(); ob.data = me; bpy.data.meshes.remove(old); return ob
def smart_uv(ob, angle=66, margin=.004):
    select(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.3, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
def float_image(name, w, h=None):
    im = bpy.data.images.new(name, w, h or w, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; return im
def pixels(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def bake_target(ob, im, attr=None):
    m = bpy.data.materials.new('bake'); nt = m.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
    if attr:
        at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = attr; em = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(at.outputs['Color'], em.inputs['Color']); out = [x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'][0]
        nt.links.new(em.outputs[0], out.inputs[0])
    ob.data.materials.clear(); ob.data.materials.append(m); return m
def bake(ob, kind, size, samples=1, attr=None, margin=6, **kw):
    s = bpy.context.scene; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = False
    im = float_image('bk_' + kind, *(size if isinstance(size, tuple) else (size, size))); bake_target(ob, im, attr); select(ob)
    s.render.bake.margin = margin; s.render.bake.margin_type = 'EXTEND'
    if kind == 'NORMAL': s.render.bake.normal_space = 'OBJECT'
    bpy.ops.object.bake(type=kind, use_clear=True, **kw); a = pixels(im).copy(); bpy.data.images.remove(im); return a
def corner_data(ob, uvname=None):
    """Flat per-corner arrays, triangulated."""
    me = ob.data; me.calc_loop_triangles(); nt = len(me.loop_triangles)
    lt = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', lt)
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    uv = None
    if me.uv_layers: uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    return lt, lv, co, cn, uv
