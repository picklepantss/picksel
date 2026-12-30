"""Wing atlas: 2 columns x 4 rows of 512x256 RGBA tiles, drawn as splines."""
import numpy as np, math
from PIL import Image, ImageDraw, ImageFilter
W, H, S = 512, 256, 2
def cr(P, n=80, closed=True):
    P = np.array(P, float); m = len(P); out = []
    for t in np.linspace(0, m, n, endpoint=False):
        i = int(t); f = t - i; a, b, c, d = (P[(i + k) % m] for k in (-1, 0, 1, 2)); out.append(.5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out
px = lambda P: [(float(x) * W * S, float(y) * H * S) for x, y in P]
def clear(outline, veins, tint, vein, stig=None, net=0, a=70, base=None):
    m = Image.new('L', (W * S, H * S), 0); o = px(cr(outline)); ImageDraw.Draw(m).polygon(o, fill=255); im = Image.new('RGBA', m.size, tint + (a,)); d = ImageDraw.Draw(im); rg = np.random.default_rng(4)
    if base:
        g = np.array(im).astype(float); u = np.linspace(1, 0, W * S)[None, :, None] ** 3; g = g * (1 - u) + np.array(base + (210,)) * u; im = Image.fromarray(g.astype(np.uint8), 'RGBA'); d = ImageDraw.Draw(im)
    if net:
        for k in range(net): x = (k + .5) / net; d.line([(x * W * S, 0), ((x + rg.normal(0, .012)) * W * S, H * S)], fill=vein + (120,), width=2)
        for k in range(9): d.line(px([(0, .5), (.4, k / 8), (1, k / 8)]), fill=vein + (130,), width=2)
    for v, w in veins: d.line(px(cr(v, 40, False)[: 40 - 40 // len(v)] if len(v) > 2 else v), fill=vein + (235,), width=int(w * S), joint='curve')
    if stig: d.polygon(px(cr(stig)), fill=vein + (255,))
    d.line(o + [o[0]], fill=vein + (240,), width=5 * S); r = np.array(im); r[..., 3] = (r[..., 3].astype(float) * np.array(m) / 255).astype(np.uint8); return Image.fromarray(r, 'RGBA')
def opaque(outline, paint):
    m = Image.new('L', (W * S, H * S), 0); o = px(cr(outline)); ImageDraw.Draw(m).polygon(o, fill=255); y, x = np.mgrid[0:H * S, 0:W * S]; u, v = x / (W * S), y / (H * S)
    e = np.array(m.filter(ImageFilter.GaussianBlur(14 * S))).astype(float) / 255; c = paint(u, v, np.clip((e - .5) * 2, 0, 1)); g = (np.dstack([np.clip(c, 0, 1) * 255, np.array(m)])).astype(np.uint8); return Image.fromarray(g, 'RGBA')
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mx = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
def rays(u, v, n, w=.1): a = np.arctan2(v - .5, u + .15); return sm(w, w * .3, np.abs((a * n) % 1 - .5))
def disc(u, v, cx, cy, r): return np.hypot((u - cx) * 2, v - cy) / r
_A = None
def atlas():
    global _A
    if _A is not None: return _A
    fw = [(.0, .5), (.25, .22), (.7, .1), (.97, .3), (.95, .6), (.7, .85), (.3, .78)]; fan = lambda n: [([(0, .5), (.35, .25 + .5 * k / (n - 1)), (.92, .15 + .68 * k / (n - 1))], 2.2) for k in range(n)]
    T = [clear(fw, fan(5) + [([(.55, .2), (.6, .5), (.52, .78)], 2)], (255, 236, 205), (88, 56, 34), a=70),
         clear([(0, .5), (.3, .2), (.75, .2), (.95, .5), (.75, .85), (.3, .8)], fan(4), (255, 240, 215), (96, 66, 40), a=60),
         clear([(0, .45), (.2, .12), (.6, .06), (.93, .2), (.99, .42), (.8, .8), (.4, .92), (.12, .72)], [([(0, .45), (.3, .14), (.93, .2)], 6)] + [([(.12, .45), (.45, .25 + .12 * k), (.95, .28 + .12 * k)], 3) for k in range(5)] + [([(.45, .22), (.42, .55), (.45, .8)], 3), ([(.68, .2), (.66, .5), (.7, .75)], 3)], (238, 240, 205), (70, 84, 48), a=58, base=(214, 118, 52)),
         clear([(0, .45), (.15, .2), (.55, .14), (.92, .12), (1, .4), (.85, .8), (.45, .92), (.12, .8)], [([(0, .4), (.4, .2), (.98, .2)], 6), ([(0, .45), (.4, .4), (.98, .42)], 3), ([(0, .5), (.4, .62), (.9, .7)], 3)], (205, 238, 245), (34, 54, 66), stig=[(.84, .14), (.93, .14), (.93, .22), (.84, .22)], net=44, a=48)]
    def b1(u, v, e): c = mx((.10, .30, .85), (.35, .78, 1.), sm(.1, .7, u) * .8); c = mx(c, (.05, .04, .12), rays(u, v, 5, .05) * .5); k = 1 - sm(.35, .75, e); c = mx(c, (.06, .05, .12), k); s = sm(1.1, .8, disc(u, v % .2, .9, .1, .05)); return mx(c, (1, .96, .85), s)
    T.append(opaque([(0, .55), (.35, .15), (.85, .02), (.99, .14), (.88, .5), (.86, .85), (.5, .95), (.15, .8)], b1)); T.append(opaque([(0, .4), (.35, .06), (.8, .1), (.97, .4), (.85, .8), (.55, .97), (.2, .75)], b1))
    def m1(hind):
        def f(u, v, e):
            c = mx((.99, .90, .76), (.97, .72, .58), sm(.15, .95, u)); c = mx(c, (.90, .50, .44), rays(u, v, 6, .06) * .28); w = u + .05 * np.sin(v * 16); c = mx(c, (.70, .33, .38), sm(.035, .012, np.abs(w - .36)) * .8); c = mx(c, (.70, .33, .38), sm(.04, .015, np.abs(w - .82)) * .8); d = disc(u, v, .6, .48, .2 if hind else .17)
            c = mx(c, (.35, .14, .24), sm(1.05, .98, d)); c = mx(c, (1, .82, .36), sm(.82, .74, d)); c = mx(c, (.12, .10, .22), sm(.55, .48, d)); c = mx(c, (.55, .78, .95), sm(.5, .1, disc(u, v, .585, .42, .1))); return mx(c, (.80, .42, .42), 1 - sm(.2, .5, e))
        return f
    T.append(opaque([(0, .6), (.3, .2), (.75, .02), (.99, .03), (.96, .25), (.84, .5), (.86, .85), (.5, .98), (.12, .85)], m1(0))); T.append(opaque([(0, .35), (.35, .05), (.75, .1), (.95, .42), (.86, .8), (.55, .98), (.18, .72)], m1(1)))
    A_ = Image.new('RGBA', (W * 2, H * 4))
    for i, t in enumerate(T):
        a = np.array(t.resize((W, H), Image.LANCZOS)); 
        if i > 3: a[..., :3][a[..., 3] < 8] = a[..., :3][a[..., 3] > 200].mean(0)
        A_.paste(Image.fromarray(a, 'RGBA'), ((i % 2) * W, (i // 2) * H))
    _A = np.array(A_)[::-1].copy(); return _A   # bottom-up, like Blender and GL
def tile_uv(uv, i): c, r = i % 2, i // 2; return np.stack([(c + .004 + uv[:, 0] * .992) / 2, 1 - (r + .008 + uv[:, 1] * .984) / 4], 1)
