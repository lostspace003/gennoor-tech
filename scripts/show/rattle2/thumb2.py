"""Rattle version 2 YouTube thumbnail, 1280x720.   python thumb2.py <out.jpg>"""
import sys
from pathlib import Path
import skia
sys.path.insert(0, str(Path(__file__).parent))
import film2 as F  # noqa: E402
from film2 import *  # noqa: E402,F401,F403

surf = skia.Surface(W, H)
c = surf.getCanvas()
F.bg(c, "tunnel", 0, 1.08, 1.08, 0.62, 0.5)
c.drawPaint(F.P(0xFFFF2020, 0.10))
c.drawPaint(grad(0xF00B1220, 0x000B1220, 0, 0, 1150, 0, 1.0))
text(c, "1,200 TESTS", 90, 250, 150, 0xFF6EF7A1, 1, "fredoka", 700, align="l")
text(c, "PASSED.", 90, 395, 150, 0xFF6EF7A1, 1, "fredoka", 700, align="l")
text(c, "The doors still", 96, 545, 104, WHITE, 1, "fredoka", 700, align="l")
text(c, "opened.", 96, 655, 104, 0xFFFFD36B, 1, "fredoka", 700, align="l")
label(c, "Rattle: when AI must prove its code", 520, 860, 50, INK, WHITE, 1, 30, "fredoka", 700)
F.person(c, "kabir_shock", 1500, 1120, F.CHAR_H * 1.15, 0.0, False)
img = surf.makeImageSnapshot()
small = skia.Surface(1280, 720)
small.getCanvas().drawImageRect(img, skia.Rect.MakeWH(1280, 720), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
small.makeImageSnapshot().save(sys.argv[1], skia.kJPEG, 92)
