"""Quick look at the world. python preview.py out.png w spp cx cy cz tx ty tz lens"""
import sys; args = sys.argv[1:]; import world as W; from world import *; from portraits import tex, img_from
def build_scene(clutter=None):
    s = bpy.context.scene; wd = bpy.data.worlds.new('w'); s.world = wd; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.42, .52, .72, 1); bg.inputs[1].default_value = .75
    d = bpy.data.lights.new('sun', 'SUN'); d.energy = 7; d.angle = .03; d.color = (1, .66, .36); o = bpy.data.objects.new('sun', d); o.rotation_euler = Vector((-.72, .5, .46)).to_track_quat('Z', 'Y').to_euler(); s.collection.objects.link(o)
def ground_obj(n=230):
    u = np.linspace(-1, 1, n); x, y = np.meshgrid(warp(u), warp(u)); V = np.stack([x, y, height(x, y)], -1).reshape(-1, 3); return mesh_obj('ground', V, grid_faces(n, n, False))
def quick_paint(o, V):
    """vertex colours for speed"""
    M = np.array(o.M); P = V @ M[:3, :3].T + M[:3, 3]; n = np.zeros_like(P); n[:, 2] = .5; return np.clip(weather(o, o.paint(V, P, n, np.ones(len(V))), V, P, n, np.ones(len(V))), 0, 1)
def add_all():
    for o in W.OBJ:
        ob = mesh_obj(o.name, o.V, o.F); ob.matrix_world = o.M; ob.data.set_sharp_from_angle(angle=math.radians(o.sharp)); c = quick_paint(o, o.V); at_ = ob.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); lin = np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); at_.data.foreach_set('color', np.column_stack([lin, np.ones(len(c))]).astype(np.float32).ravel()); m = bpy.data.materials.new(o.name); nt = m.node_tree; bs = nt.nodes['Principled BSDF']; a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; nt.links.new(a.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = o.k[0]; bs.inputs['Metallic'].default_value = o.k[1]; ob.data.materials.append(m)
    for nm, VF, M, t, c in W.GLASS:
        ob = mesh_obj(nm, *VF); ob.matrix_world = M; m = bpy.data.materials.new(nm); bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value = (*t, 1); bs.inputs['Transmission Weight'].default_value = 1; bs.inputs['Roughness'].default_value = .03; bs.inputs['IOR'].default_value = 1.1; ob.data.materials.append(m)
if __name__ == '__main__':
    out, w, spp = args[0], int(args[1]), int(args[2]); v = [float(x) for x in args[3:]]; s = reset() if 0 else bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.use_denoising = True; build_scene(); g = ground_obj(); m = bpy.data.materials.new('g'); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.16, .085, .042, 1); g.data.materials.append(m); add_all()
    for j in range(0, len(v), 7):
        c = v[j:j + 7]; cam = bpy.data.cameras.new('c'); cam.lens = c[6]; cam.clip_end = 1000; co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); co.location = c[:3]; co.rotation_euler = (Vector(c[3:6]) - Vector(c[:3])).to_track_quat('-Z', 'Y').to_euler(); s.camera = co; s.render.resolution_x = w; s.render.resolution_y = w * 9 // 16; s.cycles.samples = spp; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .3; s.render.image_settings.file_format = 'PNG'; s.render.filepath = out.replace('.png', f'{j // 7}.png'); bpy.ops.render.render(write_still=True)
