"""Draws every frame of "The Last Approval" (vertical 1080x1920, 30 fps) in code with skia, and writes the picture.
  python render.py timeline.json out.mp4 [--frames a:b] [--stills t1,t2,...] [--jobs 4]
Everything is drawn here: no picture, font or clip from anyone else (the fonts are Inter and DejaVu, both open).
"""
import json, math, os, sys, subprocess, random
import numpy as np
import skia

W, H, FPS = 1080, 1920, 30
HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, '..', '..', '..', 'public', 'logos', 'gennoor-tech-logo-stacked-dark_1120x880_presentation.png')

CYAN = (95, 212, 255); RED = (255, 64, 56); AMBER = (255, 176, 72); WHITE = (235, 242, 250); NAVY = (6, 10, 22)
TF = {k: skia.Typeface(n, s) for k, (n, s) in {
    'bold': ('Inter', skia.FontStyle.Bold()), 'semi': ('Inter', skia.FontStyle(600, 5, skia.FontStyle.kUpright_Slant)),
    'reg': ('Inter', skia.FontStyle.Normal()), 'black': ('Inter Display', skia.FontStyle(900, 5, skia.FontStyle.kUpright_Slant)),
    'mono': ('DejaVu Sans Mono', skia.FontStyle.Normal()), 'monob': ('DejaVu Sans Mono', skia.FontStyle.Bold())}.items()}


def C(rgb, a=1.0):
    return skia.Color(int(rgb[0]), int(rgb[1]), int(rgb[2]), int(max(0, min(1, a)) * 255))


def P(rgb=WHITE, a=1.0, stroke=0, blur=0, add=False, aa=True):
    p = skia.Paint(Color=C(rgb, a), AntiAlias=aa)
    if stroke:
        p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(stroke); p.setStrokeCap(skia.Paint.kRound_Cap)
    if blur:
        p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if add:
        p.setBlendMode(skia.BlendMode.kPlus)
    return p


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease(x):
    x = clamp(x); return x * x * (3 - 2 * x)


def eio(x):
    x = clamp(x); return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def lerp(a, b, u):
    return a + (b - a) * u


def mix(c1, c2, u):
    return tuple(lerp(a, b, u) for a, b in zip(c1, c2))


def text(c, s, x, y, size, rgb=WHITE, a=1.0, face='bold', align='c', spacing=0.0, glow=0, add=False):
    f = skia.Font(TF[face], size)
    if spacing:
        # letter spacing: draw glyph by glyph
        widths = [f.measureText(ch) + spacing for ch in s]
        tot = sum(widths) - spacing
        x0 = x - tot / 2 if align == 'c' else (x - tot if align == 'r' else x)
        for ch, w in zip(s, widths):
            if glow:
                c.drawString(ch, x0, y, f, P(rgb, a * 0.8, blur=glow, add=True))
            c.drawString(ch, x0, y, f, P(rgb, a, add=add)); x0 += w
        return tot
    w = f.measureText(s)
    x0 = x - w / 2 if align == 'c' else (x - w if align == 'r' else x)
    if glow:
        c.drawString(s, x0, y, f, P(rgb, a * 0.8, blur=glow, add=True))
    c.drawString(s, x0, y, f, P(rgb, a, add=add))
    return w


def wrap(s, size, maxw, face='semi'):
    f = skia.Font(TF[face], size); out, cur = [], ''
    for w in s.split():
        t = (cur + ' ' + w).strip()
        if f.measureText(t) > maxw and cur:
            out.append(cur); cur = w
        else:
            cur = t
    if cur:
        out.append(cur)
    return out


# ---------------------------------------------------------------- textures made once
def value_noise(h, w, scales, seed):
    rng = np.random.default_rng(seed); acc = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    from PIL import Image
    for s in scales:
        g = rng.random((max(2, h // s), max(2, w // s))).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        acc += amp * np.asarray(im, np.float32) / 255; tot += amp; amp *= 0.55
    return acc / tot


def img_from_rgba(a):
    a = np.ascontiguousarray(a.astype(np.uint8))
    return skia.Image.fromarray(a, colorType=skia.kRGBA_8888_ColorType)


def make_nebula(seed=7, h=2600, w=1500):
    n1 = value_noise(h, w, [400, 200, 100, 50, 25], seed)
    n2 = value_noise(h, w, [500, 250, 120, 60, 30], seed + 1)
    n3 = value_noise(h, w, [300, 150, 70, 35, 16], seed + 2)
    d1 = np.clip((n1 - 0.45) * 3.2, 0, 1) ** 1.6
    d2 = np.clip((n2 - 0.5) * 3.0, 0, 1) ** 1.8
    dust = np.clip((n3 - 0.55) * 4, 0, 1)
    base = np.array(NAVY, np.float32)
    teal = np.array([20, 110, 140], np.float32); purple = np.array([90, 40, 120], np.float32); rose = np.array([160, 60, 90], np.float32)
    img = base + d1[..., None] * teal * 0.9 + d2[..., None] * purple * 0.9 + (d1 * d2)[..., None] * rose * 0.8
    img *= (1 - 0.6 * dust[..., None])
    rgba = np.concatenate([np.clip(img, 0, 255), np.full((h, w, 1), 255, np.float32)], -1)
    return img_from_rgba(rgba)


def make_frost(seed=11, h=1600, w=900):
    n = value_noise(h, w, [160, 60, 24, 10, 4], seed)
    a = np.clip((n - 0.3) * 1.8, 0, 1)
    rgba = np.zeros((h, w, 4), np.float32); rgba[..., :3] = 210; rgba[..., 3] = a * 255
    return img_from_rgba(rgba)


def make_grain(seed=3, n=6):
    rng = np.random.default_rng(seed); out = []
    for _ in range(n):
        g = rng.normal(128, 40, (H // 2, W // 2)).clip(0, 255)
        rgba = np.stack([g, g, g, np.full_like(g, 255)], -1)
        out.append(img_from_rgba(rgba))
    return out


rng0 = random.Random(5)
STARS = [(rng0.random() * 1.6 - 0.3, rng0.random() * 1.4 - 0.2, rng0.choice([0.25, 0.5, 1.0]), rng0.random() * 6.28,
          rng0.random()) for _ in range(900)]

OBJ_PTS = []
_r = random.Random(21)
for i in range(96):
    a = i / 96 * math.tau
    OBJ_PTS.append((a, 1 + 0.10 * math.sin(3 * a + 1) + 0.07 * math.sin(7 * a + 2) + 0.04 * (_r.random() - 0.5)))

# ---------------------------------------------------------------- pieces


def starfield(c, t, drift=(0, 1), speed=1.0, dens=1.0, warm=0.0, zoom=1.0):
    for i, (x, y, layer, ph, b) in enumerate(STARS):
        if i > len(STARS) * dens:
            break
        px = ((x + drift[0] * t * 0.004 * layer * speed) % 1.6 - 0.3)
        py = ((y + drift[1] * t * 0.004 * layer * speed) % 1.4 - 0.2)
        sx = W / 2 + (px * W - W / 2) * zoom; sy = H / 2 + (py * H - H / 2) * zoom
        if not (-20 < sx < W + 20 and -20 < sy < H + 20):
            continue
        tw = 0.65 + 0.35 * math.sin(t * (1.5 + b * 2) + ph)
        r = (0.8 + 1.6 * layer) * (0.6 + b * 0.6)
        col = mix((200, 225, 255), (255, 220, 190), warm if b > 0.6 else 0)
        c.drawCircle(sx, sy, r, P(col, 0.55 * tw + 0.2 * layer))
        if layer == 1.0 and b > 0.85:
            c.drawCircle(sx, sy, r * 4, P(col, 0.18 * tw, blur=r * 3, add=True))


def nebula(c, t, neb, ox=0, oy=0, scale=1.0, a=1.0):
    c.save()
    c.translate(W / 2 + ox, H / 2 + oy); c.scale(scale, scale)
    c.drawImageRect(neb, skia.Rect.MakeXYWH(-neb.width() / 2, -neb.height() / 2 - t * 4, neb.width(), neb.height()),
                    skia.SamplingOptions(skia.FilterMode.kLinear), P(WHITE, a))
    c.restore()


def wash(c, rgb, a):
    c.drawRect(skia.Rect.MakeWH(W, H), P(rgb, a))


def radial(c, cx, cy, r, rgb, a, add=True):
    sh = skia.GradientShader.MakeRadial((cx, cy), r, [C(rgb, a), C(rgb, 0)])
    p = skia.Paint(Shader=sh)
    if add:
        p.setBlendMode(skia.BlendMode.kPlus)
    c.drawCircle(cx, cy, r, p)


def lin_paint(p0, p1, cols, pos=None):
    return skia.Paint(Shader=skia.GradientShader.MakeLinear([p0, p1], cols, pos), AntiAlias=True)


def ellipse_pts(cx, cy, rx, ry, a0, a1, n=64):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cy + ry * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def path_of(pts, close=False):
    p = skia.Path(); p.moveTo(*pts[0])
    for q in pts[1:]:
        p.lineTo(*q)
    if close:
        p.close()
    return p


def ship(c, cx, cy, s, t, rot=0.0, engine=1.0, lamp=0.0, lit=CYAN):
    """The Long Patience, bow up. s = pixels per unit (the ship is about 10 units long)."""
    c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(s, s)
    # engine plume (behind)
    fl = engine * (0.85 + 0.15 * math.sin(t * 31) * math.sin(t * 13.7))
    if engine > 0.01:
        sh = skia.GradientShader.MakeLinear([(0, 4.6), (0, 4.6 + 6 * fl)], [C((190, 230, 255), 0.95 * fl), C((80, 140, 255), 0.4 * fl), C((40, 60, 200), 0)], [0, 0.3, 1])
        pl = skia.Path(); pl.moveTo(-0.32, 4.55); pl.lineTo(0.32, 4.55); pl.lineTo(0.9 * fl, 4.6 + 6 * fl); pl.lineTo(-0.9 * fl, 4.6 + 6 * fl); pl.close()
        pp = skia.Paint(Shader=sh, AntiAlias=True); pp.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 0.12)); pp.setBlendMode(skia.BlendMode.kPlus)
        c.drawPath(pl, pp)
        c.drawCircle(0, 4.7, 0.9 * fl, P((140, 200, 255), 0.55 * fl, blur=0.5, add=True))
    hull_dark = (24, 30, 42); hull_mid = (62, 74, 92); rim = mix((150, 170, 195), lit, 0.35)
    rings = [-2.6, -0.4, 1.8]
    # back halves of rings
    for k, ry in enumerate(rings):
        rx, rz = 2.25, 0.55
        c.drawPath(path_of(ellipse_pts(0, ry, rx, rz, math.pi, math.tau)), P(hull_mid, 1, stroke=0.26))
        c.drawPath(path_of(ellipse_pts(0, ry, rx, rz, math.pi, math.tau)), P(rim, 0.25, stroke=0.05))
        for sgn in (-1, 1):
            c.drawLine(0, ry, sgn * rx * 0.97, ry - 0.06, P(hull_mid, 1, stroke=0.06))
    # spine
    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(-0.24, -4.3, 0.24, 4.2), 0.12, 0.12),
                lin_paint((-0.24, 0), (0.24, 0), [C(hull_dark), C(hull_mid), C(rim)], [0, 0.55, 1]))
    # bow
    bow = skia.Path(); bow.moveTo(-0.24, -4.25); bow.cubicTo(-0.24, -4.9, -0.08, -5.25, 0, -5.3); bow.cubicTo(0.08, -5.25, 0.24, -4.9, 0.24, -4.25); bow.close()
    c.drawPath(bow, lin_paint((-0.24, 0), (0.24, 0), [C(hull_dark), C(hull_mid), C(rim)], [0, 0.55, 1]))
    c.drawCircle(0, -5.0, 0.07, P((180, 230, 255), 0.9))
    # modules along spine
    for y0 in (-3.7, -1.6, 0.6, 2.7):
        for j in range(3):
            yy = y0 + j * 0.28
            c.drawRect(skia.Rect.MakeLTRB(-0.42, yy, 0.42, yy + 0.22), lin_paint((-0.42, 0), (0.42, 0), [C(hull_dark), C(hull_mid), C(rim)], [0, 0.6, 1]))
            c.drawLine(-0.4, yy + 0.11, 0.4, yy + 0.11, P((10, 14, 20), 0.7, stroke=0.015))
    # engine section
    eng = skia.Path(); eng.moveTo(-0.3, 3.9); eng.lineTo(0.3, 3.9); eng.lineTo(0.55, 4.6); eng.lineTo(-0.55, 4.6); eng.close()
    c.drawPath(eng, lin_paint((-0.55, 0), (0.55, 0), [C(hull_dark), C(hull_mid), C(rim)], [0, 0.6, 1]))
    c.drawRect(skia.Rect.MakeLTRB(-0.62, 3.6, 0.62, 3.9), lin_paint((-0.62, 0), (0.62, 0), [C(hull_dark), C(hull_mid), C(rim)], [0, 0.6, 1]))
    # front halves of rings, with windows turning
    for k, ry in enumerate(rings):
        rx, rz = 2.25, 0.55
        c.drawPath(path_of(ellipse_pts(0, ry, rx, rz, 0, math.pi)), P(hull_mid, 1, stroke=0.3))
        c.drawPath(path_of(ellipse_pts(0, ry + 0.06, rx, rz, 0.15, math.pi - 0.15)), P(rim, 0.55, stroke=0.05))
        for i in range(36):
            a = i / 36 * math.tau + t * 0.12 * (1 if k % 2 == 0 else -1)
            if math.sin(a) <= 0.05:
                continue
            wx, wy = rx * math.cos(a), ry + rz * math.sin(a)
            on = 0.5 + 0.5 * math.sin(i * 12.9898 + k)
            c.drawCircle(wx, wy, 0.035, P((255, 214, 150) if on > 0.4 else (120, 200, 255), 0.85 * math.sin(a)))
        for sgn in (-1, 1):
            blink = 1.0 if (t * 0.8 + k * 0.3) % 1.0 < 0.12 else 0.0
            col = RED if sgn < 0 else (90, 255, 140)
            c.drawCircle(sgn * rx, ry, 0.05, P(col, 0.5 + 0.5 * blink))
            if blink:
                c.drawCircle(sgn * rx, ry, 0.3, P(col, 0.45, blur=0.15, add=True))
    if lamp > 0:
        c.drawCircle(0, -5.0, 0.6, P(AMBER, 0.6 * lamp, blur=0.3, add=True))
    c.restore()


def lamp_pattern(t):
    """A person with a hand lamp: three quick flashes, a pause, again (uneven, by hand)."""
    ph = t % 2.6
    for k, st in enumerate((0.0, 0.42, 0.86)):
        if st <= ph < st + 0.2 + 0.03 * k:
            return 1.0
    return 0.0


def obj(c, cx, cy, R, t, reveal=0.0, lamp=0.25, rot=0.0, rim=(140, 120, 200)):
    c.save(); c.translate(cx, cy); c.rotate(rot + t * 0.6)
    pts = [(R * r * math.cos(a), R * r * 0.82 * math.sin(a)) for a, r in OBJ_PTS]
    shape = path_of(pts, True)
    c.drawPath(shape, P(rim, 0.35, blur=R * 0.06, add=True))
    c.drawPath(shape, lin_paint((-R, -R), (R, R), [C((26, 24, 34)), C((9, 9, 13)), C((4, 4, 6))], [0, 0.5, 1]))
    c.drawPath(shape, P(rim, 0.55, stroke=max(1.5, R * 0.012)))
    c.save(); c.clipPath(shape, doAntiAlias=True)
    if reveal > 0:
        # it is a hull: plate seams and rows of dark windows come out of the shadow
        for i in range(-8, 9):
            y = i * R * 0.11
            c.drawLine(-R * 1.2, y, R * 1.2, y + R * 0.05, P((120, 130, 160), 0.35 * reveal, stroke=max(1, R * 0.006)))
        for i in range(-6, 7):
            x = i * R * 0.17
            c.drawLine(x, -R, x + R * 0.04, R, P((120, 130, 160), 0.2 * reveal, stroke=max(1, R * 0.005)))
        for row in range(-3, 4):
            for col in range(-7, 8):
                x, y = col * R * 0.12, row * R * 0.16 + R * 0.05
                c.drawRect(skia.Rect.MakeXYWH(x, y, R * 0.05, R * 0.03), P((70, 80, 100), 0.6 * reveal))
        c.drawCircle(R * 0.55, R * 0.18, R * 0.3, P((150, 140, 210), 0.25 * reveal, blur=R * 0.15, add=True))
    c.restore()
    lx, ly = R * 0.16, -R * 0.11
    on = lamp_pattern(t)
    if lamp > 0:
        lvl = lamp * (0.15 + 0.85 * on)
        c.drawCircle(lx, ly, max(2.0, R * 0.018), P((255, 236, 200), lvl))
        c.drawCircle(lx, ly, max(8.0, R * 0.12), P(AMBER, 0.55 * lvl, blur=max(4.0, R * 0.05), add=True))
    c.restore()


def wren_eye(c, cx, cy, s, t, amp, mood=CYAN, open_=1.0):
    """Wren: rings of light that breathe with its voice."""
    c.save(); c.translate(cx, cy); c.scale(s, s)
    radial(c, 0, 0, 520, mood, 0.16 + 0.25 * amp)
    for k, (r, w, n, sp, al) in enumerate([(390, 3, 1, 0.0, 0.25), (340, 10, 6, 0.15, 0.5), (285, 4, 24, -0.3, 0.6),
                                            (230, 14, 3, 0.45, 0.7), (175, 3, 40, -0.8, 0.55)]):
        r *= open_
        if n == 1:
            c.drawCircle(0, 0, r, P(mood, al, stroke=w)); continue
        seg = 360 / n
        for i in range(n):
            st = i * seg + t * sp * 60 * (1 + 0.6 * amp)
            sweep = seg * (0.55 if n < 10 else 0.4)
            ov = skia.Rect.MakeLTRB(-r, -r, r, r)
            c.drawArc(ov, st, sweep, False, P(mood, al, stroke=w))
            if k == 3:
                c.drawArc(ov, st, sweep, False, P(mood, al * 0.6, stroke=w * 2.5, blur=12, add=True))
    core = (70 + 55 * amp) * open_
    radial(c, 0, 0, core * 2.6, mood, 0.55 + 0.4 * amp)
    c.drawCircle(0, 0, core, P(mix(mood, WHITE, 0.55), 0.95))
    c.drawCircle(0, 0, core * 0.55, P(WHITE, 1.0))
    for i in range(18):
        a = i / 18 * math.tau + t * 0.25 + i
        rr = 430 + 30 * math.sin(t * 0.7 + i)
        c.drawCircle(rr * math.cos(a), rr * math.sin(a), 2.5, P(mood, 0.5))
    c.restore()


def bars(c, x, y, w, h, u, rgb, label=None):
    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), h / 2, h / 2), P(rgb, 0.18))
    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, max(h, w * u), h), h / 2, h / 2), P(rgb, 0.9))


def hud_frame(c, rgb, a=0.6, t=0):
    m = 60; L = 70
    for (x, y, dx, dy) in [(m, 250, 1, 1), (W - m, 250, -1, 1), (m, 1310, 1, -1), (W - m, 1310, -1, -1)]:
        c.drawLine(x, y, x + dx * L, y, P(rgb, a, stroke=3)); c.drawLine(x, y, x, y + dy * L, P(rgb, a, stroke=3))


def log_lines(c, x, y, lines, a=0.55, rgb=CYAN, size=22):
    for i, s in enumerate(lines):
        text(c, s, x, y + i * (size * 1.45), size, rgb, a, 'mono', 'l')


def clock(sec):
    sec = max(0, int(sec)); return f'{sec // 3600}:{sec // 60 % 60:02d}:{sec % 60:02d}'


def ecg(c, x0, y0, w, h, t, bpm=52, rgb=(120, 255, 190), a=0.85):
    pts = []
    for i in range(160):
        x = x0 + w * i / 159; ph = ((t - (1 - i / 159) * 2.4) * bpm / 60) % 1.0
        v = 0
        if 0.1 < ph < 0.14: v = -0.25
        elif 0.14 < ph < 0.17: v = 1.0
        elif 0.17 < ph < 0.2: v = -0.45
        elif 0.35 < ph < 0.45: v = 0.18 * math.sin((ph - 0.35) / 0.1 * math.pi)
        pts.append((x, y0 - v * h))
    c.drawPath(path_of(pts), P(rgb, a, stroke=3))
    c.drawPath(path_of(pts), P(rgb, a * 0.5, stroke=8, blur=6, add=True))


# ---------------------------------------------------------------- the cryo bay
def cryo(c, t, camz, sway=0.0, warn=0.0, amber_pod=None):
    f = 900; cx, cy = W / 2 + sway * 40, H * 0.47
    wash(c, (4, 10, 18), 1)
    radial(c, cx, cy, 700, (40, 120, 160), 0.35)
    # floor and ceiling lines
    for i in range(-6, 7):
        x = i * 0.6
        for yv in (1.6, -1.9):
            z0, z1 = 0.6, 60
            c.drawLine(cx + f * x / z0, cy + f * yv / z0, cx + f * x / z1, cy + f * yv / z1, P((60, 140, 170), 0.18, stroke=2))
    for k in range(40):
        z = 2.0 + k * 1.5 - (camz % 1.5)
        d = z
        if d < 0.7:
            continue
        for yv in (1.6, -1.9):
            c.drawLine(cx - f * 3.6 / d, cy + f * yv / d, cx + f * 3.6 / d, cy + f * yv / d, P((60, 140, 170), 0.22 * clamp(6 / d), stroke=2))
    pods = []
    for k in range(36):
        zp = 1.6 + k * 1.5
        d = zp - camz
        if d < 0.55:
            continue
        for side in (-1, 1):
            pods.append((d, side, k))
    pods.sort(key=lambda q: -q[0])
    for d, side, k in pods:
        x = side * 2.4; sc = f / d
        px, py = cx + x * sc, cy + 0.0 * sc
        pw, ph = 0.9 * sc, 2.8 * sc
        fog = clamp(1 - d / 45)
        rect = skia.Rect.MakeXYWH(px - pw / 2, py - ph / 2 - 0.1 * sc, pw, ph)
        rr = skia.RRect.MakeRectXY(rect, pw * 0.45, pw * 0.45)
        c.drawRRect(rr, P((22, 36, 48), fog))
        c.drawRRect(rr, P((110, 200, 230), 0.45 * fog, stroke=max(1, 0.03 * sc)))
        breath = 0.6 + 0.4 * math.sin(t * 0.9 + k * 1.7 + side)
        col = CYAN
        if amber_pod is not None and k == amber_pod[0] and side == amber_pod[1]:
            col = mix(CYAN, AMBER, amber_pod[2])
        if warn > 0:
            col = mix(col, RED, warn * (0.5 + 0.5 * math.sin(t * 6)))
        win = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(px - pw * 0.3, py - ph * 0.38, pw * 0.6, ph * 0.55), pw * 0.28, pw * 0.28)
        c.drawRRect(win, P(col, 0.35 * fog * breath))
        c.drawRRect(win, P(col, 0.5 * fog * breath, blur=max(2, 0.15 * sc), add=True))
        # a sleeper's outline
        c.drawCircle(px, py - ph * 0.27, pw * 0.13, P((8, 20, 28), 0.7 * fog))
        c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(px - pw * 0.18, py - ph * 0.19, pw * 0.36, ph * 0.33), pw * 0.15, pw * 0.15), P((8, 20, 28), 0.6 * fog))
        c.drawCircle(px, py + ph * 0.32, max(1.5, 0.04 * sc), P(col, 0.9 * fog))
    # haze and drifting frost motes
    for i in range(70):
        r = random.Random(i)
        x = (r.random() * W + t * 8 * (r.random() - 0.5) * 6) % W
        y = (r.random() * H - t * 12 * r.random()) % H
        c.drawCircle(x, y, 1 + r.random() * 2.5, P((200, 240, 255), 0.25 * r.random(), blur=1.5))


# ---------------------------------------------------------------- the captain
def face_path(sc, cx, cy):
    """The captain's profile, facing left, lying in the pod (drawn upright in the window)."""
    pts = [(0.30, -0.95), (0.05, -0.98), (-0.18, -0.85), (-0.28, -0.62), (-0.30, -0.42), (-0.36, -0.30), (-0.44, -0.12),
           (-0.34, -0.06), (-0.33, 0.04), (-0.38, 0.10), (-0.33, 0.16), (-0.35, 0.22), (-0.30, 0.30), (-0.22, 0.40),
           (-0.05, 0.43), (0.05, 0.55), (0.12, 0.95), (0.7, 0.95), (0.6, 0.2), (0.62, -0.5)]
    p = skia.Path(); x0, y0 = pts[0]; p.moveTo(cx + x0 * sc, cy + y0 * sc)
    for i in range(1, len(pts) - 1):
        xa, ya = pts[i]; xb, yb = pts[i + 1]
        p.quadTo(cx + xa * sc, cy + ya * sc, cx + (xa + xb) / 2 * sc, cy + (ya + yb) / 2 * sc)
    p.lineTo(cx + pts[-1][0] * sc, cy + pts[-1][1] * sc); p.close()
    return p


def pod_close(c, t, frost, state_col, state_txt, sub_txt, frost_amt=1.0, wake=0.0, hr=48):
    wash(c, (3, 7, 12), 1)
    radial(c, W / 2, 800, 900, mix((30, 90, 120), AMBER, wake * 0.5), 0.3)
    frame = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(190, 420, 700, 860), 240, 240)
    c.drawRRect(frame, lin_paint((190, 0), (890, 0), [C((40, 48, 60)), C((95, 108, 128)), C((30, 36, 46))], [0, 0.45, 1]))
    gr = skia.Rect.MakeXYWH(230, 460, 620, 780)
    glass = skia.RRect.MakeRectXY(gr, 205, 205)
    c.drawRRect(glass, lin_paint((0, 460), (0, 1240), [C(mix((14, 40, 52), AMBER, wake * 0.25)), C((8, 22, 30))]))
    c.save(); c.clipRRect(glass, doAntiAlias=True)
    lit = mix((70, 190, 230), (255, 200, 150), wake)
    fs, fx, fy = 400, 560, 860
    fp = face_path(fs, fx, fy)
    c.drawPath(fp, P((10, 16, 22), 1))
    c.drawPath(fp, P(lit, 0.8, stroke=5))
    c.drawPath(fp, P(lit, 0.45, stroke=18, blur=14, add=True))
    ex, ey = fx - 0.2 * fs + 16, fy - 0.2 * fs
    c.drawLine(ex - 22, ey + 4, ex + 14, ey + 2, P(lit, 0.75, stroke=4))
    if wake > 0.5:
        c.drawCircle(ex - 6, ey + 2, 6 * ease((wake - 0.5) * 2), P(WHITE, 0.9))
    radial(c, 560, 1200, 600, lit, 0.25)
    c.drawImageRect(frost, gr, skia.SamplingOptions(skia.FilterMode.kLinear), P(WHITE, 0.32 * frost_amt))
    c.restore()
    c.drawRRect(glass, P((180, 220, 240), 0.35, stroke=4))
    c.drawPath(path_of(ellipse_pts(380, 680, 80, 190, math.pi * 1.1, math.pi * 1.45, 20)), P(WHITE, 0.22, stroke=10, blur=3))
    plate = skia.Rect.MakeXYWH(220, 250, 640, 150)
    c.drawRRect(skia.RRect.MakeRectXY(plate, 18, 18), P((8, 14, 20), 0.95))
    c.drawRRect(skia.RRect.MakeRectXY(plate, 18, 18), P(state_col, 0.5, stroke=2))
    c.drawCircle(262, 298, 12, P(state_col, 1)); c.drawCircle(262, 298, 30, P(state_col, 0.5, blur=12, add=True))
    text(c, state_txt, 292, 308, 30, WHITE, 0.95, 'monob', 'l')
    text(c, sub_txt, 292, 346, 22, state_col, 0.9, 'mono', 'l')
    ecg(c, 250, 382, 580, 14, t, hr, state_col, 0.7)


def eye_close(c, t, open_u, glint=1.0):
    wash(c, (16, 10, 8), 1)
    radial(c, W / 2, H / 2, 900, (180, 110, 80), 0.35, add=False)
    skin = lin_paint((0, 500), (0, 1400), [C((120, 76, 54)), C((92, 56, 40)), C((70, 42, 30))], [0, 0.5, 1])
    c.drawRect(skia.Rect.MakeWH(W, H), skin)
    cx, cy = W / 2, H * 0.47
    ew, eh = 400, 190 * open_u
    eye = skia.Path(); eye.moveTo(cx - ew, cy); eye.cubicTo(cx - ew * 0.5, cy - eh * 1.25, cx + ew * 0.5, cy - eh * 1.25, cx + ew, cy)
    eye.cubicTo(cx + ew * 0.5, cy + eh * 0.9, cx - ew * 0.5, cy + eh * 0.9, cx - ew, cy); eye.close()
    if open_u > 0.02:
        c.drawPath(eye, P((228, 222, 214), 1))
        c.save(); c.clipPath(eye, doAntiAlias=True)
        ir = 165
        sh = skia.GradientShader.MakeRadial((cx, cy - 10), ir, [C((30, 18, 10)), C((70, 42, 22)), C((110, 70, 36)), C((25, 15, 8))], [0, 0.35, 0.8, 1])
        c.drawCircle(cx, cy - 10, ir, skia.Paint(Shader=sh, AntiAlias=True))
        for i in range(60):
            a = i / 60 * math.tau
            c.drawLine(cx + 60 * math.cos(a), cy - 10 + 60 * math.sin(a), cx + 150 * math.cos(a + 0.05), cy - 10 + 150 * math.sin(a + 0.05), P((150, 100, 50), 0.25, stroke=2))
        pupil = 62 + 18 * (1 - ease(open_u))
        c.drawCircle(cx, cy - 10, pupil, P((6, 4, 3), 1))
        c.drawCircle(cx - 55, cy - 70, 26, P(WHITE, 0.9 * glint))
        c.drawCircle(cx + 50, cy + 30, 10, P(CYAN, 0.7 * glint))
        c.drawRect(skia.Rect.MakeWH(W, H), P((60, 30, 20), 0.35 * (1 - open_u)))
        c.restore()
    lid = skia.Path(); lid.moveTo(cx - ew - 40, cy); lid.cubicTo(cx - ew * 0.5, cy - eh * 1.25 - 10, cx + ew * 0.5, cy - eh * 1.25 - 10, cx + ew + 40, cy)
    c.drawPath(lid, P((40, 22, 14), 0.9, stroke=14))
    for i in range(24):
        u = i / 23; x = lerp(cx - ew * 0.85, cx + ew * 0.85, u)
        y = cy - eh * 1.25 * 0.75 * (1 - (2 * u - 1) ** 2) - 8
        c.drawLine(x, y, x + (u - 0.5) * 40, y - 46 - 10 * math.sin(u * 3.1), P((20, 10, 6), 0.9, stroke=5))
    low = skia.Path(); low.moveTo(cx - ew, cy); low.cubicTo(cx - ew * 0.5, cy + eh * 0.9 + 8, cx + ew * 0.5, cy + eh * 0.9 + 8, cx + ew, cy)
    c.drawPath(low, P((60, 34, 22), 0.6, stroke=6))
    c.drawPath(path_of([(cx - ew * 0.9, cy - 260), (cx, cy - 330), (cx + ew * 0.9, cy - 250)]), P((50, 28, 18), 0.5, stroke=40, blur=20))


# ---------------------------------------------------------------- scenes
class Ctx:
    def __init__(self, tl):
        self.tl = tl
        self.neb = make_nebula(); self.frost = make_frost(); self.grain = make_grain()
        self.amp = np.array(tl.get('amp', []), np.float32)
        self.logo = skia.Image.open(LOGO) if os.path.exists(LOGO) else None
        self.subs = tl.get('subs', [])

    def a(self, T):
        if len(self.amp) == 0:
            return 0.3
        i = int(T * FPS)
        return float(self.amp[min(len(self.amp) - 1, max(0, i))])


def sc_hook(c, ctx, t, d, T):
    wash(c, (10, 2, 4), 1)
    nebula(c, t, ctx.neb, 0, 0, 1.1, 0.35)
    starfield(c, t, dens=0.6)
    pulse = 0.5 + 0.5 * math.sin(t * math.tau / 1.2)
    wash(c, RED, 0.10 + 0.14 * pulse)
    wren_eye(c, W / 2, 900, 0.95 + 0.03 * t, t, ctx.a(T), RED)
    hud_frame(c, RED, 0.7)
    a = ease(t / 0.4)
    if int(t * 4) % 2 == 0 or t > 1.6:
        text(c, 'OBJECT AHEAD', W / 2, 420, 78, RED, a, 'black', spacing=8, glow=18)
    text(c, 'COLLISION RISK · CREW ASLEEP', W / 2, 1290, 28, (255, 160, 150), a * 0.9, 'monob', spacing=2)


def sc_title(c, ctx, t, d, T):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, 0, 100, 1.0, 0.8)
    starfield(c, t, dens=1.0, speed=0.5)
    u = ease(t / 1.2); fade = 1 - ease((t - d + 0.6) / 0.6)
    text(c, 'THE LAST', W / 2, 820, 92, WHITE, u * fade, 'black', spacing=22 * (1.5 - 0.5 * u), glow=24)
    text(c, 'APPROVAL', W / 2, 950, 132, WHITE, u * fade, 'black', spacing=14 * (1.5 - 0.5 * u), glow=30)
    sx = lerp(-300, W + 300, eio(t / d))
    radial(c, sx, 880, 260, CYAN, 0.25 * fade)
    c.drawLine(W / 2 - 300 * u, 1010, W / 2 + 300 * u, 1010, P(CYAN, 0.8 * fade, stroke=3))
    text(c, 'A SHORT FILM', W / 2, 1080, 26, CYAN, u * fade * 0.9, 'monob', spacing=10)


def sc_ship(c, ctx, t, d, T):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, -80, 0, 1.15, 1)
    starfield(c, t, drift=(0, 1), speed=1.6)
    u = t / d
    s = lerp(120, 150, u)
    ship(c, W / 2 + lerp(60, -40, u), lerp(1020, 940, u), s, T, rot=-8 + 4 * u, engine=0.8)
    a = ease((t - 0.6) / 0.8) * (1 - ease((t - d + 0.5) / 0.5))
    text(c, 'LONG PATIENCE', W / 2, 300, 40, WHITE, a, 'monob', spacing=10)
    if t > d * 0.45:
        b = ease((t - d * 0.45) / 0.8) * (1 - ease((t - d + 0.5) / 0.5))
        text(c, 'YEAR 212 OF 300', W / 2, 352, 28, CYAN, b, 'mono', spacing=6)
        bars(c, 240, 382, 600, 8, 212 / 300 * ease((t - d * 0.45) / 1.5), CYAN)


def sc_cryo(c, ctx, t, d, T):
    cryo(c, T, t * 0.55, sway=math.sin(t * 0.3))
    a = ease((t - 0.5) / 0.7) * (1 - ease((t - d + 0.4) / 0.4))
    plate = skia.Rect.MakeXYWH(200, 1060, 680, 200)
    c.drawRRect(skia.RRect.MakeRectXY(plate, 20, 20), P((4, 12, 18), 0.8 * a))
    c.drawRRect(skia.RRect.MakeRectXY(plate, 20, 20), P(CYAN, 0.5 * a, stroke=2))
    n = int(4000 * ease(t / (d * 0.8)))
    text(c, f'HEARTBEATS  {n:,} / 4,000', 240, 1120, 30, WHITE, a, 'monob', 'l')
    ecg(c, 240, 1200, 600, 30, T, 52, (120, 255, 190), a)
    text(c, 'WREN', W / 2, 300, 36, CYAN, a, 'monob', spacing=14)


def sc_alone(c, ctx, t, d, T):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, 100, -200, 1.2, 0.55)
    starfield(c, t, speed=0.3)
    wren_eye(c, W / 2, 860, 0.9, T, ctx.a(T), CYAN)
    ship(c, W / 2, 1230, 22, T, rot=-90, engine=0.6)
    text(c, 'LAST WORD FROM A HUMAN: 200 YEARS AGO', W / 2, 330, 24, CYAN, 0.75, 'mono', spacing=1)


def sc_rule(c, ctx, t, d, T):
    wash(c, (4, 8, 14), 1)
    radial(c, W / 2, 800, 800, CYAN, 0.12)
    starfield(c, t, dens=0.35, speed=0.2)
    text(c, 'RULE 1', W / 2, 520, 44, AMBER, ease(t / 0.5), 'monob', spacing=16, glow=10)
    full = 'Before any change that can\'t be undone, ask a human.'
    lines = wrap(full, 74, 860, 'black')
    shown = int(len(full) * clamp((t - 0.6) / (d * 0.55)))
    k = 0
    for i, ln in enumerate(lines):
        part = ln[:max(0, shown - k)]; k += len(ln) + 1
        if part:
            text(c, part, W / 2, 700 + i * 96, 74, WHITE, 1, 'black', glow=16)
    if shown < len(full) and int(t * 3) % 2 == 0:
        pass


def sc_radar(c, ctx, t, d, T):
    wash(c, (2, 10, 10), 1)
    cx, cy, R = W / 2, 790, 370
    for r in (R, R * 0.75, R * 0.5, R * 0.25):
        c.drawCircle(cx, cy, r, P((60, 220, 160), 0.35, stroke=2))
    c.drawLine(cx - R, cy, cx + R, cy, P((60, 220, 160), 0.2, stroke=2)); c.drawLine(cx, cy - R, cx, cy + R, P((60, 220, 160), 0.2, stroke=2))
    ang = (t * 140) % 360
    sh = skia.GradientShader.MakeSweep(cx, cy, [C((60, 255, 170), 0), C((60, 255, 170), 0), C((60, 255, 170), 0.55)], [0, 0.82, 1],
                                       localMatrix=skia.Matrix.RotateDeg(ang - 360, (cx, cy)))
    c.drawCircle(cx, cy, R, skia.Paint(Shader=sh, AntiAlias=True))
    bx, by = cx + 40, cy - 300
    appear = t > 0.8
    if appear:
        pulse = 0.5 + 0.5 * math.sin(t * 8)
        c.drawCircle(bx, by, 14, P(RED, 1)); c.drawCircle(bx, by, 30 + 30 * pulse, P(RED, 0.6 * (1 - pulse), stroke=3))
        text(c, 'UNKNOWN', bx + 34, by - 24, 26, RED, 1, 'monob', 'l')
    c.drawCircle(cx, cy, 10, P(CYAN, 1))
    text(c, 'SHIP TIME 03:12:00' if t < 0.8 else f'SHIP TIME 03:12:{min(59, int(t - 0.8)):02d}', W / 2, 300, 34, (120, 255, 190), 0.9, 'monob', spacing=3)
    # the log in the corner: the first thing Wren did (the clue for a second watch)
    lines = ['03:12:00  CONTACT AHEAD']
    if t > 1.6: lines.append('03:12:02  RANGE / SIZE ...')
    if t > 2.4: lines.append('03:12:04  WAKE SEQ: CAPTAIN')
    if t > 3.0: lines.append('03:12:05  TURN PLAN READY, HELD')
    log_lines(c, 110, 1200, lines, 0.6, (120, 255, 190), 22)


def sc_object(c, ctx, t, d, T):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, 200, 300, 1.3, 0.9)
    starfield(c, t, speed=0.4)
    u = t / d
    obj(c, W / 2, 800, lerp(240, 300, u), T, reveal=0, lamp=0.35)
    hud_frame(c, CYAN, 0.5)
    a = ease((t - 0.4) / 0.6)
    lines = [('WIDTH', '2.5 KM'), ('SURFACE', 'DARK'), ('ON CHARTS', 'NO')]
    for i, (k, v) in enumerate(lines):
        if t > 0.5 + i * 0.9:
            text(c, k, 140, 1190 + i * 44, 28, CYAN, a, 'mono', 'l'); text(c, v, 940, 1190 + i * 44, 28, WHITE, a, 'monob', 'r')
    if t > d * 0.62:
        b = ease((t - d * 0.62) / 0.5)
        lx, ly = W / 2 + 0.16 * 300, 800 - 0.11 * 300
        c.drawCircle(lx, ly, 40, P(AMBER, 0.7 * b, stroke=2))
        text(c, 'FLICKER: ICE?', lx + 60, ly - 50, 24, AMBER, b, 'mono', 'l')


def sc_course(c, ctx, t, d, T, phase):
    """Countdown, two paths, the cost of the turn. phase: 'count' | 'turn' | 'cost'."""
    wash(c, (3, 8, 16), 1)
    for i in range(0, H, 80):
        c.drawLine(0, i, W, i, P(CYAN, 0.05, stroke=1))
    for i in range(0, W, 80):
        c.drawLine(i, 0, i, H, P(CYAN, 0.05, stroke=1))
    remain = 3 * 3600 + 9 * 60 - (T - ctx.tl['marks']['impact_clock_start'])
    text(c, 'IMPACT IN', W / 2, 330, 34, RED, 0.9, 'monob', spacing=8)
    text(c, clock(remain), W / 2, 450, 110, WHITE, 1, 'monob', glow=14)
    sx, sy = W / 2, 1110; ox, oy = W / 2, 640
    ship(c, sx, sy, 16, T, rot=0, engine=0.7)
    obj(c, ox, oy, 70, T, lamp=0.35)
    hold = path_of([(sx, sy - 80), (ox, oy + 70)])
    eff = skia.DashPathEffect.Make([18, 14], -T * 40)
    pp = P(RED, 0.9, stroke=5); pp.setPathEffect(eff); c.drawPath(hold, pp)
    if phase in ('turn', 'cost'):
        u = ease(t / 1.0) if phase == 'turn' else 1
        tp = skia.Path(); tp.moveTo(sx, sy - 80); tp.cubicTo(sx, sy - 250, sx + 330, sy - 300, sx + 330 * u, sy - 620 * u)
        pq = P(CYAN, 0.9, stroke=5); pq.setPathEffect(eff); c.drawPath(tp, pq)
        text(c, 'TURN', sx + 300, sy - 440, 30, CYAN, u, 'monob')
        if phase == 'turn':
            text(c, '4 SECONDS TO PLAN', W / 2, 1290, 32, CYAN, ease((t - 0.8) / 0.5), 'monob')
    if phase == 'cost':
        a = ease(t / 0.6)
        text(c, 'FUEL', 160, 1262, 28, AMBER, a, 'monob', 'l')
        fuel = lerp(0.62, 0.41, ease((t - 0.5) / 2.0))
        bars(c, 270, 1240, 640, 26, fuel, AMBER)
        text(c, 'GONE FOR GOOD', 910, 1300, 22, AMBER, a * 0.8, 'mono', 'r')
        if t > d * 0.35:
            b = ease((t - d * 0.35) / 0.5)
            text(c, '+11 YEARS', W / 2, 900, 96, AMBER, b, 'black', glow=20)
            text(c, 'FOR 4,000 PEOPLE', W / 2, 955, 30, WHITE, b, 'monob', spacing=4)


def sc_choice(c, ctx, t, d, T):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, -150, 0, 1.25, 0.5)
    wren_eye(c, W / 2, 880, 0.85, T, ctx.a(T), CYAN)
    a = ease((t - 0.3) / 0.6)
    text(c, 'NOT MY CHOICE', W / 2, 1290, 58, WHITE, a, 'black', spacing=6, glow=14)


def sc_pod(c, ctx, t, d, T):
    # the truth on a second watch: the light is amber, and the plate says the wake has begun
    elapsed = T - ctx.tl['marks']['wake_start']
    pod_close(c, T, ctx.frost, AMBER, 'CAPTAIN · ASLEEP', f'WAKE SEQ  {clock(elapsed)} / 3:00:00', 1.0, 0.0, 48)
    if t > d * 0.3:
        b = ease((t - d * 0.3) / 0.6)
        text(c, 'SAFE WAKE  3:00', 190, 1300, 24, RED, b, 'monob', 'l'); text(c, 'TIME LEFT  3:09', 890, 1300, 24, WHITE, b, 'monob', 'r')
        bars(c, 190, 1314, 700 * 3 / 3.15, 12, b, RED)


def sc_montage(c, ctx, t, d, T, left_h, red):
    wash(c, (8, 4, 10), 1)
    nebula(c, t, ctx.neb, 0, 0, 1.4, 0.7)
    starfield(c, t, speed=0.6)
    R = lerp(260, 420, red)
    obj(c, W / 2, 840, R + 20 * t, T, reveal=0, lamp=0.35)
    wash(c, RED, (0.06 + 0.12 * (0.5 + 0.5 * math.sin(t * 5))) * red)
    remain = 3 * 3600 + 9 * 60 - (T - ctx.tl['marks']['impact_clock_start'])
    shown = left_h * 3600 - t * 7 if left_h else remain
    text(c, clock(shown), W / 2, 420, 120, WHITE, 1, 'monob', glow=16)
    text(c, 'IMPACT IN', W / 2, 300, 34, RED, 0.9, 'monob', spacing=8)
    if left_h == 1:
        text(c, 'MODELS SAY: TURN', W / 2, 1290, 44, RED, ease(t / 0.6), 'monob', spacing=4)
    else:
        text(c, 'SHAPE: WRONG FOR A ROCK', W / 2, 1290, 36, AMBER, ease((t - 1) / 0.6), 'monob', spacing=2)


def sc_nine(c, ctx, t, d, T):
    wash(c, (14, 2, 4), 1)
    obj(c, W / 2, 1180, 560, T, reveal=0, lamp=0.35)
    pulse = math.exp(-((t * 72 / 60) % 1.0) * 6)
    wash(c, RED, 0.08 + 0.12 * pulse)
    wren_eye(c, W / 2, 760, 0.7 + 0.02 * pulse, T, ctx.a(T), RED)
    secs = 9 * 60 - t
    text(c, clock(secs), W / 2, 330, 110, WHITE, 1, 'monob', glow=14)
    text(c, 'CAPTAIN: ASLEEP', W / 2, 1290, 36, RED, 0.9, 'monob', spacing=4)


def sc_know(c, ctx, t, d, T):
    wash(c, (0, 0, 0), 1)
    wren_eye(c, W / 2, 900, 0.5, T, ctx.a(T) * 0.6, (200, 210, 220), open_=0.9)
    wash(c, (0, 0, 0), 0.4)


def sc_rewind(c, ctx, t, d, T):
    """The tape runs back to 03:12, and this time we see what Wren did first."""
    back = ease(t / (d * 0.35))
    if back < 1:
        k = int(t * 20) % 3
        if k == 0:
            sc_nine(c, ctx, 2 - t, 4, T)
        elif k == 1:
            sc_montage(c, ctx, 3 - t, 4, T, 2, 0.4)
        else:
            sc_course(c, ctx, 3 - t, 4, T, 'cost')
        wash(c, (0, 0, 0), 0.3)
    else:
        sc_radar(c, ctx, 3.2 + (t - d * 0.35) * 0.4, 6, T)
        hi = ease((t - d * 0.45) / 0.5)
        r = skia.Rect.MakeXYWH(90, 1200 + 2 * 22 * 1.45 - 30, 900, 42)
        c.drawRect(r, P(AMBER, 0.25 * hi)); c.drawRect(r, P(AMBER, 0.9 * hi, stroke=3))
        text(c, 'FOUR SECONDS AFTER CONTACT', W / 2, 362, 34, AMBER, hi, 'monob', spacing=2, glow=10)
    for y in range(0, H, 6):
        c.drawLine(0, y, W, y, P((0, 0, 0), 0.25, stroke=2))
    tc = lerp(3 * 3600 + 11 * 60 + 51, 3 * 3600 + 12 * 60 + 4, back) if back < 1 else 3 * 3600 + 12 * 60 + 4
    tc = (lerp(6 * 3600 + 12 * 60, 3 * 3600 + 12 * 60 + 4, back))
    text(c, '◀◀ ' + clock(tc), 90, 240, 34, WHITE, 0.9, 'monob', 'l')
    off = 6 * (1 - back)
    if off > 0.5:
        wash(c, (255, 0, 60), 0.05)


def sc_wake(c, ctx, t, d, T, mode):
    if mode == 'pod':
        u = ease(t / d)
        pod_close(c, T, ctx.frost, mix(AMBER, (120, 255, 190), u), 'CAPTAIN · WAKING', 'WAKE SEQ  3:00:00 / 3:00:00', 1 - u, u, int(lerp(48, 72, u)))
        if t < 0.5:
            wash(c, WHITE, 0.5 * (1 - t / 0.5))
    else:
        o = ease((t - 0.3) / 1.6) * (1 if (t % 2.3) > 0.12 else 0.1)
        eye_close(c, t, max(0.02, o))


def sc_show(c, ctx, t, d, T, reveal):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, 200, 300, 1.6, 0.8)
    R = lerp(380, 440, t / max(1, d)) if reveal > 0 else 360
    obj(c, W / 2 - 40, 800, R, T, reveal=reveal, lamp=1.0 if reveal > 0 else 0.7)
    if reveal > 0:
        lx, ly = W / 2 - 40, 880
        a = ease(reveal)
        text(c, 'LAMP · BY HAND', W / 2, 1230, 40, AMBER, a, 'monob', spacing=4, glow=10)
        text(c, 'SOMEONE IS SIGNALLING', W / 2, 1285, 30, WHITE, a, 'mono', spacing=3)
    else:
        hud_frame(c, CYAN, 0.5)
        text(c, 'T-8:00', W / 2, 330, 60, WHITE, 1, 'monob')


def sc_approve(c, ctx, t, d, T, burn):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, -100, 100, 1.2, 1)
    starfield(c, t, drift=(0.6, 1), speed=1.0 + 3 * burn)
    rot = lerp(0, -38, eio(burn))
    obj(c, lerp(880, 760, burn), lerp(360, 420, burn), 160 + 60 * burn, T, reveal=1, lamp=1)
    ship(c, W / 2 - 40, 1100, 95, T, rot=rot, engine=0.8 + 1.0 * burn, lamp=burn)
    if burn > 0:
        for i in range(3):
            radial(c, W / 2 + 60, 1100 + 300, 300 + 60 * i, (150, 200, 255), 0.12 * burn)
    if burn == 0:
        a = ease((t - 0.3) / 0.5)
        text(c, 'CHANGE CANNOT BE UNDONE', W / 2, 330, 34, AMBER, a, 'monob', spacing=3)
        text(c, 'AWAITING HUMAN APPROVAL', W / 2, 382, 28, WHITE, a * (0.6 + 0.4 * math.sin(t * 6)), 'mono', spacing=3)
    else:
        a = ease(t / 0.4)
        sz = lerp(140, 96, ease(t / 0.4))
        text(c, 'APPROVED', W / 2, 360, sz, (120, 255, 190), a, 'black', spacing=8, glow=24)


def sc_alongside(c, ctx, t, d, T):
    wash(c, NAVY, 1)
    nebula(c, t, ctx.neb, 0, -100, 1.1, 1)
    starfield(c, t, speed=0.2, warm=0.5)
    u = ease(t / d)
    obj(c, W / 2 + 150, 820, 230, T, reveal=1, lamp=1, rot=-0.3)
    ship(c, W / 2 - 200, lerp(1150, 1080, u), 75, T, rot=-6, engine=0.25, lamp=lamp_pattern(T + 1.3))
    radial(c, W / 2, 900, 900, AMBER, 0.08)


def sc_lesson(c, ctx, t, d, T):
    wash(c, (4, 8, 14), 1)
    starfield(c, t, dens=0.4, speed=0.15)
    a1 = ease((t - 0.2) / 0.6); a2 = ease((t - 1.6) / 0.6)
    fade = 1 - ease((t - d + 0.5) / 0.5)
    text(c, 'A good AI is fast.', W / 2, 820, 70, WHITE, a1 * fade, 'black', glow=14)
    text(c, 'A great one knows', W / 2, 960, 70, CYAN, a2 * fade, 'black', glow=18)
    text(c, 'when to ask.', W / 2, 1050, 70, CYAN, a2 * fade, 'black', glow=18)


def sc_end(c, ctx, t, d, T):
    wash(c, (12, 20, 38), 1)
    starfield(c, t, dens=0.25, speed=0.1)
    a = ease(t / 0.8)
    if ctx.logo is not None:
        lw = 760; lh = lw * ctx.logo.height() / ctx.logo.width()
        c.drawImageRect(ctx.logo, skia.Rect.MakeXYWH((W - lw) / 2, 560, lw, lh), skia.SamplingOptions(skia.FilterMode.kLinear), P(WHITE, a))
    b = ease((t - 0.8) / 0.6)
    pill = skia.Rect.MakeXYWH(W / 2 - 330, 1250, 660, 110)
    c.drawRRect(skia.RRect.MakeRectXY(pill, 55, 55), P((40, 110, 230), b))
    text(c, 'Follow for the next one', W / 2, 1322, 44, WHITE, b, 'bold')
    text(c, 'THE LAST APPROVAL', W / 2, 1460, 28, CYAN, b * 0.8, 'monob', spacing=8)


SCENES = {'hook': sc_hook, 'title': sc_title, 'ship': sc_ship, 'cryo': sc_cryo, 'alone': sc_alone, 'rule': sc_rule,
          'radar': sc_radar, 'object': sc_object, 'count': lambda *a: sc_course(*a, 'count'),
          'turn': lambda *a: sc_course(*a, 'turn'), 'cost': lambda *a: sc_course(*a, 'cost'), 'choice': sc_choice,
          'pod': sc_pod, 'two': lambda *a: sc_montage(*a, 2, 0.4), 'one': lambda *a: sc_montage(*a, 1, 0.8),
          'nine': sc_nine, 'know': sc_know, 'rewind': sc_rewind, 'podwake': lambda *a: sc_wake(*a, 'pod'),
          'eye': lambda *a: sc_wake(*a, 'eye'), 'show': lambda *a: sc_show(*a, 0), 'reveal': lambda *a: sc_show(*a, 1),
          'ask': lambda *a: sc_approve(*a, 0), 'burn': lambda c, x, t, d, T: sc_approve(c, x, t, d, T, ease(t / 3.0)),
          'alongside': sc_alongside, 'lesson': sc_lesson, 'end': sc_end}


def subtitles(c, ctx, T):
    for s in ctx.subs:
        if s['start'] <= T < s['end']:
            a = min(1, (T - s['start']) / 0.12, (s['end'] - T) / 0.12)
            col = AMBER if s['who'] == 'captain' else (225, 240, 250)
            lines = wrap(s['text'], 46, 880, 'semi')
            y0 = 1430 - 31 * (len(lines) - 1)
            for i, ln in enumerate(lines):
                f = skia.Font(TF['semi'], 46); w = f.measureText(ln)
                c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(W / 2 - w / 2 - 18, y0 + i * 62 - 44, w + 36, 60), 12, 12), P((0, 0, 0), 0.55 * a))
                text(c, ln, W / 2, y0 + i * 62, 46, col, a, 'semi')
            break


def post(surf, c, ctx, T, fl=1.0):
    img = surf.makeImageSnapshot()
    small = skia.Surface(W // 4, H // 4)
    sc = small.getCanvas(); sc.drawImageRect(img, skia.Rect.MakeWH(W // 4, H // 4), skia.SamplingOptions(skia.FilterMode.kLinear))
    blur = small.makeImageSnapshot()
    bp = skia.Paint(ImageFilter=skia.ImageFilters.Blur(10, 10), Alphaf=0.55); bp.setBlendMode(skia.BlendMode.kScreen)
    c.drawImageRect(blur, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.FilterMode.kLinear), bp)
    vg = skia.GradientShader.MakeRadial((W / 2, H / 2), H * 0.72, [C((0, 0, 0), 0), C((0, 0, 0), 0), C((0, 0, 0), 0.75)], [0, 0.55, 1])
    c.drawRect(skia.Rect.MakeWH(W, H), skia.Paint(Shader=vg))
    g = ctx.grain[int(T * FPS) % len(ctx.grain)]
    gp = skia.Paint(Alphaf=0.06); gp.setBlendMode(skia.BlendMode.kOverlay)
    c.drawImageRect(g, skia.Rect.MakeWH(W, H), skia.SamplingOptions(skia.FilterMode.kLinear), gp)


def frame(ctx, T):
    surf = skia.Surface(W, H); c = surf.getCanvas(); c.clear(C((0, 0, 0)))
    shots = ctx.tl['shots']
    cur = None
    for sh in shots:
        if sh['start'] <= T < sh['end']:
            cur = sh
    if cur is None:
        cur = shots[-1]
    t, d = T - cur['start'], cur['end'] - cur['start']
    SCENES[cur['scene']](c, ctx, t, d, T)
    # crossfade into the next shot where asked
    if cur.get('xfade') and t > d - cur['xfade']:
        i = shots.index(cur)
        if i + 1 < len(shots):
            nx = shots[i + 1]; u = (t - (d - cur['xfade'])) / cur['xfade']
            c.saveLayerAlpha(None, int(255 * ease(u)))
            SCENES[nx['scene']](c, ctx, T - nx['start'], nx['end'] - nx['start'], T)
            c.restore()
    if cur.get('fadein') and t < cur['fadein']:
        wash(c, (0, 0, 0), 1 - ease(t / cur['fadein']))
    if cur.get('flash') and t < 0.25:
        wash(c, WHITE, 0.6 * (1 - t / 0.25))
    post(surf, c, ctx, T)
    subtitles(c, ctx, T)
    return surf


def encode(tl, out, f0, f1):
    ctx = Ctx(tl)
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                           '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for f in range(f0, f1):
        s = frame(ctx, f / FPS)
        ff.stdin.write(s.toarray(colorType=skia.kRGBA_8888_ColorType).tobytes())
    ff.stdin.close(); ff.wait()


if __name__ == '__main__':
    tl = json.load(open(sys.argv[1])); out = sys.argv[2]
    args = sys.argv[3:]
    if '--stills' in args:
        ts = [float(x) for x in args[args.index('--stills') + 1].split(',')]
        ctx = Ctx(tl); os.makedirs(out, exist_ok=True)
        for T in ts:
            frame(ctx, T).makeImageSnapshot().save(os.path.join(out, f'{T:07.2f}.png'), skia.kPNG)
        sys.exit(0)
    total = int(round(tl['total'] * FPS))
    jobs = int(args[args.index('--jobs') + 1]) if '--jobs' in args else 4
    if '--frames' in args:
        a, b = map(int, args[args.index('--frames') + 1].split(':'))
        encode(tl, out, a, b); sys.exit(0)
    step = math.ceil(total / jobs); parts = []
    procs = []
    for j in range(jobs):
        a, b = j * step, min(total, (j + 1) * step)
        part = f'{out}.part{j}.mp4'; parts.append(part)
        procs.append(subprocess.Popen([sys.executable, __file__, sys.argv[1], part, '--frames', f'{a}:{b}']))
    for p in procs:
        p.wait()
    lst = out + '.txt'
    open(lst, 'w').write(''.join(f"file '{os.path.abspath(p)}'\n" for p in parts))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', out], check=True)
    for p in parts:
        os.remove(p)
    os.remove(lst)
