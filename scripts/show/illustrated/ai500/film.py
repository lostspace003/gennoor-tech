"""The illustrated AI-500 course video: a cut-paper theatre. One agent is a soloist; the course teaches you to conduct
an orchestra of agents, in four movements. python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {'s1': 0.6, 's2': 0.8, 's3': 0.8, 's4': 0.8, 's5': 0.8, 's6': 0.8, 's7': 0.7, 's8': 0.7}   # before the voice starts
EXTRA = {'s1': 0.9, 's2': 0.6, 's3': 0.6, 's4': 0.6, 's5': 0.6, 's6': 0.9, 's7': 0.7, 's8': 12.5}
CLOSE, HOLD = 0.7, {'s2': 1.4, 's3': 1.4, 's4': 1.4, 's5': 1.4}      # curtains close; a movement card holds on them
OPEN = 0.8
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'ai500-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += CLOSE + HOLD.get(s, 0.25)
TOTAL = t


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def lend(s, li): return cue(s, li, at='end')


# ---------------------------------------------------------------------------------------------
def stage(c, t, s, push=0.04, name='stage_bg'):
    """The paper stage with a slow push-in."""
    d = sdur(s); q = eio(t / d)
    bg(c, name, 0.5, 0.8 + 0.06 * q, scale=1.22 + push * q)


def footer(c, text, t, t0, t1=None, y=H - 90):
    if t < t0: return
    al = 1 - (prog(t, t1, 0.4) if t1 else 0)
    slide_in(c, tag(text, 40), W / 2, y, t, t0, dy=40, anchor=(0.5, 0.5), alpha=al)


def rise(c, im, x, y, t, t0, dur=0.6, **kw):
    """A pop-up: the cut-out folds up out of the stage floor."""
    if t < t0: return
    p = eob(prog(t, t0, dur), 1.4)
    if p <= 0.01: return
    sy = max(0.02, p)
    kw.setdefault('sway', 1.0)
    if p < 1:
        put(c, im, x, y, scale=(1.0, sy), anchor=(0.5, 1.0), alpha=clamp(prog(t, t0, dur) * 4))
    else:
        puppet(c, im, x, y, t, **kw)


ROLES = ['Policy', 'Damage', 'Fraud', 'Payments', 'Customer']
JOBS = ['Check the policy', 'Assess the damage', 'Look for fraud', 'Pay the customer', 'Keep them posted']


# =========================================================================================
# 1. The soloist
# =========================================================================================
def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    stage(c, t, s)
    l2, l3 = cue(s, 2), cue(s, 3)
    busy = t >= cue(s, 2, 'check')
    fall = cue(s, 3, 'carry')
    sx = 760
    im = art('soloist_busy' if busy else 'soloist', 700)
    shake = wob(t, 6, 3.2) if busy else 0
    puppet(c, im, sx + shake, 1000, t, sway=2.4 if busy else 1.4, f=1.6 if busy else 0.45, bob=6 if busy else 3)
    # the sheet music piles up beside the soloist, then topples
    if t >= cue(s, 2, 'check') - 0.3:
        n = sum(1 for w in ['check', 'assess', 'fraud', 'pay', 'posted'] if t >= cue(s, 2, w) - 0.2)
        h = int(260 + 70 * n)
        sh = art('sheets', h)
        tip = eio(prog(t, fall, 0.9)) * 24
        put(c, shadow_of(sh), 1180 + 16, 1012, anchor=(0.5, 1.0), rot=-tip)
        put(c, sh, 1180, 1000 + wob(t, 2, 2.2), anchor=(0.5, 1.0), rot=-tip + wob(t, 1.5 * n / 5, 1.8))
    spotlight(c, sx, 640, 520, 560, dark=0.5)
    # the company
    k = card('Larkspur Mutual', None, kicker='AN INSURANCE COMPANY', size=72)
    al = 1 - prog(t, l2 - 0.2, 0.4)
    slide_in(c, k, W / 2, 120, t, 0.3, dy=-140, alpha=al)
    pop_in(c, tag('One AI agent: claims intake', 42), sx, 280, t, cue(s, 1, 'agent') - 0.1, alpha=al)
    footer(c, 'Every new claim, handled well', t, cue(s, 1, 'doing') - 0.1, l2 - 0.2)
    # the jobs land, one by one
    for i, (w, j) in enumerate(zip(['check', 'assess', 'fraud', 'pay', 'posted'], JOBS)):
        t0 = cue(s, 2, w) - 0.2
        if t < t0: continue
        gone = prog(t, l3 + 0.4, 0.5)
        x, y = 1560 + wob(t, 4, 0.4, i), 300 + i * 112
        slide_in(c, tag(j, 44, fill=IVORY, edge=CORAL), x, y, t, t0, dx=420, dur=0.5, alpha=1 - gone)
    pop_in(c, card('More!', None, size=70, fill=CORAL, ink=IVORY, rule=IVORY), 1560, 150, t, cue(s, 2, 'more') - 0.1,
           alpha=1 - prog(t, l3 + 0.4, 0.5))
    # the point
    if t >= cue(s, 3, 'soloist') - 0.2:
        pop_in(c, card("A soloist can't play a symphony", None, size=74, fill=IVORY), W / 2, 150, t, cue(s, 3, 'soloist') - 0.2)
    return c


# =========================================================================================
# 2. The orchestra and its conductor
# =========================================================================================
SEATS = [(470, 1000), (730, 935), (1190, 935), (1450, 1000), (960, 920)]   # m1..m5 behind the conductor


def orchestra(c, t, s, t0s, labels_at=None, labels_until=None, scale=0.92, sway=1.0, dim=1.0, seats=SEATS, order=(4, 1, 2, 0, 3)):
    """The five musicians, back row first so the front ones sit over them."""
    for i in order:
        x, y = seats[i]
        im = art(f'm{i + 1}', int(430 * scale))
        rise(c, im, x, y, t, t0s[i], sway=sway, ph=i * 1.3, f=0.5 + 0.05 * i)
        if labels_at is not None and t >= labels_at[i]:
            al = 1 - (prog(t, labels_until, 0.4) if labels_until else 0)
            pop_in(c, tag(ROLES[i], 36, edge=MINT), x, y - int(430 * scale) - 30, t, labels_at[i], alpha=al)


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    stage(c, t, s)
    t_orc = cue(s, 1, 'orchestra')
    t_team = cue(s, 1, 'team')
    ins = [t_team + 0.25 * i for i in range(5)]
    labs = [cue(s, 1, 'each') + 0.2 * i for i in range(5)]
    l2, l3 = cue(s, 2), cue(s, 3)
    orchestra(c, t, s, ins, labs, l2 - 0.2)
    cond = art('conductor', 560)
    rise(c, cond, 960, 1072, t, cue(s, 1, 'conductor') - 0.2, sway=2.0, f=0.6, bob=4)
    if t >= cue(s, 1, 'conductor'):
        pop_in(c, tag('Conductor: the orchestrator', 40, fill=GOLD, edge=IVORY), 960, 560, t, cue(s, 1, 'conductor') + 0.2,
               alpha=1 - prog(t, l2 - 0.2, 0.4))
    pop_in(c, card('An orchestra of agents', None, size=70), W / 2, 110, t, t_orc - 0.1, alpha=1 - prog(t, l2 - 0.3, 0.4))
    # the exam drops in like a playbill
    if t >= l2 - 0.1:
        al = 1 - prog(t, l3 - 0.2, 0.4)
        k = card('AI-500', 'Designing and Implementing Multi-Agent AI Solutions', kicker='MICROSOFT EXAM', size=150, subsize=40)
        p = eob(prog(t, cue(s, 2, 'AI-500') - 0.3, 0.7), 1.2)
        put(c, k, W / 2, lerp(-300, 330, p), anchor=(0.5, 0.5), alpha=al, rot=wob(t, 0.8, 0.3))
        footer(c, 'Design it, and run it in production', t, cue(s, 2, 'running') - 0.2, l3 - 0.2)
    # the course in four facts
    if t >= l3 - 0.1:
        facts = [('One company', 'company'), ('One claims platform', 'claims'), ('17 modules', 'seventeen'), ('4 movements', 'four')]
        ims = [card(txt, None, size=46, pad=(28, 18)) for txt, _ in facts]
        tot = sum(i.width for i in ims) + 20 * 3; x = (W - tot) / 2
        for (txt, w), im in zip(facts, ims):
            flip_in(c, im, x + im.width / 2, 170, t, cue(s, 3, w) - 0.15); x += im.width + 20
    return c


# =========================================================================================
# 3. First movement: design how the team plays
# =========================================================================================
HUB = [(560, 1000), (740, 935), (1180, 935), (1360, 1000), (960, 910)]
HIER = [(930, 1065), (1190, 1065), (1450, 1065), (1710, 1065), (640, 975)]
PAR = [(560, 990), (840, 990), (1120, 990), (1400, 990), (1680, 990)]
COND = {'hub': (960, 1075), 'hier': (330, 930), 'par': (250, 1068)}


def depth(y): return 0.62 + (y - 900) / 175 * 0.38


def threads(c, pts, frm, t, col=GOLD, alpha=1.0):
    """Gold threads of light from the baton to each player."""
    if alpha <= 0: return
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for i, (x, y) in enumerate(pts):
        fx, fy = frm(i) if callable(frm) else frm
        d.line([(fx, fy), (x, y)], fill=col + (int(230 * alpha),), width=9)
        q = (t * 0.7 + i * 0.21) % 1
        px, py = lerp(fx, x, q), lerp(fy, y, q)
        d.ellipse((px - 11, py - 11, px + 11, py + 11), fill=IVORY + (int(255 * alpha),))
    c.alpha_composite(lay.filter(ImageFilter.GaussianBlur(1.2)))


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    stage(c, t, s, push=0.03)
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    th, ti, tp = cue(s, 2, 'hub') - 0.2, cue(s, 2, 'hierarchy') - 0.2, cue(s, 2, 'parallel') - 0.6
    # where each player stands, moving between the three patterns
    def pos(i):
        a = HUB[i]
        if t >= ti: a = tuple(lerp(HUB[i][k], HIER[i][k], eio(prog(t, ti, 0.9))) for k in (0, 1))
        if t >= tp: a = tuple(lerp(HIER[i][k], PAR[i][k], eio(prog(t, tp, 0.9))) for k in (0, 1))
        return a
    in_part = t < l3 - 0.2
    ph = 1 - prog(t, l3 - 0.5, 0.5)
    if in_part:
        def mv(a, b, q): return tuple(lerp(a[k], b[k], q) for k in (0, 1))
        qi, qp = eio(prog(t, ti, 0.9)), eio(prog(t, tp, 0.9))
        cond_xy = mv(mv(COND['hub'], COND['hier'], qi), COND['par'], qp)
        pts = [mv(mv(HUB[i], HIER[i], qi), PAR[i], qp) for i in range(5)]
        cs = depth(cond_xy[1]) * 590
        cimg = art('conductor2' if (t // 1.4) % 2 else 'conductor', int(cs))
        tip = (cond_xy[0] + cs * 0.32, cond_xy[1] - cs * 0.93)
        hs = [depth(y) * 430 for x, y in pts]
        heads = [(x, y - h * 0.8) for (x, y), h in zip(pts, hs)]
        items = [(y, 'm', i) for i, (x, y) in enumerate(pts)] + [(cond_xy[1] + 0.5, 'c', 0)]
        # threads first, under the players
        if t >= th:
            if t < ti: threads(c, heads, tip, t, alpha=prog(t, th, 0.4) * ph)
            elif t < tp:
                threads(c, [heads[4]], tip, t, alpha=ph)
                threads(c, heads[:4], heads[4], t, col=MINT, alpha=prog(t, ti + 0.6, 0.4) * ph)
            else:
                threads(c, heads, tip, t, alpha=prog(t, tp + 0.6, 0.4) * ph)
        for y, kind, i in sorted(items):
            if kind == 'm':
                x, y = pts[i]
                puppet(c, art(f'm{i + 1}', int(hs[i])), x, y, t, ph=i, f=0.5 + 0.06 * i, alpha=ph)
            else:
                puppet(c, cimg, cond_xy[0], cond_xy[1], t, sway=2.2, f=0.7, bob=4, alpha=ph)
        # the three patterns, named as they happen
        names = [('Hub and spoke', th), ('Hierarchy', ti), ('Parallel', tp + 0.4)]
        for j, (n, t0) in enumerate(names):
            if t < t0: continue
            cur = (j == 2) or t < names[j + 1][1]
            k = card(n, None, size=64 if cur else 44, pad=(36, 20), fill=GOLD if cur else IVORY)
            flip_in(c, k, 420 + j * 540, 150, t, t0, alpha=ph)
    # the score and its checkpoint
    if t >= l3 - 0.4 and t < l4 - 0.2:
        al = clamp(prog(t, l3 - 0.4, 0.4)) * (1 - prog(t, l4 - 0.5, 0.4))
        sc = art('score', 760)
        put(c, shadow_of(sc), 640 + 16, 1060, anchor=(0.5, 1.0), alpha=al)
        put(c, sc, 640, 1050, anchor=(0.5, 1.0), alpha=al)
        player = art('m1', 600)
        stop, resume = cue(s, 3, 'stops'), cue(s, 3, 'picks')
        dimmed = stop <= t < resume
        puppet(c, player, 1300, 1040, 0 if dimmed else t, alpha=al * (0.45 if dimmed else 1))
        # the flag walks along the score, stops, and the play picks up from it
        fx = lerp(470, 610, prog(t, l3, stop - l3)) if t < resume else lerp(610, 800, prog(t, resume, 2.5))
        put(c, art('flag', 140), fx, 330 + wob(t, 3, 1.2), anchor=(0.2, 1.0), alpha=al)
        pop_in(c, tag('Checkpoint', 44, fill=GOLD, edge=IVORY), 610, 250, t, cue(s, 3, 'checkpoint') - 0.2, alpha=al)
        if dimmed: pop_in(c, card('Stopped', None, size=60, fill=CORAL, ink=IVORY, rule=IVORY, pad=(30, 16)), 1300, 330, t, stop)
        if t >= resume: pop_in(c, card('Resumed', None, size=60, fill=MINT, ink=INK, rule=IVORY, pad=(30, 16)), 1300, 330, t, resume, alpha=al)
        pop_in(c, card('Stateful agents', None, size=70), W / 2, 110, t, l3, alpha=al)
    # split the claim, and let them talk
    if t >= l4 - 0.3:
        al = clamp(prog(t, l4 - 0.3, 0.4))
        a, b = art('m2', 540), art('m3', 540, flip=True)
        puppet(c, a, 480, 1050, t, alpha=al); puppet(c, b, 1440, 1050, t, ph=1, alpha=al)
        tk = cue(s, 4, 'tasks') - 0.2
        claim = card('Fire claim', None, kicker='ONE BIG CLAIM', size=64, fill=IVORY)
        if t < tk + 0.2:
            pop_in(c, claim, W / 2, 210, t, l4)
        parts = ['Policy check', 'Damage estimate', 'Fraud check']
        for j, ptxt in enumerate(parts):
            if t < tk: continue
            p = eoc(prog(t, tk, 0.7))
            put(c, tag(ptxt, 42, edge=CORAL), lerp(W / 2, 480 + j * 480, p), lerp(210, 190, p), anchor=(0.5, 0.5), alpha=clamp(p * 3))
        ta = cue(s, 4, 'talk') - 0.2
        if t >= ta:
            for j in range(4):
                q = ((t - ta) * 0.55 + j * 0.25) % 1
                go = j % 2 == 0
                x = lerp(620, 1300, q) if go else lerp(1300, 620, q)
                y = 560 - 140 * math.sin(math.pi * q)
                put(c, art('note', 150), x, y, anchor=(0.5, 0.5), rot=wob(t, 12, 0.8, j), alpha=clamp(prog(t, ta, 0.4)))
            pop_in(c, card('A2A', 'agent to agent', size=80, subsize=34, pad=(44, 18)), W / 2, 790, t, cue(s, 4, 'A2A') - 0.3)
    return c


# =========================================================================================
# 4. Second movement: their instruments
# =========================================================================================
def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    bg(c, 's4_bg', 0.5, 0.75 + 0.15 * eio(t / sdur(s)), scale=1.12)
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    pl = art('m2', 500)
    tr0 = l4 - 0.2
    tm = cue(s, 3, 'memory') - 0.6
    px = lerp(960, 1170, eio(prog(t, tm, 0.8)))
    items = [('toolcase', 430, 330, 'Tools', 'through MCP servers', cue(s, 2, 'Tools') - 0.2, 'w'),
             ('library', 600, 1600, 'Azure AI Search', 'the right page, fast', cue(s, 2, 'Azure') - 0.2, 'h'),
             ('cabinet', 400, 760, 'Memory', 'in Azure Cosmos DB', cue(s, 3, 'memory') - 0.2, 'w')]
    al = 1 - prog(t, tr0 - 0.2, 0.4)
    for n, sz, x, title, sub, t0, how in items:
        if t < t0 or t >= tr0: continue
        im = art(n, sz) if how == 'h' else art(n, None, sz)
        y = 1050
        if n == 'toolcase': glow(c, x, y - im.height * 0.5, 200, GOLD, 80)
        rise(c, im, x, y, t, t0, sway=0.6)
        k = card(title, sub, size=58, subsize=32, pad=(36, 18))
        flip_in(c, k, x, y - im.height - 80, t, t0 + 0.3, alpha=al)
    puppet(c, pl, px, 1050, t, bob=3, alpha=al)
    if t < tr0:
        pop_in(c, card('Instruments', None, size=70), W / 2, 100, t, cue(s, 1, 'instruments') - 0.2, alpha=1 - prog(t, l2 + 1.2, 0.4))
    # GitHub Actions: a new version rolls on, and can roll back
    if t >= tr0:
        tr = art('trolley', None, 560)
        roll_back = cue(s, 4, 'rolls') - 0.2
        if t < roll_back: x = lerp(-400, 1050, eoc(prog(t, tr0, 1.6)))
        else: x = lerp(1050, 640, eio(prog(t, roll_back, 1.3)))
        put(c, shadow_of(tr), x + 16, 1012, anchor=(0.5, 1.0))
        put(c, tr, x, 1000 + abs(wob(t, 4, 3)), anchor=(0.5, 1.0))
        put(c, tag('v2' if t < roll_back + 0.6 else 'v1', 46, fill=GOLD, edge=IVORY), x, 1000 - tr.height - 50, anchor=(0.5, 0.5))
        pop_in(c, card('GitHub Actions', 'ships every change to the stage', size=72, subsize=36), W / 2, 230, t, cue(s, 4, 'GitHub') - 0.2)
        pop_in(c, tag('and rolls it back if it goes wrong', 42, fill=CORAL, ink=IVORY, edge=IVORY), W / 2, 410, t, roll_back + 0.1)
    return c


# =========================================================================================
# 5. Third movement: rules backstage
# =========================================================================================
def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    bg(c, 's5_bg', 0.5, 0.55, scale=1.08 + 0.05 * eio(t / sdur(s)))
    l2, l3 = cue(s, 2), cue(s, 3)
    pop_in(c, card('Rules backstage', None, size=70), W / 2, 100, t, 0.6, alpha=1 - prog(t, l2 - 0.2, 0.4))
    # the agent walks past three readers; each one checks its pass
    doors = [520, 960, 1400]
    if t < l3 - 0.2:
        al = 1 - prog(t, l3 - 0.5, 0.4)
        for i, x in enumerate(doors):
            put(c, art('scanner', 300), x + 120, 1000, anchor=(0.5, 1.0), alpha=al)
        walk0 = cue(s, 2, 'zero') - 0.4
        q = prog(t, walk0, lend(s, 2) - walk0)
        rx = lerp(430, 1560, q) if t >= walk0 else 430
        robot = art('m3', 520)
        hop = abs(math.sin(t * 6)) * 14 if 0 < q < 1 else 0
        for i, x in enumerate(doors):
            hit = walk0 + (x + 120 - 430) / 1130 * (lend(s, 2) - walk0) - 0.2
            if t >= hit and walk0 > 0: glow(c, x + 120, 724, 46, MINT, 170 * (1 - prog(t, hit + 0.4, 0.6)) + 60)
        puppet(c, robot, rx, 1010 - hop, t, sway=3 if 0 < q < 1 else 1, f=1.5, alpha=al)
        badge = art('badge', 200)
        put(c, badge, rx + 70, 700 - hop, anchor=(0.5, 0.0), alpha=al * clamp(prog(t, cue(s, 2, 'identity') - 0.4, 0.3)), rot=wob(t, 6, 1.1))
        pop_in(c, tag('Its own identity', 40, edge=MINT), rx + 70, 430 - hop, t, cue(s, 2, 'identity') - 0.3, alpha=al * (1 - prog(t, walk0 + 0.5, 0.4)))
        for i, x in enumerate(doors):
            hit = walk0 + (x + 120 - 430) / 1130 * (lend(s, 2) - walk0) - 0.2
            if t >= hit and walk0 > 0:
                pop_in(c, tag('Checked', 34, fill=MINT, edge=IVORY), x + 120, 620, t, hit, alpha=al)
        if t >= cue(s, 2, 'zero') - 0.2:
            flip_in(c, card('Zero trust', 'checked at every door, even inside', size=72, subsize=34), W / 2, 270, t, cue(s, 2, 'zero') - 0.2, alpha=al)
    else:
        sh = art('shield', 420)
        rise(c, sh, 620, 880, t, l3 - 0.1, sway=1.2)
        flip_in(c, card('Responsible AI', 'safe and fair answers', size=66, subsize=32), 620, 260, t, cue(s, 3, 'Responsible') - 0.1)
        # the lifecycle, first version to retirement
        steps = [('v1', cue(s, 3, 'first')), ('v2', cue(s, 3, 'version')), ('v3', cue(s, 3, 'version') + 0.5), ('Retired', cue(s, 3, 'retires') - 0.1)]
        for j, (txt, t0) in enumerate(steps):
            x = 1120 + j * 200 if j < 3 else 1700
            pop_in(c, tag(txt, 48, fill=GOLD if j < 3 else (205, 200, 190), edge=IVORY), x, 640, t, t0)
            if j and t >= t0: pop_in(c, words('›', 70, GOLD, 'serif'), x - (100 if j < 3 else 150), 630, t, t0)
        flip_in(c, card('Governed', 'for its whole life', size=60, subsize=32), 1400, 400, t, cue(s, 3, 'governed') - 0.1)
    return c


# =========================================================================================
# 6. Fourth movement: the concert (production)
# =========================================================================================
def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    night = t >= l4 - 0.4
    if not night:
        stage(c, t, s, push=0.02)
        orchestra(c, t, s, [-5] * 5, scale=0.66, seats=[(470, 975), (720, 935), (1200, 935), (1450, 975), (960, 915)])
        puppet(c, art('conductor', 400), 960, 1040, t, sway=2.2, f=0.7, bob=3)
        pop_in(c, card('The concert: production', None, size=70), W / 2, 100, t, 0.5, alpha=1 - prog(t, l2 + 0.6, 0.4))
        # the trace: who played which note, as lanes
        tt = cue(s, 2, 'trace') - 0.2
        if t >= tt and t < l3 - 0.2:
            mx = art('mixer', None, 1000)
            p = eoc(prog(t, tt, 0.7))
            put(c, shadow_of(mx), W / 2 + 16, lerp(H + 400, H + 120, p) + 14, anchor=(0.5, 1.0))
            put(c, mx, W / 2, lerp(H + 400, H + 120, p), anchor=(0.5, 1.0))
            lane = Image.new('RGBA', (860, 420), (0, 0, 0, 0)); d = ImageDraw.Draw(lane)
            d.rounded_rectangle((0, 0, 859, 419), 20, fill=DEEP + (225,), outline=GOLD, width=4)
            d.text((28, 18), 'Trace: who played which note', font=font('sansx', 38), fill=GOLD)
            cols = [CORAL, PLUM, MINT, GOLD]
            for j, name in enumerate(['Conductor', 'Policy', 'Damage', 'Fraud']):
                y = 100 + j * 76
                d.text((28, y), name, font=font('sansb', 38), fill=IVORY)
                q = clamp((t - tt - 0.3 - j * 0.35) / 1.2)
                a0 = 270 + j * 100
                d.rounded_rectangle((a0, y + 6, a0 + int((300 - j * 40) * q) + 4, y + 44), 10, fill=cols[j] if j else IVORY)
            put(c, lane, 1430, 270, anchor=(0.5, 0.5), alpha=clamp(prog(t, tt, 0.4)))
            te = cue(s, 2, 'evaluate') - 0.2
            if t >= te:
                cd = art('cards', None, 520)
                rise(c, cd, 420, 520, t, te, sway=2)
                flip_in(c, card('Whole claims', 'evaluated, not single answers', size=54, subsize=30, pad=(30, 16)), 420, 590, t, te + 0.2)
            tb = cue(s, 2, 'budget') - 0.3
            if t >= tb:
                jar = art('jar', 300)
                rise(c, jar, 960, 520, t, tb)
                pop_in(c, tag('Within budget', 40, fill=GOLD, edge=IVORY), 960, 560, t, tb + 0.2)
        if t >= l3 - 0.2:
            ap = art('approver', 640)
            slide_in(c, shadow_of(ap), 1530 + 16, 1060, t, l3 - 0.2, dx=500, anchor=(0.5, 1.0))
            slide_in(c, ap, 1530, 1050, t, l3 - 0.2, dx=500, anchor=(0.5, 1.0))
            pop_in(c, card('A person approves', 'big decisions, right in Microsoft Teams', size=62, subsize=32), 760, 290, t, cue(s, 3, 'person') - 0.2)
            if t >= cue(s, 3, 'approves'):
                pop_in(c, tag('Approved', 44, fill=MINT, edge=IVORY), 1420, 520, t, cue(s, 3, 'approves'), rot0=-14)
    else:
        bg(c, 'night_bg', 0.5, 0.6, scale=1.08 + 0.03 * prog(t, l4, 6))
        puppet(c, art('conductor2', 460), 900, 1000, t, sway=1.0, f=0.3)
        lp = art('lamp', 200)
        blink = 0.5 + 0.5 * math.sin(t * 7)
        fix = cue(s, 4, 'exactly') - 0.2
        on = 1 - prog(t, fix + 1.4, 0.5)
        put(c, lp, 1500, 260, anchor=(0.5, 0.5), alpha=1.0)
        glow(c, 1500, 260, 220, CORAL, int(170 * blink * on))
        k = card('3:47 AM', 'something goes wrong', size=120, subsize=38, fill=DEEP, ink=IVORY, accent=CORAL, rule=CORAL)
        pop_in(c, k, 640, 290, t, cue(s, 4, 'three') - 0.2, alpha=1 - prog(t, fix + 1.6, 0.4))
        steps = ['Replay', 'Find the cause', 'Run the runbook']
        for j, txt in enumerate(steps):
            pop_in(c, tag(txt, 44, fill=MINT, edge=IVORY), 1340, 560 + j * 120, t, fix + j * 0.35)
        if t > fix + 1.6:
            pop_in(c, card('Back on stage', None, size=70, fill=GOLD, ink=INK, rule=IVORY), 640, 290, t, fix + 1.7)
            glow(c, 900, 600, 600, GOLD, int(70 * prog(t, fix + 1.6, 0.8)))
    return c


# =========================================================================================
# 7. How you learn, and the exam
# =========================================================================================
CODE = ['from agent_framework import ...', '', 'async def handle(claim):', '    plan = await planner.run(claim)',
        '    results = await asyncio.gather(', '        policy.run(plan), damage.run(plan))', '    return await writer.run(results)']


def laptop_im(n_lines):
    k = ('lap', n_lines)
    if k in _cache: return _cache[k]
    lap = art('laptop', None, 1040).copy()
    # find the dark screen: the largest dark area in the upper part of the picture
    a = np.asarray(lap.convert('RGB')).astype(int); dark = (a.sum(2) < 210) & (np.asarray(lap.getchannel('A')) > 200)
    ys, xs = np.where(dark[: int(lap.height * 0.8)])
    x0, x1, y0, y1 = np.percentile(xs, 4), np.percentile(xs, 96), np.percentile(ys, 4), np.percentile(ys, 96)
    d = ImageDraw.Draw(lap); f = font('sansb', 29)
    for i, ln in enumerate(CODE[:n_lines]):
        col = GOLD if ln.startswith(('from', 'async', '    return')) else (MINT if 'await' in ln else IVORY)
        d.text((x0 + 26, y0 + 22 + i * 42), ln, font=f, fill=col)
    _cache[k] = lap; return lap


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    stage(c, t, s, push=0.03)
    l2, l3 = cue(s, 2), cue(s, 3)
    if t < l3 - 0.2:
        al = 1 - prog(t, l3 - 0.5, 0.4)
        steps = [('1', 'A Larkspur chapter', cue(s, 1, 'chapter') - 0.4), ('2', 'The idea as a diagram', cue(s, 1, 'diagram') - 0.4),
                 ('3', 'Real Python code', cue(s, 1, 'Python') - 0.4)]
        if t < l2 - 0.2:
            pop_in(c, card('Not just slides', None, size=70), W / 2, 100, t, 0.5, alpha=1 - prog(t, cue(s, 1, 'chapter') - 0.6, 0.3))
        for j, (n, txt, t0) in enumerate(steps):
            flip_in(c, card(txt, None, kicker=f'STEP {n}', size=52, pad=(34, 18)), 330 + j * 630, 120 if t >= cue(s, 1, 'chapter') - 0.6 else -400, t, t0, alpha=al)
        nl = int(clamp((t - cue(s, 1, 'Python') + 0.3) / 2.6) * len(CODE))
        if t >= cue(s, 1, 'Python') - 0.5:
            lap = laptop_im(nl)
            rise(c, lap, 900, 1000, t, cue(s, 1, 'Python') - 0.5, sway=0.5)
        if t >= l2 - 0.2:
            cam = art('camera', 520)
            slide_in(c, cam, 1560, 1000, t, l2 - 0.2, dx=500, anchor=(0.5, 1.0), alpha=al)
            pop_in(c, tag('Every step run on camera', 40, fill=CORAL, ink=IVORY, edge=IVORY), 1560, 420, t, cue(s, 2, 'camera') - 0.2, alpha=al)
            for j, (num, lab, w) in enumerate([(264, 'lab videos', '264'), (38, 'portal demos', '38')]):
                t0 = cue(s, 2, w) - 0.3
                if t < t0: continue
                v = int(num * eoc(prog(t, t0, 1.0)))
                k = card(str(v), lab, size=110, subsize=36, pad=(40, 14), width=360)
                put(c, k, 300, 330 + j * 300, anchor=(0.5, 0.5), alpha=al * clamp(prog(t, t0, 0.3) * 3))
            pop_in(c, tag('One working solution', 40, fill=GOLD, edge=IVORY), 900, 300, t, cue(s, 2, 'working') - 0.2, alpha=al)
    else:
        areas = [('Architect', '15–20%'), ('Develop', '30–35%'), ('Evaluate', '20–25%'), ('Secure and deploy', '20–25%')]
        for j, (a, pc) in enumerate(areas):
            x = 330 + j * 420
            t0 = cue(s, 3, 'four') + 0.15 * j - 0.2
            st = art('stand', 560)
            rise(c, st, x, 1000, t, t0, sway=0.8)
            if t >= t0 + 0.4:
                lab = card(a, pc, size=44 if len(a) < 12 else 36, subsize=40, pad=(22, 14), width=340)
                put(c, lab, x, 1000 - 560 + 120, anchor=(0.5, 0.5), alpha=clamp(prog(t, t0 + 0.4, 0.3)))
        pop_in(c, card('Exam AI-500: four skill areas', None, size=64), W / 2, 100, t, l3 - 0.1)
        cert = card('Multi-Agent AI Solutions Expert', None, kicker='MICROSOFT CERTIFIED', size=70, fill=GOLD, ink=INK, accent=PLUM, rule=IVORY)
        tc = cue(s, 3, 'Microsoft') - 0.2
        pop_in(c, cert, W / 2, 300, t, tc, rot0=-4)
    return c


# =========================================================================================
# 8. Curtain call, and the end card
# =========================================================================================
def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    stage(c, t, s, push=0.0)
    orchestra(c, t, s, [-5] * 5, scale=0.7, sway=1.6)
    # the soloist joins the orchestra
    sx = lerp(-200, 1720, eoc(prog(t, 0.6, 2.2)))
    puppet(c, art('soloist', 380), sx, 960, t, sway=2, f=1.0, bob=4)
    puppet(c, art('conductor', 470), 960, 1050, t, sway=2.4, f=0.8, bob=6)
    l2 = cue(s, 2)
    pop_in(c, card('Conduct a whole team of agents', None, size=70), W / 2, 130, t, cue(s, 1, 'conduct') - 0.2, alpha=1 - prog(t, l2 - 0.4, 0.4))
    # the curtains close and the playbill comes down
    tc = l2 - 0.3
    if t >= tc:
        q = eio(prog(t, tc, 1.0))
        curtains(c, q)
        pb = endcard(t >= cue(s, 2, 'Subscribe') + 0.1, t >= cue(s, 2, 'playlist'))
        p = eob(prog(t, tc + 0.6, 0.9), 1.1)
        put(c, pb, W / 2, lerp(-700, H / 2 + 20, p), anchor=(0.5, 0.5), rot=wob(t, 0.6, 0.25) * p)
    return c


def endcard(subbed, pl):
    k = ('end', subbed, pl)
    if k in _cache: return _cache[k]
    pb = art('playbill', 980, 1400).copy()   # the drawn playbill, stretched a little wider
    pb = pb.resize((1500, 980), Image.LANCZOS) if pb.width < 1400 else pb
    d = ImageDraw.Draw(pb); cx = pb.width // 2
    logo = Image.open(LOGO).convert('RGBA'); logo = logo.resize((int(logo.width * 0.5), int(logo.height * 0.5)), Image.LANCZOS)
    pb.alpha_composite(logo, (cx - logo.width // 2, 150))
    d.text((cx, 330), 'NOW PLAYING ON THE GENNOOR TECH CHANNEL', font=font('sansx', 30), fill=PLUM, anchor='mm')
    d.text((cx, 430), 'AI-500', font=font('serif_black', 130), fill=INK, anchor='mm')
    d.text((cx, 540), 'Multi-Agent AI on Azure', font=font('serif', 70), fill=INK, anchor='mm')
    d.text((cx, 615), 'The whole course, lesson by lesson', font=font('sansb', 38), fill=PLUM, anchor='mm')
    bx = cx - 360
    if subbed:
        d.rounded_rectangle((bx, 680, bx + 330, 780), 50, fill=(226, 220, 206), outline=INK, width=4)
        d.text((bx + 165, 730), 'Subscribed', font=font('sansb', 42), fill=INK, anchor='mm')
    else:
        d.rounded_rectangle((bx, 680, bx + 330, 780), 50, fill=(214, 48, 49), outline=INK, width=4)
        d.text((bx + 165, 730), 'Subscribe', font=font('sansb', 42), fill=IVORY, anchor='mm')
    d.rounded_rectangle((cx + 20, 680, cx + 380, 780), 50, fill=GOLD if pl else (238, 222, 180), outline=INK, width=4)
    d.text((cx + 200, 730), 'Open the playlist', font=font('sansb', 38), fill=INK, anchor='mm')
    _cache[k] = pb; return pb


def curtains(c, q, valance=True):
    """Two plum curtains meet in the middle (q=1 closed)."""
    if q <= 0: return
    cu = art('curtain', H + 60, 1040)
    cl = cu; cr = art('curtain', H + 60, 1040, flip=True)
    xl = lerp(-cl.width, W / 2 - cl.width + 60, q)
    xr = lerp(W, W / 2 - 60, q)
    put(c, shadow_of(cl, 20, 140, (24, 0)), xl + cl.width / 2 + 24, H + 30, anchor=(0.5, 1.0))
    put(c, cl, xl + cl.width / 2, H + 30, anchor=(0.5, 1.0), scale=(1.0 + 0.02 * (1 - q), 1.0))
    put(c, shadow_of(cr, 20, 140, (-24, 0)), xr + cr.width / 2 - 24, H + 30, anchor=(0.5, 1.0))
    put(c, cr, xr + cr.width / 2, H + 30, anchor=(0.5, 1.0))
    if valance:
        v = art('valance', None, W + 120)
        put(c, v, W / 2, lerp(-v.height * 0.55, -v.height * 0.25, q), anchor=(0.5, 0.0))


MOVES = {'s2': ('FIRST MOVEMENT', 'Design', 'how the team plays'), 's3': ('SECOND MOVEMENT', 'Build', 'instruments and memory'),
         's4': ('THIRD MOVEMENT', 'Secure and govern', 'the rules backstage'), 's5': ('FOURTH MOVEMENT', 'Operate', 'the concert itself')}
RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def frame(T):
    for i, s in enumerate(SCENES):
        end = START[s] + sdur(s)
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        if nxt is None or T < START[nxt]:
            tl = T - START[s]
            im = RENDER[s](min(tl, sdur(s)))
            if nxt and T >= end:      # curtains closing, then holding with the movement card
                q = eio(prog(T, end, CLOSE))
                curtains(im, q)
                if s in MOVES and T >= end + CLOSE * 0.6:
                    ki, ti, su = MOVES[s]
                    k = card(ti, su, kicker=ki, size=110, subsize=42)
                    flip_in(im, k, W / 2, H / 2 + 30, T - end, CLOSE * 0.6, dur=0.6)
            # opening on this scene
            if i > 0 and tl < OPEN:
                curtains(im, 1 - eio(tl / OPEN))
            break
    fin = clamp(T / 0.6); fout = clamp((TOTAL - T) / 1.0)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), DEEP), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]):
        e(s, sdur(s) - 0.05, 'curtain', 0); e(SCENES[i + 1], 0.0, 'curtain', 0)
        if s in MOVES: e(s, sdur(s) + CLOSE * 0.6, 'card', 0)
    s = 's1'
    e(s, 0.3, 'flip', 0); e(s, cue(s, 1, 'agent') - 0.1, 'pop', -0.2)
    for w in ['check', 'assess', 'fraud', 'pay', 'posted']: e(s, cue(s, 2, w) - 0.2, 'swish', 0.5); e(s, cue(s, 2, w), 'paper', 0.4)
    e(s, cue(s, 2, 'more') - 0.1, 'pop', 0.5); e(s, cue(s, 3, 'carry'), 'topple', 0.4); e(s, cue(s, 3, 'soloist') - 0.2, 'thud', 0)
    s = 's2'
    for i in range(5): e(s, cue(s, 1, 'team') + 0.25 * i, 'fold', -0.6 + 0.3 * i)
    e(s, cue(s, 1, 'conductor') - 0.2, 'fold', 0); e(s, cue(s, 1, 'orchestra') - 0.1, 'chime', 0)
    e(s, cue(s, 2, 'AI-500') - 0.3, 'swish', 0); e(s, cue(s, 2, 'AI-500') + 0.2, 'thud_big', 0)
    for w in ['company', 'claims', 'seventeen', 'four']: e(s, cue(s, 3, w) - 0.15, 'paper', 0)
    s = 's3'
    for w, d in [('hub', 0.2), ('hierarchy', 0.2), ('parallel', 0.6)]: e(s, cue(s, 2, w) - d, 'swish', 0); e(s, cue(s, 2, w) - d + 0.1, 'paper', 0)
    e(s, cue(s, 3, 'stops'), 'thud', 0.4); e(s, cue(s, 3, 'checkpoint') - 0.2, 'pop', -0.3); e(s, cue(s, 3, 'picks'), 'chime', 0.4)
    e(s, cue(s, 4, 'tasks') - 0.2, 'swish', 0)
    for j in range(3): e(s, cue(s, 4, 'talk') + 0.3 + 0.9 * j, 'pluck', -0.4 + 0.4 * j)
    e(s, cue(s, 4, 'A2A') - 0.3, 'pop', 0)
    s = 's4'
    for w, li in [('Tools', 2), ('Azure', 2), ('memory', 3)]: e(s, cue(s, li, w) - 0.2, 'fold', 0); e(s, cue(s, li, w) + 0.1, 'paper', 0)
    e(s, cue(s, 4, 'GitHub') - 0.4, 'roll', 0); e(s, cue(s, 4, 'rolls') - 0.2, 'roll', 0)
    s = 's5'
    walk0 = cue(s, 2, 'zero') - 0.4
    for x in [520, 960, 1400]: e(s, walk0 + (x + 120 - 430) / 1130 * (lend(s, 2) - walk0) - 0.2, 'beep', (x - 960) / 1200)
    e(s, cue(s, 2, 'identity') - 0.3, 'pop', 0); e(s, cue(s, 2, 'zero') - 0.2, 'paper', 0)
    e(s, cue(s, 3) - 0.1, 'fold', -0.3); e(s, cue(s, 3, 'retires') - 0.1, 'thud', 0.5)
    s = 's6'
    e(s, cue(s, 2, 'trace') - 0.2, 'swish', 0); e(s, cue(s, 2, 'evaluate') - 0.2, 'fold', -0.4); e(s, cue(s, 2, 'budget') - 0.3, 'coins', 0)
    e(s, cue(s, 3) - 0.2, 'swish', 0.5); e(s, cue(s, 3, 'approves'), 'stamp', 0.4)
    e(s, cue(s, 4) - 0.4, 'thud_big', 0)
    for j in range(5): e(s, cue(s, 4, 'three') - 0.2 + 0.45 * j, 'alarm', 0.5)
    fix = cue(s, 4, 'exactly') - 0.2
    for j in range(3): e(s, fix + 0.35 * j, 'pop', 0.4)
    e(s, fix + 1.7, 'chime', 0)
    s = 's7'
    for w in ['chapter', 'diagram', 'Python']: e(s, cue(s, 1, w) - 0.4, 'paper', 0)
    e(s, cue(s, 2) - 0.2, 'swish', 0.5)
    for w in ['264', '38']: e(s, cue(s, 2, w) - 0.3, 'pop', -0.5)
    for j in range(4): e(s, cue(s, 3, 'four') + 0.15 * j - 0.2, 'fold', -0.6 + 0.4 * j)
    s = 's8'
    e(s, cue(s, 2) - 0.3, 'curtain', 0); e(s, cue(s, 2) + 0.4, 'swish', 0); e(s, cue(s, 2, 'Subscribe') + 0.1, 'click', 0); e(s, cue(s, 2, 'playlist'), 'chime', 0)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'ai500-full-{s}.voice.wav')) as w:
                assert w.getframerate() == rate and w.getsampwidth() == 2
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
                if w.getnchannels() == 2: y = y.reshape(-1, 2).mean(1)
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        lines = []
        for s in SCENES:
            for ln in TM[s]['lines']:
                lines.append({'id': ln['id'], 'text': ln['text'], 'start': round(START[s] + PRE[s] + ln['start'], 3), 'end': round(START[s] + PRE[s] + ln['end'], 3)})
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3), 'lines': lines}, indent=1))
        marks = {'orchestra': START['s2'] + cue('s2', 1, 'orchestra') - 0.3, 'night': START['s6'] + cue('s6', 4) - 0.6,
                 'dawn': START['s6'] + cue('s6', 4, 'exactly') + 1.4, 'end': TOTAL - 6.5}
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': marks}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES}, marks)
    elif mode == 'scene':
        Path = __import__('pathlib').Path; Path('/tmp/fstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/fstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
    elif mode == 'film':
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(TOTAL * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / 'parts').mkdir(exist_ok=True)
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', str(WORK / 'parts' / f'part{part}.mp4')], stdin=subprocess.PIPE)
        for i in range(a, b):
            ff.stdin.write(frame(i / FPS).tobytes())
            if (i - a) % 300 == 0: print('part', part, i - a, '/', b - a, flush=True)
        ff.stdin.close(); ff.wait()
