"""Shared by the course Reels (AB-620, AI-500, AI-901): the drawing kit of render.py (the AI-103 map Reel), plus the
pieces each film uses the same way: word cues, the one-word captions, scenes that come and go, the voice level for
talking faces, and the frame loop that writes the film.

A film module defines `class Film(Base)` with `draw(c, t, real)` and `KEY` (the words shown on a coloured chip).
    python film.py <module> timing.json out.mp4 [--voice voice.wav] [--stills 1,2,3] [--from T --to T]
"""
from __future__ import annotations

import math
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import skia

sys.path.insert(0, str(Path(__file__).parent))
from render import (W, H, FPS, INK, INK2, MUTE, LINE, GROUND, BLUE, GREEN, YELLOW, RED, SKY, MOD, LOGO,  # noqa: F401,E402
                    hexc, clamp, prog, ease_out, ease_io, back, lerp, tok, Timing, paint, rrect, font, text, measure,
                    path_part, Group, pop, icon)

LINK = os.environ.get("REEL_LINK", "Link in bio")
PURPLE = "#7B61FF"
TEAL = "#00A5A8"


class Base:
    PRE = 0.9          # seconds of the finished picture before the voice starts (the hook)
    KEY: set = set()

    def __init__(self, T: Timing, voice: Path | None):
        self.T = T
        self.logo = skia.Image.MakeFromEncoded(skia.Data.MakeFromFileName(str(LOGO)))
        self.env = None
        self.events = []  # (story time, kind, value) for the sound
        if voice and Path(voice).exists():
            import soundfile as sf
            y, sr = sf.read(str(voice))
            y = y if y.ndim == 1 else y.mean(1)
            hop = sr // FPS
            n = len(y) // hop
            rms = np.sqrt(np.mean(y[: n * hop].reshape(n, hop) ** 2, axis=1))
            loud = rms[rms > 0.005]
            self.env = np.clip(rms / (np.percentile(loud, 90) + 1e-6), 0, 1.2) if len(loud) else rms
        self.setup()

    def setup(self):
        pass

    # cues -----------------------------------------------------------------
    def cue(self, line, word, nth=0, sound="pop", f=900):
        at = self.T.cue(line, word, nth)
        if sound:
            self.events.append((at, sound, f))
        return at

    def start(self, line):
        return self.T.start(line)

    def end(self, line):
        return self.T.end(line)

    def amp(self, t):
        if self.env is not None:
            i = int(t * FPS)
            return float(self.env[i]) if 0 <= i < len(self.env) else 0.0
        return 0.6 if self.T.talking(t) else 0.0

    # frame ----------------------------------------------------------------
    def frame(self, c, real):
        t = real - self.PRE
        glimpse = real < self.PRE
        c.clear(hexc(GROUND))
        self.ground(c, real)
        self.draw(c, self.T.duration - 0.3 if glimpse else t, real, glimpse)
        if glimpse:
            self.hook(c, real)
        else:
            self.caption(c, t)
        a = max(1 - prog(real, 0, 0.18), 0.9 * math.sin(math.pi * prog(real, self.PRE - 0.12, 0.28)))
        if a > 0:
            c.drawPaint(paint(hexc(GROUND, a)))

    def ground(self, c, real):
        for i, (col, x, y) in enumerate(((SKY, 140, 300), (GREEN, 960, 560), (YELLOW, 930, 1520), (RED, 90, 1280))):
            x += 60 * math.sin(real * 0.25 + i * 1.7)
            y += 50 * math.cos(real * 0.21 + i)
            p = skia.Paint(AntiAlias=True)
            p.setShader(skia.GradientShader.MakeRadial(skia.Point(x, y), 560, [hexc(col, 0.12), hexc(col, 0.0)]))
            c.drawCircle(x, y, 560, p)

    def hook_words(self):
        return [("HOOK", BLUE)]

    def hook(self, c, real):
        k = clamp(real / 0.14)
        with Group(c, 1.0, 0.72 + 0.28 * back(k, 2.2), 540, 1470):
            for i, (word, col) in enumerate(self.hook_words()):
                size = 88 if len(word) < 12 else 72
                tw = measure(word, size, "Black")
                y = 1450 + i * 116
                rrect(c, 540 - tw / 2 - 26, y - size * 0.86, tw + 52, size * 1.13, 24, fill=hexc(col), shadow=14)
                text(c, word, 540, y, size, hexc(INK if col == YELLOW else "#ffffff"), "Black", "center")

    def word_color(self, t, line):
        return BLUE

    def caption(self, c, t):
        wd = self.T.word_at(t)
        if not wd:
            return
        w, s, line = wd
        word = w.strip(",.:?").upper()
        k = clamp((t - s) / 0.12)
        size = 98 if len(word) < 9 else 84 if len(word) < 12 else 72
        cy = 1420
        col = self.word_color(t, line)
        with Group(c, 1.0, 0.72 + 0.28 * back(k, 2.2), 540, cy - 30):
            tw = measure(word, size, "Black")
            if tok(w) in self.KEY:
                rrect(c, 540 - tw / 2 - 26, cy - size * 0.86, tw + 52, size * 1.12, 24, fill=hexc(col), shadow=14)
                text(c, word, 540, cy, size, hexc(INK if col == YELLOW else "#ffffff"), "Black", "center")
            else:
                text(c, word, 540, cy, size, hexc(INK), "Black", "center", stroke=hexc("#ffffff"), sw=16)

    # shared pieces --------------------------------------------------------
    def scene_alpha(self, t, a, b, fade=0.3):
        """How visible a scene that runs from a to b is at t, and how far into it (0..1 in, 1..0 out)."""
        return clamp(min(prog(t, a - fade, fade), 1 - prog(t, b, fade)))

    def cursor(self, c, x, y, press=0.0, a=1.0):
        """A pointer, the size of a finger on a phone; press 0..1 shrinks it and draws a ripple."""
        if a <= 0:
            return
        if press > 0:
            r = 26 + 40 * press
            c.drawCircle(x, y, r, paint(hexc(BLUE, 0.35 * (1 - press) * a), "stroke", 6))
        s = 1 - 0.12 * math.sin(math.pi * clamp(press))
        c.save(); c.translate(x, y); c.scale(s * 1.25, s * 1.25)
        p = skia.Path()
        pts = [(0, 0), (0, 44), (11, 34), (19, 52), (27, 48), (19, 31), (34, 31)]
        for i, (px, py) in enumerate(pts):
            (p.moveTo if i == 0 else p.lineTo)(px, py)
        p.close()
        sh = paint(hexc("#0f172a", 0.25 * a)); sh.setImageFilter(skia.ImageFilters.Blur(4, 4))
        c.save(); c.translate(3, 5); c.drawPath(p, sh); c.restore()
        c.drawPath(p, paint(hexc("#ffffff", a)))
        c.drawPath(p, paint(hexc(INK, a), "stroke", 3.2))
        c.restore()

    def playlist_end(self, c, t, line, col=BLUE, coming=False):
        """The last line: the YouTube playlist card, the link pill and the website."""
        a = self.scene_alpha(t, self.start(line) - 0.1, 1e9, 0.35)
        if a <= 0:
            return
        x, y, w, h = 120, 330, 840, 760
        enter = ease_out(prog(t, self.start(line) - 0.3, 0.6))
        with Group(c, a, 0.85 + 0.15 * back(enter), 540, y + h / 2, dy=60 * (1 - enter)):
            rrect(c, x, y, w, h, 40, fill=hexc("#ffffff"), shadow=24)
            rrect(c, x + 36, y + 36, 92, 66, 18, fill=hexc("#FF0000"))
            pp = skia.Path(); pp.moveTo(x + 72, y + 52); pp.lineTo(x + 96, y + 69); pp.lineTo(x + 72, y + 86); pp.close()
            c.drawPath(pp, paint(hexc("#ffffff")))
            text(c, "YouTube playlist", x + 150, y + 66, 34, hexc(INK), "Black")
            text(c, self.playlist_title, x + 150, y + 102, 26, hexc(INK2), "SemiBold")
            for k in range(4):
                ry = y + 150 + k * 140
                rp = ease_out(prog(t, self.start(line) + 0.15 + k * 0.14, 0.45))
                if rp <= 0:
                    continue
                with Group(c, rp, 1, x + w / 2, ry + 60, dx=80 * (1 - rp)):
                    cols = (BLUE, GREEN, YELLOW, RED)
                    g = skia.Paint(AntiAlias=True)
                    g.setShader(skia.GradientShader.MakeLinear([skia.Point(x + 36, ry), skia.Point(x + 256, ry + 124)],
                                                              [hexc(cols[k], 0.95), hexc(cols[(k + 1) % 4], 0.75)]))
                    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x + 36, ry, 220, 124), 18, 18), g)
                    c.drawCircle(x + 146, ry + 62, 26, paint(hexc("#ffffff", 0.92)))
                    tp = skia.Path(); tp.moveTo(x + 138, ry + 48); tp.lineTo(x + 160, ry + 62); tp.lineTo(x + 138, ry + 76); tp.close()
                    c.drawPath(tp, paint(hexc(cols[k] if cols[k] != YELLOW else INK)))
                    rrect(c, x + 290, ry + 26, 440 - k * 40, 22, 11, fill=hexc(LINE))
                    rrect(c, x + 290, ry + 70, 260, 18, 9, fill=hexc("#eef1f6"))
            if coming:
                ca, cs = pop(t, self.start(line) + 0.5, 0.4)
                if ca > 0:
                    with Group(c, ca, cs, x + w - 140, y + 70):
                        rrect(c, x + w - 250, y + 44, 214, 52, 26, fill=hexc(YELLOW))
                        text(c, "Coming soon", x + w - 143, y + 79, 26, hexc(INK), "Black", "center")
        # link pill
        la, ls = pop(t, self.T.cue(line, "link"), 0.4)
        if la > 0:
            with Group(c, la, ls * (1 + 0.04 * math.sin(t * 6)), 540, 1150):
                w2 = measure(LINK, 34, "ExtraBold") + 110
                rrect(c, 540 - w2 / 2, 1116, w2, 70, 35, fill=hexc(col), shadow=14)
                icon(c, "link", 540 - w2 / 2 + 46, 1151, 34, hexc("#ffffff"), 4.4)
                text(c, LINK, 540 - w2 / 2 + 80, 1163, 34, hexc("#ffffff"), "ExtraBold")
        # the website
        wa, ws = pop(t, self.T.cue(line, "website"), 0.45)
        if wa > 0:
            with Group(c, wa, ws, 540, 1252):
                rrect(c, 150, 1212, 780, 84, 42, fill=hexc(INK), shadow=16)
                lw = 190
                lh = lw * self.logo.height() / self.logo.width()
                rrect(c, 162, 1224, lw + 26, 60, 30, fill=hexc("#ffffff"))
                c.drawImageRect(self.logo, skia.Rect.MakeXYWH(175, 1254 - lh / 2, lw, lh),
                                skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
                text(c, "gennoor.com", 410, 1266, 34, hexc("#ffffff"), "ExtraBold")
                text(c, "updates", 900, 1264, 24, hexc("#94a3b8"), "SemiBold", "right")


def run(mod):
    args = sys.argv[2:]
    timing, out = Timing(args[0]), Path(args[1])
    opt = {args[i][2:]: args[i + 1] for i in range(2, len(args) - 1, 2) if args[i].startswith("--")}
    film = mod.Film(timing, Path(opt["voice"]) if "voice" in opt else None)
    surf = skia.Surface(W, H)
    if "stills" in opt:
        out.mkdir(parents=True, exist_ok=True)
        for ts in opt["stills"].split(","):
            tt = float(ts)
            film.frame(surf.getCanvas(), tt)
            surf.makeImageSnapshot().save(str(out / f"t{tt:05.1f}.png"), skia.kPNG)
        return film
    if "events" in opt:
        import json
        Path(opt["events"]).write_text(json.dumps({"pre": film.PRE, "duration": timing.duration + film.PRE, "events": film.events,
                                                   "music": getattr(film, "MUSIC", {})}))
        return film
    t0 = float(opt.get("from", 0)); t1 = min(float(opt.get("to", 1e9)), timing.duration + film.PRE)
    ff = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", str(out)],
                          stdin=subprocess.PIPE)
    for n in range(int(t0 * FPS), int(t1 * FPS)):
        film.frame(surf.getCanvas(), n / FPS)
        ff.stdin.write(surf.toarray(colorType=skia.kBGRA_8888_ColorType).tobytes())
    ff.stdin.close(); ff.wait()
    return film


if __name__ == "__main__":
    import importlib
    run(importlib.import_module(sys.argv[1]))
