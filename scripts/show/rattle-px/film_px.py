"""Rattle, the pixel-game film: the version 3 voices (unchanged) over a 16-bit video game made of moving items.
No people on screen: every line is shown by items (train, doors, trucks, the AI robot, the checker, scrolls, chests, the chip).
    python film_px.py still <t,t,...>          stills to /home/user/work/rattle-px/stills
    python film_px.py render <part> <parts>    video part
    python film_px.py events                   events.json for the sound effects"""
import json
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import pxkit as K  # noqa: E402
import sprites as S  # noqa: E402
from pxkit import W, H, FPS, P, prog, eoc, eio, clamp, lerp, snap, ptext, boxed, panel, put, pop, slide, sparks, stars_burst, mosaic, film_look  # noqa: E402

WORK = K.WORK
TL = json.loads((WORK / "timeline.json").read_text())
LINES = {int(l["id"]): l for l in TL["lines"]}
IDS = sorted(LINES)
DUR = TL["duration"]
FLOOR = 900
CX, CY = W // 2, 560

YEL, RED, GRN, WHT, SKY, TEAL, MAG, AMB, CRM, VIO = (255, 211, 107), (236, 62, 62), (80, 220, 110), (255, 255, 255), (86, 160, 250), (40, 196, 190), (236, 64, 148), (252, 184, 56), (255, 244, 214), (150, 100, 240)


def L(i): return LINES[i]["start"]
def E(i): return LINES[i]["end"]
def NXT(i): return LINES[i + 1]["start"] if i + 1 in LINES else DUR


def wt(i, word, occ=0):
    import re
    nz = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
    ln, tgt, seen = LINES[i], nz(word), 0
    for x in ln["words"]:
        if nz(x["w"]).startswith(tgt):
            if seen == occ:
                return x["start"]
            seen += 1
    said = [nz(x) for x in ln["text"].split()]
    hits = [k for k, x in enumerate(said) if x.startswith(tgt)]
    if not hits:
        raise KeyError(f"{i}: {word}")
    return ln["start"] + (ln["end"] - ln["start"]) * hits[min(occ, len(hits) - 1)] / max(len(said), 1)


def line_at(t):
    cur = IDS[0]
    for i in IDS:
        if t >= L(i) - 0.25:
            cur = i
    return cur


# ------------------------------------------------------------------ helpers
def spr(c, im, x, y, k=6, anchor=(0.5, 0.5), alpha=1.0):
    put(c, S.big(im, k), x, y, alpha, anchor)


def popk(c, im, x, y, t, t0, k=6, anchor=(0.5, 0.5)):
    pop(c, S.big(im, k), x, y, t, t0, 0.3, anchor)


def tag(text, col=WHT, k=3, fill=K.NAVY):
    return boxed([(text, col)], k=k, kind="start", fill=fill)


def label(c, text, x, y, t, t0, col=WHT, k=3, fill=K.NAVY):
    k = max(k, 3)
    if t >= t0:
        pop(c, tag(text, col, k, fill), x, y, t, t0)


def bob(t, f=2.0, a=P):
    return a if math.floor(t * f) % 2 else 0


def stepped(t, fps=10):
    return math.floor(t * fps) / fps


def big_text(c, text, x, y, k, col, t, t0, anchor=(0.5, 0.5)):
    if t >= t0:
        pop(c, ptext(text, k, col), x, y, t, t0, 0.3, anchor)


def checks_grid(c, x0, y0, cols, rows, t, t0, rate=40, gap=54, k=3):
    n = int(clamp((t - t0) * rate, 0, cols * rows))
    for j in range(n):
        spr(c, S.check(), x0 + (j % cols) * gap, y0 + (j // cols) * gap, k)
    return n


def shake(t, t0, dur=0.5, amp=18):
    if t0 <= t < t0 + dur:
        q = 1 - (t - t0) / dur
        return int(math.sin(t * 90) * amp * q), int(math.cos(t * 70) * amp * q)
    return 0, 0


def arrow(c, x0, y0, x1, y1, col=AMB, t=0.0, dash=True):
    d = ImageDraw.Draw(c)
    n = int(math.hypot(x1 - x0, y1 - y0) / (P * 3))
    for k in range(n):
        if dash and (k + int(t * 8)) % 3 == 0:
            continue
        x = snap(lerp(x0, x1, k / max(n, 1))); y = snap(lerp(y0, y1, k / max(n, 1)))
        d.rectangle((x, y, x + P * 2 - 1, y + P * 2 - 1), fill=col + (255,))
    a = math.atan2(y1 - y0, x1 - x0)
    for s in (-1, 1):
        for k in range(4):
            x = snap(x1 - math.cos(a + s * 0.6) * k * P * 2); y = snap(y1 - math.sin(a + s * 0.6) * k * P * 2)
            d.rectangle((x, y, x + P * 2 - 1, y + P * 2 - 1), fill=col + (255,))


def bar(c, x, y, w, h, frac, col, back=(30, 34, 70)):
    d = ImageDraw.Draw(c)
    d.rectangle((snap(x), snap(y), snap(x + w), snap(y + h)), fill=K.DEEP + (255,))
    d.rectangle((snap(x) + P, snap(y) + P, snap(x + w) - P, snap(y + h) - P), fill=back + (255,))
    if frac > 0:
        d.rectangle((snap(x) + P, snap(y) + P, snap(x + P + (w - 2 * P) * clamp(frac)), snap(y + h) - P), fill=col + (255,))


# ------------------------------------------------------------------ levels, inventory, speaker
LEVELS = [(1, "NIGHT TEST"), (8, "TEST OR PROOF?"), (21, "THE CHECKER"), (34, "THREE CHESTS"), (46, "TWO PROMISES"),
          (55, "PROVED DEMOS"), (60, "BOSS: THREE CATCHES"), (65, "WHERE IT GOES")]
INV = [("TESTS", 4, "green"), ("PROOF", 16, "proof"), ("CHECKER", 26, "checker"), ("RATTLE", 35, "itself"), ("ANTT", 38, "assistant"),
       ("X86", 41, "model"), ("REQUIRES", 47, "requires"), ("ENSURES", 48, "ensures")]
INV_ICON = {"TESTS": lambda: S.check(), "PROOF": lambda: S.scroll(4), "CHECKER": lambda: S.checker(), "RATTLE": lambda: S.code_page(4, 18),
            "ANTT": lambda: S.book(S.TEAL), "X86": lambda: S.chip(), "REQUIRES": lambda: S.key(), "ENSURES": lambda: S.shield()}


def level_of(t):
    n, name = 0, ""
    for k, (i, nm) in enumerate(LEVELS):
        if t >= L(i) - 0.25:
            n, name = k + 1, nm
    return n, name


def hud(c, t):
    if t < L(8) - 0.3 or t > L(69) - 0.3:
        return
    n, name = level_of(t)
    put(c, panel(1880, 96), 20, 14, anchor=(0, 0))
    put(c, ptext("LEVEL", 3, WHT), 60, 62, anchor=(0, 0.5))
    put(c, ptext(str(n), 4, YEL), 210, 62, anchor=(0, 0.5))
    put(c, ptext(name, 2, CRM), 270, 62, anchor=(0, 0.5))
    x = 800
    for nm, i, w in INV:
        put(c, panel(72, 72, fill=K.DEEP, inner=(60, 66, 110)), x, 26, anchor=(0, 0))
        at = wt(i, w)
        if t >= at:
            im = INV_ICON[nm]()
            k = max(2, min(4, 48 // max(im.width, im.height) + 1))
            pop(c, S.big(im, k), x + 36, 62, t, at)
        x += 82
    put(c, ptext("XP", 2, WHT), 1490, 62, anchor=(0, 0.5))
    bar(c, 1540, 46, 330, 32, t / DUR, GRN)


SPK = {"meera": ("MEERA", TEAL), "kabir": ("KABIR", AMB)}


def speaker(c, t, i):
    who = LINES[i]["who"]
    if who not in SPK or t > E(i) + 0.15:
        return
    nm, col = SPK[who]
    box = panel(250, 70, fill=K.DEEP, inner=col)
    put(c, box, 30, H - 40, anchor=(0, 1))
    put(c, ptext(nm, 3, col), 60, H - 75, anchor=(0, 0.5))
    on = (t * 6) % 1 < 0.5
    d = ImageDraw.Draw(c)
    for k in range(3):        # little sound bars, the line is being said
        hgt = P * (1 + ((k + int(t * 8)) % 3)) if on else P
        d.rectangle((210 + k * 12, H - 70 - hgt, 210 + k * 12 + P, H - 70), fill=col + (255,))


def level_card(c, t):
    for k, (i, nm) in enumerate(LEVELS[1:], start=2):
        t0 = L(i) - 0.25
        if t0 <= t < t0 + 1.8:
            q = prog(t, t0, 0.25) * (1 - prog(t, t0 + 1.5, 0.3))
            put(c, panel(900, 220, fill=K.NAVY), CX, 520, q, anchor=(0.5, 0.5))
            put(c, ptext(f"LEVEL {k}", 5, YEL), CX, 475, q, anchor=(0.5, 0.5))
            put(c, ptext(nm, 3, WHT), CX, 565, q, anchor=(0.5, 0.5))


# ------------------------------------------------------------------ backdrops
def backdrop(c, i, t):
    scene = LINES[i]["scene"]
    name = {"title": "tunnel"}.get(scene, scene)
    # slow pan through the scene
    first = i
    while first - 1 in LINES and LINES[first - 1]["scene"] == scene:
        first -= 1
    last = i
    while last + 1 in LINES and LINES[last + 1]["scene"] == scene:
        last += 1
    k = prog(t, L(first), max(NXT(last) - L(first), 1))
    K.bg(c, name, 0.25 + 0.5 * k, 0.5, 1.12)
    dim = {"title": 150, "end": 70, "night": 60}.get(scene, 70)
    c.alpha_composite(Image.new("RGBA", (W, H), K.DEEP + (dim,)))


# ------------------------------------------------------------------ the lines
def draw_line(c, i, t):
    s, e = L(i), NXT(i)
    k = prog(t, s, max(e - s, 0.1))
    F = globals().get(f"l{i:02d}")
    if F:
        F(c, t, s, e, k)


def l01(c, t, s, e, k):
    x = lerp(-500, CX, eoc(prog(t, s, 3.5)))
    spr(c, S.train(0), x, FLOOR - 40, 9, (0.5, 1))
    label(c, "TESTS  1200/1200", 1450, 200, t, wt(1, "single") - 0.2, GRN)
    if t > wt(1, "passed"):
        popk(c, S.check(), 1720, 200, t, wt(1, "passed"), 5)


def l02(c, t, s, e, k):
    d = ImageDraw.Draw(c)
    for j in range(14):        # speed lines: the train is moving
        y = 300 + (j * 53) % 520; x = W - ((t * 2400 + j * 337) % (W + 400))
        d.rectangle((snap(x), snap(y), snap(x) + 180, snap(y) + P - 1), fill=(255, 255, 255, 120))
    doors = 0 if t < wt(2, "opened") - 0.1 else min(3, 1 + int((t - wt(2, "opened")) * 6))
    spr(c, S.train(doors), CX + bob(t, 12, P), FLOOR - 40, 9, (0.5, 1))
    if doors and (t * 4) % 1 < 0.5:
        c.alpha_composite(Image.new("RGBA", (W, H), (255, 0, 0, 40)))
    label(c, "DOORS OPEN", CX, 330, t, wt(2, "opened"), RED)
    label(c, "40 KM/H", 1560, 260, t, wt(2, "Forty"), YEL, 4)


def l03(c, t, s, e, k):
    dx, dy = shake(t, wt(3, "Stop"), 0.6)
    spr(c, S.train(3), CX - 200 + dx, FLOOR - 40 + dy, 7, (0.5, 1))
    if t > wt(3, "Stop") - 0.05:
        if (t * 5) % 1 < 0.5:
            c.alpha_composite(Image.new("RGBA", (W, H), (255, 0, 0, 55)))
        popk(c, S.stop_sign(), 1300 + dx, 470 + dy, t, wt(3, "Stop") - 0.05, 14)
    big_text(c, "NOW!", 1300, 760, 6, WHT, t, wt(3, "Now"))


def l04(c, t, s, e, k):
    spr(c, S.train(3), 420, FLOOR - 40, 5, (0.5, 1))
    n = checks_grid(c, 860, 300, 16, 8, t, wt(4, "Twelve") - 0.2, 70)
    put(c, tag(f"TESTS PASSED  {min(1200, n * 10):,}", GRN, 3), 1300, 820, anchor=(0.5, 0.5))
    if t > wt(4, "green"):
        stars_burst(c, 1300, 520, t, wt(4, "green"), 0.7, GRN)


def l05(c, t, s, e, k):
    d = ImageDraw.Draw(c)
    lit = int(clamp((t - wt(5, "cases")) * 8, 0, 20))
    for j in range(20):
        x, y = 560 + (j % 5) * 130, 280 + (j // 5) * 130
        col = (60, 200, 110) if j < lit else (40, 46, 90)
        d.rectangle((x, y, x + 110, y + 110), fill=col + (255,), outline=K.DEEP + (255,), width=P)
        if j < lit:
            spr(c, S.check(), x + 55, y + 55, 4)
    label(c, "CASES SOMEBODY THOUGHT OF", 820, 860, t, wt(5, "thought") - 0.2, WHT)
    t1 = wt(5, "Tonight")
    if t > t1:
        x = 1450 + bob(t, 4, P)
        d.rectangle((x - 70, 420, x + 70, 560), fill=(150, 30, 40, 255), outline=(255, 120, 120, 255), width=P)
        popk(c, S.question(), x, 490, t, t1, 6)
        label(c, "THE ONE WE MISSED", 1450, 640, t, t1 + 0.3, RED)


def l06(c, t, s, e, k):
    spr(c, S.train(0, lit=False), CX, FLOOR - 40, 9, (0.5, 1))
    label(c, "0 PASSENGERS", CX, 330, t, wt(6, "Nobody"), GRN)
    label(c, "ONLY A TEST", CX, 420, t, wt(6, "test"), CRM)
    if t > wt(6, "question") - 0.2:
        popk(c, S.question(), CX, 200 - bob(t, 3, P * 2), t, wt(6, "question") - 0.2, 8)


def l07(c, t, s, e, k):
    tr = wt(7, "Rattle")
    if t < tr - 0.3:
        big_text(c, "WHEN AI WRITES THE CODE,", CX, 420, 4, CRM, t, s + 0.1)
        big_text(c, "WHO PROVES IT'S RIGHT?", CX, 540, 6, YEL, t, wt(7, "who") - 0.1)
        label(c, "ANTHROPIC'S NEW LANGUAGE", CX, 700, t, wt(7, "Anthropic") - 0.1, WHT)
    else:
        q = prog(t, tr - 0.3, 0.4)
        im = ptext("RATTLE", 18, WHT, outline=K.DEEP)
        put(c, im, CX, 470 + int(60 * (1 - eoc(q))), q, anchor=(0.5, 0.5))
        sparks(c, CX, 470, t, tr - 0.1, 24, AMB, 520, 0.9)
        big_text(c, "WHEN AI MUST PROVE ITS CODE", CX, 700, 4, YEL, t, tr + 0.5)
        for j, x in enumerate((420, 1500)):
            spr(c, S.checker() if j else S.robot(), x, 800 + bob(t, 2 + j, P), 7, (0.5, 1))


def l08(c, t, s, e, k):
    spr(c, S.robot(), 420, FLOOR - 60 + bob(t, 6, P), 12, (0.5, 1))
    t0 = wt(8, "written") - 0.3
    n = int(clamp((t - t0) * 5, 0, 18))
    for j in range(n):
        x, y = 820 + (j % 6) * 170, 300 + (j // 6) * 180
        spr(c, S.code_page(5, 22), x, y, 6)
    label(c, "4,000 LINES", 1340, 860, t, wt(8, "Four"), YEL, 4)
    label(c, "IN 1 HOUR", 1340, 950, t, wt(8, "hour"), CRM)
    if t > wt(8, "skimmed") - 0.1:
        ex = lerp(820, 1700, prog(t, wt(8, "skimmed") - 0.1, 0.8))
        spr(c, S.eye(), ex, 240, 6)


def l09(c, t, s, e, k):
    hgt = int(clamp((t - s) * 4, 0, 14))
    for j in range(hgt):
        spr(c, S.code_page(3, 26), 600, FLOOR - j * 50, 6, (0.5, 1))
    spr(c, S.eye(), 1350, 520, 7)
    label(c, "TOO MUCH TO READ", 1350, 640, t, wt(9, "read") - 0.2, RED)
    if t > wt(9, "faster") - 0.2:
        spr(c, S.robot(), 1350, 900 + bob(t, 8, P), 7, (0.5, 1))
        label(c, "WRITES FASTER THAN WE CHECK", 1150, 300, t, wt(9, "faster") - 0.2, YEL)


def l10(c, t, s, e, k):
    spr(c, S.robot(eyes="^"), 700, FLOOR - 40 + bob(t, 3, P), 12, (0.5, 1))
    if t > wt(10, "proud") - 0.2:
        popk(c, S.trophy(), 700, 300, t, wt(10, "proud") - 0.2, 7)
    t0 = wt(10, "tests") - 0.2
    for j in range(6):
        if t > t0 + j * 0.15:
            spr(c, S.check(), 1150 + j * 110, 560 + bob(t + j, 4, P), 5)
    label(c, "ITS OWN TESTS", 1420, 700, t, t0, GRN)


def l11(c, t, s, e, k):
    spr(c, S.robot(), CX, 520 + bob(t, 2, P), 10)
    spr(c, S.code_page(5, 22), 480, 760, 7)
    pop(c, tag("TESTS", GRN, 3), 1440, 760, t, wt(11, "tests") - 0.2)
    if t > wt(11, "same") - 0.3:
        arrow(c, CX - 100, 600, 560, 680, AMB, t)
        arrow(c, CX + 100, 600, 1380, 680, AMB, t)
        label(c, "SAME MIND WROTE BOTH", CX, 260, t, wt(11, "same") - 0.3, YEL)


def l12(c, t, s, e, k):
    pop(c, tag("TESTS", GRN, 4), CX, 620, t, s)
    popk(c, S.question(), CX, 380 - bob(t, 3, P * 2), t, s + 0.2, 8)


def trucks_cross(c, t, t0, n, y=430, k=5):
    for j in range(n):
        q = prog(t, t0 + j * 1.0, 2.6)
        if 0 < q < 1:
            spr(c, S.truck(), lerp(-150, W + 150, q), y + bob(t, 8, P), k, (0.5, 1))


def l13(c, t, s, e, k):
    t0 = wt(13, "drive") - 0.3
    trucks_cross(c, t, t0, 3)
    for j in range(3):
        if t > t0 + j * 1.0 + 1.3:
            spr(c, S.check(), 760 + j * 200, 250, 5)
    label(c, "3 TRUCKS: OK", 960, 160 + 40, t, wt(13, "three"), GRN)
    if t > wt(13, "open") - 0.2:
        popk(c, S.flag(), 1640, 380, t, wt(13, "open") - 0.2, 7)
        label(c, "BRIDGE OPEN", 1640, 540, t, wt(13, "open"), YEL)


def l14(c, t, s, e, k):
    spr(c, S.flag(), 1640, 380 + bob(t, 2, P), 7)
    spr(c, S.truck(), 600, 430, 5, (0.5, 1))
    label(c, "SOUNDS REASONABLE", CX, 760, t, s + 0.2, CRM)


def l15(c, t, s, e, k):
    t0 = wt(15, "fourth") - 0.4
    q = prog(t, t0, 4.0)
    if q > 0:
        spr(c, S.truck(heavy=True), lerp(-200, 900, eoc(q)), 430 + bob(t, 8, P), 7, (0.5, 1))
    if t > wt(15, "windy") - 0.3:
        for j in range(5):
            spr(c, S.gust(int(t * 8) + j), (t * 900 + j * 420) % (W + 300) - 150, 200 + j * 70, 5)
    if t > wt(15, "nothing") - 0.2:
        popk(c, S.crack(), 1000, 470, t, wt(15, "nothing") - 0.2, 7)
        popk(c, S.question(), 1000, 260, t, wt(15, "nothing"), 7)
        label(c, "3 TEST DRIVES SAY NOTHING", 1000, 760, t, wt(15, "nothing"), RED)


def l16(c, t, s, e, k):
    spr(c, S.blueprint(), 560, 520, 12)
    rows = ["STEP 1  LOAD", "STEP 2  STEEL", "STEP 3  WIND", "ANY TRUCK UP TO THE LIMIT"]
    t0 = wt(16, "step") - 0.3
    for j, r in enumerate(rows):
        a = t0 + j * 0.9
        if t > a:
            put(c, ptext(r, 3, CRM if j < 3 else YEL), 1050, 300 + j * 80, anchor=(0, 0.5))
            if t > a + 0.4:
                spr(c, S.check(), 1010, 300 + j * 80, 3)
    if t > wt(16, "proof") - 0.2:
        popk(c, S.scroll(6), 1400, 760, t, wt(16, "proof") - 0.2, 9)
        stars_burst(c, 1400, 760, t, wt(16, "proof"), 0.7)
        label(c, "THAT'S A PROOF", 1400, 960, t, wt(16, "proof"), YEL)


def l17(c, t, s, e, k):
    d = ImageDraw.Draw(c)
    d.rectangle((200, 470, 1720, 470 + P * 2), fill=(200, 210, 240, 255))
    for j, x in enumerate((420, 700, 980)):
        if t > s + 0.3 + j * 0.3:
            d.rectangle((x - 18, 452, x + 18, 488), fill=(80, 220, 110, 255))
    label(c, "TEST: THE CASES YOU TRIED", 700, 360, t, s + 0.2, GRN)
    t1 = wt(17, "proof") - 0.2
    if t > t1:
        w = eoc(prog(t, t1, 1.0))
        d.rectangle((200, 600, 200 + int(1520 * w), 650), fill=(252, 184, 56, 255))
        label(c, "PROOF: EVERY CASE", 960, 720, t, t1 + 0.2, YEL)
    if t > wt(17, "imagined") - 0.3:
        for j, x in enumerate((1250, 1460, 1650)):
            d.rectangle((x - 18, 452, x + 18, 488), fill=(120, 130, 170, 160))
            spr(c, S.check(), x, 625, 3)
        label(c, "EVEN THE ONES NOBODY IMAGINED", 1300, 860, t, wt(17, "imagined") - 0.2, CRM)


def l18(c, t, s, e, k):
    spr(c, S.train(3), CX, FLOOR - 60, 8, (0.5, 1))
    label(c, "DOORS OPEN AT 40", CX, 320, t, wt(18, "doors") - 0.2, RED, 4)
    popk(c, S.check(), CX + 520, 330, t, s + 0.1, 6)


def l19(c, t, s, e, k):
    spr(c, S.code_page(7, 34, hi=4 if t > wt(19, "thinks") - 0.3 else -1), 760, 540, 14)
    t0 = wt(19, "Found") - 0.2
    if t > t0:
        bx = lerp(1400, 900, eoc(prog(t, t0, 0.8)))
        spr(c, S.bug(), bx, 690 + bob(t, 8, P), 7)
        label(c, "SENSOR RESETS", 1500, 400, t, wt(19, "sensor") - 0.2, RED)
        label(c, "WHILE SLOWING DOWN", 1500, 490, t, wt(19, "slowing") - 0.2, YEL)
        label(c, "CODE THINKS: STOPPED", 1500, 580, t, wt(19, "thinks") - 0.2, WHT)


def l20(c, t, s, e, k):
    d = ImageDraw.Draw(c)
    d.rectangle((160, 560, 1760, 560 + P * 2), fill=(200, 210, 240, 255))
    n = int(clamp((t - s) * 60, 0, 120))
    for j in range(n):
        x = 180 + (j * 13) % 1560
        if abs(x - 1240) < 30:
            continue
        d.rectangle((x, 520, x + P, 552), fill=(80, 220, 110, 255))
    if t > wt(20, "exact") - 0.3:
        if (t * 3) % 1 < 0.7:
            d.rectangle((1220, 470, 1260, 610), outline=(236, 62, 62, 255), width=P)
        spr(c, S.bug(), 1240, 420, 5)
        label(c, "THE EXACT MOMENT", 1240, 700, t, wt(20, "exact") - 0.3, RED)
    label(c, "1200 TESTS: NONE HIT IT", 700, 380, t, wt(20, "not") - 0.2, YEL)


def l21(c, t, s, e, k):
    popk(c, S.scroll(5), 760, 560, t, s + 0.1, 10)
    popk(c, S.question(), 1180, 520 - bob(t, 3, P * 2), t, s + 0.4, 9)
    label(c, "WHY NOT PROVE EVERYTHING?", CX, 820, t, s + 0.3, YEL)


def l22(c, t, s, e, k):
    spr(c, S.code_page(3, 18), 420, 520, 8)
    label(c, "PROGRAM", 420, 680, t, s, WHT)
    t0 = wt(22, "longer") - 0.3
    n = int(clamp((t - t0) * 4, 0, 6))
    for j in range(n):
        spr(c, S.scroll(4, w=24), 900 + j * 0 , 860 - j * 90, 7, (0.5, 1))
    if t > t0:
        label(c, "THE PROOF", 900, 230, t, t0 + 0.5, YEL)
    spr(c, S.hourglass(clamp((t - wt(22, "slow")) / 4)), 1380, 470, 8)
    label(c, "SLOW BY HAND", 1380, 640, t, wt(22, "slow") - 0.2, CRM)
    if t > wt(22, "rare") - 0.2:
        popk(c, S.gem(), 1660, 470 - bob(t, 2, P), t, wt(22, "rare") - 0.2, 7)
        label(c, "RARE EXPERTS", 1660, 640, t, wt(22, "rare"), MAG)


def l23(c, t, s, e, k):
    if t > wt(23, "aircraft") - 0.3:
        popk(c, S.plane(), 640, 480 + bob(t, 2, P), t, wt(23, "aircraft") - 0.3, 10)
        label(c, "AIRCRAFT CONTROLS", 640, 650, t, wt(23, "aircraft"), SKY)
    if t > wt(23, "medical") - 0.3:
        spr(c, S.heart_monitor(int(t * 12) % 25), 1300, 480, 10)
        label(c, "MEDICAL DEVICES", 1300, 650, t, wt(23, "medical"), GRN)
    label(c, "ONE BUG = UNTHINKABLE", CX, 280, t, wt(23, "single") - 0.2, RED)


def l24(c, t, s, e, k):
    spr(c, S.plane(), 480, 520, 7); spr(c, S.heart_monitor(int(t * 12) % 25), CX, 520, 7)
    popk(c, S.train(1), 1450, 560, t, wt(24, "train") - 0.2, 5)
    label(c, "AND TRAIN DOORS", 1450, 720, t, wt(24, "train"), YEL)


def l25(c, t, s, e, k):
    spr(c, S.robot(), CX, 560 + bob(t, 4, P), 11)
    t0 = wt(25, "code") - 0.2
    if t > t0:
        slide(c, S.big(S.code_page(5, 22), 7), 520, 560, t, t0, dx=400)
    if t > wt(25, "proof") - 0.2:
        slide(c, S.big(S.scroll(5), 8), 1400, 560, t, wt(25, "proof") - 0.2, dx=-400)
        label(c, "CODE + PROOF", CX, 250, t, wt(25, "proof"), YEL)


def l26(c, t, s, e, k):
    spr(c, S.robot(), 330, 600 + bob(t, 4, P), 9)
    if t > wt(26, "program") - 0.2:
        spr(c, S.code_page(4, 20), 720, 480, 6); spr(c, S.scroll(4), 720, 700, 6)
        arrow(c, 470, 600, 620, 600, AMB, t)
    if t > wt(26, "checker") - 0.3:
        arrow(c, 820, 600, 1150, 600, AMB, t)
        popk(c, S.checker(), 1300, 600 + bob(t, 2, P), t, wt(26, "checker") - 0.3, 11)
        label(c, "SMALL, STRICT CHECKER", 1300, 830, t, wt(26, "strict"), GRN)
    if t > wt(26, "holds") - 0.1:
        popk(c, S.check(), 1580, 420, t, wt(26, "holds") - 0.1, 7)


def l27(c, t, s, e, k):
    spr(c, S.checker(), 720, 600, 10)
    popk(c, S.robot(eyes="?"), 1250, 620 + bob(t, 3, P), t, wt(27, "another") - 0.3, 10)
    label(c, "ANOTHER AI?", 1250, 330, t, wt(27, "another"), YEL)


STEPS = ["STEP 1  FOLLOWS RULE 4", "STEP 2  FOLLOWS RULE 1", "STEP 3  FOLLOWS RULE 7", "STEP 4  FOLLOWS RULE 2", "STEP 5  FOLLOWS RULE 3"]


def steps_box(c, t, t0, missing=False, miss_at=None):
    put(c, panel(1000, 520, fill=K.DEEP), 760, 560, anchor=(0.5, 0.5))
    shown = int(clamp((t - t0) / 0.6 + 1, 0, 5))
    for j in range(shown):
        miss = missing and j == 3 and (miss_at is None or t > miss_at)
        put(c, ptext("STEP 4  (MISSING)" if miss else STEPS[j], 3, RED if miss else CRM), 340, 360 + j * 80, anchor=(0, 0.5))
        spr(c, S.cross() if miss else S.check(), 1180, 360 + j * 80, 3)
    cy = 360 + min(shown - 1, 4) * 80 if shown else 360
    spr(c, S.checker(), 1380, cy + bob(t, 4, P), 6)


def l28(c, t, s, e, k):
    steps_box(c, t, wt(28, "checks") - 0.6)
    label(c, "NOT CLEVER. JUST STRICT.", 760, 150 + 70, t, wt(28, "small") - 0.2, YEL)


def l29(c, t, s, e, k):
    steps_box(c, t, s - 4, True, wt(29, "missing") - 0.2)
    if t > wt(29, "no") - 0.15:
        dx, dy = shake(t, wt(29, "no") - 0.15, 0.4)
        big_text(c, "NO", 1500 + dx, 500 + dy, 14, RED, t, wt(29, "no") - 0.15)
    if t > wt(29, "trust") - 0.2:
        spr(c, S.robot(), 1560, 900, 6, (0.5, 1), alpha=0.45)
        spr(c, S.checker(), 1760, 900 + bob(t, 4, P), 8, (0.5, 1))
        stars_burst(c, 1760, 780, t, wt(29, "small"), 0.8, GRN)


def l30(c, t, s, e, k):
    for j in range(6):
        y = (t * 160 + j * 170) % 1100 - 100
        spr(c, S.code_page(3, 30), 700, y, 6)
    closed = t > wt(30, "stop") - 0.1
    spr(c, S.eye(closed), 1350, 520, 10)
    label(c, "STOP READING EVERY LINE", 1350, 700, t, wt(30, "stop"), YEL)


def l31(c, t, s, e, k):
    spr(c, S.bricks(), 600, 560, 9)
    label(c, "EVERY BRICK", 600, 330, t, wt(31, "brick") - 0.3, RED)
    if t > wt(31, "blueprint") - 0.3:
        popk(c, S.blueprint(), 1350, 560, t, wt(31, "blueprint") - 0.3, 10)
        popk(c, S.check(), 1600, 380, t, wt(31, "blueprint") + 0.2, 6)
        label(c, "CHECK THE BLUEPRINT", 1350, 790, t, wt(31, "blueprint"), GRN)
    label(c, "WRITE WHAT THE CODE MUST DO", CX, 950 - 20, t, wt(31, "writing") - 0.2, YEL)


def l32(c, t, s, e, k):
    spr(c, S.checker(), CX, 600, 12)
    if t > wt(32, "checks") - 0.3:
        x = CX + 250 + int(40 * math.sin(t * 3))
        put(c, S.big(S.checker(), 7), x, 420, anchor=(0.5, 0.5))
        popk(c, S.question(), CX - 280, 380, t, wt(32, "checks"), 7)
    label(c, "WHO CHECKS THE CHECKER?", CX, 860, t, s + 0.2, YEL)


def l33(c, t, s, e, k):
    d = ImageDraw.Draw(c)
    d.rectangle((CX - 260, 330, CX + 260, 790), outline=(160, 220, 255, 255), width=P)
    spr(c, S.checker(), CX, 580, 12)
    label(c, "SMALL ON PURPOSE", CX, 250, t, wt(33, "purpose") - 0.3, GRN)
    if t > wt(33, "holes") - 0.2:
        for j, (x, y) in enumerate(((CX - 200, 400), (CX + 210, 520), (CX - 150, 720))):
            if t > wt(33, "holes") - 0.2 + j * 0.2:
                d.ellipse((x - 24, y - 24, x + 24, y + 24), fill=(10, 10, 20, 255))
        label(c, "KNOWN HOLES", CX + 520, 520, t, wt(33, "holes"), RED)
    label(c, "IT'S EARLY", CX, 880, t, wt(33, "early") - 0.2, YEL)


CHESTS = [(480, 720), (960, 720), (1440, 720)]


def chests(c, t, opened=(), k=10):
    for j, (x, y) in enumerate(CHESTS):
        o = opened[j] if j < len(opened) else 0.0
        spr(c, S.chest(o), x, y + bob(t + j * 0.3, 2, P) * (0 if o else 1), k, (0.5, 1))


def chest_names(c, t, t0):
    for j, (nm, col) in enumerate((("1 RATTLE", SKY), ("2 ANTT", TEAL), ("3 X86 MODEL", VIO))):
        label(c, nm, CHESTS[j][0], CHESTS[j][1] + 70, t, t0 + j * 0.4, col)


def l34(c, t, s, e, k):
    for j, (x, y) in enumerate(CHESTS):
        q = prog(t, s + 0.2 + j * 0.3, 0.5)
        if q > 0:
            spr(c, S.chest(0), x, lerp(-200, y, eoc(q)), 10, (0.5, 1))
    label(c, "OPEN SOURCE", CX, 300, t, wt(34, "open") - 0.2, GRN, 4)
    chest_names(c, t, wt(34, "three"))


def l35(c, t, s, e, k):
    chests(c, t, (clamp((t - s) * 2),))
    chest_names(c, t, s - 5)
    for j, (im, w, nm) in enumerate(((S.gear(int(t * 6)), "compiler", "COMPILER"), (S.book(), "standard", "STANDARD LIBRARY"), (S.scroll(4), "examples", "EXAMPLES"))):
        t0 = wt(35, w) - 0.2
        if t > t0:
            q = eoc(prog(t, t0, 0.5))
            x = lerp(480, 360 + j * 420, q); y = lerp(560, 300, q)
            spr(c, im, x, y, 6)
            label(c, nm, 360 + j * 420, 400, t, t0 + 0.3, WHT, 2)
    label(c, "LOOKS A LOT LIKE RUST", 1440, 230 + 0, t, wt(35, "Rust") - 0.2, ORANGE_ if False else AMB, 2)


ORANGE_ = (246, 120, 40)


def l36(c, t, s, e, k):
    chests(c, t, (1.0,))
    spr(c, S.hourglass(clamp((t - s) / 3)), CX, 380, 9)
    label(c, "SLOW?", CX, 220, t, wt(36, "slow") - 0.2, YEL, 4)


def l37(c, t, s, e, k):
    put(c, ptext("RUST", 3, CRM), 300, 420, anchor=(0, 0.5))
    bar(c, 560, 395, 1100 * 0.1 + 40, 54, 1, (200, 120, 70))
    put(c, ptext("RATTLE (GOAL)", 3, YEL), 300, 560, anchor=(0, 0.5))
    q = eoc(prog(t, wt(37, "faster") - 0.6, 1.2))
    bar(c, 560, 535, 1100, 54, q, GRN)
    label(c, "DEBUG BUILDS ~10X FASTER", CX, 720, t, wt(37, "debug") - 0.2, GRN)
    label(c, "A GOAL, NOT A RESULT YET", CX, 820, t, wt(37, "goals") - 0.2, CRM, 2)


def l38(c, t, s, e, k):
    spr(c, S.chest(1.0), 520, 860, 9, (0.5, 1))
    if t > wt(38, "checking") - 0.3:
        spr(c, S.checker(), 520, 560 + bob(t, 3, P), 8)
    label(c, "ANTT: A PROOF ASSISTANT", 1250, 330, t, wt(38, "assistant") - 0.3, TEAL, 3)
    if t > wt(38, "rules") - 0.2:
        spr(c, S.book(S.TEAL), 1100, 600, 8); spr(c, S.scroll(5), 1400, 600, 8)
        label(c, "RULES", 1100, 760, t, wt(38, "rules"), WHT, 2); label(c, "PROOFS", 1400, 760, t, wt(38, "proofs"), WHT, 2)


def l39(c, t, s, e, k):
    d = ImageDraw.Draw(c)
    x = 700
    d.rectangle((x - 80, 480, x + 80, 640), fill=(236, 64, 148, 255), outline=K.DEEP + (255,), width=P)
    put(c, ptext("A", 6, WHT), x, 560, anchor=(0.5, 0.5))
    label(c, "TOY?", 700, 720, t, wt(39, "toy") - 0.2, MAG)
    popk(c, S.book(), 1250, 560, t, wt(39, "serious") - 0.2, 10)
    label(c, "SERIOUS MATHS?", 1250, 720, t, wt(39, "serious"), TEAL)


def l40(c, t, s, e, k):
    t0 = wt(40, "two") - 0.5
    n = eoc(prog(t, t0, 2.0))
    stack = int(n * 10)
    cols = [S.BLUE, S.TEAL, S.VIOLET, S.RED, S.AMBER]
    for j in range(stack):
        spr(c, S.book(cols[j % 5]), 520 + (j % 2) * 30, FLOOR - j * 60, 6, (0.5, 1))
    label(c, "LEAN'S MATHS LIBRARY", 1250, 320, t, wt(40, "Lean") - 0.2, CRM)
    if t > t0:
        put(c, ptext(f"{int(230000 * n):,}+", 7, VIO), 1250, 520, anchor=(0.5, 0.5))
        label(c, "THEOREMS, ALL CHECKED", 1250, 660, t, wt(40, "theorems") - 0.2, GRN)
        if n >= 1:
            popk(c, S.check(), 1660, 520, t, t0 + 2.0, 6)


def l41(c, t, s, e, k):
    popk(c, S.chip(glow=int(t * 2) % 2), CX, 540, t, wt(41, "model") - 0.4, 14)
    label(c, "X86 PROCESSOR, AS MATHS", CX, 260, t, wt(41, "mathematical") - 0.2, VIO, 3)
    if t > wt(41, "laptops") - 0.3:
        spr(c, S.penguinless_box(), 1500, 620, 7)
        label(c, "IN MOST LAPTOPS AND SERVERS", CX, 860, t, wt(41, "laptops") - 0.2, CRM, 2)


def l42(c, t, s, e, k):
    spr(c, S.code_page(5, 22), 560, 540, 9)
    spr(c, S.chip(), 1360, 540, 10)
    popk(c, S.question(), CX, 520 - bob(t, 3, P * 2), t, s + 0.3, 8)
    label(c, "LANGUAGE + CHIP?", CX, 820, t, s + 0.4, YEL)


def l43(c, t, s, e, k):
    spr(c, S.code_page(5, 22), 420, 300, 7)
    label(c, "SOURCE CODE", 420, 440, t, wt(43, "source") - 0.2, WHT, 2)
    spr(c, S.chip(glow=1), 1500, 640, 10)
    t0 = wt(43, "bytes") - 0.3
    if t > t0:
        for j in range(8):
            q = ((t - t0) * 0.6 + j / 8) % 1
            x = lerp(520, 1400, q); y = lerp(360, 620, q)
            spr(c, S.byte_chip(), x, y, 5)
        label(c, "THE ACTUAL BYTES", 900, 720, t, t0 + 0.2, GRN)
    if t > wt(43, "right") - 0.2:
        popk(c, S.check(), 1720, 420, t, wt(43, "right") - 0.2, 6)


def l44(c, t, s, e, k):
    spr(c, S.recipe(), 600, 520, 11)
    label(c, "RECIPE", 600, 760, t, s + 0.2, RED, 2)
    if t > wt(44, "translated") - 0.3:
        popk(c, S.recipe(lost=t > wt(44, "pinch")), 1320, 520, t, wt(44, "translated") - 0.3, 11)
        label(c, "TRANSLATED", 1320, 760, t, wt(44, "translated"), SKY, 2)
    if t > wt(44, "pinch") - 0.2:
        q = prog(t, wt(44, "pinch") - 0.2, 1.6)
        d = ImageDraw.Draw(c)
        x, y = snap(lerp(1000, 1000, q)), snap(lerp(500, 980, q))
        for dx, dy in ((0, 0), (P * 2, P), (-P * 2, P * 2)):
            d.rectangle((x + dx, y + dy, x + dx + P * 2, y + dy + P * 2), fill=(255, 255, 255, 255))
        label(c, "A PINCH OF SALT, LOST", 1000, 330, t, wt(44, "lost") - 0.2, RED)


def l45(c, t, s, e, k):
    rows = [("SOURCE", S.code_page(3, 18)), ("BYTES", S.byte_chip()), ("CHIP", S.chip())]
    for j, (nm, im) in enumerate(rows):
        y = 300 + j * 200
        spr(c, im, 420, y, 6 if j != 1 else 9)
        put(c, ptext(nm, 3, CRM), 560, y, anchor=(0, 0.5))
        if t > wt(45, "down") - 0.2 + j * 0.3:
            spr(c, S.check(), 900, y, 4)
    t1 = wt(45, "Linux") - 0.3
    if t > t1:
        popk(c, S.penguinless_box(), 1350, 520, t, t1, 9)
        label(c, "LINUX BOOTS ON THE MODEL", 1350, 300, t, t1 + 0.2, GRN, 2)
    for j, (w, nm) in enumerate((("compilers", "COMPILERS"), ("Python", "PYTHON"), ("Java", "JAVA"))):
        label(c, nm, 1150 + j * 230, 780, t, wt(45, w) - 0.2, YEL, 2)


def l46(c, t, s, e, k):
    popk(c, S.code_page(6, 30), CX, 540, t, s + 0.1, 14)
    label(c, "SHOW ME THE CODE", CX, 220, t, s + 0.2, YEL)


def code_window(c, t, req_t, ens_t):
    put(c, panel(1180, 440, fill=(14, 20, 44)), CX, 560, anchor=(0.5, 0.5))
    put(c, ptext("fn item_at(self, slot)", 3, (160, 220, 255), kind="start"), 420, 420, anchor=(0, 0.5))
    if t > req_t:
        put(c, ptext("requires  slot < len", 3, SKY), 470, 520, anchor=(0, 0.5))
        spr(c, S.key(), 1460, 520, 4)
    if t > ens_t:
        put(c, ptext("ensures   result = shelf[slot]", 3, GRN), 470, 610, anchor=(0, 0.5))
        spr(c, S.shield(), 1550, 610, 4)
    put(c, ptext("{ ... }", 3, CRM), 420, 700, anchor=(0, 0.5))


def l47(c, t, s, e, k):
    code_window(c, t, wt(47, "requires") - 0.3, 1e9)
    label(c, "TWO PROMISES", CX, 230, t, wt(47, "two") - 0.2, YEL)
    if t > wt(47, "caller") - 0.3:
        popk(c, S.key(), 300, 520, t, wt(47, "caller") - 0.3, 7)
        label(c, "THE CALLER PROMISES", CX, 880, t, wt(47, "caller"), SKY)


def l48(c, t, s, e, k):
    code_window(c, t, s - 9, wt(48, "ensures") - 0.3)
    if t > wt(48, "function") - 0.3:
        popk(c, S.shield(), 300, 610, t, wt(48, "function") - 0.3, 7)
        label(c, "THE FUNCTION PROMISES", CX, 880, t, wt(48, "function"), GRN)


def shelf_row(c, t, hi=None, bad=None):
    for j in range(10):
        x = 210 + j * 166
        spr(c, S.shelf_box(hi == j), x, 640, 7)
        put(c, ptext(str(j), 3, YEL if hi == j else WHT), x, 520, anchor=(0.5, 0.5))


def l49(c, t, s, e, k):
    shelf_row(c, t, 4 if t > wt(49, "item") - 0.2 else None)
    label(c, "10 SLOTS: 0 TO 9", CX, 260, t, wt(49, "ten") - 0.2, YEL)
    if t > wt(49, "requires") - 0.3:
        popk(c, S.key(), 1500, 360, t, wt(49, "requires") - 0.3, 6)
        label(c, "ASK ONLY FOR A SLOT THAT EXISTS", CX, 860, t, wt(49, "exists") - 0.3, SKY, 2)
        if t > wt(49, "exists"):
            put(c, ptext("12?", 4, RED), 1840, 640, anchor=(0.5, 0.5)); spr(c, S.cross(), 1840, 740, 4)


def l50(c, t, s, e, k):
    shelf_row(c, t, 4)
    q = eoc(prog(t, wt(50, "exactly") - 0.3, 0.8))
    spr(c, S.shelf_box(True), 210 + 4 * 166, lerp(640, 360, q), 9)
    if t > wt(50, "neighbour") - 0.3:
        spr(c, S.cross(), 210 + 5 * 166, 800, 5)
        label(c, "NOT ITS NEIGHBOUR", 210 + 5 * 166 + 200, 900, t, wt(50, "neighbour") - 0.2, RED, 2)
    popk(c, S.shield(), 1500, 340, t, wt(50, "ensures") - 0.2, 6)


def l51(c, t, s, e, k):
    shelf_row(c, t, 4)
    if t > wt(51, "never") - 0.3:
        spr(c, S.hourglass(0.5), 500, 300, 6); spr(c, S.cross(), 560, 260, 4)
        label(c, "NO CHECK AT RUN TIME", 500, 420, t, wt(51, "never") - 0.2, CRM, 2)
    if t > wt(51, "once") - 0.3:
        popk(c, S.scroll(4), 1350, 320, t, wt(51, "once") - 0.3, 7)
        label(c, "CHECKED ONCE, BY THE PROOF", 1350, 860, t, wt(51, "once"), GRN, 2)


def l52(c, t, s, e, k):
    spr(c, S.key(), 600, 300, 7); spr(c, S.shield(), 1320, 300, 7)
    n = int(clamp((t - wt(52, "every") + 0.3) * 6, 0, 18))
    for j in range(n):
        x = 300 + (j % 9) * 160; y = 560 + (j // 9) * 140
        spr(c, S.arrow_spr(), x, y, 5); spr(c, S.check(), x + 70, y, 3)
    label(c, "EVERY CALL, EVERYWHERE", CX, 450, t, wt(52, "every") - 0.2, YEL)
    label(c, "NO PROOFS = NO GUARANTEES", CX, 900, t, wt(52, "Skip") - 0.2, RED)


def l53(c, t, s, e, k):
    t1 = wt(53, "Requires") - 0.2
    if t > t1:
        spr(c, S.train(0), 560, 560, 6)
        label(c, "REQUIRES: TRAIN STOPPED", 560, 340, t, t1, SKY, 2)
        label(c, "0 KM/H", 560, 700, t, t1 + 0.3, GRN, 2)
    t2 = wt(53, "Ensures") - 0.2
    if t > t2:
        spr(c, S.train(3), 1360, 560, 6)
        label(c, "ENSURES: DOORS OPEN", 1360, 340, t, t2, GRN, 2)
    big_text(c, "PROVE IT", CX, 880, 6, YEL, t, wt(53, "Prove") - 0.2)


def l54(c, t, s, e, k):
    popk(c, S.trophy(), CX, 470 - bob(t, 3, P), t, s, 12)
    sparks(c, CX, 470, t, s + 0.1, 26, AMB, 520, 1.0)
    big_text(c, "LEVEL CLEAR", CX, 760, 6, YEL, t, s + 0.2)
    label(c, "THINKING LIKE RATTLE", CX, 880, t, wt(54, "thinking") - 0.2, GRN)


PEDS = [(380, 620), (960, 620), (1540, 620)]


def gallery_items(c, t, upto, k=1.0):
    items = [S.gear(int(t * 6)), S.zipfile(1), S.prism()]
    for j in range(upto):
        x, y = PEDS[j]
        spr(c, items[j], x, y + bob(t + j, 2, P), 9)


def l55(c, t, s, e, k):
    label(c, "DEMOS PROVED WITH RATTLE", CX, 260, t, wt(55, "demos") - 0.2, YEL)
    gallery_items(c, t, int(clamp((t - wt(55, "demos")) * 2 + 1, 0, 3)) if t > wt(55, "demos") - 0.2 else 0)


def l56(c, t, s, e, k):
    gallery_items(c, t, 1)
    spr(c, S.code_page(4, 20), 380, 330, 5)
    arrow(c, 450, 450, 450, 540, AMB, t)
    label(c, "A SMALL COMPILER", 380, 820, t, wt(56, "compiler") - 0.2, WHT, 2)
    if t > wt(56, "exactly") - 0.2:
        label(c, "PRINTS EXACTLY WHAT THE SPEC SAYS", 1150, 330, t, wt(56, "exactly") - 0.2, GRN, 2)
        popk(c, S.check(), 1150, 450, t, wt(56, "specification"), 6)


def l57(c, t, s, e, k):
    gallery_items(c, t, 2)
    if t > wt(57, "unpacks") - 0.3:
        for j in range(4):
            q = ((t - wt(57, "unpacks")) * 0.8 + j / 4) % 1
            spr(c, S.zipfile(1), 960 + lerp(0, 250, q) * (1 if j % 2 else -1), 620 - lerp(0, 260, q), 4, alpha=1 - q)
    put(c, ptext("SPEED", 3, CRM), 1240, 320, anchor=(0, 0.5))
    bar(c, 1240, 350, 300, 40, 1 / 1.5, (200, 120, 70)); bar(c, 1240, 410, 300, 40, eoc(prog(t, wt(57, "one") - 0.3, 1.0)), GRN)
    label(c, "~1.5X, EARLY BENCHMARK", 1400, 500, t, wt(57, "benchmark") - 0.2, YEL, 2)
    label(c, "A FILE DECOMPRESSOR", 960, 820, t, wt(57, "decompressor") - 0.2, WHT, 2)


def l58(c, t, s, e, k):
    gallery_items(c, t, 3)
    if t > wt(58, "ray") - 0.2:
        d = ImageDraw.Draw(c)
        q = prog(t, wt(58, "ray") - 0.2, 0.8)
        d.rectangle((1150, 600, 1150 + int(330 * q), 600 + P), fill=(255, 255, 255, 255))
        for j, col in enumerate(((236, 62, 62), (252, 184, 56), (80, 220, 110), (86, 160, 250), (150, 100, 240))):
            if q >= 1:
                d.rectangle((1600, 560 + j * 14, 1600 + int(220 * prog(t, wt(58, "ray") + 0.6, 0.6)), 560 + j * 14 + P), fill=col + (255,))
        label(c, "A RAY TRACER", 1540, 820, t, wt(58, "ray"), WHT, 2)
    label(c, "PHYSICS OF LIGHT -> COMPUTER NUMBERS", CX, 300, t, wt(58, "physics") - 0.2, YEL, 2)


def l59(c, t, s, e, k):
    gallery_items(c, t, 3)
    tp = wt(59, "proved") - 0.15
    if t < tp:
        label(c, "TRUSTED: IT PASSED TESTS", CX, 300, t, wt(59, "tests") - 0.3, CRM)
    else:
        dx, dy = shake(t, tp, 0.4)
        put(c, boxed([("PROVED", GRN)], k=8, fill=K.DEEP, edge=GRN, inner=GRN), CX + dx, 300 + dy, anchor=(0.5, 0.5))
        sparks(c, CX, 300, t, tp, 20, GRN, 400)


def l60(c, t, s, e, k):
    spr(c, S.train(0), 620, 620 + bob(t, 2, P), 7)
    popk(c, S.calendar(), 1300, 520, t, wt(60, "tomorrow") - 0.3, 10)
    label(c, "TOMORROW?", 1300, 720, t, wt(60, "tomorrow"), YEL, 4)
    label(c, "I'M SOLD", 620, 300, t, wt(60, "sold") - 0.2, GRN)


def catch_list(c, t, active):
    names = ["1 RESEARCH PREVIEW", "2 THE RULE MUST BE RIGHT", "3 VERY EARLY"]
    for j, nm in enumerate(names):
        col = RED if j == active else (CRM if j < active else (120, 128, 160))
        put(c, tag(nm, col, 3), 50, 190 + j * 95, anchor=(0, 0.5))


def l61(c, t, s, e, k):
    catch_list(c, t, 0)
    popk(c, S.warn(), 1280, 420, t, wt(61, "research") - 0.3, 12)
    for j, (w, nm) in enumerate((("maintained", "NOT MAINTAINED"), ("security", "NOT SECURITY AUDITED"), ("holes", "KNOWN HOLES"))):
        label(c, nm, 1280, 680 + j * 90, t, wt(61, w) - 0.2, RED if j == 2 else YEL, 2)


def l62(c, t, s, e, k):
    catch_list(c, t, 1)
    spr(c, S.target(), 1550, 520, 9)
    spr(c, S.target(), 1050, 520, 6)
    if t > wt(62, "wrong") - 0.3:
        q = eoc(prog(t, wt(62, "wrong") - 0.3, 0.6))
        spr(c, S.arrow_spr(), lerp(700, 1000, q), 520, 7)
        label(c, "THE WRONG GOAL, PROVED HAPPILY", 1300, 800, t, wt(62, "happily") - 0.3, RED, 2)
    label(c, "ONLY AS GOOD AS THE RULE", 1300, 300, t, wt(62, "rule") - 0.3, YEL, 2)


def l63(c, t, s, e, k):
    catch_list(c, t, 2)
    spr(c, S.chip(), 1050, 460, 8); spr(c, S.penguinless_box(), 1300, 470, 7)
    label(c, "X86 LINUX ONLY", 1170, 680, t, wt(63, "Linux") - 0.2, YEL, 2)
    if t > wt(63, "source") - 0.3:
        popk(c, S.bricks(3, 4), 1650, 460, t, wt(63, "build") - 0.3, 7)
        label(c, "BUILD IT FROM SOURCE", 1650, 680, t, wt(63, "source"), CRM, 2)


def l64(c, t, s, e, k):
    catch_list(c, t, 3)
    label(c, "PROOF RESTS ON ASSUMPTIONS", 1200, 230 + 70, t, wt(64, "assumptions") - 0.3, YEL, 2)
    spr(c, S.chip(), 1000, 520, 8); spr(c, S.penguinless_box(), 1350, 530, 7)
    label(c, "ASSUMED", 1000, 680, t, wt(64, "chip") - 0.2, CRM, 2); label(c, "ASSUMED", 1350, 680, t, wt(64, "operating") - 0.2, CRM, 2)
    if t > wt(64, "writes") - 0.3:
        popk(c, S.scroll(5), 1650, 520, t, wt(64, "writes") - 0.3, 8)
        label(c, "WRITTEN DOWN, OPENLY", 1650, 760, t, wt(64, "openly") - 0.2, GRN, 2)


def l65(c, t, s, e, k):
    spr(c, S.calendar(), 600, 540, 10)
    label(c, "NOT FOR NEXT WEEK", 600, 760, t, wt(65, "week") - 0.2, CRM, 2)
    if t > wt(65, "going") - 0.4:
        arrow(c, 800, 540, 1250, 540, AMB, t)
        stars_burst(c, 1400, 540, t, wt(65, "going") - 0.2, 1.2)
        label(c, "WHERE THINGS ARE GOING", 1400, 760, t, wt(65, "going"), YEL, 2)


def l66(c, t, s, e, k):
    for j in range(14):
        spr(c, S.code_page(3, 22), 300 + (j % 4) * 140, 900 - (j // 4) * 140, 5, (0.5, 1))
    spr(c, S.eye(t > wt(66, "read") + 0.2), 760, 260, 6)
    label(c, "MORE CODE THAN WE CAN READ", 600, 180 + 0, t, wt(66, "read") - 0.3, CRM, 2)
    if t > wt(66, "trust") - 0.3:
        popk(c, S.shield(), 1400, 520, t, wt(66, "trust") - 0.3, 12)
        label(c, "TRUST WITHOUT READING EVERY LINE", 1350, 760, t, wt(66, "trust"), GRN, 2)
    label(c, "RATTLE: ONE EARLY ANSWER", 1350, 880, t, wt(66, "Rattle") - 0.2, YEL, 2)


def l67(c, t, s, e, k):
    spr(c, S.scroll(7, w=30), 700, 560, 11)
    txt = "THE CODE MUST..."
    n = int(clamp((t - wt(67, "saying")) * 12, 0, len(txt)))
    put(c, ptext(txt[:n] or " ", 3, YEL), 1050, 480, anchor=(0, 0.5))
    label(c, "SAY IT CLEARLY AND EXACTLY", 1350, 700, t, wt(67, "clearly") - 0.2, GRN, 2)
    label(c, "THE SKILL TO BUILD NOW", 1350, 300, t, wt(67, "skill") - 0.2, CRM, 2)


def l68(c, t, s, e, k):
    put(c, panel(1200, 160, fill=K.DEEP, inner=SKY), CX, 380, anchor=(0.5, 0.5))
    txt = "requires: train stopped"
    n = int(clamp((t - s) * 14, 0, len(txt)))
    put(c, ptext(txt[:n] + ("_" if (t * 3) % 1 < 0.5 else " "), 4, SKY), 420, 380, anchor=(0, 0.5))
    label(c, "WRITTEN FIRST", CX, 520, t, wt(68, "first") - 0.2, YEL)
    if t > wt(68, "before") - 0.2:
        popk(c, S.robot(), CX, 840 + bob(t, 6, P), t, wt(68, "before") - 0.2, 9)
        label(c, "THEN THE AI WRITES", CX + 400, 760, t, wt(68, "writes"), TEAL, 2)


def l69(c, t, s, e, k):
    put(c, panel(1300, 520, fill=K.NAVY), CX, 520, anchor=(0.5, 0.5))
    big_text(c, "COMING TO OUR CHANNEL", CX, 330, 4, YEL, t, s + 0.1)
    big_text(c, "RATTLE, END TO END", CX, 450, 5, WHT, t, wt(69, "Rattle") - 0.2)
    pts = [(500, 640), (760, 590), (1000, 650), (1240, 590), (1420, 640)]
    d = ImageDraw.Draw(c)
    q = prog(t, wt(69, "first") - 0.3, 2.5)
    for j, (x, y) in enumerate(pts):
        on = j / 4 <= q
        d.rectangle((x - 18, y - 18, x + 18, y + 18), fill=((80, 220, 110) if on else (60, 66, 110)) + (255,), outline=K.DEEP + (255,), width=P)
    label(c, "FIRST PROGRAM", 500, 740, t, wt(69, "program") - 0.3, CRM, 2)
    label(c, "FIRST PROOF", 1420, 740, t, wt(69, "proof") - 0.3, GRN, 2)


_LOGO = None


def logo():
    global _LOGO
    if _LOGO is None:
        im = Image.open(K.LOGO).convert("RGBA")
        f = 380 / im.width
        _LOGO = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    return _LOGO


def l70(c, t, s, e, k):
    big_text(c, "CONTINUE?", CX, 210, 8, YEL, t, s)
    popk(c, S.bell(int(math.sin(t * 8) * 2)), 520, 520, t, wt(70, "bell") - 0.3, 12)
    label(c, "PRESS THE BELL", 520, 700, t, wt(70, "bell"), YEL)
    put(c, boxed([("RATTLE COURSE", YEL), ("PLAYLIST", WHT)], k=4, align="center", width=600), 1400, 520, alpha=1.0 if t > wt(70, "playlist") - 0.3 else 0.0, anchor=(0.5, 0.5))
    if t > wt(70, "playlist") - 0.3:
        popk(c, S.play_btn(), 1400, 700, t, wt(70, "playlist") - 0.3, 6)
    if t > wt(70, "website") - 0.4:
        put(c, panel(440, 150, fill=CRM, inner=WHT, edge=K.DEEP), CX, 880, anchor=(0.5, 0.5))
        put(c, logo(), CX, 880, anchor=(0.5, 0.5))
        label(c, "GENNOOR.COM", CX, 1010, t, wt(70, "website") - 0.2, WHT, 3)


# ------------------------------------------------------------------ frame
def frame(t):
    i = line_at(t)
    c = Image.new("RGBA", (W, H), K.DEEP + (255,))
    if t < L(1) - 0.3:
        i = 1
    backdrop(c, i, t)
    draw_line(c, i, t)
    hud(c, t)
    level_card(c, t)
    speaker(c, t, i)
    # the old-console break between places
    if i > 1 and LINES[i]["scene"] != LINES[i - 1]["scene"]:
        t0 = L(i) - 0.25
        if t0 <= t < t0 + 0.3:
            c = mosaic(c, 1 + 50 * (1 - (t - t0) / 0.3))
    rgb = film_look(c, t)
    f = min(clamp(t / 0.8), clamp((DUR - t) / 1.2))
    if f < 1:
        rgb = Image.blend(Image.new("RGB", (W, H), K.DEEP), rgb, f)
    return rgb


def events():
    """Game sounds, on the words."""
    EV = []

    def e(t, k, p=0.0):
        EV.append((round(t, 3), k, p))
    for i in IDS[1:]:
        if LINES[i]["scene"] != LINES[i - 1]["scene"]:
            e(L(i) - 0.3, "warp")
    for i, _ in LEVELS[1:]:
        e(L(i) - 0.2, "level")
    for nm, i, w in INV:
        e(wt(i, w), "coin", 0.4)
    e(wt(1, "passed"), "select"); e(wt(2, "opened"), "buzz"); e(wt(2, "Forty"), "beep")
    e(wt(3, "Stop") - 0.05, "boom"); e(wt(3, "Stop"), "stamp"); e(wt(4, "Twelve") - 0.2, "count"); e(wt(4, "green"), "powerup")
    e(wt(5, "Tonight"), "ghost"); e(wt(6, "question") - 0.2, "jump"); e(wt(7, "Rattle") - 0.3, "fanfare")
    e(wt(8, "Four"), "count"); e(wt(10, "proud") - 0.2, "coin"); e(wt(11, "same") - 0.3, "split")
    for j in range(3):
        e(wt(13, "drive") - 0.3 + j * 1.0, "step", -0.6 + 0.6 * j)
    e(wt(13, "open") - 0.2, "select"); e(wt(15, "windy") - 0.3, "whoosh"); e(wt(15, "nothing") - 0.2, "clank")
    for j in range(4):
        e(wt(16, "step") - 0.3 + j * 0.9 + 0.4, "tick")
    e(wt(16, "proof") - 0.2, "powerup"); e(wt(17, "proof") - 0.2, "rise"); e(wt(19, "Found") - 0.2, "scan")
    e(wt(20, "exact") - 0.3, "buzz"); e(wt(22, "rare") - 0.2, "coin"); e(wt(23, "aircraft") - 0.3, "whoosh")
    e(wt(26, "checker") - 0.3, "select"); e(wt(26, "holds") - 0.1, "powerup"); e(wt(27, "another") - 0.3, "ghost")
    for j in range(5):
        e(wt(28, "checks") - 0.6 + j * 0.6 + 0.3, "tick")
    e(wt(29, "missing") - 0.2, "buzz"); e(wt(29, "no") - 0.15, "stamp"); e(wt(29, "trust") - 0.2, "shield")
    e(wt(31, "blueprint") - 0.3, "select"); e(wt(33, "holes") - 0.2, "drop")
    for j in range(3):
        e(L(34) + 0.2 + j * 0.3 + 0.4, "thump", -0.5 + 0.5 * j)
    e(L(35), "chest"); e(wt(37, "faster") - 0.6, "rise"); e(wt(40, "two") - 0.5, "count"); e(wt(41, "model") - 0.4, "powerup")
    e(wt(43, "bytes") - 0.3, "scan"); e(wt(44, "pinch") - 0.2, "drop"); e(wt(45, "Linux") - 0.3, "powerup")
    e(wt(47, "caller") - 0.3, "select"); e(wt(48, "function") - 0.3, "shield"); e(wt(49, "exists"), "buzz")
    e(wt(50, "exactly") - 0.3, "jump"); e(wt(51, "once") - 0.3, "stamp"); e(wt(52, "every") - 0.3, "count")
    e(wt(53, "Prove") - 0.2, "select"); e(L(54), "fanfare"); e(wt(56, "exactly") - 0.2, "tick"); e(wt(58, "ray") - 0.2, "warp")
    e(wt(59, "proved") - 0.15, "stamp"); e(wt(59, "proved"), "powerup"); e(L(60) - 0.2, "roar")
    for i in (61, 62, 63):
        e(L(i) + 0.1, "clank")
    e(wt(62, "wrong") - 0.3, "whoosh"); e(E(64) + 0.3, "clear"); e(wt(66, "trust") - 0.3, "shield")
    e(wt(68, "before") - 0.2, "jump"); e(wt(70, "bell") - 0.3, "select"); e(wt(70, "playlist") - 0.3, "coin")
    return EV


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "still":
        out = WORK / "stills"; out.mkdir(exist_ok=True)
        for x in sys.argv[2].split(","):
            frame(float(x)).save(out / f"{float(x):07.2f}.jpg", quality=86)
    elif mode == "render":
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(DUR * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / "parts").mkdir(exist_ok=True)
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                               "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", str(WORK / "parts" / f"part{part}.mp4")], stdin=subprocess.PIPE)
        for f in range(a, b):
            ff.stdin.write(frame(f / FPS).tobytes())
            if (f - a) % 300 == 0:
                print("part", part, f - a, "/", b - a, flush=True)
        ff.stdin.close(); ff.wait()
    elif mode == "events":
        (WORK / "events.json").write_text(json.dumps(events()))
        print(len(events()), "events")
