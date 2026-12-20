"""Drawing kit for the illustrated Fabric film: an isometric toy world. Layers come from the Azure image model (art/);
things drop onto the board and bounce, the camera glides, and a tilt-shift blur makes the world look like a miniature.
Every word on screen is set here, in Nunito, on small raised cards."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/fabric')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

MINT, TURQ, CORAL = (150, 222, 196), (44, 190, 190), (244, 128, 112)
SUN, LAV, WARM = (250, 206, 84), (172, 158, 230), (255, 251, 244)
TEAL, INK, RED, WHITE = (16, 94, 104), (28, 52, 64), (232, 72, 72), (255, 255, 255)


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.7):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def bounce(x):
    """A toy dropped onto a table: falls, bounces twice, settles."""
    x = clamp(x)
    if x < 0.5: return (x / 0.5) ** 2
    if x < 0.8: q = (x - 0.65) / 0.15; return 1 - 0.12 * (1 - q * q)
    q = (x - 0.9) / 0.1; return 1 - 0.03 * (1 - q * q)
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q
def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)


_cache = {}


def font(size, wght=800):
    k = ('f', size, wght)
    if k not in _cache:
        f = ImageFont.truetype(str(FONTS / 'Nunito%5Bwght%5D.ttf'), size); f.set_variation_by_axes([wght]); _cache[k] = f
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
        im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 0.999:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    c.alpha_composite(im, (int(round(x - im.width * anchor[0])), int(round(y - im.height * anchor[1]))))


def ground_shadow(c, x, y, w, a=90):
    k = ('gs', int(w), a)
    if k not in _cache:
        im = Image.new('RGBA', (int(w * 1.4), int(w * 0.5)), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse((w * 0.2, w * 0.1, w * 1.2, w * 0.4), fill=TEAL + (a,))
        _cache[k] = im.filter(ImageFilter.GaussianBlur(w * 0.06))
    put(c, _cache[k], x, y, anchor=(0.5, 0.5))


def drop(c, im, x, y, t, t0, dur=0.7, height=700, shadow=True, alpha=1.0):
    """Dropped onto the board: it falls from above, bounces and settles, its shadow growing as it lands."""
    if t < t0 or im is None: return
    q = bounce(prog(t, t0, dur))
    dy = (1 - q) * -height
    if shadow:
        ground_shadow(c, x, y, im.width * (0.5 + 0.5 * q), int(90 * q))
    squash = 0.0
    p = prog(t, t0, dur)
    if 0.48 < p < 0.6: squash = 0.08
    put(c, im, x, y + dy, alpha=alpha * clamp(prog(t, t0, 0.15) * 2 + 0.5), scale=(1 + squash * 0.5, 1 - squash))


def floaty(c, im, x, y, t, amp=10, f=0.5, ph=0.0):
    ground_shadow(c, x, y + 40, im.width * 0.6, 60)
    put(c, im, x, y + wob(t, amp, f, ph) - 40)


def text_w(text, f):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); b = d.textbbox((0, 0), text, font=f); return b[2] - b[0], b


def card(lines, size=46, fill=WARM, ink=INK, accent=TURQ, pad=(40, 24), gap=8, width=None, dot=None, depth=10):
    """A raised toy card: rounded, a darker edge underneath for thickness, a soft shadow. lines: str or [(text, size, colour)]."""
    if isinstance(lines, str): lines = [(lines, size, ink)]
    lines = [(l, size, ink) if isinstance(l, str) else l for l in lines]
    k = ('card', tuple(lines), fill, accent, width, dot, depth)
    if k in _cache: return _cache[k]
    ms = [(text_w(tx, font(sz)), tx, sz, col) for tx, sz, col in lines]
    tw = max(m[0][0] for m in ms) + (60 if dot else 0)
    th = sum(m[0][1][3] - m[0][1][1] for m in ms) + gap * (len(ms) - 1)
    w = width or tw + pad[0] * 2; h = th + pad[1] * 2
    im = Image.new('RGBA', (w + 50, h + depth + 50), (0, 0, 0, 0))
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((25, 30 + depth, w + 25, h + 30 + depth), 22, fill=TEAL + (90,))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(12)))
    d = ImageDraw.Draw(im)
    edge = tuple(max(0, int(v * 0.78)) for v in fill)
    d.rounded_rectangle((20, 20 + depth, w + 20, h + 20 + depth), 22, fill=edge)
    d.rounded_rectangle((20, 20, w + 20, h + 20), 22, fill=fill)
    d.rounded_rectangle((20, 20, w + 20, 32), 10, fill=tuple(min(255, v + 12) for v in fill))
    x0 = 20 + pad[0]; y = 20 + pad[1]
    if dot:
        d.ellipse((x0, y + th / 2 - 18, x0 + 36, y + th / 2 + 18), fill=dot); x0 += 60
    for (tw_, b), tx, sz, col in ms:
        xx = x0 if dot else 20 + (w - tw_) / 2
        d.text((xx - b[0], y - b[1]), tx, font=font(sz), fill=col); y += b[3] - b[1] + gap
    _cache[k] = im; return im


def pop(c, im, x, y, t, t0, dur=0.5, anchor=(0.5, 0.5), alpha=1.0):
    if t < t0 or im is None: return
    p = prog(t, t0, dur)
    put(c, im, x, y + (1 - eoc(p)) * 40, alpha=alpha * clamp(p * 3), scale=0.6 + 0.4 * eob(p), anchor=anchor)


def arrow(c, x0, y0, x1, y1, t, t0, dur=0.5, col=TURQ, w=10):
    if t < t0: return
    q = eoc(prog(t, t0, dur)); xe, ye = lerp(x0, x1, q), lerp(y0, y1, q)
    d = ImageDraw.Draw(c)
    d.line([(x0, y0 + 4), (xe, ye + 4)], fill=TEAL + (80,), width=w)
    d.line([(x0, y0), (xe, ye)], fill=col + (255,), width=w)
    if q > 0.9:
        a = math.atan2(y1 - y0, x1 - x0); L = w * 2.6
        pts = [(x1, y1), (x1 - L * math.cos(a - 0.5), y1 - L * math.sin(a - 0.5)), (x1 - L * math.cos(a + 0.5), y1 - L * math.sin(a + 0.5))]
        d.polygon(pts, fill=col + (255,))


def glowdot(c, x, y, r, col, a=200):
    k = ('glow', int(r), col, a)
    if k not in _cache:
        im = Image.new('RGBA', (int(r * 4), int(r * 4)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.ellipse((r * 0.5, r * 0.5, r * 3.5, r * 3.5), fill=col + (int(a * 0.4),))
        im = im.filter(ImageFilter.GaussianBlur(r * 0.4)); d = ImageDraw.Draw(im)
        d.ellipse((r * 1.2, r * 1.2, r * 2.8, r * 2.8), fill=col + (255,), outline=WHITE + (255,), width=max(2, int(r * 0.18)))
        _cache[k] = im
    put(c, _cache[k], x, y, anchor=(0.5, 0.5))


# ---------------------------------------------------------------- the look: tilt-shift, a soft light
_yy = np.mgrid[0:H, 0:W][0].astype(np.float32)
TS = Image.fromarray(np.clip((np.maximum(0.22 - _yy / H, 0) / 0.22 * 255 + np.maximum(_yy / H - 0.86, 0) / 0.14 * 255), 0, 255).astype(np.uint8), 'L')
_xx = np.mgrid[0:H, 0:W][1].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.65)) ** 2 + ((_yy - H / 2) / (H * 0.65)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.45, 0, 1) * 110, 0, 255).astype(np.uint8), 'L')


def film_look(im, T):
    rgb = im.convert('RGB')
    blur = rgb.resize((W // 4, H // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(2.2)).resize((W, H), Image.BILINEAR)
    rgb = Image.composite(blur, rgb, TS)
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), (20, 60, 70)), VIG)
    return rgb
