"""The Rattle explainer: every shot, drawn over its painted background, timed to the words.

    python film.py still <shot-letter|time> [...]   one frame of a shot (its middle) or at a time, to stills/
    python film.py render <out.mp4> [part] [parts]  the picture (no sound); split across processes by part
"""
import math
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import skia

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa
from timeline import Timeline, PART_STARTS  # noqa

WORK = Path("/home/user/work/rattle")
BG_DIR = WORK / "bg"
TIMING = WORK / "voice" / "timing.json"
T = Timeline.load(TIMING) if TIMING.exists() else Timeline.estimate()
XF = 0.6

# anchors in the painted backgrounds (screen coordinates at 1920x1080), set after looking at them
DECK_Y = 524       # the bridge deck in canyon_bridge
STREAM_Y = 705     # water line in stepping_stream
SHELF = (40, 480, 1880, 700)  # the cabinet of ten cubbies in shelf_room: x0, y0, x1, y1
PODIUMS = [(360, 612), (921, 612), (1476, 612)]  # tops of the three podiums in town_square
GATE_X = 1150      # the barrier in inspection_gate

PARTS = {1: "The news", 5: "Who checks the code?", 10: "Testing versus proving", 15: "Why nobody proves their code",
         20: "The tiny inspector", 25: "Three parts in the box", 34: "Two promises", 41: "What it has proved",
         46: "Three catches", 51: "Why it matters", 54: "Coming to our channel"}
PART_COL = {1: CORAL, 5: BLUE, 10: TEAL, 15: AMBER, 20: TEAL, 25: VIOLET, 34: BLUE, 41: GREEN, 46: CORAL, 51: AMBER, 54: BLUE}


# ------------------------------------------------------------------ backgrounds
@lru_cache(maxsize=40)
def bg_image(name, blur=0, dim=0.0):
    f = BG_DIR / f"{name}.jpg"
    if f.exists():
        img = skia.Image.open(str(f))
    else:  # draft stand-in until the painting arrives
        s = skia.Surface(1536, 864)
        c = s.getCanvas()
        c.drawPaint(grad(0xFFCDE7E4, 0xFFF6DCC8, 0, 0, 0, 864))
        text(c, name, 768, 432, 60, 0xFF8899AA)
        img = s.makeImageSnapshot()
    if blur or dim:
        s = skia.Surface(img.width(), img.height())
        c = s.getCanvas()
        p = skia.Paint()
        if blur:
            p.setImageFilter(skia.ImageFilters.Blur(blur, blur, skia.TileMode.kClamp))
        c.drawImage(img, 0, 0, skia.SamplingOptions(), p)
        if dim:
            c.drawPaint(P(0xFFFBF9F4, dim))
        img = s.makeImageSnapshot()
    return img


def bg(c, name, t, t0, t1, z=(1.02, 1.08), pan=(0, 0), blur=0, dim=0.0):
    img = bg_image(name, blur, dim)
    k = clamp((t - t0) / max(t1 - t0, 0.1))
    sc = lerp(z[0], z[1], eio(k)) * max(W / img.width(), H / img.height())
    c.save()
    c.translate(W / 2 + pan[0] * k, H / 2 + pan[1] * k)
    c.scale(sc, sc)
    c.drawImageRect(img, skia.Rect.MakeXYWH(-img.width() / 2, -img.height() / 2, img.width(), img.height()),
                    skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
    c.restore()


def vignette(c, a=0.18):
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeRadial((W / 2, H / 2), W * 0.75, [0x00000000, rgba(0xFF0B1220, a)], [0.55, 1.0]))
    c.drawPaint(p)


L = T.start
E = T.end
w = T.w


# ------------------------------------------------------------------ shots
def shot_A(c, t, t0, t1):  # 1: the news
    bg(c, "town_dawn", t, t0, t1, pan=(-30, 0))
    # Dot rolls in with a paper, then the paper flies to the front
    k = eo(prog(t, t0 + 0.2, 1.6))
    dx = lerp(-200, 560, k)
    dot(c, dx, 760, 1.1, t, (0.6, 0.2))
    fly = eio(prog(t, w(1, "programming") - 0.2, 0.9))
    px, py = lerp(dx + 120, W / 2, fly), lerp(760, 470, fly)
    sc = lerp(0.28, 1.0, fly)
    rot = lerp(-14, -2, fly) + (1 - fly) * math.sin(t * 6) * 6
    c.save()
    c.translate(px, py)
    c.rotate(rot)
    c.scale(sc, sc)
    card(c, -420, -260, 840, 520, 1.0, 0xFFFFFDF6, 16)
    text(c, "THE TOWN GAZETTE", 0, -200, 34, 0xFF6B7385, 1, "fredoka", 500)
    line(c, -370, -180, 370, -180, P(INK, 0.6, 3))
    k2 = prog(t, w(1, "Rattle") - 0.1, 0.5)
    text(c, "RATTLE", 0, -40, 150 * back(k2) if k2 > 0 else 1, INK, k2, "fredoka", 700)
    text(c, "A new programming language from Anthropic", 0, 40, 36, INK, prog(t, w(1, "Rattle") + 0.3, 0.5), "fredoka", 500)
    for i in range(4):
        rr(c, -370 + (i % 2) * 380, 90 + (i // 2) * 60, 360, 14, 7, P(0xFFCED6E0, 1))
        rr(c, -370 + (i % 2) * 380, 112 + (i // 2) * 60, 250, 14, 7, P(0xFFCED6E0, 1))
    c.restore()
    vignette(c)


def shot_B(c, t, t0, t1):  # 2, 3: no proof, no build
    bg(c, "workshop_gate", t, t0, t1)
    a = pop(t, w(2, "rule") - 0.1)
    if a > 0:
        c.save(); c.translate(W / 2, 250); c.scale(a, a)
        label(c, "No proof, no build", 0, 0, 52, INK, 0xFFFFF4D6, 1, 30, "fredoka", 700)
        c.restore()
    # Turbo pushes the code cart up to the closed door
    kx = eo(prog(t, L(2) + 0.2, 2.4))
    tx = lerp(-260, 560, kx)
    cart(c, tx + 330, 990, 0.95, t)
    turbo(c, tx, 990, 0.85, t, "push" if kx < 1 else "idle", look=0.6)
    stop = prog(t, w(2, "built") - 0.1, 0.5)
    cross(c, tx + 520, 760, 1.4, k=stop)
    # line 3: "tested" crossed, "proved" stamped by Dot
    k3 = prog(t, L(3) - 0.1, 0.4)
    if k3 > 0:
        card(c, W / 2 - 420, 360, 840, 300, k3, 0xFFFFFDF6, 26)
        text(c, "tested", W / 2 - 170, 540, 92, 0xFF6B7385, k3, "kalam")
        s = prog(t, w(3, "tested") + 0.15, 0.35)
        if s > 0:
            line(c, W / 2 - 300, 515, lerp(W / 2 - 300, W / 2 - 40, s), 505, P(RED, k3, 10))
        ph = prog(t, w(3, "Proved") - 0.5, 0.75)
        if ph > 0:
            dot(c, W / 2 + 360, 440, 0.8, t, (-0.6, 0.4), stamp=(ph, GREEN))
        stamp_mark(c, W / 2 + 180, 520, "PROVED", GREEN, prog(t, w(3, "Proved") - 0.08, 0.5))
    vignette(c)


def shot_C(c, t, t0, t1):  # 4: the road map of the video
    bg(c, "town_map", t, t0, t1, z=(1.04, 1.12))
    stops = [("Why", "why", 430, 690, CORAL), ("How", "how", 820, 420, TEAL), ("Inside", "inside", 1180, 660, VIOLET),
             ("Careful", "shouldn", 1530, 380, AMBER)]
    pts = []
    for i, (lab, word, x, y, col) in enumerate(stops):
        ti = w(4, word) - 0.1
        pts.append((x, y, ti))
        if i:
            x0, y0, tp = pts[i - 1]
            k = prog(t, tp + 0.2, ti - tp)
            if k > 0:
                pth = skia.Path()
                pth.moveTo(x0, y0)
                pth.quadTo((x0 + x) / 2, min(y0, y) - 160, x, y)
                me = skia.PathMeasure(pth, False)
                seg = skia.Path()
                me.getSegment(0, me.getLength() * k, seg, True)
                p = P(INK, 0.55, 7)
                p.setPathEffect(skia.DashPathEffect.Make([18, 14], 0))
                c.drawPath(seg, p)
        a = pop(t, ti)
        if a > 0:
            c.save(); c.translate(x, y); c.scale(a, a)
            line(c, 0, 0, 0, -120, P(0xFF8A5A33, 1, 10))
            ground_shadow(c, 0, 0, 90)
            label(c, lab, 0, -150, 46, WHITE, col, 1, 28, "fredoka", 700)
            c.restore()
    # Turbo walks along with the route
    kk = clamp((t - pts[0][2]) / max(pts[-1][2] - pts[0][2], 0.1))
    vignette(c)


def shot_D(c, t, t0, t1):  # 5, 6: AI writes more code than anyone can read
    bg(c, "code_workshop", t, t0, t1)
    grow = eo(prog(t, w(5, "faster") - 0.6, (E(6) - w(5, "faster"))))
    paper_pile(c, 1180, 990, lerp(60, 640, grow), t, 1.0, 1, 200)
    paper_pile(c, 1420, 990, lerp(30, 520, grow), t, 1.0, 3, 180)
    code_ribbon(c, 640, 560, 1260, 520, t, prog(t, L(5) + 0.3, 1.0))
    turbo(c, 520, 1000, 0.95, t, "type", look=0.5)
    k = prog(t, L(6) - 0.2, 0.6)
    ax = lerp(2100, 1680, eo(k))
    asha(c, ax, 1010, 1.05, t, "hold", look=-0.8, mood="worried" if t > w(6, "sure") - 0.3 else "happy", flip=True)
    if k > 0:
        # a tiny magnifying glass in her hands
        circle(c, ax - 22, 790, 20, P(0xFFBFE6F2, 0.7 * k))
        circle(c, ax - 22, 790, 20, P(0xFF3D475A, k, 5))
        line(c, ax - 8, 806, ax + 6, 830, P(0xFF3D475A, k, 7))
    q = pop(t, w(6, "checks") - 0.1)
    if q > 0:
        c.save(); c.translate(ax - 70, 520); c.scale(q, q)
        label(c, "Who checks it?", 0, 0, 44, INK, WHITE, 1, 26, "fredoka", 700)
        c.restore()
    vignette(c)


def machine(c, x, y, t, alpha=1.0, running=False):
    """The test machine: a box with a funnel on the left and a chute on the right; (x, y) is its foot."""
    ground_shadow(c, x, y, 420, 0.25 * alpha)
    rr(c, x - 170, y - 300, 340, 300, 40, shadowed(grad(0xFF6C8BF5, 0xFF3F5ED6, 0, y - 300, 0, y, alpha), 8, 16, 0.25))
    rr(c, x - 120, y - 250, 240, 120, 22, P(0xFF1D2433, alpha))
    for i in range(3):
        on = running and (int(t * 6) + i) % 3 == 0
        circle(c, x - 60 + i * 60, y - 190, 16, P(GREEN if on else 0xFF3D475A, alpha))
    text(c, "TEST", x, y - 50, 44, WHITE, alpha, "fredoka", 700)
    c.drawPath(path([(x - 260, y - 380), (x - 170, y - 380), (x - 150, y - 300), (x - 175, y - 300)], True), P(0xFF4B6BE0, alpha))
    c.drawPath(path([(x + 170, y - 120), (x + 330, y - 60), (x + 330, y - 30), (x + 170, y - 80)], True), P(0xFF4B6BE0, alpha))


def ball_path(u, x, y):
    """Where a test ball is, u 0..1: rolls in from the left, drops into the funnel, comes out of the chute."""
    if u < 0.4:
        k = u / 0.4
        return lerp(-80, x - 215, k), y - 420 - math.sin(k * math.pi) * 40, 1
    if u < 0.6:
        return x, y - 200, 0  # inside
    k = (u - 0.6) / 0.4
    return lerp(x + 210, x + 560, k), lerp(y - 90, y - 30, k) - math.sin(k * math.pi) * 30, 1


def shot_E(c, t, t0, t1):  # 7, 8, 9: tests check the cases somebody thought of
    bg(c, "test_lab", t, t0, t1)
    mx, my = 860, 930
    trap = prog(t, w(8, "slips") - 0.4, 0.4)
    # the trapdoor gap behind the machine
    if trap > 0:
        c.drawOval(skia.Rect.MakeXYWH(1240 - 120 * trap, 930, 240 * trap, 50 * trap), P(0xFF1D2433, 0.9))
    machine(c, mx, my, t, running=t < E(7) + 1)
    for i in range(3):
        st = w(7, "inputs") - 0.6 + i * 0.75
        u = clamp((t - st) / 2.4)
        if u > 0:
            bx, by, vis = ball_path(u, mx, my)
            if vis and u < 1:
                circle(c, bx, by, 30, shadowed(P([CORAL, AMBER, TEAL][i]), 3, 6, 0.25))
            if u >= 1:
                circle(c, mx + 560 + i * 70, my - 30, 30, P([CORAL, AMBER, TEAL][i]))
                tick(c, mx + 560 + i * 70, my - 100, 0.8, k=prog(t, st + 2.4, 0.5))
    # line 8: an odd case goes round the side and drops through the gap
    st = w(8, "nobody") - 0.3
    u = clamp((t - st) / 2.2)
    if u > 0:
        star_x = lerp(-60, 1240, eo(min(u * 1.2, 1)))
        star_y = lerp(880, 950, u) + (lerp(0, 320, clamp((u - 0.8) / 0.2) ** 2) if u > 0.8 else 0) - abs(math.sin(u * 14)) * 30
        star(c, star_x, star_y, 34, VIOLET, 1 - clamp((u - 0.9) / 0.1), t)
    q = pop(t, w(8, "thought") - 0.1)
    if q > 0 and t < E(8) + 0.4:
        c.save(); c.translate(1250, 420); c.scale(q, q)
        label(c, "Cases nobody thought of", 0, 0, 40, INK, WHITE, 1, 26, "fredoka", 700)
        c.restore()
    # line 9: they multiply
    k9 = prog(t, w(9, "grows") - 0.8, 2.0)
    if k9 > 0:
        for i in range(int(18 * k9)):
            u = ((t * 0.35 + i * 0.137) % 1.0)
            star(c, lerp(-60, 1240, u), 900 + (i % 4) * 22 - abs(math.sin(u * 20 + i)) * 26, 22 + (i % 3) * 6,
                 [VIOLET, CORAL, BLUE][i % 3], 0.9, t + i)
    vignette(c)


def star(c, x, y, r, color, alpha, t):
    pts = []
    for i in range(10):
        a = i * math.pi / 5 + t * 2
        rr_ = r if i % 2 == 0 else r * 0.48
        pts.append((x + math.cos(a) * rr_, y + math.sin(a) * rr_))
    c.drawPath(path(pts, True), shadowed(P(color, alpha), 3, 6, 0.25 * alpha))


def shot_F(c, t, t0, t1):  # 10, 11: the bridge and the trucks
    shake = 0
    if t > w(11, "windy") - 0.2:
        shake = math.sin(t * 40) * 4 * (1 - prog(t, E(11), 0.6))
    c.save()
    c.translate(shake, 0)
    bg(c, "canyon_bridge", t, t0, t1, z=(1.0, 1.04))
    for i, col in enumerate((CORAL, AMBER, BLUE)):
        st = w(10, "three") - 0.2 + i * 0.9
        u = clamp((t - st) / 3.0)
        if 0 < u < 1:
            truck(c, lerp(-120, 2040, u), DECK_Y, 0.8, col, t)
        if u > 0.55:
            tick(c, 620 + i * 340, DECK_Y - 170, 1.0, k=prog(t, st + 1.65, 0.6))
    if t > L(11) - 0.3:
        k = eo(prog(t, w(11, "fourth") - 0.4, 1.4))
        truck(c, lerp(-300, 250, k), DECK_Y + 4, 0.9, 0xFF8E5BD6, t, big=True)
        wk = prog(t, w(11, "windy") - 0.3, 0.4)
        for i in range(6):
            yy = 220 + i * 70
            xx = (t * 900 + i * 337) % 2400 - 300
            line(c, xx, yy, xx + 160, yy, P(WHITE, 0.75 * wk, 6))
        q = pop(t, w(11, "nothing") - 0.2)
        if q > 0:
            c.save(); c.translate(330, 300); c.scale(q, q)
            circle(c, 0, 0, 70, shadowed(P(WHITE), 6, 14, 0.25))
            text(c, "?", 0, 30, 100, VIOLET, 1, "fredoka", 700)
            c.restore()
    c.restore()
    vignette(c)


def shot_G(c, t, t0, t1):  # 12: proving is what the engineer does with a pencil
    bg(c, "drafting_room", t, t0, t1)
    asha(c, 560, 1020, 1.1, t, "write", look=0.8)
    k = prog(t, L(12) + 0.3, 0.6)
    bx, by, bw, bh = 700, 170, 1000, 640
    card(c, bx, by, bw, bh, k, 0xFF234A8C, 18)
    if k > 0:
        gp = P(0xFFFFFFFF, 0.12 * k, 1.5)
        for gx in range(bx + 40, bx + bw, 40):
            line(c, gx, by + 20, gx, by + bh - 20, gp)
        for gy in range(by + 40, by + bh, 40):
            line(c, bx + 20, gy, bx + bw - 20, gy, gp)
        d = prog(t, L(12) + 0.8, w(12, "step") + 2.0 - L(12) - 0.8)
        wp = P(WHITE, 0.95, 5)
        # bridge drawing: deck, arch, supports, then a load arrow and the numbers
        segs = [((760, 560), (1640, 560)), ((800, 700), (800, 560)), ((1600, 700), (1600, 560))]
        for i, (a, b) in enumerate(segs):
            kk = clamp(d * 3 - i * 0.5)
            if kk > 0:
                line(c, a[0], a[1], lerp(a[0], b[0], kk), lerp(a[1], b[1], kk), wp)
        ka = clamp(d * 1.6 - 0.6)
        if ka > 0:
            pth = skia.Path(); pth.moveTo(800, 700); pth.quadTo(1200, 380, 1600, 700)
            me = skia.PathMeasure(pth, False); seg = skia.Path(); me.getSegment(0, me.getLength() * ka, seg, True)
            c.drawPath(seg, wp)
            for i in range(9):
                x = 860 + i * 85
                if ka > (i + 1) / 10:
                    line(c, x, 560, x, 560 + 160 * (1 - ((x - 1200) / 400) ** 2) * 0.0 + 70 - abs(x - 1200) * 0.12, P(WHITE, 0.7, 3))
        for i, s in enumerate(["any truck up to 40 t", "any wind it was built for", "so: it holds"]):
            text(c, s, bx + 60, 280 + i * 62, 44, WHITE, prog(t, w(12, "step") + 0.4 + i * 0.6, 0.4), "kalam", align="l")
        a = pop(t, w(12, "limit") - 0.2)
        if a > 0:
            c.save(); c.translate(1420, 760); c.scale(a, a)
            label(c, "Any truck up to 40 t", 0, 0, 40, INK, 0xFFFFF4D6, 1, 24, "fredoka", 700)
            c.restore()
        if d > 0:
            px, py = lerp(760, 1640, d % 1.0), 560 + math.sin(t * 9) * 8
            pencil(c, px + 30, py - 40)
    vignette(c)


def pencil(c, x, y, s=1.0):
    c.save(); c.translate(x, y); c.rotate(35); c.scale(s, s)
    rr(c, -12, -110, 24, 100, 4, P(AMBER))
    c.drawPath(path([(-12, -10), (12, -10), (0, 20)], True), P(0xFFF3D2A7))
    c.drawPath(path([(-4, 8), (4, 8), (0, 20)], True), P(INK))
    rr(c, -12, -124, 24, 16, 4, P(CORAL))
    c.restore()


def shot_H(c, t, t0, t1):  # 13: tests talk about the trucks you tried; a proof about every truck
    bg(c, "canyon_bridge", t, t0, t1, blur=14, dim=0.35)
    k = prog(t, L(13), 0.5)
    for side, (x0, col, lab, wd) in enumerate([(120, CORAL, "Test", "tried"), (1000, TEAL, "Proof", "every")]):
        kk = pop(t, w(13, "proof") - 0.5) if side else pop(t, L(13) + 0.1)
        if kk <= 0:
            continue
        card(c, x0, 170, 800, 680, kk, WHITE, 30)
        label(c, lab, x0 + 400, 250, 46, WHITE, col, kk, 30, "fredoka", 700)
        if side == 0:
            for i in range(3):
                truck(c, x0 + 170 + i * 230, 650, 0.75, [CORAL, AMBER, BLUE][i], t, kk)
                tick(c, x0 + 170 + i * 230, 480, 0.8, GREEN, kk, k=prog(t, w(13, "tried") + i * 0.25, 0.5))
        else:
            c.save()
            c.clipRect(skia.Rect.MakeXYWH(x0 + 10, 300, 780, 520))
            for i in range(14):
                u = (t * 0.22 + i / 7) % 2.0
                x = x0 + 900 - u * 520
                row = i % 2
                truck(c, x, 560 + row * 200, 0.62, [CORAL, AMBER, BLUE, VIOLET, GREEN][i % 5], t + i, kk, big=(i % 4 == 3))
                tick(c, x, 420 + row * 200, 0.55, GREEN, kk)
            c.restore()
    vignette(c)


def shot_I(c, t, t0, t1):  # 14: code works the same way
    bg(c, "drafting_room", t, t0, t1, blur=16, dim=0.4)
    fx, fy = W / 2, 560
    k = pop(t, L(14) - 0.2)
    if k > 0:
        c.save(); c.translate(fx, fy); c.scale(k, k)
        rr(c, -190, -150, 380, 300, 40, shadowed(grad(0xFF8A63E6, 0xFF5E3BC4, 0, -150, 0, 150), 10, 22, 0.3))
        text(c, "your code", 0, 22, 56, WHITE, 1, "fredoka", 700)
        c.restore()
    few = t < w(14, "proof") - 0.3
    n = 3 if few else 16
    for i in range(n):
        st = (w(14, "handful") - 0.6 + i * 0.7) if few else (w(14, "proof") - 0.3 + i * 0.22)
        u = (t - st) / 2.0
        if u <= 0:
            continue
        if not few:
            u = u % 1.6
        lab = str([3, 8, 15][i]) if few else str((i * 37 + 5) % 997)
        if u < 0.45:
            x, y = lerp(120, fx - 200, u / 0.45), fy + (i % 3 - 1) * 90 * (1 - u / 0.45)
        elif u < 0.55:
            continue
        else:
            kk = clamp((u - 0.55) / 0.45)
            x, y = lerp(fx + 200, 1800, kk), fy + (i % 3 - 1) * 110 * kk
        if u <= 1.0 or not few:
            label(c, lab, x, y, 36, INK, WHITE, 1, 18, "fredoka", 700)
            if u > 0.55:
                tick(c, x + 70, y - 40, 0.55)
    if few and t > w(14, "inputs"):
        pass
    vignette(c)


def shot_J(c, t, t0, t1):  # 15, 16: proofs by hand were slow and rare
    bg(c, "library_tower", t, t0, t1)
    paper_pile(c, 760, 1000, 420, t, 1, 2, 200)
    paper_pile(c, 1450, 1000, 560, t, 1, 5, 220)
    asha(c, 1080, 1010, 1.0, t, "think", look=0.2, mood="worried")
    # calendar pages fly off
    k = prog(t, w(15, "slow") - 0.3, 99)
    if k > 0:
        for i in range(8):
            u = ((t - w(15, "slow")) * 0.5 + i * 0.125) % 1.0
            x = 1650 - u * 1500 + math.sin(u * 9 + i) * 60
            y = 260 + i * 25 + math.sin(u * 6) * 80
            c.save(); c.translate(x, y); c.rotate(u * 360 + i * 40)
            rr(c, -40, -48, 80, 96, 8, P(WHITE, 0.95 * (1 - u * 0.3)))
            rr(c, -40, -48, 80, 24, 8, P(RED, 0.9 * (1 - u * 0.3)))
            text(c, str(1 + (i * 7) % 28), 0, 30, 36, INK, 0.9, "fredoka", 600)
            c.restore()
    # line 16: the places where proof was used
    for i, (ic, wd) in enumerate([("plane", "aircraft"), ("heart", "medical")]):
        a = pop(t, w(16, wd) - 0.2)
        if a <= 0:
            continue
        x = 760 + i * 680
        c.save(); c.translate(x, 330); c.scale(a, a)
        card(c, -150, -130, 300, 260, 1, WHITE, 30)
        (plane if ic == "plane" else heart)(c, 0, -10)
        circle(c, 110, -110, 34, shadowed(P(AMBER), 3, 8, 0.25))
        tick(c, 110, -110, 0.75, AMBER)
        c.restore()
    vignette(c)


def plane(c, x, y):
    c.drawPath(path([(x - 100, y + 8), (x + 90, y - 6), (x + 110, y), (x + 90, y + 8), (x - 100, y + 18)], True), P(BLUE))
    c.drawPath(path([(x - 10, y + 4), (x - 60, y + 80), (x - 30, y + 80), (x + 30, y + 6)], True), P(0xFF4B86F2))
    c.drawPath(path([(x - 10, y + 4), (x - 50, y - 60), (x - 24, y - 60), (x + 28, y + 2)], True), P(0xFF4B86F2))
    c.drawPath(path([(x - 90, y + 8), (x - 110, y - 40), (x - 90, y - 40), (x - 70, y + 8)], True), P(BLUE))


def heart(c, x, y):
    pth = skia.Path()
    pth.moveTo(x, y + 70)
    pth.cubicTo(x - 120, y - 10, x - 60, y - 90, x, y - 30)
    pth.cubicTo(x + 60, y - 90, x + 120, y - 10, x, y + 70)
    c.drawPath(pth, P(CORAL))
    c.drawPath(path([(x - 70, y), (x - 30, y), (x - 15, y - 30), (x + 5, y + 30), (x + 20, y), (x + 70, y)]), P(WHITE, 1, 6))


def shot_K(c, t, t0, t1):  # 17: the proof is much longer than the program
    bg(c, "library_tower", t, t0, t1, blur=14, dim=0.3)
    k = pop(t, L(17) - 0.2)
    tilt = eo(prog(t, w(17, "longer") - 0.2, 0.8)) * 14
    cx, cy = W / 2, 300
    c.save(); c.translate(0, (1 - k) * 200)
    rr(c, cx - 14, cy, 28, 660, 8, P(0xFF8A5A33))
    c.drawPath(path([(cx - 160, 960), (cx + 160, 960), (cx, 900)], True), P(0xFF6E4728))
    c.save(); c.translate(cx, cy); c.rotate(tilt)
    rr(c, -560, -12, 1120, 24, 12, P(0xFF8A5A33))
    c.restore()
    circle(c, cx, cy, 22, P(0xFF6E4728))
    for side in (-1, 1):
        ex, ey = cx + side * 520 * math.cos(math.radians(tilt)), cy + side * 520 * math.sin(math.radians(tilt))
        px, py = ex, ey + 260
        line(c, ex, ey, px - 110, py, P(0xFF6B7385, 1, 4))
        line(c, ex, ey, px + 110, py, P(0xFF6B7385, 1, 4))
        c.drawOval(skia.Rect.MakeXYWH(px - 130, py - 20, 260, 40), P(0xFFB8C4D6))
        if side < 0:
            card(c, px - 80, py - 130, 160, 110, 1, WHITE, 14)
            text(c, "program", px, py - 62, 32, BLUE, 1, "fredoka", 700)
        else:
            grow = eo(prog(t, L(17), 1.2))
            hh = 420 * grow
            paper_pile(c, px, py - 18, hh, t, 1, 4, 220)
            if grow > 0.5:
                label(c, "proof", px, py - 18 - hh - 50, 36, WHITE, VIOLET, 1, 22, "fredoka", 700)
    c.restore()
    vignette(c)


def shot_L(c, t, t0, t1):  # 18: AI can help write the proof
    bg(c, "library_tower", t, t0, t1, z=(1.08, 1.12))
    clean = eo(prog(t, w(18, "help") - 0.4, 2.5))
    paper_pile(c, 1400, 1000, lerp(560, 40, clean), t, 1, 5, 220)
    k = eo(prog(t, L(18) + 0.2, 1.4))
    turbo(c, lerp(-200, 820, k), 1010, 0.95, t, "write2" if k >= 1 else "roll", look=0.4)
    if k >= 1:
        for i in range(2):
            ky = (t * 1.6 + i * 0.5) % 1.0
            rr(c, 600 - i * 0 + (1 if i else -1) * 260 - 60, 360 - ky * 120, 120, 26, 8, P([BLUE, VIOLET][i], 1 - ky))
        for i, (lab, col, x) in enumerate([("code", BLUE, 480), ("proof", VIOLET, 1160)]):
            a = pop(t, w(18, "code") - 0.2 + i * 1.0)
            if a > 0:
                c.save(); c.translate(x, 270); c.scale(a, a)
                label(c, lab, 0, 0, 42, WHITE, col, 1, 26, "fredoka", 700)
                c.restore()
    vignette(c)


def shot_M(c, t, t0, t1):  # 19, 20: the builder and the tiny inspector
    bg(c, "inspection_gate", t, t0, t1)
    kx = eo(prog(t, L(19) + 0.3, 2.6))
    tx = lerp(-300, 560, kx)
    cart(c, tx + 330, 1000, 0.9, t)
    turbo(c, tx, 1000, 0.9, t, "push" if kx < 1 else "idle", look=0.7)
    a = pop(t, w(19, "checker") - 0.3)
    if a > 0:
        dot(c, GATE_X + 180, 760, 1.15 * a, t, (-0.7 if t < L(20) + 2 else math.sin(t * 2) * 0.8, 0.2), mood="stern")
        if t < E(19) + 0.3:
            c.save(); c.translate(GATE_X + 180, 560); c.scale(a, a)
            label(c, "small, strict checker", 0, 0, 36, WHITE, TEAL, 1, 22, "fredoka", 700)
            c.restore()
    # line 20: sizes compared
    for i, (lab, x, y, col, wd) in enumerate([("fast, sometimes wrong", 560, 380, ORANGE, "builder"),
                                              ("never tired, no shortcuts", GATE_X + 180, 560, TEAL, "inspector")]):
        b = pop(t, w(20, wd) - 0.1)
        if b > 0:
            c.save(); c.translate(x, y); c.scale(b, b)
            label(c, lab, 0, 0, 36, WHITE, col, 1, 22, "fredoka", 700)
            c.restore()
    vignette(c)


def shot_N(c, t, t0, t1):  # 21, 22: every step must follow the rules
    bg(c, "stepping_stream", t, t0, t1, z=(1.02, 1.05))
    n, x0, dx = 7, 260, 230
    missing = 4
    second = t > w(22, "So") - 0.2
    stones = []
    for i in range(n):
        x = x0 + i * dx
        stones.append(x)
        if i == missing and not second and t > L(22) - 0.3:
            continue
        sa = pop(t, L(21) + 0.2 + i * 0.12)
        if sa <= 0:
            continue
        c.drawOval(skia.Rect.MakeXYWH(x - 85 * sa, STREAM_Y - 22, 170 * sa, 52), P(0xFF7E8A96))
        c.drawOval(skia.Rect.MakeXYWH(x - 85 * sa, STREAM_Y - 32, 170 * sa, 48), P(0xFFA9B4BF))
    # Dot hops from stone to stone; each glows green when checked
    if t < L(22) - 0.3:
        hop = clamp((t - w(21, "step") + 0.6) / 0.45)
    elif not second:
        hop = clamp((t - L(22)) / 0.45)
    else:
        hop = clamp((t - w(22, "So")) / 0.3)
    hop = min(hop, n - 1 if second or t < L(22) - 0.3 else missing - 1 + 0.0)
    if t < L(22) - 0.3 or second:
        hop = min(hop, n - 1)
    i0 = int(hop)
    fr = hop - i0
    for i in range(min(i0 + 1, n)):
        if i == missing and not second and t > L(22) - 0.3:
            continue
        c.drawOval(skia.Rect.MakeXYWH(stones[i] - 70, STREAM_Y - 26, 140, 30), P(GREEN, 0.55))
    dx_ = lerp(stones[i0], stones[min(i0 + 1, n - 1)], eio(fr))
    dy_ = STREAM_Y - 130 - math.sin(fr * math.pi) * 90
    dot(c, dx_, dy_, 0.9, t, (0.7, 0.4), hover=False)
    if not second and t > L(22) - 0.3:
        if hop >= missing - 1:
            q = pop(t, w(22, "missing") - 0.1)
            cross(c, stones[missing], STREAM_Y - 140, 1.2, k=prog(t, w(22, "missing"), 0.5))
            stamp_mark(c, W / 2, 300, "NO", RED, prog(t, w(22, "no") - 0.1, 0.5), size=90)
    if second:
        stamp_mark(c, W / 2, 300, "PROVED", GREEN, prog(t, w(22, "trust", 1) - 0.4, 0.5), size=90)
    q = pop(t, w(21, "question") - 0.1)
    if q > 0 and t < E(21) + 0.3:
        c.save(); c.translate(W / 2, 230); c.scale(q, q)
        label(c, "Does every step follow the rules?", 0, 0, 44, INK, WHITE, 1, 28, "fredoka", 700)
        c.restore()
    vignette(c)


def shot_O(c, t, t0, t1):  # 23, 24: your job moves up a level
    bg(c, "whiteboard_office", t, t0, t1)
    rules = ["The bridge holds any", "truck up to 40 t."]
    k = prog(t, w(23, "write") - 0.3, 1.6)
    for i, s in enumerate(rules):
        text(c, typed(s, clamp(k * 2 - i)), 720, 230 + i * 90, 72, BLUE, 1, "kalam", align="l")
    asha(c, 640, 1020, 1.05, t, "write" if 0 < k < 1 else "point", look=0.9)
    turbo(c, 1260, 1010, 0.75, t, "nod" if t > w(23, "must") else "idle", look=-0.6)
    dot(c, 1560, 760, 0.85, t, (-0.8, -0.3))
    # line 24: bricks swap for one blueprint
    b = prog(t, w(24, "brick") - 0.3, 0.6)
    bp = prog(t, w(24, "blueprint") - 0.3, 0.6)
    if b > 0:
        for i in range(9):
            x = 880 + (i % 3) * 70 - (i // 3) * 0
            y = 960 - (i // 3) * 40
            rr(c, x, y - 40 * (1 - bp) - 400 * bp, 64, 34, 4, P(CORAL, b * (1 - bp)))
    if bp > 0:
        a = back(bp)
        c.save(); c.translate(980, 880); c.scale(a, a); c.rotate(-6)
        rr(c, -130, -90, 260, 180, 10, shadowed(P(0xFF234A8C), 6, 12, 0.25))
        line(c, -100, 40, 100, 40, P(WHITE, 0.9, 4))
        c.drawPath(path([(-100, 40), (-100, -20), (0, -60), (100, -20), (100, 40)]), P(WHITE, 0.9, 4))
        c.restore()
    vignette(c)


def shot_P(c, t, t0, t1):  # 25, 26, 27: open the box; part one
    bg(c, "workbench", t, t0, t1)
    o = eo(prog(t, w(25, "box") - 0.4, 1.0))
    bx, by = W / 2, 820
    trays = [("1  Rattle", "the language", BLUE), ("2  AnTT", "the checker", TEAL), ("3  x86 model", "the chip", VIOLET)]
    rr(c, bx - 520, by - 40, 1040, 260, 30, shadowed(grad(0xFFE36A5F, 0xFFB8403A, 0, by - 40, 0, by + 220), 10, 20, 0.3))
    rr(c, bx - 480, by + 40, 960, 16, 8, P(0xFF9E3530, 0.6))
    for hx_ in (bx - 380, bx + 340):
        rr(c, hx_, by + 90, 40, 70, 10, P(0xFFB8C4D6))
        rr(c, hx_ + 8, by + 100, 24, 30, 6, P(0xFF6B7385))
    for i, (a, sub, col) in enumerate(trays):
        ky = eo(prog(t, w(25, "box") - 0.1 + i * 0.25, 0.7))
        x = bx - 500 + i * 340
        y = by - 30 - ky * (160 + i * 0)
        rr(c, x, y, 320, 150, 22, shadowed(P(col), 6, 14, 0.25))
        if ky > 0.5:
            text(c, a, x + 160, y + 70, 42, WHITE, 1, "fredoka", 700)
            text(c, sub, x + 160, y + 118, 32, WHITE, 0.9, "fredoka", 500)
    # lid lifts away
    if o < 1:
        rr(c, bx - 540, by - 100 - o * 260, 1080, 60, 26, P(0xFFC0413D, 1 - o))
    # part one: the language (26) and its speed (27)
    k = prog(t, L(26) - 0.3, 0.6)
    if k > 0:
        dim = min(k, 1 - prog(t, E(27) + 0.4, 0.5))
        card(c, 220, 120, 1480, 420, dim, WHITE, 30)
        items = [("compiler", "compiler"), ("library", "standard"), ("examples", "examples")]
        for i, (lab, wd) in enumerate(items):
            a = pop(t, w(26, wd) - 0.2)
            if a > 0:
                x = 400 + i * 300
                c.save(); c.translate(x, 290); c.scale(a * dim, a * dim)
                rr(c, -90, -80, 180, 130, 24, P([BLUE, TEAL, AMBER][i], 1))
                icon_for(c, lab)
                text(c, lab, 0, 110, 34, INK, 1, "fredoka", 600)
                c.restore()
        r = prog(t, w(26, "Rust") - 0.2, 0.5) * dim
        if r > 0:
            card(c, 1290, 190, 370, 220, r, 0xFF1D2433, 18)
            code = ["fn at(&self, i)", "  -> &T", "{ ... }"]
            for j, s in enumerate(code):
                text(c, s, 1318, 255 + j * 48, 30, 0xFF9FE8FF, r, "mono", align="l")
        s = prog(t, w(27, "debug") - 0.3, 0.5) * dim
        if s > 0:
            card(c, 400, 560, 1120, 150, s, WHITE, 24)
            stopwatch(c, 500, 635, 52, t, s)
            bar = eo(prog(t, w(27, "faster") - 0.3, 0.6))
            text(c, "goal", 610, 610, 30, 0xFF6B7385, s, "fredoka", 600, align="l")
            rr(c, 610, 630, 600 * bar, 34, 17, P(GREEN, s))
            text(c, "debug builds about 10x faster than Rust", 610, 692, 30, INK, s * bar, "fredoka", 600, align="l")
    vignette(c)


def icon_for(c, lab):
    if lab == "compiler":
        rr(c, -50, -50, 100, 70, 12, P(WHITE, 0.95))
        for i in range(3):
            line(c, -34, -30 + i * 20, 20 - i * 10, -30 + i * 20, P(BLUE, 1, 6))
    elif lab == "library":
        for i in range(4):
            rr(c, -56 + i * 30, -60 + (i % 2) * 8, 24, 80 - (i % 2) * 8, 4, P(WHITE, 0.95))
    else:
        for i in range(3):
            rr(c, -50 + i * 14, -56 + i * 14, 80, 56, 8, P(WHITE, 0.6 + i * 0.15))


def stopwatch(c, x, y, r, t, a):
    circle(c, x, y, r, P(WHITE, a))
    circle(c, x, y, r, P(INK, a, 6))
    rr(c, x - 10, y - r - 18, 20, 16, 4, P(INK, a))
    ang = t * 6
    line(c, x, y, x + math.sin(ang) * r * 0.75, y - math.cos(ang) * r * 0.75, P(RED, a, 5))


def shot_Q(c, t, t0, t1):  # 28: AnTT, where checking happens
    bg(c, "dot_office", t, t0, t1)
    a = pop(t, w(28, "AnTT") - 0.2)
    if a > 0:
        c.save(); c.translate(W / 2, 220); c.scale(a, a)
        label(c, "AnTT", 0, 0, 64, WHITE, TEAL, 1, 36, "fredoka", 700)
        c.restore()
        label(c, "a proof assistant", W / 2, 320, 36, INK, WHITE, a, 22, "fredoka", 600)
    ph = ((t - w(28, "checked") + 0.4) / 1.0)
    st = (clamp(ph), GREEN) if ph > 0 else None
    dot(c, 1340, 700, 1.3, t, (-0.8, 0.5), stamp=st)
    k = prog(t, w(28, "rules") - 0.3, 0.6)
    if k > 0:
        card(c, 520, 540, 520, 320, k, 0xFFFFFDF6, 18)
        text(c, "rules", 640, 620, 44, TEAL, k, "kalam")
        text(c, "proofs", 900, 620, 44, VIOLET, prog(t, w(28, "proofs") - 0.2, 0.4), "kalam")
        for i in range(4):
            rr(c, 560, 660 + i * 42, 200 - i * 20, 14, 7, P(0xFFCED6E0, k))
            rr(c, 820, 660 + i * 42, 180 - i * 15, 14, 7, P(0xFFCED6E0, prog(t, w(28, "proofs"), 0.4)))
    stamp_mark(c, 800, 820, "CHECKED", GREEN, prog(t, w(28, "checked") + 0.15, 0.5), size=54)
    vignette(c)


def shot_R(c, t, t0, t1):  # 29: Lean's maths library, 230,000 theorems
    bg(c, "maths_library", t, t0, t1, z=(1.03, 1.1))
    k = prog(t, w(29, "library") - 0.5, 0.5)
    for i in range(30):
        u = (t * 0.12 + i * 0.071) % 1.0
        x = 160 + (i * 211) % 1600
        y = 900 - u * 700
        c.save(); c.translate(x, y); c.rotate(math.sin(t + i) * 12)
        rr(c, -36, -48, 72, 96, 8, P([BLUE, TEAL, VIOLET, AMBER][i % 4], k * (1 - u) * 0.9))
        rr(c, -26, -38, 10, 76, 3, P(WHITE, k * (1 - u) * 0.5))
        c.restore()
    n = eo(prog(t, w(29, "230") - 0.4, 1.6))
    if n > 0:
        card(c, W / 2 - 380, 360, 760, 300, min(1, n * 3), WHITE, 34)
        text(c, f"{int(230000 * n):,}+", W / 2, 520, 130, VIOLET, min(1, n * 3), "fredoka", 700)
        text(c, "theorems, translated and checked", W / 2, 600, 40, INK, prog(t, w(29, "checked") - 0.3, 0.5), "fredoka", 600)
    vignette(c, 0.25)


def shot_S(c, t, t0, t1):  # 30, 31: the chip model; proof down to the bytes
    bg(c, "chip_city", t, t0, t1, z=(1.0, 1.1))
    a = pop(t, w(30, "x86") - 0.2)
    if a > 0 and t < E(30) + 0.6:
        c.save(); c.translate(W / 2, 200); c.scale(a, a)
        label(c, "x86 processor, as maths", 0, 0, 52, WHITE, VIOLET, 1, 32, "fredoka", 700)
        c.restore()
    # rooms of the chip light up in turn
    k = prog(t, L(30) + 0.2, 3.0)
    for i in range(int(40 * k)):
        x = 260 + (i * 337) % 1400
        y = 140 + (i * 191) % 360 + (x - 260) * 0.12
        pul = 0.5 + 0.5 * math.sin(t * 3 + i * 1.3)
        circle(c, x, y, 34, radial(0xFF6FF2FF, 0x006FF2FF, x, y, 34, 0.55 * pul))
        circle(c, x, y, 6, P(0xFFE8FDFF, 0.9))
    # line 31: a line of code slides down, turns into bytes, lands on the chip; Dot follows
    if t > L(31) - 0.2:
        u = clamp((t - w(31, "source") + 0.3) / 3.2)
        sx, sy = lerp(260, 1340, u), lerp(170, 820, u)
        if u < 0.45:
            card(c, sx - 170, sy - 36, 340, 72, 1, 0xFF1D2433, 14)
            text(c, "let x = a + b;", sx, sy + 12, 32, 0xFF9FE8FF, 1, "mono")
        else:
            bts = "48 01 D8 C3"
            card(c, sx - 140, sy - 36, 280, 72, 1, 0xFF1D2433, 14)
            text(c, bts, sx, sy + 12, 34, 0xFFFFD36B, 1, "mono")
        dot(c, sx - 240, sy - 40, 0.7, t, (0.8, 0.4))
        if u >= 1:
            tick(c, 1340, 700, 1.2, k=prog(t, w(31, "bytes") + 1.2, 0.5))
        for i, (lab, wd) in enumerate([("source code", "source"), ("bytes on the chip", "bytes")]):
            b = pop(t, w(31, wd) - 0.1)
            if b > 0:
                c.save(); c.translate([380, 1500][i], [120, 960][i]); c.scale(b, b)
                label(c, lab, 0, 0, 38, INK, WHITE, 1, 24, "fredoka", 700)
                c.restore()
    vignette(c, 0.3)


def shot_T(c, t, t0, t1):  # 32: the recipe translated, nothing lost
    bg(c, "kitchen", t, t0, t1)
    cards = [("Recipe", ["2 cups flour", "1 pinch salt", "bake 20 min"]), ("Recette", ["2 tasses farine", "1 pincee sel", "cuire 20 min"])]
    for i, (title, rows) in enumerate(cards):
        a = pop(t, (L(32) + 0.2) if i == 0 else (w(32, "language") - 0.2))
        if a <= 0:
            continue
        x = 330 + i * 640
        c.save(); c.translate(x + 230, 420); c.scale(a, a); c.rotate(-3 + i * 5)
        card(c, -230, -200, 460, 400, 1, 0xFFFFFDF6, 18)
        text(c, title, 0, -130, 52, [CORAL, BLUE][i], 1, "kalam")
        for j, r in enumerate(rows):
            text(c, r, -190, -50 + j * 64, 38, INK, 1, "kalamr", align="l")
        c.restore()
    ka = prog(t, w(32, "language") + 0.2, 0.8)
    arrow(c, 820, 420, 950, 420, INK, 1, 9, ka)
    # the pinch of salt nearly falls and Dot catches it
    s = clamp((t - w(32, "lost") + 0.6) / 1.2)
    if s > 0:
        sx, sy = 1140, lerp(430, 760, eo(min(s * 1.4, 1)))
        circle(c, sx, sy, 14, P(WHITE))
        circle(c, sx, sy, 14, P(0xFF9AA5B4, 1, 3))
        dot(c, lerp(1500, 1150, eo(min(s * 1.6, 1))), 860, 0.9, t, (-0.5, -0.8))
    d = pop(t, w(32, "kitchen") - 0.2)
    if d > 0:
        c.save(); c.translate(1600, 620); c.scale(d, d)
        c.drawOval(skia.Rect.MakeXYWH(-140, -30, 280, 60), P(WHITE))
        c.drawOval(skia.Rect.MakeXYWH(-110, -80, 220, 100), P(0xFFE0A15A))
        tick(c, 120, -110, 0.9)
        c.restore()
    vignette(c)


def shot_U(c, t, t0, t1):  # 33: Linux boots on it; programs run on top
    bg(c, "chip_city", t, t0, t1, z=(1.1, 1.16), pan=(-60, 0))
    screens = [("Linux boots", "linux", 0), ("compilers", "compilers", 1), ("Python", "Python", 2), ("Java", "Java", 3)]
    for i, (lab, wd, j) in enumerate(screens):
        a = pop(t, w(33, wd) - 0.2)
        if a <= 0:
            continue
        x, y = 330 + i * 420, 420 + (i % 2) * 90
        c.save(); c.translate(x, y); c.scale(a, a)
        rr(c, -170, -120, 340, 240, 22, shadowed(P(0xFF1D2433), 8, 18, 0.35))
        rr(c, -150, -100, 300, 180, 12, P(0xFF0F1626))
        if i == 0:
            for r in range(5):
                rr(c, -130, -80 + r * 30, 80 + (r * 47) % 170, 12, 6, P(GREEN, 0.9 if (t * 4 - r) > 0 else 0.2))
        else:
            rr(c, -130, -80, 260, 26, 8, P([0, BLUE, AMBER, CORAL][i], 0.9))
            for r in range(3):
                rr(c, -130, -36 + r * 32, 200 - r * 40, 12, 6, P(WHITE, 0.6))
        text(c, lab, 0, 170, 38, WHITE, 1, "fredoka", 700)
        c.restore()
    vignette(c, 0.3)


def fcard(c, x, y, a, t, glow=0.0):
    """The function card used for requires and ensures."""
    c.save(); c.translate(x, y); c.scale(a, a)
    card(c, -330, -110, 660, 220, 1, 0xFF1D2433, 26)
    text(c, "fn item_at(slot)", 0, -30, 50, 0xFF9FE8FF, 1, "mono")
    text(c, "{ hand over the item }", 0, 50, 36, 0xFFB8C4D6, 1, "mono")
    if glow:
        rr(c, -330, -110, 660, 220, 26, P(GREEN, glow, 8))
    c.restore()


def shot_V(c, t, t0, t1):  # 34, 35: two promises
    bg(c, "shelf_room", t, t0, t1, blur=16, dim=0.35)
    a = pop(t, w(34, "function") - 0.3)
    if a > 0:
        fcard(c, W / 2, 560, a, t)
    for i, (word, sub, col, side, line_word) in enumerate([("requires", "the caller promises", BLUE, -1, ("requires", 35)),
                                                          ("ensures", "the function promises", TEAL, 1, ("ensures", 35))]):
        b = pop(t, w(34, "promises") - 0.2 + i * 0.25)
        if b <= 0:
            continue
        filled = t > w(35, line_word[0]) - 0.2
        x, y = W / 2 + side * 560, 300
        c.save(); c.translate(x, y); c.scale(b, b)
        card(c, -260, -100, 520, 200, 1, WHITE, 40)
        c.drawPath(path([(-side * 120, 90), (-side * 40, 90), (-side * 170, 170)], True), P(WHITE))
        if filled:
            f = prog(t, w(35, line_word[0]) - 0.2, 0.4)
            text(c, word, 0, 0, 64, col, f, "mono")
            text(c, sub, 0, 62, 34, INK, f, "fredoka", 600)
        c.restore()
    # who promises: caller on the left (Asha), the function on the right
    if t > w(35, "caller") - 0.4:
        asha(c, lerp(-100, 240, eo(prog(t, w(35, "caller") - 0.4, 0.8))), 1020, 0.9, t, "point", look=0.8)
    vignette(c)


def shelf_slots():
    x0, y0, x1, y1 = SHELF
    sw = (x1 - x0) / 10
    return [(x0 + sw * (i + 0.5), y0, y1) for i in range(10)], sw


def shot_W(c, t, t0, t1):  # 36, 37, 38: the numbered shelf
    bg(c, "shelf_room", t, t0, t1, z=(1.0, 1.03))
    slots, sw = shelf_slots()
    for i, (x, y0, y1) in enumerate(slots):
        a = pop(t, L(36) + 0.4 + i * 0.07)
        if a > 0:
            c.save(); c.translate(x, y0 - 44); c.scale(a, a)
            circle(c, 0, 0, 30, shadowed(P(WHITE), 3, 8, 0.25))
            text(c, str(i), 0, 13, 36, INK, 1, "fredoka", 700)
            c.restore()
    asha(c, 230, 1040, 0.9, t, "point" if t > w(36, "exists") - 1.5 else "idle", look=0.8)
    # asks for slot 12: no such slot
    if L(36) < t < L(37) - 0.2:
        b = pop(t, w(36, "exists") - 0.9)
        if b > 0:
            c.save(); c.translate(1720, 250); c.scale(b, b)
            label(c, "slot 12?", 0, 0, 44, INK, WHITE, 1, 26, "fredoka", 700)
            c.restore()
            if t > w(36, "exists") - 0.3:
                label(c, "no such slot", 1720, 340, 38, WHITE, RED, prog(t, w(36, "exists") - 0.3, 0.3), 24, "fredoka", 700)
    # slot 4: the arm brings exactly that item
    if t > L(37) - 0.2:
        x4 = slots[4][0]
        u = clamp((t - w(37, "exactly") + 0.8) / 1.6)
        hx = lerp(1900, x4, eo(min(u * 2, 1)))
        hy = lerp(300, (slots[4][1] + slots[4][2]) / 2, eo(min(u * 2, 1)))
        if u > 0.5:
            hy = lerp((slots[4][1] + slots[4][2]) / 2, 900, eo((u - 0.5) * 2))
            hx = lerp(x4, 900, eo((u - 0.5) * 2))
        if u > 0:
            line(c, 1980, 200, hx + 60, hy - 60, P(0xFF5B677D, 1, 26))
            circle(c, hx + 60, hy - 60, 18, P(0xFF3D475A))
            line(c, hx + 60, hy - 60, hx, hy, P(0xFF5B677D, 1, 22))
            circle(c, hx, hy, 26, P(ORANGE))
            if u > 0.5:
                rr(c, hx - 40, hy + 10, 80, 70, 12, shadowed(P(AMBER), 4, 8, 0.25))
                text(c, "4", hx, hy + 60, 40, WHITE, 1, "fredoka", 700)
        label(c, "slot 4", 1720, 250, 44, INK, WHITE, pop(t, L(37)), 26, "fredoka", 700)
        if u >= 1:
            tick(c, 960, 800, 1.0, k=prog(t, w(37, "exactly") + 0.8, 0.5))
    # line 38: the guard packs up, the green stamp stays
    if t > L(38) - 0.3:
        g = prog(t, w(38, "doesn") - 0.2, 1.2)
        gx = lerp(1620, 2100, eo(g))
        dot(c, gx, 860, 0.9, t, (0.8, 0.0), mood="calm")
        if g < 0.2:
            label(c, "guard: checks every time", gx, 720, 30, WHITE, 0xFF6B7385, 1, 18, "fredoka", 600)
        stamp_mark(c, 1280, 900, "PROVED ONCE", GREEN, prog(t, w(38, "once") - 0.1, 0.5), size=58)
    vignette(c)


def shot_X(c, t, t0, t1):  # 39: every call, everywhere
    bg(c, "town_dusk", t, t0, t1, z=(1.02, 1.1))
    k = prog(t, w(39, "every") - 0.6, 2.2)
    for i in range(int(60 * k)):
        x = 140 + (i * 389) % 1640
        y = 260 + (i * 211) % 640
        a = prog(t, w(39, "every") - 0.6 + i * 0.035, 0.3)
        circle(c, x, y, 26, P(GREEN, 0.25 * a))
        circle(c, x, y, 11, P(0xFFB7F5CF, a))
    a = pop(t, w(39, "build") - 0.2)
    if a > 0:
        c.save(); c.translate(W / 2, 200); c.scale(a, a)
        label(c, "Both promises proved, or no build", 0, 0, 48, INK, WHITE, 1, 30, "fredoka", 700)
        c.restore()
    vignette(c, 0.25)


def shot_Y(c, t, t0, t1):  # 40: reading past the end of a list is ruled out
    bg(c, "shelf_room", t, t0, t1, z=(1.0, 1.0))
    slots, sw = shelf_slots()
    x1 = SHELF[2] - 110
    u = clamp((t - w(40, "reading") + 0.5) / 1.4)
    wall = prog(t, w(40, "end") - 0.2, 0.4)
    hx = lerp(700, x1 + 130, eo(u))
    if wall > 0:
        hx = min(hx, x1 + 22 - 14 * math.sin(clamp((t - w(40, "end")) * 3) * math.pi))
    hy = (SHELF[1] + SHELF[3]) / 2
    line(c, 0, hy - 160, hx - 60, hy - 60, P(0xFF5B677D, 1, 26))
    line(c, hx - 60, hy - 60, hx, hy, P(0xFF5B677D, 1, 22))
    circle(c, hx, hy, 26, P(ORANGE))
    if wall > 0:
        rr(c, x1 + 50, SHELF[1] - 40, 26, SHELF[3] - SHELF[1] + 80, 13, P(GREEN, 0.85 * wall))
        c.drawRect(skia.Rect.MakeXYWH(x1 + 63, SHELF[1] - 40, 160, SHELF[3] - SHELF[1] + 80), grad(GREEN, 0x002DB46B, x1 + 63, 0, x1 + 223, 0, 0.35 * wall))
    a = pop(t, w(40, "ruled") - 0.2)
    if a > 0:
        c.save(); c.translate(W / 2, 220); c.scale(a, a)
        label(c, "ruled out before it runs", 0, 0, 48, WHITE, GREEN, 1, 30, "fredoka", 700)
        c.restore()
    vignette(c)


def shot_Z(c, t, t0, t1):  # 41-45: the three demos
    bg(c, "town_square", t, t0, t1, z=(1.0, 1.05))
    labs = [("a compiler", "compiler"), ("a decompressor", "decompressor"), ("a ray tracer", "ray")]
    for i, (px, py) in enumerate(PODIUMS):
        lab, wd = labs[i]
        a = pop(t, w([42, 43, 44][i], wd) - 0.3)
        if a <= 0:
            continue
        c.save(); c.translate(px, py); c.scale(a, a)
        [gadget_compiler, gadget_zip, gadget_ray][i](c, t)
        c.restore()
        label(c, lab, px, py + 120, 36, INK, WHITE, a, 22, "fredoka", 700)
        if i == 1 and t > w(43, "half") - 0.3:
            b = pop(t, w(43, "half") - 0.3)
            c.save(); c.translate(px, py - 330); c.scale(b, b)
            label(c, "about 1.5x as fast", 0, 0, 40, WHITE, GREEN, 1, 26, "fredoka", 700)
            label(c, "early benchmark", 0, 72, 28, INK, WHITE, 1, 18, "fredoka", 600)
            c.restore()
    for i, (px, py) in enumerate(PODIUMS):
        stamp_mark(c, px + 90, py - 230, "PROVED", GREEN, prog(t, w(45, "proved") - 0.3 + i * 0.25, 0.5), size=40)
    a = pop(t, w(41, "impressive") - 0.2)
    if a > 0 and t < L(42):
        c.save(); c.translate(W / 2, 200); c.scale(a, a)
        label(c, "Proved with Rattle", 0, 0, 52, WHITE, GREEN, 1, 30, "fredoka", 700)
        c.restore()
    vignette(c, 0.22)


def gadget_compiler(c, t):
    rr(c, -110, -200, 220, 170, 26, shadowed(P(BLUE), 6, 14, 0.3))
    for i in range(3):
        u = (t * 0.8 + i / 3) % 1.0
        if u < 0.5:
            text(c, "+*", lerp(-190, -110, u * 2), -110, 40, AMBER, 1, "fredoka", 700)
        else:
            rr(c, lerp(110, 190, (u - 0.5) * 2), -130, 30, 30, 6, P(TEAL))
    text(c, "code", 0, -95, 36, WHITE, 1, "fredoka", 700)


def gadget_zip(c, t):
    u = (math.sin(t * 2.5) + 1) / 2
    hgt = lerp(60, 170, u)
    rr(c, -90, -30 - hgt, 180, hgt, 14, shadowed(P(0xFFC99A5B), 6, 14, 0.3))
    line(c, -90, -30 - hgt / 2, 90, -30 - hgt / 2, P(0xFF8A5A33, 1, 5))
    for i in range(int(u * 6)):
        rr(c, -70 + (i % 3) * 50, -70 - hgt - (i // 3) * 40 - u * 20, 36, 26, 6, P([BLUE, TEAL, AMBER][i % 3], u))


def gadget_ray(c, t):
    rr(c, -120, -200, 240, 170, 20, shadowed(P(0xFF1D2433), 6, 14, 0.3))
    circle(c, 40, -110, 40, radial(0xFFBFE6FF, 0xFF2F6FED, 25, -125, 50))
    pts = [(-120, -190), (40, -110), (-80, -60), (110, -50)]
    u = (t * 0.6) % 1.0
    n = int(u * 4) + 1
    for i in range(min(n, len(pts) - 1)):
        line(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], P(0xFFFFE07A, 0.9, 5))


def shot_AA(c, t, t0, t1):  # 46-50: three catches and the assumptions
    bg(c, "construction", t, t0, t1, z=(1.02, 1.06))
    flags = [("1", "research preview", "First"), ("2", "the rule must be right", "Second"), ("3", "very early", "Third")]
    dot(c, 330, 760, 1.2, t, (0.8, -0.2), mood="stern")
    for i, (n, lab, wd) in enumerate(flags):
        ln = [47, 48, 49][i]
        a = pop(t, (w(46, "three") + i * 0.3) if t < L(47) else w(ln, wd) - 0.2)
        if a <= 0:
            continue
        x, y = 640 + i * 400, 300
        active = (t >= L(ln) - 0.3 and t < L(ln + 1) - 0.3) or t < L(47)
        c.save(); c.translate(x, y); c.scale(a, a)
        line(c, -110, -80, -110, 150, P(0xFF6B7385, 1, 8))
        c.drawPath(path([(-106, -80), (130, -40), (-106, 0)], True), P(CORAL if active else 0xFFE8B4A8))
        text(c, n, -60, -24, 44, WHITE, 1, "fredoka", 700)
        if t >= L(47) - 0.3:
            label(c, lab, 10, 110, 34, WHITE if active else INK, INK if active else WHITE, 1, 20, "fredoka", 700)
        c.restore()
    # 47: tape across; 48: bicycle bridge; 49: one road sign; 50: the scroll
    if L(47) - 0.3 < t < L(48) - 0.3:
        k = prog(t, w(47, "production") - 0.6, 0.6)
        for j in range(2):
            c.save(); c.translate(W / 2 + 120, 760 + j * 90); c.rotate(-4 + j * 7)
            rr(c, -620 * k, -30, 1240 * k, 60, 6, P(AMBER))
            for s in range(-10, 11):
                if abs(s * 60) < 600 * k:
                    c.drawPath(path([(s * 60, -30), (s * 60 + 30, -30), (s * 60 - 10, 30), (s * 60 - 40, 30)], True), P(INK, 0.85))
            c.restore()
        text(c, "not for production", W / 2 + 120, 640, 48, INK, k, "fredoka", 700)
    if L(48) - 0.3 < t < L(49) - 0.3:
        k = prog(t, w(48, "wrong") - 0.3, 0.5)
        card(c, 760, 560, 700, 360, k, WHITE, 26)
        text(c, "Rule: a bridge for bicycles", 1110, 640, 40, BLUE, k, "kalam")
        stamp_mark(c, 1110, 740, "PROVED", GREEN, prog(t, w(48, "happily") - 0.1, 0.5), size=48)
        tk = eo(prog(t, w(48, "wrong", 1) - 0.4, 1.0))
        truck(c, lerp(560, 960, tk), 900, 0.7, 0xFF8E5BD6, t, k, big=True)
        if tk > 0.8:
            text(c, "?!", 1290, 880, 70, RED, prog(t, w(48, "wrong", 1) + 0.4, 0.3), "fredoka", 700)
    if L(49) - 0.3 < t < L(50) - 0.3:
        k = pop(t, w(49, "x86") - 0.3)
        if k > 0:
            c.save(); c.translate(1150, 720); c.scale(k, k)
            line(c, 0, 0, 0, 220, P(0xFF6B7385, 1, 12))
            rr(c, -230, -80, 460, 120, 18, shadowed(P(0xFF1E7B4F), 6, 12, 0.3))
            text(c, "x86-64 Linux only", 0, -2, 42, WHITE, 1, "fredoka", 700)
            c.restore()
        b = pop(t, w(49, "source") - 0.3)
        if b > 0:
            c.save(); c.translate(1500, 520); c.scale(b, b)
            label(c, "build it yourself", 0, 0, 38, INK, WHITE, 1, 24, "fredoka", 700)
            c.restore()
    if t > L(50) - 0.3:
        k = eo(prog(t, w(50, "openly") - 0.4, 0.9))
        card(c, 760, 450, 760, 80 + 440 * k, 1, 0xFFFFF7E6, 16)
        rr(c, 740, 430, 800, 40, 20, P(0xFFD9B77A))
        rr(c, 740, 450 + 80 + 440 * k - 10, 800, 40, 20, P(0xFFD9B77A))
        rows = ["Assumptions", "the processor has no bugs", "the kernel has no bugs", "the model matches the hardware"]
        for j, r in enumerate(rows):
            a = prog(t, w(50, "openly") + 0.1 + j * 0.5, 0.4) * k
            text(c, r, 1140, 540 + j * 92, 50 if j == 0 else 40, INK if j == 0 else 0xFF4A5468, a, "kalam")
    vignette(c)


def shot_AB(c, t, t0, t1):  # 51-53: why it matters
    bg(c, "hill_sunrise", t, t0, t1, z=(1.0, 1.08), pan=(0, -20))
    turbo(c, 600, 1030, 0.75, t, "nod" if t > w(52, "answer") else "idle", look=0.5)
    dot(c, 1000, 780, 0.9, t, (-0.6, 0.2), stamp=(clamp(((t - L(52)) % 1.6) / 1.0), GREEN) if t > L(52) else None)
    asha(c, 1360, 1040, 0.95, t, "write" if t > L(53) else "idle", look=-0.5)
    a = pop(t, w(52, "trust") - 0.2)
    if a > 0 and t < L(53) - 0.3:
        c.save(); c.translate(W / 2, 220); c.scale(a, a)
        label(c, "Trust code without reading every line", 0, 0, 48, INK, WHITE, 1, 30, "fredoka", 700)
        c.restore()
    k = prog(t, w(53, "saying") - 0.3, 1.2)
    if k > 0:
        card(c, 1080, 170, 700, 300, min(1, k * 3), WHITE, 26)
        text(c, "The skill:", 1430, 250, 40, 0xFF6B7385, min(1, k * 3), "fredoka", 600)
        text(c, typed("say exactly what", k), 1430, 330, 56, BLUE, 1, "kalam")
        text(c, typed("your code must do", clamp(k * 2 - 1)), 1430, 400, 56, BLUE, 1, "kalam")
    vignette(c, 0.2)


LOGO = None


def logo_img():
    global LOGO
    if LOGO is None:
        LOGO = skia.Image.open("/home/user/gennoor-tech/public/logos/gennoor-tech-logo-horizontal-transparent_1200x410_email-signature.png")
    return LOGO


def shot_AC(c, t, t0, t1):  # 54-56 and the end card
    bg(c, "stage", t, t0, t1, z=(1.0, 1.04))
    a = pop(t, w(54, "teach") - 0.3)
    if a > 0:
        c.save(); c.translate(W / 2, 400); c.scale(a, a)
        card(c, -460, -190, 920, 380, 1, WHITE, 36)
        label(c, "Coming to our channel", 0, -115, 32, WHITE, BLUE, 1, 22, "fredoka", 700)
        text(c, "Rattle, end to end", 0, 5, 80, INK, 1, "fredoka", 700)
        text(c, "from your first program to your first proof", 0, 85, 36, 0xFF4A5468, 1, "fredoka", 600)
        c.restore()
    turbo(c, 300, 1050, 0.68, t, "wave" if t > L(56) else "idle", look=0.4)
    dot(c, 1530, 820, 0.85, t, (-0.4, 0.1))
    asha(c, 1730, 1060, 0.82, t, "wave" if t > L(56) else "idle", look=-0.6)
    b = pop(t, w(55, "bell") - 0.3)
    if b > 0:
        ring = math.sin(t * 18) * 14 * (1 - prog(t, w(55, "bell") + 1.4, 0.6))
        c.save(); c.translate(720, 730); c.scale(b, b); c.rotate(ring)
        circle(c, 0, 0, 85, shadowed(P(AMBER), 6, 14, 0.3))
        pth = skia.Path()
        pth.moveTo(-40, 28); pth.quadTo(-42, -48, 0, -50); pth.quadTo(42, -48, 40, 28); pth.lineTo(50, 38); pth.lineTo(-50, 38); pth.close()
        c.drawPath(pth, P(WHITE))
        circle(c, 0, 50, 11, P(WHITE))
        c.restore()
    p = pop(t, w(55, "playlist") - 0.3)
    if p > 0:
        c.save(); c.translate(1180, 730); c.scale(p, p)
        card(c, -230, -100, 460, 200, 1, WHITE, 24)
        text(c, "Course playlist", -200, -50, 32, INK, 1, "fredoka", 700, align="l")
        for i in range(4):
            k = prog(t, w(55, "playlist") + i * 0.25, 0.4)
            rr(c, -200 + i * 104, -22, 90, 60, 10, P([BLUE, TEAL, VIOLET, AMBER][i], k))
            rr(c, -200 + i * 104, 50, 70, 10, 5, P(0xFFCED6E0, k))
        c.restore()
    s = pop(t, w(56, "website") - 0.3)
    if s > 0:
        img = logo_img()
        lw = 460
        lh = lw * img.height() / img.width()
        c.save(); c.translate(W / 2, 112); c.scale(s, s)
        c.drawImageRect(img, skia.Rect.MakeXYWH(-lw / 2, -lh / 2, lw, lh), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        c.restore()
        c.save(); c.translate(W / 2, 990); c.scale(s, s)
        label(c, "gennoor.com", 0, 0, 50, WHITE, BLUE, 1, 40, "fredoka", 700)
        c.restore()
    e = pop(t, E(56) + 0.8)
    if e > 0:
        c.save(); c.translate(W / 2, 890); c.scale(e, e)
        label(c, "Subscribe and press the bell", 0, 0, 42, WHITE, RED, 1, 32, "fredoka", 700)
        c.restore()
    vignette(c, 0.15)


SHOTS = [("A", [1], shot_A), ("B", [2, 3], shot_B), ("C", [4], shot_C), ("D", [5, 6], shot_D), ("E", [7, 8, 9], shot_E),
         ("F", [10, 11], shot_F), ("G", [12], shot_G), ("H", [13], shot_H), ("I", [14], shot_I), ("J", [15, 16], shot_J),
         ("K", [17], shot_K), ("L", [18], shot_L), ("M", [19, 20], shot_M), ("N", [21, 22], shot_N), ("O", [23, 24], shot_O),
         ("P", [25, 26, 27], shot_P), ("Q", [28], shot_Q), ("R", [29], shot_R), ("S", [30, 31], shot_S), ("T", [32], shot_T),
         ("U", [33], shot_U), ("V", [34, 35], shot_V), ("W", [36, 37, 38], shot_W), ("X", [39], shot_X), ("Y", [40], shot_Y),
         ("Z", [41, 42, 43, 44, 45], shot_Z), ("AA", [46, 47, 48, 49, 50], shot_AA), ("AB", [51, 52, 53], shot_AB),
         ("AC", [54, 55, 56], shot_AC)]


def windows():
    out = []
    for i, (key, lines, fn) in enumerate(SHOTS):
        s = 0.0 if i == 0 else T.start(lines[0]) - (0.75 if lines[0] in PART_STARTS else 0.35)
        out.append([key, s, None, fn, lines])
    for i in range(len(out)):
        out[i][2] = out[i + 1][1] if i + 1 < len(out) else T.duration
    return out


WIN = windows()


def chapter(c, t):
    for n, title in PARTS.items():
        if n == 1:
            continue
        s = T.start(n) - 0.5
        k = prog(t, s, 0.5) * (1 - prog(t, s + 4.2, 0.5))
        if k <= 0:
            continue
        col = PART_COL[n]
        x = lerp(-420, 70, eo(prog(t, s, 0.6)))
        wdt = text_w(title, 38, "fredoka", 700) + 110
        card(c, x, 56, wdt, 70, k, WHITE, 35)
        circle(c, x + 42, 91, 14, P(col, k))
        text(c, title, x + 70, 104, 38, INK, k, "fredoka", 700, align="l")


def frame(c, t):
    idx = max(i for i, s in enumerate(WIN) if s[1] <= t or i == 0)
    key, s, e, fn, _ = WIN[idx]
    if idx > 0 and t < s + XF:
        pk, ps, pe, pfn, _ = WIN[idx - 1]
        pfn(c, t, ps, pe)
        c.saveLayerAlpha(None, int(255 * eio((t - s) / XF)))
        fn(c, t, s, e)
        c.restore()
    else:
        fn(c, t, s, e)
    chapter(c, t)
    # fade in from white at the very start and out at the very end
    if t < 0.6:
        c.drawPaint(P(CREAM, 1 - t / 0.6))
    if t > T.duration - 1.0:
        c.drawPaint(P(0xFF0B1220, clamp((t - (T.duration - 1.0)) / 1.0)))


def still(spec, out_dir=WORK / "stills"):
    out_dir.mkdir(parents=True, exist_ok=True)
    surf = skia.Surface(W, H)
    for sp in spec:
        if sp[0].isalpha():
            win = next(x for x in WIN if x[0] == sp.upper())
            ts = [win[1] + (win[2] - win[1]) * f for f in (0.3, 0.75)]
        else:
            ts = [float(sp)]
        for tt in ts:
            c = surf.getCanvas()
            c.clear(WHITE)
            frame(c, tt)
            surf.makeImageSnapshot().save(str(out_dir / f"{sp}-{tt:07.2f}.jpg"), skia.kJPEG, 85)
            print(out_dir / f"{sp}-{tt:07.2f}.jpg")


def render(out, part=0, parts=1):
    n = int(T.duration * FPS)
    a, b = n * part // parts, n * (part + 1) // parts
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS),
                           "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
    surf = skia.Surface(W, H)
    info = skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)
    for f in range(a, b):
        c = surf.getCanvas()
        c.clear(WHITE)
        frame(c, f / FPS)
        arr = surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)
        ff.stdin.write(arr.tobytes())
        if (f - a) % 300 == 0:
            print(f"part {part}: {f - a}/{b - a}", flush=True)
    ff.stdin.close()
    ff.wait()


if __name__ == "__main__":
    if sys.argv[1] == "still":
        still(sys.argv[2:])
    elif sys.argv[1] == "render":
        render(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0, int(sys.argv[4]) if len(sys.argv) > 4 else 1)
    elif sys.argv[1] == "windows":
        for k, s, e, fn, lines in WIN:
            print(f"{k:3s} {s:7.2f} {e:7.2f} {lines}")
