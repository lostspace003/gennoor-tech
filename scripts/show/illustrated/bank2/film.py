"""Bank Watch, news-report version: the Bank of Maharashtra attack told like a TV news explainer in an illustrated Pune bank,
then a team of AI agents keeping watch (AI-500). Same voice as the first version.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {s: 0.6 for s in SCENES}; PRE['s1'] = 3.6
EXTRA = {s: 0.9 for s in SCENES}; EXTRA['s8'] = 12.0; EXTRA['s2'] = 1.2; EXTRA['s5'] = 1.2
TURN = 0.8
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'bank-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += TURN
TOTAL = t
FLOOR = 1010
TICK = 'BANK OF MAHARASHTRA: ABOUT \u20b992.5 CRORE TAKEN, 14 TO 17 DECEMBER, THE REPORTS SAY      \u2022      PUNE POLICE: ORDINARY CUSTOMERS NOT AFFECTED      \u2022      INVESTIGATION CONTINUES      \u2022      SOURCES: NATIONAL HERALD, ONEINDIA, TRAK.IN, 20 DEC 2026'


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    if not hits: print('NO CUE', s, li, word); return PRE[s] + ln['start']
    return PRE[s] + hits[min(nth, len(hits) - 1)][at]


def figure(c, name, x, h, t, ph=0.0, y=FLOOR, alpha=1.0, flip=False, bob=3):
    put(c, art(name, h, flip=flip), x, y + wob(t, bob, 0.3, ph), alpha=alpha)


def agent(c, name, x, h, t, ph=0.0, y=FLOOR, alpha=1.0, col=SKY):
    glow(c, x, y - h * 0.5, int(h * 0.55), col, int(70 * alpha))
    figure(c, name, x, h, t, ph, y, alpha)


def enter(c, name, x, h, t, t0, y=FLOOR, frm=-1, dur=0.9, flip=False):
    if t < t0: return
    q = eoc(prog(t, t0, dur))
    put(c, art(name, h, flip=flip), x + frm * (1 - q) * 600, y, alpha=clamp((t - t0) / 0.25))


def notes_fly(c, t, t0, n=10, frm=(960, 600), to=(1900, 300)):
    for k in range(n):
        st = t0 + k * 0.25; q = prog(t, st, 1.3)
        if 0 < q < 1:
            x = lerp(frm[0], to[0], eio(q)) + wob(k, 60); y = lerp(frm[1], to[1], eio(q)) - 140 * math.sin(math.pi * q)
            put(c, art('notes', 120), x, y, alpha=1 - q * 0.6, anchor=(0.5, 0.5), rot=30 * q * (1 if k % 2 else -1))


def sting(c, t):
    """The opening: a navy title page with the bank's logo, as a news channel opens a story."""
    c.alpha_composite(Image.new('RGBA', (W, H), NAVY + (255,)))
    d = ImageDraw.Draw(c)
    for i in range(14):   # moving light lines
        x = (i * 180 + t * 260) % (W + 400) - 200
        d.line([(x, 0), (x - 300, H)], fill=(30, 70, 140), width=3)
    q = eoc(prog(t, 0.2, 0.6))
    put(c, logo_card(170, 18), W / 2, 380, anchor=(0.5, 0.5), alpha=q, scale=lerp(0.9, 1.0, q))
    pop(c, pill('CYBERATTACK', 78, RED, WHITE, 'head', (40, 14)), W / 2, 600, t, 0.7)
    pop(c, pill('As reported, 20 December 2026', 38, WHITE, NAVY, 'body'), W / 2, 720, t, 1.1)
    f = font('body', 26); txt = 'An explainer by Gennoor Tech. Not made or endorsed by the bank.'
    tw, b = text_w(txt, f); d.text((W / 2 - tw / 2, 930), txt, font=f, fill=(170, 190, 220, int(255 * clamp((t - 1.3) * 2))))


ROAD = [(0.55, 0.62), (0.62, 0.70), (0.74, 0.78), (0.95, 0.86)]


def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    z = eio(t / D)
    bg(c, 'bg_street', 0.5, 0.5, 1.06 + 0.12 * z)
    tl = cue(s, 1) - 0.5
    if t < tl + 0.6:
        st = Image.new('RGBA', (W, H)); sting(st, t)
        if t > tl: st.putalpha(int(255 * (1 - prog(t, tl, 0.6))))
        c.alpha_composite(st)
    if t >= tl:
        lower_third(c, t, tl + 0.3, 'AS REPORTED', 'ABOUT \u20b992.5 CRORE TAKEN IN CYBERATTACK', show_logo=True)
        fact(c, [('14 to 17 December', 58, NAVY, 'bold'), ('Pune, Maharashtra', 38, GREY, 'body')], 1560, 230, t, cue(s, 1, 'fourteenth') - 0.2, cue(s, 3) - 0.3)
    if t >= cue(s, 2) - 0.2:
        notes_fly(c, t, cue(s, 2) - 0.2, 8, (760, 600), (1920, 520))
    if t >= cue(s, 3) - 0.3:
        fact(c, [('\u20b992.5 crore', 92, RED, 'bold'), ('taken, the reports say', 38, GREY, 'body')], 1500, 300, t, cue(s, 3, 'About') - 0.1, size=80)
    ticker(c, t, TICK, clamp((t - tl) * 2))
    return c


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    t4 = cue(s, 4) - 0.5
    if t < t4 + 0.8:
        bg(c, 'bg_server', 0.45 + 0.1 * eio(t / D), 0.5, 1.1)
        shade(c, 60)
        tag(c, 'WHAT THE POLICE HAVE SAID', W / 2, 170, t, 0.3, cue(s, 2) - 0.3, 46, fill=RED, kind='head')
        enter(c, 'hackers', 600, 430, t, cue(s, 2, 'Attackers') - 0.2, y=FLOOR - 40, dur=1.2)
        ts = cue(s, 2, 'one') - 0.3
        if t >= ts:
            glow(c, 1320, 560, 220, SKY, 110)
            pop(c, art('phone', 360), 1320, 560, t, ts)
            fact(c, [('One-time password system', 46, NAVY, 'bold'), ('meant to prove a payment is genuine', 34, GREY, 'body')], 1320, 230, t, ts + 0.2, cue(s, 3) - 0.3)
            tb = cue(s, 2, 'codes')
            if t >= tb:
                pop(c, pill('BREACHED, POLICE SAY', 44, RED, WHITE, 'head'), 1320, 820, t, tb)
        t3 = cue(s, 3) - 0.3
        if t >= t3:
            shade(c, 120 * prog(t, t3, 0.5))
            fact(c, [('\u20b988 crore', 88, RED, 'bold'), ('state rural roads scheme account', 36, GREY, 'body')], 620, 470, t, cue(s, 3, 'eighty') - 0.2, size=80)
            fact(c, [('\u20b93.5 crore', 88, RED, 'bold'), ("cricket board's account", 36, GREY, 'body')], 1300, 470, t, cue(s, 3, 'three') - 0.2, size=80)
            notes_fly(c, t, cue(s, 3, 'eighty'), 6, (620, 600), (640, 1150))
        lower_third(c, t, 0.4, 'AS REPORTED', 'WHAT PUNE POLICE HAVE SAID', show_logo=True, t1=t4)
    if t >= t4:
        q = prog(t, t4, 0.8)
        cc = Image.new('RGBA', (W, H)); bg(cc, 'bg_city', 0.5, 0.55, 1.06 + 0.05 * prog(t, t4, D - t4))
        shade(cc, 70)
        r = np.random.default_rng(3); dots = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(dots)
        tg = cue(s, 4, 'spread') - 0.2
        n = int(1100 * eoc(prog(t, tg, 3.2)))
        P = r.uniform((80, 300), (W - 80, H - 140), (1100, 2))
        for i in range(n):
            x, y = P[i]; d.ellipse((x - 6, y - 6, x + 6, y + 6), fill=(255, 90, 70, 255), outline=(255, 210, 200, 255), width=2)
        if n: cc.alpha_composite(dots.filter(ImageFilter.GaussianBlur(5))); cc.alpha_composite(dots)
        if t >= tg:
            fact(cc, [(f'{min(n, 1100):,} accounts', 72, RED, 'bold'), ('nearly, the reports say', 34, GREY, 'body')], W / 2, 210, t, tg + 0.2)
        t5 = cue(s, 5) - 0.2
        tag(cc, 'Ordinary customers not affected, police say', 620, 850, t, t5, None, 40, fill=WHITE, ink=NAVY, kind='body')
        tag(cc, 'Still under investigation', 1450, 850, t, cue(s, 5, 'how') - 0.1, None, 40, fill=RED, kind='body')
        if q < 1: cc.putalpha(int(255 * q))
        c.alpha_composite(cc)
    ticker(c, t, TICK)
    return c


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_ops', 0.5, 0.5, 1.08 + 0.05 * eio(t / D))
    shade(c, 50)
    tag(c, 'We don\u2019t know every detail yet', W / 2, 170, t, 0.4, cue(s, 2) - 0.3, 44, fill=WHITE, ink=NAVY, kind='body')
    figure(c, 'clerk', 1480, 640, t, bob=2)
    tq = cue(s, 2) - 0.3
    if t >= tq:
        tag(c, 'Is the code right?', 640, 380, t, tq + 0.1, cue(s, 4) - 0.3, 58, fill=WHITE, ink=NAVY, kind='bold')
        pop(c, tick(96), 1000, 380, t, cue(s, 2, 'right') + 0.1, t1=cue(s, 4) - 0.3)
    t2 = cue(s, 3, 'second') - 0.3
    if t >= t2:
        tag(c, 'Is any of this normal?', 640, 560, t, t2, cue(s, 4) - 0.3, 58, fill=WHITE, ink=RED, kind='bold')
        if t < cue(s, 4) - 0.3: put(c, mark(96, RED, '?'), 1060, 560, scale=0.85 + 0.15 * math.sin(t * 7), anchor=(0.5, 0.5), alpha=clamp((t - t2 - 0.3) * 3))
    t4 = cue(s, 4) - 0.3
    if t >= t4:
        shade(c, 130 * prog(t, t4, 0.5))
        for i, (w, big, small) in enumerate([('Huge', '\u20b9 crores', 'huge sums'), ('thousand', '1,100', 'new accounts'), ('four', '4 days', '14 to 17 December')]):
            fact(c, [(big, 76, RED, 'bold'), (small, 34, GREY, 'body')], 430 + i * 530, 430, t, cue(s, 4, w) - 0.2)
        tag(c, 'Loud, if someone is watching', W / 2, 660, t, cue(s, 4, 'loud') - 0.2, None, 54, fill=NAVY, kind='bold')
    lower_third(c, t, 0.5, 'AS REPORTED', 'ONE CHECK: IS THE CODE RIGHT?', show_logo=True)
    ticker(c, t, TICK)
    return c


AGENTS = [('ag_watch', SKY), ('ag_count', AMBER), ('ag_keys', MINT)]


def rhythm(c, x, y, w, h, t, t0, spike_t):
    if t < t0: return
    d = ImageDraw.Draw(c); n = 26; q = prog(t, t0, 1.6)
    d.rounded_rectangle((x - 22, y - h - 30, x + w + 22, y + 24), 16, fill=WHITE + (240,))
    for i in range(int(n * q)):
        bx = x + i * w / n; bh = h * (0.18 + 0.12 * ((i * 7) % 5) / 5)
        d.rectangle((bx, y - bh, bx + w / n * 0.55, y), fill=BLUE)
    if t >= spike_t:
        p = eob(prog(t, spike_t, 0.5)); bx = x + w - w / n * 0.8
        d.rectangle((bx, y - h * p, bx + w / n * 0.9, y), fill=RED)


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_soc', 0.35 + 0.3 * eio(t / D), 0.5, 1.12)
    shade(c, 70 + 60 * prog(t, cue(s, 1, 'team') - 0.5, 1.0))
    tag(c, 'A team of AI agents, each with one job', W / 2, 170, t, cue(s, 1, 'team') - 0.3, cue(s, 2) - 0.3, 50, fill=WHITE, ink=NAVY, kind='bold')
    xs = [420, 960, 1500]
    al = [cue(s, 2) - 0.4, cue(s, 3) - 0.4, cue(s, 4) - 0.4]
    for i, (n, col) in enumerate(AGENTS):
        if t >= cue(s, 1, 'team') and t < al[i]: agent(c, n, xs[i], 560, t, i, alpha=0.35 * clamp((t - cue(s, 1, 'team')) * 2), col=col)
    if t >= al[0]:
        agent(c, 'ag_watch', xs[0], 600, t, 0, col=SKY)
        tag(c, 'Knows normal', xs[0], 430, t, al[0] + 0.2, None, 40, fill=NAVY, kind='semi')
        rhythm(c, 250, 330, 360, 120, t, cue(s, 2, 'rhythm') - 0.3, cue(s, 3, 'Eleven') - 0.1)
    if t >= al[1]:
        agent(c, 'ag_count', xs[1], 600, t, 1, col=AMBER)
        tag(c, 'Counts', xs[1], 430, t, al[1] + 0.2, None, 40, fill=NAVY, kind='semi')
        te = cue(s, 3, 'Eleven') - 0.2
        if t >= te:
            n = int(1100 * eoc(prog(t, te, 1.6)))
            fact(c, [(f'{n:,} new names', 54, RED, 'bold'), ('in 4 days', 32, GREY, 'body')], xs[1], 300, t, te)
        tf = cue(s, 3, 'flag') - 0.2
        if t >= tf: pop(c, flag(120), xs[1] + 190, 640, t, tf, anchor=(0.1, 1.0))
    if t >= al[2]:
        agent(c, 'ag_keys', xs[2], 600, t, 2, col=MINT)
        tag(c, 'Checks identity', xs[2], 430, t, al[2] + 0.2, None, 40, fill=NAVY, kind='semi')
        for i, w in enumerate(['device', 'session', 'key']):
            tag(c, w.capitalize() + '?', xs[2], 170 + i * 72, t, cue(s, 4, w) - 0.2, cue(s, 4, 'only') - 0.3, 36, fill=WHITE, ink=NAVY, kind='body')
        tky = cue(s, 4, 'only') - 0.3
        if t >= tky:
            for i in range(3):
                q = eoc(prog(t, tky + i * 0.25, 0.9))
                put(c, key_icon(110), lerp(xs[2], xs[i] + 130, q), lerp(600, 560, q) - 160 * math.sin(math.pi * q), anchor=(0.5, 0.5))
            tag(c, 'Each holds only the key it needs', W / 2, 130, t, tky + 0.3, None, 46, fill=MINT, ink=NAVY, kind='bold')
    lower_third(c, t, 0.4, 'THE FIX', 'A TEAM OF AI AGENTS ON WATCH', tagcol=BLUE)
    return c


def pulses(c, t, t0, xs, y):
    """Messages between the agents: small bright pulses travelling along arcs."""
    d = ImageDraw.Draw(c)
    for k in range(8):
        st = t0 + k * 0.4; q = prog(t, st, 1.1)
        if 0 < q < 1:
            a, b = xs[k % 3], xs[(k + 1) % 3]
            x = lerp(a, b, q); yy = y - 170 * math.sin(math.pi * q)
            glow(c, x, yy, 50, WHITE, 160); d.ellipse((x - 10, yy - 10, x + 10, yy + 10), fill=WHITE)


def key_icon(size=80):
    k = ('key', size)
    if k in _cache: return _cache[k]
    S = 4; s = size * S; im = Image.new('RGBA', (s, s // 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = s // 7; cy = s // 4; G, DG = (250, 205, 90), (170, 120, 30)
    d.ellipse((4, cy - r, 4 + 2 * r, cy + r), fill=G, outline=DG, width=S * 2)
    d.ellipse((4 + r * 0.55, cy - r * 0.45, 4 + r * 1.45, cy + r * 0.45), fill=(0, 0, 0, 0))
    d.rectangle((2 * r, cy - s // 28, s - 8, cy + s // 28), fill=G, outline=DG, width=S)
    for x in (s - s // 6, s - s // 3.4): d.rectangle((x, cy, x + s // 16, cy + s // 9), fill=G, outline=DG, width=S)
    _cache[k] = im.resize((size, size // 2), Image.LANCZOS); return _cache[k]


def approval(c, x, y, t, s):
    """An approval request as a person would see it on a tablet: what is held, why, two buttons."""
    w, h = 760, 400
    im = shadow_box(w, h, 22, WHITE); d = ImageDraw.Draw(im); x0, y0 = 30 + 40, 30 + 30
    d.rounded_rectangle((30, 30, 30 + w, 30 + 70), 22, fill=NAVY); d.rectangle((30, 70, 30 + w, 100), fill=NAVY)
    d.text((x0, y0 + 6), 'APPROVAL NEEDED', font=font('head', 40), fill=WHITE)
    d.text((x0, y0 + 96), 'Large payment on hold', font=font('bold', 48), fill=INK)
    d.text((x0, y0 + 160), 'To 1,100 new accounts in 4 days', font=font('body', 34), fill=GREY)
    d.text((x0, y0 + 204), 'Far from this account\u2019s usual pattern', font=font('body', 34), fill=GREY)
    for i, (w_, lab, col) in enumerate([('approve', 'Approve', MINT), ('stop', 'Stop', RED)]):
        if t >= cue(s, 3, w_) - 0.2:
            bx = x0 + i * 270; d.rounded_rectangle((bx, y0 + 270, bx + 240, y0 + 340), 34, fill=col)
            tw, bb = text_w(lab, font('bold', 40)); d.text((bx + 120 - tw / 2 - bb[0], y0 + 283 - bb[1] + 4), lab, font=font('bold', 40), fill=WHITE)
    put(c, im, x, y, anchor=(0.5, 0.5))


def trail(c, t, t0):
    """The audit trail: every step written down, one row after another, each with a tick."""
    steps = ['Payment request received', 'Watcher: not this account\u2019s normal', 'Counter: 1,100 new names', 'Identity: device and key checked', 'Held, card sent to an officer', 'Officer decided: Stop']
    for i, tx in enumerate(steps):
        ts = t0 + 0.25 * i
        if t < ts: continue
        y = 330 + i * 92
        pop(c, card([(tx, 40, INK, 'body')], 40, pad=(30, 14), width=820), W / 2 + 40, y, t, ts)
        pop(c, tick(56), W / 2 - 400, y, t, ts + 0.1)


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    t2 = cue(s, 2) - 0.6
    if t < t2 + 0.8:
        bg(c, 'bg_branch', 0.5, 0.5, 1.12)
        shade(c, 120)
        xs = [400, 960, 1520]
        for i, (n, col) in enumerate(AGENTS): agent(c, n, xs[i], 520, t, i, col=col)
        pulses(c, t, cue(s, 1, 'pass') - 0.4, xs, 470)
        th = cue(s, 1, 'two') - 0.2
        if t >= th:
            pop(c, flag(100), xs[0] + 140, 780, t, th, anchor=(0.1, 1.0)); pop(c, flag(100), xs[1] + 160, 780, t, th + 0.3, anchor=(0.1, 1.0))
        tl = cue(s, 1, 'held') - 0.3
        if t >= tl:
            shade(c, 100 * prog(t, tl, 0.4))
            pop(c, art('vault', 420), W / 2, 560, t, tl)
            tag(c, 'HELD, NOT SENT', W / 2, 200, t, tl + 0.2, None, 70, fill=RED, kind='head')
    if t >= t2:
        cc = Image.new('RGBA', (W, H)); bg(cc, 'bg_cabin', 0.5, 0.5, 1.08 + 0.05 * prog(t, t2, D - t2)); shade(cc, 40)
        tag(cc, 'Big money: a person decides', W / 2, 160, t, cue(s, 2, 'person') - 0.4, cue(s, 3) - 0.2, 52, fill=WHITE, ink=NAVY, kind='bold')
        tp = cue(s, 2, 'person') - 0.3
        if t >= tp:   # the officer in the painting: a soft spotlight on him
            glow(cc, 470, 520, 330, (255, 230, 170), int(90 * prog(t, tp, 0.6)))
            tag(cc, 'The officer decides', 470, 330, t, tp + 0.2, cue(s, 3, 'card') - 0.3, 40, fill=NAVY, kind='semi')
        tcard = cue(s, 3, 'card') - 0.3; t4 = cue(s, 4) - 0.3
        if tcard <= t < t4 + 0.4:
            agent(cc, 'ag_chief', 1720, 560, t, col=WHITE)
            q = eoc(prog(t, tcard, 0.7))
            sub = Image.new('RGBA', (W, H)); approval(sub, 1110, 520, t, s)
            if q < 1: sub.putalpha(sub.getchannel('A').point(lambda v: int(v * q)))
            cc.alpha_composite(sub, (int(200 * (1 - q)), 0))
            ttm = cue(s, 3, 'nobody') - 0.2
            if t >= ttm: tag(cc, 'No answer in time? It goes to the next person', 1110, 790, t, ttm, t4, 36, fill=NAVY, kind='body')
        if t >= t4:
            shade(cc, 150 * prog(t, t4, 0.5))
            tag(cc, 'Every step written down', W / 2, 190, t, t4 + 0.1, None, 54, fill=WHITE, ink=NAVY, kind='bold')
            trail(cc, t, t4 + 0.4)
        q = prog(t, t2, 0.8)
        if q < 1: cc.putalpha(int(255 * q))
        c.alpha_composite(cc)
    lower_third(c, t, 0.4, 'THE FIX', 'HELD, AND A PERSON DECIDES', tagcol=BLUE)
    return c


def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_soc', 0.6, 0.5, 1.15 - 0.05 * eio(t / D))
    tb = cue(s, 1, 'notices') - 0.3
    shade(c, 60)
    if t >= tb:   # the room turns to alert: a red pulse
        c.alpha_composite(Image.new('RGBA', (W, H), (200, 20, 20, int(40 + 35 * (0.5 + 0.5 * math.sin(t * 6))))))
    tag(c, 'If something slips through', W / 2, 170, t, 0.3, cue(s, 2) - 0.3, 50, fill=WHITE, ink=NAVY, kind='bold')
    t2 = cue(s, 2) - 0.3
    if t >= t2:
        shade(c, 110 * prog(t, t2, 0.4))
        steps = [('serious', 'Severity: high', RED), ('freezes', 'Payments frozen', BLUE), ('wakes', 'The right people woken', MINT)]
        for i, (w, lab, col) in enumerate(steps):
            fact(c, [(lab, 52, col, 'bold')], 560, 380 + i * 130, t, cue(s, 2, w) - 0.2)
        tf = cue(s, 2, 'freezes')
        if t >= tf: pop(c, art('vault', 300), 1420, 470, t, tf)
        tw_ = cue(s, 2, 'wakes')
        if t >= tw_:
            for i in range(3):
                x = 1250 + i * 170; put(c, art('phone', 150), x + wob(t, 4, 9, i), 730, anchor=(0.5, 0.5), alpha=clamp((t - tw_ - i * 0.2) * 4))
        tag(c, 'MINUTES, NOT DAYS', W / 2, 190, t, cue(s, 2, 'Minutes') - 0.2, None, 74, fill=RED, kind='head')
    lower_third(c, t, 0.4, 'THE FIX', 'IF SOMETHING SLIPS THROUGH', tagcol=BLUE)
    return c


COURSE = [('agents', 'A team of agents'), ('identity', 'Own identity and keys'), ('behave', 'Watch behaviour'), ('loop', 'People in the loop'), ('night', 'The night it goes wrong')]
TEAM = [('ag_watch', SKY), ('ag_count', AMBER), ('ag_keys', MINT), ('ag_chief', WHITE), ('officer', None)]


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_class', 0.5, 0.5, 1.08 + 0.05 * eio(t / D))
    shade(c, 50 + 70 * prog(t, cue(s, 2) - 0.5, 1.0))
    fact(c, [('AI-500', 96, BLUE, 'head'), ('Designing and Implementing Multi-Agent AI Solutions', 36, GREY, 'body')], W / 2, 230, t, cue(s, 1, 'A') - 0.2, cue(s, 3) - 0.2)
    for i, (w, lab) in enumerate(COURSE):
        tw_ = cue(s, 2, w) - 0.3; x = 260 + i * 350
        if t >= tw_:
            n, col = TEAM[i]
            if col: agent(c, n, x, 400, t, i, y=820, col=col)
            else: figure(c, n, x, 380, t, i, y=820)
            tag(c, lab, x, 890 if i % 2 == 0 else 960, t, tw_ + 0.1, None, 34, fill=WHITE, ink=NAVY, kind='semi')
    t3 = cue(s, 3) - 0.2
    if t >= t3:
        fact(c, [('One insurer\u2019s claims platform', 48, NAVY, 'bold'), ('the same patterns fit a payment desk', 34, GREY, 'body')], W / 2, 230, t, t3, cue(s, 4) - 0.2)
    t4 = cue(s, 4) - 0.2
    if t >= t4:
        fact(c, [('Prepares you for exam AI-500', 50, BLUE, 'bold'), ('Microsoft Certified: Multi-Agent AI Solutions Expert', 32, GREY, 'body')], W / 2, 230, t, t4)
    if t < cue(s, 2) - 0.3: lower_third(c, t, 0.4, 'LEARN IT', 'AI-500: MULTI-AGENT AI SOLUTIONS', tagcol=BLUE)
    return c


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_dawn', 0.5, 0.6, 1.1 + 0.05 * eio(t / D))
    te = cue(s, 2) - 0.3
    if t < te + 0.6:
        for i, w in enumerate(['watches', 'checks', 'ask']):
            tag(c, ['Watches', 'Checks itself', 'Asks a person'][i], 520 + i * 440, 330, t, cue(s, 1, w) - 0.2, te, 52, fill=[BLUE, MINT, RED][i], kind='bold')
    if t >= te:
        q = prog(t, te, 0.7)
        c.alpha_composite(Image.new('RGBA', (W, H), PAPER + (int(240 * q),)))
        if 'logo' not in _cache:
            lg = Image.open(LOGO).convert('RGBA'); _cache['logo'] = lg.resize((int(lg.width * 0.95), int(lg.height * 0.95)), Image.LANCZOS)
        put(c, _cache['logo'], W / 2, 250, alpha=q, anchor=(0.5, 0.5))
        tag(c, 'SUBSCRIBE', W / 2, 490, t, cue(s, 2, 'Subscribe') - 0.2, None, 72, fill=RED, kind='head')
        fact(c, [('Playlist', 34, GREY, 'body'), ('AI-500: Multi-Agent AI on Azure', 58, NAVY, 'bold')], W / 2, 700, t, cue(s, 2, 'playlist') - 0.5)
        for i, (n, col) in enumerate(TEAM[:4]):
            put(c, art(n, 230), [190, 380, 1540, 1730][i], 1030 + wob(t, 3, 0.3, i), alpha=q)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        end = START[s] + sdur(s)
        if nxt and end <= T < START[nxt]:
            q = (T - end) / TURN
            im = wipe(finish(RENDER[s](sdur(s)), T), finish(RENDER[nxt](0.0), T), q)
            break
        if nxt is None or T < START[nxt]:
            ts = min(T - START[s], sdur(s))
            im = finish(RENDER[s](ts), T, logo=not (s == 's1' and ts < cue('s1', 1) - 0.2) and not (s == 's8' and ts > cue('s8', 2)))
            break
    fin = clamp(T / 0.5); fout = clamp((TOTAL - T) / 1.2)
    if min(fin, fout) < 1: im = Image.blend(Image.new('RGB', (W, H), (4, 8, 20)), im, min(fin, fout))
    return im


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for s in SCENES[:-1]: e(s, sdur(s), 'whoosh', 0)
    s = 's1'
    e(s, 0.2, 'sting', 0); e(s, cue(s, 1) - 0.2, 'whoosh', 0); e(s, cue(s, 1, 'fourteenth') - 0.2, 'blip', 0.4)
    e(s, cue(s, 2) - 0.2, 'paper', 0.3); e(s, cue(s, 3, 'About') - 0.1, 'hit', 0)
    s = 's2'
    e(s, 0.3, 'blip', 0); e(s, cue(s, 2, 'Attackers') - 0.2, 'keys', -0.4); e(s, cue(s, 2, 'one') - 0.3, 'blip', 0.4); e(s, cue(s, 2, 'codes'), 'alarm', 0.3)
    e(s, cue(s, 3, 'eighty') - 0.2, 'hit', -0.3); e(s, cue(s, 3, 'three') - 0.2, 'hit', 0.3); e(s, cue(s, 3, 'eighty'), 'paper', -0.3)
    e(s, cue(s, 4, 'spread') - 0.2, 'scatter', 0); e(s, cue(s, 5) - 0.2, 'blip', -0.3); e(s, cue(s, 5, 'how') - 0.1, 'blip', 0.3)
    s = 's3'
    e(s, 0.4, 'blip', 0); e(s, cue(s, 2) - 0.2, 'blip', -0.3); e(s, cue(s, 2, 'right') + 0.1, 'ding', 0)
    e(s, cue(s, 3, 'second') - 0.3, 'drone', 0)
    for w in ['Huge', 'thousand', 'four']: e(s, cue(s, 4, w) - 0.2, 'hit', 0)
    s = 's4'
    e(s, cue(s, 1, 'team') - 0.3, 'shimmer', 0)
    for i, li in enumerate([2, 3, 4]): e(s, cue(s, li) - 0.4, 'shimmer', -0.5 + 0.5 * i)
    e(s, cue(s, 3, 'flag') - 0.2, 'flag', 0); e(s, cue(s, 4, 'only') - 0.3, 'keyring', 0)
    s = 's5'
    e(s, cue(s, 1, 'pass') - 0.4, 'pulses', 0); e(s, cue(s, 1, 'held') - 0.3, 'vault', 0)
    e(s, cue(s, 2, 'person') - 0.3, 'blip', 0.3); e(s, cue(s, 3, 'card') - 0.3, 'whoosh', -0.2)
    e(s, cue(s, 3, 'approve') - 0.2, 'ding', -0.2); e(s, cue(s, 3, 'stop') - 0.2, 'ding', 0.1); e(s, cue(s, 4) - 0.3, 'ticks', 0)
    s = 's6'
    e(s, cue(s, 1, 'notices') - 0.3, 'alarm', 0)
    for w in ['serious', 'freezes', 'wakes']: e(s, cue(s, 2, w) - 0.2, 'hit', 0)
    e(s, cue(s, 2, 'freezes'), 'vault', 0); e(s, cue(s, 2, 'wakes'), 'ring', 0.3); e(s, cue(s, 2, 'Minutes') - 0.2, 'hit', 0)
    s = 's7'
    e(s, cue(s, 1, 'A') - 0.2, 'hit', 0)
    for i, (w, _) in enumerate(COURSE): e(s, cue(s, 2, w) - 0.3, 'blip', -0.6 + 0.3 * i)
    e(s, cue(s, 4) - 0.2, 'shimmer', 0)
    s = 's8'
    e(s, cue(s, 2) - 0.3, 'shimmer', 0); e(s, cue(s, 2, 'Subscribe') - 0.2, 'hit', 0); e(s, cue(s, 2, 'playlist') - 0.5, 'blip', 0.3)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'bank-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'turn': START['s4'], 'alarm': START['s6'], 'end': START['s8'] + cue('s8', 2) - 0.3, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/b2stills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/b2stills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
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
