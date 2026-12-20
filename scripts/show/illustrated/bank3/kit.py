"""Drawing kit for the animated version of the Bank Watch film: original cartoon characters, bouncy motion on the beat, bubble text.
Pictures come from the Azure image model (art/); here: the folio (ivory margin, vermilion and gold border), gold cartouches
with a few words, page turns, lamp glow, stars, gold dust and the pigment texture of painted paper."""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work/bank3')
ART = WORK / 'art'
FONTS = Path('/home/user/work/fonts')
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')

NAVY, BLUE, SKY, RED, AMBER, MINT = (10, 28, 64), (0, 110, 190), (90, 180, 240), (214, 40, 40), (245, 170, 40), (60, 200, 150)
WHITE, INK, GREY, PAPER = (255, 255, 255), (18, 24, 38), (110, 120, 135), (244, 247, 251)
BOM_LOGO = WORK / 'bom_logo.png'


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
    """Rounded cartoon lettering (Baloo 2, which has the rupee sign); 'head' and 'semi' stay condensed news capitals for the straps."""
    k = ('f', kind, size)
    if k not in _cache:
        if kind in ('head', 'semi'): f = ImageFont.truetype(str(FONTS / ('BarlowCondensed-Bold.ttf' if kind == 'head' else 'BarlowCondensed-SemiBold.ttf')), size)
        else:
            f = ImageFont.truetype(str(FONTS / 'Baloo2.ttf'), size); f.set_variation_by_axes([800 if kind in ('bold', 'fun') else 600])
        _cache[k] = f
    return _cache[k]


def fnt(text, kind, size):
    if kind in ('head', 'semi') and '\u20b9' in text: kind = 'bold'; size = int(size * 0.92)
    return font(kind, size)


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


def text_w(text, f):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); b = d.textbbox((0, 0), text, font=f); return b[2] - b[0], b


def shadow_box(w, h, r, fill, sh=110, blur=12):
    im = Image.new('RGBA', (w + 60, h + 60), (0, 0, 0, 0))
    s = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(s).rounded_rectangle((30, 38, 30 + w, 38 + h), r, fill=(0, 0, 0, sh))
    im.alpha_composite(s.filter(ImageFilter.GaussianBlur(blur)))
    ImageDraw.Draw(im).rounded_rectangle((30, 30, 30 + w, 30 + h), r, fill=fill)
    return im


def card(lines, size=60, pad=(46, 26), gap=10, stripe=BLUE, width=None, fill=WHITE):
    """A news fact card: white, a coloured stripe on the left, big figure then a caption. lines: str or [(text, size, colour, kind)]."""
    if isinstance(lines, str): lines = [lines]
    lines = [(l, size, INK, 'bold') if isinstance(l, str) else (tuple(l) + ('bold',))[:4] for l in lines]
    k = ('card', tuple(lines), stripe, width, fill)
    if k in _cache: return _cache[k]
    ms = [(text_w(tx, fnt(tx, kd, sz)), tx, sz, col, kd) for tx, sz, col, kd in lines]
    tw = max(m[0][0] for m in ms); th = sum(m[0][1][3] - m[0][1][1] for m in ms) + gap * (len(ms) - 1)
    w = width or tw + pad[0] * 2 + 14; h = th + pad[1] * 2
    im = shadow_box(w, h, 14, fill)
    d = ImageDraw.Draw(im); d.rounded_rectangle((30, 30, 44, 30 + h), 7, fill=stripe); d.rectangle((38, 30, 44, 30 + h), fill=stripe)
    y = 30 + pad[1]
    for (tw_, b), tx, sz, col, kd in ms:
        d.text((30 + 14 + pad[0] - b[0], y - b[1]), tx, font=fnt(tx, kd, sz), fill=col); y += b[3] - b[1] + gap
    _cache[k] = im; return im


def pill(text, size=40, fill=NAVY, ink=WHITE, kind='semi', pad=(30, 14)):
    k = ('pill', text, size, fill, ink, kind)
    if k in _cache: return _cache[k]
    f = fnt(text, kind, size); tw, b = text_w(text, f); w, h = tw + pad[0] * 2, b[3] - b[1] + pad[1] * 2
    im = shadow_box(w, h, h // 2, fill, 80, 8); d = ImageDraw.Draw(im)
    d.text((30 + pad[0] - b[0], 30 + pad[1] - b[1]), text, font=f, fill=ink)
    _cache[k] = im; return im


def tick(size=60, col=MINT):
    im = Image.new('RGBA', (size * 2, size * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((4, 4, size * 2 - 4, size * 2 - 4), fill=col + (255,), outline=WHITE + (255,), width=6)
    d.line([(size * 0.55, size * 1.05), (size * 0.88, size * 1.38), (size * 1.48, size * 0.7)], fill=WHITE, width=int(size * 0.2), joint='curve')
    return im.resize((size, size), Image.LANCZOS)


def mark(size=60, col=RED, sym='?'):
    k = ('mark', size, col, sym)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (size * 2, size * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((4, 4, size * 2 - 4, size * 2 - 4), fill=col + (255,), outline=WHITE + (255,), width=6)
    f = font('head', int(size * 1.5)); tw, b = text_w(sym, f)
    d.text((size - tw / 2 - b[0], size - (b[3] - b[1]) / 2 - b[1]), sym, font=f, fill=WHITE)
    _cache[k] = im.resize((size, size), Image.LANCZOS); return _cache[k]


def flag(size=90, col=RED):
    im = Image.new('RGBA', (size, int(size * 1.6)), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((6, 4, 12, size * 1.6), fill=WHITE); d.polygon([(12, 10), (size - 4, 30), (12, 54)], fill=col)
    return im


def pop(c, im, x, y, t, t0, dur=0.4, anchor=(0.5, 0.5), alpha=1.0, t1=None, slide=0):
    """Slides in (from the right by slide px) or scales in; fades out at t1."""
    if t < t0 or im is None: return
    if t1 is not None and t > t1 + 0.35: return
    a = alpha * clamp((t - t0) / 0.15) * (1 - (prog(t, t1, 0.35) if t1 is not None else 0))
    p = prog(t, t0, dur)
    if slide: put(c, im, x + slide * (1 - eoc(p)), y, alpha=a, anchor=anchor)
    else: put(c, im, x, y, alpha=a, scale=lerp(0.85, 1.0, eob(p)), anchor=anchor)


def fact(c, lines, x, y, t, t0, t1=None, size=60, **kw):
    pop(c, card(lines, size, **kw), x, y, t, t0, t1=t1, slide=160)


def tag(c, text, x, y, t, t0, t1=None, size=40, **kw):
    pop(c, pill(text, size, **kw), x, y, t, t0, t1=t1)


def glow(c, x, y, r, col=SKY, a=120):
    k = ('glow', r, col, a)
    if k not in _cache:
        im = Image.new('RGBA', (r * 2, r * 2), (0, 0, 0, 0)); ImageDraw.Draw(im).ellipse((r * 0.3, r * 0.3, r * 1.7, r * 1.7), fill=col + (a,))
        _cache[k] = im.filter(ImageFilter.GaussianBlur(r * 0.35))
    c.alpha_composite(_cache[k], (int(x - r), int(y - r)))


def shade(c, a, col=(6, 14, 34)):
    if a > 0: c.alpha_composite(Image.new('RGBA', (W, H), col + (int(a),)))


def bgmap(n, fx, fy, scale, u, v):
    big = _cache[('bgbase', n)]
    base = max(W / big.width, H / big.height)
    vw, vh = W / (base * scale), H / (base * scale)
    bx = clamp(fx) * (big.width - vw); by = clamp(fy) * (big.height - vh)
    return (u * big.width - bx) * W / vw, (v * big.height - by) * H / vh


def logo_card(h=120, pad=14):
    """The bank's own logo (from Wikimedia Commons) on a white card, as a news channel shows the company it reports on."""
    k = ('bom', h, pad)
    if k not in _cache:
        lg = Image.open(BOM_LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * h / lg.height), h), Image.LANCZOS)
        im = shadow_box(lg.width + pad * 2, h + pad * 2, 10, WHITE, 90, 8); im.alpha_composite(lg, (30 + pad, 30 + pad))
        _cache[k] = im
    return _cache[k]


def our_logo(h=50):
    k = ('ours', h)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); bb = lg.getchannel('A').getbbox(); lg = lg.crop(bb)
        lg = lg.resize((int(lg.width * h / lg.height), h), Image.LANCZOS)
        im = shadow_box(lg.width + 44, h + 24, (h + 24) // 2, WHITE + (238,), 70, 8); im.alpha_composite(lg, (52, 42))
        _cache[k] = im
    return _cache[k]


def lower_third(c, t, t0, tagtext, headline, tagcol=RED, show_logo=False, t1=None):
    """The news strap: a coloured tag above a navy bar with the headline; the bank's logo beside it when the story is about the bank."""
    if t < t0 or (t1 is not None and t > t1 + 0.4): return
    q = eoc(prog(t, t0, 0.5)) * (1 - (eio(prog(t, t1, 0.4)) if t1 is not None else 0))
    lc = logo_card(84, 10) if show_logo else None
    x0 = 70 if not show_logo else 40 + lc.width - 50
    y0 = 842
    f = fnt(headline, 'head', 64); tw, b = text_w(headline, f)
    bw = int((tw + 70) * q)
    if bw < 4: return
    layer = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(layer)
    d.rectangle((x0, y0 + 48, x0 + bw, y0 + 138), fill=NAVY + (238,))
    d.rectangle((x0, y0 + 136, x0 + bw, y0 + 142), fill=tagcol)
    lay2 = Image.new('RGBA', (bw, 90)); ImageDraw.Draw(lay2).text((35 - b[0], 45 - (b[3] - b[1]) / 2 - b[1]), headline, font=f, fill=WHITE)
    layer.alpha_composite(lay2, (x0, y0 + 48))
    ft = font('head', 34); ttw, tb = text_w(tagtext, ft)
    d.rectangle((x0, y0, x0 + ttw + 34, y0 + 48), fill=tagcol); d.text((x0 + 17 - tb[0], y0 + 24 - (tb[3] - tb[1]) / 2 - tb[1]), tagtext, font=ft, fill=WHITE)
    c.alpha_composite(layer)
    if show_logo: put(c, lc, 10 - 300 * (1 - q), y0 + 96, anchor=(0, 0.5), alpha=q)


def ticker(c, t, text, a=1.0):
    k = ('tick', text)
    if k not in _cache:
        f = font('bold', 30); tw, b = text_w(text + '      \u2022      ', f)
        im = Image.new('RGBA', (tw, 50), (0, 0, 0, 0)); ImageDraw.Draw(im).text((0 - b[0], 25 - (b[3] - b[1]) / 2 - b[1]), text + '      \u2022      ', font=f, fill=WHITE)
        _cache[k] = im
    im = _cache[k]; y = H - 56
    band = Image.new('RGBA', (W, 56), (8, 12, 22, int(225 * a))); c.alpha_composite(band, (0, y))
    off = -(t * 110) % im.width
    x = off - im.width
    while x < W:
        put(c, im, x, y + 3, alpha=a, anchor=(0, 0)); x += im.width
    lab = pill('LATEST', 26, RED, WHITE, 'head', (16, 6)); put(c, lab, 0, y - 2, alpha=a, anchor=(0, 0))


_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
_vig = ((_xx - W / 2) / (W * 0.62)) ** 2 + ((_yy - H / 2) / (H * 0.62)) ** 2
VIG = Image.fromarray(np.clip(255 - np.clip(_vig - 0.4, 0, 1) * 110, 0, 255).astype(np.uint8), 'L')


def finish(im, T, logo=True):
    rgb = im.convert('RGB')
    rgb = Image.composite(rgb, Image.new('RGB', (W, H), (4, 8, 20)), VIG).convert('RGBA')
    if logo: rgb.alpha_composite(our_logo(56), (10, 4))
    return rgb.convert('RGB')


def wipe(a, b, q):
    """A news wipe: a navy panel with a red edge sweeps across on a slant, carrying the next scene in behind it."""
    if q <= 0: return a
    if q >= 1: return b
    e = eio(q); X = lerp(-500, W + 500, e); slant = 300
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([(0, 0), (X, 0), (X - slant, H), (0, H)], fill=255)
    out = Image.composite(b, a, m).convert('RGBA')
    d = ImageDraw.Draw(out)
    d.polygon([(X, 0), (X + 160, 0), (X + 160 - slant, H), (X - slant, H)], fill=NAVY)
    d.polygon([(X + 160, 0), (X + 190, 0), (X + 190 - slant, H), (X + 160 - slant, H)], fill=RED)
    return out.convert('RGB')


YEL, CORAL, PURP = (255, 205, 40), (255, 110, 90), (130, 80, 220)
BPM = 112
BEAT = 60 / BPM


def pulse(T, sharp=0.12):
    """1 on each beat, decaying fast: what everything bounces to."""
    return math.exp(-((T % BEAT) / sharp))


def bubble(text, size=70, fill=WHITE, ink=NAVY, edge=NAVY, sub=None, subsize=None):
    """Cartoon bubble text: a fat rounded box with a thick outline and a hard drop shadow."""
    k = ('bub', text, size, fill, ink, edge, sub, subsize)
    if k in _cache: return _cache[k]
    f = font('fun', size); tw, b = text_w(text, f)
    sw, sb, sf = 0, None, None
    if sub:
        sf = font('body', subsize or int(size * 0.45)); sw, sb = text_w(sub, sf)
    w = max(tw, sw) + size; th = b[3] - b[1]; sh = (sb[3] - sb[1] + 10) if sub else 0
    h = th + sh + int(size * 0.55)
    S = 2; im = Image.new('RGBA', ((w + 40) * S, (h + 40) * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = min(h, 60) * S
    d.rounded_rectangle((20 * S + 10 * S, 20 * S + 12 * S, (20 + w) * S + 10 * S, (20 + h) * S + 12 * S), r, fill=(0, 0, 0, 90))
    d.rounded_rectangle((20 * S, 20 * S, (20 + w) * S, (20 + h) * S), r, fill=fill, outline=edge, width=7 * S)
    im = im.resize((w + 40, h + 40), Image.LANCZOS); d = ImageDraw.Draw(im)
    y = 20 + int(size * 0.27)
    d.text((20 + (w - tw) / 2 - b[0], y - b[1]), text, font=f, fill=ink)
    if sub: d.text((20 + (w - sw) / 2 - sb[0], y + th + 8 - sb[1]), sub, font=sf, fill=GREY)
    _cache[k] = im; return im


def boing(c, im, x, y, t, t0, T=None, t1=None, anchor=(0.5, 0.5), beat=True):
    """Elastic pop-in (overshoot and wobble), then a small bounce on every beat; shrinks away at t1."""
    if t < t0 or im is None: return
    if t1 is not None and t > t1 + 0.3: return
    p = prog(t, t0, 0.6)
    s = 1 + math.sin(p * math.pi * 3) * (1 - p) * 0.35 if p < 1 else 1.0
    s *= lerp(0.2, 1.0, eoc(min(1, p * 2.2)))
    if t1 is not None and t > t1: s *= 1 - eio(prog(t, t1, 0.3))
    if beat and T is not None and p >= 1: s *= 1 + 0.03 * pulse(T)
    put(c, im, x, y, scale=s, anchor=anchor)


def say(c, text, x, y, t, t0, t1=None, size=70, T=None, **kw):
    boing(c, bubble(text, size, **kw), x, y, t, t0, T, t1)


def char(c, name, x, y, h, T, t=0.0, squash=True, alpha=1.0, flip=False, rot=0.0):
    """A character standing on the floor, squashing and stretching on the beat."""
    im = art(name, h, flip=flip)
    q = pulse(T, 0.16) if squash else 0
    put(c, im, x, y, alpha=alpha, scale=(1 + 0.035 * q, 1 - 0.05 * q), rot=rot)


def hop_in(c, name, x, y, h, t, t0, T, frm=-1, alpha=1.0, flip=False):
    """Jumps in from the side in an arc and lands with a squash."""
    if t < t0: return
    p = prog(t, t0, 0.7)
    if p < 1:
        xx = lerp(x + frm * 700, x, eoc(p)); yy = y - math.sin(p * math.pi) * 260
        put(c, art(name, h, flip=flip), xx, yy, alpha=alpha, scale=(0.92, 1.1))
    else:
        land = prog(t, t0 + 0.7, 0.25)
        sq = math.sin(land * math.pi) * 0.12 if land < 1 else 0
        char(c, name, x, y, h, T, alpha=alpha, flip=flip) if land >= 1 else put(c, art(name, h, flip=flip), x, y, alpha=alpha, scale=(1 + sq, 1 - sq))


def burst(c, x, y, r, t, t0, col=YEL, edge=CORAL, n=14):
    """A comic burst star that pops and fades, for the big hits."""
    if t < t0 or t > t0 + 0.9: return
    p = prog(t, t0, 0.9); rr = r * eob(min(1, p * 3)) * (1 + 0.1 * p)
    pts = []
    for i in range(n * 2):
        a = i * math.pi / n + p * 0.6; R = rr if i % 2 == 0 else rr * 0.6
        pts.append((x + math.cos(a) * R, y + math.sin(a) * R))
    lay = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(lay)
    d.polygon(pts, fill=col + (int(255 * (1 - p)),), outline=edge + (int(255 * (1 - p)),), width=8)
    c.alpha_composite(lay)


def speedlines(c, t, x, y, a=120, n=40):
    d = ImageDraw.Draw(c); r = np.random.default_rng(int(t * 12))
    for i in range(n):
        ang = r.uniform(0, 2 * math.pi); r0 = r.uniform(380, 600); r1 = r0 + r.uniform(150, 400)
        d.line([(x + math.cos(ang) * r0, y + math.sin(ang) * r0), (x + math.cos(ang) * r1, y + math.sin(ang) * r1)], fill=(255, 255, 255, a), width=4)


def confetti(c, t, t0, n=120):
    if t < t0: return
    r = np.random.default_rng(9); d = ImageDraw.Draw(c); cols = [YEL, CORAL, SKY, MINT, PURP, WHITE]
    for i in range(n):
        st = t0 + r.uniform(0, 1.2); x0 = r.uniform(0, W); v = r.uniform(180, 380)
        if t < st: continue
        y = -30 + (t - st) * v; x = x0 + wob(t, 40, r.uniform(0.3, 0.8), i)
        if y > H + 30: continue
        w = 14 * abs(math.cos((t - st) * r.uniform(3, 7))) + 3
        d.rectangle((x - w, y - 8, x + w, y + 8), fill=cols[i % 6])


def coin(size=40):
    k = ('coin', size)
    if k not in _cache:
        S = 4; im = Image.new('RGBA', (size * S, size * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.ellipse((2, 2, size * S - 2, size * S - 2), fill=(255, 196, 40), outline=(200, 130, 20), width=3 * S)
        d.ellipse((size * S * 0.22, size * S * 0.22, size * S * 0.78, size * S * 0.78), outline=(255, 230, 120), width=2 * S)
        _cache[k] = im.resize((size, size), Image.LANCZOS)
    return _cache[k]


def news_strap(c, t, t0, text, t1=None):
    """A cartoon news strap: a rounded yellow tag 'AS REPORTED', the headline on a navy bar, the bank's logo card beside it."""
    lower_third(c, t, t0, 'AS REPORTED', text, show_logo=True, t1=t1)


def iris(a, b, q, cx=W / 2, cy=H / 2):
    """A cartoon circle wipe: the old scene closes to a ring, the new one opens out of it."""
    if q <= 0: return a
    if q >= 1: return b
    R = math.hypot(W, H) * 0.6
    if q < 0.5: im, rr = a, R * (1 - eio(q * 2)); 
    else: im, rr = b, R * eio((q - 0.5) * 2)
    out = Image.new('RGB', (W, H), NAVY); m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=255)
    out.paste(im, (0, 0), m)
    d = ImageDraw.Draw(out); d.ellipse((cx - rr - 10, cy - rr - 10, cx + rr + 10, cy + rr + 10), outline=YEL, width=14)
    return out


def shake(im, amt, T):
    if amt <= 0.5: return im
    dx = int(math.sin(T * 91) * amt); dy = int(math.cos(T * 77) * amt)
    big = im.resize((int(W * 1.03), int(H * 1.03)), Image.BILINEAR)
    return big.crop((int(W * 0.015) - dx, int(H * 0.015) - dy, int(W * 0.015) - dx + W, int(H * 0.015) - dy + H))
