"""Drawing kit for the Rattle explainer: easing, paints, text, the three characters and the props.
Everything is drawn here in code (skia), over painted backgrounds, so the characters look the same in every scene."""
import math
from pathlib import Path

import skia

W, H, FPS = 1920, 1080, 30
FONTS = Path("/home/user/work/fonts")

# ------------------------------------------------------------------ colours
INK = 0xFF1D2433
CREAM = 0xFFFBF9F4
WHITE = 0xFFFFFFFF
BLUE = 0xFF2F6FED
TEAL = 0xFF14A098
VIOLET = 0xFF7C4DDB
AMBER = 0xFFF2A73B
CORAL = 0xFFF0715F
GREEN = 0xFF2DB46B
RED = 0xFFE5484D
ORANGE = 0xFFFF8A2B
ORANGE_D = 0xFFDB5F16


def rgba(c, a=1.0):
    return (c & 0x00FFFFFF) | (int(max(0, min(1, a)) * ((c >> 24) & 0xFF)) << 24)


def mix(c1, c2, k):
    k = max(0.0, min(1.0, k))
    ch = lambda c, s: (c >> s) & 0xFF
    return 0xFF000000 | sum(int(ch(c1, s) + (ch(c2, s) - ch(c1, s)) * k) << s for s in (16, 8, 0))


# ------------------------------------------------------------------ time helpers
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def prog(t, t0, d=0.5):
    return clamp((t - t0) / d) if d > 0 else (1.0 if t >= t0 else 0.0)


def eo(x):  # ease out cubic
    x = clamp(x)
    return 1 - (1 - x) ** 3


def eio(x):
    x = clamp(x)
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def back(x, s=1.7):
    x = clamp(x)
    return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2


def lerp(a, b, k):
    return a + (b - a) * k


def pop(t, t0, d=0.45):
    """0..1 with a little overshoot, for things that pop in."""
    return back(prog(t, t0, d))


# ------------------------------------------------------------------ paints and shapes
def P(color, alpha=1.0, stroke=None, aa=True, cap=skia.Paint.kRound_Cap):
    p = skia.Paint(AntiAlias=aa, Color=rgba(color, alpha))
    if stroke:
        p.setStyle(skia.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(cap)
        p.setStrokeJoin(skia.Paint.kRound_Join)
    return p


def grad(color1, color2, x0, y0, x1, y1, alpha=1.0):
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeLinear([(x0, y0), (x1, y1)], [rgba(color1, alpha), rgba(color2, alpha)]))
    return p


def radial(color1, color2, cx, cy, r, alpha=1.0):
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeRadial((cx, cy), max(r, 1), [rgba(color1, alpha), rgba(color2, alpha)]))
    return p


def shadowed(p, dy=8, blur=14, alpha=0.28):
    p.setImageFilter(skia.ImageFilters.DropShadow(0, dy, blur / 2, blur / 2, rgba(0xFF101828, alpha)))
    return p


def rr(c, x, y, w, h, r, p):
    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), r, r), p)


def circle(c, x, y, r, p):
    c.drawCircle(x, y, r, p)


def line(c, x0, y0, x1, y1, p):
    c.drawLine(x0, y0, x1, y1, p)


def capsule(c, x0, y0, x1, y1, w, color, alpha=1.0, edge=None):
    if edge:
        line(c, x0, y0, x1, y1, P(edge, alpha, w + 6))
    line(c, x0, y0, x1, y1, P(color, alpha, w))


def ground_shadow(c, x, y, w, alpha=0.22):
    c.drawOval(skia.Rect.MakeXYWH(x - w / 2, y - w * 0.09, w, w * 0.18), radial(0xFF101828, 0x00101828, x, y, w / 2, alpha))


def path(points, close=False):
    pth = skia.Path()
    pth.moveTo(*points[0])
    for q in points[1:]:
        pth.lineTo(*q)
    if close:
        pth.close()
    return pth


# ------------------------------------------------------------------ text
_TF = {}
_KEEP = []


def tf(name, weight=None):
    key = (name, weight)
    if key not in _TF:
        files = {"fredoka": FONTS / "Fredoka.ttf", "baloo": FONTS / "Baloo2.ttf", "kalam": FONTS / "Kalam-Bold.ttf.ttf",
                 "kalamr": FONTS / "Kalam-Regular.ttf.ttf", "mono": Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf")}
        t = skia.Typeface.MakeFromFile(str(files[name]))
        if weight:
            coords = skia.FontArguments.VariationPosition.Coordinates(
                [skia.FontArguments.VariationPosition.Coordinate(int.from_bytes(b"wght", "big"), weight)])
            vp = skia.FontArguments.VariationPosition(coords)
            args = skia.FontArguments()
            args.setVariationDesignPosition(vp)
            _KEEP.extend([coords, vp, args])
            t = t.makeClone(args)
        _TF[key] = t
    return _TF[key]


def text(c, s, x, y, size, color=INK, alpha=1.0, font="fredoka", weight=600, align="c", paint=None):
    f = skia.Font(tf(font, weight if font in ("fredoka", "baloo") else None), size)
    f.setSubpixel(True)
    w = f.measureText(s)
    dx = {"l": 0, "c": -w / 2, "r": -w}[align]
    c.drawString(s, x + dx, y, f, paint or P(color, alpha))
    return w


def text_w(s, size, font="fredoka", weight=600):
    return skia.Font(tf(font, weight if font in ("fredoka", "baloo") else None), size).measureText(s)


def typed(s, k):
    n = int(round(len(s) * clamp(k)))
    return s[:n]


# ------------------------------------------------------------------ common pieces
def card(c, x, y, w, h, alpha=1.0, color=WHITE, r=22, shadow=True, border=None):
    p = P(color, alpha)
    if shadow:
        shadowed(p, 10, 26, 0.22 * alpha)
    rr(c, x, y, w, h, r, p)
    if border:
        rr(c, x, y, w, h, r, P(border, alpha, 4))


def label(c, s, x, y, size=40, color=INK, bg=WHITE, alpha=1.0, pad=22, font="fredoka", weight=600, r=None):
    w = text_w(s, size, font, weight) + pad * 2
    h = size * 1.55
    card(c, x - w / 2, y - h / 2, w, h, alpha, bg, r if r is not None else h / 2)
    text(c, s, x, y + size * 0.36, size, color, alpha, font, weight)
    return w


def tick(c, x, y, s=1.0, color=GREEN, alpha=1.0, k=1.0):
    """A round badge with a tick that draws itself (k 0..1)."""
    if k <= 0:
        return
    sc = back(min(1, k * 2))
    r = 30 * s * sc
    circle(c, x, y, r, shadowed(P(color, alpha), 4, 10, 0.25 * alpha))
    kk = clamp(k * 2 - 0.6)
    if kk > 0:
        pts = [(x - 13 * s, y + 1 * s), (x - 3 * s, y + 11 * s), (x + 15 * s, y - 10 * s)]
        pth = skia.Path()
        pth.moveTo(*pts[0])
        a = kk * 2
        if a <= 1:
            pth.lineTo(lerp(pts[0][0], pts[1][0], a), lerp(pts[0][1], pts[1][1], a))
        else:
            pth.lineTo(*pts[1])
            pth.lineTo(lerp(pts[1][0], pts[2][0], a - 1), lerp(pts[1][1], pts[2][1], a - 1))
        c.drawPath(pth, P(WHITE, alpha, 7 * s))


def cross(c, x, y, s=1.0, alpha=1.0, k=1.0):
    if k <= 0:
        return
    sc = back(min(1, k * 2))
    circle(c, x, y, 30 * s * sc, shadowed(P(RED, alpha), 4, 10, 0.25 * alpha))
    if k > 0.4:
        d = 11 * s
        line(c, x - d, y - d, x + d, y + d, P(WHITE, alpha, 7 * s))
        line(c, x - d, y + d, x + d, y - d, P(WHITE, alpha, 7 * s))


def stamp_mark(c, x, y, word, color, k, rot=-8, size=64):
    """An inked stamp mark that slams in (k 0..1)."""
    if k <= 0:
        return
    sc = lerp(1.8, 1.0, eo(min(1, k * 2.2)))
    a = min(1, k * 3)
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(sc, sc)
    w = text_w(word, size, "fredoka", 700) + 50
    h = size * 1.5
    rr(c, -w / 2, -h / 2, w, h, 16, P(color, a * 0.95, 7))
    rr(c, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 10, P(color, a * 0.5, 2.5))
    text(c, word, 0, size * 0.36, size, color, a * 0.95, "fredoka", 700)
    c.restore()


def sparkle(c, x, y, k, color=AMBER, n=8, r0=20, r1=80):
    if k <= 0 or k >= 1:
        return
    for i in range(n):
        ang = i / n * math.tau + 0.3
        r = lerp(r0, r1, eo(k))
        circle(c, x + math.cos(ang) * r, y + math.sin(ang) * r, 7 * (1 - k), P(color, 1 - k))


def arrow(c, x0, y0, x1, y1, color=INK, alpha=1.0, w=8, k=1.0, head=26):
    if k <= 0:
        return
    xe, ye = lerp(x0, x1, k), lerp(y0, y1, k)
    line(c, x0, y0, xe, ye, P(color, alpha, w))
    ang = math.atan2(ye - y0, xe - x0)
    pts = [(xe + math.cos(ang) * 6, ye + math.sin(ang) * 6),
           (xe - math.cos(ang - 0.5) * head, ye - math.sin(ang - 0.5) * head),
           (xe - math.cos(ang + 0.5) * head, ye - math.sin(ang + 0.5) * head)]
    c.drawPath(path(pts, True), P(color, alpha))


# ------------------------------------------------------------------ characters
def blink(t, seed=0.0):
    ph = (t + seed * 1.7) % 3.7
    return 0.12 if ph < 0.12 else 1.0


def turbo(c, x, y, s=1.0, t=0.0, pose="idle", talk=0.0, mood="happy", alpha=1.0, look=0.0, k=1.0):
    """Turbo: a big cheerful orange robot with four arms, on a tracked base. (x, y) is the ground point under it."""
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    bob = math.sin(t * 2.4) * 3
    ground_shadow(c, 0, 0, 300, 0.25 * alpha)
    # tracks
    rr(c, -125, -62, 250, 62, 31, P(0xFF2A3142, alpha))
    for i in range(5):
        wx = -96 + i * 48
        circle(c, wx, -31, 19, P(0xFF4A5468, alpha))
        a = t * 6 if pose in ("push", "roll") else 0
        line(c, wx + math.cos(a) * 13, -31 + math.sin(a) * 13, wx - math.cos(a) * 13, -31 - math.sin(a) * 13, P(0xFF2A3142, alpha, 4))
    c.translate(0, bob)
    # body
    body = grad(0xFFFFA24A, ORANGE_D, 0, -300, 0, -60, alpha)
    shadowed(body, 8, 18, 0.25 * alpha)
    rr(c, -120, -300, 240, 240, 54, body)
    rr(c, -78, -246, 156, 120, 30, P(0xFFFFD9A8, alpha))
    for i in range(3):  # belly lights
        on = (int(t * 3) + i) % 3 == 0
        circle(c, -40 + i * 40, -186, 13, P(mix(0xFFB8C4D6, TEAL, 1.0 if on else 0.0), alpha))
    # arms: shoulders at (+-120, -250) upper and (+-120, -150) lower
    def arm(sx, sy, ex, ey, hx, hy):
        capsule(c, sx, sy, ex, ey, 30, 0xFF5B677D, alpha)
        capsule(c, ex, ey, hx, hy, 26, 0xFF5B677D, alpha)
        circle(c, ex, ey, 17, P(0xFF3D475A, alpha))
        circle(c, hx, hy, 24, P(0xFFFFB15F, alpha))
        circle(c, hx, hy, 24, P(ORANGE_D, alpha, 3))
    arms = []
    if pose == "type":
        for i, (sx, sy) in enumerate([(-118, -255), (118, -255), (-118, -160), (118, -160)]):
            side = -1 if sx < 0 else 1
            ph = math.sin(t * 22 + i * 1.9) * 10
            arms.append((sx, sy, sx + side * 70, sy + 20, side * (60 + i * 6) + side * 40, -130 + (i // 2) * 10 + ph))
    elif pose == "write2":
        for i, (sx, sy) in enumerate([(-118, -255), (118, -255), (-118, -160), (118, -160)]):
            side = -1 if sx < 0 else 1
            ph = math.sin(t * 14 + i * 2.1) * 14
            arms.append((sx, sy, sx + side * 85, sy - 40 + (i // 2) * 30, sx + side * 175, sy - 50 + (i // 2) * 60 + ph))
    elif pose == "push":
        for sx, sy in [(-118, -255), (118, -255), (-118, -160), (118, -160)]:
            arms.append((sx, sy, sx + 90, sy + 10, sx + 190 if sx > 0 else sx + 380, sy + 20))
    elif pose == "wave":
        for i, (sx, sy) in enumerate([(-118, -255), (118, -255), (-118, -160), (118, -160)]):
            side = -1 if sx < 0 else 1
            if i < 2:
                wv = math.sin(t * 9 + i) * 22
                arms.append((sx, sy, sx + side * 60, sy - 70, sx + side * 90 + wv, sy - 160))
            else:
                arms.append((sx, sy, sx + side * 40, sy + 60, sx + side * 50, sy + 120))
    elif pose == "nod":
        for i, (sx, sy) in enumerate([(-118, -255), (118, -255), (-118, -160), (118, -160)]):
            side = -1 if sx < 0 else 1
            arms.append((sx, sy, sx + side * 50, sy + 60, sx + side * 30, sy + 125))
    else:  # idle
        for i, (sx, sy) in enumerate([(-118, -255), (118, -255), (-118, -160), (118, -160)]):
            side = -1 if sx < 0 else 1
            sw = math.sin(t * 2 + i) * 6
            arms.append((sx, sy, sx + side * 48, sy + 55, sx + side * 58 + sw, sy + 118))
    for a in arms:
        arm(*a)
    # head
    nod = math.sin(t * 7) * 6 if pose == "nod" else 0
    c.save()
    c.translate(0, nod)
    capsule(c, 0, -300, 0, -320, 40, 0xFF5B677D, alpha)
    hp = grad(0xFFFFB25E, 0xFFEB7426, 0, -470, 0, -320, alpha)
    shadowed(hp, 6, 14, 0.22 * alpha)
    rr(c, -110, -470, 220, 160, 48, hp)
    line(c, 0, -470, 0, -515, P(0xFF5B677D, alpha, 8))
    glow = 0.6 + 0.4 * math.sin(t * 5)
    circle(c, 0, -522, 14, P(mix(AMBER, 0xFFFFF3B0, glow), alpha))
    rr(c, -86, -450, 172, 118, 30, P(0xFF1D2433, alpha))
    ex = look * 12
    b = blink(t, 0.3)
    for sx in (-38, 38):
        eh = 34 * b if mood != "worried" else 26 * b
        rr(c, sx - 16 + ex, -420 - eh / 2 + 4, 32, max(eh, 4), 12, P(0xFF6FF2FF, alpha))
        if mood == "worried":
            line(c, sx - 18 + ex, -446 + (6 if sx < 0 else -6) * -1, sx + 18 + ex, -446 + (6 if sx < 0 else -6), P(0xFF6FF2FF, alpha, 5))
    mo = clamp(talk)
    if mood == "worried":
        line(c, -26 + ex, -360, 26 + ex, -366, P(0xFF6FF2FF, alpha, 5))
    elif mo > 0.05:
        rr(c, -24 + ex, -372, 48, 6 + 18 * mo, 8, P(0xFF6FF2FF, alpha))
    else:
        pth = skia.Path()
        pth.moveTo(-26 + ex, -368)
        pth.quadTo(ex, -352, 26 + ex, -368)
        c.drawPath(pth, P(0xFF6FF2FF, alpha, 5))
    c.restore()
    c.restore()


def dot(c, x, y, s=1.0, t=0.0, look=(0.0, 0.0), stamp=None, alpha=1.0, mood="calm", hover=True):
    """Dot: a tiny round inspector robot with one big eye. (x, y) is the centre of its body.
    stamp: None, or (phase 0..1, colour) where phase 0..0.5 lifts and 0.5..0.6 slams down."""
    bob = math.sin(t * 3.1) * 6 if hover else 0
    c.save()
    c.translate(x, y + bob)
    c.scale(s, s)
    if hover:
        c.drawOval(skia.Rect.MakeXYWH(-45, 70 - bob / s, 90, 18), radial(TEAL, 0x0014A098, 0, 79, 45, 0.45 * alpha))
    # little arms
    sx = 0
    if stamp is not None:
        ph, scol = stamp
        lift = math.sin(clamp(ph / 0.5) * math.pi / 2) if ph < 0.5 else (1 - eo(clamp((ph - 0.5) / 0.1)))
        hy = lerp(40, -50, lift)
        capsule(c, 48, 0, 88, hy, 14, 0xFF7C8AA0, alpha)
        rr(c, 70, hy - 52, 36, 46, 10, P(0xFFB07A44, alpha))  # handle
        rr(c, 58, hy - 8, 60, 26, 6, P(0xFF3D475A, alpha))
        rr(c, 56, hy + 16, 64, 12, 4, P(scol, alpha))
    else:
        capsule(c, 48, 6, 74, 40 + math.sin(t * 2) * 4, 14, 0xFF7C8AA0, alpha)
    capsule(c, -48, 6, -74, 40 + math.sin(t * 2 + 1) * 4, 14, 0xFF7C8AA0, alpha)
    # body
    bp = radial(0xFFFFFFFF, 0xFFD6E2EA, -18, -22, 75, alpha)
    shadowed(bp, 6, 14, 0.25 * alpha)
    circle(c, 0, 0, 58, bp)
    c.save()
    c.clipRRect(skia.RRect.MakeOval(skia.Rect.MakeXYWH(-58, -58, 116, 116)), doAntiAlias=True)
    rr(c, -60, 22, 120, 16, 0, P(TEAL, alpha))
    c.restore()
    line(c, 0, -58, 0, -80, P(0xFF7C8AA0, alpha, 5))
    circle(c, 0, -84, 8, P(TEAL if mood != "no" else RED, alpha))
    # eye
    b = blink(t, 1.1)
    circle(c, 0, -10, 30, P(0xFF1D2433, alpha))
    lx, ly = look
    c.drawOval(skia.Rect.MakeXYWH(lx * 9 - 22, -10 + ly * 7 - 22 * b, 44, 44 * b), P(0xFFFFFFFF, alpha))
    if b > 0.5:
        circle(c, lx * 11, -10 + ly * 9, 14, P(TEAL, alpha))
        circle(c, lx * 12, -10 + ly * 10, 7, P(0xFF0B1220, alpha))
        circle(c, lx * 11 + 5, -16 + ly * 9, 4, P(WHITE, alpha))
        if mood == "stern":
            line(c, -26, -40, 26, -34, P(0xFF1D2433, alpha, 6))
    else:
        line(c, -22, -10, 22, -10, P(WHITE, alpha, 4))
    c.restore()


def asha(c, x, y, s=1.0, t=0.0, pose="idle", talk=0.0, look=0.0, alpha=1.0, mood="happy", flip=False):
    """Asha: a developer. (x, y) is the ground point under her feet."""
    c.save()
    c.translate(x, y)
    c.scale(-s if flip else s, s)
    ground_shadow(c, 0, 0, 150, 0.22 * alpha)
    br = math.sin(t * 2.2) * 2
    skin, hair, jacket, jacket_d, pants = 0xFFB9785A, 0xFF22191A, TEAL, 0xFF0E7A74, 0xFF2B3550
    # legs
    capsule(c, -18, -150, -22, -18, 30, pants, alpha)
    capsule(c, 18, -150, 22, -18, 30, pants, alpha)
    rr(c, -46, -22, 42, 22, 11, P(0xFF1D2433, alpha))
    rr(c, 4, -22, 42, 22, 11, P(0xFF1D2433, alpha))
    c.translate(0, br)
    # arms behind / poses (shoulders at +-44, -262)
    def arm(sx, sy, ex, ey, hx, hy):
        capsule(c, sx, sy, ex, ey, 24, jacket_d, alpha)
        capsule(c, ex, ey, hx, hy, 21, jacket_d, alpha)
        circle(c, hx, hy, 12, P(skin, alpha))
    if pose == "point":
        L = (-44, -262, -58, -200, -60, -146)
        R = (44, -262, 110, -292, 168, -318 + math.sin(t * 3) * 3)
    elif pose == "write":
        w = math.sin(t * 9) * 12
        L = (-44, -262, -58, -200, -60, -146)
        R = (44, -262, 96, -270, 150 + w, -300 + math.cos(t * 9) * 8)
    elif pose == "hold":  # holding something small in front
        L = (-44, -262, -40, -200, 10, -210)
        R = (44, -262, 54, -200, 30, -214)
    elif pose == "up":  # hands up, worried
        L = (-44, -262, -84, -300, -86, -350)
        R = (44, -262, 84, -300, 86, -350)
    elif pose == "wave":
        L = (-44, -262, -58, -200, -60, -146)
        R = (44, -262, 96, -316, 112 + math.sin(t * 9) * 16, -380)
    elif pose == "think":
        L = (-44, -262, -30, -200, 14, -214)
        R = (44, -262, 54, -230, 20, -300)
    else:
        L = (-44, -262, -58, -200, -60 + math.sin(t * 2) * 3, -146)
        R = (44, -262, 58, -200, 60 - math.sin(t * 2) * 3, -146)
    # body
    bp = grad(0xFF1BB5AC, jacket_d, 0, -280, 0, -140, alpha)
    shadowed(bp, 6, 14, 0.2 * alpha)
    c.drawPath(path([(-48, -276), (48, -276), (58, -140), (-58, -140)], True), bp)
    rr(c, -14, -276, 28, 90, 8, P(0xFFF4EFE6, alpha))  # shirt
    arm(*L)
    arm(*R)
    # neck + head
    capsule(c, 0, -282, 0, -300, 22, skin, alpha)
    hx = look * 6
    circle(c, hx, -360, 56, P(hair, alpha))  # hair back
    circle(c, hx + 40, -400, 26, P(hair, alpha))  # bun
    c.drawOval(skia.Rect.MakeXYWH(hx - 46, -404, 92, 100), P(skin, alpha))
    pth = skia.Path()  # fringe
    pth.moveTo(hx - 50, -360)
    pth.quadTo(hx - 40, -420, hx + 10, -414)
    pth.quadTo(hx + 52, -410, hx + 50, -352)
    pth.quadTo(hx + 20, -392, hx - 50, -360)
    c.drawPath(pth, P(hair, alpha))
    b = blink(t, 2.3)
    for ex in (-17, 17):
        c.drawOval(skia.Rect.MakeXYWH(hx + ex + look * 5 - 6, -356 - 7 * b, 12, 14 * b), P(0xFF1D2433, alpha))
    circle(c, hx - 30, -334, 8, P(0xFFE58C7A, alpha * 0.5))
    circle(c, hx + 30, -334, 8, P(0xFFE58C7A, alpha * 0.5))
    if mood == "worried":
        pth = skia.Path()
        pth.moveTo(hx - 12, -318)
        pth.quadTo(hx, -326, hx + 12, -318)
        c.drawPath(pth, P(0xFF5A2A24, alpha, 4))
        line(c, hx - 28, -378, hx - 8, -372, P(hair, alpha, 4))
        line(c, hx + 28, -378, hx + 8, -372, P(hair, alpha, 4))
    elif talk > 0.05:
        c.drawOval(skia.Rect.MakeXYWH(hx - 10, -326, 20, 6 + 12 * talk), P(0xFF5A2A24, alpha))
    else:
        pth = skia.Path()
        pth.moveTo(hx - 14, -324)
        pth.quadTo(hx, -312, hx + 14, -324)
        c.drawPath(pth, P(0xFF5A2A24, alpha, 4))
    c.restore()


# ------------------------------------------------------------------ props
def truck(c, x, y, s=1.0, color=CORAL, t=0.0, alpha=1.0, big=False):
    """A side-view cartoon truck facing right. (x, y) = ground under its middle."""
    c.save()
    c.translate(x, y)
    c.scale(s * (1.6 if big else 1.0), s * (1.6 if big else 1.0))
    ground_shadow(c, 0, 0, 200, 0.2 * alpha)
    bounce = abs(math.sin(t * 10)) * 2
    c.translate(0, -bounce)
    rr(c, -95, -108, 120, 78, 12, shadowed(P(color, alpha), 4, 8, 0.2 * alpha))  # box
    rr(c, 30, -92, 62, 62, 14, P(mix(color, INK, 0.25), alpha))  # cab
    rr(c, 50, -84, 32, 26, 6, P(0xFFBFE6F2, alpha))
    if big:
        for i in range(3):
            rr(c, -86 + i * 38, -98, 30, 58, 6, P(mix(color, WHITE, 0.35), alpha))
    for wx in (-62, -10, 62):
        circle(c, wx, -22, 20, P(0xFF2A3142, alpha))
        circle(c, wx, -22, 8, P(0xFFB8C4D6, alpha))
    c.restore()


def cart(c, x, y, s=1.0, t=0.0, alpha=1.0, labels=("code", "proof")):
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    ground_shadow(c, 0, 0, 280, 0.2 * alpha)
    rr(c, -140, -70, 280, 40, 10, P(0xFF8A5A33, alpha))
    for wx in (-100, 100):
        circle(c, wx, -22, 22, P(0xFF2A3142, alpha))
        circle(c, wx, -22, 8, P(0xFFB8C4D6, alpha))
    cols = (BLUE, VIOLET)
    for i, lab in enumerate(labels):
        bx = -130 + i * 135
        rr(c, bx, -190, 125, 120, 12, shadowed(P(cols[i], alpha), 4, 8, 0.2 * alpha))
        text(c, lab, bx + 62, -118, 34, WHITE, alpha, "fredoka", 600)
    c.restore()


def paper_pile(c, x, y, h, t=0.0, alpha=1.0, seed=0, width=180):
    """A tall wobbly stack of paper, h pixels high, growing."""
    n = int(h / 9)
    for i in range(n):
        yy = y - i * 9
        off = math.sin(i * 1.7 + seed) * 10 + math.sin(t * 1.5 + i * 0.3) * (i / 40.0)
        rr(c, x - width / 2 + off, yy - 8, width, 9, 2, P(0xFFFFFFFF if i % 2 else 0xFFF1EEE6, alpha))
        line(c, x - width / 2 + off + 12, yy - 4, x + width / 2 + off - 16, yy - 4, P(0xFF9FB3C8, alpha * 0.5, 1.5))


def code_ribbon(c, x0, y0, x1, y1, t, k, alpha=1.0, color=BLUE):
    """A ribbon of code lines flowing from (x0, y0) toward (x1, y1)."""
    if k <= 0:
        return
    for i in range(int(14 * k)):
        u = ((t * 0.6 + i / 14) % 1.0)
        px = lerp(x0, x1, u) + math.sin(u * 7 + i) * 30
        py = lerp(y0, y1, u) - math.sin(u * math.pi) * 160
        w = 60 + (i * 37 % 60)
        rr(c, px - w / 2, py - 7, w, 14, 7, P(color if i % 3 else TEAL, alpha * (1 - u * 0.3)))
