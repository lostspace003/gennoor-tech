"""The illustrated Generative AI for Engineers course video: a 16-bit video game in seven levels.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']
PRE = {s: 0.5 for s in SCENES}; PRE['s1'] = 0.9
EXTRA = {s: 0.6 for s in SCENES}; EXTRA['s6'] = 1.6; EXTRA['s9'] = 11.0
TRANS = 0.45                       # the mosaic between scenes (out, then in)
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'genai-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += TRANS
TOTAL = t
FLOOR = 968


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def lend(s, li): return cue(s, li, at='end')


def G(s, tl): return START[s] + tl            # scene time -> film time


# ---------------------------------------------------------------- the HUD: level, seven item slots, experience
ITEMS = ['it_prompt', 'it_eval', 'it_tools', 'it_graph', 'team', 'it_book', 'it_shield']
NAMES = ['PROMPTS', 'EVALUATION', 'TOOLS', 'LANGGRAPH', 'MULTI-AGENT', 'RAG', 'GUARDRAILS + AUDIT']
GOT = {}                                         # item -> (film time it lands in its slot, where it flew from)


def got_at():
    GOT[0] = (G('s3', cue('s3', 1, 'exactly') + 0.9), (960, 420))
    GOT[1] = (G('s3', cue('s3', 2, 'stop') + 0.7), (900, 480))
    GOT[2] = (G('s4', cue('s4', 1, 'talk') + 0.4), (1080, 560))
    GOT[3] = (G('s4', cue('s4', 2, 'workflow') + 0.6), (1200, 560))
    GOT[4] = (G('s5', cue('s5', 2, 'out') + 0.5), (960, 560))
    GOT[5] = (G('s6', cue('s6', 1, 'source') + 0.6), (1050, 520))
    GOT[6] = (G('s6', cue('s6', 2, 'took') + 0.7), (760, 640))


got_at()
SLOT0, SLOTW = 600, 108


def team_icon(h):
    k = ('teamicon', h)
    if k not in _cache:
        a, b, c = sprite('bot_scout', h), sprite('bot', h), sprite('bot_review', h)
        im = Image.new('RGBA', (a.width + b.width + c.width, h), (0, 0, 0, 0))
        im.alpha_composite(a, (0, 0)); im.alpha_composite(c, (a.width + b.width, 0)); im.alpha_composite(b, (a.width, 0))
        f = h / im.width * 1.0 if im.width > h * 1.2 else 1
        _cache[k] = im.resize((max(P, snap(im.width * min(1, h * 1.25 / im.width))), max(P, snap(im.height * min(1, h * 1.25 / im.width)))), Image.NEAREST)
    return _cache[k]


def icon(i, h):
    return team_icon(h) if ITEMS[i] == 'team' else sprite(ITEMS[i], h)


def hud(c, T, level):
    c.alpha_composite(panel(W - 48, 120, NAVY, WHITE, TEAL), (24, 18))
    put(c, ptext('LEVEL', 4, CREAM), 60, 78, anchor=(0, 0.5))
    put(c, ptext(str(level), 6, AMBER), 300, 78, anchor=(0, 0.5))
    for i in range(7):
        x = SLOT0 + i * SLOTW
        c.alpha_composite(panel(90, 90, DEEP, GREY, NAVY), (snap(x - 45), 30))
        when, src = GOT[i]
        if T >= when:
            put(c, icon(i, 66), x, 76, anchor=(0.5, 0.5))
            stars_burst(c, x, 76, T, when, 0.5)
        elif T >= when - 0.55:          # flying in from where it was won
            q = eio(prog(T, when - 0.55, 0.55))
            x0, y0 = src
            put(c, icon(i, int(lerp(120, 66, q))), lerp(x0, x, q), lerp(y0, 76, q) - 160 * math.sin(math.pi * q), anchor=(0.5, 0.5))
    # experience bar
    done = sum(1 for i in range(7) if T >= GOT[i][0])
    put(c, ptext('XP', 3, CREAM), 1420, 58, anchor=(0, 0))
    c.alpha_composite(panel(400, 48, DEEP, GREY, NAVY), (1490, 52))
    fill = int(376 * done / 7)
    if fill:
        ImageDraw.Draw(c).rectangle((1502, 64, 1502 + snap(fill) - 1, 87), fill=LIME + (255,))


def level_card(c, t, t0, n, name, dur=1.5):
    """LEVEL n and its name across the screen, then gone."""
    if t < t0 or t > t0 + dur: return
    p = prog(t, t0, dur)
    y = 520
    band = Image.new('RGBA', (W, 300), DEEP + (225,))
    put(c, band, W / 2, y, anchor=(0.5, 0.5))
    ImageDraw.Draw(c).rectangle((0, snap(y - 150), W, snap(y - 150) + P - 1), fill=AMBER + (255,))
    ImageDraw.Draw(c).rectangle((0, snap(y + 144), W, snap(y + 144) + P - 1), fill=AMBER + (255,))
    a = ptext(n, 6, AMBER); b = ptext(name, 9 if len(name) < 14 else 7, WHITE)
    dx = 0 if p < 0.85 else (p - 0.85) / 0.15 * -2200
    ax = W / 2 + (1 - eoc(prog(t, t0, 0.25))) * 1400 + dx
    put(c, a, ax, y - 50, anchor=(0.5, 0.5))
    put(c, b, W / 2 - (1 - eoc(prog(t, t0 + 0.08, 0.25))) * 1400 + dx, y + 50, anchor=(0.5, 0.5))


def dialog(c, text, t, t0, t1=None, y=H - 150, col=WHITE, k=5, width=1500, kind='start'):
    if t < t0 or (t1 and t > t1): return
    s = typed(text, t, t0, 30)
    im = panel(width, 170, NAVY, WHITE, SKY).copy()
    im.alpha_composite(ptext(s, k, col, kind), (48, 54) if kind == 'start' else (48, 30))
    if len(s) == len(text) and blink(t, 2.5):
        ImageDraw.Draw(im).polygon([(width - 72, 118), (width - 42, 118), (width - 57, 136)], fill=AMBER)
    put(c, im, W / 2, y, anchor=(0.5, 0.5))


def tagx(text, col=WHITE, k=4, fill=NAVY, edge=WHITE, inner=SKY):
    return boxed([(text, col)], k, fill=fill, edge=edge, inner=inner, pad=(24, 20))


def hop(t, t0, h=180, dur=0.6):
    if t < t0 or t > t0 + dur: return 0
    q = (t - t0) / dur; return -h * 4 * q * (1 - q)


def bob(t, f=2.0, a=P): return a if math.floor(t * f) % 2 else 0


def runner(c, t, x, y=FLOOR, h=380, name='hero_run'):
    im = sprite(name, h)
    shadow(c, x, y, im.width * 0.7)
    put(c, im, x, y - bob(t, 8))


def floaty(c, name, x, y, h, t, ph=0.0, flip=False, alpha=1.0):
    im = sprite(name, h, flip)
    dy = snap(wob(step(t, 8), 12, 0.6, ph))
    put(c, im, x, y + dy, alpha=alpha)
    return im


# =========================================================================================
def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_night', 0.2 + 0.25 * eio(t / sdur(s)), 0.5, 1.08)
    # the clock
    clk = '03:00' if blink(t, 1) else '03 00'
    put(c, boxed([(clk + ' AM', RED)], 5, pad=(26, 22)), W - 60, 60, anchor=(1, 0))
    l2, l3 = cue(s, 2), cue(s, 3)
    tp = cue(s, 1, 'pager')
    shake = (P if math.floor(t * 20) % 2 else -P) if tp <= t <= tp + 2.2 else 0
    hero = sprite('hero_tired', 430)
    shadow(c, 600, FLOOR, hero.width * 0.7); put(c, hero, 600 + shake, FLOOR - bob(t, 1.2))
    if t >= tp - 0.1:
        pg = sprite('pager', 150)
        put(c, pg, 860 + shake, 420, anchor=(0.5, 0.5))
        if t < l2 and blink(t, 3):
            put(c, ptext('BEEP!', 5, AMBER), 860, 300, anchor=(0.5, 0.5))
    # the runbooks fall in and land
    tr = cue(s, 1, 'pile') - 0.3
    if t >= tr:
        q = prog(t, tr, 0.45)
        y = lerp(-400, FLOOR, q * q) + hop(t, tr + 0.45, 40, 0.3)
        rb = sprite('runbooks', 500)
        if q >= 1: shadow(c, 1300, FLOOR, rb.width * 0.8)
        put(c, rb, 1300, y)
        pop(c, tagx('RUNBOOKS', AMBER), 1300, FLOOR - 560, t, tr + 0.5)
    # the assistant that could be: a dim outline
    ta = cue(s, 2, 'assistant') - 0.2
    if t >= ta and t < l3 + 1.5:
        al = 0.45 * clamp(prog(t, ta, 0.4)) * (1 - prog(t, l3 + 1.0, 0.5))
        b = sprite('bot', 220)
        dim = Image.eval(b.convert('RGB'), lambda v: v // 3).convert('RGBA'); dim.putalpha(b.getchannel('A'))
        put(c, dim, 1000, 520 + snap(wob(step(t, 8), 10, 0.5)), alpha=al / 0.45 * 0.6)
        if blink(t, 1.5): put(c, ptext('?', 6, AMBER), 1000, 330, anchor=(0.5, 0.5), alpha=al / 0.45)
    # scattered notebooks
    tn = cue(s, 2, 'scattered') - 0.2
    for i, (x, y, h, d) in enumerate([(880, 1030, 170, 0.0), (1530, 1040, 190, 0.18), (1720, 1000, 150, 0.32), (300, 1040, 160, 0.46)]):
        t0 = tn + d
        if t < t0: continue
        q = prog(t, t0, 0.5)
        sx = lerp(W / 2, x, eoc(q)); sy = lerp(-200, y, eoc(q)) + hop(t, t0, 260, 0.5) * 0
        put(c, sprite('notebooks', h, flip=i % 2 == 1), sx, sy)
    tp1, td1 = cue(s, 2, 'prompt'), cue(s, 2, 'demo')
    dialog(c, 'A PROMPT HERE...', t, tp1 - 0.1, td1 - 0.2)
    dialog(c, 'A DEMO THERE...', t, td1 - 0.1, l3 - 0.1)
    # seven empty slots: the pieces that never fit
    if t >= l3 - 0.1:
        dark = Image.new('RGBA', (W, H), DEEP + (int(150 * prog(t, l3 - 0.1, 0.4)),)); c.alpha_composite(dark)
        for i in range(7):
            x = 960 + (i - 3) * 190
            y = 470 + (snap(wob(t, 14, 0.7, i)) if i % 2 else -snap(wob(t, 14, 0.7, i)))
            pop(c, panel(150, 150, DEEP, GREY, NAVY), x, y, t, l3 + 0.12 * i)
            if t >= l3 + 0.12 * i + 0.2: put(c, ptext('?', 6, GREY), x, y, anchor=(0.5, 0.5))
        pop(c, ptext('HOW DO THE PIECES FIT?', 5, AMBER), W / 2, 700, t, cue(s, 3, 'pieces') - 0.1)
    return c


# =========================================================================================
MAP = [(250, 760), (500, 660), (750, 760), (1000, 660), (1250, 760), (1500, 660), (1720, 740)]


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_title', 0.15 + 0.5 * eio(t / sdur(s)), 0.6, 1.25)
    l2, l3, l4 = cue(s, 2), cue(s, 3), cue(s, 4)
    # title screen
    if t < l3 + 0.3:
        up = eio(prog(t, l3 - 0.2, 0.5)) * -700
        tt = cue(s, 2, 'Generative') - 0.3
        if t >= tt:
            q = eoc(prog(t, tt, 0.6))
            put(c, ptext('GENERATIVE AI', 11, AMBER, shadow_col=MAGENTA), W / 2, lerp(-200, 210, q) + up, anchor=(0.5, 0.5))
            put(c, ptext('FOR ENGINEERS', 11, WHITE, shadow_col=MAGENTA), W / 2, lerp(-100, 330, q) + up, anchor=(0.5, 0.5))
        pop(c, ptext('FROM PROMPTS TO AI AGENTS', 5, LIME), W / 2, 440 + up, t, cue(s, 2, 'first') - 0.1)
        pop(c, tagx('BUILT IN PYTHON', CREAM, 4), W / 2, 545 + up, t, cue(s, 2, 'Python') - 0.1)
        if t < l2 + 0.5 or blink(t, 1.6):
            if t < l3 - 0.2: put(c, ptext('PRESS START', 6, WHITE), W / 2, 830 if t > l2 else 540, anchor=(0.5, 0.5))
        if t < l2:
            put(c, ptext('1 PLAYER', 4, CREAM), W / 2, 640, anchor=(0.5, 0.5))
            if blink(t, 2): put(c, ptext('>', 4, AMBER), W / 2 - 130, 640, anchor=(0.5, 0.5))
    # the quest
    if l3 - 0.3 <= t < l4 + 0.2:
        hx = lerp(-200, 420, eoc(prog(t, l3 - 0.3, 1.2)))
        runner(c, t, hx, FLOOR, 360, 'hero_run' if t < l3 + 0.9 else 'hero')
        floaty(c, 'bot', hx + 230, 640, 170, t)
        rows = [('QUEST:', AMBER), ('BUILD AN ON-CALL ASSISTANT', WHITE)]
        q = boxed(rows, 4, pad=(34, 30), width=1080)
        if t < l4 - 0.1: put(c, q, 1340, 300, anchor=(0.5, 0.5))
        for i, (w, txt) in enumerate([('reads', 'READS THE RUNBOOKS'), ('answers', 'ANSWERS WITH ITS SOURCES'), ('checked', 'CHECKED BY A REVIEWER'), ('guardrails', 'AND GUARDRAILS')]):
            t0 = cue(s, 3, w) - 0.1
            if t >= t0 and t < l4 - 0.05:
                y = 470 + i * 100
                put(c, panel(60, 60, DEEP, WHITE, GREY), 860, y, anchor=(0, 0.5))
                if t >= t0 + 0.4: ImageDraw.Draw(c).rectangle((872, y - 18, 907, y + 17), fill=LIME)
                put(c, ptext(txt, 4, WHITE), 950, y, anchor=(0, 0.5))
    # the world map: seven levels
    if t >= l4 - 0.1:
        c.alpha_composite(Image.new('RGBA', (W, H), DEEP + (int(170 * prog(t, l4 - 0.1, 0.3)),)))
        put(c, ptext('7 LEVELS', 8, AMBER), W / 2, 260, anchor=(0.5, 0.5))
        d = ImageDraw.Draw(c)
        t7 = cue(s, 4, 'Seven')
        for i in range(6):
            if t >= t7 + 0.18 * (i + 1):
                (x0, y0), (x1, y1) = MAP[i], MAP[i + 1]
                for j in range(8):
                    q = (j + 0.5) / 8
                    xx, yy = snap(lerp(x0, x1, q)), snap(lerp(y0, y1, q))
                    d.rectangle((xx, yy, xx + P * 2 - 1, yy + P * 2 - 1), fill=CREAM)
        for i, (x, y) in enumerate(MAP):
            t0 = t7 + 0.18 * i
            pop(c, panel(108, 108, AMBER if i < 6 else RED, WHITE, DEEP), x, y, t, t0)
            if t >= t0 + 0.15:
                put(c, ptext(str(i + 1), 6, DEEP, outline=None), x, y, anchor=(0.5, 0.5))
                lab = NAMES[i].replace('GUARDRAILS + AUDIT', 'GUARDRAILS')
                put(c, ptext(lab, 3, CREAM), x, y + (100 if y > 700 else -100), anchor=(0.5, 0.5))
        pop(c, ptext("LET'S PLAY!", 9, LIME, shadow_col=MAGENTA), W / 2, 470, t, cue(s, 4, 'play') - 0.1)
    return c


# =========================================================================================
def qblock(c, x, y, t, hit):
    """A floating item bubble: a ring of light the hero jumps into (it bursts when touched)."""
    if hit is not None and t >= hit: return
    g = 26; im = Image.new('RGBA', (g, g), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((0, 0, g - 1, g - 1), outline=DEEP, width=1); d.ellipse((1, 1, g - 2, g - 2), outline=WHITE if int(t * 6) % 2 else LIME, width=2)
    d.ellipse((5, 5, 8, 8), fill=WHITE)
    yy = y + snap(wob(step(t, 8), 12, 0.6))
    put(c, sprite('it_prompt', 110), x, yy, anchor=(0.5, 0.5))
    put(c, blocky(im, P), x, yy, anchor=(0.5, 0.5))


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    l2 = cue(s, 2)
    bg(c, 'bg_plains', step(0.05 + 0.9 * t / sdur(s), 12), 0.75, 1.3)
    T = G(s, t)
    # level 1: a prompt from a ? block
    th = cue(s, 1, 'exactly') - 0.45
    if t < l2 - 0.3:
        qblock(c, 980, 470, t, th + 0.3)
        if t >= th + 0.3 and T < GOT[0][0] - 0.55:
            put(c, sprite('it_prompt', 120), 980, 470 - lerp(0, 60, eoc(prog(t, th + 0.3, 0.3))), anchor=(0.5, 0.5))
            sparks(c, 980, 400, t, th + 0.3, 10, AMBER, 160, seed=1)
        hx = 760
        if th <= t < th + 0.6:
            put(c, sprite('hero_cheer', 380), hx + 160, FLOOR + hop(t, th, 330, 0.6))
        else:
            runner(c, t, hx if t < th else hx + 160)
        floaty(c, 'bot', 480, 680, 160, t)
        dialog(c, 'ASK FOR EXACTLY WHAT YOU NEED', t, cue(s, 1, 'how') - 0.1, l2 - 0.3)
    else:
        # level 2: the answer that only sounds right
        tg = l2 + 1.2
        tk = cue(s, 2, 'stop') - 0.1
        runner(c, t, 520, FLOOR, 380, 'hero')
        if t < tk + 0.1:
            gx = lerp(2100, 1360, eoc(prog(t, tg, 0.6)))
            put(c, sprite('ghost', 300, flip=True), gx, 640 + snap(wob(step(t, 8), 18, 0.5)), anchor=(0.5, 0.5))
            if t >= cue(s, 2, 'answer') - 0.1:
                pop(c, tagx('SOUNDS RIGHT...', CREAM), gx, 400, t, cue(s, 2, 'answer') - 0.1)
        sparks(c, 1360, 640, t, tk + 0.1, 18, MAGENTA, 260, 0.9, seed=4)
        sparks(c, 1360, 640, t, tk + 0.15, 12, WHITE, 200, 0.8, seed=5)
        tm = cue(s, 2, 'measure') - 0.2
        if t >= tm and T < GOT[1][0] - 0.55:
            put(c, sprite('it_eval', 200), 900, 480 + snap(wob(step(t, 8), 10, 0.6)), anchor=(0.5, 0.5))
            if cue(s, 2, 'good') - 0.2 <= t < tk + 0.1:
                d = ImageDraw.Draw(c)
                for j in range(0, 400, P * 3):
                    if (j // (P * 3) + int(t * 16)) % 2: d.rectangle((1000 + j, snap(560 + j * 0.2), 1000 + j + P * 2, snap(560 + j * 0.2) + P), fill=LIME + (255,))
        if cue(s, 2, 'only') - 0.1 <= t < tk + 0.1:
            pop(c, tagx("...BUT IT'S WRONG", RED), 1360, 870, t, cue(s, 2, 'only') - 0.1)
        dialog(c, 'MEASURE IF AN ANSWER IS ANY GOOD', t, cue(s, 2, 'measure') - 0.2, None)
    hud(c, T, 1 if t < l2 - 0.3 else 2)
    level_card(c, t, cue(s, 1) - 0.35, 'LEVEL 1', 'PROMPTS', 1.6)
    level_card(c, t, l2 - 0.3, 'LEVEL 2', 'EVALUATION', 1.6)
    return c


# =========================================================================================
NODES = [(760, 560), (980, 470), (980, 650), (1200, 560), (1420, 560)]
EDGES = [(0, 1), (0, 2), (1, 3), (2, 3), (3, 4)]
PATH = [0, 1, 3, 4]


def node_im(col, lab):
    k = ('node', col, lab)
    if k not in _cache:
        g = 24; im = Image.new('RGBA', (g, g), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        d.ellipse((0, 0, g - 1, g - 1), fill=DEEP); d.ellipse((2, 2, g - 3, g - 3), fill=col)
        big = blocky(im, P); big.alpha_composite(ptext(lab, 4, DEEP, outline=None), ((big.width - ptext(lab, 4, DEEP, outline=None).width) // 2, (big.height - ptext(lab, 4, DEEP, outline=None).height) // 2 + 2))
        _cache[k] = big
    return _cache[k]


def dotted(d, a, b, on=True, col=CREAM, ph=0):
    (x0, y0), (x1, y1) = a, b
    n = int(math.hypot(x1 - x0, y1 - y0) / (P * 4))
    for j in range(n):
        if (j + ph) % 2: continue
        q = j / max(1, n)
        xx, yy = snap(lerp(x0, x1, q)), snap(lerp(y0, y1, q))
        d.rectangle((xx, yy, xx + P * 2 - 1, yy + P * 2 - 1), fill=col)


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    l2 = cue(s, 2)
    bg(c, 'bg_workshop', 0.3 + 0.4 * eio(t / sdur(s)), 0.7, 1.15)
    T = G(s, t)
    runner(c, t, 420, FLOOR, 380, 'hero')
    if t < l2 - 0.3:
        tt = cue(s, 1, 'tools') - 0.2
        if t >= tt and T < GOT[2][0] - 0.55:
            rise = eoc(prog(t, tt, 0.5))
            put(c, sprite('bot_tools', 380), 1080, lerp(1300, 880, rise) + snap(wob(step(t, 8), 10, 0.6)))
            sparks(c, 1080, 640, t, tt + 0.4, 14, AMBER, 220, seed=7)
        elif T >= GOT[2][0] - 0.55:
            floaty(c, 'bot', 1080, 760, 200, t)
        pop(c, tagx('DO MORE THAN TALK', LIME), 1080, 330, t, cue(s, 1, 'more') - 0.1)
    else:
        floaty(c, 'bot', 700, 520, 150, t)
        c.alpha_composite(panel(1100, 520, DEEP, WHITE, TEAL), (snap(1090 - 550), snap(560 - 250)))
        d = ImageDraw.Draw(c)
        tg = cue(s, 2, 'graph') - 0.2
        for i, (a, b) in enumerate(EDGES):
            if t >= tg + 0.15 * i: dotted(d, NODES[a], NODES[b], col=CREAM)
        for i, (x, y) in enumerate(NODES):
            lab = 'S' if i == 0 else ('E' if i == 4 else str(i))
            pop(c, node_im(LIME if i in (0, 4) else AMBER, lab), x, y, t, tg + 0.12 * i)
        put(c, ptext('START', 3, CREAM), NODES[0][0], NODES[0][1] + 110, anchor=(0.5, 0.5), alpha=1 if t >= tg else 0)
        put(c, ptext('END', 3, CREAM), NODES[4][0], NODES[4][1] + 110, anchor=(0.5, 0.5), alpha=1 if t >= tg + 0.5 else 0)
        # the assistant walks the graph, one step after another
        tw = cue(s, 2, 'follows') - 0.2
        if t >= tw:
            q = clamp((t - tw) / 2.4) * (len(PATH) - 1)
            i = min(len(PATH) - 2, int(q)); f = eio(q - i)
            (x0, y0), (x1, y1) = NODES[PATH[i]], NODES[PATH[i + 1]]
            put(c, sprite('bot', 90), lerp(x0, x1, f), lerp(y0, y1, f) - 60, anchor=(0.5, 0.5))
            for j in range(min(i + 1, len(PATH) - 1)):
                if j < i or f > 0.99: dotted(d, NODES[PATH[j]], NODES[PATH[j + 1]], col=LIME)
        # versus making it up as it goes: a wandering path, crossed out
        tm = cue(s, 2, 'making') - 0.2
        if tm <= t < tm + 2.2:
            pts = [(820, 380), (900, 420), (860, 470), (960, 430), (1010, 380), (1090, 450), (1040, 500), (1150, 470)]
            for a, b in zip(pts, pts[1:]): dotted(d, (a[0] + 200, a[1] + 320), (b[0] + 200, b[1] + 320), col=RED)
            if t >= tm + 0.5:
                put(c, ptext('X', 10, RED), 1210, 760, anchor=(0.5, 0.5))
        put(c, ptext('A GRAPH OF STEPS', 4, AMBER), 1090, 350, anchor=(0.5, 0.5), alpha=1 if t >= tg else 0)
    hud(c, T, 3 if t < l2 - 0.3 else 4)
    level_card(c, t, cue(s, 1) - 0.35, 'LEVEL 3', 'TOOLS', 1.5)
    level_card(c, t, l2 - 0.3, 'LEVEL 4', 'LANGGRAPH', 1.5)
    return c


# =========================================================================================
def packet(c, x, y, col=AMBER):
    g = 12; im = Image.new('RGBA', (g, 9), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, g - 1, 8), fill=DEEP); d.rectangle((1, 1, g - 2, 7), fill=CREAM); d.line((1, 1, g // 2, 5, g - 2, 1), fill=col)
    put(c, blocky(im, P), x, y, anchor=(0.5, 0.5))


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_city', 0.3 + 0.4 * eio(t / sdur(s)), 0.6, 1.15)
    T = G(s, t)
    l2 = cue(s, 2)
    runner(c, t, 260, FLOOR, 340, 'hero')
    tt = cue(s, 1, 'team') - 0.2
    spread = eoc(prog(t, tt, 0.6))
    xs = [lerp(960, 560, spread), 960, lerp(960, 1380, spread)]
    names = ['bot_scout', 'bot', 'bot_review']
    tags = ['AGENT', 'AGENT', 'REVIEWER']
    for i in (0, 2, 1):
        if i != 1 and t < tt: continue
        if T >= GOT[4][0] - 0.55: break
        floaty(c, names[i], xs[i], 640, 230 if i != 1 else 250, t, ph=i)
        if t >= cue(s, 2, 'own') - 0.1 or (i == 1 and t >= cue(s, 1, 'one') - 0.1 and t < tt):
            pop(c, tagx(tags[i] if t >= tt else 'ONE AGENT', LIME if i == 2 else CREAM, 3), xs[i], 330, t, (cue(s, 2, 'own') - 0.1 + 0.15 * i) if t >= tt else cue(s, 1, 'one') - 0.1)
    if t >= tt and t < l2 - 0.2:
        pop(c, ptext('A TEAM!', 8, AMBER, shadow_col=MAGENTA), W / 2, 300, t, tt + 0.2)
    # the work passes along, then the reviewer checks it
    tp = cue(s, 2, 'pass') - 0.1
    if t >= tp and T < GOT[4][0] - 0.55:
        seg = [(xs[0], 560), (xs[1], 560), (xs[2], 560)]
        q = clamp((t - tp) / 1.6) * 2
        i = min(1, int(q)); f = eio(q - i)
        x = lerp(seg[i][0], seg[i + 1][0], f); y = lerp(seg[i][1], seg[i + 1][1], f) - 120 * math.sin(math.pi * f)
        tc = cue(s, 2, 'checks') - 0.1
        to = cue(s, 2, 'out') - 0.1
        if t >= to: x += eio(prog(t, to, 0.5)) * 700
        packet(c, x, y)
        if t >= tc:
            pop(c, tagx('CHECKED', LIME, 4), xs[2], 860, t, tc)
    hud(c, T, 5)
    level_card(c, t, cue(s, 1) - 0.35, 'LEVEL 5', 'MULTI-AGENT', 1.5)
    return c


# =========================================================================================
def flames(c, x0, y0, x_stop, t, t0, t1):
    if t < t0 or t > t1: return
    d = ImageDraw.Draw(c); r = np.random.default_rng(int(t * 30))
    for i in range(46):
        age = ((t - t0) * 1.6 + i / 46) % 1
        x = x0 - age * (x0 - x_stop) * 1.15
        if x < x_stop: continue
        y = y0 + r.uniform(-1, 1) * 70 * age + wob(t, 20, 3, i)
        sz = P * int(lerp(5, 2, age))
        col = [WHITE, AMBER, (250, 120, 40), RED][min(3, int(age * 4))]
        d.rectangle((snap(x), snap(y), snap(x) + sz - 1, snap(y) + sz - 1), fill=col)


def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    T = G(s, t)
    l2 = cue(s, 2)
    sw = l2 - 0.45                           # the world changes, with a mosaic
    if t < sw:
        bg(c, 'bg_library', 0.3 + 0.4 * eio(t / sw), 0.6, 1.15)
        runner(c, t, 420, FLOOR, 380, 'hero')
        rb = sprite('runbooks', 440)
        shadow(c, 1560, FLOOR, rb.width * 0.8); put(c, rb, 1560, FLOOR)
        put(c, ptext('YOUR RUNBOOKS', 3, AMBER), 1560, FLOOR - 480, anchor=(0.5, 0.5))
        if T < GOT[5][0] - 0.55:
            floaty(c, 'bot_read', 1030, 720, 330, t)
        td = cue(s, 1, 'documents') - 0.2
        d = ImageDraw.Draw(c)
        for j in range(6):
            t0 = td + 0.22 * j
            if t0 <= t < t0 + 0.8:
                q = eio((t - t0) / 0.8)
                x = lerp(1500, 1080, q); y = lerp(620, 600, q) - 140 * math.sin(math.pi * q)
                d.rectangle((snap(x), snap(y), snap(x) + 7 * P, snap(y) + 9 * P), fill=CREAM, outline=DEEP, width=P)
        if t >= cue(s, 1, 'answers') - 0.2:
            im = boxed([('ANSWER', WHITE), ('SOURCE: RUNBOOK', LIME if t >= cue(s, 1, 'source') - 0.1 else GREY)], 4, pad=(30, 26), width=640)
            pop(c, im, 1040, 300, t, cue(s, 1, 'answers') - 0.2)
        hud(c, T, 6)
        level_card(c, t, cue(s, 1) - 0.35, 'LEVEL 6', 'RAG', 1.5)
        if t > sw - 0.4:
            return mosaic(c, 1 + 60 * prog(t, sw - 0.4, 0.4))
        return c
    tl = t - sw
    bg(c, 'bg_castle', 0.3 + 0.3 * eio(tl / (sdur(s) - sw)), 0.65, 1.12)
    tg, ta, tk = cue(s, 2, 'guardrails') - 0.2, cue(s, 2, 'audit') - 0.2, cue(s, 2, 'took') - 0.1
    runner(c, t, 470, FLOOR, 380, 'hero')
    dead = t >= tk + 0.2
    if not dead:
        dr = sprite('dragon', 560, flip=False)
        flash = tk - 0.1 <= t < tk + 0.2 and blink(t, 12)
        if not flash:
            shadow(c, 1480, FLOOR, dr.width * 0.6)
            put(c, dr, 1480, FLOOR + snap(wob(step(t, 6), 8, 0.4)))
    sparks(c, 1480, 700, t, tk + 0.1, 24, MAGENTA, 360, 1.0, seed=11)
    sparks(c, 1480, 700, t, tk + 0.2, 16, AMBER, 280, 0.9, seed=12)
    flames(c, 1270, 610, 800, t, tg - 0.1, ta - 0.2)
    if t >= tg - 0.1 and T < GOT[6][0] - 0.55:
        put(c, sprite('it_shield', 230), 760, 650 + snap(wob(step(t, 8), 6, 0.5)), anchor=(0.5, 0.5))
        pop(c, tagx('GUARDRAILS', LIME, 4), 760, 440, t, tg)
    # the audit trail, one step at a time
    if t >= ta:
        rows = [('AUDIT TRAIL', AMBER)] + [(f'STEP {i + 1}  OK', LIME) for i in range(4) if t >= ta + 0.35 + 0.3 * i]
        im = boxed(rows, 3, pad=(26, 22), gap=12, width=420)
        put(c, im, 1540, 220, anchor=(0.5, 0))
    if dead:
        pop(c, ptext('LEVEL CLEAR!', 10, AMBER, shadow_col=MAGENTA), W / 2, 560, t, tk + 0.4)
    hud(c, T, 7)
    if tl < 0.4: c = mosaic(c, 1 + 60 * (1 - tl / 0.4))
    level_card(c, t, l2 - 0.1, 'FINAL LEVEL', 'GUARDRAILS + AUDIT', 1.7)
    return c


# =========================================================================================
def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_dojo', 0.4 + 0.2 * eio(t / sdur(s)), 0.6, 1.12)
    l2 = cue(s, 2)
    if t < l2 - 0.2:
        mon = sprite('monitor', 520)
        put(c, mon, 1300, FLOOR - 40)
        ts = cue(s, 1, 'line') - 0.3
        if t >= ts:
            k = int((t - ts) * 2.2) % 8
            hl = Image.new('RGBA', (int(mon.width * 0.62), 30), LIME + (90,))
            put(c, hl, 1300 - 10, FLOOR - 40 - mon.height * 0.78 + k * 36, anchor=(0.5, 0))
        hero = sprite('hero_type', 380)
        shadow(c, 560, FLOOR, hero.width * 0.7); put(c, hero, 560, FLOOR - bob(t, 3))
        pop(c, tagx('1. TRY IT FIRST', AMBER), 560, 330, t, cue(s, 1, 'try') - 0.1)
        pop(c, tagx('2. WATCH THE SOLUTION', LIME), 1300, 180, t, cue(s, 1, 'watch') - 0.1)
        pop(c, tagx('LINE BY LINE', CREAM, 3), 1300, 290, t, cue(s, 1, 'line') - 0.1)
        pop(c, tagx('REAL VS CODE RECORDINGS', WHITE, 3), W / 2, 980, t, cue(s, 1, 'VS') - 0.2)
    else:
        c.alpha_composite(Image.new('RGBA', (W, H), DEEP + (160,)))
        put(c, ptext("WHAT'S INSIDE", 7, AMBER, shadow_col=MAGENTA), W / 2, 170, anchor=(0.5, 0.5))
        rows = [('twelve', 12, 'MODULES'), ('sixteen', 16, 'HANDS-ON LABS'), ('thirty', 39, 'ACTIVITIES'), ('twenty', 24, 'CODING EXERCISES')]
        for i, (w, n, lab) in enumerate(rows):
            t0 = cue(s, 2, w) - 0.15
            if t < t0: continue
            y = 330 + i * 150
            put(c, panel(1240, 120, NAVY, WHITE, SKY), W / 2, y, anchor=(0.5, 0.5))
            v = int(round(n * eoc(prog(t, t0, 0.6))))
            put(c, ptext(f'{v:>2}', 8, AMBER), 520, y, anchor=(0, 0.5))
            put(c, ptext(lab, 5, WHITE), 760, y, anchor=(0, 0.5))
        pop(c, ptext('RUN THEM RIGHT IN THE BROWSER', 4, LIME), W / 2, 930, t, cue(s, 2, 'browser') - 0.2)
    return c


# =========================================================================================
PLAYERS = [('hero', 'STARTING OUT', 'IN GENAI', 'engineers'), ('hero_type', 'TEAMS MOVING', 'INTO AI', 'teams'), ('hero_run', 'SWITCHING', 'CAREERS', 'switching')]


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_title', 0.6 + 0.3 * eio(t / sdur(s)), 0.6, 1.25)
    l3 = cue(s, 3)
    if t < l3 - 0.2:
        ch = sprite('chest', 330)
        shadow(c, 420, FLOOR, ch.width * 0.8); put(c, ch, 420, FLOOR + hop(t, cue(s, 1, 'ready') - 0.1, 40, 0.35))
        sparks(c, 420, 720, t, cue(s, 2) - 0.2, 16, AMBER, 220, seed=21)
        put(c, ptext('READY FOR THE JOB', 6, AMBER, shadow_col=MAGENTA), 1180, 180, anchor=(0.5, 0.5), alpha=1 if t >= cue(s, 1, 'ready') - 0.1 else 0)
        items = [('Two', '2 FINAL SKILLS ASSESSMENTS'), ('interview', 'INTERVIEW QUESTIONS, EVERY MODULE'), ('career', 'A CAREER KIT')]
        for i, (w, txt) in enumerate(items):
            t0 = cue(s, 2, w) - 0.15
            if t < t0: continue
            q = eoc(prog(t, t0, 0.5))
            x = lerp(420, 1180, q); y = lerp(760, 330 + i * 140, q)
            put(c, boxed([(txt, WHITE)], 4, pad=(26, 22), width=1100), x, y, anchor=(0.5, 0.5))
        kit = [('roles', 'ROLES'), ('portfolio', 'PORTFOLIO'), ('resume', 'RESUME'), ('rounds', 'INTERVIEW ROUNDS'), ('thirty', '30-DAY PLAN')]
        for i, (w, txt) in enumerate(kit):
            t0 = cue(s, 2, w) - 0.1
            x = 790 + (i % 3) * 270 + (135 if i >= 3 else 0); y = 760 + (i // 3) * 110
            pop(c, tagx(txt, LIME, 3), x, y, t, t0)
    else:
        c.alpha_composite(Image.new('RGBA', (W, H), DEEP + (150,)))
        put(c, ptext('CHOOSE YOUR PLAYER', 7, AMBER, shadow_col=MAGENTA), W / 2, 170, anchor=(0.5, 0.5))
        sel = 0
        for i, (spn, a, b, w) in enumerate(PLAYERS):
            t0 = cue(s, 3, w) - 0.15
            if t >= t0: sel = i
            x = 480 + i * 480
            pop(c, panel(400, 620, NAVY, WHITE, SKY), x, 620, t, l3 - 0.1 + 0.12 * i)
            if t >= l3 + 0.15 * i:
                put(c, sprite(spn, 330), x, 740 - (bob(t, 4) if t >= t0 and sel == i else 0))
                put(c, ptext(a, 3, WHITE), x, 800, anchor=(0.5, 0.5)); put(c, ptext(b, 3, LIME), x, 850, anchor=(0.5, 0.5))
        t1 = cue(s, 3, PLAYERS[0][3]) - 0.15
        if t >= t1 and blink(t, 3):
            x = 480 + sel * 480
            put(c, ptext('v', 6, AMBER), x, 300, anchor=(0.5, 0.5))
    return c


# =========================================================================================
def end_card(c, t, t0):
    c.alpha_composite(Image.new('RGBA', (W, H), DEEP + (int(255 * prog(t, t0, 0.4)),)))
    if t < t0 + 0.2: return
    d = ImageDraw.Draw(c); r = np.random.default_rng(3)
    for i in range(70):
        x, y = snap(r.uniform(0, W)), snap(r.uniform(0, H))
        if (i + int(t * 3)) % 5: d.rectangle((x, y, x + P - 1, y + P - 1), fill=CREAM if i % 3 else TEAL)
    if blink(t, 1.2): put(c, ptext('CONTINUE?', 10, AMBER, shadow_col=MAGENTA), W / 2, 160, anchor=(0.5, 0.5))
    n = max(1, 9 - int((t - t0) / 1.2))
    put(c, ptext(str(n), 9, WHITE), W - 170, 160, anchor=(0.5, 0.5))
    tsub = cue('s9', 2, 'Subscribe')
    # subscribe button
    pressed = tsub + 0.1 <= t < tsub + 0.35
    bt = boxed([('SUBSCRIBE', WHITE)], 6, fill=RED, edge=WHITE, inner=(150, 20, 30), pad=(40, 34))
    pop(c, bt, 560, 470 + (P if pressed else 0), t, t0 + 0.4)
    if t >= tsub - 0.5:
        hx = lerp(820, 640, eoc(prog(t, tsub - 0.5, 0.5)))
        put(c, ptext('<', 7, CREAM), hx, 520, anchor=(0.5, 0.5))
    # the playlist
    pl = boxed([('PLAYLIST', AMBER), ('GENERATIVE AI', WHITE), ('FOR ENGINEERS', WHITE), ('COURSE SERIES', LIME)], 4, pad=(40, 34), gap=22, width=700, align='center')
    pop(c, pl, 1340, 500, t, cue('s9', 2, 'playlist') - 0.3)
    # the channel
    if t >= t0 + 0.6:
        lg = _logo()
        put(c, lg, W / 2, 900, anchor=(0.5, 0.5))
        put(c, ptext('@GennoorTech', 4, CREAM, kind='start'), W / 2, 1010, anchor=(0.5, 0.5))


def _logo():
    k = ('logo',)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * 120 / lg.height), 120), Image.LANCZOS)
        plate = panel(snap(lg.width + 90), 168, CREAM, WHITE, AMBER).copy()
        plate.alpha_composite(lg, ((plate.width - lg.width) // 2, (plate.height - lg.height) // 2))
        _cache[k] = plate
    return _cache[k]


def scene9(t):
    s = 's9'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_dawn', 0.4, 0.5, 1.08)
    l2 = cue(s, 2)
    hero = sprite('hero_cheer', 400)
    shadow(c, 620, FLOOR, hero.width * 0.6)
    put(c, hero, 620, FLOOR + hop(t, cue(s, 1, 'finds') - 0.1, 120, 0.6))
    floaty(c, 'bot_happy', 1080, 620, 230, t)
    sparks(c, 1080, 520, t, cue(s, 1, 'finds'), 16, AMBER, 220, seed=31)
    if t >= cue(s, 1, 'finds') - 0.2:
        im = boxed([('FOUND IT:', AMBER), ('THE RIGHT RUNBOOK', WHITE), ('SOURCE: SHOWN', LIME if t >= cue(s, 1, 'shows') - 0.1 else GREY)], 4, pad=(30, 26), width=760)
        pop(c, im, 1420, 280, t, cue(s, 1, 'finds') - 0.2)
    if t >= l2 - 0.4: end_card(c, t, l2 - 0.4)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8, 's9': scene9}


def frame(T):
    for i, s in enumerate(SCENES):
        end = START[s] + sdur(s)
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        if nxt is None or T < START[nxt]:
            tl = T - START[s]
            im = RENDER[s](min(tl, sdur(s)))
            if nxt and T >= end:           # breaking into blocks, then black
                q = prog(T, end, TRANS)
                im = mosaic(im, 1 + 80 * q)
                im = Image.blend(im.convert('RGB'), Image.new('RGB', (W, H), DEEP), eio(q)).convert('RGBA')
            elif i > 0 and tl < TRANS * 0.8:
                q = 1 - tl / (TRANS * 0.8)
                im = mosaic(im, 1 + 60 * q)
            break
    fin = clamp(T / 0.6); fout = clamp((TOTAL - T) / 1.0)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), DEEP), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]):
        e(s, sdur(s) - 0.02, 'warp', 0)
    s = 's1'
    for j in range(5): e(s, cue(s, 1, 'pager') + 0.33 * j, 'beep', -0.2)
    e(s, cue(s, 1, 'pile') + 0.15, 'thump', 0.3)
    e(s, cue(s, 2, 'assistant') - 0.2, 'blip', 0)
    for j in range(4): e(s, cue(s, 2, 'scattered') - 0.2 + 0.16 * j, 'drop', -0.4 + 0.3 * j)
    for w in ['prompt', 'demo']: e(s, cue(s, 2, w) - 0.1, 'text', 0)
    for j in range(7): e(s, cue(s, 3) + 0.12 * j, 'blip', -0.6 + 0.2 * j)
    s = 's2'
    e(s, cue(s, 2, 'Generative') - 0.3, 'powerup', 0); e(s, cue(s, 2, 'Python') - 0.1, 'select', 0)
    e(s, cue(s, 3) - 0.3, 'whoosh', -0.5)
    for w in ['reads', 'answers', 'checked', 'guardrails']: e(s, cue(s, 3, w) + 0.3, 'tick', 0.3)
    for j in range(7): e(s, cue(s, 4, 'Seven') + 0.18 * j, 'blip', -0.6 + 0.2 * j)
    e(s, cue(s, 4, 'play') - 0.1, 'fanfare', 0)
    s = 's3'
    e(s, cue(s, 1) - 0.35, 'level', 0); e(s, cue(s, 2) - 0.3, 'level', 0)
    th = cue(s, 1, 'exactly') - 0.45
    e(s, th, 'jump', 0); e(s, th + 0.3, 'coin', 0); e(s, cue(s, 1, 'exactly') + 0.6, 'powerup', 0)
    e(s, cue(s, 2) + 1.2, 'ghost', 0.4); e(s, cue(s, 2, 'good') - 0.2, 'scan', 0.2); e(s, cue(s, 2, 'only') - 0.1, 'buzz', 0.4)
    e(s, cue(s, 2, 'stop'), 'boom', 0.4); e(s, cue(s, 2, 'stop') + 0.4, 'powerup', 0)
    s = 's4'
    e(s, cue(s, 1) - 0.35, 'level', 0); e(s, cue(s, 2) - 0.3, 'level', 0)
    e(s, cue(s, 1, 'tools') - 0.2, 'rise', 0.2); e(s, cue(s, 1, 'tools') + 0.2, 'clank', 0.2); e(s, cue(s, 1, 'talk') - 0.1, 'powerup', 0)
    for j in range(5): e(s, cue(s, 2, 'graph') - 0.2 + 0.12 * j, 'blip', -0.4 + 0.2 * j)
    for j in range(3): e(s, cue(s, 2, 'follows') - 0.2 + 0.8 * j, 'step', 0)
    e(s, cue(s, 2, 'making') + 0.3, 'buzz', 0.3); e(s, cue(s, 2, 'workflow') + 0.1, 'powerup', 0)
    s = 's5'
    e(s, cue(s, 1) - 0.35, 'level', 0); e(s, cue(s, 1, 'team') - 0.2, 'split', 0)
    for j in range(3): e(s, cue(s, 2, 'own') - 0.1 + 0.15 * j, 'select', -0.5 + 0.5 * j)
    e(s, cue(s, 2, 'pass') - 0.1, 'whoosh', -0.3); e(s, cue(s, 2, 'checks') - 0.1, 'stamp', 0.4); e(s, cue(s, 2, 'out') - 0.1, 'whoosh', 0.5)
    e(s, cue(s, 2, 'out') + 0.2, 'powerup', 0)
    s = 's6'
    e(s, cue(s, 1) - 0.35, 'level', 0)
    for j in range(6): e(s, cue(s, 1, 'documents') - 0.2 + 0.22 * j, 'flip', 0.4)
    e(s, cue(s, 1, 'source') - 0.1, 'coin', 0); e(s, cue(s, 1, 'source') + 0.2, 'powerup', 0)
    e(s, cue(s, 2) - 0.45, 'warp', 0); e(s, cue(s, 2) - 0.1, 'level', 0); e(s, cue(s, 2) + 0.3, 'roar', 0.4)
    e(s, cue(s, 2, 'guardrails') - 0.2, 'fire', 0.2); e(s, cue(s, 2, 'guardrails'), 'shield', -0.2)
    for j in range(4): e(s, cue(s, 2, 'audit') + 0.15 + 0.3 * j, 'tick', 0.4)
    e(s, cue(s, 2, 'took'), 'boom', 0.4); e(s, cue(s, 2, 'took') + 0.4, 'clear', 0)
    s = 's7'
    for w in ['try', 'watch']: e(s, cue(s, 1, w) - 0.1, 'select', 0)
    for j in range(4): e(s, cue(s, 1, 'line') + 0.45 * j, 'tick', 0.3)
    for w in ['twelve', 'sixteen', 'thirty', 'twenty']: e(s, cue(s, 2, w) - 0.15, 'count', 0)
    s = 's8'
    e(s, cue(s, 1, 'ready') - 0.1, 'chest', -0.5)
    for w in ['Two', 'interview', 'career']: e(s, cue(s, 2, w) - 0.15, 'coin', 0.2)
    for w in ['roles', 'portfolio', 'resume', 'rounds', 'thirty']: e(s, cue(s, 2, w) - 0.1, 'blip', 0.3)
    e(s, cue(s, 3) - 0.2, 'whoosh', 0)
    for i, p in enumerate(PLAYERS): e(s, cue(s, 3, p[3]) - 0.15, 'select', -0.5 + 0.5 * i)
    s = 's9'
    e(s, cue(s, 1, 'finds') - 0.1, 'jump', 0); e(s, cue(s, 1, 'finds'), 'powerup', 0)
    e(s, cue(s, 2) - 0.4, 'warp', 0); e(s, cue(s, 2, 'Subscribe') + 0.1, 'select', 0); e(s, cue(s, 2, 'playlist') - 0.3, 'coin', 0.4)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'genai-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
                if w.getnchannels() == 2: y = y.reshape(-1, 2).mean(1)
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        marks = {'title': START['s2'] + cue('s2', 2, 'Generative') - 0.3, 'boss': START['s6'] + cue('s6', 2) - 0.45,
                 'clear': START['s6'] + cue('s6', 2, 'took') + 0.4, 'end': START['s9'] + cue('s9', 2) - 0.4,
                 'levels': [START[s] for s in ['s3', 's4', 's5', 's6', 's7', 's8', 's9']]}
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': marks}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/fstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/fstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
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
