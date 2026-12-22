"""The Rattle story film (version 2): two engineers talk through a near miss, cut like a film.

    python film2.py still <time> [...]      frames to stills/
    python film2.py render <out.mp4> [part] [parts]
    python film2.py shots                    the shot list with times
"""
import os
import json
import math
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import skia

sys.path.insert(0, str(Path(__file__).parent.parent / "rattle"))
from kit import *  # noqa  (easing, paints, text, labels, ticks, trucks)

WORK = Path(os.environ.get("RATTLE_WORK", "/home/user/work/rattle2"))
ART = WORK / "art"
TL = json.loads((WORK / "timeline.json").read_text())
LINES = {ln["id"]: ln for ln in TL["lines"]}
DUR = TL["duration"]
BAR = 64  # letterbox

# anchors in the paintings (screen coordinates), set after looking at them
DECK_Y = 472
SCREEN = (575, 228, 1405, 755)       # the laptop's black screen: x0, y0, x1, y1
SHELF = (20, 545, 1895, 785)
CRATES = [(475, 700), (950, 700), (1475, 700)]
PEDESTALS = [(325, 770), (950, 770), (1575, 770)]


def L(i):
    return LINES[f"{i:02d}"]["start"]


def E(i):
    return LINES[f"{i:02d}"]["end"]


def wt(i, word, occ=0):
    """When a word of line i is said. Falls back to its place in the written line when the recogniser wrote it
    another way (numbers as digits, names), so a cue never goes missing."""
    import re
    nz = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
    ln = LINES[f"{i:02d}"]
    tgt, seen = nz(word), 0
    for x in ln["words"]:
        if nz(x["w"]).startswith(tgt):
            if seen == occ:
                return x["start"]
            seen += 1
    said = [nz(x) for x in ln["text"].split()]
    hits = [k for k, x in enumerate(said) if x.startswith(tgt)]
    if not hits:
        raise KeyError(f"{i}: {word}")
    k = hits[min(occ, len(hits) - 1)] / max(len(said), 1)
    return ln["start"] + (ln["end"] - ln["start"]) * k


def amp(t):
    """How loud the voice is at t (0..1), from the mix's envelope."""
    i = int(t * 50)
    return float(AMP[i]) if 0 <= i < len(AMP) else 0.0


AMP = np.load(WORK / "amp.npy") if (WORK / "amp.npy").exists() else np.zeros(1)


# ------------------------------------------------------------------ images
@lru_cache(maxsize=60)
def img(name, blur=0, dark=0.0):
    p = ART / f"{name}.png"
    if p.exists():
        im = skia.Image.open(str(p))
    else:
        s = skia.Surface(1536, 1024)
        c = s.getCanvas()
        c.drawPaint(grad(0xFF2B3550, 0xFF6B7385, 0, 0, 0, 1024))
        text(c, name, 768, 512, 60, WHITE)
        im = s.makeImageSnapshot()
    if blur or dark:
        s = skia.Surface(im.width(), im.height())
        c = s.getCanvas()
        p2 = skia.Paint()
        if blur:
            p2.setImageFilter(skia.ImageFilters.Blur(blur, blur, skia.TileMode.kClamp))
        c.drawImage(im, 0, 0, skia.SamplingOptions(), p2)
        if dark:
            c.drawPaint(P(0xFF05080F, dark))
        im = s.makeImageSnapshot()
    return im


SAMP = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)


def bg(c, name, k, z0=1.0, z1=1.06, fx=0.5, fy=0.5, blur=0, dark=0.0, pan=(0, 0)):
    """Background covering the frame; k 0..1 through the shot; zooms toward (fx, fy) of the frame."""
    im = img(name, blur, dark)
    s = lerp(z0, z1, k) * max(W / im.width(), H / im.height())
    cx, cy = W * fx, H * fy
    c.save()
    c.translate(cx + pan[0] * k, cy + pan[1] * k)
    c.scale(s, s)
    c.translate(-im.width() / 2 - (cx - W / 2) / s, -im.height() / 2 - (cy - H / 2) / s)
    c.drawImage(im, 0, 0, SAMP)
    c.restore()


CHAR_H = 900


FLIP = {"meera_explain"}


def person(c, name, x, y, h=CHAR_H, t=0.0, talking=False, alpha=1.0, flip=False, dim=0.0):
    """A character picture standing with its feet at (x, y), h pixels tall; breathes, and moves a little while talking."""
    im = img(name)
    flip = flip ^ (name in FLIP)
    s = h / im.height()
    a = amp(t) if talking else 0.0
    breathe = 1 + 0.006 * math.sin(t * 1.9)
    bob = -a * 6
    tilt = (math.sin(t * 7.3) * 0.5 + math.sin(t * 3.1) * 0.4) * a
    c.save()
    c.translate(x, y + bob)
    c.rotate(tilt)
    c.scale(s * (-1 if flip else 1), s * breathe)
    ground = skia.Paint(AntiAlias=True)
    ground.setShader(skia.GradientShader.MakeRadial((0, 0), im.width() * 0.42, [rgba(0xFF000000, 0.45 * alpha), 0x00000000]))
    c.save()
    c.scale(1, 0.12)
    c.drawCircle(0, 0, im.width() * 0.42, ground)
    c.restore()
    p = skia.Paint(AntiAlias=True)
    if alpha < 1:
        p.setAlphaf(alpha)
    if dim:
        p.setColorFilter(skia.ColorFilters.Matrix([1 - dim * 0.4, 0, 0, 0, 0, 0, 1 - dim * 0.4, 0, 0, 0, 0, 0, 1 - dim * 0.35, 0, 0, 0, 0, 0, 1, 0]))
    c.drawImage(im, -im.width() / 2, -im.height() * 0.985, SAMP, p)
    c.restore()


def name_tag(c, t, t0, who, role, x, y, col):
    k = prog(t, t0, 0.5) * (1 - prog(t, t0 + 3.6, 0.5))
    if k <= 0:
        return
    xx = x + (1 - eo(prog(t, t0, 0.6))) * -60
    text(c, who, xx, y, 46, WHITE, k, "fredoka", 700, align="l")
    line(c, xx, y + 16, xx + 220 * eo(prog(t, t0 + 0.1, 0.6)), y + 16, P(col, k, 5))
    text(c, role, xx, y + 58, 30, 0xFFDDE3EE, k, "fredoka", 500, align="l")


def hud(c, s, x, y, col, k, size=40, blink=False, t=0.0):
    if k <= 0:
        return
    a = k * ((0.55 + 0.45 * (math.sin(t * 9) > 0)) if blink else 1)
    w = text_w(s, size, "mono") + 48
    rr(c, x - w / 2, y - size * 0.95, w, size * 1.6, 12, P(0xFF05080F, 0.72 * k))
    rr(c, x - w / 2, y - size * 0.95, w, size * 1.6, 12, P(col, a, 3))
    text(c, s, x, y + size * 0.28, size, col, a, "mono")


# ------------------------------------------------------------------ dialogue staging
POSES = {  # line -> (meera pose, kabir pose)
    3: ("meera_headset", None), 5: ("meera_headset", None),
    2: (None, "kabir_shock"), 4: (None, "kabir_shock"),
}
DEFAULT_SPEAK = {"meera": "meera_explain", "kabir": "kabir_ask"}
DEFAULT_LISTEN = {"meera": "meera_arms", "kabir": "kabir"}
KABIR_POSE = {8: "kabir_laptop", 10: "kabir_happy", 14: "kabir", 30: "kabir_laptop", 36: "kabir_laptop", 46: "kabir_laptop",
              53: "kabir_laptop", 60: "kabir_happy", 65: "kabir", 39: "kabir_ask"}
MEERA_POSE = {18: "meera_point", 54: "meera_point", 33: "meera_explain", 11: "meera_explain"}


def poses(i, who):
    m = MEERA_POSE.get(i, DEFAULT_SPEAK["meera"] if who == "meera" else DEFAULT_LISTEN["meera"])
    k = KABIR_POSE.get(i, DEFAULT_SPEAK["kabir"] if who == "kabir" else DEFAULT_LISTEN["kabir"])
    return m, k


def dialogue(c, t, k, i, who, scene, mode):
    """mode: 'two' (both, wide) or 'single' (the speaker, close)."""
    pm, pk = poses(i, who)
    if mode == "two":
        bg(c, scene, k, 1.0, 1.05, 0.5, 0.55)
        person(c, pk, 600, 1060, CHAR_H, t, who == "kabir", dim=0.0 if who == "kabir" else 0.25)
        person(c, pm, 1330, 1060, CHAR_H * 1.02, t + 2, who == "meera", dim=0.0 if who == "meera" else 0.25)
    else:
        right = who == "meera"
        bg(c, scene, k, 1.25, 1.3, 0.62 if right else 0.38, 0.5, blur=10)
        if right:
            person(c, pk, 330, 1480, CHAR_H * 1.45, t, False, dim=0.55)
            person(c, pm, 1240, 1560, CHAR_H * 1.6, t + 2, True)
        else:
            person(c, pm, 1590, 1480, CHAR_H * 1.45, t + 2, False, dim=0.55)
            person(c, pk, 700, 1560, CHAR_H * 1.6, t, True)


# ------------------------------------------------------------------ inserts
def laptop_screen(c, draw, k=1.0):
    x0, y0, x1, y1 = SCREEN
    c.save()
    c.clipRect(skia.Rect.MakeLTRB(x0, y0, x1, y1))
    c.drawPaint(P(0xFF0B1220, 0.92 * k))
    draw(x0, y0, x1, y1)
    c.restore()


def code_lines(c, x0, y0, rows, t, t0, size=30, hi=None, hi_col=RED):
    for j, (s, col) in enumerate(rows):
        a = prog(t, t0 + j * 0.25, 0.3)
        y = y0 + 54 + j * (size * 1.5)
        if hi is not None and j == hi:
            rr(c, x0 + 14, y - size * 1.05, 760, size * 1.45, 6, P(hi_col, 0.28 * a))
        text(c, s, x0 + 30, y, size, col, a, "mono", align="l")


def insert(c, t, k, i, scene):
    if scene == "tunnel":
        bg(c, "tunnel", k, 1.0, 1.12, 0.5, 0.55)
        flick = 0.5 + 0.5 * math.sin(t * 5.5)
        c.drawPaint(P(0xFFFF2020, 0.08 + 0.08 * flick))
        if i == 1:
            hud(c, "TESTS PASSED  1,200 / 1,200", 1440, 230, 0xFF6EF7A1, prog(t, wt(1, "passed") - 0.3, 0.4), 36)
        if i == 6:
            hud(c, "TEST RUN  -  NO PASSENGERS", 1440, 230, 0xFFFFD36B, prog(t, L(6) + 0.6, 0.4), 34)
    elif scene == "train":
        sh = 5 * math.sin(t * 37) * (1 if i == 2 else 0.3)
        c.save(); c.translate(sh, 0)
        bg(c, "train", k, 1.05, 1.12, 0.6, 0.5)
        c.drawPaint(P(0xFFFF1E1E, 0.10 + 0.08 * math.sin(t * 9)))
        person(c, "kabir_shock", 520, 1120, CHAR_H * 1.05, t, True)
        c.restore()
        if i == 2:
            hud(c, "DOORS OPEN", 1420, 260, 0xFFFF5A5A, prog(t, wt(2, "doors") - 0.2, 0.3), 46, True, t)
            hud(c, "40 km/h", 1420, 360, 0xFFFFD36B, prog(t, wt(2, "forty") - 0.2, 0.3), 46)
        if i == 4:
            hud(c, "1,200 TESTS   ALL GREEN", 1400, 260, 0xFF6EF7A1, prog(t, wt(4, "twelve") - 0.2, 0.4), 40)
    elif scene == "control":
        bg(c, "control", k, 1.04, 1.1, 0.45, 0.5)
        person(c, "meera_headset", 1380, 1110, CHAR_H * 1.08, t, True)
        if i == 3:
            spd = max(0, 40 - 40 * eo(prog(t, E(3) + 0.1, 2.2)))
            hud(c, f"{spd:4.0f} km/h", 460, 300, 0xFFFFD36B if spd > 0 else 0xFF6EF7A1, prog(t, L(3), 0.2), 56)
            hud(c, "EMERGENCY BRAKE", 460, 420, 0xFFFF5A5A, prog(t, E(3), 0.2), 40, True, t)
        if i == 5:
            hud(c, "0 km/h   DOORS CLOSED", 470, 300, 0xFF6EF7A1, 1.0, 40)
    elif scene == "title":
        bg(c, "tunnel", k, 1.12, 1.2, 0.5, 0.5, blur=6, dark=0.55)
        a = prog(t, wt(7, "Rattle") - 0.15, 0.25)
        if a > 0:
            sc = lerp(1.35, 1.0, eo(a))
            c.save(); c.translate(W / 2, 560); c.scale(sc, sc)
            text(c, "RATTLE", 0, 0, 230, WHITE, a, "fredoka", 700)
            c.restore()
            text(c, "when AI has to prove its code", W / 2, 680, 54, 0xFFFFD36B, prog(t, wt(7, "Rattle") + 0.5, 0.6), "fredoka", 600)
        else:
            out = 1 - prog(t, wt(7, "Rattle") - 0.45, 0.3)
            text(c, "When AI writes the code,", W / 2, 470, 60, 0xFFDDE3EE, prog(t, L(7) + 0.1, 0.5) * out, "fredoka", 600)
            q = prog(t, wt(7, "who") - 0.2, 0.5)
            text(c, "who proves it's right?", W / 2, 580, 96, WHITE, q * out, "fredoka", 700)
            label(c, "Anthropic's new language", W / 2, 720, 40, INK, 0xFFFFD36B, prog(t, wt(7, "Anthropic") - 0.2, 0.4) * out, 26, "fredoka", 700)
    elif scene == "bridge":
        wind = i == 15
        bg(c, "bridge", k, 1.0, 1.0, 0.5, 0.5)
        if i == 13:
            for j, col in enumerate((CORAL, AMBER, BLUE)):
                st = wt(13, "three") - 0.3 + j * 0.9
                u = clamp((t - st) / 3.4)
                if 0 < u < 1:
                    truck(c, lerp(-100, 2020, u), DECK_Y, 0.42, col, t)
                if u > 0.55:
                    tick(c, 640 + j * 320, DECK_Y - 110, 0.8, k=prog(t, st + 1.9, 0.5))
        if wind:
            kk = eo(prog(t, wt(15, "fourth") - 0.4, 1.6))
            truck(c, lerp(-200, 260, kk), DECK_Y + 2, 0.5, 0xFF8E5BD6, t, big=True)
            wk = prog(t, wt(15, "windy") - 0.3, 0.5)
            for j in range(7):
                yy = 160 + j * 60
                xx = (t * 1100 + j * 337) % 2400 - 300
                line(c, xx, yy, xx + 180, yy, P(WHITE, 0.6 * wk, 5))
        if i == 14:
            dialogue(c, t, k, i, "kabir", "office", "single")
    elif scene == "board":
        bg(c, "board", k, 1.0, 1.06, 0.5, 0.5)
        d = prog(t, L(16) + 0.6, max(0.5, E(16) - L(16) - 1.0))
        pen = P(WHITE, 0.92, 6)
        segs = [((520, 600), (1400, 600)), ((560, 760), (560, 600)), ((1360, 760), (1360, 600))]
        for j, (a_, b_) in enumerate(segs):
            kk = clamp(d * 3 - j * 0.5)
            if kk > 0:
                line(c, a_[0], a_[1], lerp(a_[0], b_[0], kk), lerp(a_[1], b_[1], kk), pen)
        ka = clamp(d * 1.6 - 0.5)
        if ka > 0:
            pth = skia.Path(); pth.moveTo(560, 760); pth.quadTo(960, 420, 1360, 760)
            me = skia.PathMeasure(pth, False); seg = skia.Path(); me.getSegment(0, me.getLength() * ka, seg, True)
            c.drawPath(seg, pen)
        for j, s in enumerate(["any truck up to 40 t", "any wind it was built for", "so: it holds"]):
            text(c, s, 560, 300 + j * 66, 52, WHITE, prog(t, L(16) + 2.2 + j * 1.0, 0.5), "kalam", align="l")
        if i == 17:
            kk = prog(t, wt(17, "every") - 0.3, 0.5)
            label(c, "every case", 1420, 330, 46, INK, 0xFF6EF7A1, kk, 30, "fredoka", 700)
            label(c, "only the cases you tried", 1420, 230, 34, INK, WHITE, prog(t, wt(17, "tried") - 0.3, 0.5), 24, "fredoka", 700)
    elif scene == "archive":
        bg(c, "archive", k, 1.0, 1.1, 0.5, 0.45, pan=(-40, 0))
        if i == 23:
            for j, (nm, wd) in enumerate([("plane", "aircraft"), ("heart", "medical")]):
                a = pop(t, wt(23, wd) - 0.2)
                if a > 0:
                    x = 700 + j * 520
                    c.save(); c.translate(x, 470); c.scale(a, a)
                    card(c, -150, -130, 300, 260, 0.95, WHITE, 26)
                    icon(c, nm)
                    c.restore()
    elif scene == "laptop":
        bg(c, "laptop", k, 1.0, 1.0, 0.5, 0.45)
        laptop_overlay(c, t, i)
    elif scene == "crates":
        bg(c, "crates", k, 1.0, 1.0, 0.5, 0.5)
        names = [("1  Rattle", "the language", BLUE, 35), ("2  AnTT", "the checker", TEAL, 38), ("3  x86 model", "the chip", VIOLET, 41)]
        for j, (a_, b_, col, ln) in enumerate(names):
            kk = pop(t, L(34) + 0.8 + j * 0.5)
            if kk > 0:
                x, y = CRATES[j]
                c.save(); c.translate(x, y); c.scale(kk, kk)
                label(c, a_, 0, 0, 46, WHITE, col, 1, 30, "fredoka", 700)
                text(c, b_, 0, 64, 32, WHITE, 1, "fredoka", 600)
                c.restore()
        if i == 35:
            for j, (lab, wd) in enumerate([("compiler", "compiler"), ("standard library", "standard"), ("examples", "examples")]):
                label(c, lab, 560 + j * 400, 900, 34, INK, WHITE, pop(t, wt(35, wd) - 0.2), 22, "fredoka", 700)
        if i == 37:
            s = prog(t, wt(37, "debug") - 0.3, 0.5)
            card(c, 530, 830, 900, 150, s, WHITE, 24)
            bar = eo(prog(t, wt(37, "faster") - 0.3, 0.6))
            text(c, "goal: debug builds", 570, 882, 32, 0xFF4A5468, s, "fredoka", 600, align="l")
            rr(c, 570, 906, 420 * bar, 34, 17, P(GREEN, s))
            text(c, "~10x faster than Rust", 1020, 936, 32, INK, s * bar, "fredoka", 700, align="l")
        if i == 36:
            dialogue(c, t, k, i, "kabir", "office", "single")
    elif scene == "maths":
        bg(c, "maths", k, 1.02, 1.1, 0.5, 0.5)
        if i == 38:
            label(c, "AnTT  -  a proof assistant", W / 2, 200, 48, WHITE, TEAL, pop(t, wt(38, "assistant") - 0.3), 30, "fredoka", 700)
        if i == 40:
            n = eo(prog(t, wt(40, "two") - 0.4, 1.8))
            if n > 0:
                card(c, W / 2 - 400, 380, 800, 290, min(1, n * 3), 0xFFFFFFFF, 34)
                text(c, f"{int(230000 * n):,}+", W / 2, 540, 130, VIOLET, min(1, n * 3), "fredoka", 700)
                text(c, "theorems, translated and checked", W / 2, 620, 40, INK, prog(t, wt(40, "checked") - 0.3, 0.5), "fredoka", 600)
        if i == 39:
            dialogue(c, t, k, i, "kabir", "office", "single")
    elif scene == "chip":
        bg(c, "chip", k, 1.0, 1.12, 0.5, 0.5)
        if i == 41:
            label(c, "x86 processor, as maths", W / 2, 190, 50, WHITE, VIOLET, pop(t, wt(41, "eighty") - 0.3), 30, "fredoka", 700)
        if i == 43:
            u = clamp((t - wt(43, "source") + 0.3) / 3.4)
            sx, sy = lerp(300, 1500, u), lerp(220, 820, u)
            if u > 0:
                card(c, sx - 190, sy - 40, 380, 80, 1, 0xFF0B1220, 14)
                text(c, "let x = a + b;" if u < 0.5 else "48 01 D8 C3", sx, sy + 12, 34, 0xFF9FE8FF if u < 0.5 else 0xFFFFD36B, 1, "mono")
            if u >= 1:
                tick(c, 1500, 720, 1.2, k=prog(t, wt(43, "bytes") + 1.4, 0.5))
        if i == 45:
            for j, (lab, wd) in enumerate([("Linux boots", "Linux"), ("compilers", "compilers"), ("Python", "Python"), ("Java", "Java")]):
                a = pop(t, wt(45, wd) - 0.2)
                if a > 0:
                    x, y = 330 + j * 420, 440 + (j % 2) * 90
                    c.save(); c.translate(x, y); c.scale(a, a)
                    rr(c, -170, -120, 340, 240, 22, shadowed(P(0xFF0B1220, 0.95), 8, 18, 0.35))
                    for r in range(4):
                        rr(c, -140, -86 + r * 40, 90 + (r * 67 + j * 31) % 170, 14, 7, P([GREEN, BLUE, AMBER, CORAL][j], 0.85))
                    text(c, lab, 0, 170, 38, WHITE, 1, "fredoka", 700)
                    c.restore()
        if i == 42:
            dialogue(c, t, k, i, "kabir", "office", "single")
    elif scene == "kitchen":
        bg(c, "kitchen", k, 1.0, 1.06, 0.5, 0.5)
        for j, (title, rows) in enumerate([("Recipe", ["2 cups flour", "1 pinch salt", "bake 20 min"]), ("Recette", ["2 tasses farine", "...", "cuire 20 min"])]):
            a = pop(t, L(44) + 0.3 if j == 0 else wt(44, "translated") - 0.1)
            if a > 0:
                c.save(); c.translate(560 + j * 760, 430); c.scale(a, a); c.rotate(-3 + j * 6)
                card(c, -240, -200, 480, 400, 1, 0xFFFFFDF6, 18)
                text(c, title, 0, -130, 54, [CORAL, BLUE][j], 1, "kalam")
                for r, s in enumerate(rows):
                    text(c, s, -200, -50 + r * 66, 40, INK if s != "..." else RED, 1, "kalamr", align="l")
                c.restore()
        s = clamp((t - wt(44, "salt") + 0.3) / 1.4)
        if s > 0:
            circle(c, 1320, lerp(420, 900, eo(s)), 16, P(WHITE))
            label(c, "lost on the way", 1320, 300, 36, WHITE, RED, prog(t, wt(44, "lost") - 0.2, 0.4), 22, "fredoka", 700)
    elif scene == "shelf":
        shelf_insert(c, t, k, i)
    elif scene == "gallery":
        bg(c, "gallery", k, 1.0, 1.0, 0.5, 0.5)
        names = [("a compiler", 56), ("a decompressor", 57), ("a ray tracer", 58)]
        for j, (lab, ln) in enumerate(names):
            if t < L(ln) - 0.2 and i < 59:
                continue
            x, y = PEDESTALS[j]
            a = pop(t, L(ln))
            glow = radial(0xFF9FE8FF, 0x009FE8FF, x, y - 120, 200, 0.45 * a)
            c.drawCircle(x, y - 120, 200, glow)
            c.save(); c.translate(x, y - 120); c.scale(a, a)
            hologram(c, j, t)
            c.restore()
            label(c, lab, x, y + 140, 34, INK, WHITE, a, 22, "fredoka", 700)
            if j == 1 and i >= 57:
                label(c, "about 1.5x as fast  (early benchmark)", x, y - 330, 30, WHITE, GREEN, pop(t, wt(57, "half") - 0.3), 20, "fredoka", 700)
            if i >= 59:
                stamp_mark(c, x + 120, y - 260, "PROVED", GREEN, prog(t, wt(59, "proved") - 0.3 + j * 0.25, 0.5), size=40)
    elif scene == "site":
        bg(c, "site", k, 1.0, 1.06, 0.5, 0.5)
        person(c, "meera_explain", 1460, 1080, CHAR_H * 0.98, t, True)
        flags = [("1", "research preview", 61), ("2", "the rule must be right", 62), ("3", "very early", 63)]
        for j, (n, lab, ln) in enumerate(flags):
            a = pop(t, (wt(61, "Three") + j * 0.3) if t < L(62) - 0.3 else (L(ln) + 0.2 if ln > 61 else wt(61, "First") - 0.2))
            if a <= 0:
                continue
            active = (L(ln) - 0.3 <= t < (L(ln + 1) - 0.3)) or (ln == 61 and t < L(62) - 0.3)
            label(c, f"{n}  {lab}" if t > wt(61, "First") - 0.3 or j == 0 else n, 520, 240 + j * 110, 40,
                  WHITE if active else INK, CORAL if active else WHITE, a, 28, "fredoka", 700)
        if i == 64:
            k2 = eo(prog(t, wt(64, "assumptions") - 0.3, 0.8))
            card(c, 160, 600, 820, 80 + 300 * k2, 0.96, 0xFFFFF7E6, 16)
            for r, s in enumerate(["Assumptions, written down", "the chip has no bugs", "the system behaves as modelled"]):
                text(c, s, 570, 680 + r * 90, 46 if r == 0 else 38, INK, prog(t, wt(64, "assumptions") + 0.3 + r * 0.6, 0.4) * k2, "kalam")
    elif scene == "night":
        bg(c, "night", k, 1.0, 1.15, 0.5, 0.5)
        if i == 68:
            person(c, "kabir_laptop", 560, 1100, CHAR_H * 1.0, t, True)
            hud(c, "requires: train stopped", 1300, 300, 0xFF6EF7A1, prog(t, wt(68, "requires") - 0.2, 0.4), 40)
        if i == 69:
            label(c, "Rattle, end to end", W / 2, 440, 80, INK, WHITE, pop(t, wt(69, "teach") - 0.3), 44, "fredoka", 700)
            text(c, "from your first program to your first proof", W / 2, 560, 40, WHITE, prog(t, wt(69, "first") - 0.3, 0.5), "fredoka", 600)
            label(c, "Coming to our channel", W / 2, 320, 34, WHITE, BLUE, pop(t, wt(69, "channel") - 0.3), 24, "fredoka", 700)
    elif scene == "end":
        end_card(c, t, k)


def icon(c, nm):
    if nm == "plane":
        c.drawPath(path([(-110, 8), (90, -6), (110, 0), (90, 8), (-110, 18)], True), P(BLUE))
        c.drawPath(path([(-10, 4), (-60, 80), (-30, 80), (30, 6)], True), P(0xFF4B86F2))
        c.drawPath(path([(-10, 4), (-50, -60), (-24, -60), (28, 2)], True), P(0xFF4B86F2))
    else:
        pth = skia.Path(); pth.moveTo(0, 70); pth.cubicTo(-120, -10, -60, -90, 0, -30); pth.cubicTo(60, -90, 120, -10, 0, 70)
        c.drawPath(pth, P(CORAL))
        c.drawPath(path([(-70, 0), (-30, 0), (-15, -30), (5, 30), (20, 0), (70, 0)]), P(WHITE, 1, 6))


def hologram(c, j, t):
    col = 0xFF9FE8FF
    if j == 0:
        for r in range(4):
            u = (t * 0.7 + r / 4) % 1.0
            rr(c, lerp(-150, 110, u), -60 + r * 30, 40, 18, 5, P(col, 0.9))
        rr(c, -70, -90, 140, 150, 16, P(col, 0.85, 4))
    elif j == 1:
        u = (math.sin(t * 2.5) + 1) / 2
        hh = lerp(40, 150, u)
        rr(c, -80, 40 - hh, 160, hh, 12, P(col, 0.85, 4))
        for r in range(int(u * 6)):
            rr(c, -60 + (r % 3) * 45, 10 - hh - 40 - (r // 3) * 36, 32, 24, 5, P(col, u))
    else:
        circle(c, 30, -20, 50, P(col, 0.85, 4))
        pts = [(-130, -100), (30, -20), (-80, 60), (120, 70)]
        n = int((t * 0.8) % 1.0 * 4) + 1
        for r in range(min(n, 3)):
            line(c, pts[r][0], pts[r][1], pts[r + 1][0], pts[r + 1][1], P(0xFFFFE07A, 0.95, 5))


def laptop_overlay(c, t, i):
    if i in (19, 20):
        rows = [("fn on_sensor_reset(train)", 0xFF9FE8FF), ("  train.speed = read_speed()", 0xFFDDE3EE),
                ("  if train.braking {", 0xFFDDE3EE), ("    train.stopped = true   // !", 0xFFFF8A8A), ("  }", 0xFFDDE3EE),
                ("  doors.allow_open(train)", 0xFFDDE3EE)]
        laptop_screen(c, lambda x0, y0, x1, y1: code_lines(c, x0, y0, rows, t, L(19) - 0.2, 30, hi=3 if t > wt(19, "thinks") - 0.3 else None))
        if i == 20:
            label(c, "1,200 tests  -  0 sensor resets while braking", W / 2, 820, 38, WHITE, RED, pop(t, wt(20, "reset") - 0.3), 26, "fredoka", 700)
    elif i in (26, 28, 29):
        steps = ["step 1   follows rule 4", "step 2   follows rule 1", "step 3   follows rule 7", "step 4   follows rule 2", "step 5   follows rule 3"]

        def draw(x0, y0, x1, y1):
            t0 = L(26) + 1.0 if i == 26 else (L(i) + 0.4 if i == 28 else L(i) - 4.0)
            for j, s in enumerate(steps):
                a = prog(t, t0 + j * 0.6, 0.3)
                y = y0 + 70 + j * 78
                miss = i == 29 and j == 3
                text(c, "step 4   (missing)" if miss else s, x0 + 40, y, 34, 0xFFFF8A8A if miss else 0xFFDDE3EE, a, "mono", align="l")
                if a > 0.9:
                    (cross if miss else tick)(c, x1 - 70, y - 12, 0.75, k=prog(t, t0 + j * 0.6 + 0.3, 0.4))
        laptop_screen(c, draw)
        if i == 26:
            label(c, "AI writes the program and the proof", W / 2, 150, 38, INK, WHITE, pop(t, wt(26, "program") - 0.3), 24, "fredoka", 700)
            label(c, "a small, strict checker", W / 2, 840, 38, WHITE, TEAL, pop(t, wt(26, "checker") - 0.3), 24, "fredoka", 700)
        if i == 29:
            stamp_mark(c, 1240, 640, "NO", RED, prog(t, wt(29, "no") - 0.1, 0.5), size=80)
            label(c, "trust the small checker", W / 2, 840, 38, WHITE, TEAL, pop(t, wt(29, "small") - 0.3), 24, "fredoka", 700)
    elif i in (47, 48):
        rows = [("fn item_at(&self, slot)", 0xFF9FE8FF),
                ("  requires { slot < self.len }", 0xFF7FB2FF), ("  ensures  { result is self[slot] }", 0xFF6EF7A1), ("{ ... }", 0xFFDDE3EE)]

        def draw(x0, y0, x1, y1):
            code_lines(c, x0, y0, rows[:1], t, L(47), 32)
            if t > wt(47, "requires") - 0.3:
                code_lines(c, x0, y0, [("", 0), rows[1]], t, wt(47, "requires") - 0.6, 32, hi=1, hi_col=BLUE)
            if t > wt(48, "ensures") - 0.3:
                code_lines(c, x0, y0, [("", 0), ("", 0), rows[2]], t, wt(48, "ensures") - 0.8, 32, hi=2, hi_col=GREEN)
            code_lines(c, x0, y0, [("", 0), ("", 0), ("", 0), rows[3]], t, L(47) + 0.3, 32)
        laptop_screen(c, draw)
        label(c, "the caller promises", 520, 160, 36, WHITE, BLUE, pop(t, wt(47, "caller") - 0.3), 22, "fredoka", 700)
        if i == 48:
            label(c, "the function promises", 1400, 160, 36, WHITE, GREEN, pop(t, wt(48, "function") - 0.3), 22, "fredoka", 700)


def shelf_insert(c, t, k, i):
    bg(c, "shelf", k * 0.4, 1.0, 1.02, 0.5, 0.5)
    x0, y0, x1, y1 = SHELF
    sw = (x1 - x0) / 10
    for j in range(10):
        a = pop(t, L(49) + 0.4 + j * 0.06)
        if a > 0:
            c.save(); c.translate(x0 + sw * (j + 0.5), y0 - 46); c.scale(a, a)
            circle(c, 0, 0, 30, shadowed(P(WHITE), 3, 8, 0.25))
            text(c, str(j), 0, 13, 36, INK, 1, "fredoka", 700)
            c.restore()
    if i == 49 and t > wt(49, "exists") - 1.2:
        label(c, "slot 12?", 1700, 250, 44, INK, WHITE, pop(t, wt(49, "exists") - 1.2), 26, "fredoka", 700)
        label(c, "no such slot", 1700, 340, 38, WHITE, RED, prog(t, wt(49, "exists") - 0.3, 0.3), 24, "fredoka", 700)
    if i in (50, 51):
        lift = eo(prog(t, wt(50, "exactly") - 0.3 if i == 50 else L(51) - 1, 0.8))
        cx = x0 + sw * 4.5
        im = img("shelf")
        s = max(W / im.width(), H / im.height()) * 1.0
        # the cubby's own picture, lifted out and enlarged
        src = skia.Rect.MakeLTRB((cx - sw / 2 - W / 2) / s + im.width() / 2, (y0 - H / 2) / s + im.height() / 2,
                                 (cx + sw / 2 - W / 2) / s + im.width() / 2, (y1 - H / 2) / s + im.height() / 2)
        sc = 1 + 1.2 * lift
        dw, dh = sw * sc, (y1 - y0) * sc
        dx, dy = lerp(cx, W / 2, lift), lerp((y0 + y1) / 2, 560, lift)
        if lift > 0:
            rr(c, dx - dw / 2 - 10, dy - dh / 2 - 10, dw + 20, dh + 20, 16, shadowed(P(0xFF6EF7A1, 0.9), 8, 20, 0.4))
            c.drawImageRect(im, src, skia.Rect.MakeXYWH(dx - dw / 2, dy - dh / 2, dw, dh), SAMP)
            label(c, "slot 4", dx, dy - dh / 2 - 50, 40, INK, WHITE, lift, 24, "fredoka", 700)
    if i == 52:
        rr(c, x1 - 20, y0 - 40, 26, y1 - y0 + 80, 13, P(GREEN, 0.85 * prog(t, wt(52, "proved") - 0.3, 0.4)))
        label(c, "proved for every call", W / 2, 200, 46, WHITE, GREEN, pop(t, wt(52, "every") - 0.3), 28, "fredoka", 700)
        label(c, "no proofs = no guarantees", W / 2, 300, 38, INK, WHITE, pop(t, wt(52, "guarantees") - 0.4), 24, "fredoka", 700)


LOGO = None


def end_card(c, t, k):
    global LOGO
    bg(c, "end", k, 1.0, 1.05)
    if LOGO is None:
        LOGO = skia.Image.open("/home/user/gennoor-tech/public/logos/gennoor-tech-logo-stacked-white_560x440_social-media-profile.png")
    i = 70
    b = pop(t, wt(i, "bell") - 0.3)
    if b > 0:
        ring = math.sin(t * 18) * 14 * (1 - prog(t, wt(i, "bell") + 1.4, 0.6))
        c.save(); c.translate(640, 520); c.scale(b, b); c.rotate(ring)
        circle(c, 0, 0, 95, shadowed(P(AMBER), 6, 14, 0.3))
        pth = skia.Path(); pth.moveTo(-44, 30); pth.quadTo(-46, -52, 0, -54); pth.quadTo(46, -52, 44, 30); pth.lineTo(55, 42); pth.lineTo(-55, 42); pth.close()
        c.drawPath(pth, P(WHITE)); circle(c, 0, 56, 12, P(WHITE))
        c.restore()
    p = pop(t, wt(i, "playlist") - 0.3)
    if p > 0:
        c.save(); c.translate(1200, 520); c.scale(p, p)
        card(c, -260, -120, 520, 240, 1, WHITE, 26)
        text(c, "Rattle course playlist", -225, -60, 34, INK, 1, "fredoka", 700, align="l")
        for j in range(4):
            kk = prog(t, wt(i, "playlist") + j * 0.25, 0.4)
            rr(c, -225 + j * 118, -28, 102, 68, 10, P([BLUE, TEAL, VIOLET, AMBER][j], kk))
            rr(c, -225 + j * 118, 52, 80, 10, 5, P(0xFFCED6E0, kk))
        c.restore()
    s = pop(t, wt(i, "website") - 0.3)
    if s > 0:
        lw = 300
        lh = lw * LOGO.height() / LOGO.width()
        c.save(); c.translate(W / 2, 200); c.scale(s, s)
        c.drawImageRect(LOGO, skia.Rect.MakeXYWH(-lw / 2, -lh / 2, lw, lh), SAMP)
        c.restore()
        label(c, "gennoor.com", W / 2, 800, 52, WHITE, BLUE, s, 40, "fredoka", 700)
    e = pop(t, E(i) + 0.8)
    if e > 0:
        label(c, "Subscribe and press the bell", W / 2, 920, 42, WHITE, RED, e, 32, "fredoka", 700)


# ------------------------------------------------------------------ the shot list
INSERT_SCENES = {"tunnel", "train", "control", "title", "bridge", "board", "archive", "laptop", "crates", "maths", "chip",
                 "kitchen", "shelf", "gallery", "site", "night", "end"}
NAMES = {"meera": ("Meera", "senior engineer", TEAL), "kabir": ("Kabir", "junior developer", AMBER)}


def build_shots():
    shots, run = [], 0
    prev_scene = None
    for ln in TL["lines"]:
        i, who, scene = int(ln["id"]), ln["who"], ln["scene"]
        if scene in ("office", "roof"):
            run = run + 1 if prev_scene == scene else 0
            mode = "two" if run % 3 == 0 else "single"
        else:
            mode = "insert"
        shots.append({"i": i, "who": who, "scene": scene, "mode": mode})
        prev_scene = scene
    for j, s in enumerate(shots):
        s["start"] = 0.0 if j == 0 else (LINES[f"{s['i']:02d}"]["start"] - 0.35)
    for j, s in enumerate(shots):
        s["end"] = shots[j + 1]["start"] if j + 1 < len(shots) else DUR
    # the title holds through the sting
    return shots


SHOTS = build_shots()
FIRST_SEEN = {}
for s in SHOTS:
    if s["scene"] in ("office",) and s["who"] in NAMES and s["who"] not in FIRST_SEEN:
        FIRST_SEEN[s["who"]] = s["start"] + 0.4


def draw_shot(c, s, t):
    k = clamp((t - s["start"]) / max(s["end"] - s["start"], 0.1))
    if s["mode"] == "insert":
        insert(c, t, k, s["i"], s["scene"])
    else:
        dialogue(c, t, k, s["i"], s["who"], s["scene"], s["mode"])


GRAIN = None


def grain_images():
    global GRAIN
    if GRAIN is None:
        rng = np.random.default_rng(3)
        GRAIN = []
        for _ in range(6):
            n = (rng.normal(128, 40, (540, 960))).clip(0, 255).astype(np.uint8)
            a = np.dstack([n, n, n, np.full_like(n, 255)])
            GRAIN.append(skia.Image.fromarray(a, colorType=skia.kRGBA_8888_ColorType))
    return GRAIN


def frame(c, t):
    idx = max(j for j, s in enumerate(SHOTS) if s["start"] <= t or j == 0)
    s = SHOTS[idx]
    XF = 0.35 if s["scene"] == SHOTS[idx - 1]["scene"] else 0.7
    if idx > 0 and t < s["start"] + XF:
        draw_shot(c, SHOTS[idx - 1], t)
        c.saveLayerAlpha(None, int(255 * eio((t - s["start"]) / XF)))
        draw_shot(c, s, t)
        c.restore()
    else:
        draw_shot(c, s, t)
    for who, t0 in FIRST_SEEN.items():
        nm, role, col = NAMES[who]
        name_tag(c, t, t0 if who == "kabir" else t0 + 0.2, nm, role, 110 if who == "kabir" else 1420, 820, col)
    # film finish: grade, vignette, grain, letterbox
    vg = skia.Paint(AntiAlias=True)
    vg.setShader(skia.GradientShader.MakeRadial((W / 2, H / 2), W * 0.72, [0x00000000, rgba(0xFF02040A, 0.42)], [0.5, 1.0]))
    c.drawPaint(vg)
    gp = skia.Paint()
    gp.setBlendMode(skia.BlendMode.kOverlay)
    gp.setAlphaf(0.10)
    c.drawImageRect(grain_images()[int(t * 24) % 6], skia.Rect.MakeWH(W, H), skia.SamplingOptions(), gp)
    c.drawRect(skia.Rect.MakeXYWH(0, 0, W, BAR), P(0xFF000000))
    c.drawRect(skia.Rect.MakeXYWH(0, H - BAR, W, BAR), P(0xFF000000))
    if t < 1.2:
        c.drawPaint(P(0xFF000000, 1 - t / 1.2))
    if t > DUR - 1.2:
        c.drawPaint(P(0xFF000000, clamp((t - (DUR - 1.2)) / 1.2)))


def still(ts, out=WORK / "stills"):
    out.mkdir(parents=True, exist_ok=True)
    surf = skia.Surface(W, H)
    for t in ts:
        c = surf.getCanvas()
        c.clear(0xFF000000)
        frame(c, t)
        surf.makeImageSnapshot().save(str(out / f"{t:07.2f}.jpg"), skia.kJPEG, 85)


def render(out, part=0, parts=1):
    n = int(DUR * FPS)
    a, b = n * part // parts, n * (part + 1) // parts
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS),
                           "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
    surf = skia.Surface(W, H)
    for f in range(a, b):
        c = surf.getCanvas()
        c.clear(0xFF000000)
        frame(c, f / FPS)
        ff.stdin.write(surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType).tobytes())
        if (f - a) % 300 == 0:
            print(f"part {part}: {f - a}/{b - a}", flush=True)
    ff.stdin.close()
    ff.wait()


if __name__ == "__main__":
    if sys.argv[1] == "still":
        still([float(x) for x in sys.argv[2:]])
    elif sys.argv[1] == "render":
        render(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0, int(sys.argv[4]) if len(sys.argv) > 4 else 1)
    elif sys.argv[1] == "shots":
        for s in SHOTS:
            print(f"{s['i']:3d} {s['who']:8s} {s['scene']:9s} {s['mode']:7s} {s['start']:7.2f} {s['end']:7.2f}")
