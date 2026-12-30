"""A seamless 8 cm tile of real little crumbs, rendered down to colour and normal maps."""
from kit import *; import cv2, bmesh
S = 8.0; N = 1024; CACHE = os.environ['SH_CACHE']; reset(); g = np.random.default_rng(11)
bpy.context.scene.world = bpy.data.worlds.new('w')
protos = []
for i in range(10):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3 if i < 4 else 2, radius=1); V = np.array([v.co[:] for v in bm.verts]); F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); V = V * (1 + .8 * (fbm(V + i * 9, 3, 1.3) - .5) + .3 * (fbm(V + i * 5, 2, 4) - .5))[:, None] * A(1, .85, .6); protos.append((V, F))
VV, FF, CC, n = [], [], [], 0
PAL = [hexc(c) for c in ('8a6446', '6b4a33', 'a57f5a', '54392a', 'b89a78', '7a5538', '96897a', '5f4a3c')]
def put(V, F, c):
    global n
    for dx in (-S, 0, S):
        for dy in (-S, 0, S):
            W = V + A(dx, dy, 0)
            if W[:, 0].max() < -S / 2 - .05 or W[:, 0].min() > S / 2 + .05 or W[:, 1].max() < -S / 2 - .05 or W[:, 1].min() > S / 2 + .05: continue
            VV.append(W); FF.extend(tuple(q + n for q in f) for f in F); CC.append(np.broadcast_to(c, W.shape)); n += len(W)
for i in range(5200):
    s = .028 + .26 * g.random() ** 7; V, F = protos[g.integers(4) if s > .09 else 4 + g.integers(6)]; R = euler(*(g.random(3) * 360)); x, y = (g.random(2) - .5) * S; put(V @ R.T * s + A(x, y, s * .12), F, PAL[g.choice(8, p=[.24, .22, .12, .2, .05, .11, .03, .03])] * g.uniform(.8, 1.15))
for i in range(90): # rootlets and fibres
    a = g.random() * 6.28; L = g.uniform(.3, 1.3); p = np.append((g.random(2) - .5) * S, .03); C = curve([p, p + A(math.cos(a), math.sin(a), .05) * L * .5 + g.normal(0, .05, 3), p + A(math.cos(a + .5), math.sin(a + .5), 0) * L], 9); V, F = tube(C, g.uniform(.008, .02), 5); put(V, F, hexc('c9a878') * g.uniform(.5, 1))
hi = mesh_obj('hi', np.concatenate(VV), FF); c = np.concatenate(CC); at = hi.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.column_stack([c, np.ones(len(c))]).astype(np.float32).ravel())
u = np.linspace(-S / 2, S / 2, 160); x, y = np.meshgrid(u, u); q = 2 * math.pi / S; h = .07 * (np.sin(x * q * 2 + 1) * np.cos(y * q * 3) + np.sin(y * q * 2 + x * q) * .8) + .035 * np.sin(x * q * 7 + 2 * np.sin(y * q * 3)) * np.sin(y * q * 6 + np.sin(x * q * 5)); base = mesh_obj('base', np.stack([x, y, h * .6], -1).reshape(-1, 3), grid_faces(160, 160, False)); at = base.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.tile(np.append(hexc('5a3d2a'), 1).astype(np.float32), 25600))
m = bpy.data.materials.new('e'); nt = m.node_tree; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], [x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL'][0].inputs[0]); hi.data.materials.append(m); base.data.materials.append(m)
lo = mesh_obj('lo', np.array([(-S / 2, -S / 2, 0), (S / 2, -S / 2, 0), (S / 2, S / 2, 0), (-S / 2, S / 2, 0)]), [(0, 1, 2, 3)]); uv = lo.data.uv_layers.new(name='uv'); uv.data.foreach_set('uv', np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32))
def go(kind, spp, **k):
    s = bpy.context.scene; s.cycles.samples = spp; s.cycles.use_adaptive_sampling = False; im = float_image(kind, N); bake_target(lo, im); select(lo, hi, base); s.render.bake.use_selected_to_active = True; s.render.bake.cage_extrusion = 1.0; s.render.bake.margin = 0; bpy.context.scene.world.light_settings.distance = .5; bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=1.0, **k); return pixels(im)[..., :3].copy()
col = go('EMIT', 6); nor = go('NORMAL', 8, normal_space='TANGENT'); ao = go('AO', 24)[..., 0]
col = np.clip(col * (.42 + .62 * ao[..., None]), 0, 1); lum = col.mean(2, keepdims=True); col = lum + (col / col.mean((0, 1)) * col.mean() - lum) * .45; col = col / col.mean() * .5   # neutral: it modulates whatever it lies on
np.save(f'{CACHE}/soilc.npy', (np.clip(col, 0, 1) * 255).astype(np.uint8)); np.save(f'{CACHE}/soiln.npy', (np.clip(nor, 0, 1) * 255).astype(np.uint8)); print('soil', n)
