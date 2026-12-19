# Works in /home/user/work/ai500: art/ (the layers), voice/ (ai500-full-sN voices); fonts in /home/user/work/fonts (Playfair Display, Outfit, from google/fonts).
"""Drawing kit for the illustrated AI-500 film: a cut-paper theatre. Layers come from the Azure image model (art/);
every word on screen is set here, in Playfair Display (the playbill) and Outfit (the labels)."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/ai500')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

INDIGO, PLUM, GOLD = (30, 26, 64), (92, 38, 84), (222, 172, 70)
CORAL, MINT, IVORY = (226, 94, 78), (118, 194, 166), (249, 242, 226)
INK, DEEP = (36, 28, 62), (16, 14, 34)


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
        if kind.startswith('serif'):
            f = ImageFont.truetype(str(FONTS / ('PlayfairDisplay-Italic%5Bwght%5D.ttf' if kind.endswith('i') else 'PlayfairDisplay%5Bwght%5D.ttf')), size)
            f.set_variation_by_axes([900 if 'black' in kind else 700])
        else:
            f = ImageFont.truetype(str(FONTS / 'Outfit%5Bwght%5D.ttf'), size)
            f.set_variation_by_axes([{'sans': 500, 'sansb': 650, 'sansx': 800}[kind]])
        _cache[k] = f
    return _cache[k]


def art(n, h=None, w=None, trim=True, flip=False):
    k = ('a', n, h, w, flip)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGBA')
    if trim:
        bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
        if bb: im = im.crop(bb)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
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
    """A background seen through the frame: scaled to cover the frame by `scale`, its view at fractions (fx, fy) of the free room.
    Only one big copy of each picture is kept; each frame crops it and scales the crop down."""
    k = ('bgbase', n)
    if k not in _cache:
        im = Image.open(ART / f'{n}.png').convert('RGBA'); f = max(W / im.width, H / im.height) * 1.45
        _cache[k] = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    big = _cache[k]
    base = max(W / big.width, H / big.height)          # big-pixels per frame-pixel at scale 1 is 1/base
    vw, vh = W / (base * scale), H / (base * scale)       # the view, in big pixels
    bx = clamp(fx) * (big.width - vw); by = clamp(fy) * (big.height - vh)
    canvas.alpha_composite(big.transform((W, H), Image.EXTENT, (bx, by, bx + vw, by + vh), Image.BICUBIC))


def put(canvas, im, x, y, alpha=1.0, scale=1.0, anchor=(0.5, 1.0), rot=0.0):
    if alpha <= 0.003 or im is None: return
    sx, sy = (scale, scale) if not isinstance(scale, tuple) else scale
    if abs(sx - 1) > 1e-3 or abs(sy - 1) > 1e-3:
        im = im.resize((max(1, int(im.width * sx)), max(1, int(im.height * sy))), Image.BICUBIC)
    if rot:
        # rotate about the anchor point, like a paper puppet on its pivot
        ax, ay = im.width * anchor[0], im.height * anchor[1]
        big = max(im.width, im.height) * 2 + 4
        pad = Image.new('RGBA', (big, big), (0, 0, 0, 0))
        pad.alpha_composite(im, (int(big / 2 - ax), int(big / 2 - ay)))
        im = pad.rotate(rot, resample=Image.BICUBIC)
        anchor = (0.5, 0.5)
    if alpha < 0.999:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    canvas.alpha_composite(im, (int(round(x - im.width * anchor[0])), int(round(y - im.height * anchor[1]))))


def shadow_of(im, blur=12, alpha=110, off=(14, 16)):
    k = ('sh', id(im), blur, alpha, off)
    if k in _cache: return _cache[k]
    a = im.getchannel('A').point(lambda v: int(v * alpha / 255))
    s = Image.new('RGBA', (im.width + 2 * blur + abs(off[0]), im.height + 2 * blur + abs(off[1])), DEEP + (0,))
    sh = Image.new('RGBA', im.size, DEEP + (255,)); sh.putalpha(a)
    s.alpha_composite(sh, (blur + max(0, off[0]), blur + max(0, off[1])))
    s = s.filter(ImageFilter.GaussianBlur(blur)); _cache[k] = s; return s


def puppet(c, im, x, y, t=0.0, sway=1.2, f=0.35, ph=0.0, alpha=1.0, scale=1.0, shadow=True, bob=0.0):
    """A cut-out standing on the stage: it sways a little on its foot, with a soft paper shadow behind it."""
    rot = wob(t, sway, f, ph)
    yy = y - abs(wob(t, bob, f * 2, ph))
    if shadow:
        sh = shadow_of(im)
        put(c, sh, x + 18, yy + 4 + 12 * scale, alpha=alpha * 0.9, scale=scale, anchor=(0.5, 1.0), rot=rot * 0.8)
    put(c, im, x, yy, alpha=alpha, scale=scale, anchor=(0.5, 1.0), rot=rot)


def text_w(text, f):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); b = d.textbbox((0, 0), text, font=f); return b[2] - b[0], b


def _paper_noise(w, h, seed=1):
    k = ('pn', w, h, seed)
    if k not in _cache:
        r = np.random.default_rng(seed).normal(0, 1, (h // 2 + 1, w // 2 + 1)).astype(np.float32)
        g = Image.fromarray(np.clip(128 + r * 10, 0, 255).astype(np.uint8), 'L').resize((w, h), Image.BILINEAR)
        _cache[k] = g
    return _cache[k]


def card(title, sub=None, kicker=None, size=76, subsize=36, fill=IVORY, ink=INK, accent=PLUM, rule=GOLD, pad=(56, 30), width=None, kind='serif'):
    """A playbill card: ivory paper, a double gold rule, a serif title, an optional small kicker above and a line below."""
    k = ('card', title, sub, kicker, size, subsize, fill, ink, accent, width, kind)
    if k in _cache: return _cache[k]
    ft, fs, fk = font(kind, size), font('sansb', subsize), font('sansx', int(subsize * 0.72))
    tw, tb = text_w(title, ft)
    sw, sb = text_w(sub, fs) if sub else (0, (0, 0, 0, 0))
    kw, kb = text_w(kicker, fk) if kicker else (0, (0, 0, 0, 0))
    th = tb[3] - tb[1]
    w = width or max(tw, sw, kw + 30) + pad[0] * 2
    kh = (kb[3] - kb[1]) + 22 if kicker else 0
    h = kh + th + ((sb[3] - sb[1]) + 22 if sub else 0) + pad[1] * 2 + 8
    im = Image.new('RGBA', (w + 30, h + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle((14, 18, w + 14, h + 18), fill=DEEP + (120,))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
    body = Image.new('RGBA', (w, h), fill + (255,))
    n = _paper_noise(w, h)
    body = Image.composite(body, Image.new('RGBA', (w, h), tuple(max(0, v - 14) for v in fill) + (255,)), n.point(lambda v: 255 if v > 112 else 205))
    im.alpha_composite(body, (2, 2))
    d.rectangle((14, 14, w - 10, h - 10), outline=rule, width=4)
    d.rectangle((24, 24, w - 20, h - 20), outline=rule + (150,), width=2)
    y0 = pad[1] + 6
    if kicker:
        d.text(((w - kw) / 2 + 2 - kb[0], y0 - kb[1]), kicker, font=fk, fill=accent)
        y0 += kh
    d.text(((w - tw) / 2 + 2 - tb[0], y0 - tb[1]), title, font=ft, fill=ink)
    if sub:
        d.text(((w - sw) / 2 + 2 - sb[0], y0 + th + 22 - sb[1]), sub, font=fs, fill=accent)
    _cache[k] = im; return im


def tag(text, size=40, fill=IVORY, ink=INK, edge=GOLD, pad=(26, 12), kind='sansb'):
    """A small ivory paper label with a gold edge."""
    k = ('tag', text, size, fill, ink, edge, kind)
    if k in _cache: return _cache[k]
    f = font(kind, size); tw, tb = text_w(text, f)
    w, h = tw + pad[0] * 2, (tb[3] - tb[1]) + pad[1] * 2 + 6
    im = Image.new('RGBA', (w + 22, h + 24), (0, 0, 0, 0))
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((10, 14, w + 10, h + 14), 10, fill=DEEP + (110,))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((2, 2, w, h), 10, fill=fill, outline=edge, width=4 if edge else 0)
    d.text((pad[0] + 2 - tb[0], pad[1] + 5 - tb[1]), text, font=f, fill=ink)
    _cache[k] = im; return im


def words(text, size=60, ink=IVORY, kind='serif', stroke=0, sfill=DEEP, shadow=True):
    k = ('w', text, size, ink, kind, stroke, shadow)
    if k in _cache: return _cache[k]
    f = font(kind, size); tw, tb = text_w(text, f)
    im = Image.new('RGBA', (tw + 60 + stroke * 2, tb[3] - tb[1] + 60 + stroke * 2), (0, 0, 0, 0))
    if shadow:
        sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((30 + stroke - tb[0] + 5, 30 + stroke - tb[1] + 7), text, font=f, fill=DEEP + (170,), stroke_width=stroke, stroke_fill=DEEP)
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(5)))
    ImageDraw.Draw(im).text((30 + stroke - tb[0], 30 + stroke - tb[1]), text, font=f, fill=ink, stroke_width=stroke, stroke_fill=sfill)
    _cache[k] = im; return im


def pop_in(c, im, x, y, t, t0, dur=0.45, anchor=(0.5, 0.5), alpha=1.0, rot0=-6, scale=1.0):
    if t < t0 or im is None: return
    p = prog(t, t0, dur)
    put(c, im, x, y, alpha=alpha * clamp(p * 3), scale=scale * (0.35 + 0.65 * eob(p)), anchor=anchor, rot=rot0 * (1 - eoc(p)))


def flip_in(c, im, x, y, t, t0, dur=0.55, anchor=(0.5, 0.5), alpha=1.0):
    """A paper card that flips up into place (it turns on its horizontal axis)."""
    if t < t0 or im is None: return
    p = eob(prog(t, t0, dur), 1.3)
    sy = max(0.02, abs(math.cos((1 - clamp(p)) * math.pi / 2)) * (p if p < 1 else 1))
    put(c, im, x, y, alpha=alpha * clamp(prog(t, t0, dur) * 3), scale=(1.0, max(0.02, min(1.15, p))), anchor=anchor)


def slide_in(c, im, x, y, t, t0, dx=0, dy=0, dur=0.6, anchor=(0.5, 0.5), alpha=1.0):
    if t < t0 or im is None: return
    p = eoc(prog(t, t0, dur)); put(c, im, x + dx * (1 - p), y + dy * (1 - p), alpha=alpha * clamp(p * 1.6), anchor=anchor)


def camera(c, zoom=1.0, fx=W / 2, fy=H / 2):
    if abs(zoom - 1) < 1e-4: return c
    w, h = W / zoom, H / zoom
    x0 = clamp(fx - w / 2, 0, W - w); y0 = clamp(fy - h / 2, 0, H - h)
    return c.transform((W, H), Image.EXTENT, (x0, y0, x0 + w, y0 + h), Image.BICUBIC)


def spotlight(c, x, y, rx, ry, dark=0.55, soft=0.35):
    """Theatre lighting: everything outside an oval pool goes darker."""
    k = ('spot', int(rx), int(ry), round(dark, 2), soft)
    if k not in _cache:
        yy, xx = np.mgrid[0:H * 2:4, 0:W * 2:4].astype(np.float32)
        r = np.sqrt(((xx - W) / rx) ** 2 + ((yy - H) / ry) ** 2)
        a = np.clip((r - 1 + soft) / soft, 0, 1) * dark * 255
        _cache[k] = Image.fromarray(a.astype(np.uint8), 'L').resize((W * 2, H * 2), Image.BILINEAR)
    m = _cache[k].crop((int(W - x), int(H - y), int(W - x) + W, int(H - y) + H))
    shade = Image.new('RGBA', (W, H), DEEP + (255,)); shade.putalpha(m)
    c.alpha_composite(shade)


def glow(c, x, y, r, col=GOLD, a=110):
    a = int(round(a / 10) * 10)
    if a <= 0: return
    k = ('glow', int(r), col, a)
    if k not in _cache:
        im = Image.new('RGBA', (int(r * 2.4), int(r * 2.4)), (0, 0, 0, 0))
        ImageDraw.Draw(im).ellipse((r * 0.2, r * 0.2, r * 2.2, r * 2.2), fill=col + (a,))
        _cache[k] = im.filter(ImageFilter.GaussianBlur(r * 0.35))
    put(c, _cache[k], x, y, anchor=(0.5, 0.5))


# --------- the film look: paper fibres, warm stage light, a soft vignette ---------
_rng = np.random.default_rng(9)
_GRAINS = []
for _i in range(4):
    g = _rng.normal(0, 1, (H // 3, W // 3)).astype(np.float32)
    g = np.clip(128 + g * 8, 0, 255).astype(np.uint8)
    _GRAINS.append(Image.fromarray(g, 'L').resize((W, H), Image.BILINEAR))
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.6)) ** 2 + ((_yy - H / 2) / (H * 0.6)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.38, 0, 1) * 170, 0, 255).astype(np.uint8), 'L')


def film_look(im, T):
    rgb = im.convert('RGB')
    g = _GRAINS[int(T * 8) % len(_GRAINS)]
    rgb = ImageChops.overlay(rgb, Image.merge('RGB', (g, g, g)))
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), DEEP), VIG)
    return rgb
