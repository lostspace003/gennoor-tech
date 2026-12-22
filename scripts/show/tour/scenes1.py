"""Part 1 and 2: the alphabet, and why tools are not enough."""
import math
from kit import *
from pieces import *
from timeline import start, end, cue

def s_alphabet(cv, t, t0, t1):
    # h01, h02: A is for apple, B is for ball; a row of blocks from childhood
    tA = cue('h01', 'A', 1); tB = cue('h01', 'B', 1); tAl = cue('h01', 'alphabet')
    kicker(cv, 'Once upon a time', 190, t0 + 0.3, t)
    # alphabet strip arrives on "alphabet"
    letters = 'ABCDEFGHIJ'
    for i, ch in enumerate(letters):
        q = pop(t, 1.0 + i * 0.25, 0.6)
        if q > 0 and ch not in 'AB':
            x = 260 + i * 156; letter_block(cv, ch, x, 900, 84, [CORAL, GOLD, TEAL, SKY, VIOLET, GREEN, ROSE][i % 7], a=0.55 * clamp(q), tilt=math.sin(i) * 0.05)
    qa = pop(t, tA, 0.6); qb = pop(t, tB, 0.6)
    letter_block(cv, 'A', 700, 440 - (1 - clamp(qa)) * 300, 230, CORAL, a=clamp(qa * 2), tilt=-0.05)
    if qa > 0:
        tile(cv, 'apple', 700, 680, 110, '#ff6b6b', t=lin(t, tA + 0.35, 0.8), label='apple', lab_size=34)
    letter_block(cv, 'B', 1220, 440 - (1 - clamp(qb)) * 300, 230, SKY, a=clamp(qb * 2), tilt=0.05)
    if qb > 0:
        # a ball: circle with seams
        q = ap(t, tB + 0.35, 0.8); bx, by = 1220, 680 + math.sin(t * 4) * 6 * q
        glow(cv, bx, by, 60, SKY, 0.25 * q); circle(cv, bx, by, 44, SKY, q, stroke=5)
        curve(cv, (bx - 44, by), (bx - 15, by - 30), (bx + 15, by + 30), (bx + 44, by), SKY, 5, q, q)
        text(cv, 'ball', bx, by + 98, 'inter-s', 34, INK, q, 'center', shadow=0.4)
    # h02: every one of us started this way
    q2 = ap(t, start('h02'), 0.8)
    if q2 > 0:
        text(cv, 'how every one of us started', W / 2, 1020, 'hand', 52, GOLD, q2, 'center', shadow=0.5)

def s_agent_flip(cv, t, t0, t1):
    # h03: children today... in their world, A is for agent (the A block turns over to the bot)
    ty = cue('h03', 'children'); tA = cue('h03', 'agent')
    kicker(cv, 'Today', 190, t0 + 0.2, t, col=TEAL)
    # children: three small people under a rising light
    for i in range(3):
        q = pop(t, ty + i * 0.12, 0.6)
        if q > 0: person(cv, 330 + i * 120, 820, 90 - i * 8, MUTED, clamp(q) * 0.8)
    flip = eio(lin(t, tA - 0.5, 1.0))
    glow(cv, 960, 520, 260, TEAL, 0.25 * flip)
    letter_block(cv, 'A', 960, 500, 300, CORAL, flip=flip, back_icon='bot', back_col=TEAL, a=1.0)
    q = ap(t, tA + 0.3, 0.8)
    text(cv, 'A is for', 960, 800, 'serif-i', 64, INK, q, 'center', shadow=0.6)
    text(cv, 'Agent', 960, 900, 'serif', 112, GOLD, ap(t, tA + 0.6, 0.8), 'center', shadow=0.6)

def s_what_agent(cv, t, t0, t1):
    # h04: not a chatbot that only talks; understands a goal, uses tools, gets real work done
    tc = cue('h04', 'chatbot'); tg = cue('h04', 'goal'); tt = cue('h04', 'tools'); tw = cue('h04', 'work')
    # left: a chat bubble that only talks
    q = pop(t, tc - 0.2, 0.6)
    if q > 0:
        card(cv, 160, 330, 420, 260, clamp(q) * 0.95, '#ffffff')
        for i in range(3):
            circle(cv, 300 + i * 70, 460, 16, '#9ca3af', clamp(q) * (0.5 + 0.5 * math.sin(t * 6 + i)))
        text(cv, 'only talks', 370, 660, 'hand', 52, MUTED, clamp(q), 'center', shadow=0.4)
        cross(cv, 370, 460, 120, p=lin(t, tc + 0.9, 0.6), a=0.9)
    # right: goal -> tools -> done
    xs = [860, 1180, 1500]
    tile(cv, 'target', xs[0], 460, 150, GOLD, t=lin(t, tg - 0.15, 0.9), label='a goal', lab_size=34)
    line(cv, [(xs[0] + 90, 460), (xs[1] - 90, 460)], INK, 5, ap(t, tt - 0.3, 0.5), 0.7, arrow=True)
    tile(cv, 'wrench', xs[1], 460, 150, SKY, t=lin(t, tt - 0.15, 0.9), label='uses tools', lab_size=34)
    line(cv, [(xs[1] + 90, 460), (xs[2] - 90, 460)], INK, 5, ap(t, tw - 0.4, 0.5), 0.7, arrow=True)
    tile(cv, 'badge-check', xs[2], 460, 150, GREEN, t=lin(t, tw - 0.15, 0.9), label='work done', lab_size=34)
    q2 = ap(t, tw + 0.5, 0.8)
    if q2 > 0:
        icon(cv, 'bot', 1180, 760, 120, TEAL, p=q2, glow_a=0.6)
        text(cv, 'an agent', 1180, 870, 'serif', 56, INK, q2, 'center', shadow=0.6)

def s_tour_map(cv, t, t0, t1):
    # h05: the next few minutes; h06: not theory, not slides, a tour of what I built
    tm = cue('h05', 'minutes'); tu = cue('h05', 'useful'); tth = cue('h06', 'theory'); ts = cue('h06', 'slides'); tb = cue('h06', 'built'); tr = cue('h06', 'tour')
    # a winding route with four stops
    pts = [(220, 820), (520, 640), (860, 760), (1200, 560), (1560, 660), (1740, 420)]
    q = ap(t, tm - 0.3, 2.2)
    for (a_, b_) in zip(pts, pts[1:]):
        pass
    path_pts = pts
    line(cv, path_pts, GOLD, 6, q, 0.8, dash=[18, 14])
    stops = [('globe', 'website', SKY), ('book-open', 'Learning Studio', TEAL), ('chart-line', 'analytics', VIOLET), ('cloud', 'Azure', '#7fb7ff')]
    for i, (ic, lab, col) in enumerate(stops):
        x, y = pts[i + 1]; tile(cv, ic, x, y - 10, 150, col, t=lin(t, tm + 0.3 + i * 0.45, 0.8), label=lab, lab_size=30)
    # a small light travelling the route
    if q > 0:
        k = min(len(pts) - 2, int(q * (len(pts) - 1))); f = q * (len(pts) - 1) - k
        x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f; y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f
        glow(cv, x, y, 40, GOLD, 0.7); circle(cv, x, y, 10, '#fff3c4')
    headline(cv, 'the most useful thing to learn this year', 230, tu - 0.2, t, 58, 'serif-i', INK)
    # h06: theory and slides crossed out, then the tour begins
    a6 = ap(t, tth - 0.3, 0.5) * (1 - ap(t, tb, 0.6))
    if a6 > 0:
        for i, (ic, lab, tt_) in enumerate([('file-text', 'theory', tth), ('layers', 'slides', ts)]):
            x = 760 + i * 400; rrect(cv, x - 150, 330, 300, 200, 26, '#0b1030', 0.75 * a6)
            icon(cv, ic, x, 410, 80, MUTED, a=a6); text(cv, lab, x, 500, 'inter-s', 32, MUTED, a6, 'center')
            cross(cv, x, 430, 70, p=lin(t, tt_ + 0.2, 0.5), a=a6)

def s_tools_treadmill(cv, t, t0, t1):
    # t01..t03: pick a tool, learn its buttons, it changes, start again; book knowledge goes out of date
    tl = cue('t02', 'tool'); tbt = cue('t02', 'buttons'); tch = cue('t02', 'changes'); trp = cue('t02', 'replaces')
    ta = cue('t03', 'again'); tc = cue('t03', 'certificate'); tbk = cue('t03', 'book'); td = cue('t03', 'date')
    headline(cv, 'how most of us learn technology', 190, t0 + 0.3, t, 54, 'serif-i', INK)
    person(cv, 300, 640, 180, INK, ap(t, t0 + 0.6, 0.8))
    # tool windows that slide in one after another and get replaced
    cycles = [tl, trp, ta]
    for k, tk in enumerate(cycles):
        q = ap(t, tk - 0.2, 0.7); out = ap(t, cycles[k + 1] - 0.1, 0.6) if k + 1 < len(cycles) else 0
        if q <= 0 or out >= 1: continue
        x = 620 + 260 * (1 - q) - 500 * out; a = q * (1 - out)
        col = [SKY, VIOLET, TEAL][k]
        card(cv, x, 380, 520, 330, a, '#f6f5f1')
        rrect(cv, x, 380, 520, 46, 22, col, a)
        for j in range(6):
            bq = ap(t, tbt + j * 0.12 + k * 3, 0.4) if k == 0 else 1.0
            rrect(cv, x + 30 + (j % 3) * 160, 460 + (j // 3) * 110, 140, 80, 14, col, 0.3 * a * bq)
            rrect(cv, x + 30 + (j % 3) * 160, 460 + (j // 3) * 110, 140, 80, 14, col, 0.8 * a * bq, stroke=2)
        if k == 0:
            rot = ap(t, tch - 0.1, 0.5) * (1 - ap(t, trp, 0.3))
            if rot > 0: text(cv, 'new version', x + 260, 360, 'hand', 44, CORAL, rot, 'center', shadow=0.4)
    # the loop: new tool, new buttons, new certificate
    q = ap(t, ta - 0.3, 0.7)
    if q > 0:
        cv.save(); cv.translate(1520, 520); cv.rotate((t - ta) * 60 * q)
        icon(cv, 'refresh-cw', 0, 0, 150, GOLD, p=q, a=q, sw=1.8); cv.restore()
        tile(cv, 'badge-check', 1520, 760, 100, MUTED, t=lin(t, tc - 0.2, 0.7), label='new certificate', lab_size=28)
    qb = ap(t, tbk - 0.2, 0.7)
    if qb > 0:
        old = ap(t, td - 0.4, 1.2)
        col = mix(SKY, '#a08a5a', old)
        tile(cv, 'book-open', 1180, 790, 120, col, t=lin(t, tbk - 0.2, 0.8), label='out of date' if old > 0.5 else 'book knowledge', lab_size=28, lab_col=mix(INK, '#d9b27a', old))

def s_sell_work(cv, t, t0, t1):
    # t04: the next big businesses won't sell a tool, they'll sell the work, done. t05: tool helps; agent does; you decide
    tt = cue('t04', 'tool'); tw = cue('t04', 'work'); ts = cue('t05', 'shift'); th = cue('t05', 'helps'); td = cue('t05', 'does'); tdc = cue('t05', 'decide')
    kicker(cv, 'Someone put it well', 170, t0 + 0.2, t)
    qq = ap(t, t0 + 0.1, 0.6) * (1 - ap(t, tt - 0.3, 0.5))
    text(cv, '“', 960, 560, 'serif', 360, GOLD, qq * 0.9, 'center', shadow=0.5)
    q1 = pop(t, tt - 0.2); q2 = pop(t, tw - 0.2)
    off = ap(t, ts - 0.2, 0.8)
    yb = 430 - off * 120
    # two price-tag-free boxes: "a tool" and "the work, done"
    if q1 > 0:
        card(cv, 420, yb, 420, 250, clamp(q1), glass=True); icon(cv, 'wrench', 630, yb + 105, 100, MUTED, a=clamp(q1))
        text(cv, 'a tool', 630, yb + 215, 'serif', 50, MUTED, clamp(q1), 'center'); cross(cv, 630, yb + 125, 90, p=lin(t, tw - 0.1, 0.5), a=0.85 * clamp(q1) * (1 - off))
    if q2 > 0:
        card(cv, 1080, yb, 420, 250, clamp(q2), glass=True); glow(cv, 1290, yb + 105, 90, GOLD, 0.35 * clamp(q2))
        icon(cv, 'package-check' if False else 'circle-check', 1290, yb + 105, 100, GOLD, a=clamp(q2), p=clamp(q2), glow_a=0.6)
        text(cv, 'the work, done', 1290, yb + 215, 'serif', 50, GOLD, clamp(q2), 'center')
    # t05: tool helps you do a task / agent does it, you decide
    if off > 0:
        y = 700
        tile(cv, 'hammer', 560, y, 110, MUTED, t=lin(t, th - 0.4, 0.8)); person(cv, 700, y + 10, 120, MUTED, ap(t, th - 0.3, 0.6))
        text(cv, 'helps you do it', 630, y + 130, 'inter-s', 32, MUTED, ap(t, th, 0.6), 'center')
        tile(cv, 'bot', 1220, y, 110, TEAL, t=lin(t, td - 0.4, 0.8))
        q = ap(t, tdc - 0.4, 0.6); person(cv, 1370, y + 10, 120, GOLD, q); icon(cv, 'lightbulb', 1370, y - 85, 60, GOLD, p=q, a=q, glow_a=0.6)
        text(cv, 'does it, and you decide', 1290, y + 130, 'inter-s', 32, INK, ap(t, td, 0.6), 'center')

def s_question(cv, t, t0, t1):
    # t06: no longer "which tool should I learn?" but "do I understand how the work gets done, so I can hand it to an agent?"
    # t07: tools come and go; the agentic way keeps you in the game
    tq = cue('t06', 'which'); tq2 = cue('t06', 'understand'); th = cue('t06', 'hand'); tc = cue('t07', 'come'); tg = cue('t07', 'game')
    out6 = ap(t, start('t07') - 0.2, 0.6)
    a = 1 - out6
    if a > 0:
        q = pop(t, t0 + 0.2)
        if q > 0:
            card(cv, 380, 300, 1160, 150, clamp(q) * a, glass=True)
            text(cv, 'Which tool should I learn?', 960, 395, 'serif', 64, MUTED, clamp(q) * a, 'center')
            line(cv, [(470, 372), (1450, 372)], CORAL, 8, lin(t, tq2 - 0.6, 0.6), a)
        q2 = pop(t, tq2 - 0.3)
        if q2 > 0:
            card(cv, 300, 520, 1320, 190, clamp(q2) * a, '#fff8e6')
            text(cv, 'Do I understand how the work gets done?', 960, 600, 'serif', 60, DARK, clamp(q2) * a, 'center')
            q3 = ap(t, th - 0.3, 0.6)
            text(cv, 'so I can hand it to an agent', 960, 670, 'hand', 50, '#b4532a', q3 * a, 'center')
    if out6 > 0:
        # tools drift past and fade; the loop with the agent stays steady in the middle
        names = ['laptop', 'search', 'file-spreadsheet', 'message-square', 'terminal', 'globe', 'mail', 'database', 'code']
        for i, n in enumerate(names):
            ph = (t - tc) * 140 + i * 230
            x = -200 + (ph % 2400); y = 300 + (i % 3) * 230
            fa = out6 * 0.55 * (1 - abs(x - 960) / 1100)
            icon(cv, n, x, y, 70, MUTED, a=max(0, fa), sw=1.6)
        q = ap(t, start('t07') + 0.4, 0.9)
        cv.save(); cv.translate(960, 560); cv.rotate((t - tc) * 25)
        circle(cv, 0, 0, 190, GOLD, 0.8 * q, stroke=6); circle(cv, 190, 0, 12, GOLD, q); cv.restore()
        glow(cv, 960, 560, 160, TEAL, 0.25 * q); icon(cv, 'bot', 960, 560, 150, TEAL, p=q, a=q, glow_a=0.6)
        text(cv, 'the agentic way of working', 960, 860, 'serif', 60, INK, ap(t, tg - 1.4, 0.8), 'center', shadow=0.6)
        text(cv, 'keeps you in the game', 960, 930, 'hand', 54, GOLD, ap(t, tg - 0.5, 0.8), 'center', shadow=0.5)
