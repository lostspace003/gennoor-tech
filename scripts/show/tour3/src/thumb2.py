"""Thumbnail for the journey film (1280x720) and the cover for the reel (1080x1920)."""
import skia, math
from core import *
from kitv2 import portrait, glass
from bg import background, vignette

def save(s, path):
    from PIL import Image
    im = s.makeImageSnapshot(); w, h = im.width(), im.height()
    Image.frombytes('RGBA', (w, h), im.tobytes()).convert('RGB').save(path, quality=92)

def thumb(path):
    W, H = 1280, 720
    s = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)); cv = s.getCanvas()
    background(cv, 20, W, H, warm=0.35, energy=1.0, road=0.0)
    panel3d(cv, shot('dashboard-dark-top'), 520, 330, 430, 270, yaw=0.3, pitch=0.08, a=0.9, glow_a=0.3, reflect=0)
    panel3d(cv, shot('home-dark'), 380, 210, 430, 222, yaw=0.25, pitch=0.06, a=0.95, glow_a=0.3, reflect=0)
    portrait(cv, 10, 0, 1040, 330, 205)
    gtext(cv, 'A IS FOR', 60, 175, 92, (INK, MUTED), 'inter-k', align='left')
    gtext(cv, 'AGENT', 52, 330, 190, (AMBER, CORAL), 'inter-k', align='left', sweep=0.55)
    glass(cv, 60, 560, 600, 96, r=48, fill=0.5, tint='#0a1030', edge=(CYAN, VIOLET))
    text(cv, 'What I built with AI agents', 360, 622, 'inter-k', 40, INK, align='center')
    logo_tile(cv, logo('azure'), 1170, 630, 74); logo_tile(cv, logo('claude'), 1080, 630, 74); logo_tile(cv, logo('microsoft-tile'), 990, 630, 74)
    vignette(cv, W, H, 0.35); save(s, path)

def cover(path):
    W, H = 1080, 1920
    s = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)); cv = s.getCanvas()
    background(cv, 20, W, H, warm=0.3, energy=1.0, road=0.0)
    gtext(cv, 'A IS FOR', W / 2, 420, 120, (INK, MUTED), 'inter-k')
    gtext(cv, 'AGENT', W / 2, 640, 250, (AMBER, CORAL), 'inter-k', sweep=0.5)
    portrait(cv, 10, 0, W / 2, 1020, 260)
    for j, (nm, lab) in enumerate((('home-dark', '1'), ('studio-2', '2'), ('dashboard-dark-top', '3'))):
        panel3d(cv, shot(nm), 60 + j * 330, 1400, 300, 170, yaw=-0.2 + j * 0.2, pitch=0.08, glow_a=0.25, reflect=0)
    glass(cv, 140, 1660, 800, 120, r=60, fill=0.5, tint='#0a1030', edge=(CYAN, VIOLET))
    text(cv, 'What I built with AI agents', W / 2, 1738, 'inter-k', 50, INK, align='center')
    vignette(cv, W, H, 0.35); save(s, path)

if __name__ == '__main__':
    import sys
    thumb(sys.argv[1]); cover(sys.argv[2])
