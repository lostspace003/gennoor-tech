"""The full illustrated AI-103 course video: seven scenes made from model-drawn layers, cued to the house voice.
python3 full.py plan                      -> writes the time plan, the joined voice and the sound-effect cues
python3 full.py stills t1,t2,...          -> /tmp/fstills/<t>.jpg
python3 full.py film <part> <parts>       -> /home/user/work/parts/part<part>.mp4 (frames split between parts)
"""
import json, math, subprocess, sys, random, wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1920, 1080, 30
WORK = Path('/home/user/work')
ART = WORK / 'art'                      # every drawn layer, the sample's and the new ones
VOICE = WORK / 'voice'                  # ai103-full-sN.voice.wav / .timing.json
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')
FRED = str(WORK / 'fonts' / 'Fredoka%5Bwdth,wght%5D.ttf')
INK, BLUE, YEL, WHITE = (29, 36, 51), (31, 111, 235), (255, 214, 10), (255, 255, 255)
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7']
EXTRA = {'s1': 0.3, 's2': 1.0, 's3': 0.4, 's4': 0.3, 's5': 0.6, 's6': 3.2, 's7': 5.0}
GAP = 0.45
XF = 0.45                                # crossfade between scenes

# ---------------- the time plan ----------------
TM, START = {}, {}
t = 0.0
for s in SCENES:
    TM[s] = json.loads((VOICE / f'ai103-full-{s}.timing.json').read_text())
    START[s] = t
    t += TM[s]['duration'] + EXTRA[s] + GAP
TOTAL = t - GAP
EVENTS = []                              # sound effects: (global time, kind, pan)


def cue(s, li, word=None, nth=0, at='start'):
    """Local time (in scene s) of a word in line li (1-based); without a word, the line's start (or end)."""
    ln = TM[s]['lines'][li - 1]
    if word is None: return ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return hits[nth][at]


def sdur(s): return TM[s]['duration'] + EXTRA[s]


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


def ev(s, t_local, kind, pan=0.0):
    EVENTS.append((round(START[s] + t_local, 3), kind, pan))


def pop_in(over, im, x, y, t, t0, anchor=(0.5, 0.5), dur=0.38, rot0=4, alpha=1.0, base=1.0):
    p = prog(t, t0, dur)
    if p <= 0: return
    put(over, im, x, y, alpha=min(alpha, p * 2), scale=base * (0.3 + 0.7 * eob(p)), anchor=anchor, rot=rot0 * (1 - p))


def kicker(over, t, t0, text, y=86, colour=BLUE):
    im = text_im(text, 64, colour)
    p = prog(t, t0, 0.4)
    put(over, im, W / 2, y + 30 * (1 - eoc(p)), alpha=p, anchor=(0.5, 0.5))


# =====================================================================================
# Scene 1: the contact center, swamped
# =====================================================================================
def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    pan_bg(c, 's1_bg', t, dx=50, dy=8, scale=1.18)
    over = Image.new('RGBA', (W, H))
    l2, l3 = cue(s, 2), cue(s, 3)
    stress = clamp(t / max(1, l3))
    # the archive: a wobbling stack of paper slides in on "archive"
    ta = cue(s, 2, 'archive') - 0.35
    if t > ta:
        p = eoc(prog(t, ta, 0.6)); wob = 2.5 * math.sin(t * 2.3) + 1.5 * math.sin(t * 3.7)
        put(c, art('s1_paper', 760), 1640 + 500 * (1 - p), 1090, rot=wob, anchor=(0.5, 1.0))
        if p >= 1 and int(t * 10) == int(ta * 10 + 7): pass
    # the worker at the desk
    wk = art('s1_worker', 640)
    jit = (2 + 6 * stress) * math.sin(t * 31)
    put(c, wk, 760 + jit, 1085 + 4 * math.sin(t * 2.1), anchor=(0.5, 1.0))
    # phones ring on "phone"
    tp = cue(s, 1, 'phone')
    for i, (x, y, sc) in enumerate(((300, 975, 0.30), (1230, 930, 0.25), (150, 640, 0.2))):
        t0 = tp - 0.25 + i * 0.25
        if t >= t0:
            p = eob(prog(t, t0, 0.35)); ring = 7 * math.sin(t * 40 + i) if (t - t0) % 1.4 < 0.8 else 0
            put(c, art('s1_phone', 420), x, y, scale=sc * 2.4 * p, rot=ring, anchor=(0.5, 0.5))
            if i < 2: ev(s, t0, 'pop', -0.5 + i * 0.6) if abs(t - t0) < 0.5 / FPS else None
    # chat bubbles on "chat", then many languages on "languages"
    tc, tl = cue(s, 1, 'chat'), cue(s, 1, 'languages')
    msgs = [("Where's my booking?", 1210, 300, tc - 0.1), ("Can I change my flight?", 300, 260, tc + 0.35),
            ("¿Dónde está mi reserva?", 1330, 470, tl - 0.15), ("Où est mon remboursement ?", 380, 430, tl + 0.2),
            ("Wo ist meine Buchung?", 1100, 640, tl + 0.55)]
    for i, (m, x, y, t0) in enumerate(msgs):
        if t >= t0:
            b = bubble(m, 36, 'left' if x > 900 else 'right')
            bob = 5 * math.sin(t * 2 + i)
            fade = 1 - prog(t, l3 - 0.1, 0.4)
            pop_in(over, b, x, y + bob, t, t0, alpha=fade)
            if abs(t - t0) < 0.5 / FPS: ev(s, t0, 'pop', (x - 960) / 1200)
    # the kicker
    k_fade = 1 - prog(t, l3 - 0.1, 0.4)
    if k_fade > 0: kicker(over, t, 0.3, 'The same questions, all day', y=90, colour=INK) if k_fade >= 1 else put(over, text_im('The same questions, all day', 64, INK), W / 2, 90, alpha=k_fade, anchor=(0.5, 0.5))
    # "let's just add a chatbot": the room dims, the friendly robot drops in
    tb = cue(s, 3, 'chatbot') - 0.3
    if t >= l3 - 0.1:
        dim = Image.new('RGBA', (W, H), (255, 250, 235, int(110 * eoc(prog(t, l3 - 0.1, 0.5)))))
        c = Image.alpha_composite(c, dim)
    if t >= tb:
        p = prog(t, tb, 0.45)
        y = 1060 - 700 * (1 - p) ** 2 if p < 1 else 1060
        sq = 1 - 0.12 * math.sin(math.pi * prog(t, tb + 0.45, 0.3))
        put(c, art('robot_happy', 560), 1180, y, scale=(2 - sq, sq) if p >= 1 else 1.0)
        dust(c, t, tb + 0.42, 1180, 1060, n=7, spread=260, seed=3)
        if abs(t - tb) < 0.5 / FPS: ev(s, tb + 0.42, 'thud', 0.2)
        pop_in(over, bubble('Hi! How can I help?', 42, 'right'), 1020, 400, t, tb + 0.7)
        if abs(t - tb) < 0.5 / FPS: ev(s, tb + 0.7, 'pop', 0.4)
    c = camera(c, zoom=1.0 + 0.04 * eio(t / sdur(s)) + 0.05 * eio(prog(t, l3 - 0.2, 1.2)), fx=W / 2, fy=H * 0.6)
    c.alpha_composite(over); return c


# =====================================================================================
# Scene 2: "just a chatbot, they said... meanwhile, in reality" (the slab)
# =====================================================================================
RS, STRETCH, SLAB_CUT, GROUND_Y = 0.6, 1.75, 299, 1046
_s2 = {}
def s2_parts():
    if _s2: return _s2
    rs = Image.open(ART / 'robot_strain.png').convert('RGBA')
    slab = rs.crop((0, 120, rs.width, SLAB_CUT)); body = rs.crop((0, SLAB_CUT, rs.width, rs.height))
    _s2['slab'] = slab.resize((int(slab.width * STRETCH * RS), int(slab.height * RS)), Image.LANCZOS)
    _s2['body'] = body.resize((int(body.width * RS), int(body.height * RS)), Image.LANCZOS)
    _s2['feet'] = (986 - SLAB_CUT) * RS
    sl = _s2['slab']; L = W // 2 - sl.width // 2 + int(45 * STRETCH * RS); R = W // 2 + sl.width // 2 - int(45 * STRETCH * RS)
    B = [('b_tools', 'Tools', 300), ('b_mcp', 'MCP', 340), ('b_data', 'Your Data', 312), ('b_guard', 'Guardrails', 344),
         ('b_team', 'Agent Teams', 316), ('b_trace', 'Tracing', 332)]
    _s2['b'] = []
    for i, (n, label, h) in enumerate(B):
        im = art(n, h, int(art(n).width * h / art(n).height * 1.22))
        _s2['b'].append(dict(im=im, cx=L + (R - L) * (i + 0.5) / 6, sign=card([(label, 40, 700, INK)], pad=(20, 10), radius=16)))
    return _s2


def scene2(t):
    s = 's2'; P = s2_parts(); c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    pan_bg(c, 'bg', t, dx=30, dy=10, scale=1.42, base=(0.5, 0.79))
    T_BUT = cue(s, 2, 'look') - 0.1                # the swap from chatbot to the slab
    words = [cue(s, 1, 'AI'), cue(s, 1, 'just'), cue(s, 1, 'chatbot')]
    cues = [cue(s, 3, 'Tools'), cue(s, 3, 'MCP'), cue(s, 3, 'data'), cue(s, 4, 'Guardrails'), cue(s, 4, 'Workflows'), cue(s, 4, 'tracing')]
    T_W = cue(s, 5, 'weight')
    reality = t >= T_BUT
    landed = [i for i, cc in enumerate(cues) if t >= cc]
    n = len(landed) + (1 if t >= T_W else 0)
    sx = sy = 0
    for i in landed: dx, dy = shake(t, cues[i] + 0.22, 10); sx += dx; sy += dy
    for t0, a in ((T_BUT, 22), (T_W, 16)):
        dx, dy = shake(t, t0, a, 0.6); sx += dx; sy += dy
    if not reality:
        put(c, art('robot_happy', 560), W / 2, GROUND_Y + 8, scale=(1, 1 + 0.012 * math.sin(t * 3.2)))
        pop_in(over, bubble('Hi! How can I help?', 40), W / 2 + 380, GROUND_Y - 470, t, 0.4)
        if t < 0.5 / FPS: ev(s, 0.4, 'pop', 0.3)
    else:
        ct = art('cracks', None, 900)
        if n:
            last = ([cues[i] for i in landed] + ([T_W] if t >= T_W else []))[-1]
            g = eoc(prog(t, last + 0.2, 0.4)); sc = 0.35 + 0.65 * clamp((n - 1 + g) / 7)
            put(c, ct, W / 2, GROUND_Y + 34, alpha=min(1, 0.3 + n / 7), scale=sc, anchor=(0.5, 0.5))
        sag = sum(5 * eob(prog(t, cues[i] + 0.22, 0.35), 3) for i in landed) + (9 * eob(prog(t, T_W, 0.4), 3) if t >= T_W else 0)
        trem = (0.8 + 0.6 * n) * math.sin(t * 47)
        squash = 1 - sag / 900
        rise = (1 - eob(prog(t, T_BUT, 0.5), 1.4)) * 160
        body = P['body']; bimg = body.resize((body.width, int(body.height * squash)), Image.BICUBIC) if squash != 1 else body
        top = GROUND_Y - P['feet'] * squash + rise
        c.alpha_composite(bimg, (int(W / 2 - body.width / 2 + trem), int(top)))
        slab = P['slab']; base = top - slab.height + int((190 - 120) * RS)
        for i, b in enumerate(P['b']):
            if t < cues[i] - 0.35: continue
            p = prog(t, cues[i] - 0.35, 0.57); fall = -(1 - p ** 2) * 900 if p < 1 else 0
            land = prog(t, cues[i] + 0.22, 0.4); sq = 1 - 0.18 * math.sin(math.pi * land) * (1 - land) if 0 < land < 1 else 1
            put(c, b['im'], b['cx'] + trem, base + fall, scale=(2 - sq, sq))
            if abs(t - cues[i]) < 0.5 / FPS:
                ev(s, cues[i] - 0.38, 'whoosh_s', (b['cx'] - 960) / 1200); ev(s, cues[i] + 0.2, 'thud', (b['cx'] - 960) / 1200); ev(s, cues[i] + 0.32, 'pop', (b['cx'] - 960) / 1200)
        c.alpha_composite(slab, (int(W / 2 - slab.width / 2 + trem), int(top - slab.height)))
        for i, b in enumerate(P['b']):
            if t < cues[i] + 0.3: continue
            sp = prog(t, cues[i] + 0.3, 0.38)
            yy = base - b['im'].height * (0.40 if i % 2 else 0.6)
            put(c, b['sign'], b['cx'] + trem, yy, scale=0.3 + 0.7 * eob(sp), anchor=(0.5, 0.5), rot=(-4 if i % 2 else 4) * (1 - sp))
            dust(c, t, cues[i] + 0.2, b['cx'], base, n=5, spread=110, seed=i)
        dust(c, t, T_BUT + 0.15, W / 2, GROUND_Y + 10, n=9, spread=420, seed=99)
        dust(c, t, T_W, W / 2, GROUND_Y + 10, n=9, spread=380, seed=98)
        # sweat flying off as the weight grows
        rnd = random.Random(int(t * 3))
        for k in range(min(n, 5)):
            ph = (t * 1.3 + k * 0.37) % 1
            d = ImageDraw.Draw(c); x0 = W / 2 + (-1 if k % 2 else 1) * (150 + 140 * ph); y0 = top - 260 - 120 * math.sin(math.pi * ph) + 200 * ph
            d.ellipse((x0 - 8, y0 - 12, x0 + 8, y0 + 8), fill=(90, 190, 255, int(255 * (1 - ph))), outline=(20, 60, 120, int(255 * (1 - ph))), width=2)
    if abs(t - T_BUT) < 0.5 / FPS: ev(s, T_BUT - 0.3, 'whoosh', 0); ev(s, T_BUT + 0.05, 'thud_big', 0)
    if abs(t - T_W) < 0.5 / FPS: ev(s, T_W, 'crack', 0)
    # headline
    hw = [text_im(w, 86, col) for w, col in (('An', INK), ('AI agent', BLUE), ('is just a', INK), ('chatbot,', INK))]
    e = eio(prog(t, T_BUT, 0.45)); g = 1 - 0.3 * e
    tw = (sum(im.width for im in hw) + 30) * g; x = W / 2 - tw / 2; y1 = 190 - 92 * e
    for im, c0 in zip(hw, [words[0] - 0.4] + words):
        p = prog(t, c0 - 0.08, 0.3); k = (0.7 + 0.3 * eob(p)) * g
        put(over, im, x + im.width * g / 2, y1, alpha=p, scale=k, anchor=(0.5, 1.0)); x += (im.width + 10) * g
    p2 = prog(t, cue(s, 1, at='end') - 0.4, 0.35); k = (0.7 + 0.3 * eob(p2)) * g
    put(over, text_im('they said...', 86), W / 2, y1 + 100 * g, alpha=p2, scale=k, anchor=(0.5, 1.0))
    if t >= cue(s, 2):
        bp = prog(t, cue(s, 2), 0.35)
        put(over, banner(), W / 2, y1 + 100 * g + 48, alpha=bp, scale=1.5 - 0.5 * eob(bp), anchor=(0.5, 0.5), rot=-6 * (1 - bp))
        if abs(t - cue(s, 2)) < 0.5 / FPS: ev(s, cue(s, 2) - 0.25, 'whoosh', 0)
    zoom = 1.0 + 0.04 * eio(prog(t, 0, T_BUT)) if not reality else 1.0 + 0.06 * eio(prog(t, cue(s, 5), sdur(s) - cue(s, 5)))
    c = camera(c, zoom, fy=640 if not reality else 560, sx=sx, sy=sy)
    c.alpha_composite(over); return c


def banner():
    if 'banner' in _cache: return _cache['banner']
    f = font(54, 700); d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), 'MEANWHILE, IN REALITY:', font=f); w, h = r - l + 70, b - t + 34
    im = Image.new('RGBA', (w + 20, h + 20), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((8, 10, w + 8, h + 10), 16, fill=(0, 0, 0, 90))
    dd.rounded_rectangle((2, 2, w, h), 16, fill=YEL, outline=INK, width=5)
    dd.text((35 - l, 17 - t), 'MEANWHILE, IN REALITY:', font=f, fill=INK)
    _cache['banner'] = im.rotate(1.5, resample=Image.BICUBIC, expand=True); return _cache['banner']


# =====================================================================================
# Scene 3: one agent, built module by module (five comic panels)
# =====================================================================================
PANEL_COL = [(214, 232, 255), (210, 244, 236), (232, 222, 255), (255, 236, 205), (220, 246, 214)]
PANEL_ACC = [(31, 111, 235), (14, 150, 130), (124, 77, 230), (225, 140, 20), (40, 160, 70)]
PANEL_TXT = ['Chat app', 'Agent that acts', 'Ears and voice', 'Eyes', 'Production']


def panel(i, w=330, h=500):
    k = ('panel', i)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (w + 16, h + 18), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((10, 14, w + 10, h + 14), 26, fill=(0, 0, 0, 90))
    d.rounded_rectangle((2, 2, w, h), 26, fill=PANEL_COL[i], outline=INK, width=6)
    # halftone dots for a comic feel
    for yy in range(30, h - 120, 26):
        for xx in range(24 + (yy // 26 % 2) * 13, w - 10, 26):
            d.ellipse((xx - 3, yy - 3, xx + 3, yy + 3), fill=tuple(int(v * 0.93) for v in PANEL_COL[i]))
    rb = art(f'm{i + 1}', 300 if i else 270)
    im.alpha_composite(rb, (int(w / 2 - rb.width / 2 + 2), int(h - 112 - rb.height)))
    d.rounded_rectangle((18, h - 104, w - 14, h - 14), 18, fill=WHITE, outline=INK, width=4)
    d.text((w / 2 + 2, h - 80), f'Module {i + 1}', font=font(26, 600), fill=PANEL_ACC[i], anchor='mm')
    d.text((w / 2 + 2, h - 44), PANEL_TXT[i], font=font(34, 700), fill=INK, anchor='mm')
    _cache[k] = im; return im


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    pan_bg(c, 's3_bg', t, dx=40, dy=8, scale=1.15)
    c = Image.alpha_composite(c, Image.new('RGBA', (W, H), (255, 252, 244, 70)))
    kicker(over, t, 0.25, 'One agent, built module by module', y=110, colour=INK)
    starts = [cue(s, 2, 'one'), cue(s, 3, 'two'), cue(s, 4, 'three'), cue(s, 5, 'four'), cue(s, 6, 'five')]
    # the five empty frames draw in on "one agent"
    tf = cue(s, 1, 'one', 1) if len([w for w in TM[s]['lines'][0]['words'] if w['w'].lower().startswith('one')]) > 1 else cue(s, 1, 'agent')
    xs = [W / 2 + (i - 2) * 345 for i in range(5)]
    active = max([i for i, st in enumerate(starts) if t >= st - 0.1], default=-1)
    for i in range(5):
        x = xs[i]; y = 620
        t0 = tf + i * 0.12
        if t < t0: continue
        if t < starts[i] - 0.1:
            # an empty frame waiting, with a question mark
            p = prog(t, t0, 0.35)
            fr = _cache.get(('empty', i))
            if fr is None:
                fr = Image.new('RGBA', (346, 518), (0, 0, 0, 0)); d = ImageDraw.Draw(fr)
                d.rounded_rectangle((2, 2, 330, 500), 26, fill=(255, 255, 255, 150), outline=INK, width=5)
                d.text((166, 220), '?', font=font(150, 700), fill=(29, 36, 51, 90), anchor='mm')
                d.text((166, 440), f'Module {i + 1}', font=font(30, 600), fill=(29, 36, 51, 160), anchor='mm')
                _cache[('empty', i)] = fr
            put(c, fr, x, y, alpha=p, scale=0.6 + 0.4 * eob(p), anchor=(0.5, 0.5))
            continue
        p = prog(t, starts[i] - 0.1, 0.45)
        focus = 1.0 + (0.1 if i == active and t < cue(s, 6, at='end') + 0.2 else 0) * eob(prog(t, starts[i], 0.4))
        if i == active and i < 4 and t > starts[min(4, i + 1)] - 0.3: focus = 1.0
        bob = 6 * math.sin(t * 2.4 + i)
        flip = abs(math.cos(math.pi * (1 - eoc(p)) / 2)) if p < 1 else 1
        put(c, panel(i), x, y + bob, scale=(max(0.02, flip) * focus * 1.0, focus), anchor=(0.5, 0.5), rot=(2 if i % 2 else -2) * (1 if i != active else 0))
        if abs(t - starts[i]) < 0.5 / FPS: ev(s, starts[i] - 0.1, 'flip', (x - 960) / 1200); ev(s, starts[i] + 0.1, 'pop', (x - 960) / 1200)
        if i == 4: sparkles(c, t, starts[4] + 0.4, x, y - 60, n=12, rad=240, seed=5)
    zoom = 1.0 + 0.02 * eio(t / sdur(s))
    c = camera(c, zoom, fy=H * 0.55)
    c.alpha_composite(over); return c


# =====================================================================================
# Scene 4: learn by doing (story, idea, code, lab; the counters)
# =====================================================================================
def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    pan_bg(c, 's3_bg', t + 40, dx=40, dy=8, scale=1.3, base=(0.2, 0.6))
    c = Image.alpha_composite(c, Image.new('RGBA', (W, H), (255, 252, 244, 120)))
    kicker(over, t, 0.25, 'Learn it by building it', y=100, colour=INK)
    # line 1: story, idea, code, lab chips in a row with arrows
    ch_t = [cue(s, 1, 'story'), cue(s, 1, 'idea'), cue(s, 2, 'Python'), cue(s, 2, 'labs')]
    labels = [('Story', (255, 236, 205)), ('Idea', (214, 232, 255)), ('Code', (232, 222, 255)), ('Lab', (210, 244, 236))]
    for i, ((lb, col), t0) in enumerate(zip(labels, ch_t)):
        x = W / 2 + (i - 1.5) * 300; y = 250
        pop_in(over, card([(lb, 46, 700, INK)], pad=(36, 12), fill=col, radius=30), x, y, t, t0 - 0.1)
        if i and t >= t0 - 0.1:
            p = eoc(prog(t, t0 - 0.2, 0.3)); d = ImageDraw.Draw(over); x0 = x - 300 + 92; x1 = x0 + (300 - 184) * p
            d.line([(x0, y), (x1, y)], fill=INK, width=7)
            if p > 0.95: d.polygon([(x1 + 4, y), (x1 - 16, y - 13), (x1 - 16, y + 13)], fill=INK)
        if abs(t - t0) < 0.5 / FPS: ev(s, t0 - 0.1, 'pop', (x - 960) / 1200)
    # the laptop, floating gently, a pulse on its play button once the labs start
    lp = art('s4_laptop', 540)
    tl = cue(s, 2) - 0.3; p = eoc(prog(t, tl, 0.6))
    if t > 0.2:
        put(c, lp, 880, 1010 + 400 * (1 - eoc(prog(t, 0.2, 0.7))) + 6 * math.sin(t * 1.8), anchor=(0.5, 1.0))
    # the robot at the laptop, typing (bobbing quickly while "typed and run")
    rb = art('m1', 400)
    ty = cue(s, 2, 'typed')
    typing = 4 * abs(math.sin(t * 14)) if ty - 0.2 < t < cue(s, 2, at='end') else 0
    put(c, rb, 300, 1060 - typing + 400 * (1 - eoc(prog(t, 0.5, 0.7))), anchor=(0.5, 1.0))
    if ty - 0.2 < t < cue(s, 2, at='end') and int(t * 8) != int((t - 1 / FPS) * 8): ev(s, t, 'tick', -0.3)
    # the counters on line 3
    nums = [(92, 'lab videos', cue(s, 3, '92'), (31, 111, 235)), (22, 'portal demos', cue(s, 3, '22'), (14, 150, 130))]
    for i, (num, lb, t0, col) in enumerate(nums):
        if t < t0 - 0.15: continue
        q = prog(t, t0 - 0.15, 0.9); val = int(round(num * eoc(q)))
        cd = card([(str(val), 96, 700, col), (lb, 36, 600, INK)], pad=(40, 14), radius=28)
        put(over, cd, 1620, 440 + i * 250, alpha=clamp(q * 3), scale=0.5 + 0.5 * eob(clamp(q * 2)), anchor=(0.5, 0.5))
        if abs(t - t0) < 0.5 / FPS: ev(s, t0 - 0.15, 'count', 0.5)
    t1 = cue(s, 3, 'one')
    if t >= t1 - 0.1:
        cd = card([('1 working app', 44, 700, INK)], pad=(30, 14), fill=YEL, radius=30)
        pop_in(over, cd, 1620, 930, t, t1 - 0.1, rot0=-6)
        sparkles(over, t, t1 + 0.2, 1620, 930, n=12, rad=300, seed=4)
        if abs(t - t1) < 0.5 / FPS: ev(s, t1 + 0.1, 'chime', 0)
    c = camera(c, 1.0 + 0.04 * eio(t / sdur(s)), fy=H * 0.55)
    c.alpha_composite(over); return c


# =====================================================================================
# Scene 5: the exam, a staircase of five skill domains up to the certification
# =====================================================================================
STEPS = None   # (x, y) of each step's top centre in the stairs picture, set from the picture
def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    pan_bg(c, 'bg', t, dx=30, dy=6, scale=1.42, base=(0.5, 0.35))
    st = art('s5_stairs', 820)
    SX, SY = W / 2 + 60, 1075          # bottom centre of the stairs
    p0 = eoc(prog(t, 0.0, 0.8))
    put(c, st, SX, SY + 500 * (1 - p0), anchor=(0.5, 1.0))
    ox, oy = SX - st.width / 2, SY - st.height
    steps = [(ox + fx * st.width, oy + fy * st.height) for fx, fy in STEP_FRAC]
    medal = (ox + MEDAL_FRAC[0] * st.width, oy + MEDAL_FRAC[1] * st.height)
    # the exam's name on line 1
    te = cue(s, 1, 'exam')
    pop_in(over, card([('Exam AI-103', 56, 700, BLUE), ('Developing AI Apps and Agents on Azure', 34, 600, INK)], pad=(36, 14), radius=26), W / 2, 150, t, te - 0.1)
    if abs(t - te) < 0.5 / FPS: ev(s, te - 0.1, 'pop', 0)
    # step numbers pop and the robot hops up through line 2, one step at a time
    l2a, l2b = cue(s, 2, 'covers'), cue(s, 2, 'domains', at='end')
    hops = [l2a + (l2b - l2a + 1.6) * k / 5 for k in range(5)]
    for k, (x, y) in enumerate(steps):
        if t >= hops[k] - 0.2:
            pop_in(c, card([(str(k + 1), 40, 700, INK)], pad=(18, 4), radius=14), x - 70, y + 50, t, hops[k] - 0.2)
    pos = (ox - 120, SY)
    path = [(ox - 120 + 0, SY)] + [(x + 30, y + 8) for x, y in steps] + [(steps[-1][0] + 30, steps[-1][1] + 30)]
    k = sum(1 for h in hops if t >= h)
    if k == 0: x, y = path[0]
    else:
        a, b = path[k - 1], path[k]; q = eio(prog(t, hops[k - 1], 0.45))
        x = a[0] + (b[0] - a[0]) * q; y = a[1] + (b[1] - a[1]) * q - 90 * math.sin(math.pi * q)
        if abs(t - hops[k - 1]) < 0.5 / FPS: ev(s, hops[k - 1] + 0.42, 'step', (x - 960) / 1200)
    rb = art('robot_happy', 260)
    tc = cue(s, 3, 'certification') - 0.6
    if t >= tc:   # last hop up beside the medal
        a = path[5]; b = path[6]; q = eio(prog(t, tc, 0.5))
        x = a[0] + (b[0] - a[0]) * q; y = a[1] + (b[1] - a[1]) * q - 60 * math.sin(math.pi * q)
    rpos = (x, y)
    # line 3: the medal glows and the certification's name appears
    tm = cue(s, 3, 'Azure')
    if t >= tm - 0.2:
        g = 0.5 + 0.5 * math.sin(t * 4)
        glow = Image.new('RGBA', (W, H)); ImageDraw.Draw(glow).ellipse((medal[0] - 170, medal[1] - 170, medal[0] + 170, medal[1] + 170), fill=(255, 230, 120, int(90 + 60 * g)))
        c = Image.alpha_composite(c, glow.filter(ImageFilter.GaussianBlur(40)))
        sparkles(c, t, tm, medal[0], medal[1], n=14, rad=260, seed=8)
        pop_in(over, card([('Microsoft Certified', 34, 600, BLUE), ('Azure AI App and Agent', 46, 700, INK), ('Developer Associate', 46, 700, INK)], pad=(36, 16), fill=WHITE, radius=26),
               500, 420, t, tm - 0.2, rot0=-5)
        if abs(t - tm) < 0.5 / FPS: ev(s, tm, 'chime', -0.3)
    put(c, rb, rpos[0], rpos[1], scale=(1, 1 + 0.02 * math.sin(t * 5)), anchor=(0.5, 1.0))
    # line 2 second half: "what replaces it" (retiring features), a small note
    tr = cue(s, 2, 'retiring')
    pop_in(over, card([('Keep current:', 30, 700, (225, 140, 20)), ('retiring features, and what replaces them', 28, 600, INK)], pad=(26, 12), fill=(255, 248, 225), radius=20),
           480, 330, t, tr - 0.1, alpha=1 - prog(t, cue(s, 3) - 0.2, 0.4), rot0=3)
    if abs(t - tr) < 0.5 / FPS: ev(s, tr - 0.1, 'pop', 0.5)
    c = camera(c, 1.0 + 0.05 * eio(t / sdur(s)), fx=W * 0.6, fy=H * 0.45)
    c.alpha_composite(over); return c


STEP_FRAC = [(0.18, 0.80), (0.34, 0.64), (0.50, 0.48), (0.66, 0.34), (0.70, 0.29)]
MEDAL_FRAC = (0.86, 0.10)


# =====================================================================================
# Scene 6: the capstone, a launch to production
# =====================================================================================
def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    pan_bg(c, 's6_bg', t, dx=25, dy=6, scale=1.15, base=(0.5, 0.7))
    kicker(over, t, 0.3, 'The capstone: all the way to production', y=96, colour=INK)
    R = art('s6_rocket', 600); RX, RY = 820, 930
    launch = cue(s, 2, at='end') + 0.4
    signs = [('Hosted agent', cue(s, 2, 'hosted'), (31, 111, 235)), ('Its own identity', cue(s, 2, 'identity'), (124, 77, 230)),
             ('CI/CD pipeline', cue(s, 2, 'pipeline'), (14, 150, 130)), ('One-step rollback', cue(s, 2, 'roll'), (225, 140, 20))]
    for i, (lb, t0, col) in enumerate(signs):
        x, y = 1430, 300 + i * 150
        fade = 1 - prog(t, launch + 1.4, 0.5)
        cd = card([(lb, 44, 700, INK)], pad=(30, 12), radius=24, fill=WHITE)
        if t >= t0 - 0.1:
            p = prog(t, t0 - 0.1, 0.4)
            put(over, cd, x + 300 * (1 - eoc(p)), y, alpha=min(p * 2, fade), anchor=(0.5, 0.5))
            al = int(255 * clamp(min(p, fade)))
            if al > 0: ImageDraw.Draw(over).ellipse((x + 300 * (1 - eoc(p)) - cd.width / 2 - 60, y - 22, x + 300 * (1 - eoc(p)) - cd.width / 2 - 16, y + 22), fill=col + (al,), outline=INK + (al,), width=4)
        if abs(t - t0) < 0.5 / FPS: ev(s, t0 - 0.1, 'pop', 0.5)
    # countdown just before the launch
    for k, n in enumerate(('3', '2', '1')):
        t0 = launch - 1.5 + k * 0.5
        if t0 <= t < t0 + 0.5:
            q = prog(t, t0, 0.5); put(over, text_im(n, 170, (225, 60, 60)), RX, 420, alpha=1 - q, scale=0.6 + 0.8 * eoc(q), anchor=(0.5, 0.5))
            if abs(t - t0) < 0.5 / FPS: ev(s, t0, 'tick', 0)
    lift = 0.0
    if t >= launch:
        q = t - launch; lift = 40 * q * q + 30 * q
        fl = art('s6_flame', None, 900)
        flick = 1 + 0.06 * math.sin(t * 60)
        put(c, fl, RX, RY - lift - 40, scale=(flick * 0.8, 0.8), alpha=clamp(q * 4), anchor=(0.5, 0.0))
        if abs(t - launch) < 0.5 / FPS: ev(s, launch, 'rocket', 0)
    rumble = (3 * math.sin(t * 70)) if launch - 1.5 < t < launch + 1.5 else 0
    put(c, R, RX + rumble, RY - lift, anchor=(0.5, 1.0))
    if t >= launch:
        dust(c, t, launch + 0.1, RX, RY + 20, n=11, spread=620, seed=11, size=1.8, dur=1.6)
    sx, sy = (0, 0)
    if launch - 1.5 < t < launch + 2.2:
        a = 6 if t < launch else 14 * (1 - prog(t, launch, 2.2)); sx, sy = a * math.sin(t * 83), a * math.cos(t * 71)
    zoom = 1.0 + 0.05 * eio(prog(t, 0, launch))
    c = camera(c, zoom, fx=RX, fy=H * 0.6 - 300 * eio(prog(t, launch, 2.5)) * 0, sx=sx, sy=sy)
    c.alpha_composite(over); return c


# =====================================================================================
# Scene 7: why this course, and where it is
# =====================================================================================
def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    pan_bg(c, 'bg', t, dx=30, dy=8, scale=1.42, base=(0.5, 0.79))
    tA, tB = cue(s, 1, 'chatbot'), cue(s, 1, 'agent')
    # line 1: before and after, the plain chatbot and the agent with its buildings
    l2 = cue(s, 2)
    fade = 1 - prog(t, l2 - 0.2, 0.45)
    if fade > 0:
        pop_in(c, art('robot_happy', 420), 520, 1000 + 4 * math.sin(t * 3), t, 0.1, anchor=(0.5, 1.0), alpha=fade, rot0=0)
        pop_in(over, card([('A chatbot that only talks', 40, 700, INK)], pad=(26, 12), radius=22), 520, 420, t, tA - 0.1, alpha=fade)
        if t >= tB - 0.3:
            p = eoc(prog(t, tB - 0.3, 0.4)); d = ImageDraw.Draw(over); x0, x1 = 820, 820 + 260 * p
            d.line([(x0, 700), (x1, 700)], fill=INK + (int(255 * fade),), width=12)
            if p > 0.9: d.polygon([(x1 + 10, 700), (x1 - 26, 678), (x1 - 26, 722)], fill=INK + (int(255 * fade),))
        pop_in(c, art('m5', 460), 1400, 1000, t, tB - 0.1, anchor=(0.5, 1.0), alpha=fade, rot0=0)
        pop_in(over, card([('An agent that does real work, safely', 40, 700, INK)], pad=(26, 12), radius=22, fill=YEL), 1400, 420, t, tB, alpha=fade)
        if abs(t - tA) < 0.5 / FPS: ev(s, tA - 0.1, 'pop', -0.4); ev(s, tB - 0.1, 'pop', 0.4)
        sparkles(c, t, tB + 0.3, 1400, 700, n=10, rad=260, seed=21)
    # line 2: the end card
    if t >= l2 - 0.25:
        p = prog(t, l2 - 0.25, 0.6)
        c = Image.alpha_composite(c.filter(ImageFilter.GaussianBlur(5 * eoc(p))), Image.new('RGBA', (W, H), (255, 250, 235, int(140 * eoc(p)))))
        put(c, art('robot_happy', 330), 300, 1070 + 300 * (1 - eob(p)), anchor=(0.5, 1.0), rot=6 * math.sin(t * 2))
        put(c, end_card(t, l2), W / 2 + 90, H / 2 + 20 + 300 * (1 - eob(p, 1.2)), alpha=clamp(p * 2), anchor=(0.5, 0.5))
        if abs(t - l2) < 0.5 / FPS: ev(s, l2 - 0.4, 'whoosh', 0); ev(s, cue(s, 2, 'Subscribe') + 0.1, 'click', 0.2); ev(s, cue(s, 2, 'playlist'), 'chime', 0)
    c.alpha_composite(over); return c


def end_card(t, l2):
    s = 's7'; subbed = t >= cue(s, 2, 'Subscribe') + 0.1
    k = ('end', subbed, t >= cue(s, 2, 'open') - 0.1)
    if k in _cache: return _cache[k]
    im = Image.new('RGBA', (1240, 640), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((14, 18, 1234, 636), 42, fill=(0, 0, 0, 70))
    d.rounded_rectangle((0, 0, 1220, 618), 42, fill=WHITE, outline=INK, width=6)
    logo = Image.open(LOGO).convert('RGBA'); logo = logo.resize((int(logo.width * 0.6), int(logo.height * 0.6)), Image.LANCZOS)
    im.alpha_composite(logo, (610 - logo.width // 2, 20))
    d.text((610, 210), 'Full course on our YouTube channel', font=font(40, 600), fill=(70, 80, 100), anchor='mm')
    d.text((610, 290), 'AI-103: Build AI Agents on Azure', font=font(66, 700), fill=BLUE, anchor='mm')
    d.text((610, 360), 'Lesson by lesson, one agent all the way to production', font=font(32, 500), fill=INK, anchor='mm')
    # Subscribe, then Subscribed; the playlist pill
    if subbed: d.rounded_rectangle((250, 430, 590, 520), 45, fill=(230, 232, 238), outline=INK, width=4); d.text((420, 475), 'Subscribed', font=font(40, 700), fill=INK, anchor='mm')
    else: d.rounded_rectangle((250, 430, 590, 520), 45, fill=(225, 40, 40), outline=INK, width=4); d.text((420, 475), 'Subscribe', font=font(40, 700), fill=WHITE, anchor='mm')
    pl = k[2]
    d.rounded_rectangle((630, 430, 990, 520), 45, fill=YEL if pl else (255, 244, 190), outline=INK, width=4)
    d.text((810, 475), 'Open the playlist', font=font(36, 700), fill=INK, anchor='mm')
    _cache[k] = im; return im


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7}


def frame(T):
    for i, s in enumerate(SCENES):
        end = START[s] + sdur(s)
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        if T < end + GAP or nxt is None:
            im = RENDER[s](T - START[s])
            # crossfade into the next scene over the last moments
            if nxt and T > end + GAP - XF:
                q = eio((T - (end + GAP - XF)) / XF)
                im = Image.blend(im, RENDER[nxt](0.0), q)
            break
    fin = clamp(T / 0.4); fout = clamp((TOTAL - T) / 0.8)
    if min(fin, fout) < 1: im = Image.blend(Image.new('RGBA', (W, H), WHITE + (255,)), im, min(fin, fout))
    return im.convert('RGB')


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        # the joined voice, and the effect cues (gathered by drawing every frame quickly at low cost is too slow: walk the frames)
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'ai103-full-{s}.voice.wav')) as w:
                assert w.getframerate() == rate and w.getsampwidth() == 2, (w.getframerate(), w.getsampwidth())
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
                if w.getnchannels() == 2: y = y.reshape(-1, 2).mean(1)
            i = int(START[s] * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        lines = []
        for s in SCENES:
            for ln in TM[s]['lines']:
                lines.append({'id': ln['id'], 'text': ln['text'], 'start': round(START[s] + ln['start'], 3), 'end': round(START[s] + ln['end'], 3),
                              'words': [{'w': w['w'], 'start': round(START[s] + w['start'], 3), 'end': round(START[s] + w['end'], 3)} for w in ln['words']]})
        (WORK / 'show/.work').mkdir(parents=True, exist_ok=True)
        (WORK / 'show/.work/ai103-full.timing.json').write_text(json.dumps({'film': 'ai103-full', 'duration': round(TOTAL, 3), 'lines': lines}, indent=1))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'stills':
        Path('/tmp/fstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            T = float(x); frame(T).save(f'/tmp/fstills/{T:07.2f}.jpg', quality=86); print('still', T)
    elif mode == 'film':
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(TOTAL * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / 'parts').mkdir(exist_ok=True)
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', str(WORK / 'parts' / f'part{part}.mp4')], stdin=subprocess.PIPE)
        for i in range(a, b):
            ff.stdin.write(frame(i / FPS).tobytes())
            if (i - a) % 300 == 0: print('part', part, i - a, '/', b - a, flush=True)
        ff.stdin.close(); ff.wait()
        (WORK / 'parts' / f'events{part}.json').write_text(json.dumps(EVENTS))
