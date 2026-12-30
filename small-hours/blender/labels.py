"""Printed things: can art, tins, matchbox, cassette, card, ruler, dial. All drawn here, all invented."""
import os, sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont
FD = os.environ.get('SH_FONTS', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts'))
F = lambda n, s: ImageFont.truetype(f'{FD}/{n}.ttf', s)
def T(d, xy, t, f, fill, **k): d.text(xy, t, font=f, fill=fill, anchor=k.pop('anchor', 'mm'), **k)
def moth(d, x, y, s, c, c2):
    for sx in (1, -1):
        d.polygon([(x, y - .1 * s), (x + sx * .5 * s, y - .75 * s), (x + sx * 1.15 * s, y - .7 * s), (x + sx * .95 * s, y - .1 * s), (x + sx * .3 * s, y + .1 * s)], fill=c); d.polygon([(x, y), (x + sx * .75 * s, y + .05 * s), (x + sx * .7 * s, y + .6 * s), (x + sx * .3 * s, y + .5 * s)], fill=c); d.ellipse([x + sx * .68 * s - .13 * s, y - .5 * s, x + sx * .68 * s + .13 * s, y - .24 * s], fill=c2); d.line([(x, y - .5 * s), (x + sx * .25 * s, y - .95 * s)], fill=c, width=max(1, int(s * .05)))
    d.ellipse([x - .1 * s, y - .5 * s, x + .1 * s, y + .5 * s], fill=c2)
def soda():
    W, H = 1400, 800; im = Image.new('RGB', (W, H), '#1f8d8f'); d = ImageDraw.Draw(im)
    for k in range(2):
        o = k * W // 2; cx = o + 350; d.ellipse([cx - 270, 60, cx + 270, 600], fill='#f6ead0'); d.ellipse([cx - 235, 95, cx + 235, 565], fill='#ef6a44')
        for a in range(0, 360, 20): d.pieslice([cx - 235, 95, cx + 235, 565], a, a + 10, fill='#f4814f')
        T(d, (cx, 330), 'Fizzwick', F('cap', 128), '#fff4dc', stroke_width=10, stroke_fill='#14585c'); T(d, (cx, 440), 'orange & thyme', F('gra', 40), '#fff4dc'); T(d, (cx, 660), 'mildly alarming bubbles', F('gra', 38), '#f6ead0')
        for q in range(9): x = cx + 330 * math.cos(q * 1.9 + k); y = 90 + q * 78; r = 9 + (q * 5) % 14; d.ellipse([x - r, y - r, x + r, y + r], outline='#f6ead0', width=5)
    d.rectangle([0, 720, W, 760], fill='#f6ead0'); d.rectangle([0, 20, W, 44], fill='#f6ead0'); return im
def beans():
    W, H = 1600, 700; im = Image.new('RGB', (W, H), '#e2ab35'); d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 70], fill='#a8321f'); d.rectangle([0, H - 70, W, H], fill='#a8321f')
    for k in range(2):
        cx = 400 + k * 800; d.ellipse([cx - 300, 120, cx + 300, 580], fill='#f7ecd0'); T(d, (cx, 300), 'Beans', F('cap', 190), '#a8321f'); T(d, (cx, 440), 'in a rather good sauce', F('gra', 44), '#5a2a18')
        for q in range(7): x = cx - 210 + q * 70; d.ellipse([x - 26, 490 + 12 * (q % 2), x + 26, 526 + 12 * (q % 2)], fill='#b5562a')
    for x in (0, 800): d.rectangle([x - 40, 90, x + 40, 610], fill='#a8321f')
    return im
def matchbox():
    W, H = 1060, 720; im = Image.new('RGB', (W, H), '#c8402c'); d = ImageDraw.Draw(im); d.rectangle([28, 28, W - 28, H - 28], outline='#f6e3b8', width=10); d.rectangle([48, 48, W - 48, H - 48], outline='#f6e3b8', width=3)
    d.ellipse([W / 2 - 170, 80, W / 2 + 170, 420], fill='#f3bf4a'); moth(d, W / 2, 262, 128, '#f6e3b8', '#8a2418'); T(d, (W / 2, 505), 'Small Hours', F('cap', 128), '#f6e3b8'); T(d, (W / 2, 610), 'safety matches · about forty', F('gra', 44), '#f6e3b8')
    for x in (130, W - 130):
        for y in (130, 260, 390): d.regular_polygon((x, y, 24), 5, fill='#f6e3b8')
    return im
def cassette():
    W, H = 1000, 640; im = Image.new('RGB', (W, H), '#3a3c42'); d = ImageDraw.Draw(im); d.rounded_rectangle([70, 50, W - 70, 440], 24, fill='#f1e4c6'); d.rectangle([70, 180, W - 70, 215], fill='#e0693f'); d.rectangle([70, 215, W - 70, 250], fill='#e8a53e'); d.rectangle([70, 250, W - 70, 285], fill='#2f8f8a')
    T(d, (W / 2, 115), 'for the drive home', F('gra', 66), '#34405e'); T(d, (120, 340), 'A', F('cap', 80), '#34405e'); d.rounded_rectangle([250, 270, 750, 410], 60, fill='#2b2c31'); d.rounded_rectangle([420, 300, 580, 380], 8, fill='#6b5648')
    for x in (335, 665):
        d.ellipse([x - 52, 288, x + 52, 392], fill='#f1e4c6'); d.ellipse([x - 38, 302, x + 38, 378], fill='#17171a')
        for a in range(6): c, s = math.cos(a * math.pi / 3), math.sin(a * math.pi / 3); d.line([(x + 38 * c, 340 + 38 * s), (x + 22 * c, 340 + 22 * s)], fill='#f1e4c6', width=10)
    d.polygon([(230, 640), (270, 500), (730, 500), (770, 640)], fill='#44464d')
    for x, y in ((40, 40), (960, 40), (40, 600), (960, 600), (500, 470)): d.ellipse([x - 16, y - 16, x + 16, y + 16], fill='#8b8d92'); d.line([(x - 10, y), (x + 10, y)], fill='#2b2c31', width=4)
    return im
def card():
    W, H = 630, 880; im = Image.new('RGB', (W, H), '#f8f1df'); d = ImageDraw.Draw(im); R = '#c23a34'
    def heart(x, y, s, up=1): p = [(x + s * 1.05 * 16 * math.sin(t) ** 3 / 16, y - up * s * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in np.linspace(0, 6.283, 50)]; d.polygon(p, fill=R)
    for x, y in ((190, 190), (440, 190), (315, 315), (190, 440), (440, 440), (190, 690), (440, 690)): heart(x, y, 62, 1 if y < 500 else -1)
    T(d, (66, 80), '7', F('cap', 110), R); heart(66, 165, 26); t = Image.new('RGB', (110, 180), '#f8f1df'); td = ImageDraw.Draw(t); T(td, (55, 60), '7', F('cap', 110), R); im.paste(t.rotate(180), (W - 121, H - 200)); d.rectangle([12, 12, W - 12, H - 12], outline='#e2d3b2', width=3); return im
def cardback():
    W, H = 630, 880; im = Image.new('RGB', (W, H), '#f8f1df'); d = ImageDraw.Draw(im); d.rectangle([40, 40, W - 40, H - 40], fill='#2a5a8a')
    for i in range(-20, 40):
        d.line([(i * 40, 40), (i * 40 + 800, 840)], fill='#8fb8d8', width=4); d.line([(i * 40 + 800, 40), (i * 40, 840)], fill='#8fb8d8', width=4)
    d.rectangle([0, 0, W, 40], fill='#f8f1df'); d.rectangle([0, H - 40, W, H], fill='#f8f1df'); d.ellipse([W / 2 - 130, H / 2 - 130, W / 2 + 130, H / 2 + 130], fill='#f8f1df'); moth(d, W / 2, H / 2 + 10, 90, '#2a5a8a', '#f8f1df'); return im
def ruler():
    W, H = 1800, 320; im = Image.new('RGB', (W, H), '#e0b264'); d = ImageDraw.Draw(im); a = np.array(im).astype(float); a *= (1 + .07 * np.sin(np.linspace(0, 60, H) + np.sin(np.linspace(0, 9, W))[:, None] * 2).T[..., None]); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for k in range(0, 161): x = 60 + k * 10.5; l = 110 if k % 10 == 0 else 80 if k % 5 == 0 else 48; d.line([(x, 0), (x, l)], fill='#3a2416', width=4 if k % 10 == 0 else 3)
    for k in range(0, 17): T(d, (60 + k * 105 + (18 if k == 0 else 0), 165), str(k), F('cap', 62), '#3a2416')
    T(d, (1400, 270), 'property of room 9', F('gra', 40), '#7a3a24'); return im
def dial():
    W = 700; im = Image.new('RGB', (W, W), '#f4e9cf'); d = ImageDraw.Draw(im); c = W / 2; d.ellipse([20, 20, W - 20, W - 20], outline='#8a6a3a', width=8)
    for k in range(60): a = k * math.pi / 30; r0 = 290 if k % 5 else 268; d.line([(c + r0 * math.sin(a), c - r0 * math.cos(a)), (c + 312 * math.sin(a), c - 312 * math.cos(a))], fill='#3a2c22', width=4 if k % 5 else 10)
    for h in range(1, 13): a = h * math.pi / 6; T(d, (c + 222 * math.sin(a), c - 222 * math.cos(a)), str(h), F('cap', 74), '#33261e')
    T(d, (c, c - 105), 'Dawdle', F('cap', 46), '#a8432c'); T(d, (c, c + 110), 'more or less', F('gra', 28), '#6a5a48'); return im
def crayon():
    W, H = 600, 300; im = Image.new('RGB', (W, H), '#e8743a'); d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 24], fill='#2a1c18'); d.rectangle([0, H - 24, W, H], fill='#2a1c18')
    for x in (150, 450): d.ellipse([x - 135, 80, x + 135, 220], fill='#2a1c18'); T(d, (x, 148), 'tangerine', F('gra', 46), '#f4a264')
    return im
def battery():
    W, H = 600, 500; im = Image.new('RGB', (W, H), '#24262c'); d = ImageDraw.Draw(im); d.rectangle([0, 0, W, 130], fill='#d9873a'); T(d, (150, 300), 'EVERSO', F('cap', 62), '#f0e6d0'); T(d, (450, 300), 'EVERSO', F('cap', 62), '#f0e6d0'); T(d, (150, 360), 'nearly flat', F('gra', 32), '#f0e6d0'); T(d, (450, 360), 'nearly flat', F('gra', 32), '#f0e6d0'); T(d, (300, 70), '+', F('cap', 90), '#24262c'); return im
def cap(i):
    W = 300; bg, fg = [('#d8432c', '#fbeed0'), ('#2a6aa0', '#fbeed0'), ('#e8b23a', '#5a2a18'), ('#3a8a5a', '#fbeed0'), ('#f0e4c8', '#a8321f')][i % 5]; im = Image.new('RGB', (W, W), bg); d = ImageDraw.Draw(im); d.ellipse([26, 26, 274, 274], outline=fg, width=9)
    if i % 5 in (0, 3): d.regular_polygon((150, 150, 84), 5, fill=fg)
    elif i % 5 == 1: moth(d, 150, 158, 72, fg, bg)
    else: T(d, (150, 150), ('Hop', 'Oh')[i % 2], F('cap', 92), fg)
    return im
_c = {}
def get(name, *a):
    k = (name,) + a
    if k not in _c: _c[k] = np.array(globals()[name](*a).convert('RGB')).astype(np.float32) / 255
    return _c[k]
def sample(im, u, v):
    """u right, v up, both 0..1; bilinear."""
    H, W = im.shape[:2]; x = np.clip(u, 0, 1) * (W - 1); y = (1 - np.clip(v, 0, 1)) * (H - 1); x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1); fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    return (im[y0, x0] * (1 - fx) + im[y0, x1] * fx) * (1 - fy) + (im[y1, x0] * (1 - fx) + im[y1, x1] * fx) * fy
if __name__ == '__main__':
    ims = [Image.fromarray((get(n, *a) * 255).astype(np.uint8)).resize((360, 240)) for n, a in (('soda', ()), ('beans', ()), ('matchbox', ()), ('cassette', ()), ('card', ()), ('cardback', ()), ('ruler', ()), ('dial', ()), ('crayon', ()), ('battery', ()), ('cap', (1,)), ('cap', (2,)))]
    S = Image.new('RGB', (1440, 720)); [S.paste(m, (i % 4 * 360, i // 4 * 240)) for i, m in enumerate(ims)]; S.save(sys.argv[1] if len(sys.argv) > 1 else 'labels.jpg')
