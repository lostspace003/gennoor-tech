"""The illustrated AI Strategy for the C-Suite course video: art deco, gold on black, a game of chess.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']
PRE = {s: 0.7 for s in SCENES}; PRE['s1'] = 1.0
EXTRA = {s: 1.0 for s in SCENES}; EXTRA['s8'] = 1.4; EXTRA['s9'] = 12.0
FAN = 1.0                        # the gold fan closes over one scene and opens on the next
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'c02-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += FAN * 0.5
TOTAL = t
FLOOR = 980


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def headline(c, text, t, t0, y=140, size=74, t1=None):
    if t < t0 or (t1 is not None and t >= t1): return
    show(c, [L(text, size, 'deco')], W / 2, y, t, t0)


# =========================================================================================
def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_board', 0.5, 0.55 + 0.1 * eio(t / sdur(s)), 1.15 + 0.08 * eio(t / sdur(s)))
    l2, l3 = cue(s, 2), cue(s, 3)
    headline(c, 'Every board is asking about AI', t, 0.4, 150, 70)
    if t >= l2 - 0.3:
        pm = art('pawns_mess', 380)
        stall = eio(prog(t, cue(s, 3, 'stalled') - 0.3, 1.0))
        im = pm
        if stall > 0:
            g = pm.convert('LA').convert('RGBA'); g.putalpha(pm.getchannel('A'))
            im = Image.blend(pm, g, stall * 0.8)
        q = eoc(prog(t, l2 - 0.3, 0.8))
        shadow(c, 960, 900, pm.width * 0.8, 140 * q)
        put(c, im, 960, 900 + (1 - q) * 300, alpha=q, rot=-4 * stall)
        show(c, [L('A chatbot here', 44)], 470, 420, t, cue(s, 2, 'chatbot') - 0.2)
        show(c, [L('A proof of concept there', 44)], 1450, 420, t, cue(s, 2, 'proof') - 0.2)
    if t >= l3 - 0.2:
        show(c, [L('Year one: busy', 46)], 470, 560, t, l3 - 0.2)
        show(c, [L('Year two: stalled', 46, 'sansb', (232, 120, 130))], 1450, 560, t, cue(s, 3, 'year', 1) - 0.2)
    return c


AUD = [('executives', 'Chief executives'), ('technology', 'Technology and data leaders'), ('board', 'Board directors')]
FOUR = [('patterns', 'knight', 'Patterns'), ('portfolio', 'rook', 'A portfolio'), ('capital', 'queen', 'Capital discipline'), ('board', 'king', 'A board that sees the truth')]


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_hall', 0.5, 0.5, 1.12 + 0.05 * eio(t / sdur(s)))
    l2 = cue(s, 2)
    show(c, [L('AI STRATEGY', 96, 'deco'), L('FOR THE C-SUITE', 60, 'deco')], W / 2, 220, t, cue(s, 1, 'Strategy') - 0.4, pad=(80, 40))
    if t < l2 - 0.2:
        for i, (w, txt) in enumerate(AUD):
            show(c, [L(txt, 42)], 420 + i * 540, 560, t, cue(s, 1, w) - 0.25)
        rise(c, art('exec', 420), 960, FLOOR, t, cue(s, 1, 'short') - 0.3)
    else:
        show(c, [L('9 lessons  ·  under an hour', 44)], W / 2, 430, t, cue(s, 2, 'nine') - 0.3)
        for i, (w, pc, lab) in enumerate(FOUR):
            x = 330 + i * 420; t0 = cue(s, 2, w) - 0.4
            rise(c, art(pc, 330), x, 880, t, t0)
            ws = lab.split(); k = (len(ws) + 1) // 2 if len(lab) > 14 else len(ws)
            show(c, [L(' '.join(ws[:k]), 34)] + ([L(' '.join(ws[k:]), 34)] if ws[k:] else []), x, 970, t, t0 + 0.3)
    return c


STEPS = ['Diagnose', 'Train', 'Innovate', 'Build', 'Sustain']


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_sun', 0.5, 0.5, 1.08)
    l2, l3 = cue(s, 2), cue(s, 3)
    headline(c, 'Patterns before projects', t, cue(s, 1, 'patterns') - 0.3, 140, 80, l3 - 0.3)
    if t < l3 - 0.3:
        rise(c, art('compass', 380), 520, 800, t, cue(s, 1, 'rule') - 0.3)
        show(c, [L('Name the pattern', 48)], 1260, 430, t, cue(s, 2, 'pattern') - 0.3)
        show(c, [L('and the math behind it', 48)], 1260, 590, t, cue(s, 2, 'math') - 0.3)
        tn = cue(s, 2, "can't") - 0.1 if any(w['w'].lower().startswith("can't") for w in TM[s]['lines'][1]['words']) else cue(s, 2, 'ready') - 0.6
        show(c, [L("Can't? Not ready for capital", 46, 'sansb', (236, 140, 150))], 1260, 760, t, tn)
    else:
        headline(c, 'A portfolio, not a deck', t, l3 - 0.2, 140, 76)
        for i, st in enumerate(STEPS):
            x = 280 + i * 340; y = 760 - i * 70
            t0 = cue(s, 3, st.lower()) - 0.3
            if t < t0: continue
            q = eoc(prog(t, t0, 0.5))
            d = ImageDraw.Draw(c)
            top = y - 40 * q
            d.rectangle((x - 150, top, x + 150, 1080), fill=(14, 14, 16, 255), outline=GOLD, width=4)
            d.rectangle((x - 136, top + 14, x + 136, 1080), outline=GOLD_LO, width=2)
            put(c, gold_text(st, 46, 'sansb'), x, top - 10, anchor=(0.5, 1.0), alpha=q)
        show(c, [L('One programme, not five line items', 46)], W / 2, 330, t, cue(s, 3, 'programme') - 0.3)
    return c


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_vault', 0.5, 0.5, 1.1 + 0.04 * eio(t / sdur(s)))
    l2, l3 = cue(s, 2), cue(s, 3)
    headline(c, 'Fund phases, not projects', t, cue(s, 1, 'fund') - 0.3, 140, 76)
    if t < l3 - 0.3:
        stacks = [('seventy', 70, '70'), ('twenty', 20, '20'), ('ten', 10, '10')]
        for i, (w, n, lab) in enumerate(stacks):
            x = 420 + i * 300; t0 = cue(s, 2, w) - 0.3
            if t < t0: continue
            h = int(90 + 520 * n / 70 * eoc(prog(t, t0, 0.7)))
            co = art('coins', 600).resize((art('coins', 600).width, max(2, h)), Image.LANCZOS)
            shadow(c, x, 900, co.width * 0.8)
            put(c, co, x, 900)
            put(c, gold_text(lab, 64, 'deco'), x, 900 - h - 10, anchor=(0.5, 1.0))
        show(c, [L('across maturity', 40)], 720, 990, t, cue(s, 2, 'maturity') - 0.3)
        tr = cue(s, 2, 'hold') - 0.3
        if t >= tr:
            co = art('coins', 260); shadow(c, 1450, 900, co.width * 0.8); put(c, co, 1450, 900)
            show(c, [L('20% held back', 44), L('to sustain what you built', 36, 'sans')], 1450, 430, t, tr)
    else:
        for i, (pc, w, a, b) in enumerate([('pawn', 'buy', 'Buy', 'the commodity'), ('rook', 'build', 'Build', 'your moat'), ('knight', 'partner', 'Partner', 'for speed')]):
            x = 420 + i * 540; t0 = cue(s, 3, w) - 0.3
            rise(c, art(pc, 380), x, 860, t, t0)
            show(c, [L(a, 56, 'deco'), L(b, 40)], x, 960, t, t0 + 0.2)
    return c


ROLES = [('head', 'king', 'Head of AI'), ('engineers', 'queen', 'AI engineers'), ('data', 'rook', 'Data engineers'), ('governance', 'bishop', 'Governance lead'), ('adoption', 'knight', 'Adoption lead')]


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_hall', 0.5, 0.4, 1.18)
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        rise(c, art('hub', 520), 960, 860, t, cue(s, 1, 'hub') - 0.5)
        show(c, [L('Hub and spoke', 76, 'deco')], W / 2, 170, t, cue(s, 1, 'hub') - 0.3)
        show(c, [L('works best for most companies', 42)], W / 2, 960, t, cue(s, 1, 'most') - 0.3)
    else:
        show(c, [L('By year two: five roles', 70, 'deco')], W / 2, 150, t, l2 - 0.2)
        for i, (w, pc, lab) in enumerate(ROLES):
            x = 260 + i * 350; t0 = cue(s, 2, w) - 0.35
            rise(c, art(pc, 360), x, 820, t, t0)
            a, b = lab.rsplit(' ', 1) if lab != 'Head of AI' else ('Head', 'of AI')
            show(c, [L(a, 34), L(b, 34)], x, 930, t, t0 + 0.2)
    return c


PILLARS = [('inventory', 'ledger', 'Inventory'), ('tiering', 'scale', 'Tiering'), ('controls', 'crest', 'Controls'), ('response', 'gauge', 'Response')]


def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_skyline', 0.5, 0.6, 1.12)
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        show(c, [L('Governance, in this order', 64, 'deco')], W / 2, 140, t, cue(s, 1, 'governance') - 0.3)
        for i, (w, sp, lab) in enumerate(PILLARS):
            x = 330 + i * 420; t0 = cue(s, 1, w) - 0.3
            rise(c, art(sp, 230), x, 640, t, t0)
            show(c, [L(f'{i + 1}', 44, 'deco'), L(lab, 44)], x, 780, t, t0 + 0.15)
        show(c, [L("You can't govern what you can't see", 46, 'sansb', IVORY)], W / 2, 970, t, cue(s, 1, 'see') - 0.6)
    else:
        rise(c, art('rook', 440), 520, 900, t, l2 - 0.2)
        d = ImageDraw.Draw(c); q = eoc(prog(t, cue(s, 2, 'never') - 0.3, 0.6))
        d.line([(820, 900 - 600 * q), (820, 900)], fill=GOLD, width=6)
        for i, x in enumerate([1080, 1300, 1520]):
            rise(c, art(['pawn', 'knight', 'bishop'][i], 300), x, 900, t, cue(s, 2, 'team') - 0.3 + 0.15 * i)
        show(c, [L('Reports independently', 54, 'deco')], 520, 180, t, cue(s, 2, 'independently') - 0.3)
        show(c, [L('The team that builds', 44)], 1300, 400, t, cue(s, 2, 'builds') - 0.3)
    return c


WEEK = [('active', 'Active use'), ('time', 'Time saved'), ('escalations', 'Escalations')]
PAGE = [('spend', 'Spend against outcomes'), ('adoption', 'Adoption'), ('incidents', 'Incidents'), ('pipeline', 'Pipeline')]


def fit(im, wmax):
    return im if im.width <= wmax else im.resize((wmax, int(im.height * wmax / im.width)), Image.LANCZOS)


def deco_page(w, h):
    return frame_im(w, h, 1.0, IVORY + (255,))


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_room', 0.5, 0.5, 1.1)
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        rise(c, art('gauge', 300), 560, 760, t, cue(s, 1, 'dashboard') - 0.6)
        show(c, [L('Every week, on the executive dashboard', 50, 'deco')], W / 2, 160, t, cue(s, 1, 'executive') - 0.4)
        for i, (w, lab) in enumerate(WEEK):
            show(c, [L(lab, 46)], 1340, 420 + i * 170, t, cue(s, 1, w) - 0.3)
    else:
        pg = deco_page(660, 760)
        tp = l2 - 0.1
        q = eob(prog(t, tp, 0.6))
        put(c, pg, 700, 560, scale=(1, max(0.02, q)), anchor=(0.5, 0.5))
        if q > 0.95:
            put(c, fit(gold_text('To the board: one page', 48, 'deco', col=(60, 40, 16), shadow=False), 560), 700, 290, anchor=(0.5, 0.5))
            for i, (w, lab) in enumerate(PAGE):
                if t >= cue(s, 2, w) - 0.3:
                    put(c, fit(gold_text(lab, 44, 'sansb', col=(40, 30, 20), shadow=False), 560), 700, 420 + i * 110, anchor=(0.5, 0.5))
        show(c, [L('Honest, even when', 50, 'deco'), L("the news isn't good", 50, 'deco')], 1420, 560, t, cue(s, 2, 'honest') - 0.3)
    return c


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_sun', 0.5, 0.5, 1.12)
    pg = deco_page(600, 800)
    tp = cue(s, 1, 'page') - 0.8
    q = eob(prog(t, max(0.2, tp), 0.6))
    put(c, pg, 760, 560, scale=(max(0.02, q), 1), anchor=(0.5, 0.5))
    if q > 0.95:
        put(c, fit(gold_text('My AI strategy', 56, 'deco', col=(60, 40, 16), shadow=False), 500), 760, 330, anchor=(0.5, 0.5))
        for i, lab in enumerate(['Patterns', 'Portfolio', 'Capital', 'People', 'Governance', 'The board']):
            put(c, gold_text(lab, 40, 'sansb', col=(40, 30, 20), shadow=False), 760, 440 + i * 72, anchor=(0.5, 0.5), alpha=clamp(prog(t, tp + 0.5 + 0.2 * i, 0.3)))
    show(c, [L('On one page', 64, 'deco')], 1450, 400, t, cue(s, 1, 'one') - 0.3)
    show(c, [L('A short quiz', 44), L('after each chapter', 44)], 1450, 640, t, cue(s, 1, 'quiz') - 0.3)
    return c


def logo_plate():
    k = ('logo',)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * 130 / lg.height), 130), Image.LANCZOS)
        im = frame_im(lg.width + 100, 190, 1.0, IVORY + (255,)).copy()
        im.alpha_composite(lg, ((im.width - lg.width) // 2, (im.height - lg.height) // 2))
        _cache[k] = im
    return _cache[k]


def scene9(t):
    s = 's9'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_board', 0.5, 0.6, 1.15)
    l2 = cue(s, 2)
    # the scattered pawns become a line
    if t < l2 - 0.4:
        q = eio(prog(t, cue(s, 1, 'strategy') - 0.8, 1.2))
        pw = art('pawn', 220)
        r = np.random.default_rng(5)
        for i in range(7):
            sx, sy = r.uniform(300, 1620), r.uniform(700, 900)
            ex, ey = 360 + i * 200, 900
            x, y = lerp(sx, ex, q), lerp(sy, ey, q) - 60 * math.sin(math.pi * q)
            shadow(c, x, lerp(sy, ey, q), pw.width * 0.7, 100); put(c, pw, x, y, rot=lerp(r.uniform(-40, 40), 0, q))
        show(c, [L('From a list of pilots', 50, 'deco')], W / 2, 200, t, cue(s, 1, 'pilots') - 0.4)
        show(c, [L('to a strategy', 64, 'deco')], W / 2, 360, t, cue(s, 1, 'strategy') - 0.3)
        return c
    c.alpha_composite(Image.new('RGBA', (W, H), BLACK + (int(170 * prog(t, l2 - 0.4, 0.5)),)))
    ts = cue(s, 2, 'Subscribe')
    pressed = ts + 0.1 <= t < ts + 0.4
    sub = plaque([L('SUBSCRIBE', 70, 'deco', IVORY)], fill=RUBY + (255,))
    if t >= l2 - 0.3: put(c, sub, 620, 380 + (8 if pressed else 0), anchor=(0.5, 0.5))
    show(c, [L('PLAYLIST', 40, 'sansb'), L('AI Strategy', 64, 'deco'), L('for the C-Suite', 64, 'deco')], 1320, 400, t, cue(s, 2, 'playlist') - 0.6)
    if t >= l2 + 0.3: put(c, logo_plate(), W / 2, 760, anchor=(0.5, 0.5), alpha=clamp(prog(t, l2 + 0.3, 0.5)))
    if t >= l2 + 0.6: put(c, gold_text('@GennoorTech', 44, 'sansb'), W / 2, 920, anchor=(0.5, 0.5), alpha=clamp(prog(t, l2 + 0.6, 0.5)))
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8, 's9': scene9}


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        if nxt is None or T < START[nxt]:
            tl = T - START[s]
            im = RENDER[s](min(tl, sdur(s)))
            end = START[s] + sdur(s)
            if nxt and T >= end - FAN * 0.5:
                im = sunburst_wipe(im, eio(clamp((T - (end - FAN * 0.5)) / (FAN * 0.5))))
            if i > 0 and tl < FAN * 0.5:
                im = sunburst_wipe(im, 1 - eio(tl / (FAN * 0.5)))
            break
    fin = clamp(T / 0.8); fout = clamp((TOTAL - T) / 1.2)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), BLACK), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]): e(s, sdur(s) - FAN * 0.5, 'fan', 0)
    s = 's1'
    e(s, 0.4, 'shimmer', 0); e(s, cue(s, 2) - 0.3, 'clatter', 0)
    for w in ['chatbot', 'proof']: e(s, cue(s, 2, w) - 0.2, 'shimmer', 0)
    e(s, cue(s, 3, 'stalled') - 0.3, 'low', 0)
    s = 's2'
    e(s, cue(s, 1, 'Strategy') - 0.4, 'brass', 0)
    for w, _ in AUD: e(s, cue(s, 1, w) - 0.25, 'shimmer', 0)
    for i, (w, _, _) in enumerate(FOUR): e(s, cue(s, 2, w) - 0.4, 'piece', -0.6 + 0.4 * i)
    s = 's3'
    e(s, cue(s, 1, 'patterns') - 0.3, 'brass', 0); e(s, cue(s, 1, 'rule') - 0.3, 'piece', -0.4)
    for w in ['pattern', 'math']: e(s, cue(s, 2, w) - 0.3, 'shimmer', 0.4)
    for st in STEPS: e(s, cue(s, 3, st.lower()) - 0.3, 'step', 0)
    s = 's4'
    e(s, cue(s, 1, 'fund') - 0.3, 'brass', 0)
    for w in ['seventy', 'twenty', 'ten']: e(s, cue(s, 2, w) - 0.3, 'coins', 0)
    e(s, cue(s, 2, 'hold') - 0.3, 'coins', 0.5)
    for w in ['buy', 'build', 'partner']: e(s, cue(s, 3, w) - 0.3, 'piece', 0)
    s = 's5'
    e(s, cue(s, 1, 'hub') - 0.5, 'piece', 0); e(s, cue(s, 2) - 0.2, 'brass', 0)
    for i, (w, _, _) in enumerate(ROLES): e(s, cue(s, 2, w) - 0.35, 'piece', -0.7 + 0.35 * i)
    s = 's6'
    for i, (w, _, _) in enumerate(PILLARS): e(s, cue(s, 1, w) - 0.3, 'step', -0.6 + 0.4 * i)
    e(s, cue(s, 2) - 0.2, 'piece', -0.5); e(s, cue(s, 2, 'never') - 0.3, 'line', 0)
    s = 's7'
    for w, _ in WEEK: e(s, cue(s, 1, w) - 0.3, 'shimmer', 0.4)
    e(s, cue(s, 2) - 0.1, 'paper', 0)
    for w, _ in PAGE: e(s, cue(s, 2, w) - 0.3, 'tick', -0.3)
    s = 's8'
    e(s, max(0.2, cue(s, 1, 'page') - 0.8), 'paper', 0); e(s, cue(s, 1, 'quiz') - 0.3, 'shimmer', 0.4)
    s = 's9'
    e(s, cue(s, 1, 'strategy') - 0.8, 'clatter', 0); e(s, cue(s, 1, 'strategy') + 0.4, 'brass', 0)
    e(s, cue(s, 2, 'Subscribe') + 0.1, 'click', -0.3); e(s, cue(s, 2, 'playlist') - 0.6, 'shimmer', 0.3)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'c02-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'end': START['s9'] + cue('s9', 2) - 0.4, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/dstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/dstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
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
