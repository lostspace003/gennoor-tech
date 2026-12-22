"""Thumbnail for the pixel film, 1280x720, with the official Claude icon (claude.ai favicon.svg, unaltered; owner's go-ahead).
    python thumb_px.py <out.jpg>"""
import sys
from pathlib import Path
import skia
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
import pxkit as K  # noqa: E402
import sprites as S  # noqa: E402
from pxkit import W, H, ptext, put, boxed  # noqa: E402

c = Image.new("RGBA", (W, H), K.DEEP + (255,))
K.bg(c, "tunnel", 0.6, 0.5, 1.12)
c.alpha_composite(Image.new("RGBA", (W, H), K.DEEP + (110,)))
put(c, ptext("RATTLE", 22, (255, 255, 255)), 90, 300, anchor=(0, 0.5))
put(c, ptext("AI MUST", 9, (255, 211, 107)), 100, 530, anchor=(0, 0.5))
put(c, ptext("PROVE IT", 9, (255, 211, 107)), 100, 650, anchor=(0, 0.5))
put(c, boxed([("LEVEL 1: NIGHT TEST", (80, 220, 110))], k=4), 100, 820, anchor=(0, 0.5))
put(c, S.big(S.train(3), 9), 1420, 1010, anchor=(0.5, 1))
put(c, S.big(S.robot(), 13), 1260, 760, anchor=(0.5, 1))
put(c, S.big(S.checker(), 13), 1640, 760, anchor=(0.5, 1))
# the official icon, drawn as a vector, unaltered
size = 230
surf = skia.Surface(size, size); cv = surf.getCanvas(); cv.clear(0)
dom = skia.SVGDOM.MakeFromStream(skia.Stream.MakeFromFile(str(Path(__file__).parent / "claude-spark-official.svg")))
cv.scale(size / 248, size / 248); dom.render(cv)      # the file is 248 x 248
arr = surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)
spark = Image.fromarray(arr, "RGBA")
rgb = K.film_look(c, 0).convert("RGBA")
rgb.alpha_composite(spark, (1450 - size // 2, 230 - size // 2))      # after the screen effect, so the icon stays exactly as supplied
rgb = rgb.convert("RGB")
rgb.resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=93)
