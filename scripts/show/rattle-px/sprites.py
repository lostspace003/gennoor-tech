"""Pixel sprites for the Rattle pixel film, drawn in code at 1 art pixel per unit, then enlarged by whole pixels.
No people: every idea is an item (train, doors, robots, scrolls, chests, chips ...)."""
from functools import lru_cache
from PIL import Image, ImageDraw

INK = (16, 18, 40)
WHITE = (255, 255, 255)
CREAM = (255, 244, 214)
GREY = (150, 158, 184)
DARK = (60, 66, 96)
BLUE = (70, 140, 250)
SKY = (120, 190, 255)
TEAL = (40, 196, 190)
GREEN = (80, 220, 110)
DGREEN = (30, 140, 70)
RED = (236, 62, 62)
DRED = (150, 30, 40)
AMBER = (252, 184, 56)
ORANGE = (246, 120, 40)
MAG = (236, 64, 148)
VIOLET = (150, 100, 240)
BROWN = (150, 96, 56)
DBROWN = (96, 60, 36)
PAPER = (246, 232, 196)


def canvas(w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def big(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def outline(im, col=INK):
    """A one-pixel dark outline round the opaque part."""
    from PIL import ImageFilter
    a = im.getchannel("A")
    grown = a.filter(ImageFilter.MaxFilter(3))
    out = Image.new("RGBA", (im.width + 2, im.height + 2), (0, 0, 0, 0))
    o = Image.new("RGBA", grown.size, col + (255,))
    pad = Image.new("L", out.size, 0); pad.paste(grown.resize(grown.size), (1, 1))
    g2 = pad.filter(ImageFilter.MaxFilter(3))
    out.paste(Image.new("RGBA", out.size, col + (255,)), mask=g2)
    out.alpha_composite(im, (1, 1))
    return out


@lru_cache(None)
def train(doors=0, lit=True):
    """Side view of a metro car, 64 x 22. doors: 0 shut .. 3 wide open."""
    im, d = canvas(64, 22)
    d.rounded_rectangle((0, 2, 63, 18), 3, fill=(226, 230, 240))
    d.rectangle((0, 12, 63, 14), fill=BLUE)
    d.polygon([(56, 2), (63, 6), (63, 18), (56, 18)], fill=(200, 206, 222))
    for x in (6, 18, 40):
        d.rectangle((x, 5, x + 8, 10), fill=(255, 236, 150) if lit else SKY)
    dx = 28
    if doors:
        d.rectangle((dx, 4, dx + 7, 17), fill=(40, 40, 60))
        d.rectangle((dx - doors, 4, dx - doors + 3, 17), fill=(190, 196, 214))
        d.rectangle((dx + 4 + doors, 4, dx + 7 + doors, 17), fill=(190, 196, 214))
    else:
        d.rectangle((dx, 4, dx + 7, 17), fill=(190, 196, 214)); d.line((dx + 3, 4, dx + 3, 17), fill=DARK)
    d.rectangle((58, 7, 61, 10), fill=(20, 30, 60))
    for x in (8, 16, 46, 54):
        d.ellipse((x - 3, 16, x + 3, 21), fill=INK); d.point((x, 18), fill=GREY)
    return outline(im)


@lru_cache(None)
def stop_sign():
    im, d = canvas(24, 24)
    pts = [(7, 0), (16, 0), (23, 7), (23, 16), (16, 23), (7, 23), (0, 16), (0, 7)]
    d.polygon(pts, fill=WHITE)
    d.polygon([(7, 2), (16, 2), (21, 7), (21, 16), (16, 21), (7, 21), (2, 16), (2, 7)], fill=RED)
    d.rectangle((5, 10, 18, 13), fill=WHITE)
    return outline(im)


@lru_cache(None)
def check(col=GREEN):
    im, d = canvas(14, 12)
    d.line([(1, 6), (5, 10), (12, 1)], fill=col, width=3)
    return outline(im)


@lru_cache(None)
def cross():
    im, d = canvas(12, 12)
    d.line([(1, 1), (10, 10)], fill=RED, width=3); d.line([(10, 1), (1, 10)], fill=RED, width=3)
    return outline(im)


@lru_cache(None)
def robot(col=TEAL, eyes="o", big_=True):
    """The AI: a cheerful boxy robot, 20 x 24."""
    im, d = canvas(20, 24)
    d.line((10, 0, 10, 3), fill=GREY); d.rectangle((9, 0, 11, 1), fill=AMBER)
    d.rounded_rectangle((2, 3, 17, 13), 2, fill=col)
    d.rectangle((4, 5, 15, 11), fill=INK)
    if eyes == "o":
        d.rectangle((6, 7, 7, 8), fill=(160, 255, 240)); d.rectangle((12, 7, 13, 8), fill=(160, 255, 240))
    elif eyes == "?":
        d.rectangle((6, 7, 7, 8), fill=AMBER); d.rectangle((12, 6, 13, 7), fill=AMBER)
    else:
        d.line((5, 8, 8, 8), fill=(160, 255, 240)); d.line((11, 8, 14, 8), fill=(160, 255, 240))
    d.rounded_rectangle((4, 14, 15, 22), 2, fill=tuple(max(0, c - 40) for c in col))
    d.rectangle((7, 16, 12, 19), fill=(200, 255, 250))
    d.rectangle((0, 15, 2, 20), fill=col); d.rectangle((17, 15, 19, 20), fill=col)
    return outline(im)


@lru_cache(None)
def checker():
    """The small strict checker: a little square bot with a magnifier, 16 x 18."""
    im, d = canvas(18, 18)
    d.rectangle((1, 4, 12, 15), fill=(230, 236, 250))
    d.rectangle((3, 6, 10, 10), fill=INK)
    d.rectangle((4, 7, 5, 8), fill=GREEN); d.rectangle((8, 7, 9, 8), fill=GREEN)
    d.rectangle((4, 12, 9, 13), fill=DGREEN)
    d.ellipse((10, 0, 17, 7), outline=AMBER, width=2); d.line((11, 7, 9, 10), fill=AMBER, width=2)
    d.rectangle((2, 16, 4, 17), fill=DARK); d.rectangle((9, 16, 11, 17), fill=DARK)
    return outline(im)


@lru_cache(None)
def scroll(lines=5, col=PAPER, ink=(120, 90, 60), w=18):
    """A proof scroll."""
    h = 6 + lines * 3
    im, d = canvas(w, h)
    d.rectangle((2, 2, w - 3, h - 3), fill=col)
    d.rounded_rectangle((0, 0, w - 1, 3), 1, fill=BROWN); d.rounded_rectangle((0, h - 4, w - 1, h - 1), 1, fill=BROWN)
    for k in range(lines):
        y = 5 + k * 3
        d.line((4, y, 4 + (w - 9) - (k * 3) % 6, y), fill=ink)
    return outline(im)


@lru_cache(None)
def code_page(rows=6, w=26, hi=-1, colors=None):
    h = 4 + rows * 3
    im, d = canvas(w, h)
    d.rectangle((0, 0, w - 1, h - 1), fill=(14, 20, 44)); d.rectangle((0, 0, w - 1, 2), fill=DARK)
    pal = colors or [SKY, GREEN, AMBER, MAG, WHITE, TEAL]
    for k in range(rows):
        y = 5 + k * 3
        x0 = 2 + (k % 3) * 2
        if k == hi:
            d.rectangle((1, y - 1, w - 2, y + 1), fill=(120, 30, 40))
        d.line((x0, y, x0 + 6 + (k * 5) % 12, y), fill=pal[k % len(pal)])
    return outline(im)


@lru_cache(None)
def truck(col=AMBER, heavy=False):
    w = 30 if heavy else 24
    im, d = canvas(w, 14)
    d.rectangle((0, 1, w - 9, 10), fill=col if not heavy else (200, 70, 60))
    d.rectangle((w - 8, 4, w - 1, 10), fill=(220, 226, 240)); d.rectangle((w - 6, 5, w - 3, 7), fill=SKY)
    for x in ((3, 9, w - 5) if not heavy else (3, 8, 13, w - 5)):
        d.ellipse((x - 2, 9, x + 2, 13), fill=INK)
    if heavy:
        d.rectangle((2, 3, w - 11, 4), fill=WHITE)
    return outline(im)


@lru_cache(None)
def gust(n=0):
    im, d = canvas(28, 12)
    for k, y in enumerate((2, 6, 10)):
        x0 = (n * 3 + k * 5) % 10
        d.line((x0, y, x0 + 14, y), fill=(220, 240, 255)); d.point((x0 + 15, y - 1), fill=(220, 240, 255))
    return im


@lru_cache(None)
def bug():
    im, d = canvas(14, 12)
    d.ellipse((3, 3, 10, 11), fill=RED); d.line((6, 3, 6, 11), fill=DRED)
    d.ellipse((4, 0, 8, 4), fill=INK)
    for y in (5, 8):
        d.line((0, y, 3, y), fill=INK); d.line((10, y, 13, y), fill=INK)
    d.point((4, 6), fill=WHITE); d.point((8, 8), fill=WHITE)
    return outline(im)


@lru_cache(None)
def plane():
    im, d = canvas(28, 14)
    d.rounded_rectangle((2, 5, 26, 9), 2, fill=WHITE)
    d.polygon([(10, 7), (17, 7), (12, 0), (9, 0)], fill=SKY); d.polygon([(10, 7), (17, 7), (12, 13), (9, 13)], fill=SKY)
    d.polygon([(2, 5), (5, 5), (3, 1), (1, 1)], fill=SKY)
    d.rectangle((20, 6, 22, 7), fill=BLUE)
    return outline(im)


@lru_cache(None)
def heart_monitor(ph=0):
    im, d = canvas(26, 18)
    d.rectangle((0, 0, 25, 17), fill=(14, 30, 30)); d.rectangle((0, 0, 25, 17), outline=GREY)
    pts = [(1, 10), (6, 10), (8, 4), (10, 15), (12, 10), (24, 10)]
    pts = [((x + ph) % 25 + 0, y) for x, y in pts]
    pts.sort()
    d.line(pts, fill=GREEN)
    d.rectangle((20, 2, 23, 4), fill=RED)
    return outline(im)


@lru_cache(None)
def hourglass(f=0.5):
    im, d = canvas(14, 20)
    d.rectangle((0, 0, 13, 2), fill=BROWN); d.rectangle((0, 17, 13, 19), fill=BROWN)
    d.polygon([(2, 3), (11, 3), (7, 10), (6, 10)], fill=(220, 236, 255)); d.polygon([(6, 10), (7, 10), (11, 16), (2, 16)], fill=(220, 236, 255))
    top = int(6 * (1 - f)); d.polygon([(4 + 0, 3 + 6 - top), (9, 3 + 6 - top), (7, 9), (6, 9)], fill=AMBER) if top > 0 else None
    bot = int(5 * f); d.rectangle((3, 16 - bot, 10, 16), fill=AMBER) if bot > 0 else None
    return outline(im)


@lru_cache(None)
def gem(col=MAG):
    im, d = canvas(14, 12)
    d.polygon([(3, 0), (10, 0), (13, 4), (6, 11), (0, 4)], fill=col)
    d.polygon([(3, 0), (6, 0), (4, 4), (0, 4)], fill=WHITE)
    return outline(im)


@lru_cache(None)
def bricks(rows=6, cols=6):
    im, d = canvas(cols * 6, rows * 4)
    for r in range(rows):
        for c in range(cols):
            x = c * 6 + (3 if r % 2 else 0)
            d.rectangle((x, r * 4, x + 5, r * 4 + 3), fill=(190, 80, 60), outline=(120, 40, 30))
    return im


@lru_cache(None)
def blueprint():
    im, d = canvas(30, 22)
    d.rectangle((0, 0, 29, 21), fill=(30, 80, 170)); d.rectangle((1, 1, 28, 20), outline=(150, 200, 255))
    d.rectangle((6, 8, 23, 17), outline=WHITE); d.polygon([(4, 8), (15, 3), (25, 8)], outline=WHITE)
    d.rectangle((13, 12, 16, 17), outline=WHITE)
    for x in range(2, 28, 4):
        d.point((x, 19), fill=(150, 200, 255))
    return outline(im)


@lru_cache(None)
def chest(opened=0.0, col=BROWN):
    im, d = canvas(26, 22)
    d.rectangle((1, 10, 24, 21), fill=col); d.rectangle((1, 10, 24, 12), fill=DBROWN)
    d.rectangle((11, 12, 14, 16), fill=AMBER)
    if opened <= 0.0:
        d.rounded_rectangle((1, 3, 24, 11), 3, fill=col); d.rectangle((1, 9, 24, 10), fill=AMBER)
    else:
        lift = int(8 * opened)
        d.polygon([(1, 10 - lift), (24, 10 - lift), (24, 10 - lift - 4), (1, 10 - lift - 4)], fill=DBROWN)
        d.rectangle((3, 8, 22, 10), fill=(255, 230, 140))
    for x in (1, 24):
        d.line((x, 10, x, 21), fill=AMBER)
    return outline(im)


@lru_cache(None)
def gear(rot=0):
    import math
    im, d = canvas(18, 18)
    for k in range(8):
        a = (k / 8 + rot / 16) * 2 * math.pi
        x, y = 9 + 7 * math.cos(a), 9 + 7 * math.sin(a)
        d.rectangle((x - 1.5, y - 1.5, x + 1.5, y + 1.5), fill=GREY)
    d.ellipse((3, 3, 15, 15), fill=GREY); d.ellipse((7, 7, 11, 11), fill=INK)
    return outline(im)


@lru_cache(None)
def book(col=BLUE):
    im, d = canvas(14, 18)
    d.rectangle((0, 0, 12, 17), fill=col); d.rectangle((10, 1, 13, 17), fill=PAPER)
    d.rectangle((2, 3, 8, 5), fill=WHITE)
    return outline(im)


@lru_cache(None)
def chip(glow=0):
    im, d = canvas(30, 30)
    for k in range(6):
        p = 6 + k * 4
        for (a, b) in (((p, 0), (p, 4)), ((p, 25), (p, 29)), ((0, p), (4, p)), ((25, p), (29, p))):
            d.line((a, b), fill=AMBER)
    d.rectangle((4, 4, 25, 25), fill=(40, 40, 70)); d.rectangle((7, 7, 22, 22), fill=(70, 60, 140) if not glow else (120, 90, 240))
    d.rectangle((10, 10, 19, 19), outline=(200, 180, 255))
    return outline(im)


@lru_cache(None)
def recipe(lost=False):
    im, d = canvas(22, 26)
    d.rectangle((0, 0, 21, 25), fill=PAPER)
    d.rectangle((3, 3, 14, 5), fill=RED if not lost else BLUE)
    for k, w in enumerate((14, 10, 12)):
        y = 9 + k * 5
        d.line((3, y, 3 + w, y), fill=(120, 90, 60))
    if lost:
        d.line((3, 14, 13, 14), fill=(246, 232, 196)); d.point((8, 14), fill=(200, 180, 150))
    return outline(im)


@lru_cache(None)
def key():
    im, d = canvas(22, 10)
    d.ellipse((0, 0, 9, 9), fill=AMBER); d.ellipse((3, 3, 6, 6), fill=(0, 0, 0, 0))
    d.rectangle((9, 4, 21, 5), fill=AMBER); d.rectangle((16, 6, 17, 8), fill=AMBER); d.rectangle((20, 6, 21, 8), fill=AMBER)
    return outline(im)


@lru_cache(None)
def shield(col=GREEN):
    im, d = canvas(16, 18)
    d.polygon([(0, 1), (8, 0), (15, 1), (15, 8), (8, 17), (0, 8)], fill=col)
    d.polygon([(2, 3), (8, 2), (8, 14), (2, 8)], fill=tuple(min(255, c + 60) for c in col))
    d.line([(4, 8), (7, 11), (12, 5)], fill=WHITE, width=2)
    return outline(im)


@lru_cache(None)
def zipfile(open_=0.0):
    im, d = canvas(18, 22)
    d.polygon([(0, 0), (12, 0), (17, 5), (17, 21), (0, 21)], fill=(240, 240, 250))
    d.polygon([(12, 0), (17, 5), (12, 5)], fill=GREY)
    for y in range(2, 18, 2):
        d.rectangle((7 + (y // 2) % 2, y, 8 + (y // 2) % 2, y), fill=INK if open_ < 0.5 else GREEN)
    return outline(im)


@lru_cache(None)
def prism():
    im, d = canvas(20, 18)
    d.polygon([(10, 0), (19, 17), (0, 17)], fill=(200, 230, 255)); d.polygon([(10, 3), (16, 15), (10, 15)], fill=(150, 200, 255))
    return outline(im)


@lru_cache(None)
def eye(closed=False):
    im, d = canvas(20, 12)
    if closed:
        d.arc((1, 0, 18, 10), 20, 160, fill=WHITE, width=2)
    else:
        d.ellipse((0, 1, 19, 10), fill=WHITE); d.ellipse((7, 2, 12, 9), fill=BLUE); d.rectangle((9, 4, 10, 6), fill=INK)
    return outline(im)


@lru_cache(None)
def warn():
    im, d = canvas(22, 20)
    d.polygon([(11, 0), (21, 19), (0, 19)], fill=AMBER)
    d.rectangle((10, 6, 11, 13), fill=INK); d.rectangle((10, 15, 11, 16), fill=INK)
    return outline(im)


@lru_cache(None)
def target(hit=None):
    im, d = canvas(22, 22)
    for r, c in ((10, WHITE), (8, RED), (6, WHITE), (4, RED), (2, WHITE)):
        d.ellipse((11 - r, 11 - r, 11 + r, 11 + r), fill=c)
    return outline(im)


@lru_cache(None)
def arrow_spr(col=AMBER):
    im, d = canvas(16, 6)
    d.line((0, 3, 12, 3), fill=col, width=2); d.polygon([(11, 0), (15, 3), (11, 5)], fill=col)
    d.line((0, 1, 2, 3), fill=WHITE); d.line((0, 5, 2, 3), fill=WHITE)
    return outline(im)


@lru_cache(None)
def calendar(txt_col=RED):
    im, d = canvas(20, 20)
    d.rectangle((0, 2, 19, 19), fill=WHITE); d.rectangle((0, 2, 19, 6), fill=txt_col)
    d.rectangle((4, 0, 5, 4), fill=DARK); d.rectangle((14, 0, 15, 4), fill=DARK)
    for r in range(3):
        for c in range(4):
            d.rectangle((2 + c * 4, 8 + r * 4, 3 + c * 4, 9 + r * 4), fill=GREY)
    return outline(im)


@lru_cache(None)
def bell(swing=0):
    im, d = canvas(20, 20)
    d.polygon([(10 + swing, 1), (15 + swing, 6), (16 + swing, 14), (18 + swing, 16), (2 + swing, 16), (4 + swing, 14), (5 + swing, 6)], fill=AMBER)
    d.ellipse((8, 15, 12, 19), fill=AMBER)
    d.line((6 + swing, 8, 6 + swing, 13), fill=(255, 230, 150))
    return outline(im)


@lru_cache(None)
def play_btn():
    im, d = canvas(26, 18)
    d.rounded_rectangle((0, 0, 25, 17), 4, fill=RED); d.polygon([(10, 5), (17, 9), (10, 13)], fill=WHITE)
    return outline(im)


@lru_cache(None)
def penguinless_box(label_col=TEAL):
    """A server tower (the operating system / Linux runs here)."""
    im, d = canvas(16, 26)
    d.rectangle((0, 0, 15, 25), fill=(50, 56, 86))
    for y in (3, 9, 15):
        d.rectangle((2, y, 13, y + 4), fill=(30, 34, 60)); d.rectangle((10, y + 1, 11, y + 2), fill=label_col)
    return outline(im)


@lru_cache(None)
def byte_chip(txt_col=GREEN):
    im, d = canvas(10, 8)
    d.rectangle((0, 0, 9, 7), fill=(20, 40, 30)); d.rectangle((2, 2, 7, 5), fill=txt_col)
    return outline(im)


@lru_cache(None)
def shelf_box(hi=False):
    im, d = canvas(14, 16)
    d.rectangle((0, 0, 13, 15), fill=(120, 80, 50) if not hi else (90, 200, 120)); d.rectangle((2, 2, 11, 13), fill=(60, 40, 26))
    d.ellipse((4, 5, 9, 12), fill=(110, 150, 220)); d.rectangle((5, 4, 8, 5), fill=(110, 150, 220))
    return outline(im)


@lru_cache(None)
def flag():
    im, d = canvas(14, 20)
    d.rectangle((0, 0, 1, 19), fill=GREY); d.polygon([(2, 1), (13, 4), (2, 8)], fill=GREEN)
    return outline(im)


@lru_cache(None)
def crack():
    im, d = canvas(20, 10)
    d.line([(0, 5), (5, 2), (9, 7), (14, 3), (19, 6)], fill=INK, width=2)
    return im


@lru_cache(None)
def trophy():
    im, d = canvas(18, 20)
    d.rectangle((3, 0, 14, 8), fill=AMBER); d.ellipse((3, 3, 14, 12), fill=AMBER)
    d.arc((0, 1, 6, 8), 90, 270, fill=AMBER, width=2); d.arc((11, 1, 17, 8), 270, 90, fill=AMBER, width=2)
    d.rectangle((8, 12, 9, 15), fill=AMBER); d.rectangle((4, 16, 13, 19), fill=BROWN)
    return outline(im)


@lru_cache(None)
def question():
    im, d = canvas(12, 18)
    d.arc((1, 0, 11, 10), 180, 90, fill=AMBER, width=3); d.rectangle((5, 9, 7, 12), fill=AMBER); d.rectangle((5, 15, 7, 17), fill=AMBER)
    return outline(im)
