"""The illustrated AI Foundations course video: claymation, on a little clay set.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']
PRE = {s: 0.6 for s in SCENES}; PRE['s1'] = 0.9
EXTRA = {s: 0.8 for s in SCENES}; EXTRA['s9'] = 11.0
WIPE = 0.7                       # a clay curtain of colour that rolls across between scenes
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'c01-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += WIPE * 0.5
TOTAL = t
FLOOR = 1010


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def hop(t, t0, h=80, dur=0.5):
    t = onTwos(t)
    if t < t0 or t > t0 + dur: return 0
    q = (t - t0) / dur; return -h * 4 * q * (1 - q)


def walk_in(t, t0, x0, x1, dur=1.2):
    q = eio(prog(onTwos(t), t0, dur)); return lerp(x0, x1, q), (hop(t, t0 + (math.floor((t - t0) * 3) / 3), 18, 0.33) if t0 <= t < t0 + dur else 0)


def bubble(c, text, x, y, t, t0, t1=None, size=46, tint=None):
    if t < t0 or (t1 and t > t1): return
    plop(c, tile(text, size, tint=tint), x, y, t, t0, key=text)


def tail_in(c, im, x, y, t, t0):
    plop(c, im, x, y, t, t0, anchor=(0.5, 1.0))


# =========================================================================================
def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_office', 0.5, 0.5, 1.08 + 0.04 * eio(t / sdur(s)))
    tc, th, tw = cue(s, 2, 'change'), cue(s, 2, 'hype'), cue(s, 2, 'wonder')
    figure(c, art('cowork_a', 560), 400, FLOOR + hop(t, tc - 0.2, 70, 0.5), t, 'ca', squash=0.06 if tc - 0.3 < onTwos(t) < tc - 0.2 else 0)
    figure(c, art('cowork_b', 560), 1520, FLOOR, t, 'cb')
    who = 'worker_confused' if t >= tw - 0.3 else 'worker'
    figure(c, art(who, 600), 960, FLOOR, t, 'w')
    bubble(c, 'Everything will change!', 520, 260, t, tc - 0.2, size=44, tint=BUTTER)
    bubble(c, "It's all hype.", 1460, 320, t, th - 0.2, size=44, tint=SKY)
    if t >= tw - 0.1:
        for i, (dx, dy, sz) in enumerate([(-90, -470, 60), (40, -560, 80), (150, -480, 52)]):
            plop(c, clay_text('?', sz * 2, TERRA, 700), 960 + dx, FLOOR + dy, t, tw - 0.1 + 0.2 * i, key=f'q{i}')
    tt = cue(s, 1, 'talking') - 0.2
    if tt <= t < tc - 0.2:
        plop(c, tile('AI', 90, tint=CORAL), 960, 200, t, tt, key='ai')
    return c


# =========================================================================================
def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_stage', 0.5, 0.6, 1.1)
    tt = cue(s, 1, 'AI') - 0.3
    letters = 'AI FOUNDATIONS'
    x0 = 960 - (len(letters) - 1) * 56
    for i, ch in enumerate(letters):
        if ch == ' ': continue
        t0 = tt + 0.07 * i
        if t < t0: continue
        p = prog(onTwos(t), t0, 0.35)
        y = lerp(-120, 230, eoc(p)) + (0 if p < 1 else 0)
        put(c, tile(ch, 84, tint=[TERRA, BUTTER, SAGE, SKY, CORAL][i % 5], pad=(22, 14)), x0 + i * 112, y, anchor=(0.5, 0.5), boil=f'L{i}', t=t)
    plop(c, tile("For people who don't code", 46), 960, 410, t, cue(s, 1, 'people') - 0.2)
    l2 = cue(s, 2)
    plop(c, tile('9 lessons', 54, tint=BUTTER), 880, 560, t, cue(s, 2, 'nine') - 0.2)
    plop(c, tile('Under an hour', 54, tint=SKY), 1380, 560, t, cue(s, 2, 'under') - 0.2)
    plop(c, tile('No hype', 54, tint=SAGE), 920, 700, t, cue(s, 2, 'hype') - 0.2)
    plop(c, tile('No fear', 54, tint=CORAL), 1340, 700, t, cue(s, 2, 'fear') - 0.2)
    x, dy = walk_in(t, l2 - 0.6, -300, 340, 1.4)
    figure(c, art('worker_happy', 520), x, FLOOR + dy, t, 'w2')
    if t >= cue(s, 3) - 0.2:
        plop(c, tile("Here's what you'll take away", 48, tint=CREAM), 1180, 820, t, cue(s, 3) - 0.2)
    return c


# =========================================================================================
def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_blue', 0.5, 0.6, 1.08)
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        dl = art('dolls', 560)
        tin = cue(s, 1, 'AI', 1) - 0.4
        figure(c, dl, 960, 900, t, 'dolls', alpha=1 if t >= tin else 0, scale=1.0)
        cx = [960 - dl.width * 0.33, 960 + dl.width * 0.02, 960 + dl.width * 0.31]
        for i, (w, txt, sub, tint) in enumerate([('goal', 'AI', 'the goal', TERRA), ('technique', 'Machine learning', 'the technique', SAGE), ('wave', 'Generative AI', 'the new wave', BUTTER)]):
            plop(c, tile([txt, sub], 44, tint=tint), 470 + i * 490, 190, t, cue(s, 1, w) - 0.5, key=txt)
        plop(c, tile('What AI really is', 48, tint=CREAM), 960, 970, t, cue(s, 1, 'really') - 0.2)
    else:
        items = [('brain', 'alive', "Not alive"), ('dart', 'always', 'Not always right'), ('wand', 'magic', 'Not magic')]
        for i, (sp, w, lab) in enumerate(items):
            x = 480 + i * 480
            t0 = cue(s, 2, w) - 0.4
            if t < t0: continue
            plop(c, art(sp, 330), x, 720, t, t0, anchor=(0.5, 1.0), key=sp)
            cross(c, x, 560, 150, t, t0 + 0.4, key='x' + sp)
            plop(c, tile(lab, 48, tint=CREAM), x, 860, t, t0 + 0.3, key=lab)
    return c


# =========================================================================================
SENT = ['The', 'model', 'guesses', 'the', 'next', 'word', '...']


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_workbench', 0.5, 0.55, 1.08)
    l2, l3 = cue(s, 2), cue(s, 3)
    figure(c, art('robot', 380), 330, 900, t, 'rb', squash=0.04 if int(t * 6) % 2 else 0)
    if t < l2 - 0.2:
        tp = cue(s, 1, 'predicts') - 0.2
        x = 620
        for i, wd in enumerate(SENT):
            t0 = tp + 0.42 * i
            if t < t0: continue
            im = tile(wd, 50, tint=BUTTER if i == len(SENT) - 2 else None, pad=(30, 22))
            plop(c, im, x + im.width / 2, 520, t, t0, key=f'w{i}')
            x += im.width + 4
        plop(c, tile('One word at a time', 46, tint=SKY), 1180, 300, t, cue(s, 1, 'one') - 0.2)
    elif t < l3 - 0.2:
        plop(c, tile("It doesn't look facts up", 48, tint=CREAM), 1150, 250, t, l2 - 0.1)
        for i, (w, txt) in enumerate([('name', 'A name?'), ('date', 'A date?'), ('number', 'A number?')]):
            t0 = cue(s, 2, w) - 0.3
            if t < t0: continue
            x = 760 + i * 380
            plop(c, tile(txt, 54, tint=CORAL), x, 560 + wob(onTwos(t), 10, 1.3, i), t, t0, key=txt, rot=wob(onTwos(t), 4, 1.1, i))
        plop(c, tile('Sounds sure. Can still be wrong.', 44, tint=BUTTER), 1150, 820, t, cue(s, 2, 'sound') - 0.2)
    else:
        te = cue(s, 3, 'text') - 0.2
        plop(c, art('envelope', 240), 780, 640, t, te, anchor=(0.5, 0.5))
        plop(c, art('funnel', 360), 1180, 640, t, te + 0.3, anchor=(0.5, 0.5))
        plop(c, tile('Text you give it', 44, tint=SKY), 780, 360, t, te)
        plop(c, tile('The risk drops a lot', 52, tint=SAGE), 1250, 900, t, cue(s, 3, 'risk') - 0.2)
    return c


# =========================================================================================
PATTERNS = [('summarize', 'funnel', 'Summarize'), ('draft', 'pencil', 'Draft'), ('classify', 'boxes', 'Classify'), ('extract', 'magnet', 'Extract'), ('transform', 'pot', 'Transform')]


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_workbench', 0.5, 0.6, 1.12)
    l2 = cue(s, 2)
    plop(c, tile('5 patterns', 60, tint=BUTTER), 960, 170, t, cue(s, 1, 'five') - 0.2)
    if t < l2 - 0.2:
        for i, (w, sp, lab) in enumerate(PATTERNS):
            x = 260 + i * 350
            t0 = cue(s, 1, w) - 0.25
            plop(c, art(sp, 230, w=None), x, 720, t, t0, anchor=(0.5, 1.0), key=sp)
            plop(c, tile(lab, 42, tint=[TERRA, SAGE, SKY, CORAL, BUTTER][i]), x, 820, t, t0 + 0.15, key=lab)
    else:
        for i, (w, sp, lab) in enumerate(PATTERNS):
            put(c, art(sp, 120), 260 + i * 350, 400, anchor=(0.5, 1.0), boil=sp + 's', t=t, alpha=0.9)
        plop(c, tile('Not built for:', 46, tint=CREAM), 960, 520, t, cue(s, 2, 'not') - 0.2)
        for i, (w, sp, lab) in enumerate([('prediction', 'crystal', 'Pure prediction'), ('judgment', 'gavel', ['High-stakes judgment', 'about a person'])]):
            x = 560 + i * 800
            t0 = cue(s, 2, w) - 0.4
            if t < t0: continue
            plop(c, art(sp, 260), x, 860, t, t0, anchor=(0.5, 1.0), key=sp)
            cross(c, x, 740, 120, t, t0 + 0.4, key='x' + sp)
            plop(c, tile(lab, 40, tint=CORAL), x, 950, t, t0 + 0.2, key=str(lab))
    return c


# =========================================================================================
def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_office', 0.3, 0.5, 1.1)
    l2, l3 = cue(s, 2), cue(s, 3)
    if t < l2 - 0.2:
        figure(c, art('worker', 560), 420, FLOOR, t, 'w6')
        plop(c, art('lock', 340), 1150, 620, t, cue(s, 1, 'personal') - 0.3, anchor=(0.5, 0.5))
        plop(c, tile('Personal or confidential data', 46, tint=CORAL), 1150, 260, t, cue(s, 1, 'personal') - 0.2)
        plop(c, tile("Not in a tool you're not sure about", 44, tint=CREAM), 1150, 880, t, cue(s, 1, 'tool') - 0.2)
    elif t < l3 - 0.2:
        figure(c, art('worker_confused', 560), 420, FLOOR, t, 'w6b')
        plop(c, tile('Old data', 56, tint=BUTTER), 900, 420, t, l2 - 0.1)
        tr = cue(s, 2, 'repeats') - 0.2
        for i in range(6):
            t0 = cue(s, 2, 'faster') - 0.3 + 0.18 * i
            plop(c, tile('Same bias', 40, tint=CORAL, pad=(30, 22)), 1150 + (i % 3) * 270, 640 + (i // 3) * 140, t, t0, key=f'b{i}')
        plop(c, tile('At scale', 52, tint=SKY), 1420, 300, t, cue(s, 2, 'scale') - 0.2)
        if t >= tr:
            a = Image.new('RGBA', (200, 120)); d = ImageDraw.Draw(a)
            d.polygon([(8, 44), (120, 44), (120, 12), (190, 60), (120, 108), (120, 76), (8, 76)], fill=TERRA + (255,), outline=(90, 50, 35, 255), width=5)
            put(c, a.rotate(-35, expand=True, resample=Image.BICUBIC), 1090, 560, anchor=(0.5, 0.5), boil='arr', t=t)
    else:
        figure(c, art('vendor', 600), 1380, FLOOR, t, 'v')
        vb = art('vendor', 600)
        if t >= cue(s, 3, 'ninety') - 0.3:
            sy = FLOOR - vb.height * 0.50
            put(c, clay_text('96%', 72, RED, 700), 1380, sy - 30, anchor=(0.5, 0.5), boil='96', t=t)
            put(c, clay_text('accurate!', 40, RED, 700), 1380, sy + 38, anchor=(0.5, 0.5), boil='96b', t=t)
        figure(c, art('worker_point', 580), 480, FLOOR, t, 'wp')
        plop(c, tile('On whose data?', 60, tint=BUTTER), 640, 260, t, cue(s, 3, 'whose') - 0.3)
    return c


# =========================================================================================
def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_stage', 0.5, 0.6, 1.1)
    l2, l3 = cue(s, 2), cue(s, 3)
    figure(c, art('worker_laptop', 560), 330, FLOOR, t, 'wl')
    plop(c, tile('Three prompts', 54, tint=BUTTER), 1150, 160, t, cue(s, 1, 'three') - 0.2)
    rows = [('summarize', 'envelope', 'Summarize a long email'), ('draft', 'pencil', 'Draft a hard one'), ('action', 'meeting', 'Pull out the action items')]
    for i, (w, sp, lab) in enumerate(rows):
        t0 = cue(s, 1, w) - 0.3
        y = 320 + i * 170
        plop(c, art(sp, 130), 760, y, t, t0, anchor=(0.5, 0.5), key=sp + '7')
        plop(c, tile(lab, 42, tint=CREAM), 1240, y, t, t0 + 0.1, key=lab)
    plop(c, tile('+ an example', 44, tint=SAGE), 1000, 860, t, cue(s, 2, 'example') - 0.2)
    plop(c, tile('+ limits', 44, tint=SKY), 1420, 860, t, cue(s, 2, 'limits') - 0.2)
    if t >= l3 - 0.2:
        c.alpha_composite(Image.new('RGBA', (W, H), (60, 40, 30, int(130 * prog(t, l3 - 0.2, 0.3)))))
        plop(c, art('mug', 380), 640, 620, t, l3 - 0.1, anchor=(0.5, 0.5))
        plop(c, tile(['After I open my inbox,', 'I will ...'], 50, tint=BUTTER), 1250, 560, t, cue(s, 3, 'tie') - 0.2)
        plop(c, tile('A new habit, tied to an old one', 42, tint=CREAM), 1250, 860, t, cue(s, 3, 'already') - 0.2)
    return c


# =========================================================================================
PLAN = [('believe', 'What I believe, in 3 sentences'), ('habits', '3 habits'), ('saved', '3 saved prompts'), ('conversation', '1 next conversation')]


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_cork', 0.5, 0.5, 1.08)
    l2 = cue(s, 2)
    pg = art('page', 760)
    tp = cue(s, 1, 'page') - 0.4
    if t >= tp:
        p = eob(prog(onTwos(t), tp, 0.5))
        put(c, pg, 780, 540, scale=(1.0, max(0.05, p)), anchor=(0.5, 0.5), boil='pg', t=t)
        if p >= 0.95:
            put(c, clay_text('My AI plan', 56, TERRA, 700), 780, 345, anchor=(0.5, 0.5), boil='pt', t=t)
            for i, (w, txt) in enumerate(PLAN):
                t0 = cue(s, 1, w) - 0.3
                if t < t0: continue
                im = clay_text(txt, 42, INK, 600)
                if im.width > 430: im = im.resize((430, int(im.height * 430 / im.width)), Image.LANCZOS)
                put(c, im, 780, 455 + i * 100, anchor=(0.5, 0.5), boil=txt, t=t)
    plop(c, art('quiz', 320), 1480, 620, t, l2 - 0.2, anchor=(0.5, 0.5))
    plop(c, tile(['A short quiz', 'after each chapter'], 44, tint=BUTTER), 1480, 880, t, cue(s, 2, 'quiz') - 0.2)
    plop(c, tile('One page', 54, tint=SAGE), 1480, 250, t, cue(s, 1, 'one') - 0.2)
    return c


# =========================================================================================
def logo_plate():
    k = ('logo',)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * 150 / lg.height), 150), Image.LANCZOS)
        pl = tile([' '], 40, tint=CREAM, width=lg.width + 90, pad=(40, 40)).copy()
        pl.alpha_composite(lg, ((pl.width - lg.width) // 2, (pl.height - lg.height) // 2 - 4))
        _cache[k] = pl
    return _cache[k]


def scene9(t):
    s = 's9'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_stage', 0.5, 0.6, 1.1)
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        figure(c, art('worker_happy', 600), 960, FLOOR + hop(t, cue(s, 1, 'start', 1) - 0.2, 60, 0.5), t, 'w9')
        plop(c, tile('Start here', 70, tint=BUTTER), 960, 230, t, cue(s, 1, 'start', 1) - 0.2)
        return c
    bg(c, 'bg_blue', 0.5, 0.6, 1.08)
    figure(c, art('worker_happy', 420), 300, FLOOR, t, 'w9b')
    ts = cue(s, 2, 'Subscribe')
    sub = tile('Subscribe', 70, col=WHITE, tint=RED)
    pressed = ts + 0.1 <= t < ts + 0.4
    plop(c, sub, 760, 420 + (8 if pressed else 0), t, l2 - 0.2, key='sub')
    plop(c, tile(['Playlist', 'AI Foundations'], 58, tint=BUTTER), 1360, 420, t, cue(s, 2, 'playlist') - 0.4)
    plop(c, logo_plate(), 1060, 760, t, l2 + 0.3, key='logo')
    plop(c, clay_text('@GennoorTech', 48, INK, 650), 1060, 900, t, l2 + 0.5, key='handle')
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8, 's9': scene9}
WIPES = [TERRA, SAGE, BUTTER, SKY, CORAL, TERRA, SAGE, BUTTER]


def wipe(im, q, col):
    """A thick sheet of rolled clay slides across the frame (q 0..1: in from the right, then out to the left)."""
    x = lerp(W + 200, -W - 400, q)
    sheet = Image.new('RGBA', (W + 200, H), col + (255,))
    tex = clay_noise(W + 200, H)
    sheet = Image.composite(sheet, Image.new('RGBA', sheet.size, tuple(max(0, v - 25) for v in col) + (255,)), tex.point(lambda v: 255 if v > 100 else 180))
    d = ImageDraw.Draw(sheet)
    for i in range(0, H, 90): d.arc((-60, i - 40, 120, i + 130), 270, 90, fill=tuple(max(0, v - 40) for v in col) + (255,), width=10)
    im.alpha_composite(sheet, (int(x), 0))
    return im


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        if nxt is None or T < START[nxt]:
            tl = T - START[s]
            im = RENDER[s](min(onTwos(tl), sdur(s)))
            end = START[s] + sdur(s)
            if nxt and T >= end - WIPE * 0.5:
                q = (T - (end - WIPE * 0.5)) / WIPE
                im = wipe(im, clamp(q) * 0.5, WIPES[i])
            if i > 0 and tl < WIPE * 0.5:
                im = wipe(im, 0.5 + tl / WIPE, WIPES[i - 1])
            break
    fin = clamp(T / 0.6); fout = clamp((TOTAL - T) / 1.0)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), (52, 34, 26)), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]):
        e(s, sdur(s) - WIPE * 0.5, 'wipe', 0)
    s = 's1'
    e(s, cue(s, 1, 'talking') - 0.2, 'squish', 0); e(s, cue(s, 2, 'change') - 0.2, 'boing', -0.5); e(s, cue(s, 2, 'hype') - 0.2, 'squish', 0.5)
    for i in range(3): e(s, cue(s, 2, 'wonder') - 0.1 + 0.2 * i, 'pop', -0.2 + 0.2 * i)
    s = 's2'
    for i in range(13): e(s, cue(s, 1, 'AI') - 0.3 + 0.07 * i + 0.3, 'tap', -0.6 + 0.1 * i)
    for w in ['people']: e(s, cue(s, 1, w) - 0.2, 'squish', 0)
    for w in ['nine', 'under', 'hype', 'fear']: e(s, cue(s, 2, w) - 0.2, 'squish', 0)
    e(s, cue(s, 2) - 0.6, 'steps', -0.6); e(s, cue(s, 3) - 0.2, 'squish', 0)
    s = 's3'
    e(s, cue(s, 1, 'AI', 1) - 0.4, 'thud', 0)
    for w in ['goal', 'technique', 'wave']: e(s, cue(s, 1, w) - 0.5, 'squish', 0)
    for w in ['alive', 'always', 'magic']: e(s, cue(s, 2, w) - 0.4, 'squish', 0); e(s, cue(s, 2, w), 'splat', 0)
    s = 's4'
    for i in range(len(SENT)): e(s, cue(s, 1, 'predicts') - 0.2 + 0.42 * i, 'tap', -0.3 + 0.1 * i)
    for w in ['name', 'date', 'number']: e(s, cue(s, 2, w) - 0.3, 'boing', 0.2)
    e(s, cue(s, 3, 'text') - 0.2, 'squish', -0.3); e(s, cue(s, 3, 'risk') - 0.2, 'chime', 0.3)
    s = 's5'
    e(s, cue(s, 1, 'five') - 0.2, 'squish', 0)
    for i, p in enumerate(PATTERNS): e(s, cue(s, 1, p[0]) - 0.25, 'squish', -0.6 + 0.3 * i)
    for w in ['prediction', 'judgment']: e(s, cue(s, 2, w) - 0.4, 'squish', 0); e(s, cue(s, 2, w), 'splat', 0)
    s = 's6'
    e(s, cue(s, 1, 'personal') - 0.3, 'clunk', 0.3)
    for i in range(6): e(s, cue(s, 2, 'faster') - 0.3 + 0.18 * i, 'tap', 0.1 * i)
    e(s, cue(s, 3, 'ninety') - 0.3, 'boing', 0.4); e(s, cue(s, 3, 'whose') - 0.3, 'squish', -0.3)
    s = 's7'
    for w in ['summarize', 'draft', 'action']: e(s, cue(s, 1, w) - 0.3, 'squish', 0.2)
    for w in ['example', 'limits']: e(s, cue(s, 2, w) - 0.2, 'pop', 0.2)
    e(s, cue(s, 3) - 0.1, 'squish', -0.3); e(s, cue(s, 3, 'tie') - 0.2, 'chime', 0.3)
    s = 's8'
    e(s, cue(s, 1, 'page') - 0.4, 'paper', 0)
    for w, _ in PLAN: e(s, cue(s, 1, w) - 0.3, 'tap', -0.2)
    e(s, cue(s, 2) - 0.2, 'squish', 0.5); e(s, cue(s, 2, 'quiz') - 0.2, 'chime', 0.5)
    s = 's9'
    e(s, cue(s, 1, 'start', 1) - 0.2, 'boing', 0); e(s, cue(s, 2) - 0.2, 'squish', -0.3)
    e(s, cue(s, 2, 'Subscribe') + 0.1, 'click', 0); e(s, cue(s, 2, 'playlist') - 0.4, 'chime', 0.4)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'c01-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
                if w.getnchannels() == 2: y = y.reshape(-1, 2).mean(1)
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'end': START['s9'] + cue('s9', 2) - 0.3, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/cstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/cstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
    elif mode == 'film':
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(TOTAL * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / 'parts').mkdir(exist_ok=True)
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', str(WORK / 'parts' / f'part{part}.mp4')], stdin=subprocess.PIPE)
        last = None; lastk = None
        for i in range(a, b):
            T = i / FPS
            k = int(T * STOP)
            if k != lastk: last = frame(T).tobytes(); lastk = k     # on twos: one drawing per 1/12 s
            ff.stdin.write(last)
            if (i - a) % 300 == 0: print('part', part, i - a, '/', b - a, flush=True)
        ff.stdin.close(); ff.wait()
