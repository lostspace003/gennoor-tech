"""AI-103 Instagram Reel: a skill map that builds itself, in Microsoft's four colours, with a talking agent in the hub.

    python render.py timing.json out.mp4 [--voice voice.wav] [--stills 1.0,5.2,...] [--from T --to T]

Everything is drawn with Skia, frame by frame, 1080 x 1920 at 30 fps. Every piece arrives on the word that names it
(cue(line, word)), and the camera moves between the map's parts as the voice reaches them.
"""
from __future__ import annotations

import json
import math
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import skia

W, H, FPS = 1080, 1920, 30
FONTS = Path("/usr/share/fonts/opentype/inter")
LOGO = Path(__file__).resolve().parents[3] / "public" / "logos" / "gennoor-tech-logo-horizontal-transparent_760x260_website-header.png"
TF = {k: skia.Typeface.MakeFromFile(str(FONTS / f"Inter-{k}.otf")) for k in ("Black", "ExtraBold", "Bold", "SemiBold", "Medium")}


def hexc(h: str, a: float = 1.0) -> int:
    h = h.lstrip("#")
    return skia.ColorSetARGB(int(max(0, min(1, a)) * 255), int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


INK, INK2, MUTE, LINE = "#111827", "#475569", "#94a3b8", "#dfe4ec"
GROUND = "#f4f6fa"
BLUE, GREEN, YELLOW, RED = "#0078D4", "#5E9E00", "#FFB900", "#F25022"
SKY = "#00A4EF"
MOD = [BLUE, GREEN, YELLOW, RED]


# ---------------------------------------------------------------- time
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def prog(t, start, dur):
    return clamp((t - start) / dur) if dur > 0 else float(t >= start)


def ease_out(x):
    return 1 - (1 - x) ** 3


def ease_io(x):
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


def back(x, s=1.8):
    x = clamp(x)
    return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2


def lerp(a, b, x):
    return a + (b - a) * x


tok = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())


class Timing:
    def __init__(self, path):
        d = json.loads(Path(path).read_text())
        self.duration = d["duration"]
        self.lines = {ln["id"]: ln for ln in d["lines"]}
        self.words = [(w["w"], w["start"], w["end"], ln["id"]) for ln in d["lines"] for w in ln["words"]]

    def cue(self, line, word, nth=0):
        hits = [s for (w, s, e, l) in self.words if l == line and tok(w).startswith(tok(word))]
        if len(hits) <= nth:
            raise KeyError(f"no '{word}' in {line}")
        return hits[nth]

    def start(self, line):
        return self.lines[line]["start"]

    def end(self, line):
        return self.lines[line]["end"]

    def word_at(self, t):
        best = None
        for i, (w, s, e, l) in enumerate(self.words):
            if s <= t + 0.02:
                best = i
        if best is None:
            return None
        w, s, e, l = self.words[best]
        nxt = self.words[best + 1][1] if best + 1 < len(self.words) else e + 0.6
        if t > min(nxt, e + 0.55):
            return None
        return w, s, l

    def talking(self, t):
        return any(s - 0.03 <= t <= e for (w, s, e, l) in self.words)


# ---------------------------------------------------------------- drawing kit
def paint(color, style="fill", width=0.0, aa=True, cap="round"):
    p = skia.Paint(AntiAlias=aa, Color=color)
    if style == "stroke":
        p.setStyle(skia.Paint.kStroke_Style)
        p.setStrokeWidth(width)
        p.setStrokeCap(skia.Paint.kRound_Cap if cap == "round" else skia.Paint.kButt_Cap)
        p.setStrokeJoin(skia.Paint.kRound_Join)
    return p


def rrect(c, x, y, w, h, r, fill=None, stroke=None, sw=0.0, shadow=0.0):
    rr = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), r, r)
    if fill is not None:
        p = paint(fill)
        if shadow:
            p.setImageFilter(skia.ImageFilters.DropShadow(0, shadow * 0.45, shadow, shadow, hexc("#1e293b", 0.13)))
        c.drawRRect(rr, p)
    if stroke is not None:
        c.drawRRect(rr, paint(stroke, "stroke", sw))


def font(size, weight="Bold"):
    f = skia.Font(TF[weight], size)
    f.setEdging(skia.Font.Edging.kAntiAlias)
    f.setSubpixel(True)
    return f


def text(c, s, x, y, size, color, weight="Bold", align="left", stroke=None, sw=0.0):
    f = font(size, weight)
    w = f.measureText(s)
    if align == "center":
        x -= w / 2
    elif align == "right":
        x -= w
    blob = skia.TextBlob.MakeFromString(s, f)
    if stroke is not None:
        c.drawTextBlob(blob, x, y, paint(stroke, "stroke", sw))
    c.drawTextBlob(blob, x, y, paint(color))
    return w


def measure(s, size, weight="Bold"):
    return font(size, weight).measureText(s)


def path_part(path: skia.Path, p: float) -> skia.Path:
    pm = skia.PathMeasure(path, False)
    out = skia.Path()
    pm.getSegment(0, pm.getLength() * clamp(p), out, True)
    return out


class Group:
    """Fade and pop a group of drawing: with Group(c, alpha, scale, cx, cy): ..."""

    def __init__(self, c, alpha=1.0, scale=1.0, cx=0.0, cy=0.0, dx=0.0, dy=0.0):
        self.c, self.a, self.s, self.cx, self.cy, self.dx, self.dy = c, alpha, scale, cx, cy, dx, dy

    def __enter__(self):
        self.c.save()
        if self.a < 0.999:
            self.c.saveLayerAlpha(None, int(clamp(self.a) * 255))
        self.c.translate(self.cx + self.dx, self.cy + self.dy)
        self.c.scale(self.s, self.s)
        self.c.translate(-self.cx, -self.cy)
        return self.c

    def __exit__(self, *a):
        if self.a < 0.999:
            self.c.restore()
        self.c.restore()


def pop(t, at, dur=0.38):
    """alpha and scale of a piece that pops in at `at`."""
    x = prog(t, at, dur)
    return clamp(x * 2.2), (0.35 + 0.65 * back(x)) if x < 1 else 1.0


# ---------------------------------------------------------------- icons (drawn in a box of side s centred on cx, cy)
def icon(c, name, cx, cy, s, color, sw=None):
    sw = sw or s * 0.085
    st = paint(color, "stroke", sw)
    fl = paint(color)
    u = s / 2

    def P():
        return skia.Path()

    if name == "chat":
        rrect(c, cx - u, cy - u * 0.75, s, u * 1.3, u * 0.35, stroke=color, sw=sw)
        p = P(); p.moveTo(cx - u * 0.45, cy + u * 0.55); p.lineTo(cx - u * 0.6, cy + u * 0.95); p.lineTo(cx - u * 0.1, cy + u * 0.55)
        c.drawPath(p, st)
        for i in (-1, 0, 1):
            c.drawCircle(cx + i * u * 0.38, cy - u * 0.1, sw * 0.75, fl)
    elif name == "question":
        rrect(c, cx - u, cy - u * 0.75, s, u * 1.3, u * 0.35, stroke=color, sw=sw)
        text(c, "?", cx, cy + u * 0.32, s * 0.62, color, "Black", "center")
    elif name == "answer":
        rrect(c, cx - u, cy - u * 0.75, s, u * 1.3, u * 0.35, fill=hexc("#ffffff", 0), stroke=color, sw=sw)
        for i, wv in enumerate((1.3, 0.9)):
            c.drawLine(cx - u * 0.6, cy - u * 0.32 + i * u * 0.42, cx - u * 0.6 + u * wv, cy - u * 0.32 + i * u * 0.42, st)
    elif name == "check":
        p = P(); p.moveTo(cx - u * 0.6, cy); p.lineTo(cx - u * 0.15, cy + u * 0.45); p.lineTo(cx + u * 0.65, cy - u * 0.45)
        c.drawPath(p, paint(color, "stroke", sw * 1.4))
    elif name == "target":
        for r in (0.95, 0.6, 0.22):
            c.drawCircle(cx, cy, u * r, st if r > 0.3 else fl)
    elif name == "list":
        for i in range(3):
            y = cy - u * 0.55 + i * u * 0.55
            c.drawCircle(cx - u * 0.7, y, sw * 0.8, fl)
            c.drawLine(cx - u * 0.35, y, cx + u * 0.8, y, st)
    elif name == "wrench":
        c.save(); c.translate(cx, cy); c.rotate(-45)
        rrect(c, -u * 0.16, -u * 0.25, u * 0.32, u * 1.25, u * 0.16, fill=color)
        c.drawCircle(0, -u * 0.55, u * 0.42, st)
        c.drawRect(skia.Rect.MakeXYWH(-u * 0.13, -u * 1.05, u * 0.26, u * 0.4), paint(hexc("#ffffff")))
        c.restore()
    elif name == "folder":
        p = P(); p.moveTo(cx - u, cy - u * 0.55); p.lineTo(cx - u * 0.3, cy - u * 0.55); p.lineTo(cx - u * 0.12, cy - u * 0.32)
        p.lineTo(cx + u, cy - u * 0.32); p.lineTo(cx + u, cy + u * 0.7); p.lineTo(cx - u, cy + u * 0.7); p.close()
        c.drawPath(p, st)
        c.drawLine(cx - u * 0.45, cy + u * 0.15, cx + u * 0.45, cy + u * 0.15, st)
    elif name == "shield":
        p = P(); p.moveTo(cx, cy - u * 0.95); p.lineTo(cx + u * 0.8, cy - u * 0.6); p.lineTo(cx + u * 0.75, cy + u * 0.1)
        p.cubicTo(cx + u * 0.6, cy + u * 0.6, cx + u * 0.2, cy + u * 0.85, cx, cy + u * 0.98)
        p.cubicTo(cx - u * 0.2, cy + u * 0.85, cx - u * 0.6, cy + u * 0.6, cx - u * 0.75, cy + u * 0.1)
        p.lineTo(cx - u * 0.8, cy - u * 0.6); p.close()
        c.drawPath(p, st)
        icon(c, "check", cx, cy + u * 0.02, s * 0.6, color, sw)
    elif name == "cloud":
        p = P()
        p.addCircle(cx - u * 0.42, cy + u * 0.12, u * 0.42); p.addCircle(cx + u * 0.05, cy - u * 0.18, u * 0.55); p.addCircle(cx + u * 0.5, cy + u * 0.18, u * 0.38)
        p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - u * 0.85, cy + u * 0.1, u * 1.75, u * 0.45), u * 0.2, u * 0.2))
        c.drawPath(p.makeAsWinding() if hasattr(p, "makeAsWinding") else p, fl)
    elif name == "spark":
        p = P()
        for i in range(8):
            r = u if i % 2 == 0 else u * 0.32
            a = math.pi / 4 * i - math.pi / 2
            (p.moveTo if i == 0 else p.lineTo)(cx + r * math.cos(a), cy + r * math.sin(a))
        p.close(); c.drawPath(p, fl)
    elif name == "bolt":
        p = P(); p.moveTo(cx + u * 0.2, cy - u); p.lineTo(cx - u * 0.55, cy + u * 0.12); p.lineTo(cx - u * 0.02, cy + u * 0.12)
        p.lineTo(cx - u * 0.2, cy + u); p.lineTo(cx + u * 0.55, cy - u * 0.12); p.lineTo(cx + u * 0.02, cy - u * 0.12); p.close()
        c.drawPath(p, fl)
    elif name == "gear":
        p = P()
        for i in range(16):
            r = u * (0.95 if (i // 1) % 2 == 0 else 0.72)
            a = math.pi * 2 * i / 16
            (p.moveTo if i == 0 else p.lineTo)(cx + r * math.cos(a), cy + r * math.sin(a))
        p.close(); c.drawPath(p, st); c.drawCircle(cx, cy, u * 0.28, st)
    elif name == "plug":
        rrect(c, cx - u * 0.55, cy - u * 0.35, u * 1.1, u * 0.75, u * 0.2, stroke=color, sw=sw)
        c.drawLine(cx - u * 0.25, cy - u * 0.35, cx - u * 0.25, cy - u * 0.85, st)
        c.drawLine(cx + u * 0.25, cy - u * 0.35, cx + u * 0.25, cy - u * 0.85, st)
        c.drawLine(cx, cy + u * 0.4, cx, cy + u * 0.95, st)
    elif name == "team":
        for dx, k in ((-0.55, 0.75), (0.55, 0.75), (0, 1.0)):
            x = cx + dx * u
            c.drawCircle(x, cy - u * 0.38 * k, u * 0.26 * k, fl)
            rrect(c, x - u * 0.38 * k, cy + u * 0.02, u * 0.76 * k, u * 0.6 * k, u * 0.3 * k, fill=color)
    elif name == "mic":
        rrect(c, cx - u * 0.28, cy - u * 0.95, u * 0.56, u * 1.15, u * 0.28, fill=color)
        p = P(); p.addArc(skia.Rect.MakeXYWH(cx - u * 0.6, cy - u * 0.55, u * 1.2, u * 1.0), 0, 180); c.drawPath(p, st)
        c.drawLine(cx, cy + u * 0.45, cx, cy + u * 0.9, st)
    elif name == "image":
        rrect(c, cx - u, cy - u * 0.75, s, u * 1.5, u * 0.2, stroke=color, sw=sw)
        c.drawCircle(cx + u * 0.45, cy - u * 0.3, u * 0.16, fl)
        p = P(); p.moveTo(cx - u * 0.8, cy + u * 0.55); p.lineTo(cx - u * 0.25, cy - u * 0.1); p.lineTo(cx + u * 0.15, cy + u * 0.3)
        p.lineTo(cx + u * 0.4, cy + u * 0.08); p.lineTo(cx + u * 0.8, cy + u * 0.55); c.drawPath(p, st)
    elif name == "doc":
        p = P(); p.moveTo(cx - u * 0.7, cy - u); p.lineTo(cx + u * 0.3, cy - u); p.lineTo(cx + u * 0.7, cy - u * 0.6)
        p.lineTo(cx + u * 0.7, cy + u); p.lineTo(cx - u * 0.7, cy + u); p.close(); c.drawPath(p, st)
        for i in range(3):
            c.drawLine(cx - u * 0.38, cy - u * 0.25 + i * u * 0.38, cx + u * 0.38, cy - u * 0.25 + i * u * 0.38, st)
    elif name == "phone":
        c.save(); c.translate(cx, cy); c.rotate(-30)
        p = P(); p.moveTo(-u * 0.75, -u * 0.25); p.cubicTo(-u * 0.75, -u * 0.6, u * 0.75, -u * 0.6, u * 0.75, -u * 0.25)
        c.drawPath(p, paint(color, "stroke", sw * 1.6))
        rrect(c, -u * 0.95, -u * 0.3, u * 0.5, u * 0.45, u * 0.12, fill=color)
        rrect(c, u * 0.45, -u * 0.3, u * 0.5, u * 0.45, u * 0.12, fill=color)
        c.restore()
    elif name == "rocket":
        c.save(); c.translate(cx, cy); c.rotate(35)
        p = P(); p.moveTo(0, -u); p.cubicTo(u * 0.5, -u * 0.55, u * 0.42, u * 0.2, u * 0.3, u * 0.5); p.lineTo(-u * 0.3, u * 0.5)
        p.cubicTo(-u * 0.42, u * 0.2, -u * 0.5, -u * 0.55, 0, -u); p.close(); c.drawPath(p, st)
        c.drawCircle(0, -u * 0.25, u * 0.16, fl)
        p = P(); p.moveTo(-u * 0.32, u * 0.2); p.lineTo(-u * 0.6, u * 0.62); p.lineTo(-u * 0.3, u * 0.5); c.drawPath(p, st)
        p = P(); p.moveTo(u * 0.32, u * 0.2); p.lineTo(u * 0.6, u * 0.62); p.lineTo(u * 0.3, u * 0.5); c.drawPath(p, st)
        c.drawLine(0, u * 0.62, 0, u * 0.95, paint(color, "stroke", sw))
        c.restore()
    elif name == "id":
        rrect(c, cx - u, cy - u * 0.68, s, u * 1.36, u * 0.18, stroke=color, sw=sw)
        c.drawCircle(cx - u * 0.45, cy - u * 0.08, u * 0.22, fl)
        rrect(c, cx - u * 0.72, cy + u * 0.18, u * 0.55, u * 0.28, u * 0.12, fill=color)
        c.drawLine(cx + u * 0.05, cy - u * 0.2, cx + u * 0.7, cy - u * 0.2, st)
        c.drawLine(cx + u * 0.05, cy + u * 0.2, cx + u * 0.55, cy + u * 0.2, st)
    elif name == "pulse":
        p = P(); pts = [(-1, 0.1), (-0.45, 0.1), (-0.25, -0.7), (0.05, 0.75), (0.3, -0.2), (0.45, 0.1), (1, 0.1)]
        for i, (a, b) in enumerate(pts):
            (p.moveTo if i == 0 else p.lineTo)(cx + a * u, cy + b * u)
        c.drawPath(p, st)
    elif name == "speaker":
        p = P(); p.moveTo(cx - u * 0.9, cy - u * 0.3); p.lineTo(cx - u * 0.5, cy - u * 0.3); p.lineTo(cx - u * 0.05, cy - u * 0.75)
        p.lineTo(cx - u * 0.05, cy + u * 0.75); p.lineTo(cx - u * 0.5, cy + u * 0.3); p.lineTo(cx - u * 0.9, cy + u * 0.3); p.close()
        c.drawPath(p, fl)
        for r in (0.4, 0.75):
            q = P(); q.addArc(skia.Rect.MakeXYWH(cx - r * u, cy - r * u, 2 * r * u, 2 * r * u), -45, 90); c.drawPath(q, st)
    elif name == "link":
        for dx in (-0.32, 0.32):
            c.save(); c.translate(cx + dx * u, cy); c.rotate(-40)
            rrect(c, -u * 0.55, -u * 0.25, u * 1.1, u * 0.5, u * 0.25, stroke=color, sw=sw); c.restore()
    elif name == "person":
        c.drawCircle(cx, cy - u * 0.42, u * 0.34, fl)
        rrect(c, cx - u * 0.6, cy + u * 0.05, u * 1.2, u * 0.85, u * 0.45, fill=color)


# ---------------------------------------------------------------- the map's layout (map space; the camera moves over it)
ANCHOR = (540.0, 790.0)
import os
LINK = os.environ.get("REEL_LINK", "Link in bio")  # "Link in the comments" for the YouTube Short
PRE = 1.0  # seconds of the finished map before the voice starts
HUB = (540.0, 900.0)
HUB_R = 132.0
TOP = {"most": (72, 430, 446, 176), "builders": (562, 430, 446, 176)}
CARD_W, CARD_H = 318, 252
CARDS = [  # step, x, y, colour, title, subtitle, chips [(icon, label, (line, word))]
    dict(x=72, y=628, col=BLUE, ink="#ffffff", title="Chat app", sub="on Microsoft Foundry", line="m04",
         chips=[("cloud", "Foundry", "Foundry"), ("wrench", "Tools", "tools"), ("folder", "Your files", "files"), ("shield", "Guardrails", "guardrails")]),
    dict(x=690, y=628, col=GREEN, ink="#ffffff", title="Agent that acts", sub="tools, MCP, teams", line="m05",
         chips=[("bolt", "Acts", "act"), ("gear", "Custom tools", "custom"), ("plug", "MCP server", "MCP"), ("team", "Agent team", "team")]),
    dict(x=690, y=912, col=YELLOW, ink=INK, title="Listens & sees", sub="speech and vision", line="m06",
         chips=[("mic", "Speech", "listens"), ("image", "Photos", "photos"), ("doc", "Invoices", "invoices"), ("phone", "Calls", "calls")]),
    dict(x=72, y=912, col=RED, ink="#ffffff", title="Ship it", sub="to production", line="m07",
         chips=[("rocket", "Ship", "ship"), ("cloud", "Production", "production"), ("id", "Identity", "identity"), ("pulse", "Monitoring", "monitoring")]),
]
CTA = (72, 1186, 936, 92)


def card_center(i):
    d = CARDS[i]
    return d["x"] + CARD_W / 2, d["y"] + CARD_H / 2


class Reel:
    def __init__(self, timing: Timing, voice: Path | None):
        self.T = timing
        self.logo = skia.Image.MakeFromEncoded(skia.Data.MakeFromFileName(str(LOGO)))
        self.env = None
        if voice and voice.exists():
            import soundfile as sf
            y, sr = sf.read(str(voice))
            y = y if y.ndim == 1 else y.mean(1)
            hop = sr // FPS
            n = len(y) // hop
            rms = np.sqrt(np.mean(y[: n * hop].reshape(n, hop) ** 2, axis=1))
            self.env = np.clip(rms / (np.percentile(rms[rms > 0.005], 90) + 1e-6), 0, 1.2) if (rms > 0.005).any() else rms
        T = self.T
        self.c = {  # cues
            "most": T.cue("m01", "Most"), "type": T.cue("m01", "type"), "question": T.cue("m01", "question"), "answer1": T.cue("m01", "answer"),
            "builders": T.cue("m02", "Builders"), "build": T.cue("m02", "build"), "agent2": T.cue("m02", "agent"),
            "answer2": T.cue("m02", "answer"), "work": T.cue("m02", "work"),
            "ai103": T.cue("m03", "AI-103"), "azure": T.cue("m03", "Azure"), "one": T.cue("m03", "one"), "step": T.cue("m03", "step"),
            "from": T.cue("m08", "From"), "chatbot": T.cue("m08", "chatbot"), "agent8": T.cue("m08", "agent"),
            "works": T.cue("m08", "works"), "full": T.cue("m08", "full"), "learning": T.cue("m08", "Learning"), "link": T.cue("m08", "link"),
        }
        self.card_at = [T.start(d["line"]) for d in CARDS]
        self.chip_at = [[T.cue(d["line"], w) for (_, _, w) in d["chips"]] for d in CARDS]
        self.title_at = [T.cue("m04", "chat"), T.cue("m05", "learns"), T.cue("m06", "listens"), T.cue("m07", "ship")]
        self.done_at = [T.cue("m04", "guardrails") + 0.5, T.cue("m05", "team") + 0.5, T.cue("m06", "calls") + 0.4, T.cue("m07", "monitoring") + 0.5]
        self.cam = self.camera_keys()

    # ------------------------------------------------------------ camera
    def camera_keys(self):
        T, c = self.T, self.c
        mid = lambda i: ((HUB[0] + card_center(i)[0]) / 2, (HUB[1] + card_center(i)[1]) / 2 - 10)
        most = (TOP["most"][0] + TOP["most"][2] / 2, TOP["most"][1] + TOP["most"][3] / 2 - 70)
        bld = (TOP["builders"][0] + TOP["builders"][2] / 2, TOP["builders"][1] + TOP["builders"][3] / 2 - 70)
        full = (540.0, 778.0)
        keys = [  # (time the move starts, focus, scale, seconds to get there)
            (-9.0, most, 2.05, 0.01),
            (c["builders"] - 0.35, bld, 1.95, 0.75),
            (c["agent2"] - 0.1, (bld[0] - 120, 690.0), 1.55, 0.9),
            (T.start("m03") - 0.3, (HUB[0], HUB[1] + 20), 1.75, 0.8),
            (c["step"] - 0.25, full, 1.0, 0.9),
        ]
        for i, d in enumerate(CARDS):
            keys.append((self.card_at[i] - 0.3, mid(i), 1.5, 0.75))
        keys.append((c["from"] - 0.3, full, 1.0, 0.9))
        keys.append((c["full"] - 0.1, (540.0, 810.0), 1.0, 0.6))
        return keys

    def camera(self, t):
        f, s = self.cam[0][1], self.cam[0][2]
        for (at, foc, sc, dur) in self.cam:
            if t < at:
                break
            x = ease_io(prog(t, at, dur))
            f = (lerp(f[0], foc[0], x), lerp(f[1], foc[1], x))
            s = lerp(s, sc, x)
        drift = 1 + 0.012 * math.sin(t * 0.5)
        return f, s * drift

    # ------------------------------------------------------------ one frame
    def frame(self, c: skia.Canvas, real: float):
        """real is the film's clock; the story (voice) starts PRE seconds in, after a glimpse of the finished map."""
        t = real - PRE
        glimpse = real < PRE
        if glimpse:
            t = self.c["link"] + 0.6
        c.clear(hexc(GROUND))
        self.glows(c, real)
        if glimpse or real < PRE + 0.55:
            k = ease_io(prog(real, PRE - 0.35, 0.9))
            most = (TOP["most"][0] + TOP["most"][2] / 2, TOP["most"][1] + TOP["most"][3] / 2 - 70)
            fx, fy = lerp(540.0, most[0], k), lerp(785.0, most[1], k)
            s = lerp(1.1 + 0.04 * real, 2.05, k)
        else:
            (fx, fy), s = self.camera(t)
        c.save()
        c.translate(ANCHOR[0], ANCHOR[1])
        c.scale(s, s)
        c.translate(-fx, -fy)
        self.grid(c, t)
        self.title(c, t)
        self.top_cards(c, t)
        self.skeleton(c, t)
        for i in range(4):
            self.arrow(c, t, i)
        self.hub(c, t)
        for i in range(4):
            self.card(c, t, i)
        self.mascot(c, t)
        self.cta(c, t)
        if not glimpse:
            self.confetti(c, t)
        c.restore()
        if glimpse:
            self.hook(c, real)
        else:
            self.caption(c, t)
        self.flash(c, real)

    def hook(self, c, real):
        k = clamp(real / 0.14)
        with Group(c, 1.0, 0.72 + 0.28 * back(k, 2.2), 540, 1470):
            for i, (word, col) in enumerate((("AI-103", BLUE), ("IN ONE MAP", INK))):
                tw = measure(word, 92, "Black")
                y = 1450 + i * 118
                rrect(c, 540 - tw / 2 - 26, y - 80, tw + 52, 104, 24, fill=hexc(col), shadow=14)
                text(c, word, 540, y, 92, hexc("#ffffff"), "Black", "center")

    def flash(self, c, real):
        a = 1 - prog(real, 0, 0.2)
        b = math.sin(math.pi * prog(real, PRE - 0.12, 0.3))
        a = max(a, b * 0.92)
        if a > 0:
            c.drawPaint(paint(hexc(GROUND, a)))

    def glows(self, c, t):
        for i, (col, x, y) in enumerate(((SKY, 120, 260), (GREEN, 980, 520), (YELLOW, 960, 1500), (RED, 80, 1300))):
            x += 60 * math.sin(t * 0.25 + i * 1.7)
            y += 50 * math.cos(t * 0.21 + i)
            p = skia.Paint(AntiAlias=True)
            p.setShader(skia.GradientShader.MakeRadial(skia.Point(x, y), 560, [hexc(col, 0.13), hexc(col, 0.0)]))
            c.drawCircle(x, y, 560, p)

    def grid(self, c, t):
        p = paint(hexc("#c9d1de", 0.55))
        for y in range(-600, 2500, 44):
            for x in range(-900, 2000, 44):
                c.drawCircle(x, y, 2.1, p)

    # ------------------------------------------------------------ title
    def title(self, c, t):
        a, sc = pop(t, self.c["ai103"], 0.45)
        if a <= 0:
            return
        with Group(c, a, sc, 540, 330):
            w = measure("AI-103", 34, "Black") + 44
            rrect(c, 540 - w / 2, 282, w, 54, 27, fill=hexc(BLUE), shadow=10)
            text(c, "AI-103", 540, 321, 34, hexc("#ffffff"), "Black", "center")
            text(c, "Build one AI agent. Ship it.", 540, 392, 46, hexc(INK), "Black", "center")

    # ------------------------------------------------------------ the two cards at the top
    def top_cards(self, c, t):
        cc = self.c
        # Most people
        x, y, w, h = TOP["most"]
        a, sc = pop(t, cc["most"] - 0.1, 0.45)
        if a > 0:
            dim = 1.0 - 0.45 * prog(t, cc["builders"], 0.6) + 0.45 * prog(t, self.T.start("m03"), 0.6)
            glow = math.sin(math.pi * prog(t, cc["chatbot"], 0.9))
            with Group(c, a * dim, sc, x + w / 2, y + h / 2):
                rrect(c, x, y, w, h, 26, fill=hexc("#ffffff"), shadow=16, stroke=hexc(MUTE, 0.35 + 0.65 * glow), sw=2 + 4 * glow)
                text(c, "MOST PEOPLE", x + 26, y + 44, 24, hexc(INK2), "ExtraBold")
                text(c, "use AI like this", x + 26 + measure("MOST PEOPLE ", 24, "ExtraBold"), y + 44, 24, hexc(MUTE), "SemiBold")
                # question -> answer
                qa, qs = pop(t, cc["type"])
                with Group(c, qa, qs, x + 90, y + 112):
                    rrect(c, x + 34, y + 76, 112, 72, 22, fill=hexc("#eef1f6"))
                    icon(c, "question", x + 90, y + 112, 46, hexc(INK2))
                ar = ease_out(prog(t, cc["question"], 0.5))
                if ar > 0:
                    pth = skia.Path(); pth.moveTo(x + 162, y + 112); pth.lineTo(x + 162 + 112 * ar, y + 112)
                    c.drawPath(pth, paint(hexc(MUTE), "stroke", 6))
                    if ar > 0.95:
                        hp = skia.Path(); hp.moveTo(x + 262, y + 100); hp.lineTo(x + 278, y + 112); hp.lineTo(x + 262, y + 124)
                        c.drawPath(hp, paint(hexc(MUTE), "stroke", 6))
                aa, asc = pop(t, cc["answer1"])
                with Group(c, aa, asc, x + 352, y + 112):
                    rrect(c, x + 296, y + 76, 112, 72, 22, fill=hexc("#eef1f6"))
                    icon(c, "answer", x + 352, y + 112, 46, hexc(INK2))
                if aa > 0:
                    text(c, "that's it", x + 220, y + 160, 20, hexc(MUTE, aa), "SemiBold", "center")
        # Builders
        x, y, w, h = TOP["builders"]
        a, sc = pop(t, cc["builders"] - 0.1, 0.45)
        if a > 0:
            glow = math.sin(math.pi * prog(t, cc["agent8"], 0.9))
            with Group(c, a, sc, x + w / 2, y + h / 2):
                rrect(c, x, y, w, h, 26, fill=hexc("#ffffff"), shadow=18, stroke=hexc(BLUE, 0.5 + 0.5 * glow), sw=3 + 4 * glow)
                text(c, "BUILDERS", x + 26, y + 44, 24, hexc(BLUE), "ExtraBold")
                text(c, "build an agent", x + 26 + measure("BUILDERS ", 24, "ExtraBold"), y + 44, 24, hexc(MUTE), "SemiBold")
                steps = [("target", "Goal", cc["build"]), ("list", "Plan", cc["agent2"]), ("wrench", "Tools", cc["answer2"]), ("check", "Done", cc["work"])]
                for k, (ic, lab, at) in enumerate(steps):
                    cx = x + 62 + k * 107
                    pa, ps = pop(t, at)
                    if k > 0:
                        lp = ease_out(prog(t, at - 0.15, 0.3))
                        if lp > 0:
                            c.drawLine(cx - 107 + 36, y + 106, cx - 107 + 36 + (107 - 72) * lp, y + 106, paint(hexc(BLUE, 0.6), "stroke", 4))
                    with Group(c, pa, ps, cx, y + 106):
                        done = k == 3
                        rrect(c, cx - 34, y + 72, 68, 68, 20, fill=hexc(GREEN if done else BLUE))
                        icon(c, ic, cx, y + 106, 34, hexc("#ffffff"))
                        text(c, lab, cx, y + 164, 19, hexc(INK2), "Bold", "center")

    # ------------------------------------------------------------ the four empty places, then the arrows
    def skeleton(self, c, t):
        at = self.c["step"]
        for i, d in enumerate(CARDS):
            a, sc = pop(t, at + 0.1 + i * 0.13, 0.4)
            filled = prog(t, self.card_at[i] + 0.05, 0.3)
            if a <= 0 or filled >= 1:
                continue
            with Group(c, a * (1 - filled), sc, d["x"] + CARD_W / 2, d["y"] + CARD_H / 2):
                p = paint(hexc(d["col"], 0.75), "stroke", 3.5)
                p.setPathEffect(skia.DashPathEffect.Make([14, 10], t * 30))
                c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(d["x"], d["y"], CARD_W, CARD_H), 26, 26), p)
                c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(d["x"], d["y"], CARD_W, CARD_H), 26, 26), paint(hexc(d["col"], 0.06)))
                text(c, str(i + 1), d["x"] + CARD_W / 2, d["y"] + CARD_H / 2 + 40, 112, hexc(d["col"], 0.55), "Black", "center")

    def arrow_path(self, i):
        cx, cy = card_center(i)
        left = cx < HUB[0]
        up = cy < HUB[1]
        ang = math.atan2(cy - HUB[1], cx - HUB[0])
        sx, sy = HUB[0] + math.cos(ang) * (HUB_R + 8), HUB[1] + math.sin(ang) * (HUB_R + 8)
        ex = CARDS[i]["x"] + (CARD_W + 6 if left else -6)
        ey = cy + (-30 if up else 30)
        p = skia.Path(); p.moveTo(sx, sy)
        p.cubicTo(sx + (ex - sx) * 0.15, sy + (ey - sy) * 0.9, ex + (24 if left else -24), ey, ex, ey)
        return p, ex, ey, left

    def arrow(self, c, t, i):
        at = self.card_at[i]
        pr = ease_out(prog(t, at + 0.15, 0.7))
        if pr <= 0:
            return
        p, ex, ey, left = self.arrow_path(i)
        col = CARDS[i]["col"]
        st = paint(hexc(col), "stroke", 7)
        st.setPathEffect(skia.DashPathEffect.Make([2, 15], -t * 40))
        c.drawPath(path_part(p, pr), st)
        if pr >= 0.98:
            d = 1 if left else -1
            hp = skia.Path(); hp.moveTo(ex + 18 * d, ey - 14); hp.lineTo(ex, ey); hp.lineTo(ex + 18 * d, ey + 14)
            c.drawPath(hp, paint(hexc(col), "stroke", 7))

    # ------------------------------------------------------------ hub
    def hub(self, c, t):
        a, sc = pop(t, self.c["agent2"] - 0.05, 0.5)
        if a <= 0:
            return
        x, y = HUB
        with Group(c, a, sc, x, y):
            p = paint(hexc("#ffffff"))
            p.setImageFilter(skia.ImageFilters.DropShadow(0, 10, 22, 22, hexc(BLUE, 0.18)))
            c.drawCircle(x, y, HUB_R, p)
            rect = skia.Rect.MakeXYWH(x - HUB_R + 7, y - HUB_R + 7, 2 * HUB_R - 14, 2 * HUB_R - 14)
            starts = [-180, -90, 0, 90]  # TL, TR, BR, BL quarters, in step order
            for i in range(4):
                g = skia.Path(); g.addArc(rect, starts[i] + 4, 82)
                c.drawPath(g, paint(hexc(LINE), "stroke", 12, cap="butt"))
                f = ease_out(prog(t, self.done_at[i], 0.6))
                if f > 0:
                    g = skia.Path(); g.addArc(rect, starts[i] + 4, 82 * f)
                    c.drawPath(g, paint(hexc(CARDS[i]["col"]), "stroke", 12, cap="butt"))
            # name plate under the hub
            pa, ps = pop(t, self.c["azure"], 0.4)
            pa *= 1 - prog(t, self.c["link"] - 0.1, 0.25)  # the link pill takes its place at the end
            if pa > 0:
                with Group(c, pa, ps, x, y + HUB_R + 92):
                    w = measure("Microsoft Azure", 22, "Bold") + 36
                    rrect(c, x - w / 2, y + HUB_R + 72, w, 42, 21, fill=hexc(INK))
                    text(c, "Microsoft Azure", x, y + HUB_R + 100, 22, hexc("#ffffff"), "Bold", "center")

    def module_color(self, t):
        col = BLUE
        for i in range(4):
            if t >= self.card_at[i]:
                col = CARDS[i]["col"]
        if t >= self.c["from"]:
            col = MOD[int(t * 3) % 4]
        return col

    # ------------------------------------------------------------ the agent in the hub
    def mascot(self, c, t):
        a, sc = pop(t, self.c["agent2"] + 0.1, 0.55)
        if a <= 0:
            return
        x, y = HUB
        bob = 5 * math.sin(t * 2.4)
        jump = 0.0
        jp = prog(t, self.c["works"], 0.7)
        if 0 < jp < 1:
            jump = -40 * math.sin(math.pi * jp)
        fly = 0.0  # lifts a little when it ships
        sp = prog(t, self.c.get("ship", self.chip_at[3][0]), 0.8)
        fl_on = self.chip_at[3][0] <= t < self.c["from"]
        if fl_on:
            fly = -14 * ease_out(prog(t, self.chip_at[3][0], 0.6))
        with Group(c, a, sc, x, y + 40):
            c.save(); c.translate(0, bob + jump + fly)
            col = self.module_color(t)
            # shadow
            c.drawOval(skia.Rect.MakeXYWH(x - 58, y + 98 - (bob + jump + fly) * 0.6, 116, 16), paint(hexc("#0f172a", 0.10)))
            # flame (ship)
            if fl_on:
                fa = prog(t, self.chip_at[3][0], 0.3)
                fh = 34 + 10 * math.sin(t * 40)
                fp = skia.Path(); fp.moveTo(x - 22, y + 74); fp.cubicTo(x - 18, y + 74 + fh * 0.7, x - 4, y + 74 + fh, x, y + 74 + fh)
                fp.cubicTo(x + 4, y + 74 + fh, x + 18, y + 74 + fh * 0.7, x + 22, y + 74); fp.close()
                c.drawPath(fp, paint(hexc(RED, 0.9 * fa)))
                c.drawOval(skia.Rect.MakeXYWH(x - 10, y + 76, 20, fh * 0.55), paint(hexc(YELLOW, fa)))
            # body
            rrect(c, x - 56, y + 4, 112, 74, 30, fill=hexc(BLUE))
            rrect(c, x - 34, y + 18, 68, 44, 16, fill=hexc("#ffffff", 0.92))
            # chest: shield after guardrails, else a light
            if t >= self.chip_at[0][3]:
                sa, ss = pop(t, self.chip_at[0][3])
                with Group(c, sa, ss, x, y + 40):
                    icon(c, "shield", x, y + 40, 34, hexc(BLUE))
            else:
                c.drawCircle(x, y + 40, 8, paint(hexc(SKY)))
            # arms
            wave = math.sin(t * 3.2) * 10
            for d in (-1, 1):
                c.save(); c.translate(x + d * 58, y + 22); c.rotate(d * (25 + (wave if d == 1 else -wave * 0.4)))
                rrect(c, -10, 0, 20, 52, 10, fill=hexc("#2B88D8")); c.restore()
            # wrench in the right hand once it acts
            if t >= self.chip_at[1][0]:
                wa, ws = pop(t, self.chip_at[1][0])
                with Group(c, wa, ws, x + 92, y + 72):
                    icon(c, "wrench", x + 92, y + 72, 40, hexc(GREEN))
            # head
            rrect(c, x - 82, y - 128, 164, 128, 40, fill=hexc("#ffffff"), stroke=hexc(BLUE), sw=6)
            rrect(c, x - 64, y - 112, 128, 92, 28, fill=hexc("#16213a"))
            # antenna
            c.drawLine(x, y - 128, x, y - 160, paint(hexc(BLUE), "stroke", 6))
            gl = skia.Paint(AntiAlias=True)
            gl.setShader(skia.GradientShader.MakeRadial(skia.Point(x, y - 168), 30, [hexc(col, 0.55), hexc(col, 0)]))
            c.drawCircle(x, y - 168, 30, gl)
            c.drawCircle(x, y - 168, 12, paint(hexc(col)))
            # eyes: blink; scan line while it reads
            blink = 1.0
            ph = (t % 3.4)
            if ph < 0.14:
                blink = abs(ph - 0.07) / 0.07
            looking = self.chip_at[2][1] <= t < self.T.start("m07")
            for d in (-1, 1):
                ex = x + d * 28
                eh = 30 * max(0.12, blink)
                rrect(c, ex - 13, y - 82 - eh / 2 + 4, 26, eh, 12, fill=hexc(SKY if not looking else YELLOW))
            if looking:
                sy = y - 104 + 76 * (0.5 + 0.5 * math.sin(t * 5))
                c.drawLine(x - 56, sy, x + 56, sy, paint(hexc(YELLOW, 0.8), "stroke", 3))
            # mouth: opens with the voice
            amp = self.amp(t)
            mh = 5 + 20 * amp
            rrect(c, x - 18, y - 52 - mh / 2 + 6, 36, mh, min(10, mh / 2), fill=hexc(SKY))
            # headset once it listens
            if t >= self.chip_at[2][0]:
                ha, hs = pop(t, self.chip_at[2][0])
                with Group(c, ha, hs, x, y - 70):
                    hp = skia.Path(); hp.addArc(skia.Rect.MakeXYWH(x - 96, y - 150, 192, 170), 180, 180)
                    c.drawPath(hp, paint(hexc(INK), "stroke", 8))
                    for d in (-1, 1):
                        rrect(c, x + d * 96 - 14, y - 86, 28, 46, 12, fill=hexc(YELLOW))
                    mp = skia.Path(); mp.moveTo(x - 96, y - 44); mp.cubicTo(x - 96, y - 10, x - 60, y - 8, x - 34, y - 14)
                    c.drawPath(mp, paint(hexc(INK), "stroke", 5))
                    c.drawCircle(x - 32, y - 14, 7, paint(hexc(INK)))
            # sound waves while it speaks (line m06)
            if self.T.cue("m06", "speaks") <= t < self.T.end("m06") + 0.3:
                for k in range(3):
                    r = 30 + ((t * 70 + k * 26) % 78)
                    al = 1 - (r - 30) / 78
                    wp = skia.Path(); wp.addArc(skia.Rect.MakeXYWH(x + 96 - r, y - 64 - r, 2 * r, 2 * r), -40, 80)
                    c.drawPath(wp, paint(hexc(YELLOW, al), "stroke", 5))
            # speech bubble while it is a chat app
            if self.title_at[0] <= t < self.T.start("m05") + 0.3:
                ba, bs = pop(t, self.title_at[0])
                ba *= 1 - prog(t, self.T.start("m05"), 0.3)
                with Group(c, ba, bs, x - 70, y - 210):
                    rrect(c, x - 134, y - 246, 118, 66, 26, fill=hexc(BLUE), shadow=8)
                    tp = skia.Path(); tp.moveTo(x - 44, y - 184); tp.lineTo(x - 26, y - 160); tp.lineTo(x - 64, y - 182); c.drawPath(tp, paint(hexc(BLUE)))
                    for k in range(3):
                        o = 0.4 + 0.6 * max(0, math.sin(t * 7 - k * 0.8))
                        c.drawCircle(x - 101 + k * 26, y - 213, 7, paint(hexc("#ffffff", o)))
            # ID badge
            if t >= self.chip_at[3][2]:
                ia, isc = pop(t, self.chip_at[3][2])
                with Group(c, ia, isc, x - 70, y + 50):
                    c.drawLine(x - 40, y + 8, x - 70, y + 34, paint(hexc(RED), "stroke", 4))
                    rrect(c, x - 98, y + 30, 58, 44, 9, fill=hexc("#ffffff"), stroke=hexc(RED), sw=4)
                    icon(c, "id", x - 69, y + 52, 38, hexc(RED), 3.2)
            # monitoring line over the head
            if self.chip_at[3][3] <= t:
                ma, ms = pop(t, self.chip_at[3][3])
                with Group(c, ma, ms, x + 75, y - 212):
                    rrect(c, x + 16, y - 246, 118, 64, 20, fill=hexc("#ffffff"), stroke=hexc(RED), sw=4, shadow=8)
                    pp = skia.Path()
                    for k in range(40):
                        px = x + 26 + k * 2.5
                        ph2 = (k * 0.35 - t * 6) % (2 * math.pi)
                        py = y - 214 + (-18 if 1.2 < ph2 < 1.5 else 12 if 1.5 <= ph2 < 1.8 else 0)
                        (pp.moveTo if k == 0 else pp.lineTo)(px, py)
                    c.drawPath(pp, paint(hexc(RED), "stroke", 3.5))
            c.restore()
        # the team: two small agents join (and stay)
        if t >= self.chip_at[1][3]:
            for k, d in enumerate((-1, 1)):
                ta, ts = pop(t, self.chip_at[1][3] + k * 0.12, 0.5)
                bx, by = x + d * 104, y + 150 + 3 * math.sin(t * 3 + k)
                with Group(c, ta, ts * 0.62, bx, by):
                    rrect(c, bx - 38, by - 40, 76, 60, 20, fill=hexc("#ffffff"), stroke=hexc(GREEN), sw=5)
                    rrect(c, bx - 28, by - 31, 56, 40, 13, fill=hexc("#16213a"))
                    for e in (-1, 1):
                        c.drawCircle(bx + e * 11, by - 12, 5.5, paint(hexc("#9be15d")))
                    rrect(c, bx - 26, by + 22, 52, 34, 14, fill=hexc(GREEN))

    def amp(self, t):
        if self.env is not None:
            i = int(t * FPS)
            return float(self.env[i]) if 0 <= i < len(self.env) else 0.0
        if not self.T.talking(t):
            return 0.0
        return 0.5 + 0.5 * abs(math.sin(t * 17))

    # ------------------------------------------------------------ a module card
    def card(self, c, t, i):
        d = CARDS[i]
        at = self.card_at[i]
        a, sc = pop(t, at + 0.1, 0.5)
        if a <= 0:
            return
        x, y, col = d["x"], d["y"], d["col"]
        done = math.sin(math.pi * prog(t, self.done_at[i], 0.8))
        with Group(c, a, sc, x + CARD_W / 2, y + CARD_H / 2):
            rrect(c, x, y, CARD_W, CARD_H, 26, fill=hexc("#ffffff"), shadow=20, stroke=hexc(col, 0.25 + 0.75 * done), sw=2 + 5 * done)
            # header wipes in
            hp = ease_out(prog(t, at + 0.2, 0.45))
            c.save()
            c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, CARD_W, CARD_H), 26, 26), True)
            c.drawRect(skia.Rect.MakeXYWH(x, y, CARD_W * hp, 62), paint(hexc(col)))
            c.restore()
            if hp > 0.3:
                c.drawCircle(x + 34, y + 31, 18, paint(hexc("#ffffff", 0.95)))
                text(c, str(i + 1), x + 34, y + 40, 24, hexc(col if col != YELLOW else INK), "Black", "center")
                # title types on its word
                tp = prog(t, self.title_at[i], 0.35)
                s = d["title"][: int(round(len(d["title"]) * tp))]
                text(c, s, x + 62, y + 41, 27, hexc(d["ink"]), "ExtraBold")
            # chips 2 x 2
            for k, (ic, lab, _) in enumerate(d["chips"]):
                cx = x + 16 + (k % 2) * 147
                cy = y + 76 + (k // 2) * 86
                ca, cs = pop(t, self.chip_at[i][k], 0.35)
                if ca <= 0:
                    rrect(c, cx, cy, 139, 76, 16, stroke=hexc(LINE), sw=2)
                    continue
                lit = math.sin(math.pi * prog(t, self.chip_at[i][k], 0.6))
                with Group(c, ca, cs, cx + 69, cy + 38):
                    rrect(c, cx, cy, 139, 76, 16, fill=hexc(col, 0.12 + 0.2 * lit))
                    icon(c, ic, cx + 69, cy + 27, 30, hexc(col if col != YELLOW else "#b37f00"))
                    text(c, lab, cx + 69, cy + 66, 17, hexc(INK), "Bold", "center")

    # ------------------------------------------------------------ the ask at the end
    def cta(self, c, t):
        a, sc = pop(t, self.c["full"] - 0.05, 0.5)
        if a <= 0:
            return
        x, y, w, h = CTA
        with Group(c, a, sc, x + w / 2, y + h / 2, dy=30 * (1 - ease_out(prog(t, self.c["full"] - 0.05, 0.5)))):
            rrect(c, x, y, w, h, h / 2, fill=hexc(INK), shadow=18)
            lw = 210
            lh = lw * self.logo.height() / self.logo.width()
            rrect(c, x + 12, y + 12, lw + 28, h - 24, (h - 24) / 2, fill=hexc("#ffffff"))
            c.drawImageRect(self.logo, skia.Rect.MakeXYWH(x + 26, y + h / 2 - lh / 2, lw, lh), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
            la = prog(t, self.c["learning"], 0.3)
            text(c, "AI-103 full course", x + lw + 62, y + 40, 24, hexc("#ffffff"), "ExtraBold")
            text(c, "Learning Studio  ·  gennoor.com/studio", x + lw + 62, y + 72, 22, hexc("#cbd5e1", 0.3 + 0.7 * la), "SemiBold")
        # link in bio
        la, ls = pop(t, self.c["link"], 0.4)
        if la > 0:
            pul = 1 + 0.05 * math.sin(t * 6)
            with Group(c, la, ls * pul, 540, y - 34):
                w2 = measure(LINK, 24, "ExtraBold") + 82
                rrect(c, 540 - w2 / 2, y - 60, w2, 52, 26, fill=hexc(BLUE), shadow=12)
                icon(c, "link", 540 - w2 / 2 + 34, y - 34, 26, hexc("#ffffff"), 3.6)
                text(c, LINK, 540 - w2 / 2 + 58, y - 26, 24, hexc("#ffffff"), "ExtraBold")

    def confetti(self, c, t):
        at = self.c["works"]
        if not (at <= t < at + 2.6):
            return
        rng = np.random.default_rng(7)
        k = t - at
        for n in range(70):
            ang = rng.uniform(-math.pi, 0)
            sp = rng.uniform(380, 820)
            x = HUB[0] + math.cos(ang) * sp * k
            y = HUB[1] - 40 + math.sin(ang) * sp * k + 520 * k * k
            a = clamp(1 - k / 2.6)
            c.save(); c.translate(x, y); c.rotate(rng.uniform(0, 360) + k * rng.uniform(-400, 400))
            c.drawRect(skia.Rect.MakeXYWH(-7, -4, 14, 8), paint(hexc(MOD[n % 4], a)))
            c.restore()

    # ------------------------------------------------------------ the word being said, big
    KEY = {"ai", "agent", "ai103", "azure", "foundry", "tools", "files", "guardrails", "act", "mcp", "team", "agents", "listens",
           "speaks", "photos", "invoices", "calls", "ship", "production", "identity", "monitoring", "works", "learning", "studio",
           "bio", "comments", "builders", "work", "answer", "chatbot", "microsoft", "custom"}

    def caption(self, c, t):
        wd = self.T.word_at(t)
        if not wd:
            return
        w, s, line = wd
        word = w.strip(",.:").upper()
        k = clamp((t - s) / 0.12)
        scale = 0.72 + 0.28 * back(k, 2.2)
        size = 98 if len(word) < 9 else 84 if len(word) < 12 else 72
        cy = 1410
        key = tok(w) in self.KEY
        col = self.module_color(t) if line in ("m04", "m05", "m06", "m07") else BLUE
        if line in ("m01",):
            col = INK2
        with Group(c, 1.0, scale, 540, cy - 30):
            tw = measure(word, size, "Black")
            if key:
                pad = 26
                rrect(c, 540 - tw / 2 - pad, cy - size * 0.86, tw + 2 * pad, size * 1.12, 24, fill=hexc(col), shadow=14)
                text(c, word, 540, cy, size, hexc(INK if col == YELLOW else "#ffffff"), "Black", "center")
            else:
                text(c, word, 540, cy, size, hexc(INK), "Black", "center", stroke=hexc("#ffffff"), sw=16)

    def fade(self, c, t):
        a = 1 - prog(t, 0, 0.25)
        if a > 0:
            c.drawPaint(paint(hexc(GROUND, a)))


def main():
    args = sys.argv[1:]
    timing, out = Timing(args[0]), Path(args[1])
    opt = {args[i][2:]: args[i + 1] for i in range(2, len(args) - 1, 2) if args[i].startswith("--")}
    reel = Reel(timing, Path(opt["voice"]) if "voice" in opt else None)
    surf = skia.Surface(W, H)
    if "stills" in opt:
        out.mkdir(parents=True, exist_ok=True)
        for ts in opt["stills"].split(","):
            tt = float(ts)
            reel.frame(surf.getCanvas(), tt)
            surf.makeImageSnapshot().save(str(out / f"t{tt:05.1f}.png"), skia.kPNG)
        return
    t0 = float(opt.get("from", 0)); t1 = float(opt.get("to", timing.duration + PRE))
    n0, n1 = int(t0 * FPS), int(t1 * FPS)
    ff = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgra", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", str(out)],
                          stdin=subprocess.PIPE)
    for n in range(n0, n1):
        reel.frame(surf.getCanvas(), n / FPS)
        ff.stdin.write(surf.toarray(colorType=skia.kBGRA_8888_ColorType).tobytes())
        if n % 150 == 0:
            print(f"frame {n}/{n1}", flush=True)
    ff.stdin.close(); ff.wait()


if __name__ == "__main__":
    main()
