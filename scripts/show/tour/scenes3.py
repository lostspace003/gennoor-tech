"""Parts 5 to 8: how the knowledge was built, the new ABCD, who it is for, and the channel."""
import math
from kit import *
from pieces import *
from timeline import start, end, cue, BY

def items_row(cv, t, items, y=780, x0=None, gap=380, size=130, lab=30):
    n = len(items); x0 = x0 if x0 is not None else W / 2 - gap * (n - 1) / 2
    for i, (ic, label, col, tt) in enumerate(items):
        tile(cv, ic, x0 + i * gap, y, size, col, t=lin(t, tt - 0.25, 0.8), label=label, lab_size=lab)

# ---------------- Part 5 ----------------
def s_not_memorise(cv, t, t0, t1):
    tl = cue('k01', 'learn'); tm = cue('k01', 'memorising'); ta = cue('k01', 'another')
    headline(cv, 'How did I learn all this?', 230, t0 + 0.2, t, 76, 'serif', INK)
    for i in range(7):
        tt = t0 + 0.8 + i * 0.3; q = ap(t, tt, 0.45)
        if q <= 0: continue
        y = 860 - i * 62 - (1 - q) * 400; x = 960 + math.sin(i * 2.1) * 30
        col = [SKY, TEAL, VIOLET, CORAL, GOLD, GREEN, ROSE][i]
        rrect(cv, x - 190, y, 380, 56, 10, col, 0.85 * q, shadow=0.3); rrect(cv, x - 160, y + 20, 200, 14, 7, '#ffffff', 0.6 * q)
        text(cv, 'manual', x + 120, y + 38, 'hand', 32, DARK, q, 'center')
    cross(cv, 960, 640, 230, p=lin(t, ta + 0.2, 0.6), a=0.9, w=14)

def s_road(cv, t, t0, t1):
    stops = [('gauge', 'automobile engineering', CORAL, cue('k02', 'automobile')), ('settings', 'manufacturing', GOLD, cue('k02', 'manufacturing')),
             ('graduation-cap', 'professor, nearly ten years', TEAL, cue('k02', 'professor')), ('laptop', 'WhiteHat Jr', SKY, cue('k02b', 'WhiteHat')),
             ('presentation', 'corporate AI trainer', VIOLET, cue('k02b', 'training')), ('users-round', 'leading an AI team', GREEN, cue('k02b', 'leading')),
             ('compass', 'solution architect', ROSE, cue('k02b', 'architect'))]
    kicker(cv, 'My own road', 150, t0 + 0.2, t, col=GOLD)
    pts = [(160 + i * 266, 470 if i % 2 == 0 else 700) for i in range(len(stops))]
    # the road, drawn as far as the story has reached
    reach = 0.0
    for i, (_, _, _, tt) in enumerate(stops):
        if t >= tt - 0.4: reach = i + ap(t, tt - 0.4, 0.8)
    path_pts = []
    for i in range(len(pts) - 1):
        for k in range(12):
            f = k / 12; x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f
            y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (0.5 - 0.5 * math.cos(f * math.pi)); path_pts.append((x, y))
    path_pts.append(pts[-1])
    line(cv, path_pts, '#ffffff', 26, 1.0, 0.06)
    line(cv, path_pts, GOLD, 6, clamp(reach / (len(pts) - 1)), 0.85, dash=[22, 16])
    for i, (ic, lab, col, tt) in enumerate(stops):
        x, y = pts[i]
        tile(cv, ic, x, y, 140, col, t=lin(t, tt - 0.25, 0.8))
        q = ap(t, tt, 0.6)
        ly = y - 110 if i % 2 == 0 else y + 125
        para(cv, lab, x, ly, 'inter-s', 28, INK, q, 'center', maxw=250, shadow=0.5)

def s_world(cv, t, t0, t1):
    tw = cue('k02d', 'world'); tc = cue('k02d', 'consulting'); te = cue('k02d', 'energy'); ta = cue('k02d', 'Australia'); tu = cue('k02d', 'universities')
    tco = cue('k02e', 'company'); td = cue('k02e', 'doing')
    out = ap(t, start('k02e') - 0.2, 0.6)
    cx, cy, r = 700, 540, 260
    q = ap(t, tw - 0.5, 0.9) * (1 - out * 0.65)
    glow(cv, cx, cy, r, SKY, 0.2 * q); circle(cv, cx, cy, r, SKY, 0.9 * q, stroke=3)
    for k in range(-2, 3):
        rx = abs(r * math.cos((k / 3 + (t * 0.03) % (1 / 3)) * math.pi / 2 + 0.01))
        cv.drawOval(skia.Rect.MakeLTRB(cx - rx, cy - r, cx + rx, cy + r), paint(SKY, 0.35 * q, stroke=2))
    for k in (-2, -1, 1, 2):
        yy = cy + k * r / 3; xx = math.sqrt(max(0, r * r - (k * r / 3) ** 2))
        line(cv, [(cx - xx, yy), (cx + xx, yy)], SKY, 2, 1, 0.35 * q)
    home = (cx + 40, cy - 10)
    places = [((cx - 150, cy - 140), 'consulting and technology firms', tc), ((cx - 60, cy - 40), 'an energy giant in the Gulf', te),
              ((cx + 200, cy + 150), 'Microsoft partners in Australia', ta), ((cx - 90, cy + 20), 'universities in Saudi Arabia', tu)]
    circle(cv, *home, 10, GOLD, q); glow(cv, *home, 30, GOLD, 0.6 * q)
    for i, ((x, y), lab, tt) in enumerate(places):
        qq = ap(t, tt - 0.3, 0.7) * (1 - out * 0.65)
        if qq <= 0: continue
        mx, my = (home[0] + x) / 2, min(home[1], y) - 90
        curve(cv, home, (mx, my), (mx, my), (x, y), GOLD, 4, qq, 0.9)
        circle(cv, x, y, 9, CORAL, qq)
        chip(cv, lab, 1360, 330 + i * 120, '#ffffff', qq * (1 - out), 30)
    qr = ap(t, tco - 0.4, 0.8)
    if qr > 0:
        y = 760 - qr * 260
        glow(cv, 1360, y, 120, GOLD, 0.35 * qr); icon(cv, 'rocket', 1360, y, 170, GOLD, p=qr, a=qr, glow_a=0.6)
        text(cv, 'a company of my own', 1360, y + 170, 'serif', 52, INK, qr, 'center', shadow=0.6)
    text(cv, 'people learn by doing', 1360, 960, 'hand', 64, GOLD, ap(t, td - 0.3, 0.7), 'center', shadow=0.6)

def s_badges(cv, t, t0, t1):
    tw = cue('k02c', 'passed'); tt = cue('k02c', 'thirty'); tr = cue('k02c', 'real')
    dim = ap(t, tr, 0.8)
    for i in range(31):
        row, col_ = divmod(i, 8); x = 560 + col_ * 110; y = 300 + row * 120
        q = pop(t, tw + i * 0.05, 0.4)
        if q > 0:
            c = [SKY, TEAL, VIOLET, GOLD][i % 4]
            tile(cv, 'badge-check', x, y, 90, c, t=clamp(q), a=1 - dim * 0.75, fill_a=0.18)
    q = ap(t, tt, 0.7)
    text(cv, '30+ certification exams', 960, 860, 'serif', 72, INK, q * (1 - dim * 0.5), 'center', shadow=0.6)
    if dim > 0:
        glow(cv, 960, 520, 220, GOLD, 0.45 * dim); icon(cv, 'lightbulb', 960, 520, 220, GOLD, p=dim, a=dim, glow_a=0.7)
        text(cv, 'the real lesson was underneath', 960, 960, 'hand', 58, GOLD, dim, 'center', shadow=0.6)

LAYERS = [('Agent framework', VIOLET, 'workflow'), ('Language model', TEAL, 'brain'), ('Cloud', SKY, 'cloud')]
def slabs(cv, cx, cy, s, a, hi=None, t=0, t_in=None):
    """Three stacked isometric slabs, top to bottom: framework, model, cloud. hi = index to light up."""
    for i, (lab, col, ic) in reversed(list(enumerate(LAYERS))):
        q = a if t_in is None else ap(t, t_in[i], 0.6) * a
        if q <= 0: continue
        y = cy - 40 * s + i * 120 * s - (1 - q) * 80
        lit = 1.0 if (hi is None or hi == i) else 0.35
        w, d = 420 * s, 110 * s
        top = skia.Path(); top.moveTo(cx - w / 2, y); top.lineTo(cx, y - d / 2); top.lineTo(cx + w / 2, y); top.lineTo(cx, y + d / 2); top.close()
        sideL = skia.Path(); sideL.moveTo(cx - w / 2, y); sideL.lineTo(cx, y + d / 2); sideL.lineTo(cx, y + d / 2 + 34 * s); sideL.lineTo(cx - w / 2, y + 34 * s); sideL.close()
        sideR = skia.Path(); sideR.moveTo(cx + w / 2, y); sideR.lineTo(cx, y + d / 2); sideR.lineTo(cx, y + d / 2 + 34 * s); sideR.lineTo(cx + w / 2, y + 34 * s); sideR.close()
        cv.drawPath(sideL, paint(mix(col, '#000000', 0.35), q * lit)); cv.drawPath(sideR, paint(mix(col, '#000000', 0.5), q * lit))
        cv.drawPath(top, paint(col, q * lit))
        if hi == i: glow(cv, cx, y, w * 0.45, col, 0.35 * q)
        icon(cv, ic, cx - w * 0.2, y, 44 * s, DARK, a=q * lit, sw=2.4)
        text(cv, lab, cx + w / 2 + 30 * s, y + 12 * s, 'inter-b', 32 * s, INK, q * lit, 'left', shadow=0.5)

def s_layers(cv, t, t0, t1):
    tl = cue('k03', 'layers'); tt = cue('k03', 'tool', 2); tb = cue('k03', 'buttons')
    slabs(cv, 820, 470, 1.25, 1.0, t=t, t_in=[tl + 0.7, tl + 0.35, tl])
    q = pop(t, tt - 0.2, 0.6)
    if q > 0:
        sw = ap(t, tb - 0.2, 0.5)
        x, y = 820, 250 - (1 - clamp(q)) * 160
        card(cv, x - 150, y - 80, 300, 120, clamp(q), '#ffffff')
        for j in range(3): rrect(cv, x - 120 + j * 90, y - 50, 70, 60, 12, mix(SKY, CORAL, sw), clamp(q))
        text(cv, 'a new set of buttons', x + 200, y - 10, 'hand', 52, GOLD, sw, 'left', shadow=0.5)

def layer_scene(cv, t, t0, lid, hi, items):
    slabs(cv, 420, 500, 0.85, 1.0, hi=hi)
    lab, col, ic = LAYERS[hi]
    headline(cv, ['the third layer', 'the second layer', 'the first layer'][hi], 220, t0 + 0.2, t, 62, 'serif-i', col, x=1260)
    for i, (ic2, label, c, word) in enumerate(items):
        tt = cue(lid, word); y = 380 + i * 150
        tile(cv, ic2, 1000, y, 110, c, t=lin(t, tt - 0.25, 0.8))
        text(cv, label, 1080, y + 12, 'inter-s', 38, INK, ap(t, tt - 0.1, 0.6), 'left', shadow=0.5)

def s_layer_cloud(cv, t, t0, t1):
    layer_scene(cv, t, t0, 'k04', 2, [('map-pin', 'where your agent lives', SKY, 'lives'), ('key-round', "who's allowed to use it", GOLD, 'allowed'),
                                         ('gauge', 'what it costs to run', CORAL, 'costs'), ('moon-star', 'running while you sleep', VIOLET, 'sleep')])

def s_layer_model(cv, t, t0, t1):
    layer_scene(cv, t, t0, 'k05', 1, [('circle-check', "what it's good at", GREEN, 'good'), ('puzzle', 'where it makes things up', CORAL, 'makes'),
                                         ('file-text', 'giving it the right facts', SKY, 'facts')])

def s_layer_framework(cv, t, t0, t1):
    layer_scene(cv, t, t0, 'k06', 0, [('wrench', 'how it picks a tool', SKY, 'picks'), ('database', 'what it remembers', TEAL, 'remembers'),
                                         ('users', 'working with other agents', GOLD, 'works'), ('user-check', 'asking a person first', GREEN, 'stops')])

def s_paths(cv, t, t0, t1):
    tp = cue('k07', 'together'); tb = cue('k07', 'build'); tc = cue('k07', 'consult'); tw = cue('k07', 'walk')
    slabs(cv, 960, 330, 0.55, ap(t, t0, 0.5), t=t, t_in=[tp - 0.6, tp - 0.4, tp - 0.2])
    for i, (ic, lab, col, tt) in enumerate([('house', 'build for yourself', SKY, tb), ('briefcase', 'consult for a company', GOLD, tc), ('users-round', 'useful from day one', GREEN, tw)]):
        x = 480 + i * 480; q = ap(t, tt - 0.4, 0.7)
        curve(cv, (960, 520), (960, 640), (x, 600), (x, 700), col, 5, q, 0.8)
        tile(cv, ic, x, 760, 140, col, t=lin(t, tt - 0.2, 0.8), label=lab, lab_size=34)

def s_see_work(cv, t, t0, t1):
    tb = cue('k08', 'buttons'); ts = cue('k08', 'see'); tw = cue('k08', 'work'); ta = cue('k08', 'agent')
    headline(cv, 'what companies look for now', 200, t0 + 0.2, t, 60, 'serif-i', INK)
    q = ap(t, tb - 0.6, 0.6)
    for j in range(9):
        r_, c_ = divmod(j, 3); rrect(cv, 330 + c_ * 120, 380 + r_ * 100, 100, 80, 14, MUTED, 0.35 * q); rrect(cv, 330 + c_ * 120, 380 + r_ * 100, 100, 80, 14, MUTED, 0.8 * q, stroke=2)
    cursor(cv, 470, 500, q, click=tb)
    text(cv, 'knows where the buttons are', 510, 760, 'inter-s', 32, MUTED, q, 'center')
    cross(cv, 510, 530, 170, p=lin(t, ts - 0.3, 0.5), a=0.85)
    tile(cv, 'eye', 1160, 520, 150, GOLD, t=lin(t, ts - 0.2, 0.8), label='sees the work', lab_size=34)
    line(cv, [(1260, 520), (1440, 520)], INK, 6, ap(t, ta - 0.6, 0.5), 0.8, arrow=True)
    tile(cv, 'bot', 1560, 520, 150, TEAL, t=lin(t, ta - 0.3, 0.8), label='builds the agent', lab_size=34)

# ---------------- Part 6: the new ABCD ----------------
ABCD = [('A', 'create', CORAL), ('B', 'understand', TEAL), ('C', 'secure', GOLD), ('D', 'test', VIOLET)]

def s_abcd(cv, t, t0, t1):
    ta = cue('c01', 'alphabet'); tn = cue('c01', 'ABCD'); tf = cue('c01', 'four')
    letter_block(cv, 'A', 960, 480, 230, CORAL, flip=1 - ap(t, ta - 0.3, 0.8), back_icon='bot', back_col=TEAL) if t < tn - 0.2 else None
    for i, (ch, verb, col) in enumerate(ABCD):
        if t < tn - 0.2: break
        q = pop(t, tn - 0.2 + i * 0.28, 0.6)
        x = 420 + i * 360; y = 470 - (1 - clamp(q)) * 300
        letter_block(cv, ch, x, y, 220, col, a=clamp(q * 2), tilt=(i - 1.5) * 0.03)
        qv = ap(t, tf + i * 0.35, 0.6)
        text(cv, verb, x, 700, 'serif-i', 62, INK, qv, 'center', shadow=0.6)
    text(cv, 'the new ABCD', 960, 900, 'hand', 70, GOLD, ap(t, tn + 0.2, 0.7), 'center', shadow=0.6)

def corner_block(cv, t, t0, i):
    ch, verb, col = ABCD[i]; q = ap(t, t0, 0.6)
    letter_block(cv, ch, 170, 190, 130, col, a=q)
    text(cv, verb, 280, 215, 'serif-i', 64, INK, q, 'left', shadow=0.6)

def s_create(cv, t, t0, t1):
    corner_block(cv, t, t0, 0)
    tj = cue('c02', 'job'); tk = cue('c02', 'knowledge'); tt = cue('c02', 'tools')
    out = ap(t, start('c03') - 0.2, 0.6)
    bx, by = 960, 560
    if out < 1:
        a = 1 - out
        glow(cv, bx, by, 160, TEAL, 0.3 * a); icon(cv, 'bot', bx, by, 220, TEAL, a=a, sw=1.6, glow_a=0.5)
        for i, (ic, lab, col, tt_, ang) in enumerate([('target', 'a clear job', GOLD, tj, -2.4), ('book-open', 'the right knowledge', SKY, tk, -0.75), ('wrench', 'the tools it needs', CORAL, tt, 1.57)]):
            q = ap(t, tt_ - 0.2, 0.9)
            far = 420; x = bx + math.cos(ang) * far * (1.6 - 0.6 * q); y = by + math.sin(ang) * far * 0.7 * (1.6 - 0.6 * q)
            tile(cv, ic, x, y, 130, col, t=clamp(q * 1.5), a=a, label=lab, lab_size=32)
            line(cv, [(x, y), (bx + math.cos(ang) * 150, by + math.sin(ang) * 110)], col, 4, q, 0.6 * a, dash=[10, 8])
    if out > 0:
        tw = cue('c03', 'website'); tj2 = cue('c03', 'job'); tp = cue('c03', 'pages')
        card(cv, 260, 360, 560, 380, out, '#ffffff')
        icon(cv, 'bot-message-square', 330, 420, 56, '#2563eb', a=out); text(cv, 'Website assistant', 380, 432, 'inter-b', 32, DARK, out)
        para(cv, 'One job: help a visitor find the right training.', 300, 510, 'inter-m', 34, DARK, ap(t, tj2, 0.6), maxw=480)
        for k in range(4):
            q = ap(t, tp - 0.2 + k * 0.15, 0.5); x = 1080 + k * 40; y = 380 + k * 40
            card(cv, x, y, 420, 260, q, '#f2f5fb'); rrect(cv, x + 30, y + 40, 220, 18, 9, '#2563eb', 0.6 * q)
            for j in range(4): rrect(cv, x + 30, y + 90 + j * 34, 340 - j * 40, 12, 6, '#a3adbf', q)
        text(cv, 'only our own pages', 1300, 860, 'hand', 58, GOLD, ap(t, tp, 0.6), 'center', shadow=0.6)
        line(cv, [(1060, 520), (840, 540)], GOLD, 5, ap(t, tp + 0.2, 0.6), 0.9, arrow=True)

def s_understand(cv, t, t0, t1):
    corner_block(cv, t, t0, 1)
    tw = cue('c04', 'why'); tt = cue('c04', 'trust'); tf = cue('c04', 'fix')
    out = ap(t, start('c05') - 0.2, 0.6)
    if out < 1:
        a = 1 - out
        icon(cv, 'bot', 960, 560, 220, TEAL, a=a, sw=1.6)
        q = ap(t, tw - 0.3, 0.8); mx = 960 + 160 * math.cos(t * 1.2) * q; my = 560 + 80 * math.sin(t * 1.5) * q
        icon(cv, 'search', mx + 60, my - 40, 200, GOLD, a=a * q, sw=1.6, glow_a=0.5)
        tile(cv, 'shield-check', 520, 820, 110, GREEN, t=lin(t, tt - 0.3, 0.8), a=a, label='trust it', lab_size=30)
        tile(cv, 'wrench', 1400, 820, 110, CORAL, t=lin(t, tf - 0.3, 0.8), a=a, label='fix it', lab_size=30)
    if out > 0:
        tfx = cue('c05', 'form'); tw2 = cue('c05', 'who'); tn = cue('c05', 'need'); ts = cue('c05', 'step'); tl = cue('c05', 'list')
        x, y = 560, 330; card(cv, x, y, 800, 520, out, '#ffffff')
        text(cv, 'The assistant fills in a form', x + 50, y + 75, 'inter-b', 36, DARK, ap(t, tfx, 0.5))
        rows = [("Who's asking", 'A team', tw2), ('What they need', 'AI training for 40 people', tn), ('Next step', 'Training for your team', ts)]
        for i, (k, v, tt_) in enumerate(rows):
            yy = y + 150 + i * 110
            text(cv, k, x + 50, yy, 'inter-s', 28, '#6b7280', out)
            rrect(cv, x + 330, yy - 40, 420, 60, 12, '#eef2f8', out)
            text(cv, typed(v, lin(t, tt_, 0.9)), x + 350, yy, 'inter-s', 30, DARK, out)
        q = ap(t, tl - 0.2, 0.6)
        if q > 0:
            for j, opt in enumerate(['Training for your team', 'A course', 'Automation']):
                chip(cv, opt, 1560, 420 + j * 90, '#ffffff' if j else GOLD, q * (1 if j == 0 else 0.6), 26)
            text(cv, 'picked from our list', 1560, 720, 'hand', 48, GOLD, q, 'center', shadow=0.5)

def s_secure(cv, t, t0, t1):
    corner_block(cv, t, t0, 2)
    ta = cue('c06', 'allowed'); tn = cue('c06', 'never'); tc = cue('c06', 'checked')
    out = ap(t, start('c07') - 0.2, 0.6)
    if out < 1:
        a = 1 - out
        gx = 960
        glow(cv, gx, 560, 180, GOLD, 0.3 * a); icon(cv, 'shield-check', gx, 560, 240, GOLD, a=a, sw=1.5, glow_a=0.5)
        for k in range(6):
            ph = ((t - tn) * 0.45 + k / 6) % 1.0
            if t < tn - 0.5: break
            x = 300 + ph * 1400; good = k % 3 != 1
            if x > gx - 120 and not good:
                cross(cv, gx - 140, 380 + k * 60, 22, 1, a * (1 - (x - gx + 120) / 900), w=6); continue
            col = GREEN if (x > gx and good) else '#c9cfe0'
            rrect(cv, x - 40, 360 + k * 60, 80, 36, 10, col, 0.9 * a)
        text(cv, 'checked before it gets in', 960, 900, 'hand', 58, GOLD, ap(t, tc - 0.3, 0.6) * a, 'center', shadow=0.6)
        tile(cv, 'key-round', 420, 560, 120, SKY, t=lin(t, ta - 0.3, 0.8), a=a, label='what it may touch', lab_size=30)
    if out > 0:
        tr = cue('c07', 'replies'); tap = cue('c07', 'approve'); tl = cue('c07', 'links'); tli = cue('c07', 'list'); tm = cue('c07', 'model')
        card(cv, 260, 360, 620, 330, out, '#fffaf0')
        text(cv, 'Reply to a learner', 300, 420, 'inter-b', 32, '#b4532a', out)
        for j in range(3): rrect(cv, 300, 460 + j * 36, 520 - j * 80, 14, 7, '#c9ced8', out)
        appr = ap(t, tap, 0.3); rrect(cv, 600, 600, 240, 60, 30, mix('#2563eb', '#16a34a', appr), out)
        text(cv, 'Approved' if appr > 0.5 else 'Approve', 720, 640, 'inter-b', 28, '#ffffff', out, 'center')
        person(cv, 480, 820, 120, GOLD, ap(t, tap - 0.5, 0.5))
        q = ap(t, tl - 0.3, 0.6)
        if q > 0:
            card(cv, 1060, 360, 640, 150, q, '#ffffff'); icon(cv, 'link', 1120, 435, 50, GREEN, a=q)
            text(cv, 'Links from our list', 1170, 447, 'inter-b', 34, DARK, q)
            tick(cv, 1650, 435, 22, ap(t, tli, 0.5), q, GREEN, 8)
            q2 = ap(t, tm - 0.3, 0.6)
            card(cv, 1060, 560, 640, 150, q2, '#ffffff'); icon(cv, 'link', 1120, 635, 50, CORAL, a=q2)
            text(cv, 'Links the model makes up', 1170, 647, 'inter-b', 34, '#9ca3af', q2)
            cross(cv, 1650, 635, 22, ap(t, tm + 0.2, 0.5), q2, CORAL, 8)

def s_test(cv, t, t0, t1):
    corner_block(cv, t, t0, 3)
    to = cue('c08', 'once'); te = cue('c08', 'every'); tc = cue('c08', 'changes')
    out = ap(t, start('c09') - 0.2, 0.6)
    if out < 1:
        a = 1 - out
        tile(cv, 'flask-conical', 700, 540, 170, VIOLET, t=lin(t, t0 + 0.2, 0.8), a=a, label='not once', lab_size=36)
        q = ap(t, te - 0.3, 0.8)
        cv.save(); cv.translate(1240, 540); cv.rotate((t - te) * 90 * q); icon(cv, 'refresh-cw', 0, 0, 200, GOLD, a=a * q, p=q, sw=1.6); cv.restore()
        text(cv, 'every time something changes', 1240, 760, 'inter-s', 34, INK, ap(t, tc - 0.4, 0.6) * a, 'center', shadow=0.5)
    if out > 0:
        tq = cue('c09', 'questions'); tm = cue('c09', 'marked'); tl = cue('c09', 'live')
        text(cv, '27 questions, asked again', 960, 300, 'serif', 60, INK, ap(t, tq - 0.4, 0.6) * out, 'center', shadow=0.6)
        for i in range(27):
            r_, c_ = divmod(i, 9); x = 560 + c_ * 100; y = 400 + r_ * 110
            q = pop(t, tq - 0.3 + i * 0.03, 0.4)
            if q > 0: rrect(cv, x - 38, y - 38, 76, 76, 16, '#ffffff', 0.12 * clamp(q) * out); rrect(cv, x - 38, y - 38, 76, 76, 16, '#ffffff', 0.4 * clamp(q) * out, stroke=2)
            qt = ap(t, tm + i * 0.07, 0.3)
            if qt > 0: tick(cv, x, y, 18, qt, out, GREEN, 7)
        q = pop(t, tl - 0.3, 0.6)
        if q > 0: chip(cv, 'then it goes live', 960, 800, GREEN, clamp(q) * out, 34)

def s_recap(cv, t, t0, t1):
    tc = cue('c10', 'Create'); tu = cue('c10', 'understand'); ts = cue('c10', 'secure'); tt = cue('c10', 'test'); tn = cue('c10', 'none'); tco = cue('c10', 'code')
    for i, ((ch, verb, col), tv) in enumerate(zip(ABCD, [tc, tu, ts, tt])):
        q = pop(t, tv - 0.25, 0.6); x = 420 + i * 360
        letter_block(cv, ch, x, 430, 190, col, a=clamp(q * 2))
        text(cv, verb, x, 620, 'serif-i', 54, INK, ap(t, tv, 0.5), 'center', shadow=0.6)
    q = ap(t, tn - 0.2, 0.6)
    if q > 0:
        icon(cv, 'code', 760, 820, 100, MUTED, a=q * (1 - 0.6 * ap(t, tco, 0.5)))
        cross(cv, 760, 820, 60, p=lin(t, tco, 0.5), a=q)
        glow(cv, 1160, 820, 90, GOLD, 0.4 * ap(t, tco + 0.3, 0.6)); icon(cv, 'lightbulb', 1160, 820, 110, GOLD, a=ap(t, tco + 0.3, 0.6), glow_a=0.6)
        text(cv, 'concepts first', 1160, 940, 'hand', 52, GOLD, ap(t, tco + 0.5, 0.6), 'center', shadow=0.5)

# ---------------- Part 7: who it is for ----------------
def s_concepts(cv, t, t0, t1):
    tp = cue('w01', 'programmer'); tc = cue('w01', 'concepts')
    out = ap(t, start('w02') - 0.2, 0.6)
    if out < 1:
        a = 1 - out
        tile(cv, 'terminal', 620, 520, 170, MUTED, t=lin(t, t0 + 0.2, 0.8), a=a, label='becoming a programmer', lab_size=32)
        cross(cv, 620, 520, 110, p=lin(t, tp + 0.5, 0.5), a=a)
        q = ap(t, tc - 0.3, 0.8); glow(cv, 1300, 520, 160, GOLD, 0.45 * q * a)
        icon(cv, 'lightbulb', 1300, 520, 220, GOLD, a=q * a, p=q, glow_a=0.6)
        text(cv, 'understanding the concepts', 1300, 720, 'inter-s', 34, INK, q * a, 'center', shadow=0.5)
    if out > 0:
        tw = cue('w02', 'writes'); tg = cue('w02', 'good')
        card(cv, 280, 320, 760, 440, out, '#0d1224')
        code = ['def build_report(data):', '    rows = clean(data)', '    totals = sum_by_week(rows)', '    return chart(totals)']
        for i, ln in enumerate(code): text(cv, typed(ln, lin(t, tw + i * 0.5, 0.6)), 320, 400 + i * 60, 'inter-m', 32, '#e6edf3', out)
        tile(cv, 'bot', 1000, 300, 110, TEAL, t=lin(t, tw - 0.4, 0.8), a=out)
        q = ap(t, tg - 0.6, 0.7)
        card(cv, 1180, 380, 520, 360, q * out, '#fffaf0')
        text(cv, 'What good looks like', 1220, 440, 'inter-b', 32, '#b4532a', q * out)
        for j, s in enumerate(['right numbers', 'clear for my manager', 'checked before it goes']):
            tick(cv, 1240, 515 + j * 70, 16, ap(t, tg + j * 0.3, 0.4), q * out, GREEN, 6)
            text(cv, s, 1280, 525 + j * 70, 'inter-m', 30, DARK, q * out)
        person(cv, 1440, 900, 120, GOLD, q * out)

def scene_person_card(cv, t, kicker_s, col, kt):
    kicker(cv, kicker_s, 170, kt, t, col=col, size=34)

def s_corporate(cv, t, t0, t1):
    tw = cue('w03', 'company'); tr = cue('w03', 'report'); tm = cue('w03', 'Monday'); tb = cue('w03', 'built'); tc = cue('w03', 'checked'); ti = cue('w03', 'inbox')
    scene_person_card(cv, t, 'If you work in a company', SKY, t0 + 0.1)
    q = ap(t, t0 + 0.3, 0.6)
    card(cv, 300, 340, 300, 330, q, '#ffffff'); rrect(cv, 300, 340, 300, 80, 22, CORAL, q)
    text(cv, 'Monday', 450, 395, 'inter-b', 36, '#ffffff', q, 'center'); icon(cv, 'file-spreadsheet', 450, 540, 120, '#16a34a', a=q)
    b = ap(t, tb - 0.3, 1.4)
    line(cv, [(640, 505), (820, 505)], INK, 6, ap(t, tb - 0.5, 0.5), 0.8, arrow=True)
    card(cv, 860, 330, 420, 350, b, '#ffffff')
    for j in range(6):
        for k in range(4):
            q2 = ap(t, tb + (j * 4 + k) * 0.04, 0.3)
            rrect(cv, 890 + k * 95, 360 + j * 50, 85, 38, 6, '#16a34a' if j == 0 else '#e5eaf2', q2 * b)
    qc = ap(t, tc - 0.2, 0.5)
    if qc > 0: circle(cv, 1260, 350, 34, GREEN, qc); tick(cv, 1260, 350, 16, qc, 1, '#0b3d1f', 7)
    line(cv, [(1320, 505), (1460, 505)], INK, 6, ap(t, ti - 0.6, 0.5), 0.8, arrow=True)
    tile(cv, 'mail', 1580, 505, 160, GOLD, t=lin(t, ti - 0.4, 0.8), label='waiting in your inbox', lab_size=32)

def s_freelancer(cv, t, t0, t1):
    tf = cue('w04', 'finished'); th = cue('w04', 'hours'); tm = cue('w04', 'more'); tb = cue('w04', 'burning')
    scene_person_card(cv, t, "If you're a freelancer", GOLD, t0 + 0.1)
    person(cv, 380, 560, 180, GOLD, ap(t, t0 + 0.3, 0.6))
    q = ap(t, th - 0.4, 0.6)
    tile(cv, 'clock', 380, 820, 100, MUTED, t=lin(t, th - 0.4, 0.8), label='just your hours', lab_size=28)
    cross(cv, 380, 820, 56, lin(t, th + 0.4, 0.5), q)
    for k in range(3):
        tt = tf + k * 0.3 if k == 0 else tm + (k - 1) * 0.3
        qq = ap(t, tt - 0.2, 0.9)
        x0, y0 = 520, 540; x1, y1 = 1100 + k * 230, 420 + (k % 2) * 160
        x = x0 + (x1 - x0) * qq; y = y0 + (y1 - y0) * qq - math.sin(qq * math.pi) * 120
        if qq > 0:
            rrect(cv, x - 50, y - 40, 100, 80, 12, CORAL, qq); line(cv, [(x - 50, y - 10), (x + 50, y - 10)], '#ffffff', 4, 1, qq)
            tick(cv, x, y + 15, 14, ap(t, tt + 0.7, 0.4), qq, '#ffffff', 5)
        person(cv, x1, y1 + 160, 110, SKY, ap(t, tt + 0.3, 0.5))
    text(cv, 'the finished work', 1330, 300, 'serif-i', 54, INK, ap(t, tf, 0.6), 'center', shadow=0.6)
    tile(cv, 'battery-full', 1700, 860, 110, GREEN, t=lin(t, tb - 0.4, 0.8), label='without burning out', lab_size=28)

def s_student(cv, t, t0, t1):
    ts = cue('w05', 'student'); ti = cue('w05', 'interview'); tb = cue('w05', 'built'); te = cue('w05', 'explain')
    scene_person_card(cv, t, "If you're a student", TEAL, t0 + 0.1)
    tile(cv, 'graduation-cap', 420, 500, 170, TEAL, t=lin(t, t0 + 0.2, 0.8))
    q = ap(t, tb - 0.4, 0.7)
    card(cv, 640, 380, 440, 260, q, '#ffffff'); icon(cv, 'rocket', 720, 450, 60, '#2563eb', a=q)
    text(cv, 'My project', 770, 462, 'inter-b', 34, DARK, q)
    for j in range(3): rrect(cv, 680, 520 + j * 34, 340 - j * 60, 14, 7, '#c9ced8', q)
    qi = ap(t, ti - 0.4, 0.7)
    person(cv, 1300, 640, 150, TEAL, qi); person(cv, 1640, 640, 150, MUTED, qi)
    rrect(cv, 1240, 720, 460, 22, 11, '#ffffff', 0.35 * qi)
    qe = pop(t, te - 0.3, 0.6)
    if qe > 0:
        cv.save(); cv.translate(1300, 380); cv.scale(qe, qe)
        rrect(cv, -160, -70, 320, 120, 36, '#ffffff', 0.95)
        text(cv, 'here is how it works', 0, 0, 'hand', 38, DARK, 1.0, 'center'); cv.restore()

def s_balance(cv, t, t0, t1):
    tl = cue('w06', 'less'); td = cue('w06', 'drains'); tm = cue('w06', 'matters')
    tf = cue('w07', 'Finishing'); tg = cue('w07', 'home'); te = cue('w07', 'energy'); tli = cue('w07', 'life'); tr = cue('w07', 'real')
    out = ap(t, start('w07') - 0.2, 0.7)
    if out < 1:
        a = 1 - out
        # a balance: busywork falls away, what matters stays
        tilt = -0.22 * ap(t, tm - 0.2, 1.0) + 0.12 * ap(t, td - 0.5, 0.6)
        cx, cy = 960, 520
        line(cv, [(cx, cy), (cx, 820)], INK, 8, 1, 0.8 * a); rrect(cv, cx - 120, 810, 240, 24, 12, INK, 0.8 * a)
        cv.save(); cv.translate(cx, cy); cv.rotate(math.degrees(tilt))
        line(cv, [(-420, 0), (420, 0)], INK, 8, 1, 0.9 * a)
        for k in range(5):
            fall = ap(t, td + 0.2 + k * 0.15, 0.8)
            rrect(cv, -470 + (k % 3) * 70, -60 - (k // 3) * 60 + fall * 600, 60, 50, 8, '#8a90a8', a * (1 - fall))
        glow(cv, 420, -70, 70, ROSE, 0.4 * ap(t, tm, 0.6) * a); icon(cv, 'heart', 420, -70, 100, ROSE, a=ap(t, tm - 0.2, 0.6) * a, glow_a=0.5)
        cv.restore()
        text(cv, 'less of what drains you', 560, 960, 'inter-s', 32, MUTED, ap(t, td, 0.6) * a, 'center', shadow=0.5)
        text(cv, 'more of what matters', 1360, 960, 'inter-s', 32, ROSE, ap(t, tm, 0.6) * a, 'center', shadow=0.5)
    if out > 0:
        items = [('clock', 'finishing on time', GOLD, tf), ('house', 'going home', SKY, tg), ('battery-full', 'energy left', GREEN, te), ('heart', 'a life outside the screen', ROSE, tli)]
        for i, (ic, lab, col, tt) in enumerate(items):
            tile(cv, ic, 390 + i * 380, 500, 150, col, t=lin(t, tt - 0.25, 0.8), a=out, label=lab, lab_size=32)
        text(cv, 'the real reason to learn this', 960, 820, 'serif-i', 64, INK, ap(t, tr - 0.2, 0.7) * out, 'center', shadow=0.6)

# ---------------- Part 8: the channel ----------------
def s_channel(cv, t, t0, t1):
    tc = cue('y01', 'channel'); te = cue('y01', 'explain'); tb = cue('y01', 'build'); ts = cue('y01', 'step'); tw = cue('y01', 'why')
    q = pop(t, t0 + 0.2, 0.7)
    if q > 0:
        cv.save(); cv.translate(560, 500); cv.scale(q, q)
        glow(cv, 0, 0, 180, CORAL, 0.4); circle(cv, 0, 0, 150, CORAL, 0.95); circle(cv, 0, 0, 178, '#ffffff', 0.5, stroke=4)
        p = skia.Path(); p.moveTo(-45, -75); p.lineTo(80, 0); p.lineTo(-45, 75); p.close(); cv.drawPath(p, paint('#ffffff'))
        cv.restore()
        text(cv, 'our channel', 560, 740, 'serif-i', 56, INK, clamp(q), 'center', shadow=0.6)
    # steps that build, each with a reason
    for k in range(5):
        tt = tb + k * 0.35; qq = ap(t, tt, 0.5)
        if qq <= 0: continue
        x = 960 + k * 150; y = 760 - k * 90
        rrect(cv, x, y, 140, 760 - y + 120, 14, [SKY, TEAL, VIOLET, GOLD, GREEN][k], 0.85 * qq, shadow=0.3)
        if ap(t, tw + k * 0.15, 0.4) > 0: icon(cv, 'lightbulb', x + 70, y + 60, 56, DARK, a=ap(t, tw + k * 0.15, 0.4))
    text(cv, 'step by step, and why', 1340, 280, 'hand', 60, GOLD, ap(t, ts, 0.6), 'center', shadow=0.6)

COURSES = [('AI-103', 'Build and ship agents on Microsoft Azure', SKY, 'cloud', ('y02', 'agents')),
           ('AB-620', 'Agents in Copilot Studio, with very little code', TEAL, 'blocks', ('y03', 'build')),
           ('AI-500', 'Teams of agents that work together, safely', VIOLET, 'users', ('y04', 'enough')),
           ('Agent Ops', 'Agents that run a small business, with Foundry and Claude', GOLD, 'briefcase', ('y05', 'business')),
           ('GenAI for Engineers', 'From prompts all the way to agents', CORAL, 'code', ('y05', 'engineers')),
           ('For leaders', 'AI foundations, strategy and governance', GREEN, 'compass', ('y06', 'leaders'))]

def s_courses(cv, t, t0, t1):
    kicker(cv, 'On the channel', 150, t0 + 0.1, t, col=GOLD, size=34)
    for i, (code, desc, col, ic, (lid, w)) in enumerate(COURSES):
        tt = cue(lid, w); q = pop(t, tt - 0.4, 0.6)
        if q <= 0: continue
        r_, c_ = divmod(i, 3); x = 160 + c_ * 540; y = 250 + r_ * 360
        cv.save(); cv.translate(x + 250, y + 150); cv.scale(clamp(q), clamp(q)); cv.translate(-(x + 250), -(y + 150))
        card(cv, x, y, 500, 300, 1.0, '#ffffff'); rrect(cv, x, y, 500, 14, 7, col, 1.0)
        icon(cv, ic, x + 70, y + 90, 64, mix(col, '#000000', 0.25), sw=2.2)
        text(cv, code, x + 130, y + 106, 'inter-k', 46 if len(code) < 12 else 34, DARK, 1.0)
        para(cv, desc, x + 40, y + 190, 'inter-m', 30, '#374151', 1.0, maxw=420)
        cv.restore()

def s_fde(cv, t, t0, t1):
    tr = cue('y07', 'forward'); ts = cue('y07', 'sits'); tu = cue('y07', 'understands'); tb = cue('y07', 'builds'); tc = cue('y07', 'carry')
    text(cv, 'forward deployed engineer', 960, 230, 'serif', 76, INK, ap(t, t0 + 0.3, 0.7), 'center', shadow=0.6)
    cx, cy = 960, 600
    q = ap(t, ts - 0.4, 1.0)
    for k in range(5):
        ang = -math.pi / 2 + (k - 2) * 0.55; x = cx + 380 * math.cos(ang + math.pi); y = cy + 200 * math.sin(ang + math.pi) * -1
        person(cv, cx + (k - 2) * 200, cy + 240, 120, MUTED, ap(t, ts - 0.4 + k * 0.1, 0.5))
    walk = ap(t, ts - 0.6, 1.4)
    person(cv, 160 + (cx - 160) * walk, cy + 60, 150, GOLD, walk)
    qu = ap(t, tu - 0.2, 0.6)
    if qu > 0: icon(cv, 'eye', cx, cy - 120, 80, GOLD, a=qu, glow_a=0.5)
    for k in range(3):
        qb = pop(t, tb + k * 0.25, 0.6)
        if qb > 0: tile(cv, 'bot', cx - 300 + k * 300, cy - 160 + (k % 2) * -40, 110, TEAL, t=clamp(qb))
    text(cv, 'the agents that carry the work', 960, 1000, 'hand', 52, GOLD, ap(t, tc - 0.3, 0.6), 'center', shadow=0.5)

def s_ask(cv, t, t0, t1):
    tt = cue('y08', 'teach'); tc = cue('y08', 'comments'); th = cue('y08', 'helps'); tb = cue('y08', 'build')
    q = pop(t, t0 + 0.2, 0.6)
    if q > 0:
        cv.save(); cv.translate(640, 480); cv.scale(clamp(q), clamp(q))
        rrect(cv, -330, -130, 660, 240, 40, '#ffffff', 0.97, shadow=0.4)
        p = skia.Path(); p.moveTo(-200, 108); p.lineTo(-240, 180); p.lineTo(-140, 108); p.close(); cv.drawPath(p, paint('#ffffff', 0.97))
        icon(cv, 'circle-user', -260, -60, 60, '#6b7280')
        text(cv, typed('Could you teach us about...', lin(t, tc - 0.2, 1.0)), -210, -48, 'inter-m', 36, DARK, 1.0)
        rrect(cv, -260, 10, 440, 18, 9, '#c9ced8', 1.0)
        cv.restore()
    qb = ap(t, tb - 0.4, 0.8)
    line(cv, [(1000, 480), (1200, 480)], INK, 6, ap(t, th - 0.2, 0.5), 0.8, arrow=True)
    if qb > 0:
        card(cv, 1260, 330, 420, 300, qb, '#ffffff'); rrect(cv, 1260, 330, 420, 14, 7, GOLD, qb)
        icon(cv, 'sparkles', 1340, 420, 60, '#d99a1e', a=qb); text(cv, 'Your topic', 1390, 432, 'inter-k', 40, DARK, qb)
        para(cv, 'a new course, built for you', 1300, 520, 'inter-m', 30, '#374151', qb, maxw=360)

def s_one_ask(cv, t, t0, t1):
    to = cue('y09', 'ask'); tn = cue('y09', 'next'); th = cue('y09', 'head'); tu = cue('y09', 'understand'); tc = cue('y09', 'carry'); tl = cue('y09', 'life')
    qo = ap(t, t0 + 0.2, 0.6) * (1 - ap(t, tn - 0.4, 0.4))
    if qo > 0: chip(cv, 'my one ask', 960, 520, GOLD, qo, 56)
    q = ap(t, tn - 0.3, 0.6) * (1 - ap(t, th - 0.2, 0.6))
    if q > 0:
        icon(cv, 'wrench', 960, 480, 160, MUTED, a=q); cross(cv, 960, 480, 100, lin(t, tn + 0.5, 0.5), q)
        text(cv, "don't just learn the next tool", 960, 720, 'serif-i', 58, INK, q, 'center', shadow=0.6)
    qa = ap(t, tu - 0.4, 0.8)
    if qa > 0:
        letter_block(cv, 'A', 700, 460, 260, CORAL, flip=1.0, back_icon='bot', back_col=TEAL, a=qa)
        text(cv, 'understand agents', 700, 720, 'serif', 60, INK, ap(t, tu, 0.6), 'center', shadow=0.6)
    qc = ap(t, tc - 0.4, 0.8)
    if qc > 0:
        bob = math.sin(t * 3) * 6
        icon(cv, 'bot', 1260, 470 + bob, 150, TEAL, a=qc, glow_a=0.5)
        for k in range(3): rrect(cv, 1200 + k * 20, 330 - k * 50 + bob, 120, 44, 8, [GOLD, CORAL, SKY][k], qc)
        text(cv, 'let them carry the work', 1300, 720, 'hand', 54, GOLD, qc, 'center', shadow=0.5)
    ql = ap(t, tl - 0.3, 0.8)
    if ql > 0:
        text(cv, 'so you can carry your life', 960, 900, 'serif-i', 72, INK, ql, 'center', shadow=0.7)

def s_end(cv, t, t0, t1):
    tp = cue('y10', 'playlist'); tw = cue('y10', 'website'); ts = cue('y10', 'inside')
    q = pop(t, t0 + 0.3, 0.7)
    if q > 0:
        cv.save(); cv.translate(960, 230); cv.scale(clamp(q), clamp(q))
        rrect(cv, -330, -85, 660, 170, 30, '#ffffff', 1.0, shadow=0.4)
        draw_image(cv, image('/home/user/work/tour/logo-h.png'), -230, -78, 460, 157, 1.0)
        cv.restore()
    qp = pop(t, tp - 0.4, 0.6)
    if qp > 0:
        cv.save(); cv.translate(960, 520); cv.scale(clamp(qp), clamp(qp))
        rrect(cv, -470, -80, 940, 160, 80, '#101634', 0.95, shadow=0.4); rrect(cv, -470, -80, 940, 160, 80, CORAL, 0.9, stroke=3)
        icon(cv, 'list-checks', -380, 0, 64, CORAL); text(cv, 'The full course is in our playlist', -320, 16, 'inter-b', 44, INK, 1.0)
        cv.restore()
    qw = pop(t, tw - 0.4, 0.6)
    if qw > 0:
        cv.save(); cv.translate(960, 730); cv.scale(clamp(qw), clamp(qw))
        rrect(cv, -330, -70, 660, 140, 70, '#2563eb', 1.0, shadow=0.4)
        icon(cv, 'globe', -250, 0, 60, '#ffffff'); text(cv, 'gennoor.com', -200, 18, 'inter-k', 54, '#ffffff', 1.0)
        cv.restore()
        text(cv, 'for more updates', 960, 860, 'hand', 52, GOLD, ap(t, tw + 0.3, 0.6), 'center', shadow=0.5)
    qs = pop(t, ts + 0.8, 0.7)
    if qs > 0:
        tile(cv, 'bell', 960, 980, 90, GOLD, t=clamp(qs))
