"""Frames of the owner's own recording (30 fps), as a square crop and a tall crop."""
import functools
from core import img
D = '/home/user/work/v2/vid'
N = 1701
def _idx(vt): return max(1, min(N, int(round(vt * 30)) + 1))
def frame(vt): return _get('sq', _idx(vt))
def frame_tall(vt): return _get('tall', _idx(vt))
@functools.lru_cache(maxsize=64)
def _get(kind, i):
    import skia, numpy as np
    from PIL import Image
    a = np.ascontiguousarray(np.asarray(Image.open(f'{D}/{kind}/{i:05d}.jpg').convert('RGBA')))
    return skia.Image.fromarray(a, colorType=skia.ColorType.kRGBA_8888_ColorType)
