import sys, os; sys.path.insert(0, os.path.dirname(__file__))
import skia, numpy as np, film, world, pieces, timeline as T
a, b = float(sys.argv[1]), float(sys.argv[2])
surf = skia.Surface(W := 1920, H := 1080); cv = surf.getCanvas(); bg = skia.Surface(1920, 1080)
info = skia.ImageInfo.Make(1920, 1080, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)
x = np.empty((1080, 1920, 4), np.uint8); y = np.empty_like(x)
t = a
while t < b:
    film.frame(cv, t); surf.readPixels(info, x, 1920 * 4, 0, 0)
    c2 = bg.getCanvas(); pieces.T_NOW[0] = t; world.background(c2, t); world.vignette(c2); bg.readPixels(info, y, 1920 * 4, 0, 0)
    d = np.abs(x[::4, ::4, :3].astype(int) - y[::4, ::4, :3].astype(int)).sum(2)
    print(f'{t:.1f} {(d > 40).mean():.4f}', flush=True)
    t += 0.5
