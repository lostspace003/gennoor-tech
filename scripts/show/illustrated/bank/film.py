"""Bank Watch: the Bank of Maharashtra attack (news), then a team of AI agents keeping watch (AI-500). Indian miniature painting.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {s: 0.6 for s in SCENES}; PRE['s1'] = 1.2
EXTRA = {s: 0.9 for s in SCENES}; EXTRA['s8'] = 12.0; EXTRA['s2'] = 1.2; EXTRA['s5'] = 1.2
TURN = 1.0
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'bank-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += TURN
TOTAL = t
FLOOR = H - IN - 20


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    if not hits: print('NO CUE', s, li, word); return PRE[s] + ln['start']
    return PRE[s] + hits[min(nth, len(hits) - 1)][at]


def figure(c, name, x, h, t, ph=0.0, y=FLOOR, alpha=1.0, flip=False, bob=3):
    put(c, art(name, h, flip=flip), x, y + wob(t, bob, 0.3, ph), alpha=alpha)


def enter(c, name, x, h, t, t0, y=FLOOR, frm=-1, dur=0.9, flip=False, ph=0.0):
    """Slides in from the side of the page and settles, like a cut-out figure set onto the painting."""
    if t < t0: return
    q = eoc(prog(t, t0, dur))
    sx = x + frm * (1 - q) * 700
    put(c, art(name, h, flip=flip), sx, y + wob(t, 3, 0.3, ph), alpha=clamp((t - t0) / 0.25))


ROAD = [(0.268, 0.50), (0.29, 0.56), (0.31, 0.61), (0.285, 0.68), (0.31, 0.75), (0.40, 0.83), (0.52, 0.90), (0.62, 0.97)]


def road_pos(u):
    """A point along the road from the fort gate down the hill, as fractions of the background picture."""
    u = clamp(u) * (len(ROAD) - 1); i = min(int(u), len(ROAD) - 2); f = u - i
    return lerp(ROAD[i][0], ROAD[i + 1][0], f), lerp(ROAD[i][1], ROAD[i + 1][1], f)


def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    z = eio(t / D)
    cam = (0.12 + 0.06 * z, 0.35 + 0.12 * z, 1.05 + 0.2 * z)
    bg(c, 'bg_fort_night', *cam)
    stars(c, t, 50, 0.3)
    gx, gy = bgmap('bg_fort_night', *cam, 0.268, 0.39)
    glow(c, gx, gy, 110, SAFF, int(90 + 40 * math.sin(t * 7)))
    # carts keep leaving the gate and going down the road
    for k in range(14):
        st = 0.3 + k * 1.1
        u = (t - st) / 7.0
        if 0 <= u <= 1:
            x, y = bgmap('bg_fort_night', *cam, *road_pos(u)); sc = lerp(0.45, 1.25, u) * cam[2]
            put(c, art('cart', int(120 * sc)), x, y, alpha=clamp(u * 8) * clamp((1 - u) * 6))
    label(c, [('14 to 17 December', 50, LAPIS), ('Pune', 40, VERM)], 1420, 260, t, cue(s, 1, 'fourteenth') - 0.2, cue(s, 2) - 0.2)
    if t >= cue(s, 3) - 0.3:
        coins_rain(c, t, cue(s, 3) - 0.3, 50)
        label(c, [('\u20b992.5 crore', 96, VERM), ('as reported', 38, INK, 'body')], 1300, 330, t, cue(s, 3, 'About') - 0.1)
    return c


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    t4 = cue(s, 4) - 0.5
    if t < t4 + 0.8:
        bg(c, 'bg_treasury', 0.4 + 0.2 * eio(t / D), 0.5, 1.12)
        dust(c, t)
        label(c, [('What the police have said', 52, LAPIS)], W / 2, 170, t, 0.3, cue(s, 2) - 0.3)
        # the seal: the one-time password
        ts = cue(s, 2, 'one') - 0.3
        if t >= ts:
            glow(c, 960, 520, 200, (80, 220, 210), 90)
            stolen = cue(s, 2, 'codes') - 0.2
            if t < stolen + 0.2:
                pop(c, art('seal', 300), 960, 520, t, ts)
            label(c, [('One-time password', 48, LAPIS), ('meant to prove a payment is genuine', 36, INK, 'body')], 960, 220, t, ts + 0.2, cue(s, 3) - 0.3)
            enter(c, 'thieves', 560, 420, t, cue(s, 2, 'Attackers') - 0.2, frm=-1, dur=1.4)
            if t >= stolen:   # the seal is carried off by the thieves
                q = eio(prog(t, stolen, 1.4))
                put(c, art('seal', 160), lerp(960, 640, q), lerp(520, 640, q), alpha=1 - 0.2 * q, anchor=(0.5, 0.5), rot=20 * q)
        # the two accounts
        t3 = cue(s, 3) - 0.3
        if t >= t3:
            c.alpha_composite(Image.new('RGBA', (W, H), (20, 14, 30, int(110 * prog(t, t3, 0.6)))))
            pop(c, art('sack', 360), 640, 560, t, cue(s, 3, 'eighty') - 0.2)
            label(c, [('₹88 crore', 72, VERM), ('state rural roads scheme', 38, INK, 'body')], 640, 820, t, cue(s, 3, 'eighty') - 0.1)
            pop(c, art('sack', 220), 1300, 600, t, cue(s, 3, 'three') - 0.2)
            label(c, [('₹3.5 crore', 64, VERM), ("cricket board", 38, INK, 'body')], 1300, 820, t, cue(s, 3, 'three') - 0.1)
    if t >= t4:
        q = prog(t, t4, 0.8)
        cc = Image.new('RGBA', (W, H)); bg(cc, 'bg_plains', 0.5, 0.55, 1.08 + 0.05 * prog(t, t4, D - t4)); stars(cc, t, 40, 0.15)
        # money spreads out across eleven hundred accounts
        r = np.random.default_rng(3); dots = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(dots)
        tg = cue(s, 4, 'spread') - 0.2
        n = int(1100 * eoc(prog(t, tg, 3.2)))
        P = r.uniform((IN + 30, 260), (W - IN - 30, H - IN - 30), (1100, 2))
        for i in range(n):
            x, y = P[i]
            d.ellipse((x - 7, y - 7, x + 7, y + 7), fill=(255, 196, 60, 255), outline=(255, 240, 190, 255), width=2)
        if n: cc.alpha_composite(dots.filter(ImageFilter.GaussianBlur(5))); cc.alpha_composite(dots)
        put(cc, art('sack', 160), W / 2, H / 2 + 60, anchor=(0.5, 0.5), alpha=1 - prog(t, tg, 1.5))
        if t >= tg:
            label(cc, [(f'{min(n, 1100):,} accounts', 64, VERM), ('nearly, the reports say', 34, INK, 'body')], W / 2, 170, t, tg + 0.2)
        t5 = cue(s, 5) - 0.2
        label(cc, [('Ordinary customers not affected', 40, MALA)], 620, H - 190, t, t5, None, 40)
        label(cc, [('Still under investigation', 40, LAPIS)], 1340, H - 190, t, cue(s, 5, 'how') - 0.1, None, 40)
        cc.putalpha(int(255 * q)) if q < 1 else None
        c.alpha_composite(cc)
    return c


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_gate', 0.5, 0.5, 1.1 + 0.06 * eio(t / D))
    glow(c, 1450, 380, 110, SAFF, int(100 + 40 * math.sin(t * 6)))
    tq = cue(s, 2) - 0.3
    figure(c, 'gatekeeper', 1380, 600, t, bob=2, flip=True)
    label(c, [('We don\u2019t know every detail yet', 46, LAPIS)], W / 2, 170, t, 0.4, cue(s, 2) - 0.3)
    if t >= tq:
        pop(c, art('seal', 120), 1170, 600, t, tq)
        label(c, [('Is the code right?', 58, LAPIS)], 620, 330, t, tq + 0.1, cue(s, 4) - 0.3)
        pop(c, tick(90), 960, 330, t, cue(s, 2, 'right') + 0.1, t1=cue(s, 4) - 0.3)
    t2 = cue(s, 3, 'second') - 0.3
    if t >= t2:
        label(c, [('Is any of this normal?', 58, VERM)], 620, 520, t, t2, cue(s, 4) - 0.3)
        pulse = 0.85 + 0.15 * math.sin(t * 7)
        if t < cue(s, 4) - 0.3: put(c, mark(90, VERM, '?'), 1000, 520, scale=pulse, anchor=(0.5, 0.5), alpha=clamp((t - t2 - 0.3) * 3))
    t4 = cue(s, 4) - 0.3
    if t >= t4:
        c.alpha_composite(Image.new('RGBA', (W, H), (20, 14, 30, int(120 * prog(t, t4, 0.5)))))
        for i, (w, big, small) in enumerate([('Huge', '₹ crores', 'huge sums'), ('thousand', '1,100', 'new accounts'), ('four', '4 days', 'from 14 to 17 December')]):
            label(c, [(big, 70, VERM), (small, 36, INK, 'body')], 480 + i * 480, 460, t, cue(s, 4, w) - 0.2)
        label(c, [('Loud, if someone is watching', 50, LAPIS)], W / 2, 720, t, cue(s, 4, 'loud') - 0.2)
    return c


AGENTS = [('a_watch', 'Knows normal'), ('a_count', 'Counts'), ('a_keys', 'Checks identity')]


def rhythm(c, x, y, w, h, t, t0, spike_t):
    """A gold line of an account's usual payments, small and regular, then one huge vermilion spike."""
    if t < t0: return
    d = ImageDraw.Draw(c); n = 26; q = prog(t, t0, 1.6)
    d.rounded_rectangle((x - 20, y - h - 30, x + w + 20, y + 26), 22, fill=IVORY + (235,), outline=GOLD, width=4)
    for i in range(int(n * q)):
        bx = x + i * w / n; bh = h * (0.18 + 0.12 * ((i * 7) % 5) / 5)
        d.rectangle((bx, y - bh, bx + w / n * 0.55, y), fill=GOLD)
    if t >= spike_t:
        p = eob(prog(t, spike_t, 0.5)); bx = x + w - w / n * 0.8
        d.rectangle((bx, y - h * 1.0 * p, bx + w / n * 0.9, y), fill=VERM)


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_ramparts', 0.3 + 0.4 * eio(t / D), 0.5, 1.12)
    c.alpha_composite(Image.new('RGBA', (W, H), (30, 18, 40, int(90 * prog(t, cue(s, 1, 'team') - 0.5, 1.0)))))
    label(c, [('A team of AI agents', 60, LAPIS), ('each with one job, checking each other', 38, INK, 'body')], W / 2, 170, t, cue(s, 1, 'team') - 0.3, cue(s, 2) - 0.3)
    xs = [420, 960, 1500]
    tw_ = cue(s, 2) - 0.4; tc = cue(s, 3) - 0.4; tk = cue(s, 4) - 0.4
    # preview: three figures in silhouette, then each comes alive in turn
    if t >= cue(s, 1, 'team'):
        for i, (n, _) in enumerate(AGENTS):
            alive = [tw_, tc, tk][i]
            if t < alive: figure(c, n, xs[i], 520, t, ph=i, alpha=0.4 * clamp((t - cue(s, 1, 'team')) * 2))
    if t >= tw_:
        glow(c, xs[0], FLOOR - 260, 300, SAFF, 70); figure(c, 'a_watch', xs[0], 560, t)
        label(c, [('Knows normal', 46, LAPIS)], xs[0], 400, t, tw_ + 0.2, None, 46)
        rhythm(c, 250, 330, 360, 120, t, cue(s, 2, 'rhythm') - 0.3, cue(s, 3, 'Eleven') - 0.1)
    if t >= tc:
        glow(c, xs[1], FLOOR - 230, 280, SAFF, 70); figure(c, 'a_count', xs[1], 470, t, ph=1)
        label(c, [('Counts', 46, LAPIS)], xs[1], 470, t, tc + 0.2, None, 46)
        te = cue(s, 3, 'Eleven') - 0.2
        if t >= te:
            n = int(1100 * eoc(prog(t, te, 1.6)))
            label(c, [(f'{n:,} new names', 50, VERM) if n < 1100 else ('1,100 new names', 50, VERM), ('in 4 days', 36, INK, 'body')], xs[1], 330, t, te)
        tf = cue(s, 3, 'flag') - 0.2
        if t >= tf: pop(c, flag(120), xs[1] + 200, 640, t, tf, anchor=(0.1, 1.0))
    if t >= tk:
        glow(c, xs[2], FLOOR - 260, 300, SAFF, 70); figure(c, 'a_keys', xs[2], 560, t, ph=2)
        label(c, [('Checks identity', 46, LAPIS)], xs[2], 400, t, tk + 0.2, None, 46)
        for i, w in enumerate(['device', 'session', 'key']):
            label(c, [(w.capitalize() + '?', 40, INK, 'body')], xs[2], 190 + i * 70, t, cue(s, 4, w) - 0.2, cue(s, 4, 'only') - 0.3, 40)
        tky = cue(s, 4, 'only') - 0.3
        if t >= tky:   # one small key flies to each agent
            for i in range(3):
                q = eoc(prog(t, tky + i * 0.25, 0.9))
                put(c, key_icon(110), lerp(xs[2], xs[i] + 120, q), lerp(600, 560, q) - 160 * math.sin(math.pi * q), anchor=(0.5, 0.5))
            label(c, [('Each holds only the key it needs', 44, MALA)], W / 2, 160, t, tky + 0.3, None, 44)
    return c


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    t2 = cue(s, 2) - 0.6
    if t < t2 + 0.8:
        bg(c, 'bg_treasury', 0.55, 0.5, 1.14)
        c.alpha_composite(Image.new('RGBA', (W, H), (30, 18, 40, 80)))
        dust(c, t)
        xs = [360, 960, 1560]
        for i, (n, _) in enumerate(AGENTS): glow(c, xs[i], FLOOR - 230, 280, SAFF, 60); figure(c, n, xs[i], 480 if n != 'a_count' else 410, t, ph=i)
        # pigeons carry what each agent sees to the others
        for k in range(6):
            st = cue(s, 1, 'pass') - 0.4 + k * 0.5; q = prog(t, st, 1.4)
            if 0 < q < 1:
                a, b = xs[k % 3], xs[(k + 1) % 3]
                put(c, art('pigeon', 130, flip=b < a), lerp(a, b, q), 420 - 180 * math.sin(math.pi * q), anchor=(0.5, 0.5))
        th = cue(s, 1, 'two') - 0.2
        if t >= th:
            pop(c, flag(100), xs[0] + 120, 760, t, th, anchor=(0.1, 1.0)); pop(c, flag(100), xs[1] + 140, 760, t, th + 0.3, anchor=(0.1, 1.0))
        tl = cue(s, 1, 'held') - 0.3
        if t >= tl:
            c.alpha_composite(Image.new('RGBA', (W, H), (20, 14, 30, int(90 * prog(t, tl, 0.4)))))
            pop(c, art('chest', 330), W / 2, 560, t, tl)
            label(c, [('Held, not sent', 60, VERM)], W / 2, 220, t, tl + 0.2)
    if t >= t2:
        cc = Image.new('RGBA', (W, H)); bg(cc, 'bg_court', 0.5, 0.5, 1.1 + 0.05 * prog(t, t2, D - t2))
        label(cc, [('Big money: a person decides', 52, LAPIS)], W / 2, 160, t, cue(s, 2, 'person') - 0.4, cue(s, 3) - 0.2)
        enter(cc, 'officer', 1500, 520, t, cue(s, 2, 'person') - 0.3, frm=1)
        tcard = cue(s, 3, 'card') - 0.3
        if tcard <= t < cue(s, 4) + 0.3:
            figure(cc, 'a_chief', 330, 470, t)
            q = eoc(prog(t, tcard, 0.8))
            sc = art('scroll', w=880)
            put(cc, sc, lerp(330, 860, q), 600, anchor=(0.5, 0.5), scale=(lerp(0.15, 1.0, q), 1.0))
            if q > 0.9:
                d = ImageDraw.Draw(cc); x0 = 860 - 290; y0 = 600 - 140
                d.text((x0, y0), 'Payment on hold', font=font('bold', 46), fill=INK)
                d.text((x0, y0 + 66), 'to 1,100 new accounts in 4 days', font=font('body', 34), fill=INK)
                d.text((x0, y0 + 112), 'far from its usual pattern', font=font('body', 34), fill=INK)
                for i, (w, lab, col) in enumerate([('approve', 'Approve', MALA), ('stop', 'Stop', VERM)]):
                    tb = cue(s, 3, w) - 0.2
                    if t >= tb:
                        bx = x0 + i * 260; d.rounded_rectangle((bx, y0 + 190, bx + 220, y0 + 260), 30, fill=col)
                        tw, bb = text_w(lab, font('bold', 40)); d.text((bx + 110 - tw / 2 - bb[0], y0 + 196), lab, font=font('bold', 40), fill=WHITE)
            ttm = cue(s, 3, 'nobody') - 0.2
            if t >= ttm:
                label(cc, [('No answer in time?', 40, LAPIS), ('it goes to the next person', 36, INK, 'body')], 1500, 260, t, ttm, cue(s, 4) - 0.2, 40)
        t4 = cue(s, 4) - 0.3
        if t >= t4:
            cc.alpha_composite(Image.new('RGBA', (W, H), (20, 14, 30, int(100 * prog(t, t4, 0.5)))))
            pop(cc, art('ledger', w=760), W / 2, 600, t, t4)
            label(cc, [('Every step written down', 52, LAPIS), ('replay exactly what happened', 38, INK, 'body')], W / 2, 210, t, t4 + 0.2)
        q = prog(t, t2, 0.8)
        if q < 1: cc.putalpha(int(255 * q))
        c.alpha_composite(cc)
    return c


BEACONS = [(0.62, 0.66, 230), (0.72, 0.60, 190), (0.82, 0.56, 160), (0.92, 0.53, 130)]


def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    cam = (0.75, 0.45, 1.18 - 0.06 * eio(t / D))
    bg(c, 'bg_fort_night', *cam)
    stars(c, t, 50, 0.3)
    label(c, [('If something slips through', 52, LAPIS)], W / 2, 170, t, 0.3, cue(s, 2) - 0.3)
    tb = cue(s, 1, 'notices') - 0.3
    for i, (u, v, h) in enumerate(BEACONS):   # the alarm runs from tower to tower across the plain
        x, y = bgmap('bg_fort_night', *cam, u, v)
        lit = t >= tb + i * 0.35
        if lit: glow(c, x, y - h * 0.85, int(h * 0.55), SAFF, int(140 + 50 * math.sin(t * 9 + i)))
        put(c, art('beacon', h), x, y, alpha=1.0 if lit else 0.6)
    t2 = cue(s, 2) - 0.3
    if t >= t2:
        c.alpha_composite(Image.new('RGBA', (W, H), (20, 14, 30, int(100 * prog(t, t2, 0.4)))))
        steps = [('serious', 'Severity: high', VERM), ('freezes', 'Payments frozen', LAPIS), ('wakes', 'The right people woken', MALA)]
        for i, (w, lab, col) in enumerate(steps):
            label(c, [(lab, 50, col)], 520 + i * 440, 400 + (i % 2) * 120, t, cue(s, 2, w) - 0.2)
        if t >= cue(s, 2, 'freezes'): pop(c, art('chest', 200), 960, 760, t, cue(s, 2, 'freezes'))
        tr = cue(s, 2, 'wakes')
        if t >= tr:
            q = prog(t, tr, 1.6); put(c, art('a_runner', 220, flip=True), lerp(200, 1700, q), 950 + wob(t, 8, 3), anchor=(0.5, 1.0))
        label(c, [('Minutes, not days', 64, VERM)], W / 2, 190, t, cue(s, 2, 'Minutes') - 0.2)
    return c


COURSE = [('agents', 'A team of agents'), ('identity', 'Own identity and keys'), ('behave', 'Watch behaviour'), ('loop', 'People in the loop'), ('night', 'The night it goes wrong')]
TEAM = ['a_watch', 'a_count', 'a_keys', 'a_chief', 'officer']


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_dawn', 0.5, 0.5, 1.1 + 0.05 * eio(t / D))
    c.alpha_composite(Image.new('RGBA', (W, H), (30, 18, 40, int(70 * prog(t, cue(s, 2) - 0.5, 1.0)))))
    dust(c, t, 25, 110)
    label(c, [('AI-500', 92, VERM), ('Designing and Implementing Multi-Agent AI Solutions', 36, INK, 'body')], W / 2, 210, t, cue(s, 1, 'A') - 0.2, cue(s, 3) - 0.2)
    for i, (w, lab) in enumerate(COURSE):
        tw_ = cue(s, 2, w) - 0.3; x = 300 + i * 330
        if t >= tw_:
            glow(c, x, 640, 220, SAFF, 60); figure(c, TEAM[i], x, 420 if TEAM[i] not in ('officer', 'a_count') else 360, t, ph=i, y=840)
            label(c, [(lab, 36, LAPIS)], x, 880 if i % 2 == 0 else 960, t, tw_ + 0.1, None, 36, pad=(62, 18))
    t3 = cue(s, 3) - 0.2
    if t >= t3:
        label(c, [('One insurer\u2019s claims platform', 44, LAPIS), ('the same patterns fit a payment desk', 36, INK, 'body')], W / 2, 210, t, t3, cue(s, 4) - 0.2)
    t4 = cue(s, 4) - 0.2
    if t >= t4:
        label(c, [('Prepares you for exam AI-500', 46, VERM), ('Microsoft Certified: Multi-Agent AI Solutions Expert', 34, INK, 'body')], W / 2, 210, t, t4)
    return c


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_dawn', 0.5, 0.6, 1.16 + 0.04 * eio(t / D))
    te = cue(s, 2) - 0.3
    if t < te + 0.6:
        for i, w in enumerate(['watches', 'checks', 'ask']):
            label(c, [(['Watches', 'Checks itself', 'Asks a person'][i], 48, [LAPIS, MALA, VERM][i])], 520 + i * 440, 330, t, cue(s, 1, w) - 0.2, te)
    if t >= te:
        q = prog(t, te, 0.7)
        card = Image.new('RGBA', (W, H), IVORY + (int(235 * q),)); c.alpha_composite(card)
        if 'logo' not in _cache:
            lg = Image.open(LOGO).convert('RGBA'); _cache['logo'] = lg.resize((int(lg.width * 0.9), int(lg.height * 0.9)), Image.LANCZOS)
        put(c, _cache['logo'], W / 2, 260, alpha=q, anchor=(0.5, 0.5))
        label(c, [('Subscribe', 70, VERM)], W / 2, 500, t, cue(s, 2, 'Subscribe') - 0.2)
        label(c, [('Playlist', 38, INK, 'body'), ('AI-500: Multi-Agent AI on Azure', 56, LAPIS)], W / 2, 720, t, cue(s, 2, 'playlist') - 0.5)
        for i, n in enumerate(TEAM[:4]):
            put(c, art(n, 230), [190, 380, 1540, 1730][i], 1010 + wob(t, 3, 0.3, i), alpha=q)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        end = START[s] + sdur(s)
        if nxt and end <= T < START[nxt]:
            q = (T - end) / TURN
            a = folio(RENDER[s](sdur(s)), T); b = folio(RENDER[nxt](0.0), T)
            im = page_turn(a.convert('RGB'), b.convert('RGB'), q)
            break
        if nxt is None or T < START[nxt]:
            im = folio(RENDER[s](min(T - START[s], sdur(s))), T).convert('RGB')
            break
    fin = clamp(T / 0.8); fout = clamp((TOTAL - T) / 1.2)
    if min(fin, fout) < 1: im = Image.blend(Image.new('RGB', (W, H), (20, 14, 10)), im, min(fin, fout))
    return im


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for s in SCENES[:-1]: e(s, sdur(s), 'turn', 0)
    s = 's1'
    e(s, 0.0, 'night', 0); e(s, 0.5, 'wheels', -0.2)
    e(s, cue(s, 1, 'fourteenth') - 0.2, 'chime', -0.4); e(s, cue(s, 3) - 0.3, 'coins', 0); e(s, cue(s, 3, 'ninety') - 0.2, 'gong', 0)
    s = 's2'
    e(s, 0.3, 'chime', 0); e(s, cue(s, 2, 'one') - 0.3, 'shimmer', 0); e(s, cue(s, 2, 'Attackers') - 0.2, 'swish', -0.4)
    e(s, cue(s, 3, 'eighty') - 0.2, 'thud', -0.3); e(s, cue(s, 3, 'three') - 0.2, 'thud', 0.3)
    e(s, cue(s, 4, 'spread') - 0.2, 'scatter', 0); e(s, cue(s, 5) - 0.2, 'chime', -0.3); e(s, cue(s, 5, 'how') - 0.1, 'chime', 0.3)
    s = 's3'
    e(s, 0.4, 'chime', 0); e(s, cue(s, 2) - 0.2, 'chime', -0.3); e(s, cue(s, 2, 'right') + 0.1, 'ding', 0)
    e(s, cue(s, 3, 'second') - 0.3, 'drone', 0)
    for w in ['Huge', 'thousand', 'four']: e(s, cue(s, 4, w) - 0.2, 'thud', 0)
    e(s, cue(s, 4, 'loud') - 0.2, 'gong', 0)
    s = 's4'
    e(s, cue(s, 1, 'team') - 0.3, 'shimmer', 0)
    for i, li in enumerate([2, 3, 4]): e(s, cue(s, li) - 0.4, 'gears', -0.5 + 0.5 * i)
    e(s, cue(s, 3, 'flag') - 0.2, 'flag', 0); e(s, cue(s, 4, 'only') - 0.3, 'keys', 0)
    s = 's5'
    e(s, cue(s, 1, 'pass') - 0.4, 'wings', 0); e(s, cue(s, 1, 'held') - 0.3, 'chain', 0)
    e(s, cue(s, 2, 'person') - 0.3, 'chime', 0.3); e(s, cue(s, 3, 'card') - 0.3, 'scroll', -0.2)
    e(s, cue(s, 3, 'approve') - 0.2, 'ding', -0.2); e(s, cue(s, 3, 'stop') - 0.2, 'ding', 0.1); e(s, cue(s, 4) - 0.3, 'scroll', 0)
    s = 's6'
    e(s, cue(s, 1, 'notices') - 0.3, 'fire', 0)
    for w in ['serious', 'freezes', 'wakes']: e(s, cue(s, 2, w) - 0.2, 'thud', 0)
    e(s, cue(s, 2, 'freezes'), 'chain', 0); e(s, cue(s, 2, 'wakes'), 'bell', 0.3); e(s, cue(s, 2, 'Minutes') - 0.2, 'gong', 0)
    s = 's7'
    e(s, cue(s, 1, 'A') - 0.2, 'gong', 0)
    for i, (w, _) in enumerate(COURSE): e(s, cue(s, 2, w) - 0.3, 'chime', -0.6 + 0.3 * i)
    e(s, cue(s, 4) - 0.2, 'shimmer', 0)
    s = 's8'
    e(s, cue(s, 2) - 0.3, 'shimmer', 0); e(s, cue(s, 2, 'Subscribe') - 0.2, 'gong', 0); e(s, cue(s, 2, 'playlist') - 0.5, 'chime', 0.3)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'bank-full-{s}.voice.wav')) as w:
                rate0 = w.getframerate(); y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
            assert rate0 == rate, rate0
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'turn': START['s4'], 'alarm': START['s6'], 'end': START['s8'] + cue('s8', 2) - 0.3, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/bstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/bstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
    elif mode == 'film':
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(TOTAL * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / 'parts').mkdir(exist_ok=True)
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', str(WORK / 'parts' / f'part{part}.mp4')], stdin=subprocess.PIPE)
        for i in range(a, b):
            ff.stdin.write(frame(i / FPS).tobytes())
            if (i - a) % 300 == 0: print('part', part, i - a, '/', b - a, flush=True)
        ff.stdin.close(); ff.wait()
