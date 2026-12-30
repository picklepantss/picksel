"""Paint + light the world, then export it. python bake.py <quality 0..1> <stage>"""
import sys; Q = float(sys.argv[1]); STAGES = sys.argv[2].split(','); sys.argv = sys.argv[:1]
import world as W; from world import *; import clutter as C, cv2; from mathutils.bvhtree import BVHTree
CACHE = os.environ['SH_CACHE']; T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:6.1f}]', *a, flush=True)
SUN, MOON = nrm((-.72, .5, .46)), nrm((.5, .45, .74)); scene = bpy.context.scene
RES = dict(A=int(3072 * max(Q, .34)) // 256 * 256, B=int(2048 * max(Q, .34)) // 256 * 256); LR = dict(A=int(1536 * max(Q, .3)) // 128 * 128, B=int(1536 * max(Q, .3)) // 128 * 128, G=int(2048 * max(Q, .3)) // 128 * 128); SPP = max(6, int(56 * Q))
lin = lambda c: np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def colour_mat(name, attr='Col'):
    m = bpy.data.materials.new(name); nt = m.node_tree; bs = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr; nt.links.new(a.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .9; bs.inputs['Specular IOR Level'].default_value = 0; return m
def set_col(ob, c): at_ = ob.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at_.data.foreach_set('color', np.column_stack([lin(np.clip(c, 0, 1)), np.ones(len(c))]).astype(np.float32).ravel())
def build_atlas(at_):
    obs, info = [], []
    for i, o in enumerate(W.OBJ):
        if o.atlas != at_: continue
        ob = mesh_obj(o.name, o.V, o.F); bm = bmesh.new(); bm.from_mesh(ob.data)
        if at_ == 'A' and 'card' not in o.name: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(ob.data); bm.free(); ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=math.radians(o.sharp)); n = len(o.V); at2 = ob.data.attributes.new('pid', 'FLOAT_COLOR', 'POINT'); at2.data.foreach_set('color', np.tile(np.array([i, 1, 1, 1], np.float32), n)); at3 = ob.data.attributes.new('lp', 'FLOAT_COLOR', 'POINT'); at3.data.foreach_set('color', np.column_stack([o.V, np.ones(n)]).astype(np.float32).ravel())
        M = np.array(o.M); P = o.V @ M[:3, :3].T + M[:3, 3]; up = np.zeros_like(P); up[:, 2] = .4; set_col(ob, weather(o, np.asarray(o.paint(o.V, P, up, np.ones(n)), float), P, P, up, np.ones(n)))
        select(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.002, area_weight=.4, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
        lt, lv, co, cn, uv = corner_data(ob); q = co[lv[lt]].reshape(-1, 3, 3); u = uv[lt].reshape(-1, 3, 2); a3 = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1).sum(); e, f = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; a2 = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]).sum(); k = math.sqrt(a3 / max(a2, 1e-9)) * o.ts * .01; ob.data.uv_layers.active.data.foreach_set('uv', (uv * k).ravel())
        ob.matrix_world = o.M; obs.append(ob)
    select(*obs); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = 'atlas' + at_; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=2.2 / RES[at_], margin_method='FRACTION', rotate=True, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); return ob
def ground(n=248):
    u = np.linspace(-1, 1, n); x, y = np.meshgrid(warp(u), warp(u)); V = np.stack([x, y, height(x, y)], -1).reshape(-1, 3); ob = mesh_obj('ground', V, grid_faces(n, n, False)); uv = ob.data.uv_layers.new(name='uv'); lv = np.array([l.vertex_index for l in ob.data.loops]); U = np.stack(np.meshgrid(u, u), -1).reshape(-1, 2) * .5 + .5; uv.data.foreach_set('uv', U[lv].astype(np.float32).ravel()); set_col(ob, gpaint(V)); return ob
def gpaint(P):
    x, y = P[:, 0], P[:, 1]; q = np.stack([x, y, 0 * x], 1); r = np.hypot(x, y); c = mix(hexc('6d4a30'), hexc('4c3222'), ss(.35, .65, fbm(q, 4, .09))); c = mix(c, hexc('94714c'), ss(.45, .7, fbm(q + 40, 4, .14)) * .6); c = mix(c, hexc('a07d56'), ss(17, 6, r + 6 * (fbm(q, 2, .2) - .5)) * .55); c = mix(c, hexc('3a281c'), ss(9.5, 5.5, np.hypot(x - 25, y + 27)) * .8)
    c = mix(c, hexc('5d6f2a'), C.mossy(x, y) * (.45 + .4 * vnoise(q * 1.6))); c = mix(c, hexc('4a5a26'), ss(56, 78, r) * .55); c = mix(c, hexc('7a4a28'), ss(.68, .74, fbm(q + 80, 3, .3)) * .5); return c * (.85 + .3 * fbm(q + 7, 3, 1.1))[:, None]
def bvh_all():
    V, F, n = [], [], 0
    for o in W.OBJ:
        if o.name.startswith(('cord', 'sock')): continue
        M = np.array(o.M); V.append(o.V @ M[:3, :3].T + M[:3, 3]); F += [tuple(q + n for q in f) for f in o.F]; n += len(o.V)
    return BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], F)
def scene_all():
    obs = {'A': build_atlas('A'), 'B': build_atlas('B'), 'G': ground()}; log('meshes'); m = colour_mat('col')
    for o in obs.values(): o.data.materials.clear(); o.data.materials.append(m)
    sc = C.scatter(bvh_all()); log('scatter', {k: len(v) for k, v in sc.items()})
    for k, L in sc.items():
        if k == 'crumb': continue
        V, F, col = C.KINDS[k][0]; b = mesh_obj('src_' + k, V, F); set_col(b, col); b.data.materials.append(m); b.hide_render = True
        for t in L: o = bpy.data.objects.new(k, b.data); o.matrix_world = Matrix.Translation(t[:3]) @ Matrix.Rotation(t[3], 4, 'Z') @ Matrix.Rotation(t[4], 4, 'X') @ Matrix.Rotation(t[5], 4, 'Y') @ Matrix.Diagonal((t[6],) * 3 + (1,)); scene.collection.objects.link(o)
    return obs, sc
def blur_edge(a, ok, k=3):
    for _ in range(k): m = cv2.dilate(ok.astype(np.uint8), np.ones((3, 3), np.uint8)); w = cv2.blur(ok.astype(np.float32), (3, 3)); f = cv2.blur((a * ok[..., None]).astype(np.float32), (3, 3)) / np.maximum(w, 1e-4)[..., None]; new = (m > 0) & ~ok; a[new] = f[new]; ok = m > 0
    return a, ok
def paint(ob, at_):
    R = RES[at_]; lp = bake(ob, 'EMIT', R, attr='lp', margin=0); idm = bake(ob, 'EMIT', R, attr='pid', margin=0); nor = bake(ob, 'NORMAL', R, margin=0); scene.world.light_settings.distance = 1.6; aoR = R // 2; ao = cv2.resize(cv2.GaussianBlur(bake(ob, 'AO', aoR, max(8, int(28 * Q)), margin=6)[..., 0], (0, 0), .8), (R, R)); ok = np.abs(idm[..., 1] - 1) < .01; I = np.round(idm[..., 0]).astype(int); out = np.zeros((R, R, 3)); log('paint bakes', at_)
    for i in np.unique(I[ok]):
        o = W.OBJ[i]; k = ok & (I == i); p = lp[k][:, :3].astype(float); M = np.array(o.M); P = p @ M[:3, :3].T + M[:3, 3]; n = nrm(nor[k][:, :3] * 2 - 1); a = ao[k].astype(float); ln = n @ M[:3, :3]; c = np.asarray(o.paint(p, P, n, a), float); c = np.broadcast_to(c, p.shape); c = weather(o, c, p, P, n, a); out[k] = c * (.955 + .09 * vnoise(p * 23)[:, None])
    out, _ = blur_edge(np.clip(out, 0, 1), ok.copy(), 4); fill = out[ok].mean(0); out[~_] = fill; return out
def light_env(kind):
    for o in [o for o in bpy.data.objects if o.name.startswith('LT_')]: bpy.data.objects.remove(o)
    bg = scene.world.node_tree.nodes['Background']; bg.inputs[1].default_value = 0
    if kind == 'sky': bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1
    if kind in ('sun', 'moon'): d = bpy.data.lights.new('s', 'SUN'); d.energy = math.pi; d.angle = .035 if kind == 'sun' else .06; o = bpy.data.objects.new('LT_s', d); o.rotation_euler = Vector(SUN if kind == 'sun' else MOON).to_track_quat('Z', 'Y').to_euler(); scene.collection.objects.link(o)
    if kind == 'bulb': d = bpy.data.lights.new('s', 'POINT'); d.energy = 2600; d.shadow_soft_size = 1.6; o = bpy.data.objects.new('LT_s', d); o.location = W.Mb @ Vector((0, 0, 7.0)); scene.collection.objects.link(o)
    if kind == 'fairy':
        for q, _, c in W.FAIRY: d = bpy.data.lights.new('s', 'POINT'); d.energy = 150; d.shadow_soft_size = .3; o = bpy.data.objects.new('LT_f', d); o.location = q; scene.collection.objects.link(o)
def lights(obs):
    out = {k: {} for k in obs}; vis = {'filament', 'bulb_stem'}
    for kind, passes in (('sky', [('sky', {'DIRECT', 'INDIRECT'}, 1)]), ('sun', [('sund', {'DIRECT'}, .5), ('suni', {'INDIRECT'}, 1)]), ('bulb', [('bulb', {'DIRECT', 'INDIRECT'}, 1)]), ('fairy', [('fairy', {'DIRECT', 'INDIRECT'}, 1)]), ('moon', [('moon', {'DIRECT'}, .4)])):
        light_env(kind); scene.cycles.max_bounces = 3; scene.cycles.diffuse_bounces = 3
        for k, ob in obs.items():
            for nm, pf, sm in passes:
                R = LR[k]; m = ob.data.materials[0]; nt = m.node_tree; im = float_image('lm', R); n = nt.nodes.get('BK') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BK'; n.image = im; nt.nodes.active = n; scene.cycles.samples = max(4, int(SPP * sm)); scene.cycles.use_adaptive_sampling = False; select(ob); scene.render.bake.margin = 3; scene.render.bake.margin_type = 'EXTEND'; bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, use_clear=True); a = pixels(im)[..., 0].copy(); bpy.data.images.remove(im); out[k][nm] = a
            log(kind, k)
    return out
def denoise(a, h):
    """edge-aware clean-up in a perceptual space"""
    s = np.sqrt(np.clip(a, 0, None)).astype(np.float32); g = cv2.bilateralFilter(s, 5, h, 1.6); return cv2.bilateralFilter(g, 5, h * .6, 1.4)
if __name__ == '__main__':
    wd = bpy.data.worlds.new('w'); scene.world = wd; obs, sc = scene_all(); pickle.dump((sc, SUN, MOON), open(f'{CACHE}/scatter.pkl', 'wb'))
    for k in 'AB': obs[k].data.materials[0] = obs[k].data.materials[0].copy() if False else obs[k].data.materials[0]
    if 'geo' in STAGES:
        g = {}
        for k, ob in obs.items():
            lt, lv, co, cn, uv = corner_data(ob); pid = np.zeros(len(co)); 
            if k != 'G': c = np.empty(len(co) * 4, np.float32); ob.data.attributes['pid'].data.foreach_get('color', c); pid = np.round(c.reshape(-1, 4)[:, 0]).astype(int)
            g[k] = dict(p=co[lv[lt]], n=cn[lt], uv=uv[lt], pid=pid[lv[lt]].astype(int))
        pickle.dump(g, open(f'{CACHE}/geo.pkl', 'wb')); log('geo', {k: len(v['p']) // 3 for k, v in g.items()})
    mats = {k: o.data.materials[0] for k, o in obs.items()}
    if 'paint' in STAGES:
        for k in 'AB': im = paint(obs[k], k); np.save(f'{CACHE}/alb{k}.npy', (im * 255).astype(np.uint8)); obs[k].data.materials.clear(); obs[k].data.materials.append(mats[k])
        n = 2048 if Q > .5 else 1024; u = (np.arange(n) + .5) / n * 2 - 1; x, y = np.meshgrid(warp(u), warp(u)); np.save(f'{CACHE}/albG.npy', (np.clip(gpaint(np.stack([x, y, 0 * x], -1).reshape(-1, 3)).reshape(n, n, 3), 0, 1) * 255).astype(np.uint8)); log('painted')
    if 'light' in STAGES:
        L = lights(obs); pickle.dump(L, open(f'{CACHE}/light.pkl', 'wb')); log('lit', {k: {a: (float(b.mean().round(3)), float(np.percentile(b, 99).round(3))) for a, b in v.items()} for k, v in L.items()})
    if 'blend' in STAGES: bpy.ops.wm.save_as_mainfile(filepath=f'{CACHE}/hedge-end.blend', compress=True)
