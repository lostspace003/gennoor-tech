"""Three YouTube thumbnails for the Rattle story film, 1280x720.   python thumbs3.py <out dir>
The Claude mark appears only inside Gennoor's Claude Partner Network badge, as Anthropic supplied it (unaltered).
Rattle has no official logo, so its name is set as type."""
import sys
from pathlib import Path
import skia
sys.path.insert(0, str(Path(__file__).parent))
import film2 as F  # noqa: E402
from film2 import *  # noqa: E402,F401,F403

OUT = Path(sys.argv[1] if len(sys.argv) > 1 and __name__ == "__main__" else "/tmp/thumbs"); OUT.mkdir(parents=True, exist_ok=True)
BADGE = skia.Image.open(str(Path(__file__).resolve().parents[3] / "Gennoor-CPN-Certified-Kit/cpn/badges/cpn-certified-horizontal.png"))
YEL, RED_, GRN = 0xFFFFD36B, 0xFFFF4D4D, 0xFF3BD67A


def big(c, s, x, y, size, col, align="l"):
    """Heavy type with a soft dark shadow, readable on a phone."""
    for dx, dy, a in ((0, 10, 0.55), (0, 5, 0.6)):
        text(c, s, x + dx, y + dy, size, 0xFF000000, a, "fredoka", 700, align=align)
    text(c, s, x, y, size, col, 1, "fredoka", 700, align=align)


def badge(c, x, y, w=420):
    h = w * BADGE.height() / BADGE.width()
    c.drawImageRect(BADGE, skia.Rect.MakeXYWH(x, y, w, h), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))


def save(surf, name):
    img = surf.makeImageSnapshot()
    small = skia.Surface(1280, 720)
    small.getCanvas().drawImageRect(img, skia.Rect.MakeWH(1280, 720), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
    small.makeImageSnapshot().save(str(OUT / name), skia.kJPEG, 93)


# 1  The hook: AI wrote it. Who proves it?   (no logo)
s = skia.Surface(W, H); c = s.getCanvas()
F.bg(c, "tunnel", 0, 1.1, 1.1, 0.7, 0.5)
c.drawPaint(F.P(0xFFFF1A1A, 0.14))
c.drawPaint(grad(0xF5080B14, 0x00080B14, 0, 0, 1250, 0, 1.0))
big(c, "AI WROTE IT.", 80, 300, 170, WHITE)
big(c, "WHO PROVES IT?", 80, 500, 150, YEL)
label(c, "RATTLE  ·  Anthropic's new language", 520, 700, 54, INK, WHITE, 1, 30, "fredoka", 700)
F.person(c, "kabir_shock", 1660, 1140, F.CHAR_H * 1.2, 0.0, False)
save(s, "Thumbnail option 1 - AI wrote it, who proves it.jpg")

# 2  The promise: RATTLE, proved   (Claude Partner badge)
s = skia.Surface(W, H); c = s.getCanvas()
F.bg(c, "chip", 0, 1.15, 1.15, 0.35, 0.5, dark=0.25)
c.drawPaint(grad(0xF0070A12, 0x10070A12, 0, 0, 1300, 0, 1.0))
big(c, "RATTLE", 80, 330, 250, WHITE)
big(c, "AI MUST PROVE", 90, 500, 116, YEL)
big(c, "ITS CODE", 90, 630, 116, YEL)
stamp_mark(c, 860, 600, "PROVED", GRN, 1.0, rot=-10, size=72)
F.person(c, "meera_point", 1600, 1120, F.CHAR_H * 1.15, 0.0, False)
badge(c, 80, 830, 400)
save(s, "Thumbnail option 2 - Rattle, AI must prove its code.jpg")

# 3  Tested vs proved   (Claude Partner badge)
s = skia.Surface(W, H); c = s.getCanvas()
c.save(); c.clipRect(skia.Rect.MakeXYWH(0, 0, W / 2, H))
F.bg(c, "train", 0, 1.2, 1.2, 0.35, 0.5); c.drawPaint(F.P(0xFFB01010, 0.38)); c.restore()
c.save(); c.clipRect(skia.Rect.MakeXYWH(W / 2, 0, W / 2, H))
F.bg(c, "maths", 0, 1.2, 1.2, 0.7, 0.5); c.drawPaint(F.P(0xFF06301A, 0.45)); c.restore()
c.drawRect(skia.Rect.MakeXYWH(W / 2 - 6, 0, 12, H), F.P(WHITE, 0.95))
big(c, "TESTED", W / 4, 210, 150, WHITE, "c")
big(c, "PROVED", 3 * W / 4, 210, 150, WHITE, "c")
cross(c, W / 4, 420, 2.6)
tick(c, 3 * W / 4 - 20, 420, 2.6, GRN)
text(c, "doors opened at 40 km/h", W / 4, 640, 56, WHITE, 1, "fredoka", 700)
text(c, "the rule holds, every case", 3 * W / 4, 640, 56, WHITE, 1, "fredoka", 700)
c.drawCircle(W / 2, 470, 95, F.P(INK, 1)); c.drawCircle(W / 2, 470, 95, F.P(WHITE, 1, 8))
text(c, "VS", W / 2, 505, 92, YEL, 1, "fredoka", 700)
label(c, "RATTLE", W / 2, 820, 96, INK, YEL, 1, 40, "fredoka", 700)
badge(c, 60, 880, 390)
save(s, "Thumbnail option 3 - Tested vs proved.jpg")
print("done")
