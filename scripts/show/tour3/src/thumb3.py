"""Version 3 thumbnail (1280x720) and reel cover (1080x1920): the bright 3D look."""
import skia
from core import *
from kitv2 import portrait, glass
from bg3 import backdrop, vignette

def save(s, path):
    from PIL import Image
    im = s.makeImageSnapshot(); w, h = im.width(), im.height()
    Image.frombytes('RGBA', (w, h), im.tobytes()).convert('RGB').save(path, quality=92)

def cutout(cv, x, y, h, a=1.0):
    """The owner's cut-out photo standing in the scene, with a soft teal-orange glow behind."""
    im = img('/home/user/work/v2/logos/jalal-cutout.png')
    w = h * im.width() / im.height()
    g = skia.Paint(); g.setShader(skia.GradientShader.MakeRadial(skia.Point(x + w / 2, y + h * 0.45), w * 0.6, [C(AMBER, 0.55), C(CYAN, 0.35), C(CYAN, 0)], [0, 0.5, 1]))
    cv.drawCircle(x + w / 2, y + h * 0.45, w * 0.6, g)
    cv.drawRect(skia.Rect.MakeXYWH(x + w * 0.1, y + h - 30, w * 0.8, 40), paint('#1b2a55', 0.25, blur=30))
    draw_img(cv, im, x, y, w, h, a)

def thumb(path):
    W, H = 1280, 720
    s = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)); cv = s.getCanvas()
    backdrop(cv, 0, W, H, 'hook', haze=0.0, drift=0)
    v = skia.Paint(); v.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(W, 0)], [C('#ffffff', 0.82), C('#ffffff', 0.55), C('#ffffff', 0.0)], [0, 0.5, 0.8]))
    cv.drawRect(skia.Rect.MakeWH(W, H), v)
    cutout(cv, 800, 120, 600)
    from scenes_long import block
    block(cv, 590, 115, 120, 'A', 'bot', CYAN)
    gtext(cv, 'A IS FOR', 56, 170, 96, (INK, '#2b3f6b'), 'inter-k', align='left')
    gtext(cv, 'AGENT', 48, 340, 200, (AMBER, CORAL), 'inter-k', align='left')
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(56, 400, 640, 92), 46, 46), paint('#14213d', 0.94))
    text(cv, 'What I built with AI agents', 376, 460, 'inter-k', 40, '#ffffff', align='center')
    for j, nm in enumerate(('claude', 'openai', 'azure', 'microsoft-tile')):
        logo_tile(cv, logo(nm), 104 + j * 104, 590, 84)
    vignette(cv, W, H, 0.12); save(s, path)

def cover(path):
    W, H = 1080, 1920
    s = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)); cv = s.getCanvas()
    backdrop(cv, 0, W, H, 'reel_hook', haze=0.0, drift=0)
    v = skia.Paint(); v.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, H)], [C('#ffffff', 0.8), C('#ffffff', 0.35), C('#ffffff', 0.0), C('#ffffff', 0.55)], [0, 0.35, 0.6, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), v)
    from scenes_long import block
    block(cv, W - 150, 150, 150, 'A', 'bot', CYAN)
    gtext(cv, 'A IS FOR', W / 2, 330, 130, (INK, '#2b3f6b'), 'inter-k')
    gtext(cv, 'AGENT', W / 2, 560, 260, (AMBER, CORAL), 'inter-k')
    from kitv2 import fade_photo
    fade_photo(cv, 20, W / 2, 1700, 980, 1.0, t0=20)
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(120, 1500, 840, 130), 65, 65), paint('#14213d', 0.94))
    text(cv, 'What I built with AI agents', W / 2, 1585, 'inter-k', 54, '#ffffff', align='center')
    for j, nm in enumerate(('claude', 'openai', 'azure', 'microsoft-tile')):
        logo_tile(cv, logo(nm), W / 2 - 240 + j * 160, 1760, 120)
    vignette(cv, W, H, 0.12); save(s, path)

if __name__ == '__main__':
    import sys
    thumb(sys.argv[1]); cover(sys.argv[2])
