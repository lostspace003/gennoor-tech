"""The illustrated AB-620 course video: a 1960s travel-poster film, the exam as a train line with three stations.
python3 film.py plan | stills t1,t2,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
EXTRA = {'s1': 0.6, 's2': 0.6, 's3': 1.6, 's4': 0.5, 's5': 0.5, 's6': 0.8, 's7': 0.8, 's8': 6.5}
GAP = 0.3
XF = {'s1': ('iris', 0.9), 's2': ('iris', 0.9), 's3': ('train', 1.2), 's4': ('train', 1.2), 's5': ('train', 1.2),
      's6': ('iris', 0.9), 's7': ('iris', 0.9)}
TM, START = {}, {}
t = 0.0
for s in SCENES:
    TM[s] = json.loads((VOICE / f'ab620-full-{s}.timing.json').read_text())
    START[s] = t
    t += TM[s]['duration'] + EXTRA[s] + GAP
TOTAL = t - GAP
EVENTS = []


def sdur(s): return TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return hits[nth][at]


def ev(s, t, kind, pan=0.0): EVENTS.append((round(START[s] + t, 3), kind, pan))


def wob(t, a=1.0, f=1.0, ph=0.0): return a * math.sin(t * f * 2 * math.pi + ph)


def plane(c, x, y, ang, size=150, alpha=1.0):
    put(c, art('s1_plane', None, size), x, y, alpha=alpha, anchor=(0.5, 0.5), rot=ang)


def header(c, t, s, num, title, sub, t0=0.15):
    im = sign(title, sub, num=num, size=78, subsize=36)
    slide_in(c, im, 60, 50, t, t0, dx=-700, dur=0.7, anchor=(0, 0))


def label(c, text, x, y, t, t0, size=42, fill=CREAM, ink=NAVY, edge=None, alpha=1.0, anchor=(0.5, 0.5)):
    pop_in(c, tag(text, size, fill, ink, edge), x, y, t, t0, anchor=anchor, alpha=alpha)


def train_im():
    return art('train2', None, 1250)


# =========================================================================================
# 1. The morning: the same questions fly in
# =========================================================================================
Q = ['Where is my order?', 'How many leave days do I have?', 'How do I raise a request?']


def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 's1_bg', 0.45 + 0.1 * eio(t / sdur(s)), 0.9, scale=1.12)
    l2, l3 = cue(s, 2), cue(s, 3)
    # the hook
    hl = sign('Every morning, the same questions', None, size=84, fill=CREAM, ink=NAVY)
    fade_hl = 1 - prog(t, l3 - 0.3, 0.5)
    slide_in(c, hl, W / 2, 120, t, 0.2, dy=-60, anchor=(0.5, 0.5), alpha=fade_hl)
    # the worker, overwhelmed, then relieved of the work
    wk = art('s1_worker', 560)
    wx = 600 - 140 * eio(prog(t, l3, 1.0))
    put(c, shadow_of(wk, 18, 60), wx + 10, 1060, anchor=(0.5, 1.0))
    put(c, wk, wx, 1050 + wob(t, 3, 0.5), anchor=(0.5, 1.0), scale=(1.0, 1 + 0.008 * math.sin(t * 2.4)))
    # loose planes circling the worker all the time (the volume)
    for k in range(5):
        a0 = 0.6 + k * 1.3
        if t < a0: continue
        th = (t - a0) * (0.9 + 0.12 * k) + k
        px = wx + 330 * math.cos(th); py = 520 + 120 * math.sin(th) - 40 * k % 80
        al = clamp((t - a0) * 2) * (1 - prog(t, l3 + 0.4, 0.6))
        plane(c, px, py, -math.degrees(math.atan2(120 * math.cos(th), -330 * math.sin(th))) * 0.6, 110, al)
        if abs(t - a0) < 0.5 / FPS: pass
    # the three questions arrive on planes and line up on the right
    times = [cue(s, 1, 'order') - 0.9, cue(s, 1, 'leave') - 0.9, cue(s, 1, 'raise') - 0.9]
    back = cue(s, 2, 'back')
    for i, (q, ta) in enumerate(zip(Q, times)):
        if t < ta: continue
        p = eoc(prog(t, ta, 1.1))
        tx, ty = 1180, 330 + i * 150
        x = lerp(W + 200, tx, p); y = lerp(ty - 140, ty, p) - 30 * math.sin(math.pi * p)
        gone = prog(t, l3 + 1.2, 0.6)
        if gone >= 1: break
        # re-pop on "back again"
        sh = 0
        if back - 0.1 < t < back + 0.5: sh = 10 * math.sin((t - back) * 40) * (1 - prog(t, back, 0.5))
        al = 1 - gone
        plane(c, x - 70, y - 8 + wob(t, 4, 0.7, i), -8 + 10 * (1 - p), 130, al)
        put(c, tag(q, 38), x + 10 + sh, y, alpha=al, anchor=(0, 0.5))
        if p < 1 and abs(t - ta) < 0.5 / FPS: pass
        # answered by hand: a tick, which comes off again the next morning
        tt = cue(s, 2, 'answers') + 0.5 * i
        if tt <= t < back:
            pop_in(c, tick_mark(54), x - 10, y - 30, t, tt, anchor=(0.5, 0.5))
    # "the next morning"
    nm = cue(s, 2, 'next')
    if nm - 0.2 <= t < l3 + 0.2:
        al = 1 - prog(t, l3 - 0.2, 0.4)
        pop_in(c, sign('The next morning...', None, size=64, fill=ORANGE, ink=CREAM), 1500, 840, t, nm - 0.2, alpha=al)
    # line 3: the agent, and Microsoft Teams
    if t >= l3 + 0.2:
        ag = art('agent2', 440)
        pop_in(c, ag, 1060, 1050 + wob(t, 6, 0.6), t, cue(s, 3, 'agent') - 0.1, anchor=(0.5, 1.0), rot0=-10)
        teams(c, t, s)
    return c


def teams(c, t, s):
    t0 = cue(s, 3, 'Teams') - 0.3
    if t < t0: return
    p = eob(prog(t, t0, 0.6), 1.2)
    k = ('teams', t >= cue(s, 3, 'answers') + 0.2, t >= cue(s, 3, 'chat'), t >= cue(s, 3, 'done'))
    if k not in _cache:
        im = Image.new('RGBA', (700, 560), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((10, 16, 690, 556), 30, fill=(20, 28, 45, 90))
        d.rounded_rectangle((0, 0, 680, 540), 30, fill=PAPER)
        d.rounded_rectangle((0, 0, 680, 92), 30, fill=NAVY); d.rectangle((0, 60, 680, 92), fill=NAVY)
        d.ellipse((30, 26, 70, 66), fill=MUSTARD)
        d.text((88, 46), 'Microsoft Teams', font=font('jostb', 40), fill=CREAM, anchor='lm')
        im.alpha_composite(bubble(['Where is my order?'], fill=(225, 214, 190)), (230, 120))
        if k[1]: im.alpha_composite(bubble(['It ships today.', 'Here is your tracking link.'], fill=TEAL, ink=CREAM), (30, 230))
        if k[3]:
            im.alpha_composite(tick_mark(56), (40, 430))
            d.text((112, 458), 'Request done', font=font('jostb', 40), fill=TEAL, anchor='lm')
        _cache[k] = im
    put(c, _cache[k], 1530, 560, anchor=(0.5, 0.5), scale=0.4 + 0.6 * p, alpha=clamp(p * 2))


# =========================================================================================
# 2. Build it yourself in Copilot Studio
# =========================================================================================
def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 's2_bg', 0.55 - 0.1 * eio(t / sdur(s)), 0.75, scale=1.1)
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    pop_in(c, sign('Microsoft Copilot Studio', 'Right in your browser', size=86, subsize=40), W / 2, 130, t, cue(s, 1, 'Copilot') - 0.2)
    # the agent on the drafting table: a faint sketch until it has its three ingredients
    full = prog(t, cue(s, 2, 'act') + 0.2, 0.8)
    AX, AY = 1000, 770
    ag = art('agent2', 400)
    if t > 0.5:
        sketch = ag.copy(); sketch.putalpha(sketch.getchannel('A').point(lambda v: int(v * 0.35)))
        gr = Image.new('RGBA', ag.size, TEAL + (255,)); gr.putalpha(sketch.getchannel('A'))
        put(c, gr, AX, AY, anchor=(0.5, 1.0), alpha=clamp((t - 0.5) * 2) * (1 - full))
        if full > 0:
            put(c, ag, AX, AY + wob(t, 4, 0.6), anchor=(0.5, 1.0), alpha=full, scale=1 + 0.08 * math.sin(math.pi * full))
    items = [('s2_scroll', 'Instructions: its job', cue(s, 2, 'instructions'), 470, 430),
             ('s2_book', 'Knowledge: your own documents', cue(s, 2, 'knowledge'), 1000, 330),
             ('s2_toolbox', 'Tools: so it can act', cue(s, 2, 'tools'), 1530, 430)]
    absorb = prog(t, l3 - 0.3, 0.8)
    for n, lab, t0, x, y in items:
        if t < t0 - 0.2: continue
        im = art(n, 230)
        if absorb <= 0:
            pop_in(c, im, x, y + wob(t, 6, 0.4, x), t, t0 - 0.2, rot0=-14, shadow=True)
            label(c, lab, x, y + 170, t, t0, size=38)
        else:
            q = eio(absorb)
            put(c, im, lerp(x, AX, q), lerp(y, AY - 200, q), anchor=(0.5, 0.5), scale=1 - 0.85 * q, alpha=1 - q)
    # line 3 and 4: the exam, and what passing it makes you
    if t >= l3:
        tb = cue(s, 3, 'AB-620') - 0.15
        seal(c, t, tb, 470, 560)
        if t >= l4 - 0.1:
            pop_in(c, sign('Microsoft Certified', 'AI Agent Builder Associate', size=64, subsize=40, fill=TEAL, accent=CREAM), 1450, 560, t, l4 + 0.4)
    return c


def seal(c, t, t0, x, y, r=190):
    if t < t0: return
    k = ('seal', r)
    if k not in _cache:
        im = Image.new('RGBA', (2 * r + 30, 2 * r + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        cx = cy = r + 12
        n = 28
        pts = [(cx + (r if i % 2 == 0 else r - 16) * math.cos(math.pi * i / n), cy + (r if i % 2 == 0 else r - 16) * math.sin(math.pi * i / n)) for i in range(2 * n)]
        d.polygon([(px + 8, py + 12) for px, py in pts], fill=(20, 28, 45, 80))
        d.polygon(pts, fill=MUSTARD)
        d.ellipse((cx - r + 34, cy - r + 34, cx + r - 34, cy + r - 34), fill=NAVY)
        d.ellipse((cx - r + 48, cy - r + 48, cx + r - 48, cy + r - 48), outline=CREAM + (160,), width=3)
        d.text((cx, cy - 66), 'EXAM', font=font('bebas', 54), fill=MUSTARD, anchor='mm')
        d.text((cx, cy + 4), 'AB-620', font=font('bebas', 104), fill=CREAM, anchor='mm')
        d.text((cx, cy + 74), 'Copilot Studio', font=font('jostb', 30), fill=MUSTARD, anchor='mm')
        _cache[k] = im
    p = prog(t, t0, 0.35)
    put(c, _cache[k], x, y, anchor=(0.5, 0.5), scale=2.2 - 1.2 * eoc(p), alpha=clamp(p * 3), rot=-8 + 8 * eoc(p) + wob(t, 1.5, 0.3))


# =========================================================================================
# 3. The line: three stations
# =========================================================================================
def s3_map(x, y): return x * 1.25 * 1.05, y * 1.25 * 1.05 - 0.5 * (1024 * 1.3125 - H)
TRACK_Y = 870
STX = [470, 960, 1450]


def scene3(t, train=True):
    s = 's3'; c = Image.new('RGBA', (W, H))
    bg(c, 's3_bg', 0.5 + 0.03 * math.sin(t / 3), 0.5, scale=1.05)
    l2 = cue(s, 2)
    put(c, headline('Exam AB-620: one line, three stations', 84, ink=NAVY), W / 2, 90, anchor=(0.5, 0.5), alpha=clamp((t - 0.2) * 2))
    names = [('1', 'Plan & configure', '50–55%'), ('2', 'Integrate & extend', '20–25%'), ('3', 'Test & manage', '25–30%')]
    t3 = cue(s, 1, 'three')
    for i, (st, (n, title, pc)) in enumerate(zip(['st1', 'st2', 'st3'], names)):
        t0 = t3 - 0.2 + 0.35 * i
        if t < t0: continue
        im = art(st, 300)
        p = eob(prog(t, t0, 0.5))
        put(c, im, STX[i], TRACK_Y - 18 + 200 * (1 - p), anchor=(0.5, 1.0), alpha=clamp(p * 3))
        pop_in(c, sign(title, pc + ' of the exam', num=n, size=58, subsize=32, pad=(26, 14)), STX[i], 300, t, t0 + 0.2)
    pop_in(c, tag('Your first idea', 38, fill=ORANGE, ink=CREAM), 200, 560, t, cue(s, 1, 'first') - 0.1)
    pop_in(c, tag('Live: an agent you can trust', 38, fill=TEAL, ink=CREAM), 1640, 520, t, cue(s, 1, 'trust') - 0.2)
    if train and t >= l2 - 0.4:
        q = t - (l2 - 0.4)
        x = -700 + 260 * q + 150 * q * q
        tr = train_im()
        put(c, tr, x, TRACK_Y + 70, anchor=(0.5, 1.0))
    return c


# =========================================================================================
# station interiors share one move: the camera rides along a strip of groups
# =========================================================================================
def strip_x(t, stops):
    """stops: [(time, x)] -> the camera's x at time t, easing between stops."""
    x = stops[0][1]
    for (ta, xa), (tb, xb) in zip(stops, stops[1:]):
        if t >= tb - 0.6: x = xb
        elif t >= ta: x = lerp(xa, xb, eio(prog(t, tb - 0.6 - 0.0, 0.6)))
    return x


def strip(stops, t):
    x = stops[0][1]
    for ts, xs in stops[1:]:
        x = lerp(x, xs, eio(prog(t, ts - 0.35, 0.8)))
    return x


# =========================================================================================
# 4. Station one: plan and configure
# =========================================================================================
def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    cx = strip([(0, 0), (l3, W), (l4, 2 * W)], t)
    bg(c, 's4_bg', 0.15 + 0.7 * cx / (2 * W), 0.6, scale=1.3)
    o = Image.new('RGBA', (W, H))
    # group 1: identity, where it lives, safe and responsible
    gx = -cx
    if gx > -W:
        bd = art('s4_badge', 520)
        pop_in(o, bd, gx + 380, 640 + wob(t, 8, 0.35), t, cue(s, 2, 'signs') - 0.3, rot0=-20, anchor=(0.5, 0.5), shadow=True)
        label(o, 'Who it signs in as', gx + 380, 960, t, cue(s, 2, 'signs'))
        tl = cue(s, 2, 'lives')
        label(o, 'Where it lives', gx + 960, 470, t, tl - 0.2, size=48, fill=NAVY, ink=CREAM)
        pop_in(o, sign('Teams', None, size=70, fill=TEAL), gx + 960, 600, t, cue(s, 2, 'Teams') - 0.1)
        pop_in(o, sign('Your website', None, size=70, fill=ORANGE), gx + 960, 740, t, cue(s, 2, 'website') - 0.1)
        ts = cue(s, 2, 'safe')
        label(o, 'How it stays', gx + 1520, 470, t, ts - 0.3, size=48, fill=NAVY, ink=CREAM)
        pop_in(o, sign('Safe', None, size=80, fill=TEAL), gx + 1520, 610, t, ts - 0.1)
        pop_in(o, sign('Responsible', None, size=80, fill=TEAL), gx + 1520, 760, t, cue(s, 2, 'responsible') - 0.1)
    # group 2: workflows that handle errors, a person approves
    gx = W - cx
    if -W < gx < W:
        fl = art('s4_flow', None, 900)
        pop_in(o, fl, gx + 560, 600, t, cue(s, 3, 'workflows') - 0.3, rot0=0, shadow=True)
        te = cue(s, 3, 'errors')
        if t >= te:   # the safety valve lets off steam: the error is handled
            for k in range(7):
                q = ((t - te) * 0.9 + k / 7) % 1.0
                if t - te < k * 0.12: continue
                r = 16 + 60 * q
                ImageDraw.Draw(o).ellipse((gx + 560 + 270 + 70 * q - r, 600 - 210 - 220 * q - r, gx + 560 + 270 + 70 * q + r, 600 - 210 - 220 * q + r), fill=CREAM + (int(200 * (1 - q)),))
        label(o, 'Workflows that handle errors', gx + 560, 880, t, cue(s, 3, 'handle') - 0.1)
        ta = cue(s, 3, 'approve')
        ap = art('s4_approver', 560)
        down = 0
        if t >= ta - 0.15: down = 26 * (1 - eoc(prog(t, ta - 0.15 + 0.15, 0.4))) if t > ta else 26 * eio(prog(t, ta - 0.15, 0.15))
        pop_in(o, ap, gx + 1430, 1030 + down * 0.3, t, cue(s, 3, 'person') - 0.4, anchor=(0.5, 1.0), rot0=0)
        if t >= ta:
            st = stamp_im()
            p = prog(t, ta, 0.25)
            put(o, st, gx + 1080, 560, anchor=(0.5, 0.5), scale=1.5 - 0.7 * eoc(p), alpha=clamp(p * 3), rot=-12)
        label(o, 'A person approves', gx + 1430, 1000, t, cue(s, 3, 'person'), fill=MUSTARD)
    # group 3: skills, memory for each user, the right model
    gx = 2 * W - cx
    if gx < W:
        tk = cue(s, 4, 'skills')
        for i, sk in enumerate(['Skill', 'Skill', 'Skill']):
            pass
        pop_in(o, sign('Skills', None, size=80, fill=ORANGE), gx + 260, 430, t, tk - 0.2)
        mm = art('s4_memory', 420)
        tm = cue(s, 4, 'memory')
        pop_in(o, mm, gx + 300, 700, t, tm - 0.3, shadow=True)
        label(o, 'A memory for each user', gx + 300, 960, t, tm)
        md = art('s4_models', None, 960)
        tmod = cue(s, 4, 'choose')
        pop_in(o, md, gx + 1250, 940, t, tmod - 0.4, anchor=(0.5, 1.0), rot0=0, shadow=True)
        tr = cue(s, 4, 'right')
        if t >= tr:
            p = eob(prog(t, tr, 0.4))
            put(o, tick_mark(90, MUSTARD), gx + 1250 + 310, 330 - 30 * (1 - p), anchor=(0.5, 0.5), alpha=clamp(p * 2), scale=0.5 + 0.5 * p)
        label(o, 'The right model for the job', gx + 1250, 990, t, cue(s, 4, 'model'))
    c.alpha_composite(o)
    header(c, t, s, '1', 'Plan & configure', 'About half the exam: 50–55%')
    return c


def stamp_im():
    k = ('stamp',)
    if k not in _cache:
        f = font('bebas', 110); tw, tb = text_w('APPROVED', f)
        im = Image.new('RGBA', (tw + 80, tb[3] - tb[1] + 70), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.rounded_rectangle((6, 6, im.width - 6, im.height - 6), 18, outline=CORAL, width=10)
        d.text((40 - tb[0], 35 - tb[1]), 'APPROVED', font=f, fill=CORAL)
        _cache[k] = im
    return _cache[k]


# =========================================================================================
# 5. Station two: integrate and extend
# =========================================================================================
SOCK = [(1080, 330, 'Connectors', 'Connectors'), (1500, 330, 'MCP servers', 'MCP'),
        (1080, 560, 'Foundry IQ', 'Foundry'), (1500, 560, 'Fabric IQ', 'Fabric')]


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    l2, l3 = cue(s, 2), cue(s, 3)
    zoom_out = eio(prog(t, l3, 1.0))
    bg(c, 's5_bg', 0.55 + 0.1 * math.sin(t / 5), 0.35, scale=1.08)
    o = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(o)
    fade = 1 - prog(t, l3 + 0.2, 0.6)
    HX, HY = 560, 450          # the operator's raised hand
    if fade > 0:
        op = art('s5_operator', 640)
        put(o, op, 520, 1070 + wob(t, 4, 0.5), anchor=(0.5, 1.0), alpha=fade * clamp(t * 2))
        for i, (x, y, name, w) in enumerate(SOCK):
            t0 = cue(s, 2, w) - 0.5
            if t < t0: continue
            p = eio(prog(t, t0, 0.6))
            pts = [(lerp(HX, x, k / 40 * p), lerp(HY, y, k / 40 * p) + 160 * math.sin(math.pi * k / 40 * p) * (1 - 0.3 * i / 3)) for k in range(41)]
            d.line(pts, fill=(ORANGE if i < 2 else MUSTARD) + (int(255 * fade),), width=12, joint='curve')
        for i, (x, y, name, w) in enumerate(SOCK):
            t0 = cue(s, 2, w) - 0.5
            if t < t0: continue
            if t >= t0 + 0.6:
                gl = 0.6 + 0.4 * math.sin(t * 6 + i); r = 34
                d.ellipse((x - r - 10, y - r - 10, x + r + 10, y + r + 10), fill=MUSTARD + (int(90 * gl * fade),))
                d.ellipse((x - r, y - r, x + r, y + r), fill=CREAM + (int(255 * fade),))
                d.ellipse((x - 12, y - 12, x + 12, y + 12), fill=NAVY + (int(255 * fade),))
            pop_in(o, tag(name, 42, fill=NAVY, ink=CREAM), x, y + 80, t, t0 + 0.5, alpha=fade)
        # what the two rows are
        pop_in(o, tag('Its tools', 38, fill=ORANGE, ink=CREAM), 1290, 230, t, cue(s, 2, 'tools') - 0.1, alpha=fade)
        pop_in(o, tag("Your company's own data", 38, fill=MUSTARD, ink=NAVY), 1290, 690, t, cue(s, 2, 'data') - 0.2, alpha=fade)
    if t >= l3 - 0.1:
        tm = art('s5_team', None, 1120)
        p = eoc(prog(t, l3 + 0.2, 0.9))
        put(o, tm, W / 2 + 900 * (1 - p), 1040 + wob(t, 5, 0.8), anchor=(0.5, 1.0), alpha=clamp(p * 2))
        pop_in(o, sign('Several agents, one team', None, size=74, fill=TEAL), W / 2, 215, t, cue(s, 3, 'team') - 0.2)
        pop_in(o, tag('Each one does the part it is best at', 40), W / 2, 330, t, cue(s, 3, 'best') - 0.4)
    c.alpha_composite(o)
    header(c, t, s, '2', 'Integrate & extend', 'Connect it to your real systems: 20–25%')
    return c


# =========================================================================================
# 6. Station three: test and manage
# =========================================================================================
def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    l2, l3 = cue(s, 2), cue(s, 3)
    bg(c, 's6_bg', 0.5 + 0.08 * math.sin(t / 6), 1.0, scale=1.05)
    o = Image.new('RGBA', (W, H))
    pop_in(o, tag('It proves itself before it goes live', 42, fill=NAVY, ink=CREAM), W / 2, 260, t, cue(s, 1, 'prove') - 0.2,
           alpha=1 - prog(t, l2, 0.4))
    f2 = 1 - prog(t, l3 - 0.2, 0.5)
    if t >= l2 - 0.4 and f2 > 0:
        cb = art('s6_clipboard', 560)
        pop_in(o, cb, 420, 610, t, l2 - 0.4, alpha=f2, shadow=True)
        rows = [('test', 'A test set'), ('checked', 'How answers are checked'), ('results', 'Review the results')]
        for i, (w, lab) in enumerate(rows):
            tw = cue(s, 2, w)
            # ticks on the checklist rows (rows sit at about 0.27, 0.42, 0.57 of its height)
            if t >= tw:
                pop_in(o, tick_mark(50), 326, 610 - 280 + 560 * (0.282 + 0.123 * i), t, tw, alpha=f2)
            label(o, lab, 700, 420 + 120 * i, t, tw, anchor=(0, 0.5), alpha=f2)
        sc = art('s6_scale', None, 760)
        tc = cue(s, 2, 'compare')
        if t >= tc - 0.3:
            tilt = 6 * math.sin((t - tc) * 3.2) * math.exp(-max(0, t - tc) * 0.9)
            pop_in(o, sc.rotate(tilt, resample=Image.BICUBIC, expand=True), 1500, 760, t, tc - 0.3, alpha=f2)
            pop_in(o, tag('Model A', 38, fill=TEAL, ink=CREAM), 1250, 520, t, tc, alpha=f2)
            pop_in(o, tag('Model B', 38, fill=ORANGE, ink=CREAM), 1750, 520, t, tc + 0.2, alpha=f2)
            label(o, 'Compare before you switch', 1500, 980, t, cue(s, 2, 'switch') - 0.4, fill=MUSTARD, alpha=f2)
    # line 3: a solution, its environment variables, a pipeline from test to live (the train)
    if t >= l3 - 0.2:
        ts, te, tp = cue(s, 3, 'solution'), cue(s, 3, 'environment'), cue(s, 3, 'pipeline')
        tl = cue(s, 3, 'test', 0)
        ride = eio(prog(t, tl - 0.2, 2.6))
        trx = lerp(-480, 1550, ride) if t >= tp - 0.6 else -900
        trx = lerp(-900, 420, eoc(prog(t, tp - 0.6, 0.9))) if t < tl - 0.2 else lerp(420, 1500, ride)
        cr = art('s6_crate', 300)
        pop_in(o, sign('TEST', None, size=70, fill=NAVY), 420, 590, t, tp - 0.2)
        pop_in(o, sign('LIVE', None, size=70, fill=TEAL), 1500, 590, t, cue(s, 3, 'live') - 0.3)
        if t >= tp - 0.6:
            tr = train_im()
            put(o, tr, trx, 1075, anchor=(0.5, 1.0))
            cx_, cy_ = trx - 0.27 * tr.width, 1075 - 0.60 * tr.height - 97
        else:
            cx_, cy_ = 960, 860
        if t >= ts - 0.3:
            # the crate drops in, then rides on the train's roof
            if t < tp - 0.2:
                pop_in(o, cr, 960, 820, t, ts - 0.3, rot0=-10, shadow=True)
                label(o, 'Solution', 960, 980, t, ts)
                label(o, 'Environment variables', 1380, 760, t, te - 0.1, fill=MUSTARD)
            else:
                q = eio(prog(t, tp - 0.2, 0.5))
                put(o, cr, lerp(960, cx_, q), lerp(820, cy_, q), anchor=(0.5, 0.5), scale=1 - 0.3 * q)
        if t >= tp:
            pop_in(o, sign('Pipeline', 'From test to live', size=70, subsize=36, fill=ORANGE, accent=CREAM), W / 2, 330, t, tp)
    c.alpha_composite(o)
    header(c, t, s, '3', 'Test & manage', 'Prove it, then ship it: 25–30%')
    return c


# =========================================================================================
# 7. The end of the line
# =========================================================================================
def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    bg(c, 's1_bg', 0.6, 0.9, scale=1.12)
    warm = Image.new('RGBA', (W, H), MUSTARD + (40,)); c.alpha_composite(warm)
    l2 = cue(s, 2)
    put(c, sign('The end of the line', None, size=84, fill=CREAM, ink=NAVY), W / 2, 120, anchor=(0.5, 0.5), alpha=clamp(t * 2) * (1 - prog(t, l2 - 0.3, 0.4)))
    ag = art('s7_agent', 560)
    put(c, ag, 760, 1050, anchor=(0.5, 1.0), scale=(1, 1 + 0.006 * math.sin(t * 3)))
    # questions fly in and come back answered
    for i, q in enumerate(Q):
        ta = cue(s, 1, 'fly') - 0.4 + 0.6 * i
        if t < ta: continue
        p = eoc(prog(t, ta, 1.0))
        x = lerp(W + 150, 900, p); y = lerp(220 + 80 * i, 520, p)
        if p < 1: plane(c, x, y, 10, 120)
        tans = cue(s, 1, 'answers') + 0.35 * i
        if t >= tans:
            pop_in(c, tag(q, 38), 1250, 380 + 140 * i, t, tans, anchor=(0, 0.5), alpha=1 - prog(t, l2 - 0.3, 0.4))
            pop_in(c, tick_mark(56), 1205, 380 + 140 * i, t, tans + 0.15, alpha=1 - prog(t, l2 - 0.3, 0.4))
    if t >= l2 - 0.3:
        p = eoc(prog(t, l2 - 0.3, 0.5))
        c = Image.alpha_composite(c.filter(ImageFilter.GaussianBlur(6 * p)), Image.new('RGBA', (W, H), PAPER + (int(150 * p),)))
        tA, tB = cue(s, 2, 'chatbot') - 0.2, cue(s, 2, 'agent') - 0.2
        pop_in(c, sign('A chatbot that only talks', None, size=66, fill=(120, 128, 140)), 520, 520, t, tA)
        if t >= tB - 0.2:
            q = eoc(prog(t, tB - 0.2, 0.4)); d = ImageDraw.Draw(c)
            d.line([(880, 520), (880 + 150 * q, 520)], fill=NAVY, width=12)
            if q > 0.9: d.polygon([(1046, 520), (1012, 498), (1012, 542)], fill=NAVY)
        pop_in(c, sign('An agent that does real work', 'Safely', size=66, subsize=44, fill=TEAL, accent=MUSTARD), 1460, 540, t, tB)
    return c


# =========================================================================================
# 8. The course, and the ticket
# =========================================================================================
def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 's3_bg', 0.5, 0.5, scale=1.05)
    l2 = cue(s, 2)
    # the train rolls through the landscape once more
    q = t * 0.55
    put(c, train_im(), -600 + 520 * q, TRACK_Y + 70, anchor=(0.5, 1.0))
    if t < l2 + 0.3:
        al = 1 - prog(t, l2 - 0.2, 0.4)
        pop_in(c, sign('Our AB-620 course', 'Rides the whole line with you', size=90, subsize=44), W / 2, 200, t, 0.2, alpha=al)
        names = ['Plan & configure', 'Integrate & extend', 'Test & manage']
        for i, nm in enumerate(names):
            t0 = cue(s, 1, 'station') + 0.35 * i
            x = 420 + 540 * i
            pop_in(c, tag(nm, 44, fill=NAVY, ink=CREAM), x, 460, t, t0 - 0.2, alpha=al)
            pop_in(c, tick_mark(76, TEAL), x, 560, t, cue(s, 1, 'three') + 0.25 * i, alpha=al)
        pop_in(c, tag('Ready for all three parts of the exam', 44, fill=MUSTARD), W / 2, 680, t, cue(s, 1, 'ready') - 0.1, alpha=al)
    if t >= l2 - 0.3:
        p = prog(t, l2 - 0.3, 0.6)
        c = Image.alpha_composite(c.filter(ImageFilter.GaussianBlur(5 * eoc(p))), Image.new('RGBA', (W, H), PAPER + (int(120 * eoc(p)),)))
        put(c, art('agent2', 380), 250, 1060 + 300 * (1 - eob(p)), anchor=(0.5, 1.0), rot=4 * math.sin(t * 2))
        put(c, ticket(t, s), W / 2 + 110, H / 2 + 10 + 320 * (1 - eob(p, 1.2)), alpha=clamp(p * 2), anchor=(0.5, 0.5), rot=-1.5)
    return c


def ticket(t, s):
    subbed = t >= cue(s, 2, 'Subscribe') + 0.15
    pl = t >= cue(s, 2, 'open') - 0.1
    k = ('ticket', subbed, pl)
    if k in _cache: return _cache[k]
    w, h = 1300, 660
    im = Image.new('RGBA', (w + 30, h + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def shape(dd, ox, oy, fill):
        dd.rounded_rectangle((ox, oy, ox + w, oy + h), 30, fill=fill)
    shape(d, 12, 18, (20, 28, 45, 90)); shape(d, 0, 0, CREAM)
    # notches and the perforation of the stub
    sx = 1010
    for oy in (0, h):
        d.ellipse((sx - 30, oy - 30, sx + 30, oy + 30), fill=(0, 0, 0, 0))
    for y in range(40, h - 30, 34): d.ellipse((sx - 5, y, sx + 5, y + 10), fill=(205, 190, 160))
    d.rounded_rectangle((24, 24, w - 24, h - 24), 22, outline=NAVY + (120,), width=3)
    # left: the course
    logo = Image.open(LOGO).convert('RGBA'); logo = logo.resize((int(logo.width * 0.52), int(logo.height * 0.52)), Image.LANCZOS)
    im.alpha_composite(logo, (505 - logo.width // 2, 34))
    d.text((505, 200), 'Full course on the Gennoor Tech channel', font=font('jostb', 34), fill=(95, 100, 115), anchor='mm')
    d.text((505, 290), 'AB-620: Copilot Studio Agents', font=font('bebas', 96), fill=NAVY, anchor='mm')
    d.text((505, 365), 'Lesson by lesson, all three stations', font=font('jost', 36), fill=TEAL, anchor='mm')
    if subbed:
        d.rounded_rectangle((115, 440, 475, 540), 50, fill=(226, 222, 210), outline=NAVY, width=4)
        d.text((295, 490), 'Subscribed', font=font('jostb', 42), fill=NAVY, anchor='mm')
    else:
        d.rounded_rectangle((115, 440, 475, 540), 50, fill=(214, 48, 49), outline=NAVY, width=4)
        d.text((295, 490), 'Subscribe', font=font('jostb', 42), fill=CREAM, anchor='mm')
    d.rounded_rectangle((515, 440, 895, 540), 50, fill=MUSTARD if pl else (240, 224, 180), outline=NAVY, width=4)
    d.text((705, 490), 'Open the playlist', font=font('jostb', 38), fill=NAVY, anchor='mm')
    # the stub
    d.text((1155, 150), 'ADMIT', font=font('bebas', 64), fill=ORANGE, anchor='mm')
    d.text((1155, 215), 'ONE', font=font('bebas', 64), fill=ORANGE, anchor='mm')
    d.text((1155, 330), 'AB-620', font=font('bebas', 70), fill=NAVY, anchor='mm')
    d.text((1155, 390), 'Stations 1 to 3', font=font('jostb', 30), fill=TEAL, anchor='mm')
    if subbed:     # punched
        d.ellipse((1125, 470, 1185, 530), fill=(0, 0, 0, 0))
    else:
        d.ellipse((1125, 470, 1185, 530), outline=NAVY + (90,), width=3)
    _cache[k] = im; return im


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def train_wipe(a, b, q):
    """The train runs across the screen left to right; the next scene is behind it."""
    tr = art('train2', 760)
    x = lerp(-tr.width / 2 - 100, W + tr.width / 2 + 100, eio(q))
    edge = int(clamp(x - tr.width * 0.35, 0, W))
    out = a.copy()
    if edge > 0: out.paste(b.crop((0, 0, edge, H)), (0, 0))
    put(out, tr, x, H - 40, anchor=(0.5, 1.0))
    return out


def frame(T):
    for i, s in enumerate(SCENES):
        end = START[s] + sdur(s)
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        if T < end + GAP or nxt is None:
            im = RENDER[s](T - START[s])
            if nxt:
                kind, d = XF[s]
                if T > end + GAP - d:
                    q = (T - (end + GAP - d)) / d
                    nx = RENDER[nxt](0.0)
                    im = iris(im, nx, q) if kind == 'iris' else train_wipe(im, nx, q)
            break
    fin = clamp(T / 0.5); fout = clamp((TOTAL - T) / 1.0)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), (20, 26, 40)), rgb, min(fin, fout))
    return rgb


def all_events():
    """Sound cues, from the same word times the pictures use."""
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    s = 's1'
    for x in [cue(s, 1, 'order'), cue(s, 1, 'leave'), cue(s, 1, 'raise')]: e(s, x - 0.9, 'whoosh_s', 0.5); e(s, x + 0.1, 'pop', 0.4)
    for i in range(3): e(s, cue(s, 2, 'answers') + 0.5 * i, 'tick', 0.3)
    e(s, cue(s, 2, 'next') - 0.2, 'thud', 0.4); e(s, cue(s, 2, 'back'), 'flip', 0.3)
    e(s, cue(s, 3, 'agent') - 0.1, 'pop', 0); e(s, cue(s, 3, 'Teams') - 0.3, 'whoosh', 0.4); e(s, cue(s, 3, 'answers') + 0.2, 'pop', 0.4)
    e(s, cue(s, 3, 'done'), 'chime', 0.3)
    s = 's2'
    e(s, cue(s, 1, 'Copilot') - 0.2, 'pop', 0)
    for w, p in [('instructions', -0.5), ('knowledge', 0), ('tools', 0.5)]: e(s, cue(s, 2, w) - 0.2, 'whoosh_s', p); e(s, cue(s, 2, w), 'pop', p)
    e(s, cue(s, 2, 'act') + 0.2, 'chime', 0); e(s, cue(s, 3, 'AB-620') - 0.05, 'thud_big', -0.4); e(s, cue(s, 4) + 0.4, 'pop', 0.4)
    s = 's3'
    for i in range(3): e(s, cue(s, 1, 'three') - 0.2 + 0.35 * i, 'pop', -0.5 + 0.5 * i)
    e(s, cue(s, 1, 'trust') - 0.2, 'pop', 0.6); e(s, cue(s, 2) - 0.3, 'whistle', -0.4); e(s, cue(s, 2), 'chug', 0)
    for s in ['s3', 's4', 's5']: e(s, sdur(s) + GAP - 1.2, 'train_pass', 0)
    for s in ['s1', 's2', 's6', 's7']: e(s, sdur(s) + GAP - 0.9, 'whoosh', 0)
    s = 's4'
    e(s, 0.15, 'whoosh_s', -0.5)
    for w in ['signs', 'lives', 'Teams', 'website', 'safe', 'responsible']: e(s, cue(s, 2, w) - 0.1, 'pop', 0)
    e(s, cue(s, 3) - 0.3, 'whoosh_s', 0); e(s, cue(s, 3, 'errors'), 'steam', 0); e(s, cue(s, 3, 'approve'), 'thud', 0.4)
    e(s, cue(s, 4) - 0.3, 'whoosh_s', 0)
    for w in ['skills', 'memory', 'choose']: e(s, cue(s, 4, w) - 0.2, 'pop', 0)
    e(s, cue(s, 4, 'right'), 'chime', 0.4)
    s = 's5'
    e(s, 0.15, 'whoosh_s', -0.5)
    for w in ['Connectors', 'MCP', 'Foundry', 'Fabric']: e(s, cue(s, 2, w) + 0.1, 'plug', 0.4)
    e(s, cue(s, 3) + 0.2, 'whoosh', 0.3); e(s, cue(s, 3, 'team') - 0.2, 'pop', 0)
    s = 's6'
    e(s, 0.15, 'whoosh_s', -0.5)
    for w in ['test', 'checked', 'results']: e(s, cue(s, 2, w), 'tick', -0.3)
    e(s, cue(s, 2, 'compare') - 0.3, 'pop', 0.4)
    e(s, cue(s, 3, 'solution') - 0.3, 'thud', 0); e(s, cue(s, 3, 'environment') - 0.1, 'pop', 0.3)
    e(s, cue(s, 3, 'pipeline') - 0.6, 'chug', 0); e(s, cue(s, 3, 'live') - 0.3, 'chime', 0.4)
    s = 's7'
    for i in range(3): e(s, cue(s, 1, 'fly') - 0.4 + 0.6 * i, 'whoosh_s', 0.5); e(s, cue(s, 1, 'answers') + 0.35 * i, 'tick', 0.3)
    e(s, cue(s, 2, 'chatbot') - 0.2, 'pop', -0.4); e(s, cue(s, 2, 'agent') - 0.2, 'pop', 0.4); e(s, cue(s, 2, 'safely'), 'chime', 0)
    s = 's8'
    for i in range(3): e(s, cue(s, 1, 'three') + 0.25 * i, 'tick', -0.4 + 0.4 * i)
    e(s, cue(s, 2) - 0.4, 'whoosh', 0); e(s, cue(s, 2, 'Subscribe') + 0.15, 'punch', 0.2); e(s, cue(s, 2, 'playlist'), 'chime', 0)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'ab620-full-{s}.voice.wav')) as w:
                assert w.getframerate() == rate and w.getsampwidth() == 2
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
                if w.getnchannels() == 2: y = y.reshape(-1, 2).mean(1)
            i = int(START[s] * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        lines = []
        for s in SCENES:
            for ln in TM[s]['lines']:
                lines.append({'id': ln['id'], 'text': ln['text'], 'start': round(START[s] + ln['start'], 3), 'end': round(START[s] + ln['end'], 3)})
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3), 'lines': lines}, indent=1))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'stills':
        Path = __import__('pathlib').Path; Path('/tmp/fstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            T = float(x); frame(T).save(f'/tmp/fstills/{T:07.2f}.jpg', quality=86); print('still', T)
    elif mode == 'scene':     # stills by scene-local time: s4:3.5,s4:9
        Path = __import__('pathlib').Path; Path('/tmp/fstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/fstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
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
