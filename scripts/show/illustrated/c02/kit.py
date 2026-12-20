"""Drawing kit for the illustrated AI Strategy for the C-Suite film: art deco, black and gold, a game of chess.
Layers come from the Azure image model (art/); every word is set here in Limelight and Josefin Sans, in gold, inside stepped
deco frames that draw themselves line by line."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/c02')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

BLACK, EMER, GOLD = (12, 12, 14), (14, 58, 48), (214, 172, 84)
GOLD_HI, GOLD_LO, IVORY, RUBY = (252, 226, 150), (150, 108, 40), (244, 234, 212), (176, 36, 52)


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.4):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q
def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)


_cache = {}


def font(kind, size):
    k = ('f', kind, size)
    if k not in _cache:
        if kind == 'deco': f = ImageFont.truetype(str(FONTS / 'Limelight-Regular.ttf'), size)
        else:
            f = ImageFont.truetype(str(FONTS / 'JosefinSans%5Bwght%5D.ttf'), size); f.set_variation_by_axes([{'sans': 500, 'sansb': 700}[kind]])
        _cache[k] = f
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


def gold_text(text, size, kind='deco', col=None, shadow=True):
    """Metallic gold lettering: a vertical gradient from pale to deep gold, a dark edge, a soft drop shadow."""
    k = ('gt', text, size, kind, col, shadow)
    if k in _cache: return _cache[k]
    f = font(kind, size); tw, tb = text_w(text, f)
    w, h = tw + 40, tb[3] - tb[1] + 40
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text((20 - tb[0], 20 - tb[1]), text, font=f, fill=255)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    if shadow:
        s = Image.new('RGBA', (w, h), (0, 0, 0, 0)); s.paste(Image.new('RGBA', (w, h), (0, 0, 0, 200)), (0, 0), ImageChops.offset(m, 3, 5))
        im.alpha_composite(s.filter(ImageFilter.GaussianBlur(3)))
    edge = m.filter(ImageFilter.MaxFilter(3))
    im.paste(Image.new('RGBA', (w, h), (40, 26, 8, 255)), (0, 0), edge)
    if col:
        fill = Image.new('RGBA', (w, h), col + (255,))
    else:
        g = np.linspace(0, 1, h)[:, None, None]
        top, mid, bot = np.array(GOLD_HI, float), np.array(GOLD, float), np.array(GOLD_LO, float)
        arr = np.where(g < 0.5, top + (mid - top) * (g / 0.5), mid + (bot - mid) * ((g - 0.5) / 0.5))
        arr = np.repeat(arr, w, axis=1).astype(np.uint8)
        fill = Image.fromarray(arr, 'RGB').convert('RGBA')
    im.paste(fill, (0, 0), m)
    _cache[k] = im; return im


def frame_im(w, h, q=1.0, fill=(10, 10, 12, 215), col=GOLD):
    """A stepped art deco frame: a dark panel, a double gold line, notched corners. q (0..1) draws the lines in."""
    k = ('frame', w, h, round(q, 2), fill, col)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (w + 40, h + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    s = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(s).rectangle((26, 30, w + 26, h + 30), fill=(0, 0, 0, 150))
    im.alpha_composite(s.filter(ImageFilter.GaussianBlur(10)))
    n = 22
    poly = [(20 + n, 20), (20 + w - n, 20), (20 + w, 20 + n), (20 + w, 20 + h - n), (20 + w - n, 20 + h), (20 + n, 20 + h), (20, 20 + h - n), (20, 20 + n)]
    d.polygon(poly, fill=fill)
    for inset, wd in [(0, 4), (12, 2)]:
        p = [(20 + n + inset * 0.4, 20 + inset), (20 + w - n - inset * 0.4, 20 + inset), (20 + w - inset, 20 + n + inset * 0.4), (20 + w - inset, 20 + h - n - inset * 0.4),
             (20 + w - n - inset * 0.4, 20 + h - inset), (20 + n + inset * 0.4, 20 + h - inset), (20 + inset, 20 + h - n - inset * 0.4), (20 + inset, 20 + n + inset * 0.4)]
        p = p + [p[0]]
        total = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:])); left = total * q
        for a, b in zip(p, p[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if left <= 0: break
            f = min(1, left / L); d.line([a, (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)], fill=col, width=wd); left -= L
    # little fans at the top and bottom centre
    if q >= 1:
        for cy, up in [(20, 1), (20 + h, -1)]:
            for i in range(5):
                a = math.pi * (0.25 + 0.125 * i)
                d.line([(20 + w / 2, cy), (20 + w / 2 + math.cos(a) * 26, cy + up * math.sin(a) * 26)], fill=col, width=2)
    _cache[k] = im; return im


def plaque(lines, t=99.0, t0=0.0, pad=(56, 34), gap=10, width=None, fill=(10, 10, 12, 215)):
    """Words in a deco frame. lines: [(text, size, kind, colour or None for gold)]."""
    key = ('plq', tuple(lines), width, fill)
    if key not in _cache:
        ims = [gold_text(tx, sz, kd, col) for tx, sz, kd, col in lines]
        tw = max(i.width for i in ims); th = sum(i.height for i in ims) + gap * (len(ims) - 1) - 40 * (len(ims) - 1)
        _cache[key] = (ims, (width or tw + pad[0] * 2 - 40), th - 40 + pad[1] * 2 + 40)
    ims, w, h = _cache[key]
    q = eio(prog(t, t0, 0.6))
    im = frame_im(int(w), int(h), round(q * 20) / 20, fill).copy()
    if q > 0.4:
        a = clamp((q - 0.4) / 0.6)
        y = 20 + pad[1] - 20
        for i in ims:
            ii = i if a >= 0.999 else i.copy()
            if a < 0.999: ii.putalpha(i.getchannel('A').point(lambda v: int(v * a)))
            im.alpha_composite(ii, (int(20 + (w - i.width) / 2), int(y))); y += i.height - 40 + gap
    return im


def show(c, lines, x, y, t, t0, anchor=(0.5, 0.5), **kw):
    if t < t0: return
    put(c, plaque(lines, t, t0, **kw), x, y, anchor=anchor)


def L(text, size=48, kind='sansb', col=None): return (text, size, kind, col)


def glide(c, im, x0, y0, x1, y1, t, t0, dur=0.9, lift=60, alpha=1.0):
    """A chess piece moved by hand: lifted, carried, set down."""
    q = eio(prog(t, t0, dur))
    x, y = lerp(x0, x1, q), lerp(y0, y1, q) - lift * math.sin(math.pi * q)
    shadow(c, x, lerp(y0, y1, q), im.width * 0.7, 120 * (1 - 0.5 * math.sin(math.pi * q)))
    put(c, im, x, y, alpha=alpha)


def shadow(c, x, y, w, a=120):
    k = ('sh', int(w), int(a / 10))
    if k not in _cache:
        im = Image.new('RGBA', (int(w * 1.4), int(w * 0.4)), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse((w * 0.2, w * 0.08, w * 1.2, w * 0.32), fill=(0, 0, 0, int(a)))
        _cache[k] = im.filter(ImageFilter.GaussianBlur(w * 0.05))
    put(c, _cache[k], x, y, anchor=(0.5, 0.5))


def rise(c, im, x, y, t, t0, dur=0.7, alpha=1.0):
    """Up out of the floor, with a gold glint as it arrives."""
    if t < t0: return
    q = eoc(prog(t, t0, dur))
    shadow(c, x, y, im.width * 0.7, 120 * q)
    crop = im.crop((0, 0, im.width, max(1, int(im.height * q))))
    put(c, crop, x, y - im.height * q + crop.height, alpha=alpha, anchor=(0.5, 1.0))
    if 0.7 < prog(t, t0, dur + 0.4) < 1: glint(c, x + im.width * 0.2, y - im.height * 0.85, prog(t, t0 + dur * 0.7, 0.5))


def glint(c, x, y, p):
    if p <= 0 or p >= 1: return
    r = 60 * math.sin(math.pi * p); d = ImageDraw.Draw(c)
    a = int(255 * math.sin(math.pi * p))
    d.line([(x - r, y), (x + r, y)], fill=GOLD_HI + (a,), width=3); d.line([(x, y - r), (x, y + r)], fill=GOLD_HI + (a,), width=3)
    d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(255, 255, 240, a))


def sunburst_wipe(im, q, closing=True):
    """Gold-edged black rays sweep in from the centre like a fan closing (q 0..1), or open again."""
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    n = 16; cx, cy = W / 2, H * 1.05; R = 2600
    for i in range(n):
        a0 = math.pi + math.pi * i / n; a1 = a0 + math.pi / n * q
        d.polygon([(cx, cy), (cx + R * math.cos(a0), cy + R * math.sin(a0)), (cx + R * math.cos(a1), cy + R * math.sin(a1))], fill=255)
    over = Image.new('RGBA', (W, H), BLACK + (255,)); over.putalpha(mask)
    edge = mask.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.MaxFilter(5))
    gold = Image.new('RGBA', (W, H), GOLD + (255,)); gold.putalpha(edge)
    out = im.copy(); out.alpha_composite(over); out.alpha_composite(gold)
    return out


_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.6)) ** 2 + ((_yy - H / 2) / (H * 0.6)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.35, 0, 1) * 190, 0, 255).astype(np.uint8), 'L')
_rng = np.random.default_rng(2)
GRAIN = [Image.fromarray(np.clip(128 + _rng.normal(0, 1, (H // 2, W // 2)) * 6, 0, 255).astype(np.uint8), 'L').resize((W, H)) for _ in range(3)]


def film_look(im, T):
    rgb = im.convert('RGB')
    g = GRAIN[int(T * 12) % 3]
    rgb = ImageChops.overlay(rgb, Image.merge('RGB', (g, g, g)))
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), BLACK), VIG)
    return rgb
