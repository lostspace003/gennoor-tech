"""The chosen Rattle thumbnail (option 2) with the Claude icon, owner's go-ahead (22 December 2026).
The icon is the official file from claude.ai (favicon.svg), drawn unaltered: same shape, same colour.
    python thumb_final.py <out.jpg>"""
import sys
from pathlib import Path
import skia
sys.path.insert(0, str(Path(__file__).parent))
import film2 as F  # noqa: E402
from film2 import *  # noqa: E402,F401,F403
from thumbs3 import big, YEL, GRN  # noqa: E402

SPARK = Path(__file__).parent / "assets" / "claude-spark-official.svg"


def spark(c, x, y, size):
    dom = skia.SVGDOM.MakeFromStream(skia.Stream.MakeFromFile(str(SPARK)))
    c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 248, size / 248); dom.render(c); c.restore()   # the file is 248 x 248


s = skia.Surface(W, H); c = s.getCanvas()
F.bg(c, "chip", 0, 1.15, 1.15, 0.35, 0.5, dark=0.25)
c.drawPaint(grad(0xF0070A12, 0x10070A12, 0, 0, 1300, 0, 1.0))
big(c, "RATTLE", 80, 330, 250, WHITE)
big(c, "AI MUST PROVE", 90, 500, 116, YEL)
big(c, "ITS CODE", 90, 630, 116, YEL)
stamp_mark(c, 860, 600, "PROVED", GRN, 1.0, rot=-10, size=72)
spark(c, 1170, 205, 200)
F.person(c, "meera_point", 1600, 1120, F.CHAR_H * 1.15, 0.0, False)
img = s.makeImageSnapshot()
small = skia.Surface(1280, 720)
small.getCanvas().drawImageRect(img, skia.Rect.MakeWH(1280, 720), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
small.makeImageSnapshot().save(sys.argv[1], skia.kJPEG, 93)
