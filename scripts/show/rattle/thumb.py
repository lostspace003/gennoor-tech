"""The Rattle film's YouTube thumbnail, 1280x720.   python thumb.py <out.jpg>"""
import sys
from pathlib import Path
import skia
sys.path.insert(0, str(Path(__file__).parent))
import film  # noqa
from kit import *  # noqa

surf = skia.Surface(W, H)
c = surf.getCanvas()
film.bg(c, "workshop_gate", 0, 0, 1, z=(1.05, 1.05))
c.drawPaint(grad(0xFF0B1220, 0x000B1220, 0, 0, 1100, 0, 0.75))
text(c, "RATTLE", 90, 300, 210, WHITE, 1, "fredoka", 700, align="l")
text(c, "AI must PROVE", 96, 430, 104, 0xFFFFD36B, 1, "fredoka", 700, align="l")
text(c, "its code", 96, 540, 104, 0xFFFFD36B, 1, "fredoka", 700, align="l")
label(c, "Anthropic's new language, explained", 450, 660, 44, INK, WHITE, 1, 30, "fredoka", 700)
turbo(c, 1390, 1060, 1.0, 0.6, "idle", look=0.4)
dot(c, 1700, 560, 1.25, 1.2, (-0.6, 0.3), stamp=(0.56, GREEN))
stamp_mark(c, 1560, 330, "PROVED", GREEN, 1.0, rot=-10, size=96)
img = surf.makeImageSnapshot()
small = skia.Surface(1280, 720)
small.getCanvas().drawImageRect(img, skia.Rect.MakeWH(1280, 720), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
small.makeImageSnapshot().save(sys.argv[1], skia.kJPEG, 92)
