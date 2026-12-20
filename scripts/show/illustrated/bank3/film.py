"""Bank Watch, animated version for students: original cartoon characters, everything bouncing on a 112 BPM beat, hits on the
big moments. Same voice and facts as the other two versions. python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {s: 0.6 for s in SCENES}; PRE['s1'] = 3.4
EXTRA = {s: 0.9 for s in SCENES}; EXTRA['s8'] = 12.0; EXTRA['s2'] = 1.2; EXTRA['s5'] = 1.2
TURN = 0.9
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'bank-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += TURN
TOTAL = t
FLOOR = 1000


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    if not hits: print('NO CUE', s, li, word); return PRE[s] + ln['start']
    return PRE[s] + hits[min(nth, len(hits) - 1)][at]


def HIT(s, li, w=None, d=0.0): return START[s] + cue(s, li, w) + d


def intro(c, t, T):
    """A bouncy cartoon 'news flash': a TV with the bank's logo on its screen, as a news channel opens a story."""
    c.alpha_composite(Image.new('RGBA', (W, H), (40, 30, 110, 255)))
    d = ImageDraw.Draw(c)
    for i in range(18):   # spinning sunburst
        a0 = i * math.pi / 9 + t * 0.3
        d.polygon([(W / 2, H / 2), (W / 2 + math.cos(a0) * 1600, H / 2 + math.sin(a0) * 1600), (W / 2 + math.cos(a0 + 0.17) * 1600, H / 2 + math.sin(a0 + 0.17) * 1600)], fill=(60, 48, 150))
    p = prog(t, 0.1, 0.7); s = lerp(0.2, 1.0, eob(p))
    tv = Image.new('RGBA', (900, 560), (0, 0, 0, 0)); td = ImageDraw.Draw(tv)
    td.rounded_rectangle((20, 20, 880, 500), 70, fill=CORAL, outline=NAVY, width=12)
    td.rounded_rectangle((80, 70, 820, 450), 40, fill=WHITE, outline=NAVY, width=8)
    td.line([(330, 500), (290, 550)], fill=NAVY, width=12); td.line([(570, 500), (610, 550)], fill=NAVY, width=12)
    lg = logo_card(130, 12); tv.alpha_composite(lg, (int(450 - lg.width / 2), int(260 - lg.height / 2)))
    put(c, tv, W / 2, 470, anchor=(0.5, 0.5), scale=s * (1 + 0.03 * pulse(T)))
    boing(c, bubble('CYBERATTACK!', 80, YEL, NAVY), W / 2, 820, t, 0.8, T)
    boing(c, bubble('As reported, 20 December 2026', 40, WHITE, NAVY), W / 2, 950, t, 1.2, T, beat=False)
    f = font('body', 26); txt = 'An animated explainer by Gennoor Tech. Not made or endorsed by the bank.'
    tw, b = text_w(txt, f); d.text((W / 2 - tw / 2, 1030), txt, font=f, fill=(210, 210, 255, int(255 * clamp((t - 1.4) * 2))))


DOOR = (0.36, 0.58)


def scene1(t, T):
    s = 's1'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    cam = (0.4, 0.5, 1.05 + 0.1 * eio(t / D))
    bg(c, 'bg_street', *cam)
    dx, dy = bgmap('bg_street', *cam, *DOOR)
    for k in range(10):   # money bags fly out of the bank, flapping
        st = cue(s, 1) - 0.3 + k * 1.3; q = prog(t, st, 3.0)
        if 0 < q < 1:
            x = lerp(dx, W + 200, eio(q)); y = dy - 380 * math.sin(q * math.pi * 0.9) + wob(t, 14, 3, k)
            put(c, art('moneybag', 240), x, y, anchor=(0.5, 0.5), scale=(1, 1 + 0.08 * math.sin(t * 22 + k)), rot=-10 * q)
    tl = cue(s, 1) - 0.5
    if t < tl + 0.6:
        st = Image.new('RGBA', (W, H)); intro(st, t, T)
        if t > tl: st.putalpha(int(255 * (1 - prog(t, tl, 0.6))))
        c.alpha_composite(st)
    if t >= tl:
        news_strap(c, t, tl + 0.3, 'ABOUT \u20b992.5 CRORE TAKEN IN CYBERATTACK')
        say(c, '14 to 17 December', 1500, 210, t, cue(s, 1, 'fourteenth') - 0.2, cue(s, 3) - 0.3, 58, T, sub='Pune, Maharashtra')
    t3 = cue(s, 3, 'About') - 0.1
    if t >= t3:
        burst(c, 1300, 380, 330, t, t3)
        for k in range(30):
            st = t3 + (k % 10) * 0.08; q = t - st
            if q > 0:
                put(c, coin(46), 600 + (k * 137) % 1300, -40 + q * 650 + 0.5 * 900 * q * q, anchor=(0.5, 0.5))
        say(c, '\u20b992.5 crore!', 1300, 380, t, t3, None, 110, T, fill=YEL, sub='taken, the reports say', subsize=40)
    return c


def scene2(t, T):
    s = 's2'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    t4 = cue(s, 4) - 0.5
    if t < t4 + 0.8:
        bg(c, 'bg_vault2', 0.5, 0.5, 1.08 + 0.05 * eio(t / D))
        say(c, 'What the police have said', W / 2, 170, t, 0.3, cue(s, 2) - 0.3, 56, T)
        ta = cue(s, 2, 'Attackers') - 0.2
        tl = cue(s, 2, 'one') - 0.3; tb = cue(s, 2, 'codes')
        if t >= tl:
            broke = t >= tb
            boing(c, art('lock_b' if broke else 'lock', 360), 1350, 600, t, tl, T)
            if broke: burst(c, 1350, 600, 300, t, tb); speedlines(c, t, 1350, 600, int(160 * (1 - prog(t, tb, 0.8))))
            say(c, 'One-time password system', 1350, 270, t, tl + 0.2, cue(s, 3) - 0.3, 50, T, sub='meant to prove a payment is genuine', subsize=32)
            if broke: say(c, 'BROKEN INTO, POLICE SAY', 1350, 880, t, tb + 0.1, cue(s, 3) - 0.3, 44, T, fill=CORAL, ink=WHITE)
        if t >= ta:   # the raccoons tiptoe in, on the beat
            q = eoc(prog(t, ta, 2.0)); x = lerp(-300, 560, q)
            char(c, 'raccoons', x, FLOOR - 20 - 20 * abs(math.sin(t * math.pi * 2 / BEAT / 2)), 400, T)
        t3 = cue(s, 3) - 0.3
        if t >= t3:
            shade(c, 120 * prog(t, t3, 0.4))
            for i, (w, big, small, x) in enumerate([('eighty', '\u20b988 crore', 'state rural roads scheme account', 600), ('three', '\u20b93.5 crore', "cricket board's account", 1320)]):
                tw_ = cue(s, 3, w) - 0.2
                if t >= tw_:
                    boing(c, art('moneybag', 260), x, 470, t, tw_, T)
                    say(c, big, x, 720, t, tw_ + 0.1, None, 84, T, fill=YEL, sub=small, subsize=34)
        news_strap(c, t, 0.4, 'WHAT PUNE POLICE HAVE SAID', t1=t4)
    if t >= t4:
        q = prog(t, t4, 0.8)
        cc = Image.new('RGBA', (W, H)); bg(cc, 'bg_city2', 0.5, 0.55, 1.06 + 0.05 * prog(t, t4, D - t4))
        r = np.random.default_rng(3)
        tg = cue(s, 4, 'spread') - 0.2
        n = int(1100 * eoc(prog(t, tg, 3.2)))
        P = r.uniform((80, 280), (W - 80, H - 120), (1100, 2))
        cn = coin(18)
        for i in range(n):
            age = t - (tg + 3.2 * (1 - (1 - i / 1100) ** (1 / 3)))
            hop = max(0, math.sin(min(1, age * 3) * math.pi)) * 18 if age < 0.35 else 0
            cc.alpha_composite(cn, (int(P[i][0] - 9), int(P[i][1] - 9 - hop)))
        if t >= tg:
            raccoons_x = lerp(-400, W + 400, prog(t, tg, 4.0))
            char(cc, 'raccoons_b', raccoons_x, FLOOR - 30, 300, T)
            boing(cc, bubble(f'{min(n, 1100):,} accounts', 72, YEL, NAVY, sub='nearly, the reports say', subsize=34), W / 2, 200, t, tg + 0.2, T)
        t5 = cue(s, 5) - 0.2
        say(cc, 'Ordinary customers not affected, police say', 640, 860, t, t5, None, 40, T, fill=MINT)
        say(cc, 'Still under investigation', 1480, 860, t, cue(s, 5, 'how') - 0.1, None, 40, T, fill=WHITE)
        if q < 1: cc.putalpha(int(255 * q))
        c.alpha_composite(cc)
    return c


def scene3(t, T):
    s = 's3'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_gate', 0.5, 0.5, 1.06 + 0.04 * eio(t / D))
    for k in range(6):   # the raccoons keep running through the open gate
        st = 1.0 + k * 3.6; q = prog(t, st, 1.6)
        if 0 < q < 1: char(c, 'raccoons_b', lerp(-300, W + 300, q), 760, 210, T, alpha=0.9)
    char(c, 'lock', 1560, FLOOR - 20, 360, T)
    say(c, 'We don\u2019t know every detail yet', W / 2, 160, t, 0.4, cue(s, 2) - 0.3, 48, T)
    tq = cue(s, 2) - 0.3
    if t >= tq:
        say(c, 'Is the code right?', 640, 380, t, tq + 0.1, cue(s, 4) - 0.3, 62, T)
        boing(c, tick(110), 1060, 380, t, cue(s, 2, 'right') + 0.1, T, cue(s, 4) - 0.3)
    t2 = cue(s, 3, 'second') - 0.3
    if t >= t2:
        say(c, 'Is any of this normal?', 640, 580, t, t2, cue(s, 4) - 0.3, 62, T, ink=RED)
        if t < cue(s, 4) - 0.3: put(c, mark(110, RED, '?'), 1110, 580, scale=1 + 0.18 * pulse(T), rot=12 * math.sin(t * 6), anchor=(0.5, 0.5), alpha=clamp((t - t2 - 0.3) * 3))
    t4 = cue(s, 4) - 0.3
    if t >= t4:
        shade(c, 120 * prog(t, t4, 0.4))
        for i, (w, big, small) in enumerate([('Huge', '\u20b9 crores', 'huge sums'), ('thousand', '1,100', 'new accounts'), ('four', '4 days', '14 to 17 December')]):
            say(c, big, 430 + i * 530, 430, t, cue(s, 4, w) - 0.2, None, 80, T, fill=YEL, sub=small, subsize=34)
        tl_ = cue(s, 4, 'loud') - 0.2
        burst(c, W / 2, 680, 260, t, tl_)
        say(c, 'LOUD, if someone is watching!', W / 2, 680, t, tl_, None, 60, T, fill=CORAL, ink=WHITE)
    news_strap(c, t, 0.5, 'ONE CHECK: IS THE CODE RIGHT?')
    return c


BOTS = [('bot_watch', SKY), ('bot_count', YEL), ('bot_keys', MINT)]


def chart(c, x, y, w, h, t, t0, spike_t, T):
    if t < t0: return
    d = ImageDraw.Draw(c); n = 22; q = prog(t, t0, 1.4)
    d.rounded_rectangle((x - 24, y - h - 34, x + w + 24, y + 26), 26, fill=WHITE, outline=NAVY, width=6)
    for i in range(int(n * q)):
        bx = x + i * w / n; bh = h * (0.18 + 0.12 * ((i * 7) % 5) / 5) * (1 + 0.15 * pulse(T + i * 0.05))
        d.rounded_rectangle((bx, y - bh, bx + w / n * 0.6, y), 5, fill=SKY)
    if t >= spike_t:
        p = eob(prog(t, spike_t, 0.5)); bx = x + w - w / n * 0.8
        d.rounded_rectangle((bx, y - h * 1.05 * p, bx + w / n * 0.9, y), 6, fill=RED)


def scene4(t, T):
    s = 's4'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_control', 0.35 + 0.3 * eio(t / D), 0.5, 1.1)
    shade(c, 70, (30, 20, 70))
    say(c, 'A team of AI agents!', W / 2, 160, t, cue(s, 1, 'team') - 0.3, cue(s, 2) - 0.3, 64, T, fill=YEL, sub='each with one job, checking each other', subsize=34)
    xs = [420, 960, 1500]
    al = [cue(s, 2) - 0.4, cue(s, 3) - 0.4, cue(s, 4) - 0.4]
    for i, (n, col) in enumerate(BOTS):
        if t >= cue(s, 1, 'team') and t < al[i]:
            hop_in(c, n, xs[i], FLOOR, 420, t, cue(s, 1, 'team') + i * 0.25, T, frm=-1 if i == 0 else (0 if i == 1 else 1), alpha=0.55)
    spike = cue(s, 3, 'Eleven') - 0.1
    if t >= al[0]:
        glow(c, xs[0], FLOOR - 280, 300, SKY, 80)
        char(c, 'bot_watch_b' if spike <= t < spike + 2.5 else 'bot_watch', xs[0], FLOOR, 520, T)
        say(c, 'Knows normal', xs[0], 440, t, al[0] + 0.2, None, 42, T)
        chart(c, 250, 330, 360, 120, t, cue(s, 2, 'rhythm') - 0.3, spike, T)
        burst(c, 610, 260, 120, t, spike)
    if t >= al[1]:
        glow(c, xs[1], FLOOR - 280, 300, YEL, 80)
        tf = cue(s, 3, 'flag') - 0.2
        char(c, 'bot_count_b' if t >= tf else 'bot_count', xs[1], FLOOR, 520, T)
        say(c, 'Counts', xs[1], 440, t, al[1] + 0.2, None, 42, T)
        te = cue(s, 3, 'Eleven') - 0.2
        if t >= te:
            n = int(1100 * eoc(prog(t, te, 1.4)))
            put(c, bubble(f'{n:,} new names', 56, YEL, RED, sub='in 4 days', subsize=30), xs[1], 300, anchor=(0.5, 0.5), scale=1 + 0.04 * pulse(T))
        burst(c, xs[1], 600, 260, t, tf)
    if t >= al[2]:
        glow(c, xs[2], FLOOR - 280, 300, MINT, 80)
        tky = cue(s, 4, 'only') - 0.3
        char(c, 'bot_keys_b' if cue(s, 4, 'device') - 0.2 <= t < tky else 'bot_keys', xs[2], FLOOR, 520, T)
        say(c, 'Checks identity', xs[2], 440, t, al[2] + 0.2, None, 42, T)
        for i, w in enumerate(['device', 'session', 'key']):
            say(c, w.capitalize() + '?', xs[2], 170 + i * 80, t, cue(s, 4, w) - 0.2, tky, 38, T)
        if t >= tky:
            for i in range(3):
                q = eoc(prog(t, tky + i * 0.25, 0.9))
                put(c, key_icon(110), lerp(xs[2], xs[i] + 140, q), lerp(560, 540, q) - 200 * math.sin(math.pi * q), anchor=(0.5, 0.5), rot=360 * q)
            say(c, 'Each holds only the key it needs', W / 2, 160, t, tky + 0.3, None, 50, T, fill=MINT)
    return c


def key_icon(size=80):
    k = ('key', size)
    if k in _cache: return _cache[k]
    S = 4; s = size * S; im = Image.new('RGBA', (s, s // 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = s // 7; cy = s // 4; G, DG = (255, 205, 60), NAVY
    d.ellipse((4, cy - r, 4 + 2 * r, cy + r), fill=G, outline=DG, width=S * 3)
    d.ellipse((4 + r * 0.55, cy - r * 0.45, 4 + r * 1.45, cy + r * 0.45), fill=(0, 0, 0, 0), outline=DG, width=S * 2)
    d.rounded_rectangle((2 * r, cy - s // 26, s - 8, cy + s // 26), 8, fill=G, outline=DG, width=S * 2)
    for x in (s - s // 6, s - s // 3.4): d.rounded_rectangle((x, cy, x + s // 14, cy + s // 8), 6, fill=G, outline=DG, width=S * 2)
    _cache[k] = im.resize((size, size // 2), Image.LANCZOS); return _cache[k]


def tablet(t, s):
    w, h = 760, 420
    im = Image.new('RGBA', (w + 40, h + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((28, 32, w + 28, h + 32), 46, fill=(0, 0, 0, 90))
    d.rounded_rectangle((20, 20, w + 20, h + 20), 46, fill=NAVY); d.rounded_rectangle((44, 44, w - 4, h - 4), 30, fill=WHITE)
    x0, y0 = 80, 70
    d.text((x0, y0), 'Approval needed', font=font('bold', 52), fill=NAVY)
    d.text((x0, y0 + 74), 'A big payment is on hold', font=font('body', 38), fill=INK)
    d.text((x0, y0 + 124), '1,100 new accounts in 4 days', font=font('body', 34), fill=GREY)
    d.text((x0, y0 + 168), 'Far from its usual pattern', font=font('body', 34), fill=GREY)
    for i, (w_, lab, col) in enumerate([('approve', 'Approve', MINT), ('stop', 'STOP', RED)]):
        if t >= cue(s, 3, w_) - 0.2:
            bx = x0 + i * 290; d.rounded_rectangle((bx, y0 + 230, bx + 250, y0 + 310), 40, fill=col, outline=NAVY, width=5)
            tw, bb = text_w(lab, font('bold', 44)); d.text((bx + 125 - tw / 2 - bb[0], y0 + 248 - bb[1]), lab, font=font('bold', 44), fill=WHITE)
    return im


def scroll_steps(c, t, t0, T):
    steps = ['Payment request arrives', 'Watcher: not this account\u2019s normal', 'Counter: 1,100 new names', 'Identity: device and key checked', 'Held, card sent to a person', 'Person decided: STOP']
    for i, tx in enumerate(steps):
        ts = t0 + 0.28 * i
        if t < ts: continue
        y = 320 + i * 96
        boing(c, bubble(tx, 40, WHITE, NAVY), W / 2 + 40, y, t, ts, T, beat=False)
        boing(c, tick(64), W / 2 - 430, y, t, ts + 0.1, T, beat=False)


def scene5(t, T):
    s = 's5'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    t2 = cue(s, 2) - 0.6
    if t < t2 + 0.8:
        bg(c, 'bg_vault2', 0.45, 0.5, 1.12)
        shade(c, 60)
        xs = [400, 960, 1520]
        th = cue(s, 1, 'two') - 0.2
        for i, (n, col) in enumerate(BOTS):
            glow(c, xs[i], FLOOR - 250, 260, col, 70)
            char(c, (n + '_b') if (i < 2 and t >= th + 0.3 * i) else n, xs[i], FLOOR, 470, T)
        d = ImageDraw.Draw(c)
        for k in range(10):   # messages zip between the agents
            st = cue(s, 1, 'pass') - 0.4 + k * 0.35; q = prog(t, st, 0.9)
            if 0 < q < 1:
                a, b = xs[k % 3], xs[(k + 1) % 3]; x = lerp(a, b, q); y = 480 - 200 * math.sin(math.pi * q)
                glow(c, x, y, 60, WHITE, 180); d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=YEL, outline=NAVY, width=4)
        tl = cue(s, 1, 'held') - 0.3
        if t >= tl:
            shade(c, 110 * prog(t, tl, 0.3))
            burst(c, W / 2, 560, 380, t, tl)
            boing(c, art('lock', 300), W / 2, 600, t, tl, T)
            say(c, 'HELD, NOT SENT!', W / 2, 220, t, tl + 0.1, None, 84, T, fill=CORAL, ink=WHITE)
    if t >= t2:
        cc = Image.new('RGBA', (W, H)); bg(cc, 'bg_office2', 0.5, 0.5, 1.06 + 0.04 * prog(t, t2, D - t2))
        say(cc, 'Big money: a person decides', W / 2, 160, t, cue(s, 2, 'person') - 0.4, cue(s, 3) - 0.2, 56, T)
        tstop = cue(s, 3, 'stop') - 0.2
        hop_in(cc, 'manager_b' if t >= tstop else 'manager', 1560, FLOOR, 600, t, cue(s, 2, 'person') - 0.3, T, frm=1)
        if t >= tstop: burst(cc, 1450, 660, 200, t, tstop, RED, YEL)
        tcard = cue(s, 3, 'card') - 0.3; t4 = cue(s, 4) - 0.3
        if tcard <= t < t4 + 0.3:
            hop_in(cc, 'bot_chief', 260, FLOOR, 460, t, tcard - 0.2, T)
            q = eoc(prog(t, tcard, 0.6))
            put(cc, tablet(t, s), lerp(330, 860, q), 520, anchor=(0.5, 0.5), scale=lerp(0.2, 1.0, eob(min(1, prog(t, tcard, 0.6)))), rot=lerp(-20, 0, q))
            ttm = cue(s, 3, 'nobody') - 0.2
            say(cc, 'No answer in time? It goes to the next person', 860, 860, t, ttm, t4, 36, T, fill=YEL)
        if t >= t4:
            shade(cc, 140 * prog(t, t4, 0.4))
            say(cc, 'Every step written down', W / 2, 200, t, t4 + 0.1, None, 58, T, fill=YEL)
            scroll_steps(cc, t, t4 + 0.4, T)
        q = prog(t, t2, 0.8)
        if q < 1: cc.putalpha(int(255 * q))
        c.alpha_composite(cc)
    return c


def scene6(t, T):
    s = 's6'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_control', 0.6, 0.5, 1.14 - 0.04 * eio(t / D))
    tb = cue(s, 1, 'notices') - 0.3
    if t >= tb:   # cartoon alarm: red light sweeping and flashing on the beat
        c.alpha_composite(Image.new('RGBA', (W, H), (230, 30, 40, int(30 + 50 * pulse(T, 0.2)))))
        lay = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(lay); a0 = t * 4
        for k in range(2):
            ang = a0 + k * math.pi
            d.polygon([(W / 2, 40), (W / 2 + math.cos(ang - 0.1) * 1400, 40 + abs(math.sin(ang - 0.1)) * 1400), (W / 2 + math.cos(ang + 0.1) * 1400, 40 + abs(math.sin(ang + 0.1)) * 1400)], fill=(255, 80, 80, 60))
        c.alpha_composite(lay.filter(ImageFilter.GaussianBlur(12)))
    say(c, 'If something slips through...', W / 2, 170, t, 0.3, cue(s, 2) - 0.3, 56, T)
    for i, n in enumerate(['bot_watch_b', 'bot_count_b', 'bot_keys_b']):
        if t >= tb + 0.2 * i: hop_in(c, n, 1250 + i * 230, FLOOR, 380, t, tb + 0.2 * i, T, frm=1)
    t2 = cue(s, 2) - 0.3
    if t >= t2:
        for i, (w, lab, col) in enumerate([('serious', 'Severity: HIGH', CORAL), ('freezes', 'Payments FROZEN', SKY), ('wakes', 'The right people woken', MINT)]):
            say(c, lab, 560, 380 + i * 140, t, cue(s, 2, w) - 0.2, None, 56, T, fill=col, ink=NAVY)
        tf = cue(s, 2, 'freezes')
        if t >= tf:   # frost spreads over the screen edges
            q = prog(t, tf, 0.8); fr = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(fr)
            for k in range(26):
                a = k / 26 * 2 * math.pi; r0 = 1100 - 300 * q
                d.ellipse((W / 2 + math.cos(a) * r0 - 160, H / 2 + math.sin(a) * r0 * 0.6 - 160, W / 2 + math.cos(a) * r0 + 160, H / 2 + math.sin(a) * r0 * 0.6 + 160), fill=(210, 240, 255, int(90 * q)))
            c.alpha_composite(fr.filter(ImageFilter.GaussianBlur(30)))
        tm = cue(s, 2, 'Minutes') - 0.2
        burst(c, W / 2, 260, 300, t, tm)
        say(c, 'MINUTES, NOT DAYS!', W / 2, 260, t, tm, None, 76, T, fill=YEL)
    return c


COURSE = [('agents', 'A team of agents'), ('identity', 'Own identity and keys'), ('behave', 'Watch behaviour'), ('loop', 'People in the loop'), ('night', 'The night it goes wrong')]
TEAM = ['bot_watch', 'bot_count', 'bot_keys', 'bot_chief', 'manager']


def scene7(t, T):
    s = 's7'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_class', 0.5, 0.5, 1.06 + 0.04 * eio(t / D))
    shade(c, 40 + 50 * prog(t, cue(s, 2) - 0.5, 1.0))
    say(c, 'AI-500', W / 2, 220, t, cue(s, 1, 'A') - 0.2, cue(s, 3) - 0.2, 110, T, fill=YEL, sub='Designing and Implementing Multi-Agent AI Solutions', subsize=36)
    burst(c, W / 2, 220, 260, t, cue(s, 1, 'A') - 0.2, SKY, NAVY)
    for i, (w, lab) in enumerate(COURSE):
        tw_ = cue(s, 2, w) - 0.3; x = 260 + i * 350
        if t >= tw_:
            hop_in(c, TEAM[i], x, 840, 360 if TEAM[i] != 'manager' else 400, t, tw_, T, frm=-1 if i < 2 else 1)
            say(c, lab, x, 900 if i % 2 == 0 else 975, t, tw_ + 0.1, None, 34, T)
    t3 = cue(s, 3) - 0.2
    if t >= t3: say(c, 'One insurer\u2019s claims platform', W / 2, 220, t, t3, cue(s, 4) - 0.2, 56, T, sub='the same patterns fit a payment desk', subsize=34)
    t4 = cue(s, 4) - 0.2
    if t >= t4: say(c, 'Prepares you for exam AI-500', W / 2, 220, t, t4, None, 58, T, fill=YEL, sub='Microsoft Certified: Multi-Agent AI Solutions Expert', subsize=32)
    return c


def scene8(t, T):
    s = 's8'; c = Image.new('RGBA', (W, H)); D = sdur(s)
    bg(c, 'bg_sunrise', 0.5, 0.6, 1.08 + 0.04 * eio(t / D))
    te = cue(s, 2) - 0.3
    if t < te + 0.6:
        for i, w in enumerate(['watches', 'checks', 'ask']):
            say(c, ['Watches', 'Checks itself', 'Asks a person'][i], 480 + i * 480, 330, t, cue(s, 1, w) - 0.2, te, 60, T, fill=[SKY, MINT, CORAL][i])
        char(c, 'crowd', W / 2, FLOOR + 20, 380, T)
    if t >= te:
        q = prog(t, te, 0.6)
        c.alpha_composite(Image.new('RGBA', (W, H), (255, 236, 160, int(245 * q))))
        d = ImageDraw.Draw(c)
        for i in range(18):
            a0 = i * math.pi / 9 + t * 0.25
            d.polygon([(W / 2, 560), (W / 2 + math.cos(a0) * 1600, 560 + math.sin(a0) * 1600), (W / 2 + math.cos(a0 + 0.17) * 1600, 560 + math.sin(a0 + 0.17) * 1600)], fill=(255, 225, 120, int(255 * q)))
        if 'logo' not in _cache:
            lg = Image.open(LOGO).convert('RGBA'); _cache['logo'] = lg.resize((int(lg.width * 0.95), int(lg.height * 0.95)), Image.LANCZOS)
        put(c, _cache['logo'], W / 2, 230, alpha=q, anchor=(0.5, 0.5), scale=1 + 0.02 * pulse(T))
        say(c, 'SUBSCRIBE', W / 2, 470, t, cue(s, 2, 'Subscribe') - 0.2, None, 84, T, fill=RED, ink=WHITE)
        say(c, 'AI-500: Multi-Agent AI on Azure', W / 2, 680, t, cue(s, 2, 'playlist') - 0.5, None, 60, T, sub='Playlist', subsize=34)
        confetti(c, t, te + 0.4)
        for i, n in enumerate(['bot_watch_b', 'bot_count', 'bot_keys', 'bot_chief_b']):
            char(c, n, [190, 400, 1520, 1730][i], 1060, 280, T + i * 0.1)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}
SHAKES = []


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        end = START[s] + sdur(s)
        if nxt and end <= T < START[nxt]:
            q = (T - end) / TURN
            im = iris(finish(RENDER[s](sdur(s), T), T), finish(RENDER[nxt](0.0, T), T), q)
            break
        if nxt is None or T < START[nxt]:
            ts = min(T - START[s], sdur(s))
            im = finish(RENDER[s](ts, T), T, logo=not (s == 's1' and ts < cue('s1', 1) - 0.2) and not (s == 's8' and ts > cue('s8', 2)))
            break
    amt = sum(22 * math.exp(-(T - h) * 6) for h in SHAKES if 0 <= T - h < 0.6)
    im = shake(im, amt, T)
    fin = clamp(T / 0.5); fout = clamp((TOTAL - T) / 1.2)
    if min(fin, fout) < 1: im = Image.blend(Image.new('RGB', (W, H), (20, 14, 60)), im, min(fin, fout))
    return im


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for s in SCENES[:-1]: e(s, sdur(s), 'swoosh', 0)
    s = 's1'
    e(s, 0.1, 'tvpop', 0); e(s, 0.8, 'boing', 0); e(s, cue(s, 1) - 0.3, 'flap', 0.3); e(s, cue(s, 1, 'fourteenth') - 0.2, 'pop', 0.4)
    e(s, cue(s, 3, 'About') - 0.1, 'hit', 0); e(s, cue(s, 3, 'About') - 0.1, 'coins', 0)
    s = 's2'
    e(s, 0.3, 'pop', 0); e(s, cue(s, 2, 'Attackers') - 0.2, 'sneak', -0.4); e(s, cue(s, 2, 'one') - 0.3, 'boing', 0.4); e(s, cue(s, 2, 'codes'), 'crash', 0.3)
    e(s, cue(s, 3, 'eighty') - 0.2, 'hit', -0.3); e(s, cue(s, 3, 'three') - 0.2, 'hit', 0.3)
    e(s, cue(s, 4, 'spread') - 0.2, 'scatter', 0); e(s, cue(s, 4, 'spread'), 'zip', 0); e(s, cue(s, 5) - 0.2, 'pop', -0.3); e(s, cue(s, 5, 'how') - 0.1, 'pop', 0.3)
    s = 's3'
    e(s, 0.4, 'pop', 0); e(s, cue(s, 2) - 0.2, 'pop', -0.3); e(s, cue(s, 2, 'right') + 0.1, 'ding', 0)
    e(s, cue(s, 3, 'second') - 0.3, 'uhoh', 0)
    for w in ['Huge', 'thousand', 'four']: e(s, cue(s, 4, w) - 0.2, 'pop', 0)
    e(s, cue(s, 4, 'loud') - 0.2, 'hit', 0)
    s = 's4'
    e(s, cue(s, 1, 'team') - 0.3, 'boing', 0)
    for i, li in enumerate([2, 3, 4]): e(s, cue(s, li) - 0.4, 'boing', -0.5 + 0.5 * i)
    e(s, cue(s, 3, 'Eleven') - 0.1, 'hit', -0.4); e(s, cue(s, 3, 'flag') - 0.2, 'hit', 0); e(s, cue(s, 4, 'only') - 0.3, 'keys', 0)
    s = 's5'
    e(s, cue(s, 1, 'pass') - 0.4, 'zips', 0); e(s, cue(s, 1, 'two') - 0.2, 'pop', -0.4); e(s, cue(s, 1, 'held') - 0.3, 'slam', 0)
    e(s, cue(s, 2, 'person') - 0.3, 'boing', 0.4); e(s, cue(s, 3, 'card') - 0.3, 'swoosh', -0.2)
    e(s, cue(s, 3, 'approve') - 0.2, 'ding', -0.2); e(s, cue(s, 3, 'stop') - 0.2, 'buzzer', 0.3); e(s, cue(s, 4) - 0.3, 'ticks', 0)
    s = 's6'
    e(s, cue(s, 1, 'notices') - 0.3, 'siren', 0)
    for w in ['serious', 'freezes', 'wakes']: e(s, cue(s, 2, w) - 0.2, 'pop', 0)
    e(s, cue(s, 2, 'freezes'), 'freeze', 0); e(s, cue(s, 2, 'wakes'), 'bell', 0.3); e(s, cue(s, 2, 'Minutes') - 0.2, 'hit', 0)
    s = 's7'
    e(s, cue(s, 1, 'A') - 0.2, 'hit', 0)
    for i, (w, _) in enumerate(COURSE): e(s, cue(s, 2, w) - 0.3, 'boing', -0.6 + 0.3 * i)
    e(s, cue(s, 4) - 0.2, 'pop', 0)
    s = 's8'
    e(s, cue(s, 2) - 0.3, 'tada', 0); e(s, cue(s, 2, 'Subscribe') - 0.2, 'pop', 0); e(s, cue(s, 2, 'playlist') - 0.5, 'pop', 0.3)
    return E


for (tt, k, p) in all_events():
    if k in ('hit', 'crash', 'slam'): SHAKES.append(tt)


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
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'attack': START['s2'] + cue('s2', 2, 'codes'), 'turn': START['s4'], 'alarm': START['s6'], 'end': START['s8'] + cue('s8', 2) - 0.3, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/b3stills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/b3stills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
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
