"""Drawing helpers shared by the illustrated course films (from full.py)."""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H, FPS = 1920, 1080, 30
ROOT = Path(__file__).resolve().parent
ART = ROOT / 'art'
FRED = str(ROOT / 'fonts' / 'Fredoka%5Bwdth,wght%5D.ttf')
LOGO = ROOT / 'art' / 'logo.png'
INK, BLUE, YEL, WHITE = (29, 36, 51), (31, 111, 235), (255, 214, 10), (255, 255, 255)
EVENTS = []
# ---------------- easing and drawing helpers ----------------
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def eoc(x): x = clamp(x); return 1 - (1 - x) ** 3
def eio(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def eob(x, s=1.9):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, a, d): return clamp((t - a) / d)


def font(size, weight=700):
    f = ImageFont.truetype(FRED, size)
    f.set_variation_by_axes([weight, 100]); return f


_cache = {}
def art(n, h=None, w=None, trim=True):
    k = (n, h, w)
    if k in _cache: return _cache[k]
    im = Image.open(ART / f'{n}.png').convert('RGBA')
    if trim: im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    if h: im = im.resize((int(w or im.width * h / im.height), h), Image.LANCZOS)
    elif w: im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    _cache[k] = im; return im


def cover(n, scale=1.25):
    k = ('cover', n, scale)
    if k not in _cache:
        im = Image.open(ART / f'{n}.png').convert('RGBA'); f = max(W / im.width, H / im.height) * scale
        _cache[k] = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    return _cache[k]


def put(canvas, im, x, y, alpha=1.0, scale=1.0, anchor=(0.5, 1.0), rot=0.0):
    if alpha <= 0.003: return
    sx, sy = (scale, scale) if not isinstance(scale, tuple) else scale
    if (sx, sy) != (1.0, 1.0):
        im = im.resize((max(1, int(im.width * sx)), max(1, int(im.height * sy))), Image.BICUBIC)
    if rot: im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 0.999:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    canvas.alpha_composite(im, (int(round(x - im.width * anchor[0])), int(round(y - im.height * anchor[1]))))


def pan_bg(canvas, n, t, dx=40, dy=10, scale=1.2, sp=11, base=(0.5, 0.5)):
    big = cover(n, scale)
    bx = (big.width - W) * base[0] + dx * math.sin(t / sp); by = (big.height - H) * base[1] + dy * math.sin(t / (sp * 0.8))
    bx = clamp(bx, 0, big.width - W); by = clamp(by, 0, big.height - H)
    canvas.alpha_composite(big.crop((int(bx), int(by), int(bx) + W, int(by) + H)))


def text_im(text, size, fill=INK, stroke=WHITE, sw=8, weight=700, shadow=True):
    k = ('t', text, size, fill, stroke, sw, weight)
    if k in _cache: return _cache[k]
    f = font(size, weight); d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), text, font=f, stroke_width=sw)
    im = Image.new('RGBA', (r - l + 20, b - t + 24), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    if shadow: dd.text((10 - l + 4, 10 - t + 6), text, font=f, fill=(0, 0, 0, 80), stroke_width=sw, stroke_fill=(0, 0, 0, 80))
    dd.text((10 - l, 10 - t), text, font=f, fill=fill, stroke_width=sw, stroke_fill=stroke)
    _cache[k] = im; return im


def card(lines, pad=(30, 18), fill=WHITE, outline=INK, radius=20, ow=5, gap=6, align='center'):
    """A white sign: lines = [(text, size, weight, colour)]."""
    k = ('card', tuple(lines), pad, fill, radius)
    if k in _cache: return _cache[k]
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    boxes = [d.textbbox((0, 0), tx, font=font(sz, wt)) for tx, sz, wt, c in lines]
    w = max(b[2] - b[0] for b in boxes) + pad[0] * 2; h = sum(b[3] - b[1] for b in boxes) + gap * (len(lines) - 1) + pad[1] * 2
    im = Image.new('RGBA', (w + 14, h + 16), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((8, 11, w + 8, h + 11), radius, fill=(0, 0, 0, 80))
    dd.rounded_rectangle((2, 2, w, h), radius, fill=fill, outline=outline, width=ow)
    y = pad[1] + 2
    for (tx, sz, wt, c), b in zip(lines, boxes):
        x = (w - (b[2] - b[0])) / 2 + 2 - b[0] if align == 'center' else pad[0] - b[0]
        dd.text((x, y - b[1]), tx, font=font(sz, wt), fill=c); y += b[3] - b[1] + gap
    _cache[k] = im; return im


def bubble(text, size=40, tail='left', fill=WHITE):
    k = ('bub', text, size, tail, fill)
    if k in _cache: return _cache[k]
    f = font(size, 600); d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    w, h = r - l + 64, b - t + 44
    im = Image.new('RGBA', (w + 16, h + 50), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    tx = 0.25 * w if tail == 'left' else 0.75 * w
    poly = [(tx - 22, h - 4), (tx + (-30 if tail == 'left' else 30), h + 40), (tx + 22, h - 4)]
    dd.rounded_rectangle((8, 12, w + 8, h + 12), 28, fill=(0, 0, 0, 70))
    dd.polygon(poly, fill=fill, outline=INK, width=5)
    dd.rounded_rectangle((2, 2, w, h), 28, fill=fill, outline=INK, width=5)
    dd.polygon([(tx - 18, h - 6), (tx + (-27 if tail == 'left' else 27), h + 33), (tx + 18, h - 6)], fill=fill)
    dd.text((34 - l, 22 - t), text, font=f, fill=INK)
    _cache[k] = im; return im


def puff(r):
    k = ('puff', r)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (r * 2 + 40, r * 2 + 40), (240, 226, 198, 0)); d = ImageDraw.Draw(im)
    d.ellipse((20, 20, r * 2 + 20, r * 2 + 20), fill=(240, 226, 198, 200))
    d.ellipse((20 + r * 0.3, 20 + r * 0.2, r * 1.6 + 20, r * 1.2 + 20), fill=(252, 244, 228, 150))
    _cache[k] = im.filter(ImageFilter.GaussianBlur(max(3, r // 5))); return _cache[k]


def dust(canvas, t, t0, cx, cy, n=7, spread=160, seed=0, size=1.0, dur=0.7):
    p = (t - t0) / dur
    if not 0 <= p <= 1: return
    rnd = random.Random(seed)
    for k in range(n):
        ang = math.pi * (0.05 + 0.9 * k / max(1, n - 1)); r = int(rnd.choice([18, 26, 34, 44]) * size)
        d = spread * eoc(p) * rnd.uniform(0.6, 1.1)
        put(canvas, puff(r), cx - math.cos(ang) * d, cy - math.sin(ang) * d * 0.35 + 10, alpha=1 - p, scale=1 + p * 0.6, anchor=(0.5, 0.5))


def sparkles(canvas, t, t0, cx, cy, n=10, rad=220, seed=1, dur=1.2, col=(255, 214, 10)):
    p = (t - t0) / dur
    if not 0 <= p <= 1: return
    rnd = random.Random(seed); d = ImageDraw.Draw(canvas)
    for k in range(n):
        a = rnd.uniform(0, 2 * math.pi); r = rad * eoc(p) * rnd.uniform(0.5, 1.1); s = 16 * (1 - p) * rnd.uniform(0.6, 1.3)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        d.polygon([(x, y - s), (x + s * 0.3, y - s * 0.3), (x + s, y), (x + s * 0.3, y + s * 0.3), (x, y + s), (x - s * 0.3, y + s * 0.3), (x - s, y), (x - s * 0.3, y - s * 0.3)], fill=col + (int(255 * (1 - p)),), outline=INK)


def shake(t, t0, amp, dur=0.45):
    p = (t - t0) / dur
    if not 0 <= p <= 1: return 0, 0
    a = amp * (1 - p) ** 2; return a * math.sin(t * 91), a * math.cos(t * 77)


def camera(canvas, zoom=1.0, fx=W / 2, fy=H / 2, sx=0, sy=0):
    if zoom == 1.0 and not sx and not sy: return canvas
    cw, ch = W / zoom, H / zoom
    x0 = fx - cw * fx / W - sx; y0 = fy - ch * fy / H - sy
    return canvas.transform((W, H), Image.EXTENT, (x0, y0, x0 + cw, y0 + ch), Image.BICUBIC)


def ev(t_global, kind, pan=0.0):
    EVENTS.append((round(t_global, 3), kind, pan))


def pop_in(over, im, x, y, t, t0, anchor=(0.5, 0.5), dur=0.38, rot0=4, alpha=1.0, base=1.0):
    p = prog(t, t0, dur)
    if p <= 0: return
    put(over, im, x, y, alpha=min(alpha, p * 2), scale=base * (0.3 + 0.7 * eob(p)), anchor=anchor, rot=rot0 * (1 - p))


def kicker(over, t, t0, text, y=86, colour=BLUE):
    im = text_im(text, 64, colour)
    p = prog(t, t0, 0.4)
    put(over, im, W / 2, y + 30 * (1 - eoc(p)), alpha=p, anchor=(0.5, 0.5))


