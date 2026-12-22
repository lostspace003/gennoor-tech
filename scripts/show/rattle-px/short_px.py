"""Rattle in four steps: the vertical Reel / Short (1080 x 1920), pixel-game look, a ladder that is climbed rung by rung.
    python short_px.py still <t,t,...>     stills to /home/user/work/rattle-short/stills
    python short_px.py render <part> <parts>
    python short_px.py events | sections"""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import pxkit as K  # noqa: E402
import sprites as S  # noqa: E402
from pxkit import P, FPS, prog, eoc, clamp, lerp, snap, ptext, boxed, panel, put, pop, sparks, stars_burst  # noqa: E402

W, H = 1080, 1920
WORK = Path("/home/user/work/rattle-short")
TM = json.loads((WORK / "rattle-short.timing.json").read_text())
LN = {l["id"]: l for l in TM["lines"]}
DUR = TM["duration"] + 2.4          # the end card stays on a moment after the last word
YEL, RED, GRN, WHT, SKY, TEAL, AMB, CRM, VIO = (255, 211, 107), (236, 62, 62), (80, 220, 110), (255, 255, 255), (86, 160, 250), (40, 196, 190), (252, 184, 56), (255, 244, 214), (150, 100, 240)


def L(i): return LN[f"s{i:02d}"]["start"]
def E(i): return LN[f"s{i:02d}"]["end"]


def wt(i, word, occ=0):
    import re
    nz = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
    ln, tgt, seen = LN[f"s{i:02d}"], nz(word), 0
    for x in ln["words"]:
        if nz(x["w"]).startswith(tgt):
            if seen == occ:
                return x["start"]
            seen += 1
    raise KeyError(f"{i}: {word}")


def cur(t):
    c = 1
    for i in range(1, 10):
        if t >= L(i) - 0.2:
            c = i
    return c


# ------------------------------------------------------------------ vertical backdrop and screen
_bd = {}


def backdrop(name):
    if name in _bd:
        return _bd[name]
    im = Image.open(K.ART / f"{name}.png").convert("RGB")
    PB = 9
    gw, gh = int(W * 1.06 / PB), int(H * 1.06 / PB)
    f = max(gw / im.width, gh / im.height)
    sm = im.resize((int(im.width * f) + 1, int(im.height * f) + 1), Image.LANCZOS)
    x0 = (sm.width - gw) // 2; sm = sm.crop((x0, 0, x0 + gw, gh))
    sm = sm.quantize(28, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGBA")
    out = sm.resize((gw * PB, gh * PB), Image.NEAREST)
    _bd[name] = out
    return out


def bg(c, name, k, dim=120):
    im = backdrop(name)
    x = snap(-(im.width - W) * 0.5); y = snap(-(im.height - H) * k)
    c.alpha_composite(im, (x, y))
    c.alpha_composite(Image.new("RGBA", (W, H), K.DEEP + (dim,)))


_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_v = ((_xx - W / 2) / (W * 0.7)) ** 2 + ((_yy - H / 2) / (H * 0.62)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_v - 0.45, 0, 1) * 150, 0, 255).astype(np.uint8), "L")
_sc = np.ones((H, W), np.float32); _sc[2::3, :] = 0.86
SCAN = Image.fromarray((_sc * 255).astype(np.uint8), "L")


def screen(im):
    rgb = im.convert("RGB")
    glow = rgb.resize((W // 8, H // 8), Image.BILINEAR).resize((W, H), Image.BILINEAR)
    rgb = ImageChops.screen(rgb, Image.eval(glow, lambda v: int(v * 0.16)))
    rgb = ImageChops.multiply(rgb, Image.merge("RGB", (SCAN, SCAN, SCAN)))
    return Image.composite(rgb, Image.new("RGB", (W, H), K.DEEP), VIG)


def spr(c, im, x, y, k=6, anchor=(0.5, 0.5), alpha=1.0):
    put(c, S.big(im, k), x, y, alpha, anchor)


def popk(c, im, x, y, t, t0, k=6):
    pop(c, S.big(im, k), x, y, t, t0)


def tag(text, col=WHT, k=4, fill=K.NAVY):
    return boxed([(text, col)], k=k, kind="start", fill=fill)


def label(c, text, x, y, t, t0, col=WHT, k=4):
    if t >= t0:
        pop(c, tag(text, col, k), x, y, t, t0)


def big_text(c, text, x, y, k, col, t, t0):
    if t >= t0:
        pop(c, ptext(text, k, col), x, y, t, t0)


def bob(t, f=2.0, a=P):
    return a if math.floor(t * f) % 2 else 0


# ------------------------------------------------------------------ the ladder
RUNGS = [1480, 1160, 840, 520]      # step 1 at the bottom, step 4 at the top
LX = 150


def ladder(c, t, lit):
    d = ImageDraw.Draw(c)
    for x in (LX - 70, LX + 70):
        d.rectangle((x - P, 380, x + P, 1640), fill=(150, 96, 56, 255), outline=K.DEEP + (255,))
    for j, y in enumerate(RUNGS):
        on = j < lit
        d.rectangle((LX - 70, y - P, LX + 70, y + P * 2), fill=((80, 220, 110) if on else (150, 96, 56)) + (255,), outline=K.DEEP + (255,))
        put(c, ptext(str(j + 1), 5, YEL if on else CRM), LX, y - 52, anchor=(0.5, 0.5))


def climber(c, t, y):
    spr(c, S.robot(), LX, y - 20 + bob(t, 6, P), 5, (0.5, 1))


STEPS = [(3, "WRITE THE PROMISES", SKY), (4, "AI WRITES CODE + PROOF", TEAL), (5, "A STRICT CHECKER", GRN), (6, "DOWN TO THE CHIP", VIO)]


def step_card(c, t, j, active):
    i, name, col = STEPS[j]
    y = RUNGS[j]
    t0 = L(i) - 0.1
    if t < t0:
        return
    h = 300 if active else 120
    x0 = 300
    q = eoc(prog(t, t0, 0.35))
    put(c, panel(740, h, fill=K.NAVY if active else K.DEEP, inner=col), x0 + int((1 - q) * 300), y - h + 40, q, anchor=(0, 0))
    put(c, ptext(name, 3, col if active else CRM), x0 + 30 + int((1 - q) * 300), y - h + 78, q, anchor=(0, 0.5))
    if not active:
        spr(c, S.check(), x0 + 690, y - h + 78, 3)
        return
    cy = y - 110
    if j == 0:
        popk(c, S.key(), 420, cy - 40, t, wt(3, "requires") - 0.2, 5)
        if t > wt(3, "requires") - 0.2:
            put(c, ptext("REQUIRES", 4, SKY), 520, cy - 40, anchor=(0, 0.5))
        popk(c, S.shield(), 420, cy + 50, t, wt(3, "ensures") - 0.2, 4)
        if t > wt(3, "ensures") - 0.2:
            put(c, ptext("ENSURES", 4, GRN), 520, cy + 50, anchor=(0, 0.5))
        if t < wt(3, "requires") - 0.2:
            txt = "THE CODE MUST..."
            n = int(clamp((t - wt(3, "write")) * 12, 0, len(txt)))
            put(c, ptext(txt[:n] or " ", 3, YEL), 340, cy, anchor=(0, 0.5))
    elif j == 1:
        spr(c, S.robot(), 400, cy + 40 + bob(t, 6, P), 6, (0.5, 0.5))
        if t > wt(4, "program") - 0.2:
            popk(c, S.code_page(4, 20), 640, cy, t, wt(4, "program") - 0.2, 5)
        if t > wt(4, "proof") - 0.2:
            popk(c, S.scroll(4), 870, cy, t, wt(4, "proof") - 0.2, 6)
    elif j == 2:
        spr(c, S.checker(), 400, cy + 10 + bob(t, 4, P), 7)
        n = int(clamp((t - wt(5, "every") + 0.2) / 0.35, 0, 5))
        miss_on = t > wt(5, "missing") - 0.2
        for k in range(n):
            x = 560 + k * 100
            spr(c, S.cross() if (miss_on and k == 3) else S.check(), x, cy, 4)
        if t > wt(5, "no") - 0.15:
            big_text(c, "NO", 880, cy - 10, 9, RED, t, wt(5, "no") - 0.15)
    else:
        spr(c, S.code_page(3, 16), 390, cy, 5)
        if t > wt(6, "bytes") - 0.3:
            for k in range(5):
                q2 = ((t - wt(6, "bytes")) * 0.7 + k / 5) % 1
                spr(c, S.byte_chip(), lerp(480, 820, q2), cy + int(math.sin(q2 * 3.14) * -40), 4)
        popk(c, S.chip(glow=int(t * 3) % 2), 900, cy, t, wt(6, "chip") - 0.3, 6)


# ------------------------------------------------------------------ the scenes
def frame(t):
    c = Image.new("RGBA", (W, H), K.DEEP + (255,))
    i = cur(t)
    if i <= 1:
        bg(c, "tunnel", prog(t, 0, E(1) + 0.5), 110)
        n = int(clamp((t - 0.2) * 7, 0, 16))
        for j in range(n):
            x = 200 + (j % 4) * 230; y = 560 + (j // 4) * 190 + bob(t + j, 6, P)
            spr(c, S.code_page(4, 22), x, y, 5)
        spr(c, S.robot(), 540, 1500 + bob(t, 8, P), 10, (0.5, 1))
        put(c, tag("4,000 LINES / HOUR", YEL, 4), W // 2, 380, anchor=(0.5, 0.5))
        if t > wt(1, "check") - 0.3:
            spr(c, S.eye(), 860, 300 - bob(t, 3, P), 6)
        if t > wt(1, "who") - 0.2:
            put(c, panel(980, 300, fill=K.DEEP, inner=RED), W // 2, 960, anchor=(0.5, 0.5))
            big_text(c, "WHO PROVES", W // 2, 900, 7, WHT, t, wt(1, "who") - 0.2)
            big_text(c, "IT'S RIGHT?", W // 2, 1010, 7, YEL, t, wt(1, "proves") - 0.1)
    elif i == 2:
        bg(c, "chip", 0.2, 140)
        tr = wt(2, "Rattle") - 0.25
        if t < tr:
            big_text(c, "ANTHROPIC'S", W // 2, 760, 6, CRM, t, L(2))
            big_text(c, "NEW LANGUAGE", W // 2, 880, 6, CRM, t, wt(2, "new") - 0.1)
        else:
            q = prog(t, tr, 0.35)
            put(c, ptext("RATTLE", 15, WHT), W // 2, 700 + int(50 * (1 - eoc(q))), q, anchor=(0.5, 0.5))
            sparks(c, W // 2, 700, t, tr + 0.05, 24, AMB, 420, 0.9)
            if t > wt(2, "four") - 0.3:
                put(c, tag("IN 4 STEPS", YEL, 6), W // 2, 950, anchor=(0.5, 0.5))
                ladder(c, t, 0)
    elif 3 <= i <= 6:
        bg(c, "chip", 0.2 + 0.6 * prog(t, L(3), L(7) - L(3)), 140)
        put(c, ptext("RATTLE", 7, WHT), W // 2, 180, anchor=(0.5, 0.5))
        put(c, ptext("IN 4 STEPS", 4, YEL), W // 2, 280, anchor=(0.5, 0.5))
        j = i - 3
        ladder(c, t, j + (1 if t > L(i) + 0.5 else 0))
        # the robot climbs to the rung of this step
        y0 = RUNGS[j - 1] if j > 0 else 1680
        climber(c, t, lerp(y0, RUNGS[j], eoc(prog(t, L(i) - 0.2, 0.7))))
        for k in range(j + 1):
            step_card(c, t, k, k == j)
        if t > L(i) - 0.1:
            stars_burst(c, LX, RUNGS[j], t, L(i) + 0.3, 0.6, GRN)
    elif i == 7:
        bg(c, "board", 0.5, 130)
        d = ImageDraw.Draw(c)
        put(c, ptext("TESTS", 7, GRN), W // 2, 520, anchor=(0.5, 0.5))
        d.rectangle((120, 700, 960, 700 + P * 2), fill=(200, 210, 240, 255))
        for j, x in enumerate((250, 420, 590)):
            if t > L(7) + 0.3 + j * 0.25:
                d.rectangle((x - 22, 678, x + 22, 722), fill=(80, 220, 110, 255))
        for x in (760, 880):
            put(c, ptext("?", 5, RED), x, 690, anchor=(0.5, 0.5))
        label(c, "THE CASES YOU THOUGHT OF", W // 2, 820, t, wt(7, "cases") - 0.2, CRM, 3)
        if t > wt(7, "proof") - 0.2:
            put(c, ptext("PROOF", 7, YEL), W // 2, 1080, anchor=(0.5, 0.5))
            q = eoc(prog(t, wt(7, "proof") - 0.2, 0.8))
            d.rectangle((120, 1230, 120 + int(840 * q), 1290), fill=(252, 184, 56, 255))
            label(c, "EVERY CASE", W // 2, 1400, t, wt(7, "every") - 0.2, YEL, 5)
    elif i == 8:
        bg(c, "site", 0.5, 130)
        popk(c, S.warn(), W // 2, 760, t, L(8), 16)
        label(c, "RESEARCH PREVIEW", W // 2, 1080, t, wt(8, "research") - 0.2, YEL, 5)
        label(c, "VERY EARLY", W // 2, 1220, t, wt(8, "early") - 0.2, RED, 5)
    else:
        bg(c, "end", 0.5, 110)
        big_text(c, "COMING TO", W // 2, 330, 6, CRM, t, L(9))
        big_text(c, "OUR CHANNEL", W // 2, 430, 6, CRM, t, L(9) + 0.2)
        put(c, boxed([("RATTLE COURSE", YEL), ("PLAYLIST", WHT)], k=5, align="center", width=820), W // 2, 640,
            1.0 if t > wt(9, "playlist") - 0.3 else 0.0, anchor=(0.5, 0.5))
        if t > wt(9, "playlist") - 0.3:
            popk(c, S.play_btn(), W // 2, 820, t, wt(9, "playlist") - 0.3, 8)
        if t > wt(9, "bell") - 0.3:
            popk(c, S.bell(int(math.sin(t * 8) * 2)), W // 2, 1040, t, wt(9, "bell") - 0.3, 12)
            label(c, "PRESS THE BELL", W // 2, 1210, t, wt(9, "bell"), YEL, 4)
        if t > wt(9, "website") - 0.4:
            lg = Image.open(K.LOGO).convert("RGBA"); f = 420 / lg.width
            lg = lg.resize((int(lg.width * f), int(lg.height * f)), Image.LANCZOS)
            put(c, panel(480, 170, fill=CRM, inner=WHT, edge=K.DEEP), W // 2, 1380, anchor=(0.5, 0.5))
            put(c, lg, W // 2, 1380, anchor=(0.5, 0.5))
            label(c, "GENNOOR.COM", W // 2, 1510, t, wt(9, "website") - 0.2, WHT, 5)
    # a quick block break at each change
    for k in range(2, 10):
        t0 = L(k) - 0.2
        if t0 <= t < t0 + 0.22 and k in (2, 3, 7, 8, 9):
            c = Image.fromarray(np.asarray(c.convert("RGB").resize((W // 40, H // 40), Image.BOX).resize((W, H), Image.NEAREST))).convert("RGBA")
    rgb = screen(c)
    f = min(clamp(t / 0.5), clamp((DUR - t) / 1.0))
    if f < 1:
        rgb = Image.blend(Image.new("RGB", (W, H), K.DEEP), rgb, f)
    return rgb


def events():
    EV = []
    e = lambda t, k, p=0.0: EV.append((round(t, 3), k, p))
    for j in range(8):
        e(0.2 + j * 0.14, "blip", -0.5 + 0.12 * j)
    e(wt(1, "who") - 0.2, "boom"); e(wt(2, "Rattle") - 0.25, "fanfare"); e(wt(2, "four") - 0.3, "level")
    for i in range(3, 7):
        e(L(i) - 0.2, "jump"); e(L(i) + 0.3, "powerup")
    e(wt(3, "requires") - 0.2, "coin"); e(wt(3, "ensures") - 0.2, "shield"); e(wt(4, "proof") - 0.2, "select")
    for k in range(5):
        e(wt(5, "every") - 0.2 + k * 0.35, "tick")
    e(wt(5, "no") - 0.15, "stamp"); e(wt(6, "bytes") - 0.3, "scan"); e(wt(6, "chip") - 0.3, "clear")
    e(wt(7, "proof") - 0.2, "rise"); e(L(8), "buzz"); e(wt(9, "bell") - 0.3, "select"); e(wt(9, "playlist") - 0.3, "coin")
    return EV


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "still":
        (WORK / "stills").mkdir(exist_ok=True)
        for x in sys.argv[2].split(","):
            frame(float(x)).save(WORK / "stills" / f"{float(x):06.2f}.jpg", quality=85)
    elif mode == "render":
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(DUR * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / "parts").mkdir(exist_ok=True)
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                               "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", str(WORK / "parts" / f"part{part}.mp4")], stdin=subprocess.PIPE)
        for f in range(a, b):
            ff.stdin.write(frame(f / FPS).tobytes())
        ff.stdin.close(); ff.wait()
    elif mode == "events":
        (WORK / "events.json").write_text(json.dumps(events())); (WORK / "timing.json").write_text(json.dumps({"duration": DUR}))
    elif mode == "sections":
        m = {"title": wt(2, "Rattle") - 0.25, "levels": [L(3)], "boss": L(7) - 0.3, "clear": L(7) - 0.25, "end": L(9) - 0.3}
        (WORK / "sections.json").write_text(json.dumps({"total": DUR, "marks": m}))
