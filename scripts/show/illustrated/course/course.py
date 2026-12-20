"""An illustrated course film for one Microsoft exam, from specs/<slug>.json and its voice (voice/<slug>.timing.json).

Scenes, by line id prefix: st (the story), jk ("they said... in reality", the skill areas land on the slab),
a1..a6 (one scene per skill area), ex (the exam), en (the ending: coming soon on our channel).
    python3 course.py <slug> plan | stills t1,t2 | film <part> <parts>
"""
import json, math, random, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import kit as K
from kit import W, H, FPS, INK, BLUE, YEL, WHITE, clamp, eoc, eio, eob, prog, put, art, card, text_im, pop_in, dust, sparkles, shake, camera, font

ROOT = K.ROOT
SLUG = sys.argv[1]
SPEC = json.loads((ROOT / 'specs' / f'{SLUG}.json').read_text())
TM = json.loads((ROOT / 'voice' / f'{SLUG}.timing.json').read_text())
P = SPEC['art']                       # this course's picture names
LINES = {l['id']: l for l in TM['lines']}
DUR = TM['duration']
XF = 0.45
EV = K.EVENTS


def cue(lid, word=None, nth=0, at='start'):
    ln = LINES[lid]
    if word is None: return ln[at]
    key = word.lower()
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'()').startswith(key)]
    if not hits: raise KeyError(f'{word!r} not in {lid}: {ln["text"]}')
    return hits[min(nth, len(hits) - 1)][at]


def once(T, t0, kind, pan=0.0):
    if abs(T - t0) < 0.5 / FPS: K.ev(t0, kind, pan)


# ---------------- scenes in time order ----------------
order = []
for l in TM['lines']:
    p = l['id'].split('l')[0]
    if not order or order[-1] != p: order.append(p)
START = {}
for i, p in enumerate(order):
    first = next(l for l in TM['lines'] if l['id'].startswith(p + 'l'))
    START[p] = 0.0 if i == 0 else first['start'] - 0.45
END = {p: (START[order[i + 1]] if i + 1 < len(order) else DUR) for i, p in enumerate(order)}
plines = lambda p: [l for l in TM['lines'] if l['id'].startswith(p + 'l')]


# ---------------- pieces ----------------
_c = {}
def icon(i, size=200):
    """The i-th icon of this course's icon sheet (3 across, 2 down), trimmed and scaled."""
    k = ('icon', i, size)
    if k in _c: return _c[k]
    sh = Image.open(K.ART / f"{P['icons']}.png").convert('RGBA')
    cw, ch = sh.width // 3, sh.height // 2
    c = sh.crop(((i % 3) * cw, (i // 3) * ch, (i % 3 + 1) * cw, (i // 3 + 1) * ch))
    c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    c.thumbnail((size, size), Image.LANCZOS)
    _c[k] = c; return c


def wrap(text, f, width):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1))); out, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width or not cur: cur = t
        else: out.append(cur); cur = w
    if cur: out.append(cur)
    return out


def hexbadge(size, code, sub):
    k = ('hex', size, code, sub)
    if k in _c: return _c[k]
    s = size; im = Image.new('RGBA', (s + 30, s + 34), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy, r = s / 2 + 6, s / 2 + 6, s / 2
    pts = [(cx + r * math.sin(math.pi / 3 * k), cy - r * math.cos(math.pi / 3 * k)) for k in range(6)]
    d.polygon([(x + 10, y + 14) for x, y in pts], fill=(0, 0, 0, 90))
    grad = Image.new('RGBA', im.size); gd = ImageDraw.Draw(grad)
    for yy in range(im.height):
        q = yy / im.height; gd.line([(0, yy), (im.width, yy)], fill=(int(59 + 49 * q), int(130 - 50 * q), int(246 - 20 * q), 255))
    mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).polygon(pts, fill=255); im.paste(grad, (0, 0), mask)
    d.polygon(pts, outline=INK, width=7)
    ri = r * 0.84; d.polygon([(cx + ri * math.sin(math.pi / 3 * k), cy - ri * math.cos(math.pi / 3 * k)) for k in range(6)], outline=(255, 255, 255, 150), width=3)
    d.text((cx, cy - r * 0.34), 'MICROSOFT', font=font(int(s * 0.075), 600), fill=(255, 255, 255, 230), anchor='mm')
    f = int(s * 0.25)
    while d.textlength(code, font=font(f, 700)) > s * 0.78: f -= 2
    d.text((cx, cy + r * 0.02), code, font=font(f, 700), fill=WHITE, anchor='mm', stroke_width=3, stroke_fill=(40, 60, 160))
    for i, line in enumerate(wrap(sub, font(int(s * 0.07), 600), s * 0.62)[:2]):
        d.text((cx, cy + r * 0.36 + i * s * 0.085), line, font=font(int(s * 0.07), 600), fill=WHITE, anchor='mm')
    _c[k] = im; return im


def ribbon(text, size, fill=YEL, rot=-2):
    k = ('rib', text, size, fill, rot)
    if k in _c: return _c[k]
    f = font(size, 700); d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), text, font=f); w, h = r - l + 50, b - t + 30
    im = Image.new('RGBA', (w + 16, h + 16), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((8, 10, w + 8, h + 10), 14, fill=(0, 0, 0, 100))
    dd.rounded_rectangle((2, 2, w, h), 14, fill=fill, outline=INK, width=6)
    dd.text((27 - l, 17 - t), text, font=f, fill=INK)
    _c[k] = im.rotate(rot, resample=Image.BICUBIC, expand=True); return _c[k]


def area_card(i, w=340, h=126):
    """A load on the slab: the area's icon and its short name."""
    k = ('ac', i)
    if k in _c: return _c[k]
    a = SPEC['areas'][i]
    im = Image.new('RGBA', (w + 12, h + 14), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 11, w + 8, h + 11), 18, fill=(0, 0, 0, 95))
    d.rounded_rectangle((2, 2, w, h), 18, fill=WHITE, outline=INK, width=5)
    ic = icon(a['icon'], 100); im.alpha_composite(ic, (14 + (100 - ic.width) // 2, (h - ic.height) // 2 + 2))
    tx = 124; cw = w - tx - 12
    words = a['short'].split()
    lines = [a['short']] if d.textlength(a['short'], font=font(40, 700)) <= cw or len(words) == 1 else [' '.join(words[:len(words) // 2 + len(words) % 2]), ' '.join(words[len(words) // 2 + len(words) % 2:])]
    size = 40
    while any(d.textlength(x, font=font(size, 700)) > cw for x in lines): size -= 1
    if len(lines) == 1: d.text((tx, h / 2 + 2), lines[0], font=font(size, 700), fill=INK, anchor='lm')
    else:
        d.text((tx, h / 2 - 17), lines[0], font=font(size, 700), fill=INK, anchor='lm')
        d.text((tx, h / 2 + 22), lines[1], font=font(size, 700), fill=BLUE, anchor='lm')
    _c[k] = im; return im


def chip(text, i):
    k = ('chip', text)
    if k in _c: return _c[k]
    f = font(40, 600); lines = wrap(text, f, 820)
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    w = int(max(d.textlength(x, font=f) for x in lines)) + 130; h = 30 + 50 * len(lines)
    im = Image.new('RGBA', (w + 14, h + 14), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((8, 10, w + 8, h + 10), 22, fill=(0, 0, 0, 80))
    dd.rounded_rectangle((2, 2, w, h), 22, fill=WHITE, outline=INK, width=4)
    col = ACC[i % len(ACC)]
    dd.ellipse((22, h / 2 - 24, 70, h / 2 + 24), fill=col, outline=INK, width=3)
    dd.line([(34, h / 2), (43, h / 2 + 10), (59, h / 2 - 9)], fill=WHITE, width=6, joint='curve')
    for j, x in enumerate(lines): dd.text((92, 17 + 50 * j), x, font=f, fill=INK)
    _c[k] = im; return im


ACC = [(31, 111, 235), (14, 150, 130), (124, 77, 230), (225, 140, 20), (40, 160, 70), (220, 60, 90)]


def veil(c, a=110, col=(255, 252, 244)):
    return Image.alpha_composite(c, Image.new('RGBA', (W, H), col + (a,)))


# =====================================================================================
def s_story(T):
    c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H)); ls = plines('st'); t0 = START['st']; dur = END['st'] - t0
    K.pan_bg(c, P['bg'], T, dx=45, dy=8, scale=1.18)
    put(c, art(P['char'], 620), 560 + (2 + 3 * clamp((T - t0) / dur)) * math.sin(T * 29), 1090 + 4 * math.sin(T * 2), anchor=(0.5, 1.0))
    kt = ls[0]['start']
    kicker(over, T, kt - 0.3, SPEC['kicker'], y=96)
    slots = [(1360, 300, 'left'), (1450, 520, 'left'), (1260, 720, 'left'), (1500, 160, 'left'), (380, 220, 'right')]
    for i, b in enumerate(SPEC['bubbles']):
        tb = cue(b[0], b[1]) - 0.1; x, y, tail = slots[i % len(slots)]
        if T >= tb:
            pop_in(over, K.bubble(b[2], 38, tail), x, y + 5 * math.sin(T * 2 + i), T, tb, alpha=1 - prog(T, ls[-1]['start'] - 0.2, 0.4))
            once(T, tb, 'pop', (x - 960) / 1200)
    # the last line names the exam: its badge
    tc = cue(ls[-1]['id'], SPEC['code_word'])
    if T >= tc - 0.2:
        c = veil(c, int(90 * eoc(prog(T, ls[-1]['start'] - 0.2, 0.5))))
        pop_in(over, hexbadge(360, SPEC['code'], SPEC['badge_sub']), 1400, 560, T, tc - 0.2, rot0=-8)
        sparkles(over, T, tc + 0.1, 1400, 560, n=12, rad=280, seed=3)
        once(T, tc - 0.2, 'whoosh', 0.4); once(T, tc + 0.1, 'chime', 0.4)
    c = camera(c, 1.0 + 0.05 * eio((T - t0) / dur), fx=W / 2, fy=H * 0.6)
    c.alpha_composite(over); return c


def kicker(over, T, t0, text, y=96, colour=INK):
    im = text_im(text, 58, colour); p = prog(T, t0, 0.4)
    put(over, im, W / 2, y + 30 * (1 - eoc(p)), alpha=p, anchor=(0.5, 0.5))


# =====================================================================================
RS = 600
def strain():
    if 'rs' in _c: return _c['rs']
    rs = Image.open(K.ART / 'robot_strain.png').convert('RGBA'); bb = rs.getbbox(); rs = rs.crop(bb)
    f = RS / rs.height; rs = rs.resize((int(rs.width * f), RS), Image.LANCZOS)
    _c['rs'] = (rs, int((200 - bb[1]) * f)); return _c['rs']


def s_joke(T):
    c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H)); ls = plines('jk'); t0 = START['jk']
    K.pan_bg(c, 'bg', T, dx=30, dy=8, scale=1.42, base=(0.5, 0.79))
    T_IN = ls[1]['start'] - 0.1
    areas = SPEC['areas']; lands = [cue(a['land'][0], a['land'][1]) for a in areas]
    n = sum(1 for x in lands if T >= x)
    sx = sy = 0
    for x in lands:
        dx, dy = shake(T, x + 0.2, 9); sx += dx; sy += dy
    dx, dy = shake(T, T_IN, 20, 0.6); sx += dx; sy += dy
    if T < T_IN:
        put(c, art("robot_happy", 600), W / 2, 1060, scale=(1, 1 + 0.012 * math.sin(T * 3.2)))
    else:
        rs, seat_off = strain()
        rise = (1 - eob(prog(T, T_IN, 0.5), 1.4)) * 160
        top = H + 40 - RS + rise
        if n: put(c, art('cracks', None, 640), W / 2, 1060, alpha=min(1, 0.3 + n / len(areas)), scale=0.45 + 0.55 * n / len(areas), anchor=(0.5, 0.5))
        trem = (0.8 + 0.8 * n) * math.sin(T * 47)
        c.alpha_composite(rs, (int(W / 2 - rs.width / 2 + trem), int(top)))
        seat = top + seat_off
        per = 3 if len(areas) != 4 else 2
        for i, a in enumerate(areas):
            if T < lands[i] - 0.35: continue
            row, col = divmod(i, per); cols = min(per, len(areas) - row * per)
            x = W / 2 + (col - (cols - 1) / 2) * 360 + trem
            y = seat - 2 - row * 130
            p = prog(T, lands[i] - 0.35, 0.5); fall = -(1 - p ** 2) * 800 if p < 1 else 0
            land = prog(T, lands[i] + 0.15, 0.35); sq = 1 - 0.15 * math.sin(math.pi * land) * (1 - land) if 0 < land < 1 else 1
            put(c, area_card(i), x, y + fall, scale=(2 - sq, sq), anchor=(0.5, 1.0), rot=(-1.5, 1, -1)[col % 3] * (1 if row else -1))
            dust(c, T, lands[i] + 0.15, x, seat, n=5, spread=120, seed=i)
            once(T, lands[i] - 0.38, 'whoosh_s', (x - 960) / 1200); once(T, lands[i] + 0.15, 'thud', (x - 960) / 1200)
        dust(c, T, T_IN + 0.15, W / 2, 1050, n=9, spread=420, seed=99)
        once(T, T_IN - 0.3, 'whoosh', 0); once(T, T_IN + 0.05, 'thud_big', 0)
    # the headline: what they said, then "meanwhile, in reality"
    said = SPEC['said']; words = said.split()
    l1 = ls[0]; ws = l1['words']
    e = eio(prog(T, T_IN, 0.45)); g = 1 - 0.3 * e
    hf = 80 if len(said) < 34 else 66
    lines = wrap(said, font(hf, 700), 1500)
    y = 150 - 70 * e
    shown = clamp((T - l1['start'] + 0.2) / max(0.6, (l1['end'] - l1['start']) * 0.75))
    for j, ln in enumerate(lines):
        p = clamp(shown * len(lines) - j)
        if p > 0: put(over, text_im(ln, hf, INK), W / 2, y + j * (hf + 18) * g, alpha=p, scale=(0.75 + 0.25 * eob(p)) * g, anchor=(0.5, 0.5))
    yb = y + len(lines) * (hf + 18) * g
    p2 = prog(T, l1['end'] - 0.5, 0.35)
    put(over, ribbon('THEY SAID...', 44, fill=WHITE, rot=2), W / 2, yb + 10, alpha=p2 * (1 - e), scale=0.7 + 0.3 * eob(p2), anchor=(0.5, 0.5))
    if T >= T_IN:
        bp = prog(T, T_IN, 0.35)
        put(over, ribbon('MEANWHILE, IN REALITY:', 50), W / 2, yb + 18, alpha=bp, scale=1.5 - 0.5 * eob(bp), anchor=(0.5, 0.5), rot=-6 * (1 - bp))
    c = camera(c, 1.0 + 0.04 * eio(prog(T, t0, END['jk'] - t0)), fy=620, sx=sx, sy=sy)
    c.alpha_composite(over); return c


# =====================================================================================
def s_area(T, k):
    p_ = f'a{k + 1}'; a = SPEC['areas'][k]; ls = plines(p_); t0 = START[p_]; dur = END[p_] - t0
    c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H))
    K.pan_bg(c, P['bg'], T + 20 * k, dx=40, dy=8, scale=1.3, base=(0.2 + 0.15 * k, 0.5))
    c = veil(c.filter(ImageFilter.GaussianBlur(3)), 150)
    # progress: one dot for each area
    na = len(SPEC['areas']); d = ImageDraw.Draw(over)
    for j in range(na):
        x = W / 2 + (j - (na - 1) / 2) * 46; on = j <= k
        d.ellipse((x - 13, 58 - 13, x + 13, 58 + 13), fill=ACC[j % 6] if on else (255, 255, 255), outline=INK, width=3)
    # the big card on the left: icon, name, weight
    p = eoc(prog(T, t0 + 0.1, 0.6)); bob = 6 * math.sin(T * 1.7)
    k2 = ('bigcard', k)
    if k2 not in _c:
        im = Image.new('RGBA', (700, 760), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
        dd.rounded_rectangle((14, 18, 690, 750), 40, fill=(0, 0, 0, 80))
        dd.rounded_rectangle((2, 2, 676, 734), 40, fill=WHITE, outline=INK, width=6)
        dd.rounded_rectangle((2, 2, 676, 70), 40, fill=ACC[k % 6], outline=INK, width=6)
        dd.rectangle((8, 40, 670, 68), fill=ACC[k % 6])
        dd.text((339, 38), f'Skill area {k + 1} of {na}', font=font(34, 700), fill=WHITE, anchor='mm')
        ic = icon(a['icon'], 300); im.alpha_composite(ic, (339 - ic.width // 2, 100 + (300 - ic.height) // 2))
        f = 52; nl = wrap(a['name'], font(f, 700), 620)
        while len(nl) > 3: f -= 4; nl = wrap(a['name'], font(f, 700), 620)
        for j, x in enumerate(nl): dd.text((339, 455 + j * (f + 10)), x, font=font(f, 700), fill=INK, anchor='mm')
        dd.rounded_rectangle((150, 640, 528, 712), 36, fill=YEL, outline=INK, width=4)
        dd.text((339, 676), f"{a['weight']} of the exam", font=font(34, 700), fill=INK, anchor='mm')
        _c[k2] = im
    put(c, _c[k2], 60 + 360 - 700 * (1 - p), 560 + bob, anchor=(0.5, 0.5), rot=-2 * (1 - p))
    once(T, t0 + 0.1, 'whoosh_s', -0.5)
    # the points, one by one on their words
    pts = a['chips']; ys = []
    hs = [chip(x[2], k).height for x in pts]; total = sum(hs) + 22 * (len(hs) - 1); y = 560 - total / 2
    for j, (lid, w, txt) in enumerate(pts):
        tc = cue(lid, w) - 0.15; im = chip(txt, k)
        if T >= tc:
            q = prog(T, tc, 0.4)
            put(over, im, 830 + 120 * (1 - eoc(q)), y + im.height / 2, alpha=clamp(q * 2.5), anchor=(0, 0.5))
            once(T, tc, 'pop', 0.4)
        y += im.height + 22
    c = camera(c, 1.0 + 0.03 * eio((T - t0) / dur), fy=H * 0.5)
    c.alpha_composite(over); return c


# =====================================================================================
STEP_FRAC = [(0.18, 0.80), (0.34, 0.64), (0.50, 0.48), (0.66, 0.34), (0.70, 0.29)]
def s_exam(T):
    c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H)); ls = plines('ex'); t0 = START['ex']; dur = END['ex'] - t0
    K.pan_bg(c, 'bg', T, dx=30, dy=6, scale=1.42, base=(0.5, 0.35))
    st = art('s5_stairs', 760); SX, SY = W / 2 + 330, 1075
    put(c, st, SX, SY + 500 * (1 - eoc(prog(T, t0, 0.8))), anchor=(0.5, 1.0))
    ox, oy = SX - st.width / 2, SY - st.height
    steps = [(ox + fx * st.width, oy + fy * st.height) for fx, fy in STEP_FRAC]
    medal = (ox + 0.86 * st.width, oy + 0.10 * st.height)
    path = [(ox - 110, SY)] + [(x + 30, y + 8) for x, y in steps]
    hops = [t0 + 0.8 + (dur - 2.5) * j / 5 for j in range(5)]
    j = sum(1 for h in hops if T >= h)
    if j == 0: x, y = path[0]
    else:
        a_, b_ = path[j - 1], path[j]; q = eio(prog(T, hops[j - 1], 0.45))
        x = a_[0] + (b_[0] - a_[0]) * q; y = a_[1] + (b_[1] - a_[1]) * q - 90 * math.sin(math.pi * q)
        once(T, hops[j - 1] + 0.42, 'step', 0.3)
    tm = ls[1]['start']
    if T >= tm - 0.2:
        g = 0.5 + 0.5 * math.sin(T * 4)
        glow = Image.new('RGBA', (W, H)); ImageDraw.Draw(glow).ellipse((medal[0] - 160, medal[1] - 160, medal[0] + 160, medal[1] + 160), fill=(255, 230, 120, int(90 + 60 * g)))
        c = Image.alpha_composite(c, glow.filter(ImageFilter.GaussianBlur(40)))
        sparkles(c, T, tm, medal[0], medal[1], n=12, rad=240, seed=8)
    put(c, art('robot_happy', 250), x, y, scale=(1, 1 + 0.02 * math.sin(T * 5)), anchor=(0.5, 1.0))
    E = SPEC['exam']
    cards = [(ls[0]['start'], [(f"Exam {SPEC['code']}", 56, 700, BLUE)] + [(x, 34, 600, INK) for x in wrap(E['title'], font(34, 600), 640)], 170),
             (ls[1]['start'], [(E['cert_kicker'], 30, 600, BLUE)] + [(x, 40, 700, INK) for x in wrap(E['cert'], font(40, 700), 640)] + ([(E['level'], 30, 600, (225, 140, 20))] if E.get('level') else []), 470)]
    if len(ls) > 2 and E.get('course'):
        cards.append((ls[2]['start'], [('Microsoft\'s official course', 30, 600, BLUE), (E['course'], 40, 700, INK)], 790))
    for i, (tc, lines, cy) in enumerate(cards):
        pop_in(over, card(lines, pad=(34, 16), radius=26), 470, cy, T, tc - 0.15, rot0=-4 if i % 2 else 4)
        once(T, tc - 0.15, 'pop', -0.4)
        if i == 1: once(T, tc, 'chime', 0.4)
    c = camera(c, 1.0 + 0.04 * eio((T - t0) / dur), fx=W * 0.55, fy=H * 0.5)
    c.alpha_composite(over); return c


# =====================================================================================
def s_end(T):
    c = Image.new('RGBA', (W, H)); over = Image.new('RGBA', (W, H)); ls = plines('en'); t0 = START['en']
    K.pan_bg(c, P['bg'], T, dx=40, dy=8, scale=1.18)
    put(c, art(P['char_happy'], 620), 520 + 6 * math.sin(T * 1.5), 1090, anchor=(0.5, 1.0))
    sparkles(c, T, t0 + 0.4, 520, 560, n=12, rad=300, seed=31)
    l2 = ls[-1]['start'] - 0.2
    if T >= l2:
        p = prog(T, l2, 0.6)
        c = veil(c.filter(ImageFilter.GaussianBlur(4 * eoc(p))), int(120 * eoc(p)), (255, 250, 235))
        put(c, art(P['char_happy'], 440), 260, 1090 + 200 * (1 - eob(p)), anchor=(0.5, 1.0))
        sub = cue(ls[-1]['id'], 'Subscribe'); bell = cue(ls[-1]['id'], 'bell')
        put(c, endcard(T >= sub + 0.1, T >= bell), W / 2 + 170, H / 2 + 300 * (1 - eob(p, 1.2)), alpha=clamp(p * 2), anchor=(0.5, 0.5))
        if T >= bell:   # the bell rings
            q = T - bell; r = 14 * math.sin(q * 22) * math.exp(-q * 1.2) if q < 4 else 0
            b = art('bell', 150); put(c, b, W / 2 + 170 + 330, H / 2 + 300 * (1 - eob(p, 1.2)) + 140, rot=r, anchor=(0.5, 0.5))
            sparkles(c, T, bell + 0.1, W / 2 + 500, H / 2 + 140, n=10, rad=160, seed=41)
        once(T, l2, 'whoosh', 0); once(T, sub + 0.1, 'click', 0.2); once(T, bell, 'ding', 0.4)
    c.alpha_composite(over); return c


def endcard(subbed, rung):
    k = ('end', subbed, rung)
    if k in _c: return _c[k]
    im = Image.new('RGBA', (1240, 700), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((14, 18, 1234, 696), 42, fill=(0, 0, 0, 70))
    d.rounded_rectangle((0, 0, 1220, 678), 42, fill=WHITE, outline=INK, width=6)
    logo = Image.open(K.LOGO).convert('RGBA'); logo = logo.resize((int(logo.width * 0.55), int(logo.height * 0.55)), Image.LANCZOS)
    im.alpha_composite(logo, (610 - logo.width // 2, 18))
    d.rounded_rectangle((420, 178, 800, 232), 27, fill=(255, 236, 205), outline=INK, width=3)
    d.text((610, 205), 'Coming soon', font=font(34, 700), fill=(200, 110, 10), anchor='mm')
    d.text((610, 275), 'on our YouTube channel', font=font(38, 600), fill=(70, 80, 100), anchor='mm')
    f = 58; tl = wrap(f"{SPEC['code']}: {SPEC['exam']['title']}", font(f, 700), 1080)
    while len(tl) > 2: f -= 4; tl = wrap(f"{SPEC['code']}: {SPEC['exam']['title']}", font(f, 700), 1080)
    for j, x in enumerate(tl): d.text((610, 350 + j * (f + 10)), x, font=font(f, 700), fill=BLUE, anchor='mm')
    yb = 540
    if subbed: d.rounded_rectangle((150, yb - 45, 490, yb + 45), 45, fill=(230, 232, 238), outline=INK, width=4); d.text((320, yb), 'Subscribed', font=font(40, 700), fill=INK, anchor='mm')
    else: d.rounded_rectangle((150, yb - 45, 490, yb + 45), 45, fill=(225, 40, 40), outline=INK, width=4); d.text((320, yb), 'Subscribe', font=font(40, 700), fill=WHITE, anchor='mm')
    d.rounded_rectangle((530, yb - 45, 1000, yb + 45), 45, fill=YEL if rung else (255, 244, 190), outline=INK, width=4)
    d.text((765, yb), 'Bell on for early access', font=font(34, 700), fill=INK, anchor='mm')
    _c[k] = im; return im


RENDER = {'st': s_story, 'jk': s_joke, 'ex': s_exam, 'en': s_end}
for i in range(6): RENDER[f'a{i + 1}'] = (lambda k: (lambda T: s_area(T, k)))(i)


def frame(T):
    for i, p in enumerate(order):
        if T < END[p] or i == len(order) - 1:
            im = RENDER[p](T)
            if i + 1 < len(order) and T > END[p] - XF:
                q = eio((T - (END[p] - XF)) / XF); im = Image.blend(im, RENDER[order[i + 1]](START[order[i + 1]]), q)
            break
    fin = clamp(T / 0.4); fout = clamp((DUR - T) / 0.8)
    if min(fin, fout) < 1: im = Image.blend(Image.new('RGBA', (W, H), WHITE + (255,)), im, min(fin, fout))
    return im.convert('RGB')


if __name__ == '__main__':
    mode = sys.argv[2]
    out = ROOT / 'out' / SLUG; out.mkdir(parents=True, exist_ok=True)
    if mode == 'plan':
        print(SLUG, 'duration', DUR, {p: (round(START[p], 1), round(END[p] - START[p], 1)) for p in order})
        for a in SPEC['areas']: cue(a['land'][0], a['land'][1]); [cue(x[0], x[1]) for x in a['chips']]
        for b in SPEC['bubbles']: cue(b[0], b[1])
        cue(plines('st')[-1]['id'], SPEC['code_word']); cue(plines('en')[-1]['id'], 'Subscribe'); cue(plines('en')[-1]['id'], 'bell')
        print('cues ok')
    elif mode == 'stills':
        for x in sys.argv[3].split(','):
            T = float(x); frame(T).save(out / f'still-{T:07.2f}.jpg', quality=86)
    elif mode == 'film':
        part, parts = int(sys.argv[3]), int(sys.argv[4])
        n = int(DUR * FPS); a, b = n * part // parts, n * (part + 1) // parts
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', str(out / f'part{part}.mp4')], stdin=subprocess.PIPE)
        for i in range(a, b):
            ff.stdin.write(frame(i / FPS).tobytes())
            if (i - a) % 600 == 0: print(SLUG, 'part', part, i - a, '/', b - a, flush=True)
        ff.stdin.close(); ff.wait()
        (out / f'events{part}.json').write_text(json.dumps(K.EVENTS))
