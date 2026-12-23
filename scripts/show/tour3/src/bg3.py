"""Version 3 backdrops: one bright painted 3D scene per part, drifting slowly, softened in the middle so words and cards read."""
import functools, math
import skia
from core import C, paint, clamp, img

ART = '/home/user/work/v3/art'

@functools.lru_cache(None)
def art(name):
    return img(f'{ART}/{name}.jpg')

def backdrop(cv, t, W, H, name, t0=0.0, a=1.0, haze=0.38, drift=1.0):
    """Cover the frame with the painting, a slow push and pan, then a soft white haze in the middle."""
    if a <= 0.003: return
    try: im = art(name)
    except Exception:
        p = skia.Paint(); p.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, H)], [C('#dff3ff'), C('#ffffff')]))
        cv.drawRect(skia.Rect.MakeWH(W, H), p); return
    iw, ih = im.width(), im.height()
    sc = max(W / iw, H / ih)
    u = clamp((t - t0) / 18.0)
    z = 1.04 + 0.06 * u * drift
    vw, vh = W / (sc * z), H / (sc * z)
    cx = iw / 2 + (iw - vw) * 0.18 * math.sin(0.9 + u * 1.2) * drift; cy = ih / 2 + (ih - vh) * 0.15 * math.cos(u * 1.4) * drift
    src = skia.Rect.MakeXYWH(min(max(0, cx - vw / 2), iw - vw), min(max(0, cy - vh / 2), ih - vh), vw, vh)
    p = skia.Paint(AntiAlias=True); p.setAlphaf(clamp(a))
    cv.drawImageRect(im, src, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), p)
    if haze > 0:
        q = skia.Paint()
        q.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H * 0.5), max(W, H) * 0.62,
                    [C('#ffffff', haze * a), C('#ffffff', haze * 0.75 * a), C('#ffffff', 0.0)], [0, 0.55, 1]))
        cv.drawRect(skia.Rect.MakeWH(W, H), q)

def vignette(cv, W, H, a=0.18):
    q = skia.Paint()
    q.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H / 2), max(W, H) * 0.78, [C('#0b1a3a', 0), C('#0b1a3a', 0), C('#0b1a3a', a)], [0, 0.65, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), q)

# ---- background options for the owner to choose from ----
def bg_paper(cv, t, W, H):
    """The website's day look: warm paper white, soft colour glows, a fine dotted grid."""
    cv.drawRect(skia.Rect.MakeWH(W, H), paint('#f7f9fd'))
    for (x, y, r, c) in ((0.15, 0.2, 0.45, '#cfe8ff'), (0.85, 0.15, 0.4, '#ffe3cc'), (0.7, 0.9, 0.5, '#d9fbf4'), (0.1, 0.95, 0.35, '#e9e2ff')):
        q = skia.Paint(); q.setShader(skia.GradientShader.MakeRadial(skia.Point(W * x + 30 * math.sin(t * 0.2), H * y), max(W, H) * r, [C(c, 0.95), C(c, 0)]))
        cv.drawRect(skia.Rect.MakeWH(W, H), q)
    d = paint('#9fb0d0', 0.35)
    for gx in range(0, W + 1, 36):
        for gy in range(0, H + 1, 36): cv.drawCircle(gx, gy, 1.3, d)

def bg_studio(cv, t, W, H):
    """A warm studio: sky-to-peach gradient with big glossy floating shapes drifting slowly."""
    p = skia.Paint(); p.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(W, H)], [C('#bfe6ff'), C('#e8f4ff'), C('#ffe6d2')], [0, 0.5, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), p)
    shapes = [(0.08, 0.22, 0.09, '#2fb8c9'), (0.92, 0.18, 0.07, '#ff9a4a'), (0.86, 0.82, 0.12, '#7c6cf0'), (0.12, 0.85, 0.06, '#ffc24a'), (0.55, 0.06, 0.04, '#38d39f')]
    for i, (x, y, r, c) in enumerate(shapes):
        cx = W * x + 20 * math.sin(t * 0.4 + i); cy = H * y + 16 * math.cos(t * 0.35 + i); rr = max(W, H) * r
        cv.drawCircle(cx + rr * 0.1, cy + rr * 0.35, rr, paint('#1b2a55', 0.12, blur=rr * 0.3))
        g = skia.Paint(AntiAlias=True); g.setShader(skia.GradientShader.MakeRadial(skia.Point(cx - rr * 0.35, cy - rr * 0.4), rr * 1.4, [C('#ffffff'), C(c), C(c, 1)], [0, 0.45, 1]))
        cv.drawCircle(cx, cy, rr, g)

@functools.lru_cache(None)
def art_soft(name):
    """The painting blurred once (not every frame): the soft-focus background the owner picked."""
    from PIL import Image, ImageFilter
    import numpy as np
    im = Image.open(f'{ART}/{name}.jpg').convert('RGBA').filter(ImageFilter.GaussianBlur(11))
    a = np.ascontiguousarray(np.asarray(im))
    return skia.Image.fromarray(a, colorType=skia.ColorType.kRGBA_8888_ColorType)

def bg_soft(cv, t, W, H, name):
    """The painted scene, softly out of focus, so the front layer reads like a camera's depth of field."""
    global art
    keep = art
    art = lambda n: art_soft(n)
    try: backdrop(cv, t, W, H, name, haze=0.0, drift=0.6)
    finally: art = keep
