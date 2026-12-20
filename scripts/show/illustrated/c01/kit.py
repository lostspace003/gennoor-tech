"""Drawing kit for the illustrated AI Foundations film: claymation. Layers come from the Azure image model (art/); the film runs
'on twos' (12 drawings a second) and every piece boils a little from one drawing to the next, as clay does under the camera.
Every word on screen is set here, in Fredoka, pressed into clay tiles."""
import math, zlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
STOP = 12
WORK = Path('/home/user/work/c01')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

TERRA, BUTTER, SAGE = (200, 104, 74), (246, 214, 120), (142, 178, 132)
SKY, CORAL, CREAM = (126, 178, 222), (236, 128, 120), (250, 240, 220)
INK, BROWN, RED, WHITE = (62, 44, 38), (120, 82, 60), (214, 70, 60), (255, 255, 255)


def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.7):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, a, d): return clamp((t - a) / d)
def lerp(a, b, q): return a + (b - a) * q
def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)
def onTwos(t): return math.floor(t * STOP) / STOP


def jit(key, t, amp=1.0):
    """The boil: a small random offset that changes with every drawing (12 a second)."""
    h = zlib.crc32(f'{key}|{int(t * STOP)}'.encode())
    r = np.random.default_rng(h)
    return r.uniform(-1, 1) * 3 * amp, r.uniform(-1, 1) * 3 * amp, r.uniform(-1, 1) * 0.5 * amp


_cache = {}


def font(size, wght=600):
    k = ('f', size, wght)
    if k not in _cache:
        f = ImageFont.truetype(str(FONTS / 'Fredoka%5Bwdth,wght%5D.ttf'), size)
        try: f.set_variation_by_axes([100, wght])
        except Exception: pass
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


def bg(c, n, fx=0.5, fy=0.5, scale=1.08):
    k = ('bg', n, round(scale, 3))
    if k not in _cache:
        im = Image.open(ART / f'{n}.png').convert('RGBA'); f = max(W / im.width, H / im.height) * scale
        _cache[k] = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    im = _cache[k]
    c.alpha_composite(im, (int(-(im.width - W) * clamp(fx)), int(-(im.height - H) * clamp(fy))))


def put(c, im, x, y, alpha=1.0, scale=1.0, anchor=(0.5, 1.0), rot=0.0, boil=None, t=0.0, amp=1.0):
    if im is None or alpha <= 0.01: return
    if boil is not None:
        dx, dy, dr = jit(boil, t, amp); x += dx; y += dy; rot += dr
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


def soft_shadow(im, blur=14, alpha=95):
    k = ('sh', id(im), blur, alpha)
    if k in _cache: return _cache[k]
    a = im.getchannel('A').point(lambda v: int(v * alpha / 255))
    s = Image.new('RGBA', (im.width + blur * 4, im.height + blur * 4), (40, 26, 20, 0))
    sh = Image.new('RGBA', im.size, (40, 26, 20, 255)); sh.putalpha(a)
    s.alpha_composite(sh, (blur * 2, blur * 2)); s = s.filter(ImageFilter.GaussianBlur(blur)); _cache[k] = s; return s


def figure(c, im, x, y, t, key, alpha=1.0, scale=1.0, squash=0.0, amp=1.0):
    """A clay figure on the set: a soft contact shadow, the boil, and squash and stretch."""
    sy = 1 - squash; sx = 1 + squash * 0.6
    sh = soft_shadow(im)
    put(c, sh, x + 22, y + 26 + sh.height * 0 - 2 * 14, alpha=alpha * 0.8, scale=(sx * scale, sy * scale), anchor=(0.5, 1.0))
    put(c, im, x, y, alpha=alpha, scale=(sx * scale, sy * scale), anchor=(0.5, 1.0), boil=key, t=t, amp=amp)


def text_w(text, f):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); b = d.textbbox((0, 0), text, font=f); return b[2] - b[0], b


_noise = None


def clay_noise(w, h):
    global _noise
    if _noise is None:
        r = np.random.default_rng(4).normal(0, 1, (400, 600)).astype(np.float32)
        _noise = Image.fromarray(np.clip(128 + r * 22, 0, 255).astype(np.uint8), 'L').resize((1800, 1200), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
    return _noise.crop((0, 0, w, h))


def clay_text(text, size=64, col=INK, wght=650):
    """Letters pressed into clay: a darker inner shadow, a soft light edge, a little fingerprint texture."""
    k = ('ct', text, size, col, wght)
    if k in _cache: return _cache[k]
    f = font(size, wght); tw, tb = text_w(text, f)
    w, h = tw + 24, tb[3] - tb[1] + 24
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text((12 - tb[0], 12 - tb[1]), text, font=f, fill=255)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    hi = tuple(min(255, v + 60) for v in col); lo = tuple(max(0, v - 60) for v in col)
    im.paste(Image.new('RGBA', (w, h), lo + (200,)), (0, 0), ImageChops.offset(m, 2, 3))
    im.paste(Image.new('RGBA', (w, h), hi + (170,)), (0, 0), ImageChops.offset(m, -1, -1))
    body = Image.new('RGBA', (w, h), col + (255,))
    tex = clay_noise(w, h)
    body = Image.composite(body, Image.new('RGBA', (w, h), lo + (255,)), tex.point(lambda v: 255 if v > 96 else 200))
    im.paste(body, (0, 0), m)
    _cache[k] = im; return im


def tile(lines, size=56, col=INK, base='tile', width=None, pad=(54, 34), gap=10, tint=None):
    """Words on a clay tile (the model's blank tile, stretched to fit, perhaps tinted)."""
    if isinstance(lines, str): lines = [lines]
    k = ('tile', tuple(lines), size, col, base, width, tint)
    if k in _cache: return _cache[k]
    ims = [clay_text(l, size, col) for l in lines]
    tw = max(i.width for i in ims); th = sum(i.height for i in ims) + gap * (len(ims) - 1)
    w = width or tw + pad[0] * 2; h = th + pad[1] * 2
    t0 = art(base)
    tl = t0.resize((w, h), Image.LANCZOS)
    if tint:
        g = tl.convert('L').point(lambda v: min(255, int(v * 1.08)))
        col_im = Image.merge('RGB', [g.point(lambda v, c=c: int(v * c / 255)) for c in tint]).convert('RGBA'); col_im.putalpha(tl.getchannel('A'))
        tl = col_im
    out = Image.new('RGBA', (w + 40, h + 40), (0, 0, 0, 0))
    out.alpha_composite(soft_shadow(tl, 10, 80).resize((w + 40, h + 40)), (8, 12))
    out.alpha_composite(tl, (20, 20))
    y = 20 + pad[1]
    for i in ims:
        out.alpha_composite(i, (20 + (w - i.width) // 2, y)); y += i.height + gap
    _cache[k] = out; return out


def plop(c, im, x, y, t, t0, dur=0.35, anchor=(0.5, 0.5), key=None, alpha=1.0, rot=0.0):
    """A clay piece pressed down onto the set: it arrives a little flattened and springs back, on twos."""
    if t < t0 or im is None: return
    p = prog(onTwos(t), t0, dur)
    if p <= 0: return
    if p < 0.34: sc = (1.25, 0.6)
    elif p < 0.67: sc = (0.92, 1.1)
    else: sc = (1.0, 1.0)
    put(c, im, x, y, alpha=alpha, scale=sc, anchor=anchor, boil=key or id(im), t=t, rot=rot)


def slide(c, im, x, y, t, t0, dx=0, dy=0, dur=0.5, anchor=(0.5, 0.5), key=None, alpha=1.0):
    if t < t0 or im is None: return
    p = eoc(prog(onTwos(t), t0, dur)); put(c, im, x + dx * (1 - p), y + dy * (1 - p), alpha=alpha, anchor=anchor, boil=key or id(im), t=t)


def cross(c, x, y, r, t, t0, key='x'):
    """A red clay X laid over something."""
    if t < t0: return
    p = prog(onTwos(t), t0, 0.3)
    k = ('cross', r)
    if k not in _cache:
        im = Image.new('RGBA', (r * 2 + 40, r * 2 + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        for a, b in [((20, 20), (r * 2 + 20, r * 2 + 20)), ((r * 2 + 20, 20), (20, r * 2 + 20))]:
            d.line([(a[0] + 5, a[1] + 7), (b[0] + 5, b[1] + 7)], fill=(120, 30, 26, 200), width=int(r * 0.32))
            d.line([a, b], fill=RED + (255,), width=int(r * 0.3))
        im = im.filter(ImageFilter.GaussianBlur(1.2)); _cache[k] = im
    put(c, _cache[k], x, y, scale=0.6 + 0.4 * eob(p), anchor=(0.5, 0.5), boil=key, t=t)


# ---------------------------------------------------------------- the look: warm light, a soft focus at the edges, slight flicker
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.6)) ** 2 + ((_yy - H / 2) / (H * 0.6)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.4, 0, 1) * 130, 0, 255).astype(np.uint8), 'L')
EDGE = Image.fromarray(np.clip((_vig - 0.35) * 400, 0, 255).astype(np.uint8), 'L')


def film_look(im, T):
    rgb = im.convert('RGB')
    blur = rgb.resize((W // 3, H // 3), Image.BILINEAR).filter(ImageFilter.GaussianBlur(2)).resize((W, H), Image.BILINEAR)
    rgb = Image.composite(blur, rgb, EDGE)                        # a little depth of field at the edges
    f = 1 + 0.012 * math.sin(int(T * STOP) * 2.3)                   # the lamps flicker a touch, frame to frame
    rgb = Image.eval(rgb, lambda v: min(255, int(v * f)))
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), (52, 34, 26)), VIG)
    return rgb
