"""Drawing kit for the Bank Watch news film: an Indian miniature painting, shown as the leaves of an illuminated manuscript.
Pictures come from the Azure image model (art/); here: the folio (ivory margin, vermilion and gold border), gold cartouches
with a few words, page turns, lamp glow, stars, gold dust and the pigment texture of painted paper."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/bank')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

IVORY, CREAM, GOLD, DGOLD = (244, 234, 210), (232, 218, 186), (201, 154, 58), (150, 106, 30)
LAPIS, VERM, SAFF, MALA, INK = (30, 52, 128), (190, 52, 34), (232, 150, 40), (32, 120, 92), (36, 28, 22)
WHITE = (255, 252, 244)

M = 34          # ivory margin around the painting
BAND = 22       # the vermilion border band
IN = M + BAND   # where the painting starts


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.7):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q
def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)


_cache = {}


def font(kind, size):
    k = ('f', kind, size)
    if k not in _cache:
        if kind == 'head': f = ImageFont.truetype(str(FONTS / 'RozhaOne-Regular.ttf'), size)
        elif kind == 'bold': f = ImageFont.truetype(str(FONTS / 'Laila-Bold.ttf'), size)
        else: f = ImageFont.truetype(str(FONTS / 'Laila-SemiBold.ttf'), size)
        _cache[k] = f
    return _cache[k]


def art(n, h=None, w=None, flip=False):
    k = ('a', n, h, w, flip)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGBA')
    im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 40 else v))
    bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if bb: im = im.crop(bb)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if h: im = im.resize((int(w or im.width * h / im.height), h), Image.LANCZOS)
    elif w: im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    _cache[k] = im; return im


def bg(c, n, fx=0.5, fy=0.5, scale=1.1, alpha=1.0):
    k = ('bgbase', n)
    if k not in _cache:
        im = Image.open(ART / f'{n}.png').convert('RGBA'); f = max(W / im.width, H / im.height) * 1.35
        _cache[k] = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    big = _cache[k]
    base = max(W / big.width, H / big.height)
    vw, vh = W / (base * scale), H / (base * scale)
    bx = clamp(fx) * (big.width - vw); by = clamp(fy) * (big.height - vh)
    im = big.transform((W, H), Image.EXTENT, (bx, by, bx + vw, by + vh), Image.BICUBIC)
    if alpha < 0.999: im.putalpha(int(255 * alpha))
    c.alpha_composite(im)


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


def _grain(w, h, base, seed=1, amt=9):
    r = np.random.default_rng(seed)
    g = Image.fromarray(np.clip(128 + r.normal(0, 1, (h // 3 + 1, w // 3 + 1)) * amt, 0, 255).astype(np.uint8), 'L').resize((w, h), Image.BILINEAR)
    return ImageChops.overlay(Image.new('RGB', (w, h), base), Image.merge('RGB', (g, g, g))).convert('RGBA')


def rosette(d, x, y, r, col=GOLD, petals=6, core=VERM):
    for i in range(petals):
        a = i * 2 * math.pi / petals
        px, py = x + math.cos(a) * r * 0.55, y + math.sin(a) * r * 0.55
        d.ellipse((px - r * 0.42, py - r * 0.42, px + r * 0.42, py + r * 0.42), fill=col)
    d.ellipse((x - r * 0.32, y - r * 0.32, x + r * 0.32, y + r * 0.32), fill=core)


def cartouche(lines, size=54, pad=(70, 26), gap=8, fill=IVORY, ink=LAPIS, edge=GOLD, kind='head', width=None):
    """A lobed gold-edged cartouche, as in the margins of a court manuscript. lines: str or [(text, size, colour, kind)]."""
    if isinstance(lines, str): lines = [lines]
    lines = [(l, size, ink, kind) if isinstance(l, str) else (tuple(l) + (kind,))[:4] for l in lines]
    k = ('cart', tuple(lines), fill, edge, width)
    if k in _cache: return _cache[k]
    ms = [(text_w(tx, font(kd, sz)), tx, sz, col, kd) for tx, sz, col, kd in lines]
    tw = max(m[0][0] for m in ms); th = sum(m[0][1][3] - m[0][1][1] for m in ms) + gap * (len(ms) - 1)
    w = width or tw + pad[0] * 2; h = th + pad[1] * 2
    S = 2; im = Image.new('RGBA', ((w + 40) * S, (h + 40) * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = 20 * S, 20 * S, (20 + w) * S, (20 + h) * S; r = h * S / 2
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((x0 + 6, y0 + 12, x1 + 6, y1 + 12), int(r), fill=(40, 20, 10, 110))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    d.rounded_rectangle((x0, y0, x1, y1), int(r), fill=edge)
    d.rounded_rectangle((x0 + 5 * S, y0 + 5 * S, x1 - 5 * S, y1 - 5 * S), int(r - 5 * S), fill=VERM)
    d.rounded_rectangle((x0 + 9 * S, y0 + 9 * S, x1 - 9 * S, y1 - 9 * S), int(r - 9 * S), fill=edge)
    d.rounded_rectangle((x0 + 12 * S, y0 + 12 * S, x1 - 12 * S, y1 - 12 * S), int(r - 12 * S), fill=fill)
    for xx in (x0 + 34 * S, x1 - 34 * S):
        rosette(d, xx, (y0 + y1) / 2, 12 * S)
    im = im.resize((w + 40, h + 40), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    y = 20 + pad[1]
    for (tw_, b), tx, sz, col, kd in ms:
        d.text((20 + (w - tw_) / 2 - b[0], y - b[1]), tx, font=font(kd, sz), fill=col); y += b[3] - b[1] + gap
    _cache[k] = im; return im


def tick(size=60, col=MALA):
    im = Image.new('RGBA', (size * 2, size * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((4, 4, size * 2 - 4, size * 2 - 4), fill=col + (255,), outline=GOLD + (255,), width=6)
    d.line([(size * 0.55, size * 1.05), (size * 0.88, size * 1.38), (size * 1.48, size * 0.7)], fill=WHITE, width=int(size * 0.2), joint='curve')
    return im.resize((size, size), Image.LANCZOS)


def mark(size=60, col=VERM, sym='?'):
    k = ('mark', size, col, sym)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (size * 2, size * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((4, 4, size * 2 - 4, size * 2 - 4), fill=col + (255,), outline=GOLD + (255,), width=6)
    f = font('head', int(size * 1.3)); tw, b = text_w(sym, f)
    d.text((size - tw / 2 - b[0], size - (b[3] - b[1]) / 2 - b[1]), sym, font=f, fill=WHITE)
    _cache[k] = im.resize((size, size), Image.LANCZOS); return _cache[k]


def flag(size=90, col=VERM):
    """A little pennant on a gold pole: an agent raising a flag."""
    im = Image.new('RGBA', (size, int(size * 1.6)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((6, 4, 12, size * 1.6), fill=DGOLD); d.ellipse((2, 0, 16, 14), fill=GOLD)
    d.polygon([(12, 12), (size - 4, 30), (12, 56)], fill=col); d.polygon([(12, 22), (size * 0.6, 31), (12, 42)], fill=SAFF)
    return im


def pop(c, im, x, y, t, t0, dur=0.45, anchor=(0.5, 0.5), alpha=1.0, t1=None):
    """Unfolds into place with a small overshoot; fades at t1."""
    if t < t0 or im is None: return
    if t1 is not None and t > t1 + 0.4: return
    a = alpha * clamp((t - t0) / 0.15) * (1 - (prog(t, t1, 0.4) if t1 is not None else 0))
    p = prog(t, t0, dur)
    put(c, im, x, y, alpha=a, scale=(lerp(0.3, 1.0, eob(p)), lerp(0.6, 1.0, eob(p))), anchor=anchor)


def label(c, lines, x, y, t, t0, t1=None, size=54, **kw):
    pop(c, cartouche(lines, size, **kw), x, y, t, t0, t1=t1)


def glow(c, x, y, r, col=SAFF, a=120):
    k = ('glow', r, col, a)
    if k not in _cache:
        im = Image.new('RGBA', (r * 2, r * 2), (0, 0, 0, 0)); ImageDraw.Draw(im).ellipse((r * 0.3, r * 0.3, r * 1.7, r * 1.7), fill=col + (a,))
        _cache[k] = im.filter(ImageFilter.GaussianBlur(r * 0.35))
    c.alpha_composite(_cache[k], (int(x - r), int(y - r)))


def stars(c, t, n=70, top=0.42, a=200):
    r = np.random.default_rng(7); d = ImageDraw.Draw(c)
    for i in range(n):
        x = r.uniform(IN, W - IN); y = r.uniform(IN, H * top); ph = r.uniform(0, 6.3)
        q = 0.5 + 0.5 * math.sin(t * r.uniform(0.6, 1.6) + ph); s = 2 + 2 * q
        d.ellipse((x - s, y - s, x + s, y + s), fill=(255, 226, 150, int(a * q)))


def dust(c, t, n=40, a=150):
    """Gold dust drifting in the lamp light."""
    r = np.random.default_rng(11); d = ImageDraw.Draw(c)
    for i in range(n):
        x0, y0, sp = r.uniform(0, W), r.uniform(0, H), r.uniform(8, 22)
        x = (x0 + wob(t, 30, 0.07, i)) % W; y = (y0 - t * sp) % H; s = r.uniform(1.5, 3.5)
        d.ellipse((x - s, y - s, x + s, y + s), fill=(255, 214, 120, int(a * (0.5 + 0.5 * math.sin(t * 2 + i)))))


def coins_rain(c, t, t0, n=60, top=None):
    if t < t0: return
    r = np.random.default_rng(5); d = ImageDraw.Draw(c)
    for i in range(n):
        st = t0 + r.uniform(0, 1.6); x = r.uniform(200, W - 200); v = r.uniform(500, 900)
        if t < st: continue
        y = -40 + (t - st) * v + 0.5 * 700 * (t - st) ** 2
        if y > H + 40: continue
        w = 22 * abs(math.cos((t - st) * r.uniform(4, 9))) + 4
        d.ellipse((x - w, y - 22, x + w, y + 22), fill=GOLD, outline=DGOLD, width=3)


# ---- the folio: ivory margin, border band, the painting inside, page turns ----

def _border():
    if 'border' in _cache: return _cache['border']
    im = _grain(W, H, IVORY, 2, 7)
    hole = Image.new('L', (W, H), 255); ImageDraw.Draw(hole).rectangle((IN, IN, W - IN - 1, H - IN - 1), fill=0)
    im.putalpha(hole)
    d = ImageDraw.Draw(im)
    d.rectangle((M, M, W - M - 1, H - M - 1), outline=GOLD, width=3)
    d.rectangle((M + 3, M + 3, W - M - 4, H - M - 4), fill=None, outline=VERM, width=BAND - 6)
    d.rectangle((IN - 3, IN - 3, W - IN + 2, H - IN + 2), outline=GOLD, width=3)
    step = 46
    for x in range(M + 30, W - M - 20, step):
        rosette(d, x, M + BAND / 2 + 1, 7); rosette(d, x, H - M - BAND / 2 - 1, 7)
    for y in range(M + 30, H - M - 20, step):
        rosette(d, M + BAND / 2 + 1, y, 7); rosette(d, W - M - BAND / 2 - 1, y, 7)
    for x, y in [(M / 2, M / 2), (W - M / 2, M / 2), (M / 2, H - M / 2), (W - M / 2, H - M / 2)]:
        rosette(d, x, y, 12, GOLD, 8, LAPIS)
    for x in range(160, W - 120, 220):   # little gold sprigs in the margin
        for yy in (M / 2, H - M / 2):
            d.line([(x - 26, yy), (x + 26, yy)], fill=GOLD + (170,), width=2)
            d.ellipse((x - 5, yy - 5, x + 5, yy + 5), fill=GOLD + (200,))
    _cache['border'] = im; return im


_rng = np.random.default_rng(4)
PIG = [Image.fromarray(np.clip(128 + _rng.normal(0, 1, (H // 2, W // 2)) * 7, 0, 255).astype(np.uint8), 'L').resize((W, H), Image.BILINEAR) for _ in range(3)]
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.6)) ** 2 + ((_yy - H / 2) / (H * 0.6)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.35, 0, 1) * 120, 0, 255).astype(np.uint8), 'L')


def folio(scene_im, T):
    """The painting inside its page: warm pigment texture (it 'boils' a little, as if hand painted), a soft vignette, the border."""
    rgb = scene_im.convert('RGB')
    g = PIG[int(T * 8) % 3]
    rgb = ImageChops.overlay(rgb, Image.merge('RGB', (g, g, g)))
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), (60, 40, 24)), VIG).convert('RGBA')
    rgb.alpha_composite(_border())
    return rgb


def page_turn(a, b, q):
    """Turn the leaf: page a lifts from the right and folds away to the left, showing page b beneath."""
    if q <= 0: return a
    if q >= 1: return b
    out = b.copy()
    e = eio(q)
    edge = int(W * (1 - e))                       # where the turning page's free edge is
    if edge > 4:
        part = a.crop((0, 0, edge, H))
        out.paste(part, (0, 0))
        sh = Image.new('RGBA', (160, H), (0, 0, 0, 0))
        arr = np.zeros((H, 160, 4), np.uint8); arr[..., 3] = (np.linspace(150, 0, 160) * math.sin(math.pi * e)).astype(np.uint8)[None, :]
        out = out.convert('RGBA'); out.alpha_composite(Image.fromarray(arr, 'RGBA'), (edge, 0))
    fw = int(W * 0.5 * math.sin(math.pi * e))      # the back of the leaf, curling over
    if fw > 6:
        back = _grain(fw, H, CREAM, 9, 6)
        grad = np.linspace(0.75, 1.0, fw)[None, :, None]
        arr = (np.asarray(back.convert('RGB')).astype(np.float32) * grad).astype(np.uint8)
        back = Image.fromarray(arr, 'RGB').convert('RGBA')
        ImageDraw.Draw(back).rectangle((0, 0, fw - 1, H - 1), outline=GOLD, width=4)
        x = max(0, edge - fw)
        out = out.convert('RGBA'); out.alpha_composite(back, (x, 0))
    return out.convert('RGB')


def bgmap(n, fx, fy, scale, u, v):
    """Where a point of a background picture (u, v as fractions of its width and height) lands on screen."""
    bg(Image.new('RGBA', (8, 8)), n) if ('bgbase', n) not in _cache else None
    big = _cache[('bgbase', n)]
    base = max(W / big.width, H / big.height)
    vw, vh = W / (base * scale), H / (base * scale)
    bx = clamp(fx) * (big.width - vw); by = clamp(fy) * (big.height - vh)
    return (u * big.width - bx) * W / vw, (v * big.height - by) * H / vh


def key_icon(size=80):
    """A small gold key, drawn: a ring bow, a shaft and two teeth."""
    k = ('key', size)
    if k in _cache: return _cache[k]
    S = 4; s = size * S; im = Image.new('RGBA', (s, s // 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = s // 7; cy = s // 4
    d.ellipse((4, cy - r, 4 + 2 * r, cy + r), fill=GOLD, outline=DGOLD, width=S * 2)
    d.ellipse((4 + r * 0.55, cy - r * 0.45, 4 + r * 1.45, cy + r * 0.45), fill=(0, 0, 0, 0))
    d.rectangle((2 * r, cy - s // 28, s - 8, cy + s // 28), fill=GOLD, outline=DGOLD, width=S)
    for x in (s - s // 6, s - s // 3.4):
        d.rectangle((x, cy, x + s // 16, cy + s // 9), fill=GOLD, outline=DGOLD, width=S)
    _cache[k] = im.resize((size, size // 2), Image.LANCZOS); return _cache[k]
