"""The 'journey map' world: deep blue night, soft aurora, drifting light, a perspective floor with a glowing road."""
import math, random
import skia
from core import C, paint, clamp, CYAN, VIOLET, AMBER, TEAL, BLUE

rng = random.Random(11)
BOKEH = [(rng.random(), rng.random(), rng.uniform(2, 9), rng.uniform(0.02, 0.12), rng.random() * 6.28, rng.choice([CYAN, VIOLET, AMBER, '#ffffff', BLUE]))
         for _ in range(70)]
STARS = [(rng.random(), rng.random() * 0.7, rng.uniform(0.5, 1.8), rng.random() * 6.28) for _ in range(200)]

def background(cv, t, W, H, warm=0.0, floor=True, road=1.0, energy=0.0):
    """warm 0..1 slowly adds dawn colour over the film; energy 0..1 brightens the aurora for lively parts."""
    top = '#040818'; mid = '#0a1338'; bot = '#141c4e'
    p = skia.Paint()
    p.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, H)], [C(top), C(mid), C(bot)], [0, 0.55, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), p)
    if warm > 0:  # a low warm glow on the horizon, growing as the story moves on
        q = skia.Paint()
        q.setShader(skia.GradientShader.MakeRadial(skia.Point(W * 0.5, H * 0.78), W * 0.7, [C(AMBER, 0.22 * warm), C('#ff6a6a', 0.08 * warm), C('#000000', 0)]))
        cv.drawRect(skia.Rect.MakeWH(W, H), q)
    # stars
    for (x, y, r, ph) in STARS:
        tw = 0.35 + 0.35 * math.sin(t * 1.3 + ph)
        cv.drawCircle(x * W, y * H, r, paint('#ffffff', 0.25 * tw))
    # aurora ribbons
    for i, (col, yb, amp, sp, ph) in enumerate(((CYAN, 0.26, 0.07, 0.11, 0.0), (VIOLET, 0.34, 0.09, 0.08, 2.0), (BLUE, 0.20, 0.05, 0.14, 4.0))):
        path = skia.Path(); n = 8
        pts = [(W * k / n, H * (yb + amp * math.sin(t * sp + ph + k * 0.9) + 0.03 * math.sin(t * sp * 2.3 + k))) for k in range(n + 1)]
        path.moveTo(*pts[0])
        for k in range(1, n + 1):
            x0, y0 = pts[k - 1]; x1, y1 = pts[k]; path.quadTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
        a = (0.10 + 0.08 * energy) * (0.8 + 0.2 * math.sin(t * 0.4 + i))
        cv.drawPath(path, paint(col, a, stroke=H * 0.09, blur=H * 0.06))
        cv.drawPath(path, paint(col, a * 0.8, stroke=H * 0.012, blur=H * 0.01))
    # drifting bokeh
    for (x, y, r, a, ph, col) in BOKEH:
        xx = (x * W + t * 8 * (0.5 + r / 9)) % (W + 40) - 20
        yy = y * H + 12 * math.sin(t * 0.3 + ph)
        cv.drawCircle(xx, yy, r * (W / 1920), paint(col, a * (0.7 + 0.3 * math.sin(t + ph)), blur=r * 0.8))
    if floor:
        hz = H * 0.74
        # perspective grid
        g = paint(CYAN, 0.07, stroke=1.2)
        vx = W / 2
        for k in range(-14, 15):
            cv.drawLine(vx + k * W * 0.012, hz, vx + k * W * 0.16, H + 40, g)
        for k in range(1, 9):
            z = (k + (t * 0.35) % 1) / 9
            y = hz + (H - hz) * z ** 2.2
            cv.drawLine(0, y, W, y, paint(CYAN, 0.05 + 0.06 * z, stroke=1.2))
        q = skia.Paint()
        q.setShader(skia.GradientShader.MakeLinear([skia.Point(0, hz - 30), skia.Point(0, hz + 40)], [C('#000000', 0), C(CYAN, 0.10), C('#000000', 0)]))
        cv.drawRect(skia.Rect.MakeXYWH(0, hz - 30, W, 70), q)
        if road > 0:  # the journey road: a glowing curve from the horizon to the viewer
            path = skia.Path(); path.moveTo(vx + W * 0.02, hz)
            path.cubicTo(vx - W * 0.10, hz + (H - hz) * 0.35, vx + W * 0.22, hz + (H - hz) * 0.6, vx - W * 0.05, H + 30)
            cv.drawPath(path, paint(AMBER, 0.20 * road, stroke=W * 0.03, blur=W * 0.02))
            cv.drawPath(path, paint(AMBER, 0.55 * road, stroke=W * 0.004))
            # light pulses running down the road
            meas = skia.PathMeasure(path, False); L = meas.getLength()
            for j in range(4):
                d = ((t * 0.12 + j / 4) % 1) * L
                pos, _ = meas.getPosTan(d)
                cv.drawCircle(pos.x(), pos.y(), 6 + 10 * (d / L), paint('#ffffff', 0.55 * road, blur=8))

def vignette(cv, W, H, a=0.55):
    q = skia.Paint()
    q.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H / 2), max(W, H) * 0.75, [C('#000000', 0), C('#000000', 0), C('#000000', a)], [0, 0.6, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), q)
