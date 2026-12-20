"""The illustrated Build Real-Time AI on Microsoft Fabric course video: an isometric toy world, built piece by piece.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {s: 0.6 for s in SCENES}; PRE['s1'] = 0.9
EXTRA = {s: 0.8 for s in SCENES}; EXTRA['s8'] = 11.0
SW = 0.8                         # the board slides away and the next one rises in
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'fabric-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += SW * 0.5
TOTAL = t


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def label(c, text, x, y, t, t0, size=42, fill=WARM, ink=INK, dot=None):
    pop(c, card(text, size, fill, ink, dot=dot), x, y, t, t0)


def stage_tile(n, name, col):
    return card([(n, 34, WHITE), (name, 40, WHITE)], fill=col, pad=(36, 20), width=330)


# =========================================================================================
SPOTS = [(420, 640), (760, 560), (1120, 620), (1480, 560), (600, 840), (1000, 860), (1400, 820), (1700, 700)]


def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_town', 0.3 + 0.4 * eio(t / sdur(s)), 0.5, 1.12)
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    late = t >= l2 and t < l4
    for i, (x, y) in enumerate(SPOTS):
        t0 = 0.4 + i * 0.45
        im = art('parcel', 110)
        if late and t >= l3:
            g = im.convert('LA').convert('RGBA'); g.putalpha(im.getchannel('A')); im = g
        drop(c, im, x, y, t, t0, 0.7, 600)
        if t >= cue(s, 4, 'scored') - 0.2 + i * 0.12:
            glowdot(c, x + 40, y - 120, 18, [MINT, SUN, MINT, CORAL, MINT, MINT, SUN, MINT][i])
    if t < l2 - 0.2: label(c, 'Orders, all day long', 960, 150, t, cue(s, 1, 'orders') - 0.2, 50)
    if l2 - 0.2 <= t < l4 - 0.2:
        pop(c, art('calendar', 300), 1620, 400, t, l2 - 0.2)
        label(c, "Yesterday's report", 1620, 190, t, cue(s, 2, 'yesterday') - 0.3, 44, fill=CORAL, ink=WHITE)
    if l3 - 0.2 <= t < l4 - 0.2:
        label(c, 'Too late to act', 960, 960, t, l3 - 0.1, 48, fill=INK, ink=WHITE)
    if t >= l4 - 0.2:
        db = art('dashboard', 380)
        drop(c, db, 1600, 560, t, cue(s, 4, 'live') - 0.3, 0.8, 800)
        label(c, 'Scored the moment it arrives', 760, 150, t, cue(s, 4, 'scored') - 0.2, 46, fill=TURQ, ink=WHITE)
        label(c, 'Live', 1600, 150, t, cue(s, 4, 'live') - 0.1, 50, fill=CORAL, ink=WHITE, dot=WHITE)
    return c


# =========================================================================================
STAGES = [('1', 'The data', TURQ), ('2', 'The model', LAV), ('3', 'Serving it', CORAL), ('4', 'Put to work', (90, 170, 120))]


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_island', 0.5, 0.5, 1.15 + 0.05 * eio(t / sdur(s)))
    l2, l3 = cue(s, 2), cue(s, 3)
    if t < l2 + 0.6:
        tt = cue(s, 1, 'Microsoft') - 0.4
        pop(c, card([('Build Real-Time AI', 76, INK), ('on Microsoft Fabric', 76, TEAL)], pad=(60, 34)), W / 2, 420, t, tt)
        label(c, 'One real project', W / 2, 650, t, cue(s, 1, 'one') - 0.2, 46, fill=SUN)
    else:
        put(c, card([('Build Real-Time AI on Microsoft Fabric', 50, INK)], pad=(44, 22)), W / 2, 170, anchor=(0.5, 0.5))
        label(c, 'Four stages', W / 2, 330, t, l2 + 0.6, 50, fill=SUN)
    for i, (n, name, col) in enumerate(STAGES):
        w = ['data', 'model', 'serving', 'putting'][i]
        t0 = cue(s, 2, w) - 0.2
        x = 330 + i * 420; y = 640
        if t >= l2 + 0.6:
            drop(c, stage_tile(n, name, col), x, y + 90, t, max(t0, l2 + 0.6), 0.7, 500, shadow=True)
            if i and t >= l3 - 0.1 + 0.3 * i:
                arrow(c, x - 250, y + 40, x - 175, y + 40, t, l3 - 0.1 + 0.3 * i, 0.4, TEAL, 10)
    if t >= cue(s, 3, 'nothing') - 0.2:
        label(c, 'Nothing is a toy example', W / 2, 940, t, cue(s, 3, 'nothing') - 0.2, 46, fill=INK, ink=WHITE)
    return c


# =========================================================================================
def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        bg(c, 'bg_island', 0.5, 0.55, 1.2)
        tl = cue(s, 1, 'lakehouse') - 0.4
        drop(c, art('lakehouse', 380), 960, 640, t, tl, 0.8, 800)
        label(c, 'Workspace + lakehouse', 960, 220, t, cue(s, 1, 'workspace') - 0.2, 46, fill=TURQ, ink=WHITE)
        tp = cue(s, 1, 'OneLake') - 0.3
        drop(c, art('portal', 300), 460, 640, t, tp, 0.7, 700)
        label(c, 'OneLake shortcuts', 460, 860, t, tp + 0.2, 42)
        tpl = cue(s, 1, 'pipeline') - 0.3
        drop(c, art('pipeline', 230), 1480, 650, t, tpl, 0.7, 700)
        label(c, 'A pipeline lands 5 history files', 1480, 860, t, cue(s, 1, 'five') - 0.2, 40)
        return c
    bg(c, 'bg_refinery', 0.3 + 0.3 * eio((t - l2) / (sdur(s) - l2)), 0.6, 1.15)
    drop(c, art('notebook', 260), 300, 700, t, l2 - 0.2, 0.7, 600)
    label(c, 'Notebooks', 300, 880, t, cue(s, 2, 'notebooks') - 0.1, 42)
    bars = [('bronze', 'bar_bronze', 'Bronze', 'raw, as it landed'), ('silver', 'bar_silver', 'Silver', 'cleaned up'), ('gold', 'bar_gold', 'Gold', 'ready for the model')]
    for i, (w, sp, name, sub) in enumerate(bars):
        x = 760 + i * 440
        t0 = cue(s, 2, w) - 0.3
        drop(c, art(sp, 170), x, 700, t, t0, 0.7, 700)
        pop(c, card([(name, 44, INK)], fill=[(222, 160, 110), (220, 226, 232), SUN][i]), x, 500, t, t0 + 0.2)
        if i: arrow(c, x - 320, 650, x - 130, 650, t, t0 - 0.1, 0.4, TEAL, 8)
        w3 = ['bronze', 'silver', 'gold'][i]
        try: t3 = cue(s, 3, w3) - 0.2
        except IndexError: t3 = None
        if t3 is not None: label(c, sub, x, 850, t, t3, 36, fill=WARM)
    return c


# =========================================================================================
def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    l3 = cue(s, 3)
    bg(c, 'bg_track', 0.35 + 0.3 * eio(t / sdur(s)), 0.55, 1.12)
    tr = cue(s, 1, 'head') - 0.4
    race = eio(prog(t, tr, 3.0))
    a, b = art('car_a', 150), art('car_b', 150)
    lead = 1.0 if t < l3 else 1.0
    xa = lerp(-200, 1380, race); xb = lerp(-200, 1180, race)
    ground_shadow(c, xa, 760, a.width * 0.8, 70); put(c, a, xa, 740 + wob(t, 3, 4))
    ground_shadow(c, xb, 900, b.width * 0.8, 70); put(c, b, xb, 880 + wob(t, 3, 4, 1))
    label(c, 'MLflow experiment', 960, 170, t, cue(s, 1, 'MLflow') - 0.3, 50, fill=LAV, ink=WHITE)
    tk = cue(s, 2) - 0.2
    for i in range(4):
        pop(c, card([(f'Run {i + 1}', 34, INK)], pad=(26, 14)), 260 + i * 210, 330, t, tk + 0.25 * i)
    if t >= cue(s, 2, 'tried') - 0.2:
        label(c, 'Every run is tracked', 560, 450, t, cue(s, 2, 'tried') - 0.3, 40)
    if t >= l3 - 0.2:
        drop(c, art('trophy', 220), xa, 610, t, cue(s, 3, 'beats') - 0.3, 0.7, 500, shadow=False)
        label(c, 'Beats the simple baseline', 1350, 330, t, cue(s, 3, 'baseline') - 0.3, 42, fill=SUN)
        drop(c, art('shelf', 170), 1500, 560, t, cue(s, 3, 'registered') - 0.3, 0.7, 600)
        label(c, 'Registered, versioned model', 1500, 620, t, cue(s, 3, 'versioned') - 0.2, 38, fill=TURQ, ink=WHITE)
    return c


# =========================================================================================
def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    l3 = cue(s, 3)
    if t < l3 - 0.3:
        bg(c, 'bg_street', 0.4 + 0.2 * eio(t / l3), 0.55, 1.12)
        drop(c, art('kiosk', 400), 1420, 720, t, cue(s, 1, 'real') - 0.3, 0.8, 700)
        label(c, 'Real-time endpoint', 1420, 240, t, cue(s, 1, 'endpoint') - 0.2, 46, fill=CORAL, ink=WHITE)
        drop(c, art('counter', 300), 520, 760, t, cue(s, 1, 'checkout') - 0.4, 0.7, 700)
        label(c, 'Checkout app', 520, 860, t, cue(s, 1, 'checkout') - 0.1, 42)
        to = cue(s, 1, 'order') - 0.2
        for k in range(3):                       # orders go out, scores come back
            t0 = to + k * 1.6
            if t0 <= t < t0 + 1.5:
                q = (t - t0) / 1.5
                if q < 0.5:
                    x = lerp(600, 1340, eio(q * 2)); y = 560 - 120 * math.sin(math.pi * q * 2)
                    put(c, art('parcel', 70), x, y, anchor=(0.5, 0.5))
                else:
                    x = lerp(1340, 600, eio(q * 2 - 1)); y = 520 - 120 * math.sin(math.pi * (q * 2 - 1))
                    glowdot(c, x, y, 20, MINT)
        if t >= cue(s, 2) - 0.2:
            label(c, 'Scored while the customer is still there', W / 2, 960, t, cue(s, 2) - 0.2, 44, fill=TURQ, ink=WHITE)
        return c
    bg(c, 'bg_night', 0.3, 0.55, 1.12)
    tn = l3 - 0.2
    x = lerp(-700, 2400, prog(t, tn, (sdur(s) - tn) * 1.05))
    tr = art('train', 260)
    ground_shadow(c, x, 760, tr.width * 0.8, 60); put(c, tr, x, 760)
    label(c, 'Every night', 560, 200, t, cue(s, 3, 'night') - 0.3, 50, fill=LAV, ink=WHITE)
    label(c, 'A batch pipeline re-scores the open orders', 1100, 360, t, cue(s, 3, 'batch') - 0.2, 42)
    return c


# =========================================================================================
def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_control', 0.4 + 0.2 * eio(t / sdur(s)), 0.55, 1.12)
    l2, l3 = cue(s, 2), cue(s, 3)
    st = art('stream', 300)
    te = cue(s, 1, 'eventstream') - 0.3
    if t >= te:
        q = eoc(prog(t, te, 0.8))
        crop = st.crop((0, 0, max(1, int(st.width * q)), st.height))
        put(c, crop, 120, 820, anchor=(0, 1.0))
        label(c, 'Eventstream', 460, 560, t, te + 0.2, 42, fill=TURQ, ink=WHITE)
    drop(c, art('eventhouse', 320), 900, 780, t, cue(s, 1, 'eventhouse') - 0.3, 0.7, 700)
    label(c, 'Eventhouse', 900, 860, t, cue(s, 1, 'eventhouse') - 0.1, 42)
    drop(c, art('dashboard', 360), 1320, 760, t, cue(s, 1, 'live') - 0.3, 0.7, 800)
    label(c, 'Live dashboard', 1320, 860, t, cue(s, 1, 'live') - 0.1, 42, fill=CORAL, ink=WHITE)
    if t >= l2 - 0.3:
        tb = l2 - 0.2
        put(c, art('bell', 200), 1700, 420, anchor=(0.5, 0.5), rot=wob(t, 14, 3) if t < tb + 2.5 else 0)
        label(c, 'Activator alert', 1700, 230, t, cue(s, 2, 'Activator') - 0.1, 42, fill=SUN)
        pop(c, art('worker_alert', 300), 1700, 860, t, cue(s, 2, 'person') - 0.4, anchor=(0.5, 1.0))
    if t >= l3 - 0.3:
        c.alpha_composite(Image.new('RGBA', (W, H), (20, 60, 70, int(110 * prog(t, l3 - 0.3, 0.4)))))
        drop(c, art('report', 520), 960, 820, t, l3 - 0.2, 0.8, 900)
        label(c, 'Power BI report', 960, 200, t, cue(s, 3, 'Power') - 0.2, 50, fill=SUN)
        label(c, 'Direct Lake semantic model', 960, 930, t, cue(s, 3, 'Direct') - 0.2, 44, fill=TURQ, ink=WHITE)
    return c


# =========================================================================================
CHAIN = [('pipeline', 160, 260), ('lakehouse', 200, 560), ('bar_gold', 110, 840), ('trophy', 150, 1100), ('kiosk', 200, 1360), ('dashboard', 200, 1610), ('bell', 120, 1810)]


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_island', 0.5, 0.5, 1.05)
    l2, l3 = cue(s, 2), cue(s, 3)
    label(c, '27 lessons', 420, 200, t, cue(s, 1, 'twenty') - 0.2, 56, fill=TURQ, ink=WHITE)
    label(c, 'About 3 hours', 940, 200, t, cue(s, 1, 'three') - 0.2, 56, fill=LAV, ink=WHITE)
    label(c, 'Quizzes along the way', 1490, 200, t, cue(s, 1, 'quizzes') - 0.2, 50, fill=SUN)
    for i, (sp, h, x) in enumerate(CHAIN):
        drop(c, art(sp, h), x, 700, t, l2 - 0.3 + 0.3 * i, 0.7, 600)
    label(c, 'You build every piece yourself', W / 2, 880, t, cue(s, 2, 'build') - 0.2, 46)
    te = cue(s, 3, 'end') - 0.3
    if t >= te:
        q = eio(prog(t, te, 2.2))
        x = lerp(CHAIN[0][2], CHAIN[-1][2], q)
        d = ImageDraw.Draw(c)
        d.line([(CHAIN[0][2], 760), (x, 760)], fill=SUN + (255,), width=12)
        glowdot(c, x, 760, 22, SUN)
        label(c, 'End to end', W / 2, 990, t, te + 0.2, 46, fill=CORAL, ink=WHITE)
    return c


# =========================================================================================
def logo_card():
    k = ('logo',)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * 130 / lg.height), 130), Image.LANCZOS)
        im = card([(' ', 40, INK)], width=lg.width + 80, pad=(40, 60)).copy()
        im.alpha_composite(lg, ((im.width - lg.width) // 2, (im.height - lg.height) // 2 - 10))
        _cache[k] = im
    return _cache[k]


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_town', 0.6, 0.5, 1.12)
    l2 = cue(s, 2)
    for i, (x, y) in enumerate(SPOTS[:6]):
        put(c, art('parcel', 100), x, y); glowdot(c, x + 36, y - 110, 16, MINT)
    if t < l2 - 0.3:
        drop(c, art('dashboard', 420), 1500, 620, t, 0.3, 0.8, 800)
        label(c, 'From a day late, to live', 760, 200, t, cue(s, 1, 'live') - 0.4, 56, fill=CORAL, ink=WHITE)
        return c
    c.alpha_composite(Image.new('RGBA', (W, H), (20, 60, 70, int(150 * prog(t, l2 - 0.3, 0.4)))))
    ts = cue(s, 2, 'Subscribe')
    pressed = ts + 0.1 <= t < ts + 0.4
    sub = card([('Subscribe', 70, WHITE)], fill=RED, pad=(60, 30))
    pop(c, sub, 620, 400 + (10 if pressed else 0), t, l2 - 0.2)
    pl = card([('Playlist', 40, TEAL), ('Build Real-Time AI', 60, INK), ('on Microsoft Fabric', 60, INK)], pad=(54, 30))
    pop(c, pl, 1300, 420, t, cue(s, 2, 'playlist') - 0.4)
    pop(c, logo_card(), W / 2, 760, t, l2 + 0.4)
    pop(c, card([('@GennoorTech', 40, INK)], pad=(30, 14)), W / 2, 920, t, l2 + 0.6)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        end = START[s] + sdur(s)
        if nxt and end - SW * 0.5 <= T < START[nxt] + SW * 0.5 and T >= end - SW * 0.5:
            # the old board slides up and away while the new one rises from below
            q = eio((T - (end - SW * 0.5)) / SW)
            a = RENDER[s](sdur(s)); b = RENDER[nxt](max(0, T - START[nxt]))
            im = Image.new('RGBA', (W, H), (20, 60, 70, 255))
            im.alpha_composite(a, (0, int(-H * q)))
            im.alpha_composite(b, (0, int(H * (1 - q))))
            break
        if nxt is None or T < START[nxt]:
            im = RENDER[s](min(T - START[s], sdur(s)))
            break
    fin = clamp(T / 0.6); fout = clamp((TOTAL - T) / 1.0)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), (20, 60, 70)), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]): e(s, sdur(s) - SW * 0.5, 'swoosh', 0)
    s = 's1'
    for i, (x, y) in enumerate(SPOTS): e(s, 0.4 + i * 0.45 + 0.35, 'plonk', (x - 960) / 1200)
    e(s, cue(s, 2) - 0.2, 'pop', 0.5); e(s, cue(s, 3) - 0.1, 'thud', 0)
    for i in range(8): e(s, cue(s, 4, 'scored') - 0.2 + i * 0.12, 'ding', -0.6 + 0.15 * i)
    e(s, cue(s, 4, 'live') - 0.3 + 0.35, 'plonk_big', 0.5)
    s = 's2'
    e(s, cue(s, 1, 'Microsoft') - 0.4, 'pop', 0)
    for i, w in enumerate(['data', 'model', 'serving', 'putting']): e(s, max(cue(s, 2, w) - 0.2, cue(s, 2) + 0.6) + 0.35, 'plonk', -0.6 + 0.4 * i)
    for i in range(1, 4): e(s, cue(s, 3) - 0.1 + 0.3 * i, 'tick', 0)
    s = 's3'
    e(s, cue(s, 1, 'lakehouse') - 0.4 + 0.4, 'plonk_big', 0); e(s, cue(s, 1, 'OneLake') - 0.3 + 0.35, 'whirr', -0.5); e(s, cue(s, 1, 'pipeline') - 0.3 + 0.35, 'plonk', 0.5)
    for j in range(5): e(s, cue(s, 1, 'five') + 0.15 * j, 'tick', 0.5)
    e(s, cue(s, 2) - 0.2 + 0.35, 'plonk', -0.6)
    for i, w in enumerate(['bronze', 'silver', 'gold']): e(s, cue(s, 2, w) - 0.3 + 0.35, 'clink', -0.2 + 0.3 * i)
    s = 's4'
    e(s, cue(s, 1, 'head') - 0.4, 'race', 0)
    for i in range(4): e(s, cue(s, 2) - 0.2 + 0.25 * i, 'tick', -0.6 + 0.2 * i)
    e(s, cue(s, 3, 'beats') - 0.3 + 0.35, 'ding', 0.3); e(s, cue(s, 3, 'registered') - 0.3 + 0.35, 'plonk', 0.5)
    s = 's5'
    e(s, cue(s, 1, 'real') - 0.3 + 0.4, 'plonk_big', 0.5); e(s, cue(s, 1, 'checkout') - 0.4 + 0.35, 'plonk', -0.5)
    for k in range(3): e(s, cue(s, 1, 'order') - 0.2 + k * 1.6, 'swish', -0.3); e(s, cue(s, 1, 'order') - 0.2 + k * 1.6 + 0.75, 'ding', -0.3)
    e(s, cue(s, 3) - 0.2, 'train', 0)
    s = 's6'
    e(s, cue(s, 1, 'eventstream') - 0.3, 'water', -0.5); e(s, cue(s, 1, 'eventhouse') - 0.3 + 0.35, 'plonk', 0); e(s, cue(s, 1, 'live') - 0.3 + 0.35, 'plonk', 0.3)
    e(s, cue(s, 2) - 0.2, 'bell', 0.6); e(s, cue(s, 3) - 0.2 + 0.4, 'plonk_big', 0)
    s = 's7'
    for w in ['twenty', 'three', 'quizzes']: e(s, cue(s, 1, w) - 0.2, 'pop', 0)
    for i, (_, _, x) in enumerate(CHAIN): e(s, cue(s, 2) - 0.3 + 0.3 * i + 0.35, 'plonk', (x - 960) / 1200)
    e(s, cue(s, 3, 'end') - 0.3, 'zip', 0)
    s = 's8'
    e(s, 0.3 + 0.4, 'plonk_big', 0.5); e(s, cue(s, 2) - 0.2, 'pop', -0.3); e(s, cue(s, 2, 'Subscribe') + 0.1, 'click', -0.3); e(s, cue(s, 2, 'playlist') - 0.4, 'ding', 0.3)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'fabric-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'live': START['s1'] + cue('s1', 4) - 0.2, 'night': START['s5'] + cue('s5', 3) - 0.2,
                                                                                     'day': START['s6'], 'end': START['s8'] + cue('s8', 2) - 0.3}}))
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
