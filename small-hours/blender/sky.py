"""Painted, out-of-focus gardens: equirectangular backdrops for evening and night (also used for reflections)."""
import numpy as np, cv2, os, math
from kit import vnoise, fbm, ss, mix, hexc, A
W, H = 1536, 768; CACHE = os.environ['SH_CACHE']; v, u = np.mgrid[0:H, 0:W]; az = (u + .5) / W * 2 * math.pi - math.pi; el = math.pi / 2 - (v + .5) / H * math.pi
D = np.stack([np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az)], -1); f = D.reshape(-1, 3)  # three.js dirs; -z is north
SUN = np.array([-.72, .46, -.5]); SUN /= np.linalg.norm(SUN); MOON = np.array([.5, .74, -.45]); MOON /= np.linalg.norm(MOON); sd = np.arccos(np.clip(D @ SUN, -1, 1)); md = np.arccos(np.clip(D @ MOON, -1, 1)); N = lambda s, o=0, k=4: fbm(f + o, k, s).reshape(H, W)
def bokeh(img, n, cols, seed, lo, hi, sz, amp):
    g = np.random.default_rng(seed); lay = np.zeros_like(img)
    for _ in range(n):
        a, e = g.uniform(-math.pi, math.pi), g.uniform(lo, hi); r = g.uniform(*sz); x, y = int((a + math.pi) / 6.2832 * W), int((math.pi / 2 - e) / math.pi * H); c = cols[g.integers(len(cols))] * g.uniform(.3, 1) * amp; one = np.zeros((H, W), np.float32)
        for ox in (-W, 0, W): cv2.ellipse(one, (x + ox, y), (int(r / max(math.cos(e), .3)), int(r)), 0, 0, 360, 1, -1, cv2.LINE_AA)
        ring = one - cv2.erode(one, np.ones((3, 3))) * .35; lay += ring[..., None] * c
    return img + cv2.GaussianBlur(lay, (0, 0), 1.1)
def make(day):
    t = np.clip(el / (math.pi / 2), -1, 1)
    if day: s = mix(hexc('ffcf8a'), hexc('86b6c9'), ss(.0, .75, t)); s = mix(s, hexc('fff0c4') * 1.15, np.exp(-(sd / .5) ** 2)); s = s + hexc('ffdca0') * (np.exp(-(sd / .09) ** 2) * 1.6)[..., None]
    else: s = mix(hexc('33507a'), hexc('0c1530'), ss(-.05, .7, t)); s = s + hexc('b8d0ff') * (np.exp(-(md / .32) ** 2) * .28)[..., None] + hexc('eaf2ff') * (ss(.062, .054, md) * 1.1)[..., None]
    lv = [('8fa64e', '2c4a4a', .30, .16, 1.6, 2.2), ('5f7f34', '1a3238', .20, .15, 2.6, 5), ('3c5626', '0f2028', .09, .11, 4.5, 11)]  # far trees, hedge, near hedge
    for i, (cd, cn, base, amp, fr, o) in enumerate(lv):
        top = base + amp * (N(fr, o) - .45) * 2 + .05 * (N(fr * 5, o + 3, 2) - .5); m = ss(.035 - .008 * i, -.02, el - top); c = hexc(cd if day else cn); tex = N(9 + 5 * i, o + 7, 3)
        c = c * (.62 + .8 * tex)[..., None]; 
        if day: c = c + hexc('ffc25a') * (np.exp(-(sd / .85) ** 2) * (.55 - .13 * i) * (.5 + tex))[..., None]
        s = mix(s, c, m.ravel().reshape(H, W))
    if day: s = bokeh(s, 260, [hexc('ffdf8a'), hexc('d8e07a'), hexc('ffb95a'), hexc('fff2c8')], 4, -.02, .55, (4, 17), .22)
    else: s = bokeh(s, 26, [hexc('ffc46a'), hexc('ff9a5a'), hexc('9ac8ff')], 6, .02, .22, (4, 10), .5); g = np.random.default_rng(2); st = np.zeros((H, W, 3), np.float32); ys = (g.random(500) * H * .33).astype(int); st[ys, (g.random(500) * W).astype(int)] = g.random((500, 1)) ** 3 * 1.4; s = s + cv2.GaussianBlur(st, (0, 0), .7) * (el > .42)[..., None]
    gc = hexc('5a4028') if day else hexc('10141e'); s = mix(s, gc * (.7 + .6 * N(6, 1))[..., None], ss(-.02, -.12, el)); return np.clip(cv2.GaussianBlur(s.astype(np.float32), (0, 0), 1.0), 0, 1)
for d, n in ((1, 'skyD'), (0, 'skyN')): np.save(f'{CACHE}/{n}.npy', (make(d)[::-1] * 255).astype(np.uint8))
