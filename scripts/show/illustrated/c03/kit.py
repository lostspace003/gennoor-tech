"""Drawing kit for the illustrated AI Governance, Risk and Boards film: a Japanese woodblock print (ukiyo-e), a ship at sea.
Layers come from the Azure image model (art/); words are set here in Shippori Mincho on cream cartouches with a vermilion block,
the way titles sit on old prints. Between scenes a handscroll unrolls."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/c03')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

INDIGO, PRUSSIAN, VERM = (30, 44, 84), (28, 76, 122), (206, 64, 44)
OCHRE, CREAM, SUMI, PAPER = (204, 152, 70), (244, 234, 210), (30, 28, 30), (236, 224, 196)


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q
def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)


_cache = {}


def font(size, bold=True):
    k = ('f', size, bold)
    if k not in _cache:
        _cache[k] = ImageFont.truetype(str(FONTS / ('ShipporiMinchoB1-ExtraBold.ttf' if bold else 'ShipporiMinchoB1-Bold.ttf')), size)
    return _cache[k]


def art(n, h=None, w=None, flip=False):
    k = ('a', n, h, w, flip)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGBA')
    bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bb: im = im.crop(bb)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if h: im = im.resize((int(w or im.width * h / im.height), h), Image.LANCZOS)
    elif w: im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    _cache[k] = im; return im


def bg(c, n, fx=0.5, fy=0.5, scale=1.1):
    k = ('bgbase', n)
    if k not in _cache:
        im = Image.open(ART / f'{n}.png').convert('RGBA'); f = max(W / im.width, H / im.height) * 1.4
        _cache[k] = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    big = _cache[k]
    base = max(W / big.width, H / big.height)
    vw, vh = W / (base * scale), H / (base * scale)
    bx = clamp(fx) * (big.width - vw); by = clamp(fy) * (big.height - vh)
    c.alpha_composite(big.transform((W, H), Image.EXTENT, (bx, by, bx + vw, by + vh), Image.BICUBIC))


def put(c, im, x, y, alpha=1.0, scale=1.0, anchor=(0.5, 1.0), rot=0.0):
    if im is None or alpha <= 0.01: return
    sx, sy = (scale, scale) if not isinstance(scale, tuple) else scale
    if abs(sx - 1) > 1e-3 or abs(sy - 1) > 1e-3:
        im = im.resize((max(1, int(im.width * sx)), max(1, int(im.height * sy))), Image.BICUBIC)
    if abs(rot) > 0.05:
        ax, ay = im.width * anchor[0], im.height * anchor[1]
        big = int(max(im.width, im.height) * 2 + 4)
        pad = Image.new('RGBA', (big, big), (0, 0, 0, 0)); pad.alpha_composite(im, (int(big / 2 - ax), int(big / 2 - ay)))
        im = pad.rotate(rot, resample=Image.BICUBIC); anchor = (0.5, 0.5)
    if alpha < 0.999:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    c.alpha_composite(im, (int(round(x - im.width * anchor[0])), int(round(y - im.height * anchor[1]))))


def text_w(text, f):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); b = d.textbbox((0, 0), text, font=f); return b[2] - b[0], b


_grain = None


def washi(w, h, base=CREAM):
    global _grain
    if _grain is None:
        r = np.random.default_rng(7)
        g = r.normal(0, 1, (700, 1100)).astype(np.float32)
        fib = Image.fromarray(np.clip(128 + g * 14, 0, 255).astype(np.uint8), 'L').resize((2200, 1400), Image.BICUBIC).filter(ImageFilter.GaussianBlur(0.8))
        _grain = fib
    tex = _grain.crop((0, 0, w, h))
    im = Image.new('RGB', (w, h), base)
    return ImageChops.overlay(im, Image.merge('RGB', (tex, tex, tex))).convert('RGBA')


def cartouche(lines, size=46, seal=True, base=CREAM, ink=SUMI, pad=(44, 26), gap=10, width=None):
    """A title cartouche from an old print: cream paper, a thin double black border, a small vermilion block at the left."""
    if isinstance(lines, str): lines = [lines]
    lines = [(l, size, ink) if isinstance(l, str) else l for l in lines]
    k = ('cart', tuple(lines), seal, base, width)
    if k in _cache: return _cache[k]
    ms = [(text_w(tx, font(sz)), tx, sz, col) for tx, sz, col in lines]
    tw = max(m[0][0] for m in ms); th = sum(m[0][1][3] - m[0][1][1] for m in ms) + gap * (len(ms) - 1)
    sw = 34 if seal else 0
    w = width or tw + pad[0] * 2 + sw; h = th + pad[1] * 2
    im = Image.new('RGBA', (w + 30, h + 30), (0, 0, 0, 0))
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle((18, 20, w + 18, h + 20), fill=(20, 20, 30, 90))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    im.alpha_composite(washi(w, h, base), (8, 8))
    d = ImageDraw.Draw(im)
    d.rectangle((8, 8, w + 7, h + 7), outline=SUMI, width=4)
    d.rectangle((16, 16, w - 1, h - 1), outline=SUMI, width=1)
    if seal:
        d.rectangle((24, 24, 24 + sw - 10, h - 9), fill=VERM)
    y = 8 + pad[1]
    for (tw_, b), tx, sz, col in ms:
        d.text((8 + sw + (w - sw - tw_) / 2 - b[0], y - b[1]), tx, font=font(sz), fill=col); y += b[3] - b[1] + gap
    _cache[k] = im; return im


def print_in(c, im, x, y, t, t0, dur=0.6, anchor=(0.5, 0.5), alpha=1.0):
    """Pressed onto the paper like a block: it inks in from pale, with a small drop."""
    if t < t0 or im is None: return
    p = prog(t, t0, dur)
    put(c, im, x, y - 14 * (1 - eoc(p)), alpha=alpha * eoc(p), anchor=anchor)


def say(c, lines, x, y, t, t0, size=44, seal=True, t1=None, **kw):
    if t < t0 or (t1 is not None and t >= t1 + 0.4): return
    a = 1 - (prog(t, t1, 0.4) if t1 is not None else 0)
    print_in(c, cartouche(lines, size, seal, **kw), x, y, t, t0, alpha=a)


def drift(c, im, x, y, t, t0, dx=-200, dur=1.2, alpha=1.0):
    if t < t0: return
    q = eoc(prog(t, t0, dur)); put(c, im, x + dx * (1 - q), y, alpha=alpha * q)


def rock(t, a=2.0, f=0.25): return wob(t, a, f)


def handscroll(im, nxt, q):
    """The next scene is unrolled from the right: a wooden roller moves left across the frame."""
    x = int(lerp(W, 0, eio(q)))
    out = im.copy()
    out.alpha_composite(nxt.crop((x, 0, W, H)), (x, 0))
    d = ImageDraw.Draw(out)
    d.rectangle((x - 10, 0, x + 28, H), fill=(96, 58, 30, 255))
    d.rectangle((x - 4, 0, x + 6, H), fill=(140, 92, 50, 255))
    d.rectangle((x + 28, 0, x + 40, H), fill=(20, 20, 30, 90))
    return out


_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.62)) ** 2 + ((_yy - H / 2) / (H * 0.62)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.4, 0, 1) * 120, 0, 255).astype(np.uint8), 'L')
PAPER_TEX = None


def film_look(im, T):
    global PAPER_TEX
    if PAPER_TEX is None:
        r = np.random.default_rng(3)
        g = Image.fromarray(np.clip(128 + r.normal(0, 1, (H // 2, W // 2)) * 9, 0, 255).astype(np.uint8), 'L').resize((W, H), Image.BICUBIC)
        fib = Image.fromarray(np.clip(128 + r.normal(0, 1, (H // 6, W)) * 12, 0, 255).astype(np.uint8), 'L').resize((W, H), Image.BICUBIC)
        PAPER_TEX = Image.blend(g, fib, 0.5)
    rgb = im.convert('RGB')
    rgb = ImageChops.overlay(rgb, Image.merge('RGB', (PAPER_TEX, PAPER_TEX, PAPER_TEX)))
    rgb = Image.blend(rgb, Image.new('RGB', (W, H), PAPER), 0.06)                  # the paper shows through the ink a little
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), (60, 50, 40)), VIG)
    return rgb
