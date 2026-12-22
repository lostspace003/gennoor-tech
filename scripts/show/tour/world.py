"""The sky: night to sunrise across the film, stars, a rising sun, hills, drifting light."""
import math, random
import skia
from kit import *
import timeline as T

KEYS = [(0.0, '#050a1f', '#111a42'), (0.16, '#0a1233', '#1d2a63'), (0.35, '#141b4a', '#3a3f8a'), (0.55, '#231e5a', '#6a4a9a'),
        (0.72, '#30205f', '#a4527c'), (0.88, '#3a2466', '#c8637a'), (1.0, '#40276a', '#dc7466')]

def sky_cols(d):
    for (a, t1, b1), (b, t2, b2) in zip(KEYS, KEYS[1:]):
        if d <= b:
            k = (d - a) / (b - a); return mix(t1, t2, k), mix(b1, b2, k)
    return KEYS[-1][1], KEYS[-1][2]

rng = random.Random(7)
STARS = [(rng.uniform(0, W), rng.uniform(0, H * 0.78), rng.uniform(0.6, 2.2), rng.uniform(0, 6.28), rng.uniform(0.4, 1.0)) for _ in range(240)]
DUST = [(rng.uniform(0, W), rng.uniform(0, H), rng.uniform(1, 3), rng.uniform(0.05, 0.25), rng.uniform(0, 6.28)) for _ in range(60)]

def dawn(t):
    return clamp(t / T.TL['total']) ** 1.1

def hills(cv, y0, amp, col, a, seed, speed, t):
    r = random.Random(seed); ph = [r.uniform(0, 6.28) for _ in range(4)]; fr = [r.uniform(0.002, 0.006) for _ in range(4)]
    path = skia.Path(); path.moveTo(0, H)
    for x in range(0, W + 40, 40):
        y = y0 + sum(math.sin(x * f + p + t * speed) * amp / (i + 1) for i, (f, p) in enumerate(zip(fr, ph)))
        path.lineTo(x, y)
    path.lineTo(W, H); path.close(); cv.drawPath(path, paint(col, a))

def background(cv, t, override=None):
    d = dawn(t) if override is None else override
    top, bot = sky_cols(d)
    shader = skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, H)], [C(top).toColor(), C(bot).toColor()])
    p = skia.Paint(Shader=shader); cv.drawRect(skia.Rect.MakeWH(W, H), p)
    # stars
    sa = clamp(1 - d * 1.25)
    if sa > 0:
        for (x, y, r, ph, b) in STARS:
            tw = 0.55 + 0.45 * math.sin(t * 1.3 + ph)
            circle(cv, x, y, r, '#ffffff', sa * b * tw * (1 - y / H * 0.6))
    # sun
    sy = 1380 - 470 * d; sx = 1180
    glow(cv, sx, sy, 520 + 200 * d, '#ff9a5c', 0.10 + 0.28 * d)
    glow(cv, sx, sy, 260, '#ffd27a', 0.10 + 0.35 * d)
    circle(cv, sx, sy, 150, mix('#ff8a4c', '#ffd884', d), clamp(0.15 + d))
    # hills
    hills(cv, 930, 26, mix('#0a1030', '#3a2150', d), 0.85, 3, 0.02, t)
    hills(cv, 985, 18, mix('#060a22', '#2a173c', d), 0.95, 5, 0.03, t)
    # drifting light
    for (x, y, r, a, ph) in DUST:
        yy = (y - t * 12 * (r / 2)) % H; xx = x + math.sin(t * 0.3 + ph) * 20
        circle(cv, xx, yy, r, '#ffe7c2', a * (0.4 + 0.6 * d))

def vignette(cv):
    shader = skia.GradientShader.MakeRadial(skia.Point(W / 2, H / 2), W * 0.75, [skia.Color4f(0, 0, 0, 0).toColor(), skia.Color4f(0, 0, 0, 0.45).toColor()], [0.55, 1.0])
    cv.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=shader))
