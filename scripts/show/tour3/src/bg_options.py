"""Six background options, each a real frame with the owner's photo and profile on top, and one sheet of all six."""
import sys, skia
from core import *
from kitv2 import fade_photo, profile_card
import bg3
W, H = 1920, 1080
OUT = sys.argv[1]
def veil(cv, a=0.45):
    v = skia.Paint(); v.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H * 0.52), W * 0.62, [C('#ffffff', a), C('#ffffff', a * 0.7), C('#ffffff', a * 0.2)], [0, 0.6, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), v)
OPTS = [
 ('1', 'Painted sky worlds', lambda cv: (bg3.backdrop(cv, 3, W, H, 'journey', haze=0, drift=0), veil(cv))),
 ('2', 'Painted, soft focus', lambda cv: (bg3.bg_soft(cv, 3, W, H, 'journey'), veil(cv, 0.3))),
 ('3', 'Clay miniature', lambda cv: (bg3.backdrop(cv, 3, W, H, 'alt_clay_road', haze=0, drift=0), veil(cv))),
 ('4', 'Cinematic golden hour', lambda cv: (bg3.backdrop(cv, 3, W, H, 'alt_cine_road', haze=0, drift=0), veil(cv, 0.4))),
 ('5', 'Website day look', lambda cv: bg3.bg_paper(cv, 3, W, H)),
 ('6', 'Warm studio, floating shapes', lambda cv: bg3.bg_studio(cv, 3, W, H)),
]
from PIL import Image, ImageDraw
srf = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
ims = []
for num, name, draw in OPTS:
    cv = srf.getCanvas(); cv.clear(skia.ColorWHITE)
    draw(cv)
    profile_card(cv, 20, 70, 70, 900, 0, a=1)
    fade_photo(cv, 20, 1440, 1000, 860, 1.0, t0=20)
    # the option number, large
    cv.drawCircle(1800, 110, 78, paint('#14213d', 0.95))
    text(cv, num, 1800, 145, 'inter-k', 96, '#ffffff', align='center')
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(1100, 960, 780, 84), 42, 42), paint('#14213d', 0.92))
    text(cv, name, 1490, 1015, 'inter-k', 40, '#ffffff', align='center')
    im = Image.frombytes('RGBA', (W, H), srf.makeImageSnapshot().tobytes()).convert('RGB')
    im.save(f'{OUT}/Background option {num} - {name}.jpg', quality=90); ims.append(im)
# one sheet for a phone: two columns, three rows
sw, sh = 960, 540
sheet = Image.new('RGB', (sw * 2 + 30, sh * 3 + 40), 'white')
for i, im in enumerate(ims):
    sheet.paste(im.resize((sw, sh)), (10 + (i % 2) * (sw + 10), 10 + (i // 2) * (sh + 10)))
sheet.save(f'{OUT}/Background options 1 to 6 (one sheet).jpg', quality=88)
print('ok')
