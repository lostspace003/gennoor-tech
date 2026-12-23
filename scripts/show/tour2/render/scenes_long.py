"""Scenes of the journey film v2 (16:9). Each scene draws what its narration line says, at the time it says it."""
import math
import skia
from core import *
from kitv2 import *
from tl import TL, LONG, OWN_IDS
import video

W, H = 1920, 1080
T = TL(LONG)
st, en, cue = T.start, T.end, T.cue

# ============ OPENING ============
def s_apple(cv, t, t0, t1):
    # op01: "A was for apple. Not any more."  A glass block: A + apple, then crossed out and turned into an agent
    cx, cy = W / 2, 470
    k = pop(t, t0 + 0.1, 0.7)
    flip_t = cue('op01', 'not')
    fl = clamp((t - flip_t - 0.2) / 0.6)
    sx = abs(math.cos(fl * math.pi))
    face = 'apple' if fl < 0.5 else 'bot'
    col = CORAL if fl < 0.5 else CYAN
    s = 300 * clamp(k)
    if s > 1:
        cv.save(); cv.translate(cx, cy); cv.scale(max(0.02, sx), 1)
        glass(cv, -s / 2, -s / 2, s, s, r=s * 0.2, a=clamp(k), edge=(col, VIOLET), fill=0.12, glow_col=col, glow_a=0.35)
        gtext(cv, 'A', 0, -s * 0.02, s * 0.5, (INK, col), 'inter-k', clamp(k))
        icon(cv, face, 0, s * 0.27, s * 0.2, col, a=clamp(k), sw=2.6, glow_a=0.5)
        cv.restore()
    if fl < 0.5 and t > flip_t - 0.1:
        from pieces import cross
        cross(cv, cx, cy, 160, p=ap(t, flip_t - 0.1, 0.35), col=CORAL, w=12)
    # small letters of the old alphabet drift away
    for i, (ch, ic) in enumerate((('B', 'circle'), ('C', 'cat'), ('D', 'dog'))):
        kk = ap(t, t0 + 0.3 + i * 0.15, 0.6) * (1 - ap(t, flip_t, 0.6))
        x = cx + 330 + i * 170 + 60 * ap(t, flip_t, 0.6); y = cy + 60
        if kk > 0.01:
            glass(cv, x - 60, y - 60, 120, 120, r=24, a=kk * 0.8)
            gtext(cv, ch, x, y + 22, 64, (INK, MUTED), 'inter-k', kk * 0.8)

def s_a_is_agent(cv, t, t0, t1):
    # op02: "Today, A is for agent. ... everything I built with agents."
    headline(cv, t, T, 'op02', 300, 120, ['A', 'IS', 'FOR', 'AGENT'], cols=(INK, CYAN))
    ts = cue('op02', 'everything', after=-0.2)
    kb = ap(t, t0, 0.4) * (1 - ap(t, ts - 0.3, 0.4))
    if kb > 0.01:
        glass(cv, W / 2 - 150, 450, 300, 300, r=60, a=kb, edge=(CYAN, VIOLET), fill=0.12, glow_col=CYAN, glow_a=0.35)
        gtext(cv, 'A', W / 2, 600, 150, (INK, CYAN), a=kb)
        icon(cv, 'bot', W / 2, 680, 60, CYAN, a=kb, glow_a=0.5)
    shots = [('home-dark', None), ('studio-1', None), ('dashboard-dark-top', None), ('youtube-channel', None)]
    for i, (nm, _) in enumerate(shots):
        kk = ap(t, ts + i * 0.28, 0.7)
        if kk <= 0: continue
        w = 520; h = w * 0.54
        x = 130 + i * 430 - (i % 2) * 0; y = 520 + (i % 2) * 70
        panel3d(cv, shot(nm), x, y + (1 - kk) * 200, w, h, yaw=-0.25 + i * 0.12, pitch=0.06, a=kk, glow_a=0.25, reflect=0.0)

def s_what_agent(cv, t, t0, t1):
    # h04: "An agent is not a chatbot that only talks. It's software that understands a goal, uses tools, and gets real work done."
    c0 = st('h04')
    k = ap(t, c0, 0.5) * (1 - ap(t, cue('h04', 'software') - 0.2, 0.5))
    if k > 0.01:
        glass(cv, 660, 330, 600, 240, r=60, a=k, edge=(MUTED, VIOLET))
        icon(cv, 'message-circle', 780, 450, 110, MUTED, a=k)
        for j in range(3): cv.drawCircle(920 + j * 70, 450, 16, paint(MUTED, k * (0.5 + 0.5 * math.sin(t * 6 + j))))
        text(cv, 'Just a chatbot?', 960, 640, 'inter-b', 46, MUTED, k, align='center', shadow=0.6)
        from pieces import cross
        if t > cue('h04', 'only'): cross(cv, 960, 450, 170, p=ap(t, cue('h04', 'only'), 0.4), col=CORAL, w=12)
    items = [('goal', 'target', 'A goal', AMBER, 420), ('tools', 'wrench', 'Uses tools', CYAN, 960), ('work', 'circle-check', 'Real work done', GREEN, 1500)]
    for word, ic, lab, col, x in items:
        node(cv, t, cue('h04', word), x, 470, ic, lab, col, size=170, lab_size=36)
    beam(cv, t, cue('h04', 'tools'), (520, 470), (860, 470), CYAN)
    beam(cv, t, cue('h04', 'work'), (1060, 470), (1400, 470), GREEN)
    if t > cue('h04', 'software') - 0.3:
        gtext(cv, 'An agent does the work', W / 2, 880, 64, (INK, AMBER), a=ap(t, cue('h04', 'work'), 0.6))

def s_three_builds(cv, t, t0, t1):
    # op03: "A website. A learning platform. A business that runs by itself. And how you can build yours."
    items = [('website', 'home-dark', 'Website'), ('learning', 'studio-1', 'Learning platform'), ('business', 'dashboard-dark-top', 'Business that runs itself')]
    for i, (w_, nm, lab) in enumerate(items):
        c = cue('op03', w_)
        x = 90 + i * 590; kk = ap(t, c - 0.15, 0.6)
        if kk <= 0: continue
        panel3d(cv, shot(nm), x, 300 + (1 - kk) * 120, 540, 300, yaw=(-0.2, 0, 0.2)[i], pitch=0.05, a=kk, glow_a=0.3, reflect=0.08)
        text(cv, lab, x + 270, 700, 'inter-b', 36, INK, kk, align='center', shadow=0.7)
    c = cue('op03', 'yours')
    kk = ap(t, c - 0.2, 0.6)
    if kk > 0:
        glass(cv, 760, 790, 400, 170, r=30, a=kk, edge=(AMBER, CORAL), glow_col=AMBER, glow_a=0.3)
        icon(cv, 'plus', 860, 875, 70, AMBER, a=kk, sw=3)
        text(cv, 'Yours next', 920, 893, 'inter-k', 46, INK, kk, shadow=0.6)

# ============ THE OWNER'S OWN VIDEO ============
VB = (1060, 150, 760, 760)   # the video box: a square on the right

def s_own(cv, t, t0, t1):
    blk = T.bb['own']; v0, v1, at = blk['video']
    vt = v0 + (t - at)
    k = ap(t, t0, 0.7) * (1 - ap(t, blk['end'] - 0.2, 0.6))
    x, y, w, h = VB
    if k > 0.01:
        cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - 10, y - 10, w + 20, h + 20), 46, 46), paint(AMBER, 0.28 * k, blur=50))
        fr = video.frame(vt)
        draw_img(cv, fr, x, y + (1 - k) * 60, w, h, k, radius=38)
        e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=4)
        e.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y), skia.Point(x + w, y + h)], [C(AMBER, k), C(CYAN, k), C(VIOLET, k)]))
        cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y + (1 - k) * 60, w, h), 38, 38), e)
        # a soft recording light
        cv.drawCircle(x + 46, y + 46, 9, paint(CORAL, k * (0.6 + 0.4 * math.sin(t * 4))))
    L = 520  # the left side: what he is saying, drawn
    def win(i, j=None):
        j = j or i
        return st(i) - 0.15, en(j) + 0.35
    # o01: hello
    a0, a1 = win('o01'); kk = fade_in_out(t, a0, a1 + 0.3)
    if kk > 0.01:
        icon(cv, 'hand', L, 380, 120, AMBER, a=kk, glow_a=0.5)
        gtext(cv, 'Jalal', L, 560, 120, (INK, AMBER), a=kk)
        pill(cv, 'Founder, Gennoor Tech', L, 650, 32, a=kk, ic='sparkles', ic_col=AMBER)
    # o02: Microsoft trainer, six years
    a0, a1 = win('o02'); kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        node(cv, t, a0 + 0.1, L, 400, None, None, CYAN, size=190, a=kk, logo_name='microsoft-tile')
        gtext(cv, 'Microsoft Trainer', L, 610, 58, (INK, CYAN), a=kk)
        counter(cv, t, a0 + 0.3, 1.2, 6, L, 720, 90, ' years', a=kk)
    # o03: professor
    a0, a1 = win('o03'); kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        node(cv, t, a0 + 0.1, L, 400, 'graduation-cap', None, VIOLET, size=190, a=kk)
        gtext(cv, 'Professor', L, 610, 72, (INK, VIOLET), a=kk)
        pill(cv, 'Mumbai University', L, 690, 32, a=kk, ic='landmark', ic_col=VIOLET)
    # o04: 500+ corporate batches across the globe
    a0, a1 = win('o04'); kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        cx, cy, r = L, 380, 150
        cv.drawCircle(cx, cy, r, paint(CYAN, 0.12 * kk)); cv.drawCircle(cx, cy, r, paint(CYAN, 0.6 * kk, stroke=2))
        for j in range(6):
            e = r * abs(math.cos(t * 0.5 + j * 0.52))
            cv.drawOval(skia.Rect.MakeXYWH(cx - e, cy - r, 2 * e, 2 * r), paint(CYAN, 0.3 * kk, stroke=1.5))
        for j in (-0.5, 0, 0.5): cv.drawLine(cx - r * math.cos(j), cy + r * math.sin(j), cx + r * math.cos(j), cy + r * math.sin(j), paint(CYAN, 0.3 * kk, stroke=1.5))
        for j in range(9):
            ang = j * 0.7 + t * 0.4; px = cx + r * 0.85 * math.cos(ang) * math.cos(j); py = cy + r * 0.8 * math.sin(j * 1.3)
            cv.drawCircle(px, py, 6, paint(AMBER, kk * (0.5 + 0.5 * math.sin(t * 3 + j)), blur=2))
        counter(cv, t, a0 + 0.4, 2.0, 500, L, 680, 130, '+', a=kk)
        text(cv, 'corporate batches', L, 750, 'inter-b', 44, INK, kk, align='center', shadow=0.7)
        text(cv, 'across the globe', L, 805, 'inter-m', 34, MUTED, kk, align='center', shadow=0.7)
    # o05: this is the age to build
    a0, a1 = win('o05'); kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        text(cv, 'THIS IS THE AGE TO', L, 430, 'inter-b', 44, MUTED, kk, align='center', spacing=3)
        gtext(cv, 'BUILD', L, 590, 190, (AMBER, CORAL), a=kk * ap(t, cue('o05', 'build'), 0.4), sweep=clamp((t - cue('o05', 'build')) / 1.4))
    # o06: not just use tools, build tools
    a0, a1 = win('o06'); kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        c1 = cue('o06', 'smart')
        node(cv, t, a0 + 0.1, L - 150, 420, 'mouse-pointer-click', 'Use a tool', MUTED, size=150, a=kk * (1 - 0.5 * ap(t, c1, 0.5)))
        beam(cv, t, c1 - 0.2, (L - 60, 420), (L + 60, 420), AMBER, a=kk)
        node(cv, t, c1, L + 150, 420, 'hammer', 'Build a tool', AMBER, size=170, a=kk)
    # o07: it's in all of us
    a0, a1 = win('o07'); kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        from pieces import person
        for j in range(3):
            px = L - 170 + j * 170; kj = ap(t, a0 + 0.2 + j * 0.25, 0.5) * kk
            person(cv, px, 470, 1.4, (CYAN, AMBER, VIOLET)[j], a=kj)
            icon(cv, 'sparkles', px + 40, 360, 44, AMBER, a=kj * (0.6 + 0.4 * math.sin(t * 3 + j)))
        gtext(cv, 'It is in all of us', L, 660, 60, (INK, AMBER), a=kk)
    # o08..o11: a few things: how an LLM works, create an agent, add functions
    a0, _ = win('o08'); a1 = en('o11') + 0.4; kk = fade_in_out(t, a0, a1)
    if kk > 0.01:
        text(cv, 'Just three things', L, 300, 'inter-b', 46, MUTED, kk, align='center', shadow=0.6)
        rows = [('o09', 'brain', 'How an LLM works', VIOLET), ('o10', 'bot', 'Create an agent', CYAN), ('o11', 'plug', 'Add new abilities', AMBER)]
        for j, (lid, ic, lab, col) in enumerate(rows):
            c = st(lid) - 0.1; kj = pop(t, c, 0.5) * kk
            if kj <= 0.01: continue
            y = 380 + j * 150; kc = clamp(kj)
            glass(cv, L - 360, y, 720, 120, r=30, a=kc, edge=(col, VIOLET), glow_col=col, glow_a=0.2 * (1 - ap(t, c + 1.5, 0.8)))
            icon(cv, ic, L - 280, y + 60, 64, col, a=kc, glow_a=0.4)
            text(cv, f'{j + 1}', L + 300, y + 78, 'inter-k', 54, col, kc * 0.6, align='center')
            text(cv, lab, L - 215, y + 76, 'inter-b', 46, INK, kc, shadow=0.6)
    # o12-o13: my journey
    a0, _ = win('o12'); a1 = blk['end']; kk = fade_in_out(t, a0, a1 + 0.3)
    if kk > 0.01:
        path = skia.Path(); path.moveTo(L - 300, 700); path.cubicTo(L - 120, 520, L + 120, 760, L + 300, 420)
        cv.save(); cv.drawPath(path, paint(AMBER, 0.25 * kk, stroke=26, blur=14)); cv.restore()
        from kit import draw_trim
        draw_trim(cv, path, ap(t, a0, 1.6), paint(AMBER, kk, stroke=6))
        icon(cv, 'flag', L + 300, 380, 70, AMBER, a=kk * ap(t, a0 + 1.2, 0.5), glow_a=0.5)
        gtext(cv, 'My journey', L - 40, 360, 84, (INK, AMBER), a=kk)

# ============ THE JOURNEY (k02...) ============
MILES = [('k02', 'automobile', 'car', 'Automobile engineer', 'Degree'), ('k02', 'manufacturing', 'factory', 'Manufacturing', 'Masters'),
         ('k02', 'professor', 'graduation-cap', 'Professor', 'about ten years'), ('k02b', 'whitehat', 'laptop', 'WhiteHat Jr', 'a year'),
         ('k02b', 'corporate', 'presentation', 'Corporate AI trainer', 'senior trainer'), ('k02b', 'leading', 'users', 'AI team lead', ''),
         ('k02b', 'architect', 'drafting-compass', 'Solution architect', 'project manager'), ('k02e', 'company', 'rocket', 'Gennoor Tech', 'founded Jan 2026')]

def s_journey(cv, t, t0, t1):
    portrait(cv, t, t0, 300, 420, 190)
    k = ap(t, t0, 0.6)
    text(cv, 'Jalal', 300, 700, 'inter-k', 64, INK, k, align='center', shadow=0.7)
    text(cv, 'Founder, Gennoor Tech', 300, 750, 'inter-m', 30, MUTED, k, align='center', shadow=0.7)
    # the road of the career: eight stops on a winding glowing line
    xs = [640 + i * 165 for i in range(8)]
    ys = [520 + (90 if i % 2 else -60) for i in range(8)]
    path = skia.Path(); path.moveTo(560, 600)
    for i in range(8):
        px, py = (xs[i - 1], ys[i - 1]) if i else (560, 600)
        path.cubicTo(px + 80, py, xs[i] - 80, ys[i], xs[i], ys[i])
    from kit import draw_trim
    last = max([cue(l, w) for l, w, *_ in MILES if t >= cue(l, w) - 0.2] or [t0])
    done = sum(1 for l, w, *_ in MILES if t >= cue(l, w) - 0.2)
    cv.drawPath(path, paint(AMBER, 0.10 * k, stroke=24, blur=12))
    draw_trim(cv, path, clamp((done - 0.5 + ap(t, last, 0.8) * 0.5) / 8), paint(AMBER, 0.9 * k, stroke=6))
    for i, (lid, w_, ic, lab, sub) in enumerate(MILES):
        c = cue(lid, w_) - 0.15
        if t < c: continue
        col = AMBER if i == done - 1 else CYAN
        node(cv, t, c, xs[i], ys[i], ic, None, col, size=96, ring=True)
        ly = ys[i] + (110 if i % 2 else -95)
        text(cv, lab, xs[i], ly, 'inter-b', 26, INK, ap(t, c, 0.5), align='center', shadow=0.8)
        if sub: text(cv, sub, xs[i], ly + 30, 'inter-m', 21, MUTED, ap(t, c, 0.5), align='center', shadow=0.8)
    # k02d: teams across the world (described, not named)
    c = st('k02d'); kk = fade_in_out(t, c - 0.2, en('k02d') + 0.4)
    if kk > 0.01:
        regions = [('consulting', 'Global consulting', 'briefcase'), ('technology', 'Technology firms', 'cpu'), ('energy', 'Energy, the Gulf', 'flame'),
                   ('australia', 'Microsoft partners, Australia', 'globe'), ('universities', 'Universities, Saudi Arabia', 'school')]
        for j, (w_, lab, ic) in enumerate(regions):
            cj = cue('k02d', w_) - 0.1
            pill(cv, lab, 1180, 260 + j * 70 - 30, 26, a=kk * ap(t, cj, 0.5), ic=ic, ic_col=CYAN)
    # k02c: thirty certification exams
    c = st('k02c'); kk = ap(t, c - 0.2, 0.6)
    if kk > 0.01:
        glass(cv, 1360, 820, 460, 150, r=30, a=kk, edge=(AMBER, VIOLET))
        counter(cv, t, c, 1.6, 30, 1470, 918, 86, '+', a=kk)
        text(cv, 'certification exams', 1660, 890, 'inter-b', 28, INK, kk, align='center')
        text(cv, 'passed', 1660, 930, 'inter-m', 26, MUTED, kk, align='center')

# ============ WHY WE ARE HERE ============
def s_why(cv, t, t0, t1):
    # s01 + s02: AI moving fast; new model, new tool, new name, every few months
    headline(cv, t, T, 's01', 260, 86, ['Why', 'are', 'we', 'here?'])
    c = cue('s01', 'faster')
    k = ap(t, c - 0.3, 0.6)
    if k > 0.01:  # a speed line: things rushing past
        for j in range(18):
            y = 420 + (j * 37) % 330; sp = 900 + (j * 137) % 600
            x = (W + 300) - ((t - c) * sp + j * 211) % (W + 600)
            cv.drawLine(x, y, x + 180, y, paint((CYAN, VIOLET, AMBER)[j % 3], 0.35 * k, stroke=3, blur=1))
    items = [('model', 'brain', 'New model', VIOLET), ('tool', 'wrench', 'New tool', CYAN), ('name', 'tag', 'New name', AMBER)]
    for j, (w_, ic, lab, col) in enumerate(items):
        cj = cue('s02', w_)
        x = 560 + j * 400
        node(cv, t, cj, x, 600, ic, lab, col, size=150, a=1 - ap(t, en('s02') + 0.2, 0.5))

def s_rattle(cv, t, t0, t1):
    # s03: AI writes so much code; Anthropic's Rattle: the AI must prove its code is right. Early research preview.
    c0 = st('s03')
    k = ap(t, c0, 0.6)
    # a stream of code lines on the left
    glass(cv, 140, 230, 640, 520, r=30, a=k, edge=(CYAN, VIOLET))
    for j in range(13):
        y = 280 + j * 36; ln = 120 + (j * 97) % 380
        off = ((t - c0) * 60) % 36
        cv.drawRoundRect(skia.Rect.MakeXYWH(190 + (j % 3) * 30, y - off, ln, 14), 7, 7, paint((CYAN, VIOLET, MUTED)[j % 3], 0.5 * k))
    icon(cv, 'bot', 460, 200, 80, CYAN, a=k, glow_a=0.4)
    text(cv, 'AI writes the code', 460, 800, 'inter-b', 36, INK, k, align='center', shadow=0.7)
    c1 = cue('s03', 'anthropic')
    kk = ap(t, c1, 0.6)
    if kk > 0.01:
        logo_tile(cv, logo('claude'), 1000, 310, 110, a=kk, glow_col=CORAL)
        gtext(cv, 'Rattle', 1350, 340, 110, (INK, CORAL), a=kk)
        text(cv, 'a new language from Anthropic', 1350, 395, 'inter-m', 30, MUTED, kk, align='center', shadow=0.6)
    c2 = cue('s03', 'prove')
    kk = ap(t, c2 - 0.2, 0.6)
    if kk > 0.01:
        beam(cv, t, c2 - 0.2, (780, 500), (1040, 560), AMBER)
        glass(cv, 1060, 480, 600, 170, r=30, a=kk, edge=(GREEN, AMBER), glow_col=GREEN, glow_a=0.2)
        icon(cv, 'shield-check', 1140, 565, 80, GREEN, a=kk, glow_a=0.5)
        text(cv, 'Code + proof', 1210, 552, 'inter-k', 46, INK, kk)
        text(cv, 'checked step by step', 1210, 600, 'inter-m', 30, MUTED, kk)
    c3 = cue('s03', 'early')
    pill(cv, 'Early research preview', 1360, 760, 28, a=ap(t, c3, 0.5), ic='flask-conical', ic_col=AMBER)
    c4 = cue('s03', 'shows')
    gtext(cv, 'This is where things are going', W / 2, 950, 52, (INK, AMBER), a=ap(t, c4, 0.6))

def s_design(cv, t, t0, t1):
    # s04: from typing the code to designing the agent: what it must do, what it may touch, how you'll check it
    c0 = st('s04')
    k1 = ap(t, c0, 0.5)
    # typing (keyboard) fades, design (compass) grows
    ct = cue('s04', 'designing')
    node(cv, t, c0, 520, 360, 'keyboard', 'Typing the code', MUTED, size=150, a=1 - 0.6 * ap(t, ct, 0.6))
    beam(cv, t, ct - 0.4, (620, 360), (1280, 360), AMBER)
    node(cv, t, ct, 1400, 360, 'drafting-compass', 'Designing the agent', AMBER, size=190)
    for j, (w_, ic, lab, col) in enumerate((('must', 'list-checks', 'What it must do', CYAN), ('touch', 'lock', 'What it may touch', VIOLET), ('check', 'search-check', 'How you check it', GREEN))):
        cj = cue('s04', w_, after=-0.1)
        pill(cv, lab, 520 + j * 440, 700, 32, a=ap(t, cj, 0.5), ic=ic, ic_col=col)
    # s05: agent design matters; tools keep changing; the skill stays with you
    if t > st('s05') - 0.3:
        pass

def s_skill_stays(cv, t, t0, t1):
    c0 = st('s05')
    headline(cv, t, T, 's05', 250, 80, ['Agent', 'design', 'matters.'], cols=(INK, AMBER))
    ct = cue('s05', 'tools')
    # tool icons swapping in a circle (changing)
    for j, ic in enumerate(('wrench', 'hammer', 'scissors', 'paintbrush', 'ruler', 'pen-tool')):
        ang = t * 0.8 + j * math.pi / 3
        x = 600 + 170 * math.cos(ang); y = 560 + 170 * math.sin(ang)
        a = ap(t, ct, 0.5) * (0.5 + 0.5 * math.sin(t * 2 + j))
        icon(cv, ic, x, y, 54, MUTED, a=a)
    text(cv, 'Tools keep changing', 600, 820, 'inter-b', 38, MUTED, ap(t, ct, 0.5), align='center', shadow=0.7)
    cs = cue('s05', 'skill')
    node(cv, t, cs, 1320, 560, 'gem', None, AMBER, size=230)
    text(cv, 'Your skill stays', 1320, 820, 'inter-k', 46, INK, ap(t, cs, 0.5), align='center', shadow=0.7)
    text(cv, 'designing · guiding · checking', 1320, 870, 'inter-m', 30, AMBER, ap(t, cue('s05', 'designing'), 0.5), align='center', shadow=0.7)

# ============ CONCEPTS BEAT TOOLS (t02 - t07) ============
def s_treadmill(cv, t, t0, t1):
    # t02 + t03: pick a tool, learn buttons, feel ready; tool changes; start again: new tool, new buttons, new certificate; book knowledge out of date
    cx, cy = W / 2, 470
    k = ap(t, t0, 0.6)
    # a loop that keeps going round
    cv.drawCircle(cx, cy, 230, paint(CYAN, 0.12 * k, stroke=30, blur=8))
    ang = (t - t0) * 1.4
    from kit import draw_trim
    p = skia.Path(); p.addArc(skia.Rect.MakeXYWH(cx - 230, cy - 230, 460, 460), math.degrees(ang), 300)
    cv.drawPath(p, paint(CYAN, 0.7 * k, stroke=6))
    steps = [('t02', 'pick', 'mouse-pointer-click', 'Pick a tool'), ('t02', 'buttons', 'square-mouse-pointer', 'Learn the buttons'), ('t02', 'ready', 'thumbs-up', 'Feel ready'),
             ('t02', 'changes', 'refresh-cw', 'It changes'), ('t03', 'start', 'rotate-ccw', 'Start again'), ('t03', 'certificate', 'award', 'New certificate')]
    for j, (lid, w_, ic, lab) in enumerate(steps):
        a_ = -math.pi / 2 + j * math.pi / 3
        x = cx + 330 * math.cos(a_); y = cy + 300 * math.sin(a_)
        c = cue(lid, w_) - 0.15
        node(cv, t, c, x, y, ic, None, AMBER if j in (3, 4) else CYAN, size=110, ring=False)
        text(cv, lab, x + (130 if math.cos(a_) > 0.2 else (-130 if math.cos(a_) < -0.2 else 0)), y + 10 + (0 if abs(math.cos(a_)) > 0.2 else (-80 if math.sin(a_) < 0 else 90)),
             'inter-b', 30, INK, ap(t, c, 0.5), align='left' if math.cos(a_) > 0.2 else ('right' if math.cos(a_) < -0.2 else 'center'), shadow=0.8)
    cb = cue('t03', 'book')
    kk = ap(t, cb, 0.5)
    if kk > 0.01:
        icon(cv, 'book-open', cx, cy, 120, MUTED, a=kk * (1 - 0.6 * ap(t, cue('t03', 'date'), 1.0)))
        text(cv, 'out of date', cx, cy + 110, 'inter-b', 30, CORAL, ap(t, cue('t03', 'date'), 0.4), align='center')

def s_sell_work(cv, t, t0, t1):
    # t04: the next big businesses won't sell a tool. They'll sell the work, done.
    c0 = st('t04')
    icon(cv, 'quote', W / 2, 230, 90, AMBER, a=ap(t, c0, 0.5), glow_a=0.4)
    ct = cue('t04', 'tool')
    node(cv, t, ct - 0.2, 620, 520, 'wrench', 'Sell a tool', MUTED, size=180, a=1 - 0.5 * ap(t, cue('t04', 'work'), 0.5))
    if t > cue('t04', "won't"):
        from pieces import cross
        cross(cv, 620, 520, 120, p=ap(t, cue('t04', "won't"), 0.4), col=CORAL, w=10)
    cw = cue('t04', 'work')
    node(cv, t, cw, 1300, 520, 'package-check', 'Sell the work, done', GREEN, size=220)
    beam(cv, t, cw - 0.2, (730, 520), (1170, 520), GREEN)

def s_shift(cv, t, t0, t1):
    # t05: a tool helps you do a task; an agent does the task, and you decide what's worth doing
    c0 = st('t05')
    headline(cv, t, T, 't05', 220, 72, ['The', 'shift'], cols=(INK, AMBER))
    from pieces import person
    ca = cue('t05', 'tool')
    k = ap(t, ca, 0.5)
    glass(cv, 220, 320, 640, 440, r=34, a=k, edge=(MUTED, VIOLET))
    person(cv, 420, 560, 1.6, INK, a=k); icon(cv, 'wrench', 600, 560, 90, MUTED, a=k)
    text(cv, 'A tool helps you do the task', 540, 720, 'inter-b', 32, INK, k, align='center')
    cb = cue('t05', 'agent')
    k2 = ap(t, cb, 0.5)
    glass(cv, 1060, 320, 640, 440, r=34, a=k2, edge=(CYAN, AMBER), glow_col=CYAN, glow_a=0.2)
    icon(cv, 'bot', 1250, 520, 120, CYAN, a=k2, glow_a=0.5)
    person(cv, 1520, 560, 1.6, AMBER, a=ap(t, cue('t05', 'decide'), 0.5))
    icon(cv, 'crown', 1520, 400, 56, AMBER, a=ap(t, cue('t05', 'decide'), 0.5))
    text(cv, 'The agent does it. You decide.', 1380, 720, 'inter-b', 32, INK, k2, align='center')

def s_question(cv, t, t0, t1):
    # t06: no longer which tool should I learn; do I understand how the work gets done, so I can hand it to an agent
    c0 = st('t06')
    k1 = ap(t, c0, 0.5) * (1 - 0.65 * ap(t, cue('t06', 'question', 2), 0.5))
    glass(cv, 360, 250, 1200, 140, r=40, a=k1, edge=(MUTED, VIOLET))
    text(cv, 'Which tool should I learn?', W / 2, 340, 'inter-b', 54, MUTED, k1, align='center')
    if t > cue('t06', 'longer'):
        from pieces import cross
        cv.drawLine(420, 320, 1500, 320, paint(CORAL, 0.9 * ap(t, cue('t06', 'longer'), 0.5), stroke=6))
    c2 = cue('t06', 'understand')
    k2 = ap(t, c2 - 0.2, 0.5)
    glass(cv, 260, 470, 1400, 170, r=46, a=k2, edge=(AMBER, CYAN), glow_col=AMBER, glow_a=0.2)
    gtext(cv, 'Do I understand how the work gets done?', W / 2, 580, 58, (INK, AMBER), a=k2)
    c3 = cue('t06', 'hand')
    node(cv, t, c3, 760, 820, 'hand-helping', None, AMBER, size=130)
    beam(cv, t, c3 + 0.1, (840, 820), (1080, 820), CYAN)
    node(cv, t, c3 + 0.3, 1160, 820, 'bot', None, CYAN, size=130)

def s_game(cv, t, t0, t1):
    # t07: tools come and go; the agentic way of working keeps you in the game
    c0 = st('t07')
    for j, ic in enumerate(('wrench', 'hammer', 'scissors', 'pen-tool', 'ruler')):
        ph = ((t - c0) * 0.35 + j / 5) % 1
        x = 150 + ph * (W - 300); a = math.sin(ph * math.pi)
        icon(cv, ic, x, 330, 70, MUTED, a=a * ap(t, c0, 0.5))
    gtext(cv, 'Tools come and go', W / 2, 470, 64, (MUTED, INK), a=ap(t, c0, 0.5))
    c1 = cue('t07', 'agentic')
    node(cv, t, c1, W / 2, 680, 'infinity', None, AMBER, size=200)
    gtext(cv, 'The agentic way stays', W / 2, 900, 72, (INK, AMBER), a=ap(t, c1, 0.6), sweep=clamp((t - c1 - 0.6) / 1.5))

# ============ BUILD WITH AGENTS (website + Learning Studio) ============
def s_r01(cv, t, t0, t1):
    headline(cv, t, T, 'r01', 300, 90, ['Built', 'with', 'agents'], cols=(INK, CYAN))
    c = cue('r01', 'everything')
    for j, nm in enumerate(('home-dark', 'studio-0', 'blog-0', 'dashboard-dark-top', 'course-0')):
        kk = ap(t, c + j * 0.18, 0.6)
        panel3d(cv, shot(nm), 120 + j * 350, 520 + (j % 2) * 60 + (1 - kk) * 150, 380, 220, yaw=-0.3 + j * 0.15, a=kk, glow_a=0.2, reflect=0)

def s_website(cv, t, t0, t1):
    # r02: our website: pages, design, course catalogue, a blog an agent drafts every day
    s0 = st('r02'); e = en('r02')
    crops = [(s0, (0, 0, 1527, 789)), (cue('r02', 'catalogue') - 0.3, (0, 0, 1527, 789)), (cue('r02', 'catalogue') + 0.8, (300, 400, 1100, 570))]
    if t < cue('r02', 'blog') - 0.4:
        showcase(cv, t, shot('home-dark'), (300, 140, 1320, 682), crops, s0 - 0.2, cue('r02', 'blog') - 0.2,
                 callouts=[(cue('r02', 'pages'), 'Pages', (420, 120), (260, 360), 'panels-top-left'), (cue('r02', 'design'), 'Design', (1100, 160), (1700, 250), 'palette'),
                           (cue('r02', 'catalogue'), 'Course catalogue', (700, 450), (1650, 760), 'library')])
    else:
        cb = cue('r02', 'blog')
        showcase(cv, t, shot('blog-1'), (300, 140, 1320, 742), [(cb, (100, 0, 1364, 823)), (cb + 3, (300, 380, 1100, 600))], cb - 0.3, e + 2.5,
                 callouts=[(cb + 0.6, 'Drafted by an agent, every day', (750, 600), (960, 940), 'pen-line')], enter='right')

def s_assistant(cv, t, t0, t1):
    # r03: an assistant on the site answers from our own pages; plain code checks every answer
    s0 = st('r03')
    showcase(cv, t, shot('chat-0'), (160, 150, 1180, 663), [(s0, (0, 0, 1464, 823)), (s0 + 1.8, (900, 300, 564, 520))], s0 - 0.2, en('r03') + 0.6,
             yaw=(0.12, 0.05), callouts=[(s0 + 0.8, 'The assistant', (1300, 520), (300, 900), 'bot')])
    c = cue('r03', 'pages'); node(cv, t, c, 1560, 300, 'file-text', 'Our own pages', CYAN, size=120)
    c2 = cue('r03', 'checks'); node(cv, t, c2, 1560, 640, 'shield-check', 'Checked by code', GREEN, size=120)
    beam(cv, t, c2, (1560, 370), (1560, 570), GREEN)

def s_studio(cv, t, t0, t1):
    # r04: Learning Studio; courses on shelves; filters stay in view
    s0 = st('r04')
    showcase(cv, t, shot('studio-2'), (320, 140, 1280, 720), [(s0, (0, 0, 1464, 823)), (cue('r04', 'shelves'), (300, 150, 830, 400)), (cue('r04', 'filters'), (300, 0, 1100, 130))],
             s0 - 0.2, en('r04') + 0.6, callouts=[(cue('r04', 'shelves') + 0.3, 'Courses on shelves', (700, 300), (1650, 280), 'library'),
                                                  (cue('r04', 'filters') + 0.3, 'Filters stay in view', (800, 70), (1640, 720), 'sliders-horizontal')])

def s_course(cv, t, t0, t1):
    # r05: a course: video lessons, hands-on labs, a quiz in every module, a certificate
    s0 = st('r05')
    showcase(cv, t, shot('home-1'), (120, 140, 1100, 620), [(s0, (250, 330, 1200, 440))], s0 - 0.2, en('r05') + 0.6, yaw=(-0.12, -0.04))
    items = [('video', 'circle-play', 'Video lessons', CYAN), ('labs', 'flask-conical', 'Hands-on labs', VIOLET), ('quiz', 'list-checks', 'A quiz in every module', AMBER), ('certificate', 'award', 'A certificate', GREEN)]
    for j, (w_, ic, lab, col) in enumerate(items):
        c = cue('r05', w_) - 0.1
        pill(cv, lab, 1560, 260 + j * 150, 32, a=ap(t, c, 0.5), ic=ic, ic_col=col)

def s_lesson(cv, t, t0, t1):
    # r06: in the lessons: a helper that answers questions, a community, a bell for what's new
    s0 = st('r06')
    showcase(cv, t, shot('course-0'), (160, 150, 1100, 620), [(s0, (250, 150, 1214, 680))], s0 - 0.2, en('r06') + 0.6, yaw=(-0.1, -0.03))
    for j, (w_, ic, lab, col) in enumerate((('helper', 'message-circle-question-mark', 'A helper that answers', CYAN), ('community', 'users', 'A community', VIOLET), ('bell', 'bell', "A bell for what's new", AMBER))):
        c = cue('r06', w_) - 0.1
        node(cv, t, c, 1520, 280 + j * 230, ic, lab, col, size=120, lab_size=28)

def s_built_it(cv, t, t0, t1):
    # r07: not a ready-made platform; I described what I needed and built it step by step with agents
    s0 = st('r07')
    node(cv, t, s0, 460, 450, 'package', 'Ready-made platform', MUTED, size=170, a=1 - 0.6 * ap(t, cue('r07', 'described'), 0.5))
    if t > cue('r07', "didn't"):
        from pieces import cross
        cross(cv, 460, 450, 120, p=ap(t, cue('r07', "didn't"), 0.4), col=CORAL, w=10)
    c1 = cue('r07', 'described')
    glass(cv, 820, 300, 560, 120, r=60, a=ap(t, c1, 0.5), edge=(CYAN, VIOLET))
    text(cv, typed_s('I need a learning platform…', clamp((t - c1) / 1.6)), 860, 375, 'inter-m', 34, INK, ap(t, c1, 0.5))
    c2 = cue('r07', 'step')
    for j in range(5):
        x = 860 + j * 120; y = 650 - j * 50
        kk = ap(t, c2 + j * 0.25, 0.4)
        glass(cv, x, y, 110, 40, r=12, a=kk, edge=(AMBER, CYAN))
    node(cv, t, cue('r07', 'agents'), 1560, 450, 'bot', 'With agents', CYAN, size=170)

def typed_s(s, p):
    n = int(len(s) * clamp(p)); return s[:n]

# ============ THE BUSINESS THAT RUNS ITSELF (admin centre) ============
def s_admin(cv, t, t0, t1):
    # a01: the admin centre where the business runs
    s0 = st('a01')
    showcase(cv, t, shot('dashboard-dark-top'), (260, 130, 1400, 875), [(s0, (0, 0, 2400, 1500)), (en('a01'), (330, 120, 2070, 1294))], s0 - 0.2, en('a01') + 0.7,
             sample=True, callouts=[(cue('a01', 'admin'), 'The admin centre', (600, 300), (330, 960), 'layout-dashboard')])

def s_leads(cv, t, t0, t1):
    # a02: every new lead lands here, gets a reply drafted, waits in a queue until a person sends it
    s0 = st('a02')
    showcase(cv, t, shot('crm-today-dark-top'), (120, 150, 1240, 775), [(s0, (0, 0, 2400, 1500)), (cue('a02', 'drafted'), (380, 300, 1500, 937))], s0 - 0.2, en('a02') + 0.6, sample=True)
    steps = [('lead', 'user-plus', 'New lead', CYAN), ('drafted', 'pen-line', 'Reply drafted', VIOLET), ('queue', 'list-ordered', 'Waits in a queue', AMBER), ('person', 'user-check', 'A person sends it', GREEN)]
    for j, (w_, ic, lab, col) in enumerate(steps):
        c = cue('a02', w_) - 0.1; y = 230 + j * 190
        node(cv, t, c, 1600, y, ic, None, col, size=100, ring=False)
        text(cv, lab, 1665, y + 10, 'inter-b', 30, INK, ap(t, c, 0.4), shadow=0.8)
        if j: beam(cv, t, c - 0.1, (1600, y - 140), (1600, y - 55), col)

def s_learners(cv, t, t0, t1):
    # a03: every learner and course; student questions get a drafted answer, posted when someone presses approve
    s0 = st('a03'); cq = cue('a03', 'questions')
    if t < cq - 0.2:
        showcase(cv, t, shot('learners-dark-top'), (240, 140, 1440, 900), [(s0, (0, 0, 2400, 1500)), (s0 + 2.5, (330, 300, 2070, 1294))], s0 - 0.2, cq, sample=True)
    else:
        showcase(cv, t, shot('student-inbox-dark-top'), (240, 140, 1440, 900), [(cq, (0, 0, 2400, 1500)), (cue('a03', 'approve') - 0.5, (330, 200, 1600, 1000))], cq - 0.3, en('a03') + 0.7,
                 sample=True, enter='right', callouts=[(cue('a03', 'approve'), 'A person approves', (580, 860), (1650, 960), 'user-check')])

def s_jobs(cv, t, t0, t1):
    # b02: every morning and evening the site runs its own jobs; plans my posts for the week, in my voice, checks the writing rules
    s0 = st('b02')
    for j, (w_, ic, lab, col) in enumerate((('morning', 'sunrise', 'Morning run', AMBER), ('evening', 'moon', 'Evening run', VIOLET))):
        c = cue('b02', w_); node(cv, t, c, 260, 330 + j * 300, ic, lab, col, size=140)
    cp = cue('b02', 'plans')
    showcase(cv, t, shot('autopilot-dark-top'), (520, 160, 1280, 800), [(cp - 0.3, (0, 0, 2400, 1500)), (cp + 2.0, (330, 220, 2070, 1294))], cp - 0.4, en('b02') + 0.6, sample=True,
             callouts=[(cue('b02', 'voice'), 'In my voice', (900, 500), (1600, 990), 'mic'), (cue('b02', 'rules'), 'Checked against our rules', (1300, 700), (900, 990), 'shield-check')])

def s_comments(cv, t, t0, t1):
    # b03: reads comments on our videos, thanks people, answers; learner questions drafted and approved by a person
    s0 = st('b03')
    showcase(cv, t, shot('youtube-comments-dark-top'), (140, 150, 1280, 800), [(s0, (0, 0, 2400, 1500)), (s0 + 2.5, (330, 250, 2070, 1294))], s0 - 0.2, en('b03') + 0.6, sample=True)
    for j, (w_, ic, lab, col) in enumerate((('comments', 'message-square', 'Reads comments', CYAN), ('thanks', 'heart', 'Thanks people', CORAL), ('answers', 'reply', 'Answers questions', VIOLET), ('approves', 'user-check', 'A person approves', GREEN))):
        c = cue('b03', w_) - 0.1
        pill(cv, lab, 1640, 260 + j * 150, 30, a=ap(t, c, 0.5), ic=ic, ic_col=col)

def s_numbers(cv, t, t0, t1):
    # b04: no Power BI; a small Python script of my own reads the data and hands me the report
    s0 = st('b04')
    cb = cue('b04', 'power')
    k = ap(t, s0, 0.5) * (1 - 0.6 * ap(t, cue('b04', 'python') - 0.3, 0.5))
    gtext(cv, 'Even my numbers', W / 2, 170, 70, (INK, AMBER), a=ap(t, s0, 0.5))
    glass(cv, 200, 300, 420, 260, r=30, a=k, edge=(MUTED, VIOLET))
    for j, hgt in enumerate((60, 110, 80, 150, 120)): rrect(cv, 260 + j * 64, 500 - hgt, 40, hgt, 6, AMBER, 0.6 * k)
    text(cv, 'Reporting tool', 410, 610, 'inter-b', 30, MUTED, k, align='center')
    if t > cue('b04', "don't"):
        from pieces import cross
        cross(cv, 410, 430, 110, p=ap(t, cue('b04', "don't"), 0.4), col=CORAL, w=10)
    cp = cue('b04', 'python')
    kk = ap(t, cp - 0.2, 0.5)
    logo_tile(cv, logo('python'), 860, 430, 150, a=kk, glow_col=AMBER)
    text(cv, 'My own Python script', 860, 590, 'inter-b', 30, INK, kk, align='center', shadow=0.7)
    beam(cv, t, cue('b04', 'reads'), (950, 430), (1180, 430), CYAN)
    showcase(cv, t, shot('traffic-dark-top'), (1200, 250, 600, 375), [(cue('b04', 'reads'), (330, 100, 2070, 1294))], cue('b04', 'reads') - 0.2, en('b04') + 0.6, sample=True, yaw=(0.15, 0.08), reflect=0)
    pill(cv, 'The report, ready', 1500, 760, 30, a=ap(t, cue('b04', 'report'), 0.5), ic='file-chart-column', ic_col=GREEN)

def s_system(cv, t, t0, t1):
    # a04: an automated system; not magic, not a big team; agents with clear jobs, and a person who designed them well
    s0 = st('a04')
    cx, cy = W / 2, 520
    jobs = [('Leads', 'user-plus'), ('Posts', 'send'), ('Comments', 'message-square'), ('Students', 'graduation-cap'), ('Reports', 'file-chart-column'), ('Emails', 'mail')]
    ca = cue('a04', 'agents')
    for j, (lab, ic) in enumerate(jobs):
        ang = -math.pi / 2 + j * math.pi / 3 + t * 0.08
        x = cx + 360 * math.cos(ang); y = cy + 300 * math.sin(ang)
        node(cv, t, ca + j * 0.12, x, y, ic, lab, CYAN, size=100, lab_size=26)
        beam(cv, t, ca + 0.3 + j * 0.12, (cx, cy), (x, y), CYAN, a=0.6)
    from pieces import person
    cp = cue('a04', 'person')
    kk = ap(t, cp - 0.2, 0.5)
    cv.drawCircle(cx, cy, 110, paint(AMBER, 0.25 * kk, blur=50)); person(cv, cx, cy + 30, 1.8, AMBER, a=kk)
    text(cv, 'You, the designer', cx, cy + 150, 'inter-b', 30, INK, kk, align='center', shadow=0.8)
    gtext(cv, 'An automated system', cx, 150, 72, (INK, CYAN), a=ap(t, s0, 0.6))
    for j, (w_, lab) in enumerate((('magic', 'Not magic'), ('team', 'Not a big team'))):
        pill(cv, lab, 380 + j * 1160, 950, 28, a=ap(t, cue('a04', w_), 0.5), ic='x', ic_col=CORAL)

# ============ THE CLOUD UNDERNEATH + THREE LAYERS ============
def s_azure(cv, t, t0, t1):
    # b06-b08: Azure: App Service, Storage, AI Search, Communication Services, Entra; models in Foundry, Claude as building partner
    s0 = st('b06')
    node(cv, t, s0, W / 2, 230, None, 'Microsoft Azure', CYAN, size=170, logo_name='azure', lab_size=34)
    services = [('b06', 'app', 'server', 'App Service'), ('b06', 'storage', 'database', 'Storage'), ('b07', 'search', 'search', 'AI Search'),
                ('b07', 'emails', 'mail', 'Communication Services'), ('b07', 'entra', 'key-round', 'Entra sign-in')]
    for j, (lid, w_, ic, lab) in enumerate(services):
        c = cue(lid, w_) - 0.1; x = 260 + j * 350; y = 600
        node(cv, t, c, x, y, ic, lab, CYAN, size=120, lab_size=26)
        beam(cv, t, c, (W / 2, 330), (x, y - 70), CYAN, a=0.5)
    cf = cue('b08', 'foundry')
    k = ap(t, st('b08') - 0.2, 0.5)
    if k > 0.01:
        glass(cv, 420, 820, 1080, 170, r=40, a=k, edge=(VIOLET, CORAL))
        for j, (w_, lab, ic) in enumerate((('thinking', 'Thinking', 'brain'), ('writing', 'Writing', 'pen-line'), ('checking', 'Checking', 'shield-check'))):
            pill(cv, lab, 600 + j * 230, 860, 24, a=ap(t, cue('b08', w_), 0.4), ic=ic, ic_col=VIOLET)
        logo_tile(cv, logo('foundry'), 1240, 905, 100, a=ap(t, cf, 0.5), glow_col=VIOLET)
        text(cv, 'Foundry', 1240, 985, 'inter-s', 22, INK, ap(t, cf, 0.5), align='center')
        cc = cue('b08', 'claude')
        logo_tile(cv, logo('claude'), 1400, 905, 100, a=ap(t, cc, 0.5), glow_col=CORAL)
        text(cv, 'Claude', 1400, 985, 'inter-s', 22, INK, ap(t, cc, 0.5), align='center')
        text(cv, 'models in Microsoft Foundry, with Claude', 830, 950, 'inter-m', 26, MUTED, k, align='center')

def s_layers(cv, t, t0, t1):
    # k01, k03-k06: not memorising tools; three layers under every tool: cloud, model, agent framework
    s0 = st('k01')
    if t < st('k03') - 0.2:
        headline(cv, t, T, 'k01', 400, 80, ['How', 'did', 'I', 'learn', 'all', 'this?'])
        k = ap(t, cue('k01', 'memorising'), 0.5)
        for j in range(6):
            icon(cv, ('wrench', 'hammer', 'scissors', 'ruler', 'pen-tool', 'paintbrush')[j], 560 + j * 160, 620, 60, MUTED, a=k * 0.7)
        if k > 0:
            cv.drawLine(500, 620, 1420, 620, paint(CORAL, 0.9 * ap(t, cue('k01', 'not') , 0.5), stroke=6))
        return
    layers = [('k04', 'cloud', 'Cloud', 'where it lives, who uses it, what it costs', CYAN),
              ('k05', 'brain', 'Language model', "what it's good at, where it makes things up", VIOLET),
              ('k06', 'workflow', 'Agent framework', 'tools, memory, teams, and asking first', AMBER)]
    base_y = 760
    for j, (lid, ic, lab, sub, col) in enumerate(layers):
        c = st(lid) - 0.2
        if lid == 'k04': c = min(c, cue('k03', 'three'))
        if lid == 'k05': c = min(c, cue('k03', 'three') + 0.4)
        if lid == 'k06': c = min(c, cue('k03', 'three') + 0.8)
        kk = ap(t, c, 0.6)
        if kk <= 0.01: continue
        y = base_y - j * 170 - (1 - kk) * 60
        active = st(lid) - 0.2 <= t <= en(lid) + 0.3
        x0 = 560 - j * 0; w = 800
        glass(cv, x0, y, w, 140, r=28, a=kk, edge=(col, VIOLET), glow_col=col, glow_a=0.35 if active else 0.05, fill=0.12 if active else 0.06)
        icon(cv, ic, x0 + 80, y + 70, 64, col, a=kk, glow_a=0.4 if active else 0)
        text(cv, lab, x0 + 150, y + 64, 'inter-k', 44, INK, kk)
        text(cv, sub, x0 + 150, y + 108, 'inter-m', 26, MUTED, kk * (1 if active else 0.6))
    # the tool on top: just a new set of buttons
    ct = cue('k03', 'buttons')
    kk = ap(t, ct - 0.2, 0.5)
    glass(cv, 760, 180, 400, 110, r=24, a=kk, edge=(MUTED, MUTED))
    for j in range(5): cv.drawCircle(830 + j * 65, 235, 18, paint(MUTED, 0.6 * kk))
    text(cv, 'any new tool = new buttons', 960, 330, 'inter-m', 28, MUTED, kk, align='center')

def s_three_doors(cv, t, t0, t1):
    # k07: build for yourself, consult for a company, be useful in any team from day one; k08: what companies look for
    if t < st('k08') - 0.2:
        s0 = st('k07'); km = ap(t, s0, 0.5) * (1 - ap(t, cue('k07', 'yourself') - 0.3, 0.4))
        for j, (ic, col) in enumerate((('cloud', CYAN), ('brain', VIOLET), ('workflow', AMBER))):
            ang = j * 2.09 + t * 1.2; r = 160 * (1 - ap(t, s0 + 0.3, 1.5))
            icon(cv, ic, W / 2 + r * math.cos(ang), 480 + r * math.sin(ang), 90, col, a=km, glow_a=0.5)
        for j, (w_, ic, lab, col) in enumerate((('yourself', 'hammer', 'Build for yourself', CYAN), ('consult', 'briefcase', 'Consult for a company', VIOLET), ('team', 'users', 'Useful from day one', AMBER))):
            c = cue('k07', w_) - 0.1
            node(cv, t, c, 420 + j * 540, 480, ic, lab, col, size=190, lab_size=36)
        return
    s0 = st('k08')
    headline(cv, t, T, 'k08', 260, 64, ['What', 'companies', 'look', 'for', 'now'], cols=(INK, AMBER))
    cb = cue('k08', 'buttons')
    node(cv, t, cb, 600, 600, 'square-mouse-pointer', 'Knows the buttons', MUTED, size=170, a=1 - 0.6 * ap(t, cue('k08', 'see'), 0.5))
    if t > cue('k08', 'not'):
        from pieces import cross
        cross(cv, 600, 600, 120, p=ap(t, cue('k08', 'not') + 0.3, 0.4), col=CORAL, w=10)
    node(cv, t, cue('k08', 'see'), 1150, 600, 'eye', 'Sees the work', CYAN, size=170)
    node(cv, t, cue('k08', 'build'), 1550, 600, 'bot', 'Builds the agent', AMBER, size=190)
    beam(cv, t, cue('k08', 'build'), (1240, 600), (1440, 600), AMBER)

# ============ THE NEW ABCD ============
ABCD = [('A', 'Create', 'c02', 'creating', 'hammer', CYAN), ('B', 'Understand', 'c04', 'understanding', 'eye', VIOLET),
        ('C', 'Secure', 'c06', 'securing', 'shield', AMBER), ('D', 'Test', 'c08', 'testing', 'flask-conical', GREEN)]

def s_abcd(cv, t, t0, t1):
    # c01-c10: the new ABCD; each letter lights up when it is spoken, with what our assistant does
    c0 = st('c01')
    cn = cue('c01', 'new')
    words_in(cv, ['The', 'new', 'ABCD'], W / 2, 170, 78, t, [cn - 0.3, cn - 0.1, cn + 0.2], cols=(INK, AMBER))
    if t < cue('c01', 'abcd'):
        ka = ap(t, t0 + 0.3, 0.6)
        for j, ch in enumerate('ABCDEFG'):
            gtext(cv, ch, 420 + j * 180, 440 + 20 * math.sin(t * 1.5 + j), 110, (INK, MUTED), a=ka * (1 if j == 0 else 0.5))
    cur = None
    for j, (L, lab, lid, w_, ic, col) in enumerate(ABCD):
        c = cue(lid, w_) - 0.2
        appear = min(c, cue('c01', 'abcd') + 0.25 * j)
        if t < cue('c01', 'abcd'): continue
        k = pop(t, appear, 0.6)
        if k <= 0.01: continue
        active = (t >= c - 0.1) and (j == 3 or t < cue(ABCD[j + 1][2], ABCD[j + 1][3]) - 0.2)
        if t > st('c10') - 0.2: active = t >= cue('c10', ('create', 'understand', 'secure', 'test')[j]) - 0.2
        x = 330 + j * 420; y = 380; s = 230 if active else 190
        kk = clamp(k)
        glass(cv, x - s / 2, y - s / 2, s, s, r=s * 0.2, a=kk, edge=(col, VIOLET), fill=0.14 if active else 0.06, glow_col=col, glow_a=0.45 if active else 0.0)
        gtext(cv, L, x, y + s * 0.12, s * 0.46, (INK, col), 'inter-k', kk)
        icon(cv, ic, x + s * 0.32, y - s * 0.3, s * 0.18, col, a=kk * (1 if active else 0.6))
        text(cv, lab, x, y + s / 2 + 52, 'inter-k', 42 if active else 34, INK if active else MUTED, kk, align='center', shadow=0.7)
        if active and t < st('c10') - 0.2: cur = j
    # the example from our own assistant, under the active letter
    ex = {0: [('c02', 'job', 'A clear job', 'target'), ('c02', 'knowledge', 'The right knowledge', 'book-open'), ('c02', 'tools', 'The tools it needs', 'wrench'), ('c03', 'only', 'Only our own pages', 'file-text')],
          1: [('c04', 'why', 'Why it answered', 'circle-question-mark'), ('c05', 'form', 'Fills a fixed form', 'clipboard-list'), ('c05', 'list', 'Next step from our list', 'list-checks')],
          2: [('c06', 'touch', 'What it may touch', 'lock'), ('c06', 'trusting', 'Check what arrives', 'scan-search'), ('c07', 'approve', 'A person approves', 'user-check'), ('c07', 'list', 'Links from our list', 'link')],
          3: [('c08', 'every', 'Every change', 'refresh-cw'), ('c09', '27', '27 questions, every time', 'list-ordered'), ('c09', 'marked', 'Every answer marked', 'check-check')]}
    if cur is not None:
        for j, (lid, w_, lab, ic) in enumerate(ex[cur]):
            c = cue(lid, w_) - 0.1
            pill(cv, lab, 960 + (j - (len(ex[cur]) - 1) / 2) * 420, 820, 28, a=ap(t, c, 0.45), ic=ic, ic_col=ABCD[cur][5])
    c10 = cue('c10', 'none')
    gtext(cv, 'None of it starts with writing code', W / 2, 930, 52, (INK, AMBER), a=ap(t, c10, 0.6))

# ============ YOUR PATH ============
def s_concepts(cv, t, t0, t1):
    # w01 + w02: not becoming a programmer; understanding the concepts; the agent writes most code, you know what good looks like
    s0 = st('w01')
    node(cv, t, s0, 560, 430, 'code', 'Becoming a programmer', MUTED, size=170, a=1 - 0.6 * ap(t, cue('w01', 'concepts'), 0.5))
    if t > cue('w01', "isn't"):
        from pieces import cross
        cross(cv, 560, 430, 120, p=ap(t, cue('w01', "isn't"), 0.4), col=CORAL, w=10)
    node(cv, t, cue('w01', 'concepts'), 1360, 430, 'lightbulb', 'Understanding the concepts', AMBER, size=210)
    if t > st('w02') - 0.2:
        c = cue('w02', 'code')
        glass(cv, 360, 720, 560, 140, r=30, a=ap(t, c, 0.5), edge=(CYAN, VIOLET))
        icon(cv, 'bot', 440, 790, 60, CYAN, a=ap(t, c, 0.5)); text(cv, 'The agent writes the code', 490, 802, 'inter-b', 30, INK, ap(t, c, 0.5))
        c2 = cue('w02', 'good')
        glass(cv, 1000, 720, 560, 140, r=30, a=ap(t, c2, 0.5), edge=(AMBER, GREEN), glow_col=AMBER, glow_a=0.2)
        icon(cv, 'badge-check', 1080, 790, 60, AMBER, a=ap(t, c2, 0.5)); text(cv, 'You know what good looks like', 1130, 802, 'inter-b', 30, INK, ap(t, c2, 0.5))

def s_people(cv, t, t0, t1):
    # w03-w05: company (Monday report), freelancer (finished work), student (first interview)
    rows = [('w03', 'company', 'building-2', 'In a company', 'The Monday report, built and waiting', CYAN),
            ('w04', 'freelancer', 'laptop', 'As a freelancer', 'Sell finished work, not hours', VIOLET),
            ('w05', 'student', 'graduation-cap', 'As a student', 'Walk in with something real', AMBER)]
    for j, (lid, w_, ic, lab, sub, col) in enumerate(rows):
        c = cue(lid, w_) - 0.2
        x = 330 + j * 630
        active = st(lid) - 0.2 <= t <= en(lid) + 0.4
        kk = ap(t, c, 0.6)
        if kk <= 0.01: continue
        glass(cv, x - 270, 250, 540, 560, r=40, a=kk, edge=(col, VIOLET), glow_col=col, glow_a=0.3 if active else 0.0, fill=0.11 if active else 0.05)
        node(cv, t, c, x, 420, ic, None, col, size=170, ring=False)
        text(cv, lab, x, 600, 'inter-k', 44, INK, kk, align='center')
        para(cv, sub, x, 660, 'inter-m', 30, MUTED if not active else INK, kk, align='center', maxw=460)
        # a small concrete picture for each
        if j == 0 and t > cue('w03', 'inbox') - 0.2: icon(cv, 'mail-check', x, 770, 50, GREEN, a=ap(t, cue('w03', 'inbox'), 0.4))
        if j == 1 and t > cue('w04', 'burning') - 0.2: icon(cv, 'heart', x, 770, 50, CORAL, a=ap(t, cue('w04', 'burning'), 0.4))
        if j == 2 and t > cue('w05', 'explain') - 0.2: icon(cv, 'mic', x, 770, 50, AMBER, a=ap(t, cue('w05', 'explain'), 0.4))

def s_balance(cv, t, t0, t1):
    # w06 + w07: less of the work that drains you; finish on time, home with energy, a life outside the screen
    s0 = st('w06')
    # a balance scale
    cx, cy = W / 2, 420
    tilt = 0.18 * ap(t, cue('w06', 'matters'), 1.0)
    k = ap(t, s0, 0.6)
    cv.drawLine(cx, cy, cx, cy + 260, paint(INK, 0.7 * k, stroke=6))
    dx, dy = 340 * math.cos(tilt), 340 * math.sin(tilt)
    cv.drawLine(cx - dx, cy + dy, cx + dx, cy - dy, paint(INK, 0.8 * k, stroke=6))
    node(cv, t, s0 + 0.2, cx - dx, cy + dy + 110, 'battery-low', 'Less draining work', MUTED, size=130)
    node(cv, t, cue('w06', 'less'), cx + dx, cy - dy + 110, 'sparkles', 'More of what matters', AMBER, size=150)
    if t > st('w07') - 0.2:
        for j, (w_, ic, lab, col) in enumerate((('time', 'clock', 'Finish on time', CYAN), ('energy', 'battery-full', 'Home with energy', GREEN), ('life', 'sun', 'A life outside the screen', AMBER))):
            pill(cv, lab, 420 + j * 540, 900, 32, a=ap(t, cue('w07', w_) - 0.1, 0.5), ic=ic, ic_col=col)

# ============ WHAT WE OFFER ============
def s_offer(cv, t, t0, t1):
    # f01-f03: what you get: real corporate experience; certification done properly
    headline(cv, t, T, 'f01', 200, 78, ['What', 'you', 'get'], cols=(INK, AMBER))
    c = st('f02') - 0.1
    k = ap(t, c, 0.6)
    if k > 0.01:
        glass(cv, 140, 300, 780, 560, r=40, a=k, edge=(CYAN, VIOLET), glow_col=CYAN, glow_a=0.15)
        icon(cv, 'briefcase', 260, 400, 80, CYAN, a=k, glow_a=0.4)
        text(cv, 'Real corporate experience', 320, 415, 'inter-k', 40, INK, k)
        for j, (w_, lab, ic) in enumerate((('companies', 'Companies', 'building-2'), ('universities', 'Universities', 'school'), ('world', 'Teams around the world', 'globe'))):
            pill(cv, lab, 530, 540 + j * 100, 30, a=ap(t, cue('f02', w_), 0.4), ic=ic, ic_col=CYAN)
    c = st('f03') - 0.1
    k = ap(t, c, 0.6)
    if k > 0.01:
        glass(cv, 1000, 300, 780, 560, r=40, a=k, edge=(AMBER, VIOLET), glow_col=AMBER, glow_a=0.15)
        icon(cv, 'award', 1120, 400, 80, AMBER, a=k, glow_a=0.4)
        text(cv, 'Certification, done properly', 1180, 415, 'inter-k', 40, INK, k)
        cm = cue('f03', 'microsoft')
        logo_tile(cv, logo('microsoft-tile'), 1180, 580, 120, a=ap(t, cm, 0.5)); text(cv, 'Microsoft paths', 1180, 690, 'inter-s', 26, INK, ap(t, cm, 0.5), align='center')
        logo_tile(cv, logo('azure'), 1390, 580, 120, a=ap(t, cm + 0.2, 0.5)); text(cv, 'Azure AI', 1390, 690, 'inter-s', 26, INK, ap(t, cm + 0.2, 0.5), align='center')
        cc = cue('f03', 'claude')
        logo_tile(cv, logo('claude'), 1600, 580, 120, a=ap(t, cc, 0.5)); text(cv, 'Claude prep', 1600, 690, 'inter-s', 26, INK, ap(t, cc, 0.5), align='center')
        pill(cv, 'Taught by people who passed them', 1390, 790, 26, a=ap(t, cue('f03', 'passed'), 0.5), ic='badge-check', ic_col=GREEN)

def s_partner(cv, t, t0, t1):
    # f04: Gennoor is Certified in the Claude Partner Network.
    s0 = st('f04')
    k = pop(t, s0 - 0.1, 0.7)
    kk = clamp(k)
    im = img('/home/user/work/v2/logos/cpn-certified-horizontal.png')
    w = 900 * (0.8 + 0.2 * k); h = w * im.height() / im.width()
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(W / 2 - w / 2 - 30, 380 - h / 2 - 30, w + 60, h + 60), 30, 30), paint(CORAL, 0.35 * kk, blur=60))
    draw_img(cv, im, W / 2 - w / 2, 380 - h / 2, w, h, kk, radius=18)
    text(cv, 'Gennoor is Certified in the Claude Partner Network.', W / 2, 700, 'inter-b', 44, INK, ap(t, s0 + 0.3, 0.5), align='center', shadow=0.8)

def s_style(cv, t, t0, t1):
    # f05: the style: plain words, shown on screen step by step, simple to follow, stays with you
    s0 = st('f05')
    headline(cv, t, T, 'f05', 210, 76, ['The', 'style'], cols=(INK, VIOLET))
    steps = [('plain', 'message-square-text', 'Plain words', CYAN), ('screen', 'monitor-play', 'Shown on screen', VIOLET), ('step', 'footprints', 'Step by step', AMBER), ('stays', 'brain', 'It stays with you', GREEN)]
    for j, (w_, ic, lab, col) in enumerate(steps):
        c = cue('f05', w_) - 0.1
        node(cv, t, c, 330 + j * 420, 520, ic, lab, col, size=160, lab_size=32)
        if j: beam(cv, t, c - 0.1, (330 + (j - 1) * 420 + 90, 520), (330 + j * 420 - 90, 520), col)
    # the channel itself, small
    showcase(cv, t, shot('youtube-channel'), (660, 760, 600, 310), [(s0, (330, 380, 1050, 409))], cue('f05', 'simple') - 0.2, en('f05') + 0.6, reflect=0, yaw=(0.0, 0.0), pitch=0.15)

def s_free(cv, t, t0, t1):
    # f06: training like this usually costs companies a great deal; on our YouTube channel, it's free. f07: students get the same, with real projects
    s0 = st('f06')
    if t < st('f07') - 0.2:
        node(cv, t, s0, 520, 430, 'building-2', 'Companies pay a lot', MUTED, size=170)
        for j in range(5):
            y = 300 + ((t - s0) * 90 + j * 60) % 300
            icon(cv, 'coins', 380 + j * 70, y, 44, AMBER, a=0.6 * ap(t, cue('f06', 'costs'), 0.5))
        cy = cue('f06', 'youtube')
        showcase(cv, t, shot('youtube-channel'), (900, 220, 860, 445), [(cy, (190, 0, 1337, 690))], cy - 0.3, en('f07') + 3, yaw=(0.14, 0.08), reflect=0.08)
        cf = cue('f06', 'free')
        k = pop(t, cf - 0.05, 0.5)
        if k > 0.01: gtext(cv, 'FREE', 1330, 820, 170, (AMBER, CORAL), a=clamp(k), sweep=clamp((t - cf) / 1.2))
        return
    s1 = st('f07')
    from pieces import person
    k = ap(t, s1, 0.5)
    person(cv, 560, 520, 2.4, AMBER, a=k); icon(cv, 'graduation-cap', 560, 330, 80, AMBER, a=k)
    text(cv, 'Students', 560, 720, 'inter-k', 44, INK, k, align='center')
    beam(cv, t, cue('f07', 'same'), (680, 480), (1180, 480), CYAN)
    node(cv, t, cue('f07', 'same'), 1340, 450, 'building-2', 'The same training', CYAN, size=150)
    pill(cv, 'Real projects for your interviews', 1340, 740, 32, a=ap(t, cue('f07', 'projects'), 0.5), ic='folder-git-2', ic_col=GREEN)

# ============ HOW COURSES ARE MADE + COURSES ============
def s_design_course(cv, t, t0, t1):
    # m01: starts from something real we built and ran; m02: explained simply, build it in a lab, a quiz checks it
    s0 = st('m01')
    headline(cv, t, T, 'm01', 200, 72, ['How', 'we', 'design', 'a', 'course'], cols=(INK, CYAN))
    steps = [('m01', 'real', 'rocket', 'Something real we built', AMBER), ('m02', 'explained', 'message-square-text', 'Explained simply', CYAN),
             ('m02', 'lab', 'flask-conical', 'You build it in a lab', VIOLET), ('m02', 'quiz', 'list-checks', 'A quiz checks it', GREEN)]
    for j, (lid, w_, ic, lab, col) in enumerate(steps):
        c = cue(lid, w_) - 0.1
        x = 300 + j * 440
        node(cv, t, c, x, 560, ic, lab, col, size=170, lab_size=32)
        if j: beam(cv, t, c - 0.1, (x - 440 + 100, 560), (x - 100, 560), col)

def s_channel(cv, t, t0, t1):
    # y01: that's what our channel is for: we build things with you, step by step
    s0 = st('y01')
    showcase(cv, t, shot('youtube-channel'), (300, 150, 1320, 682), [(s0, (0, 0, 1527, 789)), (cue('y01', 'build'), (330, 380, 1050, 409))], s0 - 0.2, en('y01') + 0.6,
             callouts=[(cue('y01', 'build') + 0.2, 'We build it with you', (850, 560), (1650, 900), 'hammer'), (cue('y01', 'why'), 'Why each step matters', (500, 600), (330, 900), 'lightbulb')])

COURSES = [('y02', 'ai-103', 'azure', 'AI-103', 'Build and ship agents on Azure'), ('y03', 'ab-620', 'copilot-studio', 'AB-620', 'Agents with little code, Copilot Studio'),
           ('y04', 'ai-500', 'foundry', 'AI-500', 'Teams of agents, safely')]

def s_courses(cv, t, t0, t1):
    # y02-y06: the courses; y07 the forward deployed engineer
    for j, (lid, w_, lg, code, sub) in enumerate(COURSES):
        c = st(lid) - 0.2
        if t < c: continue
        active = st(lid) - 0.2 <= t <= en(lid) + 0.3
        x = 330 + j * 630; y = 330
        kk = ap(t, c, 0.6)
        glass(cv, x - 280, y - 120, 560, 420, r=36, a=kk, edge=(CYAN, VIOLET), glow_col=CYAN, glow_a=0.3 if active else 0, fill=0.11 if active else 0.05)
        logo_tile(cv, logo(lg), x, y, 130, a=kk)
        gtext(cv, code, x, y + 150, 62, (INK, CYAN), a=kk)
        para(cv, sub, x, y + 205, 'inter-m', 28, INK if active else MUTED, kk, align='center', maxw=460)
    c5 = st('y05') - 0.2
    if t > c5:
        for j, (w_, lab, ic, lg) in enumerate((('business', 'Agents that run a business', 'building-2', None), ('foundry', 'Foundry + Claude', None, 'claude'), ('engineers', 'Prompts to agents, for engineers', 'code', None))):
            c = cue('y05', w_) - 0.1
            if lg: pill(cv, lab, 520 + j * 450, 860, 28, a=ap(t, c, 0.5), logo_im=logo(lg))
            else: pill(cv, lab, 480 + j * 480, 860, 28, a=ap(t, c, 0.5), ic=ic, ic_col=AMBER)
    c6 = st('y06') - 0.2
    if t > c6:
        for j, (w_, lab, ic) in enumerate((('foundations', 'AI foundations', 'layers'), ('strategy', 'Strategy', 'compass'), ('governance', 'Governance', 'scale'))):
            pill(cv, lab, 560 + j * 400, 960, 28, a=ap(t, cue('y06', w_), 0.5), ic=ic, ic_col=VIOLET)

def s_fde(cv, t, t0, t1):
    # y07: building towards roles like the forward deployed engineer: sits with a team, understands their work, builds the agents
    s0 = st('y07')
    gtext(cv, 'Forward deployed engineer', W / 2, 230, 78, (INK, AMBER), a=ap(t, s0, 0.6))
    pill(cv, 'Where we are building towards', W / 2, 310, 28, a=ap(t, s0 + 0.4, 0.5), ic='route', ic_col=AMBER)
    from pieces import person
    for j, (w_, ic, lab, col) in enumerate((('sits', 'users', 'Sits with a team', CYAN), ('understands', 'eye', 'Understands their work', VIOLET), ('builds', 'bot', 'Builds the agents', AMBER))):
        c = cue('y07', w_) - 0.1
        node(cv, t, c, 440 + j * 520, 600, ic, lab, col, size=180, lab_size=34)
        if j: beam(cv, t, c, (440 + (j - 1) * 520 + 100, 600), (440 + j * 520 - 100, 600), col)

# ============ TRAINERS + WHAT'S NEXT ============
def s_trainers(cv, t, t0, t1):
    # g01: not stopping at Azure; a pool of trainers. g02: who they are
    s0 = st('g01')
    k = ap(t, s0, 0.5)
    m = ap(t, cue('g01', 'pool') - 0.4, 0.8)
    ax, ay, asz = W / 2 + (260 - W / 2) * m, 480 + (230 - 480) * m, 220 - 120 * m
    logo_tile(cv, logo('azure'), ax, ay, asz, a=k, glow_col=CYAN)
    text(cv, 'and not stopping at Azure', ax, ay + asz / 2 + 50 - 10 * m, 'inter-s', 40 - 14 * m, MUTED, k, align='center')
    gtext(cv, 'A pool of trainers', W / 2, 220, 80, (INK, CYAN), a=ap(t, cue('g01', 'pool'), 0.6))
    people = [('infrastructure', 'server', 'Infrastructure'), ('security', 'shield', 'Security'), ('ai', 'brain', 'AI'), ('cybersecurity', 'shield-alert', 'Cybersecurity experts'),
              ('instructional', 'pencil-ruler', 'Instructional designers'), ('global', 'building-2', 'People in leading global companies'), ('microsoft', None, 'Microsoft trainers'),
              ('google', 'cloud', 'Google Cloud certified trainer'), ('aws', 'cloud-cog', 'AWS instructor')]
    from pieces import person
    for j, (w_, ic, lab) in enumerate(people):
        c = cue('g02', w_) - 0.1
        col = (CYAN, VIOLET, AMBER)[j % 3]
        x = 300 + (j % 3) * 660; y = 430 + (j // 3) * 190
        kk = ap(t, c, 0.5)
        if kk <= 0.01: continue
        glass(cv, x - 280, y - 70, 560, 140, r=30, a=kk, edge=(col, VIOLET))
        cv.drawCircle(x - 200, y, 46, paint(col, 0.2 * kk))
        if ic: icon(cv, ic, x - 200, y, 50, col, a=kk)
        else: draw_img(cv, logo('microsoft-tile'), x - 230, y - 30, 60, 60, kk, radius=10)
        para(cv, lab, x - 130, y + 12, 'inter-b', 30, INK, kk, align='left', maxw=380)

def s_next(cv, t, t0, t1):
    # g03: coming next: Google Cloud, AWS, open source models, LangGraph, more Claude, a full course on Rattle
    s0 = st('g03')
    gtext(cv, 'Coming next', W / 2, 200, 84, (INK, AMBER), a=ap(t, s0, 0.6))
    items = [('google', 'Google Cloud', 'cloud', None), ('aws', 'AWS', 'cloud-cog', None), ('open', 'Open source models', 'boxes', None),
             ('langgraph', 'LangGraph', 'git-fork', None), ('claude', 'More on Claude', None, 'claude'), ('rattle', 'A full course on Rattle', 'shield-check', None)]
    cx, cy = W / 2, 600
    for j, (w_, lab, ic, lg) in enumerate(items):
        c = cue('g03', w_) - 0.1
        ang = -math.pi / 2 + j * math.pi / 3
        x = cx + 560 * math.cos(ang); y = cy + 290 * math.sin(ang)
        if lg: node(cv, t, c, x, y, None, lab, CORAL, size=120, logo_name=lg, lab_size=30)
        else: node(cv, t, c, x, y, ic, lab, (CYAN, AMBER, VIOLET, GREEN, CORAL, AMBER)[j], size=120, lab_size=30)
    k = ap(t, s0 + 0.3, 0.6)
    cv.drawCircle(cx, cy, 90, paint(AMBER, 0.25 * k, blur=40))
    icon(cv, 'plus', cx, cy, 90, AMBER, a=k, sw=3)

def s_ask(cv, t, t0, t1):
    # y08: tell us in the comments what to teach; y09: my one ask
    if t < st('y09') - 0.2:
        s0 = st('y08')
        glass(cv, 460, 300, 1000, 200, r=40, a=ap(t, s0, 0.5), edge=(CYAN, VIOLET))
        icon(cv, 'message-square-plus', 580, 400, 80, CYAN, a=ap(t, s0, 0.5), glow_a=0.4)
        text(cv, typed_s('Please teach us…', clamp((t - s0 - 0.3) / 1.2)), 660, 415, 'inter-b', 46, INK, ap(t, s0, 0.5))
        node(cv, t, cue('y08', 'build'), W / 2, 720, 'hammer', "We'll build it for you", AMBER, size=170, lab_size=36)
        return
    s0 = st('y09')
    headline(cv, t, T, 'y09', 260, 72, ['My', 'one', 'ask'], cols=(INK, AMBER))
    node(cv, t, cue('y09', 'next'), 520, 560, 'wrench', "Not just the next tool", MUTED, size=150)
    node(cv, t, cue('y09', 'understand'), W / 2, 560, 'bot', 'Understand agents', CYAN, size=190)
    node(cv, t, cue('y09', 'life'), 1400, 560, 'sun', 'Carry your life', AMBER, size=170)
    beam(cv, t, cue('y09', 'carry'), (1060, 560), (1300, 560), AMBER)

def s_close(cv, t, t0, t1):
    # e01: everything free on YouTube; the full course in our playlist; visit our website; see you inside
    s0 = st('e01')
    showcase(cv, t, shot('youtube-channel'), (220, 130, 1000, 517), [(s0, (0, 0, 1527, 789))], s0 - 0.2, None, yaw=(-0.14, -0.1), reflect=0.1)
    pill(cv, 'Free on YouTube', 720, 720, 34, a=ap(t, cue('e01', 'free'), 0.5), ic='youtube', ic_col=CORAL)
    pill(cv, 'Full course in the playlist', 720, 810, 34, a=ap(t, cue('e01', 'playlist'), 0.5), ic='list-video', ic_col=AMBER)
    cw = cue('e01', 'website')
    k = ap(t, cw - 0.2, 0.6)
    lg = img('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-dark-bright_1200x410_email-signature.png')
    if k > 0.01:
        glass(cv, 1300, 330, 500, 300, r=36, a=k, edge=(CYAN, AMBER), glow_col=CYAN, glow_a=0.2)
        draw_img(cv, lg, 1340, 380, 420, 420 * lg.height() / lg.width(), k)
        gtext(cv, 'gennoor.com', 1550, 590, 50, (INK, CYAN), a=k)
    gtext(cv, "See you inside", W / 2, 990, 64, (INK, AMBER), a=ap(t, cue('e01', 'inside'), 0.6), sweep=clamp((t - cue('e01', 'inside') - 0.4) / 1.5))
    pill(cv, 'Gennoor is Certified in the Claude Partner Network.', 1550, 720, 20, a=ap(t, cw + 0.4, 0.5), logo_im=logo('claude'))

# ============ chapter cards ============
CHAPTERS = {'why': ('1', 'Why we are here'), 'tools': ('2', 'Concepts beat tools'), 'build': ('3', 'Build with agents'), 'runs': ('4', 'A business that runs itself'),
            'cloud': ('5', 'The cloud underneath'), 'abcd': ('6', 'The new ABCD'), 'path': ('7', 'Your path'), 'offer': ('8', 'What you get'),
            'courses': ('9', 'How we teach'), 'next': ('10', "What's next")}

def chapter_card(cv, t):
    for name, (num, title) in CHAPTERS.items():
        b = T.bb[name]; c = b['start'] - 0.9
        if c - 0.2 <= t <= c + 2.6:
            k = ap(t, c, 0.5) * (1 - ap(t, c + 2.0, 0.6))
            glass(cv, 70, 60, 520, 110, r=30, a=k, edge=(AMBER, VIOLET))
            gtext(cv, num, 140, 140, 64, (AMBER, CORAL), a=k)
            text(cv, title, 210, 130, 'inter-b', 34, INK, k, shadow=0.6)
            text(cv, 'TURNING POINT', 212, 92, 'inter-s', 16, MUTED, k, spacing=2)

# ============ order ============
def SC(fn, at): return (at, fn)
ORDER = [
    SC(s_apple, 0.0), SC(s_a_is_agent, st('op02') - 0.2), SC(s_what_agent, st('h04') - 0.2), SC(s_three_builds, st('op03') - 0.2),
    SC(s_own, T.bb['own']['start'] - 0.3),
    SC(s_journey, T.bb['journey']['start'] - 0.4),
    SC(s_why, T.bb['why']['start'] - 0.5), SC(s_rattle, st('s03') - 0.3), SC(s_design, st('s04') - 0.3), SC(s_skill_stays, st('s05') - 0.3),
    SC(s_treadmill, T.bb['tools']['start'] - 0.5), SC(s_sell_work, st('t04') - 0.3), SC(s_shift, st('t05') - 0.3), SC(s_question, st('t06') - 0.3), SC(s_game, st('t07') - 0.3),
    SC(s_r01, T.bb['build']['start'] - 0.5), SC(s_website, st('r02') - 0.3), SC(s_assistant, st('r03') - 0.3), SC(s_studio, st('r04') - 0.3), SC(s_course, st('r05') - 0.3),
    SC(s_lesson, st('r06') - 0.3), SC(s_built_it, st('r07') - 0.3),
    SC(s_admin, T.bb['runs']['start'] - 0.5), SC(s_leads, st('a02') - 0.3), SC(s_learners, st('a03') - 0.3), SC(s_jobs, st('b02') - 0.3), SC(s_comments, st('b03') - 0.3),
    SC(s_numbers, st('b04') - 0.3), SC(s_system, st('a04') - 0.3),
    SC(s_azure, T.bb['cloud']['start'] - 0.5), SC(s_layers, st('k01') - 0.3), SC(s_three_doors, st('k07') - 0.3),
    SC(s_abcd, T.bb['abcd']['start'] - 0.5),
    SC(s_concepts, T.bb['path']['start'] - 0.5), SC(s_people, st('w03') - 0.3), SC(s_balance, st('w06') - 0.3),
    SC(s_offer, T.bb['offer']['start'] - 0.5), SC(s_partner, st('f04') - 0.3), SC(s_style, st('f05') - 0.3), SC(s_free, st('f06') - 0.3),
    SC(s_design_course, T.bb['courses']['start'] - 0.5), SC(s_channel, st('y01') - 0.3), SC(s_courses, st('y02') - 0.3), SC(s_fde, st('y07') - 0.3),
    SC(s_trainers, T.bb['next']['start'] - 0.5), SC(s_next, st('g03') - 0.3), SC(s_ask, st('y08') - 0.3),
    SC(s_close, T.bb['close']['start'] - 0.5),
]
ORDER.sort(key=lambda x: x[0])

def warmth(t): return clamp((t - 300) / 500) * 0.8

def energy(t):
    for name in ('op', 'offer', 'next', 'close'):
        b = T.bb[name]
        if b['start'] - 1 <= t <= b['end'] + 1: return 0.8
    return 0.3

def road(t):
    v = 0.0
    for name in ('op', 'own', 'journey', 'close'):
        b = T.bb[name]
        v = max(v, ap(t, b['start'] - 1.5, 1.0) * (1 - ap(t, b['end'] + 0.5, 1.0)))
    return 0.6 * v
