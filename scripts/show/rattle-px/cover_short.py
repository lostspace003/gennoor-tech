"""Cover for the Rattle Reel / Short, 1080x1920, with the official Claude icon (unaltered, owner's go-ahead).
    python cover_short.py <out.jpg>"""
import sys
from pathlib import Path
import skia
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
import short_px as V  # noqa: E402
import sprites as S  # noqa: E402
from pxkit import ptext, put, boxed  # noqa: E402

c = Image.new("RGBA", (V.W, V.H), V.K.DEEP + (255,))
V.bg(c, "chip", 0.4, 130)
put(c, ptext("RATTLE", 15, (255, 255, 255)), V.W // 2 - 60, 310, anchor=(0.5, 0.5))
put(c, boxed([("IN 4 STEPS", V.YEL)], k=6), V.W // 2, 1640, anchor=(0.5, 0.5))
V.ladder(c, 0, 4)
for j, (i, name, col) in enumerate(V.STEPS):
    put(c, boxed([(name, col)], k=3, width=740), 300, V.RUNGS[j] - 40, anchor=(0, 0.5))
V.climber(c, 0, V.RUNGS[3])
put(c, ptext("AI MUST PROVE ITS CODE", 4, V.YEL), V.W // 2, 1790, anchor=(0.5, 0.5))
rgb = V.screen(c).convert("RGBA")
size = 190
surf = skia.Surface(size, size); cv = surf.getCanvas(); cv.clear(0)
dom = skia.SVGDOM.MakeFromStream(skia.Stream.MakeFromFile(str(Path(__file__).parent / "claude-spark-official.svg")))
cv.scale(size / 248, size / 248); dom.render(cv)      # the file is 248 x 248
rgb.alpha_composite(Image.fromarray(surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType), "RGBA"), (V.W - size - 30, 30))
rgb.convert("RGB").save(sys.argv[1], quality=93)
