"""Drawing kit for the illustrated AI Agents That Run a Business film: film noir. Layers come from the Azure image model (art/);
words are set here: typewritten case cards on manila paper, silent-film title cards, red rubber stamps. Iris transitions,
rain, the light through the blinds, and film grain."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/agentops')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

INK, PAPER, MANILA, RED = (14, 14, 16), (236, 232, 222), (222, 204, 160), (196, 28, 36)
GREY, WHITE = (120, 120, 124), (250, 250, 248)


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
        if kind == 'type': f = ImageFont.truetype(str(FONTS / 'SpecialElite-Regular.ttf'), size)
        else:
            f = ImageFont.truetype(str(FONTS / 'Oswald%5Bwght%5D.ttf'), size); f.set_variation_by_axes([700 if kind == 'head' else 500])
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


def _paper(w, h, base, seed=1):
    r = np.random.default_rng(seed)
    g = Image.fromarray(np.clip(128 + r.normal(0, 1, (h // 2 + 1, w // 2 + 1)) * 10, 0, 255).astype(np.uint8), 'L').resize((w, h), Image.BILINEAR)
    return ImageChops.overlay(Image.new('RGB', (w, h), base), Image.merge('RGB', (g, g, g))).convert('RGBA')


def casefile(lines, size=40, width=None, pad=(40, 30), gap=12, tilt=0.0, clip=True):
    """A typed note on manila card, with a paper clip and a soft shadow. lines: str or [(text, size, colour)]."""
    if isinstance(lines, str): lines = [lines]
    lines = [(l, size, INK) if isinstance(l, str) else l for l in lines]
    k = ('case', tuple(lines), width, tilt, clip)
    if k in _cache: return _cache[k]
    ms = [(text_w(tx, font('type', sz)), tx, sz, col) for tx, sz, col in lines]
    tw = max(m[0][0] for m in ms); th = sum(m[0][1][3] - m[0][1][1] for m in ms) + gap * (len(ms) - 1)
    w = width or tw + pad[0] * 2; h = th + pad[1] * 2
    im = Image.new('RGBA', (w + 40, h + 60), (0, 0, 0, 0))
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle((24, 44, w + 26, h + 46), fill=(0, 0, 0, 150))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)))
    im.alpha_composite(_paper(w, h, MANILA, len(lines[0][0])), (16, 30))
    d = ImageDraw.Draw(im)
    y = 30 + pad[1]
    for (tw_, b), tx, sz, col in ms:
        d.text((16 + pad[0] - b[0], y - b[1]), tx, font=font('type', sz), fill=col); y += b[3] - b[1] + gap
    if clip:
        d.rounded_rectangle((44, 8, 70, 70), 12, outline=(150, 150, 156), width=5)
        d.rounded_rectangle((50, 20, 64, 60), 7, outline=(190, 190, 196), width=3)
    if abs(tilt) > 0.05: im = im.rotate(tilt, resample=Image.BICUBIC, expand=True)
    _cache[k] = im; return im


def title_card(lines, pad=(80, 50), gap=14, width=None):
    """A silent-film title card: black, a thin white double border, white condensed type."""
    lines = [(l, 70, WHITE) if isinstance(l, str) else l for l in lines]
    k = ('tc', tuple(lines), width)
    if k in _cache: return _cache[k]
    ms = [(text_w(tx, font('head', sz)), tx, sz, col) for tx, sz, col in lines]
    tw = max(m[0][0] for m in ms); th = sum(m[0][1][3] - m[0][1][1] for m in ms) + gap * (len(ms) - 1)
    w = width or tw + pad[0] * 2; h = th + pad[1] * 2
    im = Image.new('RGBA', (w, h), INK + (240,)); d = ImageDraw.Draw(im)
    d.rectangle((10, 10, w - 11, h - 11), outline=WHITE, width=3); d.rectangle((20, 20, w - 21, h - 21), outline=GREY, width=1)
    y = pad[1]
    for (tw_, b), tx, sz, col in ms:
        d.text(((w - tw_) / 2 - b[0], y - b[1]), tx, font=font('head', sz), fill=col); y += b[3] - b[1] + gap
    _cache[k] = im; return im


def stamp(text, size=80, rot=-8, col=RED):
    """A rubber stamp: a bold box, slightly patchy ink, at an angle."""
    k = ('stamp', text, size, rot, col)
    if k in _cache: return _cache[k]
    f = font('head', size); tw, tb = text_w(text, f)
    w, h = tw + 60, tb[3] - tb[1] + 50
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
    d.rectangle((4, 4, w - 5, h - 5), outline=255, width=8)
    d.text((30 - tb[0], 25 - tb[1]), text, font=f, fill=255)
    r = np.random.default_rng(len(text))
    holes = Image.fromarray((r.random((h, w)) > 0.18).astype(np.uint8) * 255, 'L').filter(ImageFilter.GaussianBlur(0.8)).point(lambda v: 255 if v > 120 else 0)
    m = ImageChops.multiply(m, holes)
    im = Image.new('RGBA', (w, h), col + (255,)); im.putalpha(m.point(lambda v: int(v * 0.9)))
    im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    _cache[k] = im; return im


def drop_in(c, im, x, y, t, t0, dur=0.35, anchor=(0.5, 0.5), alpha=1.0):
    """Slapped down on the desk: a quick drop with a small overshoot."""
    if t < t0 or im is None: return
    p = prog(t, t0, dur)
    put(c, im, x, y - 50 * (1 - eoc(p)), alpha=alpha * clamp(p * 3), scale=1.06 - 0.06 * eob(p), anchor=anchor)


def slam(c, im, x, y, t, t0, anchor=(0.5, 0.5)):
    """A stamp hitting paper: big, then down hard."""
    if t < t0 or im is None: return
    p = prog(t, t0, 0.18)
    put(c, im, x, y, alpha=clamp(p * 2), scale=lerp(1.8, 1.0, eoc(p)), anchor=anchor)


def note(c, lines, x, y, t, t0, size=38, t1=None, **kw):
    if t < t0 or (t1 is not None and t >= t1 + 0.3): return
    a = 1 - (prog(t, t1, 0.3) if t1 is not None else 0)
    drop_in(c, casefile(lines, size, **kw), x, y, t, t0, alpha=a)


def blinds(c, t, strength=0.35, angle=-0.35):
    """The light through venetian blinds: soft dark stripes that drift slowly."""
    k = ('blinds', round(strength, 2))
    if k not in _cache:
        im = Image.new('L', (W * 2, H * 2), 0); d = ImageDraw.Draw(im)
        for i in range(-40, 80):
            y = i * 70; d.rectangle((0, y, W * 2, y + 34), fill=int(255 * strength))
        im = im.rotate(math.degrees(angle), resample=Image.BICUBIC).filter(ImageFilter.GaussianBlur(10))
        _cache[k] = im
    m = _cache[k]; off = int(wob(t, 40, 0.05)) + 200
    shade = Image.new('RGBA', (W, H), INK + (255,)); shade.putalpha(m.crop((300, off, 300 + W, off + H)))
    c.alpha_composite(shade)


def rain(c, t, n=180, a=90):
    d = ImageDraw.Draw(c); r = np.random.default_rng(int(t * 24))
    for i in range(n):
        x = r.uniform(0, W); y = r.uniform(0, H); L = r.uniform(30, 70)
        d.line([(x, y), (x - L * 0.25, y + L)], fill=(220, 224, 230, int(a * r.uniform(0.4, 1))), width=2)


def iris(im, q, cx=W / 2, cy=H / 2):
    """The old film iris: q=0 fully open, q=1 closed to black."""
    if q <= 0: return im
    R = math.hypot(W, H) * 0.6 * (1 - q)
    m = Image.new('L', (W, H), 255); ImageDraw.Draw(m).ellipse((cx - R, cy - R, cx + R, cy + R), fill=0)
    out = im.copy(); blk = Image.new('RGBA', (W, H), INK + (255,)); blk.putalpha(m); out.alpha_composite(blk)
    return out


_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.58)) ** 2 + ((_yy - H / 2) / (H * 0.58)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.3, 0, 1) * 210, 0, 255).astype(np.uint8), 'L')
_rng = np.random.default_rng(4)
GRAIN = [Image.fromarray(np.clip(128 + _rng.normal(0, 1, (H // 2, W // 2)) * 12, 0, 255).astype(np.uint8), 'L').resize((W, H)) for _ in range(4)]


def film_look(im, T):
    rgb = im.convert('RGB')
    g = GRAIN[int(T * 24) % 4]
    rgb = ImageChops.overlay(rgb, Image.merge('RGB', (g, g, g)))
    f = 1 + 0.025 * math.sin(int(T * 24) * 1.7)                 # projector flicker
    rgb = Image.eval(rgb, lambda v: min(255, int(v * f)))
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), INK), VIG)
    # an occasional scratch
    if int(T * 24) % 37 == 0:
        x = int((T * 997) % W); ImageDraw.Draw(rgb).line([(x, 0), (x + 4, H)], fill=(200, 200, 200), width=1)
    return rgb
