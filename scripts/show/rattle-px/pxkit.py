"""Pixel-game drawing kit (from the Generative AI for Engineers film), used for the Rattle pixel film.
Pictures come from the Azure image model (art/) and are turned into real pixel art here (box-scaled to a coarse grid,
reduced to a small palette, hard alpha, then enlarged with nearest neighbour). Every word on screen is set here, in pixel fonts."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
P = 6                                   # screen pixels per art pixel
WORK = Path('/home/user/work/rattle-px')
ART = Path('/home/user/work/rattle2/art')
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

NAVY, DEEP, TEAL = (18, 22, 52), (8, 10, 26), (40, 196, 190)
MAGENTA, LIME, AMBER = (236, 64, 148), (150, 226, 70), (252, 184, 56)
SKY, CREAM, RED, WHITE = (86, 160, 250), (255, 244, 214), (236, 62, 62), (255, 255, 255)
GREY = (120, 128, 160)


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.7):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q
def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)
def snap(v): return int(round(v / P)) * P
def step(t, fps=10): return math.floor(t * fps) / fps     # game sprites move on a coarse clock


_cache = {}


# ------------------------------------------------------------------ pixel art from the model's pictures
def _pixelate(im, w, h, colors=40, alpha=True):
    if alpha:
        a = im.getchannel('A')
        rgb = Image.new('RGB', im.size, (0, 0, 0)); rgb.paste(im.convert('RGB'), mask=a)
        # average colour of the opaque part only, so edges do not go dark
        small_rgb = rgb.resize((w, h), Image.BOX)
        small_a = a.resize((w, h), Image.BOX)
        arr = np.asarray(small_rgb).astype(np.float32); aa = np.asarray(small_a).astype(np.float32) / 255
        arr = np.clip(arr / np.maximum(aa[..., None], 1e-3), 0, 255).astype(np.uint8)
        q = Image.fromarray(arr, 'RGB').quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
        out = q.convert('RGBA'); out.putalpha(small_a.point(lambda v: 255 if v > 110 else 0))
        return out
    small = im.convert('RGB').resize((w, h), Image.BOX)
    return small.quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')


def sprite(n, h, flip=False, colors=32):
    """A sprite `h` screen pixels tall, on the P grid."""
    k = ('spr', n, h, flip)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGBA')
    bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bb: im = im.crop(bb)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    gh = max(2, h // P); gw = max(2, round(im.width * gh / im.height))
    small = _pixelate(im, gw, gh, colors)
    out = small.resize((gw * P, gh * P), Image.NEAREST)
    _cache[k] = out; return out


def backdrop(n, scale=1.0, colors=48):
    """A background as pixel art, covering the frame times `scale`."""
    k = ('bd', n, scale)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGB')
    PB = 9; colors = min(colors, 28)          # coarser than the sprites: reads as a 16-bit backdrop
    gw, gh = int(W * scale / PB), int(H * scale / PB)
    f = max(gw / im.width, gh / im.height)
    rw, rh = int(im.width * f + 0.999), int(im.height * f + 0.999)
    big = im.resize((rw * 4, rh * 4), Image.LANCZOS)
    x0 = (big.width - gw * 4) // 2; y0 = (big.height - gh * 4) // 2
    big = big.crop((x0, y0, x0 + gw * 4, y0 + gh * 4))
    small = _pixelate(big.convert('RGBA'), gw, gh, colors, alpha=False)
    out = small.resize((gw * PB, gh * PB), Image.NEAREST)
    _cache[k] = out; return out


def bg(c, n, fx=0.5, fy=0.5, scale=1.0):
    im = backdrop(n, scale)
    x = snap(-(im.width - W) * clamp(fx)); y = snap(-(im.height - H) * clamp(fy))
    c.alpha_composite(im, (x, y))


def put(c, im, x, y, alpha=1.0, anchor=(0.5, 1.0), snapit=True):
    if im is None or alpha <= 0.01: return
    if alpha < 0.999:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    px, py = x - im.width * anchor[0], y - im.height * anchor[1]
    if snapit: px, py = snap(px), snap(py)
    c.alpha_composite(im, (int(px), int(py)))


def blocky(im, k):
    """Enlarge a small picture by whole pixels."""
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def shadow(c, x, y, w, a=110):
    """A flat oval ground shadow, in whole pixels."""
    gw = max(2, int(w / P)); gh = max(1, gw // 5)
    sm = Image.new('RGBA', (gw, gh), (0, 0, 0, 0)); ImageDraw.Draw(sm).ellipse((0, 0, gw - 1, gh - 1), fill=DEEP + (a,))
    put(c, blocky(sm, P), x, y + P, anchor=(0.5, 0.5))


# ------------------------------------------------------------------ pixel fonts and game boxes
FONT_FILES = {'start': 'PressStart2P-Regular.ttf', 'silk': 'Silkscreen-Regular.ttf', 'vt': 'VT323-Regular.ttf'}
NATIVE = {'start': 8, 'silk': 8, 'vt': 16}


def ptext(text, k=4, col=WHITE, kind='start', outline=DEEP, shadow_col=None):
    """Text drawn without smoothing at the font's native pixel size, then enlarged k times, with a 1-pixel outline."""
    key = ('pt', text, k, col, kind, outline, shadow_col)
    if key in _cache: return _cache[key]
    f = ImageFont.truetype(str(FONTS / FONT_FILES[kind]), NATIVE[kind])
    d0 = ImageDraw.Draw(Image.new('L', (1, 1))); d0.fontmode = '1'
    b = d0.textbbox((0, 0), text, font=f)
    w, h = b[2] - b[0] + 4, b[3] - b[1] + 4
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m); d.fontmode = '1'
    d.text((2 - b[0], 2 - b[1]), text, font=f, fill=255)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if outline:
        o = m.filter(ImageFilter.MaxFilter(3))
        im.paste(Image.new('RGBA', (w, h), outline + (255,)), mask=o)
    if shadow_col:
        sh = Image.new('RGBA', (w, h), (0, 0, 0, 0)); sh.paste(Image.new('RGBA', (w, h), shadow_col + (255,)), (0, 0), m)
        im.alpha_composite(ImageChops.offset(sh, 1, 1))
    im.paste(Image.new('RGBA', (w, h), col + (255,)), mask=m)
    out = blocky(im, k); _cache[key] = out; return out


def panel(w, h, fill=NAVY, edge=WHITE, inner=SKY, k=P):
    """An RPG window: a filled box with a two-tone pixel border, w and h in screen pixels."""
    key = ('panel', w, h, fill, edge, inner, k)
    if key in _cache: return _cache[key]
    gw, gh = max(6, w // k), max(6, h // k)
    im = Image.new('RGBA', (gw, gh), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((1, 0, gw - 2, gh - 1), fill=DEEP); d.rectangle((0, 1, gw - 1, gh - 2), fill=DEEP)
    d.rectangle((1, 1, gw - 2, gh - 2), fill=edge)
    d.rectangle((2, 2, gw - 3, gh - 3), fill=inner)
    d.rectangle((3, 3, gw - 4, gh - 4), fill=fill)
    out = blocky(im, k); _cache[key] = out; return out


def boxed(lines, k=4, kind='start', col=WHITE, fill=NAVY, edge=WHITE, inner=SKY, pad=(30, 26), gap=14, width=None, align='left'):
    """A game window with lines of pixel text in it. lines: [(text, colour)] or strings."""
    key = ('boxed', tuple(lines if isinstance(lines, list) else [lines]), k, kind, col, fill, edge, inner, width, align)
    if key in _cache: return _cache[key]
    L = lines if isinstance(lines, list) else [lines]
    ims = [ptext(l[0], k, l[1], kind) if isinstance(l, tuple) else ptext(l, k, col, kind) for l in L]
    tw = max(i.width for i in ims); th = sum(i.height for i in ims) + gap * (len(ims) - 1)
    w = width or snap(tw + pad[0] * 2 + 12); h = snap(th + pad[1] * 2 + 6)
    im = panel(w, h, fill, edge, inner).copy()
    y = pad[1]
    for i in ims:
        x = pad[0] if align == 'left' else (w - i.width) // 2
        im.alpha_composite(i, (snap(x), y)); y += i.height + gap
    _cache[key] = im; return im


def typed(text, t, t0, cps=28):
    """How much of a line has been typed out by time t."""
    if t < t0: return ''
    return text[:int((t - t0) * cps) + 1]


def pop(c, im, x, y, t, t0, dur=0.3, anchor=(0.5, 0.5), alpha=1.0):
    """Appear in three hard steps (no smooth scaling, like an old console)."""
    if t < t0 or im is None: return
    p = prog(t, t0, dur)
    if p < 0.34: sc = 0.5
    elif p < 0.67: sc = 1.15
    else: sc = 1.0
    if sc != 1.0:
        im = im.resize((max(1, int(im.width * sc)), max(1, int(im.height * sc))), Image.NEAREST)
    put(c, im, x, y, alpha, anchor)


def slide(c, im, x, y, t, t0, dx=0, dy=0, dur=0.4, anchor=(0.5, 0.5), alpha=1.0):
    if t < t0 or im is None: return
    p = eoc(prog(t, t0, dur)); put(c, im, x + dx * (1 - p), y + dy * (1 - p), alpha, anchor)


def blink(t, f=2.0): return (t * f) % 1 < 0.6


# ------------------------------------------------------------------ effects
def mosaic(im, block):
    """The old console transition: the picture breaks into big blocks."""
    if block <= 1: return im
    b = int(block)
    sm = im.resize((max(1, W // b), max(1, H // b)), Image.BOX)
    return sm.resize((W, H), Image.NEAREST)


def sparks(c, x, y, t, t0, n=10, col=AMBER, spread=180, dur=0.7, seed=0):
    if t < t0 or t > t0 + dur: return
    p = (t - t0) / dur; r = np.random.default_rng(seed)
    for i in range(n):
        a = r.uniform(0, 2 * math.pi); s = r.uniform(0.4, 1.0) * spread
        px = x + math.cos(a) * s * eoc(p); py = y + math.sin(a) * s * eoc(p) + 120 * p * p
        sz = P * (2 if p < 0.5 else 1)
        d = ImageDraw.Draw(c); d.rectangle((snap(px), snap(py), snap(px) + sz - 1, snap(py) + sz - 1), fill=(col if i % 3 else WHITE) + (255,))


def stars_burst(c, x, y, t, t0, dur=0.6, col=AMBER):
    """A cross-shaped pixel twinkle."""
    if t < t0 or t > t0 + dur: return
    p = (t - t0) / dur; r = int(lerp(2, 9, eoc(p))) * P; d = ImageDraw.Draw(c)
    a = int(255 * (1 - p))
    for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
        d.rectangle((snap(x + dx * r) - P, snap(y + dy * r) - P, snap(x + dx * r) + P, snap(y + dy * r) + P), fill=col + (a,))
    d.rectangle((snap(x) - P, snap(y) - P, snap(x) + P, snap(y) + P), fill=WHITE + (a,))


_rng = np.random.default_rng(9)
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.62)) ** 2 + ((_yy - H / 2) / (H * 0.62)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.42, 0, 1) * 150, 0, 255).astype(np.uint8), 'L')
_scan = np.ones((H, W), np.float32); _scan[2::3, :] = 0.84
SCAN = Image.fromarray((_scan * 255).astype(np.uint8), 'L')


def film_look(im, T):
    """A CRT: soft scanlines, a slight glow, a darker rim."""
    rgb = im.convert('RGB')
    glow = rgb.resize((W // 8, H // 8), Image.BILINEAR).resize((W, H), Image.BILINEAR)
    rgb = ImageChops.screen(rgb, Image.eval(glow, lambda v: int(v * 0.18)))
    rgb = ImageChops.multiply(rgb, Image.merge('RGB', (SCAN, SCAN, SCAN)))
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), DEEP), VIG)
    return rgb
