# Works in /home/user/work: art/ (the layers), voice/ (ab620-full-sN voices), fonts/ (Bebas Neue, Jost, from google/fonts).
"""Drawing kit for the illustrated AB-620 film: the mid-century 'train line' look.
Layers come from the Azure image model; every word on screen is set here, in Bebas Neue and Jost."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work')
ART = WORK / 'art'
FONTS = WORK / 'fonts'
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

NAVY, TEAL, ORANGE = (29, 43, 69), (31, 122, 122), (224, 102, 44)
MUSTARD, CORAL, CREAM = (232, 179, 58), (232, 110, 92), (246, 236, 214)
PAPER, INK = (250, 243, 228), (29, 43, 69)


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.7):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q


_cache = {}


def font(kind, size):
    k = ('f', kind, size)
    if k not in _cache:
        if kind == 'bebas': f = ImageFont.truetype(str(FONTS / 'BebasNeue-Regular.ttf'), size)
        elif kind == 'serif': f = ImageFont.truetype(str(FONTS / 'DMSerifDisplay-Regular.ttf'), size)
        else:
            f = ImageFont.truetype(str(FONTS / 'Jost%5Bwght%5D.ttf'), size)
            f.set_variation_by_axes([{'jost': 500, 'jostb': 650, 'jostl': 400}[kind]])
        _cache[k] = f
    return _cache[k]


def art(n, h=None, w=None, trim=True):
    k = ('a', n, h, w)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGBA')
    if trim:
        bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if bb: im = im.crop(bb)
    if h: im = im.resize((int(w or im.width * h / im.height), h), Image.LANCZOS)
    elif w: im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    _cache[k] = im; return im


def cover(n, scale=1.15):
    k = ('cover', n, scale)
    if k not in _cache:
        im = Image.open(ART / f'{n}.png').convert('RGBA'); f = max(W / im.width, H / im.height) * scale
        _cache[k] = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    return _cache[k]


def bg(canvas, n, fx, fy, scale=1.15):
    """Place a cover-scaled background with its view centre at fractions (fx, fy) of the free room (0..1)."""
    big = cover(n, scale)
    bx = clamp(fx) * (big.width - W); by = clamp(fy) * (big.height - H)
    canvas.alpha_composite(big.crop((int(bx), int(by), int(bx) + W, int(by) + H)))


def put(canvas, im, x, y, alpha=1.0, scale=1.0, anchor=(0.5, 1.0), rot=0.0):
    if alpha <= 0.003 or im is None: return
    sx, sy = (scale, scale) if not isinstance(scale, tuple) else scale
    if abs(sx - 1) > 1e-3 or abs(sy - 1) > 1e-3:
        im = im.resize((max(1, int(im.width * sx)), max(1, int(im.height * sy))), Image.BICUBIC)
    if rot: im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 0.999:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    canvas.alpha_composite(im, (int(round(x - im.width * anchor[0])), int(round(y - im.height * anchor[1]))))


def shadow_of(im, blur=10, alpha=70, off=(10, 14)):
    k = ('sh', id(im), blur, alpha)
    if k in _cache: return _cache[k]
    a = im.getchannel('A').point(lambda v: int(v * alpha / 255))
    s = Image.new('RGBA', (im.width + 2 * blur + abs(off[0]), im.height + 2 * blur + abs(off[1])), NAVY + (0,))
    sh = Image.new('RGBA', im.size, NAVY + (255,)); sh.putalpha(a)
    s.alpha_composite(sh, (blur + off[0], blur + off[1]))
    s = s.filter(ImageFilter.GaussianBlur(blur)); _cache[k] = s; return s


def text_w(text, f):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); b = d.textbbox((0, 0), text, font=f); return b[2] - b[0], b


def sign(title, sub=None, num=None, fill=NAVY, ink=CREAM, accent=MUSTARD, size=84, subsize=40, pad=(44, 22)):
    """An enamel station sign: a rounded navy plate, a thin cream inner line, big Bebas words, a Jost line under."""
    k = ('sign', title, sub, num, fill, ink, accent, size, subsize)
    if k in _cache: return _cache[k]
    ft, fs = font('bebas', size), font('jostb', subsize)
    tw, tb = text_w(title, ft); sw, sb = text_w(sub, fs) if sub else (0, (0, 0, 0, 0))
    nd = int(size * 1.05) if num else 0
    w = max(tw + nd + (24 if num else 0), sw) + pad[0] * 2
    h = (tb[3] - tb[1]) + ((sb[3] - sb[1]) + 18 if sub else 0) + pad[1] * 2 + 8
    im = Image.new('RGBA', (w + 20, h + 22), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((10, 16, w + 10, h + 16), 26, fill=(20, 28, 45, 90))
    d.rounded_rectangle((2, 2, w, h), 26, fill=fill)
    d.rounded_rectangle((12, 12, w - 10, h - 10), 18, outline=ink + (150,), width=3)
    x0 = pad[0] + 2; y0 = pad[1] + 4
    if num:
        r = nd // 2; cy = y0 + (tb[3] - tb[1]) // 2 + 2
        d.ellipse((x0, cy - r, x0 + nd, cy + r), fill=accent)
        nf = font('bebas', int(size * 0.8)); nw, nb = text_w(num, nf)
        d.text((x0 + r - nw / 2 - nb[0], cy - (nb[3] - nb[1]) / 2 - nb[1]), num, font=nf, fill=fill)
        x0 += nd + 24
    if not num: x0 = (w - tw) / 2 + 2
    d.text((x0 - tb[0], y0 - tb[1]), title, font=ft, fill=ink)
    if sub:
        sx = (w - sw) / 2 + 2 if not num else pad[0] + 2
        d.text((sx - sb[0], y0 + (tb[3] - tb[1]) + 18 - sb[1]), sub, font=fs, fill=accent)
    _cache[k] = im; return im


def tag(text, size=40, fill=CREAM, ink=NAVY, edge=None, pad=(26, 12), kind='jostb', radius=None):
    """A small luggage-tag style label."""
    k = ('tag', text, size, fill, ink, edge, kind)
    if k in _cache: return _cache[k]
    f = font(kind, size); tw, tb = text_w(text, f)
    w, h = tw + pad[0] * 2, (tb[3] - tb[1]) + pad[1] * 2 + 6
    rad = radius if radius is not None else h // 2
    im = Image.new('RGBA', (w + 14, h + 16), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((7, 11, w + 7, h + 11), rad, fill=(20, 28, 45, 80))
    d.rounded_rectangle((2, 2, w, h), rad, fill=fill, outline=edge, width=4 if edge else 0)
    d.text((pad[0] + 2 - tb[0], pad[1] + 5 - tb[1]), text, font=f, fill=ink)
    _cache[k] = im; return im


def headline(text, size=110, ink=NAVY, kind='bebas', stroke=0, sfill=CREAM):
    k = ('hl', text, size, ink, kind, stroke)
    if k in _cache: return _cache[k]
    f = font(kind, size); tw, tb = text_w(text, f)
    im = Image.new('RGBA', (tw + 40 + stroke * 2, tb[3] - tb[1] + 40 + stroke * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.text((20 + stroke - tb[0], 20 + stroke - tb[1]), text, font=f, fill=ink, stroke_width=stroke, stroke_fill=sfill)
    _cache[k] = im; return im


def bubble(lines, side='left', fill=CREAM, ink=NAVY, size=38, width=None):
    """A chat bubble for the Teams window."""
    k = ('bub', tuple(lines), side, fill, ink, size)
    if k in _cache: return _cache[k]
    f = font('jost', size); ws = [text_w(l, f) for l in lines]
    lh = int(size * 1.32)
    w = (width or max(x[0] for x in ws)) + 56; h = lh * len(lines) + 34
    im = Image.new('RGBA', (w + 4, h + 4), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w, h), 26, fill=fill)
    for i, (l, (tw, tb)) in enumerate(zip(lines, ws)):
        d.text((28 - tb[0], 17 + i * lh + (lh - size) // 2 - tb[1] + 4), l, font=f, fill=ink)
    _cache[k] = im; return im


def pop_in(c, im, x, y, t, t0, dur=0.45, anchor=(0.5, 0.5), alpha=1.0, rot0=-6, scale=1.0, shadow=False):
    if t < t0 or im is None: return
    p = prog(t, t0, dur)
    s = scale * (0.35 + 0.65 * eob(p))
    if shadow: put(c, shadow_of(im), x + 6, y + 10, alpha=alpha * clamp(p * 2), scale=s, anchor=anchor)
    put(c, im, x, y, alpha=alpha * clamp(p * 3), scale=s, anchor=anchor, rot=rot0 * (1 - eoc(p)))


def slide_in(c, im, x, y, t, t0, dx=0, dy=0, dur=0.6, anchor=(0.5, 0.5), alpha=1.0):
    if t < t0 or im is None: return
    p = eoc(prog(t, t0, dur)); put(c, im, x + dx * (1 - p), y + dy * (1 - p), alpha=alpha * clamp(p * 1.6), anchor=anchor)


def camera(c, zoom=1.0, fx=W / 2, fy=H / 2, sx=0, sy=0):
    if abs(zoom - 1) < 1e-4 and not sx and not sy: return c
    w, h = W / zoom, H / zoom
    x0 = clamp(fx - w / 2, 0, W - w) + sx; y0 = clamp(fy - h / 2, 0, H - h) + sy
    return c.transform((W, H), Image.EXTENT, (x0, y0, x0 + w, y0 + h), Image.BICUBIC)


# --------- the film look: paper grain that lives, a soft vignette, a warm tint ---------
_rng = np.random.default_rng(5)
_GRAINS = []
for _i in range(6):
    g = _rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32)
    g = np.clip(128 + g * 14, 0, 255).astype(np.uint8)
    _GRAINS.append(Image.fromarray(g, 'L').resize((W, H), Image.BILINEAR))
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.62)) ** 2 + ((_yy - H / 2) / (H * 0.62)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.35, 0, 1) * 150, 0, 255).astype(np.uint8), 'L')


def film_look(im, T):
    rgb = im.convert('RGB')
    g = _GRAINS[int(T * 12) % len(_GRAINS)]
    rgb = ImageChops.overlay(rgb, Image.merge('RGB', (g, g, g)))
    dark = Image.new('RGB', (W, H), (30, 30, 50))
    rgb = Image.composite(rgb, dark, VIG)
    return rgb


def iris(a, b, q, cx=W / 2, cy=H / 2):
    """A 1960s iris: picture b opens out of a circle over a."""
    if q <= 0: return a
    if q >= 1: return b
    r = math.hypot(W, H) * 0.6 * eio(q)
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    out = a.copy(); out.paste(b, (0, 0), m)
    ImageDraw.Draw(out).ellipse((cx - r, cy - r, cx + r, cy + r), outline=MUSTARD + (255,), width=int(14 * (1 - q)) + 1)
    return out


def tick_mark(size=60, col=TEAL):
    k = ('tick', size, col)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((0, 0, size - 1, size - 1), fill=col)
    w = max(4, size // 9)
    d.line([(size * 0.27, size * 0.52), (size * 0.44, size * 0.68), (size * 0.74, size * 0.34)], fill=CREAM, width=w, joint='curve')
    _cache[k] = im; return im
