"""An editorial thumbnail: warm paper, a big plain headline with a gold serif accent, a card of what the free course gives,
and where to find us (YouTube channel, Instagram page, website) in the top right corner.
python thumb_free.py wide|tall OUT.jpg"""
import sys, skia
from core import *
from kitv2 import CUT
TALL = sys.argv[1] == 'tall'; OUT = sys.argv[2]
W, H = (1080, 1920) if TALL else (1280, 720)
PAPER, GOLD, INK2 = '#f2ebdf', '#a8781e', '#141414'
import core; core.REC = []
s = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)); cv = s.getCanvas()
cv.clear(C(PAPER))

def insta(x, y, sz, col):
    r = sz * 0.5
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - r, y - r, sz, sz), sz * 0.28, sz * 0.28), paint(col, 1.0, stroke=sz * 0.09))
    cv.drawCircle(x, y, sz * 0.22, paint(col, 1.0, stroke=sz * 0.09)); cv.drawCircle(x + sz * 0.27, y - sz * 0.27, sz * 0.06, paint(col))

def handles(xr, y, size, gap):
    rows = [('youtube', '@GennoorTech'), ('insta', '@studybro.genai'), ('globe', 'gennoor.com')]
    f = font('inter-b', size)
    for j, (ic, lab) in enumerate(rows):
        yy = y + j * gap; w = text_w(lab, f)
        text(cv, lab, xr, yy, 'inter-b', size, INK2, 1.0, align='right')
        cx_ = xr - w - size * 0.85; cy_ = yy - size * 0.36
        if ic == 'insta': insta(cx_, cy_, size * 0.95, '#c13584')
        else: icon(cv, ic, cx_, cy_, size * 1.05, '#e62117' if ic == 'youtube' else '#1f7a8c', a=1.0, sw=2.4)

def photo(x0, y0, ph, fade_top, fade_bot, side_fade=110):
    im = img(CUT); pw = ph * im.width() / im.height()
    lay = skia.Surface(W, H); lc = lay.getCanvas(); lc.clear(skia.ColorTRANSPARENT)
    lc.drawImageRect(im, skia.Rect.MakeXYWH(x0, y0, pw, ph), skia.SamplingOptions(skia.FilterMode.kLinear))
    for pts in (((0, fade_top), (0, fade_bot)), ((x0 - 10, 0), (x0 + side_fade, 0))):
        m = skia.Paint(); m.setBlendMode(skia.BlendMode.kDstIn)
        a, b = pts; cols = [C('#000000', 1), C('#000000', 0)] if pts[0][0] == 0 else [C('#000000', 0), C('#000000', 1)]
        m.setShader(skia.GradientShader.MakeLinear([skia.Point(*a), skia.Point(*b)], cols)); lc.drawRect(skia.Rect.MakeWH(W, H), m)
    cv.drawImage(lay.makeImageSnapshot(), 0, 0)

def headline(x, y0, k):
    f1 = font('inter-k', 92 * k); cv.drawString('learn to build', x, y0, f1, paint(INK2))
    cv.drawString('AI agents', x - 4 * k, y0 + 113 * k, font('serif-i', 118 * k), paint(GOLD))
    f3 = font('serif-i', 112 * k); w2 = text_w('for free.', f3); cv.drawString('for free.', x, y0 + 225 * k, f3, paint(GOLD))
    cv.drawLine(x + 6 * k, y0 + 247 * k, x + w2 - 6 * k, y0 + 241 * k, paint(GOLD, 0.9, stroke=5 * k))
    for txt_, f_, yy in (('learn to build', f1, y0), ('AI agents', font('serif-i', 118 * k), y0 + 113 * k), ('for free.', f3, y0 + 225 * k)):
        core.rec_text(cv, txt_, x, yy, f_.getSize(), text_w(txt_, f_), 1.0)

def card(cx, cy, k):
    cv.save(); cv.translate(cx, cy); cv.rotate(-3.0); cv.scale(k, k)
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-235, -74, 470, 190), 10, 10), paint('#5b4420', 0.22, blur=18))
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-235, -88, 470, 190), 8, 8), paint('#fffdf8'))
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(-225, -78, 450, 170), 6, 6), paint(GOLD, 0.8, stroke=1.6))
    text(cv, 'WHAT YOU GET', 0, -48, 'inter-b', 15, INK2, 1.0, align='center', spacing=4)
    for j, it in enumerate(['Step-by-step video lessons', 'Create, secure and test agents', 'Microsoft Foundry and Claude', 'The whole course in one playlist']):
        y = -12 + j * 30; cv.drawCircle(-190, y - 7, 4.5, paint(GOLD)); text(cv, it, -176, y, 'inter-s', 21, INK2, 1.0)
    cv.restore()

def seal(x, y, r):
    cv.drawCircle(x + 3, y + 5, r, paint('#7a5410', 0.25, blur=8))
    sp = skia.Paint(AntiAlias=True); sp.setShader(skia.GradientShader.MakeRadial(skia.Point(x - r * 0.2, y - r * 0.2), r * 1.4, [C('#f3cf6b'), C('#b98a1f')])); cv.drawCircle(x, y, r, sp)
    cv.drawCircle(x, y, r * 0.82, paint('#8c6312', 0.7, stroke=1.6))
    text(cv, 'FREE', x, y - r * 0.08, 'inter-k', r * 0.4, '#5a3c06', 1.0, align='center', spacing=2)
    text(cv, 'ON YOUTUBE', x, y + r * 0.36, 'inter-b', r * 0.2, '#5a3c06', 1.0, align='center', spacing=1.5)

lg = img('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_1200x410_email-signature.png')
if not TALL:
    p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeRadial(skia.Point(980, 400), 520, [C('#ffffff', 0.55), C(PAPER, 0)])); cv.drawRect(skia.Rect.MakeWH(W, H), p)
    photo(W - 500, H - 600 + 20, 600, H - 190, H - 40)
    draw_img(cv, lg, 52, 34, 190, 190 * lg.height() / lg.width(), 1.0)
    # a soft panel so the three names read over anything
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(930, 22, 330, 122), 18, 18), paint('#fffdf8', 0.82))
    handles(1240, 58, 24, 37)
    headline(52, 215, 1.0)
    card(440, 565, 1.0); seal(702, 470, 50)
else:
    # Instagram cover: everything that matters sits in the middle 3:4 (the profile grid) and clear of the app's buttons
    p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeRadial(skia.Point(700, 1250), 700, [C('#ffffff', 0.55), C(PAPER, 0)])); cv.drawRect(skia.Rect.MakeWH(W, H), p)
    photo(300, 900, 860, 1520, 1660, side_fade=140)
    draw_img(cv, lg, 70, 290, 270, 270 * lg.height() / lg.width(), 1.0)
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(560, 262, 460, 162), 22, 22), paint('#fffdf8', 0.82))
    handles(995, 312, 33, 50)
    headline(70, 620, 1.45)
    card(360, 1390, 1.3); seal(860, 880, 82)
s.makeImageSnapshot().save('/tmp/tf.png')
from PIL import Image; Image.open('/tmp/tf.png').convert('RGB').save(OUT, quality=92)
# text check: off the canvas, or words on words
R = [r for r in core.REC if r[0] == 't']
bad = [x[2] for x in R if x[1][0] < 0 or x[1][1] < 0 or x[1][0] + x[1][2] > W or x[1][1] + x[1][3] > H]
for i in range(len(R)):
    for j in range(i + 1, len(R)):
        a, b = R[i][1], R[j][1]
        ox = max(0, min(a[0] + a[2], b[0] + b[3] * 0 + b[2]) - max(a[0], b[0])); oy = max(0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
        if ox * oy > 0.03 * min(a[2] * a[3], b[2] * b[3]): bad.append((R[i][2], R[j][2]))
print(OUT, 'problems:', bad)
