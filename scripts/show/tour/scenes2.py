"""Part 3 and 4: the tour of what was built, and behind the scenes."""
import math
from kit import *
from pieces import *
from timeline import start, end, cue

SH = '/home/user/work/tour/shots/'
BX, BY_, BW, BH = 330, 120, 1260, 790     # the browser frame

def callout(cv, ic, lab, x, y, col, t, t0, w=420):
    q = pop(t, t0, 0.6)
    if q <= 0: return
    a = clamp(q * 2); w = text_w(lab, font('inter-s', 30)) + 130
    cv.save(); cv.translate(x, y); cv.scale(q, q)
    rrect(cv, 0, -48, w, 96, 48, '#101634', 0.92 * a, shadow=0.4); rrect(cv, 0, -48, w, 96, 48, col, 0.8 * a, stroke=2.5)
    circle(cv, 48, 0, 34, col, 0.22 * a); icon(cv, ic, 48, 0, 40, col, a=a, p=clamp(q * 1.2))
    text(cv, lab, 96, 11, 'inter-s', 30, INK, a)
    cv.restore()

def s_open_laptop(cv, t, t0, t1):
    tb = cue('r01', 'built'); ta = cue('r01', 'agents')
    headline(cv, 'Let me show you', 230, t0 + 0.2, t, 76, 'serif', INK)
    q = ap(t, t0 + 0.5, 1.0)
    glow(cv, 960, 560, 260, SKY, 0.2 * q)
    icon(cv, 'laptop', 960, 560, 330, INK, p=q, a=q, sw=1.4, glow_a=0.35)
    person(cv, 650, 640, 170, GOLD, ap(t, tb - 0.2, 0.6))
    qb = pop(t, ta - 0.3, 0.6)
    if qb > 0: tile(cv, 'bot', 1270, 600, 150, TEAL, t=lin(t, ta - 0.3, 0.8))
    text(cv, 'built with agents', 960, 900, 'hand', 64, GOLD, ap(t, ta, 0.7), 'center', shadow=0.5)

def frame_in(t, t0): return ap(t, t0 + 0.1, 0.7)

def s_site(cv, t, t0, t1):
    shots = [SH + s for s in ('home-0.jpg', 'home-1.jpg', 'home-2.jpg', 'blog-0.jpg', 'blog-1.jpg')]
    times = [cue('r02', 'design'), cue('r02', 'catalogue'), cue('r02', 'blog'), cue('r02', 'managers')]
    a = frame_in(t, t0)
    browser(cv, BX, BY_ + (1 - a) * 60, BW, BH, shots, times, 'gennoor.com', a)
    cx = 900 + 300 * math.sin(t * 0.6); cy = 560 + 140 * math.cos(t * 0.45)
    cursor(cv, cx, cy, a * 0.95)
    callout(cv, 'bot', 'an agent drafts it every day', 1180, 960, TEAL, t, cue('r02', 'drafts') - 0.2, 470)

def s_chat(cv, t, t0, t1):
    a = frame_in(t, t0)
    browser(cv, BX, BY_, BW, BH, [SH + 'chat-0.jpg'], [], 'gennoor.com', a, zoom=(cue('r03', 'assistant') - 0.2, 0.85, 0.72, 1.55))
    callout(cv, 'book-open', 'answers from our own pages', 70, 820, SKY, t, cue('r03', 'pages') - 0.3, 470)
    callout(cv, 'shield-check', 'plain code checks every answer', 70, 950, GREEN, t, cue('r03', 'checks') - 0.3, 500)

def s_studio(cv, t, t0, t1):
    shots = [SH + s for s in ('studio-0.jpg', 'studio-1.jpg', 'studio-2.jpg')]
    times = [cue('r04', 'courses') - 0.2, cue('r04', 'shelves') - 0.1]
    a = frame_in(t, t0)
    browser(cv, BX, BY_, BW, BH, shots, times, 'gennoor.com/studio', a)
    # highlight the filters bar when it is mentioned (on the shelves screen it is at the top)
    tf = cue('r04', 'filters'); q = ap(t, tf - 0.1, 0.5)
    if q > 0:
        x0 = BX + 6 + BW * 0.21; y0 = BY_ + BH * 0.065 + 4; w = BW * 0.73; h = 100
        rrect(cv, x0, y0, w, h, 16, GOLD, q, stroke=5)
        chip(cv, 'filters stay in view', x0 + w / 2, y0 + h + 50, GOLD, q, 32)
    callout(cv, 'library-big', 'courses on shelves', 70, 960, TEAL, t, cue('r04', 'shelves') - 0.2, 400)

def s_course(cv, t, t0, t1):
    shots = [SH + 'course-0.jpg', SH + 'course-1.jpg']
    a = frame_in(t, t0)
    browser(cv, BX, BY_ - 30, BW, BH, shots, [cue('r05', 'video') - 0.2], 'gennoor.com/studio/agent-ops', a)
    items = [('monitor-play', 'video lessons', SKY, 'video'), ('flask-conical', 'hands-on labs', TEAL, 'labs'), ('list-checks', 'a quiz in every module', VIOLET, 'quiz'), ('badge-check', 'a certificate', GOLD, 'certificate')]
    for i, (ic, lab, col, w) in enumerate(items):
        x = [290, 700, 1150, 1610][i]
        q = pop(t, cue('r05', w) - 0.2, 0.6)
        if q > 0:
            cv.save(); cv.translate(x, 990); cv.scale(q, q)
            ww = text_w(lab, font('inter-s', 27)) + 120
            rrect(cv, -ww / 2, -50, ww, 100, 50, '#101634', 0.95, shadow=0.4); rrect(cv, -ww / 2, -50, ww, 100, 50, col, 0.85, stroke=2.5)
            icon(cv, ic, -ww / 2 + 55, 0, 46, col); text(cv, lab, -ww / 2 + 95, 11, 'inter-s', 27, INK, 1.0)
            cv.restore()

def s_lesson(cv, t, t0, t1):
    a = frame_in(t, t0)
    browser(cv, BX - 220, BY_, BW, BH, [SH + 'lesson-0.jpg'], [], 'gennoor.com/studio/agent-ops', a)
    xs = 1520
    for i, (ic, lab, col, w) in enumerate([('bot-message-square', 'a helper that answers', TEAL, 'helper'), ('users-round', 'a community', SKY, 'community'), ('bell', 'what\'s new', GOLD, 'bell')]):
        tt = cue('r06', w); y = 300 + i * 230
        tile(cv, ic, xs + 80, y, 150, col, t=lin(t, tt - 0.25, 0.8), label=lab, lab_size=30)
        if ic == 'bell':
            q = pop(t, tt + 0.4, 0.5)
            if q > 0:
                circle(cv, xs + 135, y - 55, 22 * q, '#ff4d4d'); text(cv, '3', xs + 135, y - 46, 'inter-b', 26, '#ffffff', clamp(q), 'center')
                cv.save(); cv.translate(xs + 80, y); cv.rotate(math.sin((t - tt) * 18) * 12 * (1 - lin(t, tt, 1.2))); cv.restore()

def s_built(cv, t, t0, t1):
    tr = cue('r07', 'ready'); td = cue('r07', 'described'); tb = cue('r07', 'built'); ts = cue('r07', 'step'); ta = cue('r07', 'agents')
    q = pop(t, t0 + 0.2, 0.6)
    if q > 0:
        tile(cv, 'shopping-cart', 420, 460, 170, MUTED, t=clamp(q)); text(cv, 'ready-made', 420, 620, 'inter-s', 34, MUTED, clamp(q), 'center')
        cross(cv, 420, 460, 100, p=lin(t, tr + 0.6, 0.5), a=0.9)
    q2 = pop(t, td - 0.3, 0.6)
    if q2 > 0:
        cv.save(); cv.translate(820, 420); cv.scale(q2, q2)
        rrect(cv, -170, -90, 340, 160, 40, '#ffffff', 0.95, shadow=0.4)
        p = skia.Path(); p.moveTo(-60, 68); p.lineTo(-90, 120); p.lineTo(-10, 68); p.close(); cv.drawPath(p, paint('#ffffff', 0.95))
        text(cv, typed('I need a learning', lin(t, td, 1.0)), -140, -20, 'hand', 40, DARK, 1.0)
        text(cv, typed('platform for my courses', lin(t, td + 0.6, 1.2)), -140, 30, 'hand', 40, DARK, 1.0)
        cv.restore()
        person(cv, 700, 640, 150, GOLD, clamp(q2))
    # blocks stack up into a platform, step by step
    names = [('video lessons', SKY), ('labs', TEAL), ('quizzes', VIOLET), ('certificates', GOLD), ('assistant', GREEN), ('community', ROSE)]
    for i, (lab, col) in enumerate(names):
        tt = tb + i * 0.45
        q = ap(t, tt, 0.5)
        if q <= 0: continue
        y = 820 - i * 92 - (1 - q) * 200
        rrect(cv, 1180, y, 460, 78, 16, col, 0.85 * q, shadow=0.3)
        text(cv, lab, 1410, y + 50, 'inter-s', 32, DARK, q, 'center')
    qa = ap(t, ta - 0.3, 0.6)
    if qa > 0:
        tile(cv, 'bot', 1760, 520, 130, TEAL, t=lin(t, ta - 0.3, 0.8))
        cv.save(); cv.translate(1760, 360); cv.rotate(-30 + 40 * abs(math.sin((t - ta) * 5))); icon(cv, 'hammer', 0, 0, 80, GOLD, a=qa); cv.restore()

# ---------------- Part 4: behind the scenes ----------------
def s_backstage(cv, t, t0, t1):
    tb = cue('b01', 'behind'); ti = cue('b01', 'interesting')
    open_ = eio(lin(t, tb - 0.2, 1.6))
    # gears behind the curtain
    for i, (x, y, s, sp) in enumerate([(820, 520, 240, 30), (1080, 430, 170, -42), (1080, 660, 140, 50)]):
        cv.save(); cv.translate(x, y); cv.rotate(t * sp); icon(cv, 'settings', 0, 0, s, [GOLD, TEAL, SKY][i], a=open_, sw=1.5, glow_a=0.4); cv.restore()
    text(cv, 'behind the scenes', 960, 900, 'serif-i', 72, INK, ap(t, ti - 0.6, 0.8), 'center', shadow=0.6)
    # the curtain: two drapes with folds
    for side in (-1, 1):
        x0 = 960 + side * (open_ * 1100); cv.save()
        for k in range(8):
            xx = x0 - (0 if side > 0 else 960) + k * 120
            col = mix('#7a1f35', '#a62d47', 0.5 + 0.5 * math.sin(k * 1.7))
            rrect(cv, xx, -20, 130, H + 40, 40, col, 1.0)
        cv.restore()

def s_jobs(cv, t, t0, t1):
    tm = cue('b02', 'morning'); te = cue('b02', 'evening'); tj = cue('b02', 'jobs'); tp = cue('b02', 'posts'); tv = cue('b02', 'voice'); tr = cue('b02', 'rules')
    # a dial with the day's two runs
    cx, cy, r = 470, 520, 230
    q = ap(t, t0 + 0.2, 0.8)
    circle(cv, cx, cy, r, INK, 0.5 * q, stroke=4)
    for k in range(24):
        ang = k / 24 * 6.283 - 1.57; L = 18 if k % 6 == 0 else 8
        line(cv, [(cx + (r - L) * math.cos(ang), cy + (r - L) * math.sin(ang)), (cx + r * math.cos(ang), cy + r * math.sin(ang))], INK, 3, 1, 0.5 * q)
    hand = (t - t0) * 0.8
    line(cv, [(cx, cy), (cx + (r - 40) * math.cos(hand - 1.57), cy + (r - 40) * math.sin(hand - 1.57))], GOLD, 6, 1, q)
    tile(cv, 'sun-medium', cx + r * math.cos(10.5 / 24 * 6.283 - 1.57), cy + r * math.sin(10.5 / 24 * 6.283 - 1.57), 110, GOLD, t=lin(t, tm - 0.3, 0.7))
    tile(cv, 'moon-star', cx + r * math.cos(19.5 / 24 * 6.283 - 1.57), cy + r * math.sin(19.5 / 24 * 6.283 - 1.57), 110, VIOLET, t=lin(t, te - 0.3, 0.7))
    # the week: posts dropped onto days, each checked against the rules
    days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    qw = ap(t, tj - 0.2, 0.7)
    for i, dname in enumerate(days):
        x = 880 + i * 135
        rrect(cv, x, 300, 120, 360, 18, '#ffffff', 0.08 * qw); rrect(cv, x, 300, 120, 360, 18, '#ffffff', 0.25 * qw, stroke=1.5)
        text(cv, dname, x + 60, 345, 'inter-s', 28, MUTED, qw, 'center')
    for k, di in enumerate([0, 1, 3, 5]):
        tt = tp + k * 0.35; q = ap(t, tt, 0.55)
        if q <= 0: continue
        x = 880 + di * 135; y = 400 + (1 - q) * -160
        rrect(cv, x + 10, y, 100, 150, 12, '#ffffff', 0.95 * q, shadow=0.3)
        for j in range(4): rrect(cv, x + 22, y + 22 + j * 26, 76 - (j % 2) * 20, 10, 5, '#9aa3b5', q)
        qt = ap(t, tr + k * 0.25, 0.4)
        if qt > 0: circle(cv, x + 92, y + 132, 24, GREEN, qt); tick(cv, x + 92, y + 132, 11, qt, 1, '#0b3d1f', 5)
    qv = ap(t, tv - 0.3, 0.6)
    if qv > 0: tile(cv, 'mic', 1100, 800, 110, ROSE, t=lin(t, tv - 0.3, 0.7), label='in my voice', lab_size=30)
    if ap(t, tr - 0.4, 0.6) > 0: tile(cv, 'list-checks', 1420, 800, 110, GREEN, t=lin(t, tr - 0.4, 0.7), label='our writing rules', lab_size=30)

def s_comments(cv, t, t0, t1):
    tc = cue('b03', 'comments'); tth = cue('b03', 'thanks'); ta = cue('b03', 'answers'); tl = cue('b03', 'learner'); tdr = cue('b03', 'drafted')
    tap = cue('b03', 'approves'); to = cue('b03', 'out')
    # left: a video and its comments flowing to an agent
    q = ap(t, t0 + 0.2, 0.7)
    card(cv, 120, 240, 460, 270, q, '#0f1430'); rrect(cv, 120, 240, 460, 270, 22, '#ffffff', 0.2 * q, stroke=2)
    icon(cv, 'play', 350, 375, 90, CORAL, a=q, sw=2)
    for i in range(3):
        tt = tc + i * 0.4; qq = ap(t, tt, 0.5)
        if qq <= 0: continue
        y = 560 + i * 95; x = 140 + (1 - qq) * -80
        rrect(cv, x, y, 360, 74, 22, '#ffffff', 0.92 * qq); icon(cv, 'circle-user', x + 40, y + 37, 40, '#6b7280', a=qq)
        rrect(cv, x + 80, y + 24, 220 - i * 30, 10, 5, '#9aa3b5', qq); rrect(cv, x + 80, y + 44, 160, 10, 5, '#c4cad6', qq)
    tile(cv, 'bot', 720, 600, 140, TEAL, t=lin(t, tth - 0.6, 0.8))
    for i, (ic, col, tt) in enumerate([('heart', ROSE, tth), ('message-circle', SKY, ta)]):
        qq = pop(t, tt - 0.1, 0.6)
        if qq > 0: tile(cv, ic, 720 + (i * 2 - 1) * 110, 800, 100, col, t=clamp(qq))
    # right: a learner's question, a drafted reply, a person approves, it goes out
    x0 = 1000
    q1 = pop(t, tl - 0.2, 0.6)
    if q1 > 0:
        card(cv, x0, 250, 780, 120, clamp(q1), '#ffffff'); icon(cv, 'graduation-cap', x0 + 60, 310, 54, VIOLET, a=clamp(q1))
        text(cv, 'A question from a learner', x0 + 110, 322, 'inter-s', 34, DARK, clamp(q1))
    q2 = pop(t, tdr - 0.2, 0.6)
    if q2 > 0:
        card(cv, x0 + 60, 410, 720, 260, clamp(q2), '#fffaf0')
        text(cv, 'Draft reply', x0 + 100, 465, 'inter-b', 30, '#b4532a', clamp(q2))
        for j in range(3): rrect(cv, x0 + 100, 500 + j * 34, 600 - j * 90, 14, 7, '#c9ced8', clamp(q2) * ap(t, tdr + j * 0.2, 0.4))
        approved = ap(t, tap, 0.3)
        col = mix('#2563eb', '#16a34a', approved)
        rrect(cv, x0 + 520, 600, 220, 54, 27, col, clamp(q2))
        text(cv, 'Approved' if approved > 0.5 else 'Approve', x0 + 630, 637, 'inter-b', 28, '#ffffff', clamp(q2), 'center')
        cursor(cv, x0 + 640 + (1 - ap(t, tap - 0.8, 0.8)) * 160, 630 + (1 - ap(t, tap - 0.8, 0.8)) * 120, clamp(q2) * (1 - ap(t, to + 0.6, 0.4)), click=tap)
        person(cv, x0 + 160, 800, 130, GOLD, ap(t, tap - 0.6, 0.5))
        qs = ap(t, to - 0.2, 1.0)
        if qs > 0: icon(cv, 'send', x0 + 420 + qs * 320, 790 - qs * 120, 80, GREEN, a=1 - lin(t, to + 0.6, 0.4) * 0.5, glow_a=0.5)

def s_numbers(cv, t, t0, t1):
    tn = cue('b04', 'numbers'); tp = cue('b04', 'Power'); tpy = cue('b04', 'Python'); tr = cue('b04', 'reads'); th = cue('b04', 'report')
    qn = ap(t, t0 + 0.1, 0.5) * (1 - ap(t, tp - 0.5, 0.4))
    if qn > 0: tile(cv, 'chart-line', 960, 500, 220, GOLD, t=lin(t, t0 + 0.1, 0.8), a=qn, label='my numbers', lab_size=44)
    # a generic reporting tool, set aside
    q = pop(t, tp - 0.4, 0.6); out = ap(t, tpy - 0.2, 0.7)
    if q > 0 and out < 1:
        x = 300 - out * 500
        card(cv, x, 330, 420, 300, clamp(q) * (1 - out), glass=True)
        for j, hh in enumerate([120, 180, 90, 210]): rrect(cv, x + 60 + j * 80, 580 - hh, 50, hh, 8, MUTED, 0.6 * (1 - out))
        text(cv, 'a reporting tool', x + 210, 680, 'inter-s', 32, MUTED, clamp(q) * (1 - out), 'center')
    # a terminal with a small script, typed
    qa = ap(t, tpy - 0.3, 0.6)
    if qa > 0:
        x, y = 260, 280; card(cv, x, y, 760, 470, qa, '#0d1224'); rrect(cv, x, y, 760, 470, 22, '#ffffff', 0.15 * qa, stroke=2)
        for i, c in enumerate(['#ff6b6b', '#ffc94d', '#46d17a']): circle(cv, x + 30 + i * 22, y + 28, 7, c, qa)
        text(cv, 'my_report.py', x + 380, y + 37, 'inter-m', 24, MUTED, qa, 'center')
        code = [('# my own report, every morning', '#7c8db5'), ('data = read_site_data()', '#e6edf3'), ('visits = count_by_page(data)', '#e6edf3'),
                ('courses = learners_by_course(data)', '#e6edf3'), ('report = make_report(visits, courses)', '#e6edf3'), ('send_to_me(report)', '#7ee08a')]
        for i, (ln, col) in enumerate(code):
            p = lin(t, tpy + 0.2 + i * 0.55, 0.6)
            text(cv, typed(ln, p), x + 40, y + 110 + i * 56, 'inter-m', 30, col, qa)
    # the report it hands back: bars with no numbers
    qr = ap(t, th - 0.6, 0.8)
    if qr > 0:
        x, y = 1160, 300; card(cv, x, y, 520, 440, qr, '#ffffff')
        text(cv, 'Your report', x + 40, y + 70, 'inter-b', 36, DARK, qr)
        for j, hh in enumerate([0.45, 0.7, 0.55, 0.9, 0.75, 0.6]):
            h_ = 250 * hh * ap(t, th - 0.4 + j * 0.12, 0.6)
            rrect(cv, x + 50 + j * 72, y + 390 - h_, 50, h_, 8, [SKY, TEAL, VIOLET, GOLD, CORAL, GREEN][j], 0.9 * qr)
        text(cv, 'sample picture, not real figures', x + 260, y + 490, 'inter-m', 24, MUTED, qr * 0.9, 'center')

def s_this_film(cv, t, t0, t1):
    tv = cue('b05', 'video'); td = cue('b05', 'drawn'); tan = cue('b05', 'animated'); tc = cue('b05', 'code'); tag = cue('b05', 'agent')
    # a film strip running across with little frames of this very film
    q = ap(t, tv - 0.3, 0.8)
    if q > 0:
        y = 300; off = (t * 120) % 260
        rrect(cv, -20, y, W + 40, 230, 0, '#0b0f20', 0.9 * q)
        for k in range(10):
            x = -260 + k * 260 + off
            for hole in range(4): rrect(cv, x + 20 + hole * 60, y + 12, 30, 18, 4, '#3a4060', q); rrect(cv, x + 20 + hole * 60, y + 200, 30, 18, 4, '#3a4060', q)
            from world import sky_cols
            top, bot = sky_cols((k % 7) / 6)
            rrect(cv, x + 12, y + 42, 236, 146, 10, mix(top, bot, 0.6), q)
            circle(cv, x + 160, y + 160, 30, GOLD, q * (k % 7) / 6)
            if k % 3 == 0: letter_block(cv, 'A', x + 80, y + 110, 60, CORAL, a=q)
            elif k % 3 == 1: icon(cv, 'bot', x + 90, y + 110, 60, TEAL, a=q)
            else: icon(cv, 'globe', x + 90, y + 110, 60, SKY, a=q)
    for i, (ic, lab, col, tt) in enumerate([('pen-line', 'drawn', CORAL, td), ('sparkles', 'animated', GOLD, tan), ('code', 'put together by code', SKY, tc)]):
        tile(cv, ic, 520 + i * 440, 700, 130, col, t=lin(t, tt - 0.2, 0.8), label=lab, lab_size=32)
    qa = ap(t, tag - 0.3, 0.7)
    if qa > 0:
        person(cv, 860, 940, 110, GOLD, qa); icon(cv, 'bot', 1060, 925, 100, TEAL, a=qa, p=qa, glow_a=0.5)

def s_azure(cv, t, t0, t1):
    ta = cue('b06', 'Azure'); tap = cue('b06', 'App'); tst = cue('b06', 'Storage')
    tse = cue('b07', 'Search'); tem = cue('b07', 'Communication'); ten = cue('b07', 'Entra')
    tf = cue('b08', 'Foundry'); tcl = cue('b08', 'Claude'); tth = cue('b08', 'thinking')
    cx, cy = 960, 500
    q = pop(t, t0 + 0.3, 0.8)
    if q > 0:
        glow(cv, cx, cy, 200, '#4aa3ff', 0.35 * clamp(q))
        tile(cv, 'cloud', cx, cy, 210, '#69b3ff', t=clamp(q))
        text(cv, 'Microsoft Azure', cx, cy + 165, 'inter-b', 36, INK, clamp(q), 'center', shadow=0.5)
    nodes = [('server', 'App Service', 'the site runs here', tap, -560, -210, SKY), ('database', 'Azure Storage', 'files and records', tst, 560, -210, TEAL),
             ('search', 'Azure AI Search', 'finding things', tse, -660, 110, VIOLET), ('mail', 'Communication Services', 'emails', tem, 660, 110, CORAL),
             ('key-round', 'Microsoft Entra', 'our team signs in', ten, -400, 360, GOLD), ('brain', 'Microsoft Foundry', 'models that think and write', tf, 400, 360, GREEN)]
    for ic, name, sub, tt, dx, dy, col in nodes:
        qq = ap(t, tt - 0.35, 0.6)
        if qq <= 0: continue
        x, y = cx + dx, cy + dy
        line(cv, [(cx + dx * 0.25, cy + dy * 0.25), (x - dx * 0.12, y - dy * 0.12)], col, 4, qq, 0.6, dash=[12, 10])
        tile(cv, ic, x, y, 120, col, t=lin(t, tt - 0.3, 0.8))
        text(cv, name, x, y + 100, 'inter-b', 30, INK, qq, 'center', shadow=0.5)
        text(cv, sub, x, y + 138, 'inter-m', 24, MUTED, qq, 'center', shadow=0.5)
    qc = pop(t, tcl - 0.3, 0.7)
    if qc > 0:
        cv.save(); cv.translate(960, 985); cv.scale(qc, qc)
        rrect(cv, -190, -50, 380, 100, 50, '#2a1a12', 0.95, shadow=0.4); rrect(cv, -190, -50, 380, 100, 50, '#d97757', 0.9, stroke=3)
        icon(cv, 'sparkles', -130, 0, 50, '#e8916f'); text(cv, 'Claude, my building partner', -95, 10, 'inter-s', 26, INK, 1.0)
        cv.restore()
