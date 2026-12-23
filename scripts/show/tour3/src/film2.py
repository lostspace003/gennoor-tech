"""Render the journey film v2. python film2.py frames F0 F1 OUT  |  sheet T1 T2 ... OUT  |  at T OUT"""
import sys, os, subprocess
import skia
from core import *
from bg3 import backdrop, vignette, bg_soft
import scenes_long as S

W, H, FPS = 1920, 1080, 30
ORDER = S.ORDER

def draw_scene(cv, fn, t, at, nxt, alpha):
    if alpha <= 0.003: return
    if alpha < 0.999:
        cv.saveLayerAlpha(skia.Rect.MakeWH(W, H), int(255 * alpha))
        fn(cv, t, at, nxt); cv.restore()
    else:
        fn(cv, t, at, nxt)

def render(cv, t):
    nm, prev, k = S.art_at(t)
    # background 2, the owner's pick: the painted scenes in soft focus
    if prev and k < 1:
        bg_soft(cv, t, W, H, prev)
        cv.saveLayerAlpha(skia.Rect.MakeWH(W, H), int(255 * k)); bg_soft(cv, t, W, H, nm); cv.restore()
    else: bg_soft(cv, t, W, H, nm)
    # a soft white veil, stronger in the middle, so cards and words read over the painting
    veil = skia.Paint(); veil.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H * 0.52), W * 0.62,
        [C('#ffffff', 0.34), C('#ffffff', 0.22), C('#ffffff', 0.04)], [0, 0.6, 1])); cv.drawRect(skia.Rect.MakeWH(W, H), veil)
    idx = 0
    for i, (at, fn) in enumerate(ORDER):
        if t >= at: idx = i
    at, fn = ORDER[idx]
    nxt = ORDER[idx + 1][0] if idx + 1 < len(ORDER) else S.T.total
    xf = 0.5
    k = clamp((t - at) / xf) if idx > 0 else 1.0
    if idx > 0 and k < 1:
        pat, pfn = ORDER[idx - 1]
        draw_scene(cv, pfn, t, pat, at, 1 - k)
    draw_scene(cv, fn, t, at, nxt, k if idx > 0 else 1.0)
    S.chapter_card(cv, t)
    # the very start: from black; the very end: to black
    if t < 0.8: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 1 - t / 0.8))
    end = S.T.total
    if t > end - 1.2: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#000000', clamp((t - (end - 1.2)) / 1.2)))
    vignette(cv, W, H, 0.16)

def frame(t):
    s = skia.Surface(W, H); cv = s.getCanvas(); cv.clear(skia.ColorBLACK)
    render(cv, t)
    return s

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'at':
        frame(float(sys.argv[2])).makeImageSnapshot().save(sys.argv[3])
    elif cmd == 'sheet':
        ts = [float(x) for x in sys.argv[2:-1]]; out = sys.argv[-1]
        from PIL import Image
        import numpy as np
        cols = 4; w, h = 480, 270
        sheet = Image.new('RGB', (cols * w, ((len(ts) + cols - 1) // cols) * h))
        srf = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
        for i, t in enumerate(ts):
            cv = srf.getCanvas(); cv.clear(skia.ColorBLACK); render(cv, t)
            im = Image.frombytes('RGBA', (W, H), srf.makeImageSnapshot().tobytes()).convert('RGB').resize((w, h))
            from PIL import ImageDraw
            d = ImageDraw.Draw(im); d.rectangle((0, 0, 70, 16), fill=(0, 0, 0)); d.text((3, 2), f'{t:.1f}', fill=(255, 255, 0))
            sheet.paste(im, ((i % cols) * w, (i // cols) * h))
        sheet.save(out, quality=85)
    elif cmd == 'frames':
        f0, f1, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                              '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
        s = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
        for f in range(f0, f1):
            cv = s.getCanvas(); cv.clear(skia.ColorBLACK); render(cv, f / FPS)
            p.stdin.write(s.makeImageSnapshot().tobytes())
        p.stdin.close(); p.wait()
    elif cmd == 'len':
        print(S.T.total, int(S.T.total * FPS))
