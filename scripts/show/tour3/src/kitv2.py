"""Scene building blocks for the journey film v2: screens that float and zoom, glowing nodes, kinetic headlines."""
import math
import skia
from core import *

def ease_keys(t, keys):
    """keys: [(time, value_tuple)], eased between neighbours."""
    if t <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t < t1:
            k = eio(clamp((t - t0) / max(1e-6, t1 - t0)))
            return tuple(a + (b - a) * k for a, b in zip(v0, v1))
    return keys[-1][1]

def fit_crop(c, w, h, im):
    sx, sy, sw, sh = c; asp = w / h; IW, IH = im.width(), im.height()
    cx, cy = sx + sw / 2, sy + sh / 2
    if sw / sh > asp: sh = sw / asp
    else: sw = sh * asp
    if sw > IW: sw = IW; sh = sw / asp
    if sh > IH: sh = IH; sw = sh * asp
    sx = min(max(0, cx - sw / 2), IW - sw); sy = min(max(0, cy - sh / 2), IH - sh)
    return (sx, sy, sw, sh)

def showcase(cv, t, im, box, crops, t_in, t_out=None, yaw=(-0.16, -0.06), pitch=0.04, callouts=(), sample=False, a=1.0,
             glow=CYAN, enter='rise', reflect=0.1):
    """A screenshot on a floating 3D screen. crops: [(time, (sx, sy, sw, sh))] in picture pixels (eased: the camera
    moves over the page). callouts: [(time, text, (ix, iy) picture point, (bx, by) label position, icon or logo)]."""
    k_in = ap(t, t_in, 0.9)
    k_out = 1.0 if t_out is None else 1 - ap(t, t_out - 0.5, 0.5)
    k = k_in * k_out * a
    if k <= 0.003: return None
    x, y, w, h = box
    if enter == 'rise': y += (1 - k_in) * 120
    elif enter == 'left': x -= (1 - k_in) * 300
    elif enter == 'right': x += (1 - k_in) * 300
    span = max(1.0, (t_out or t_in + 8) - t_in)
    yw = yaw[0] + (yaw[1] - yaw[0]) * eio(clamp((t - t_in) / span))
    sx, sy, sw, sh = ease_keys(t, [(ct, fit_crop(c, w, h, im)) for ct, c in crops])
    res = panel3d(cv, im, x, y, w, h, yaw=yw + (1 - k_in) * 0.25, pitch=pitch, a=k, src=(sx, sy, sw, sh), glow_col=glow, glow_a=0.32, reflect=reflect)
    if res is None: return None
    pts, m = res
    if sample:
        p0 = pts[1]
        pill(cv, 'Sample data', p0[0] - 110, p0[1] + 34, 20, a=k, ic='flask-conical', ic_col=AMBER)
    for c in callouts:
        ct, s, (ix, iy), (bx, by), ic = c
        if t < ct: continue
        if not (sx <= ix <= sx + sw and sy <= iy <= sy + sh): continue
        px = (ix - sx) / sw * w; py = (iy - sy) / sh * h
        anc = map_pt(m, px, py)
        kk = ap(t, ct, 0.5) * k
        if isinstance(ic, str) and ic.startswith('logo:'):
            callout(cv, s, anc, (bx, by), kk, size=28, logo_im=logo(ic[5:]))
        else:
            callout(cv, s, anc, (bx, by), kk, size=28, ic=ic)
    return m

def node(cv, t, t0, x, y, ic, label=None, col=CYAN, size=120, a=1.0, sub=None, logo_name=None, lab_size=30, ring=True):
    k = pop(t, t0, 0.6) * a
    if k <= 0.003: return
    kk = clamp(k)
    s = size * (0.6 + 0.4 * k)
    cv.drawCircle(x, y, s * 0.85, paint(col, 0.22 * kk, blur=s * 0.5))
    if logo_name:
        logo_tile(cv, logo(logo_name), x, y, s, a=kk)
    else:
        glass(cv, x - s / 2, y - s / 2, s, s, r=s * 0.28, a=kk, edge=(col, VIOLET), fill=0.10, glow_col=col, glow_a=0.15)
        icon(cv, ic, x, y, s * 0.5, col, p=ap(t, t0, 0.9), a=kk, sw=2.4, glow_a=0.4)
    if ring:
        rr = s * 0.62 + 20 * ap(t, t0, 1.2)
        cv.drawCircle(x, y, rr, paint(col, 0.35 * kk * (1 - ap(t, t0 + 0.3, 1.2)), stroke=2))
    if label: text(cv, label, x, y + s / 2 + lab_size * 1.35, 'inter-b', lab_size, INK, kk, align='center', shadow=0.7)
    if sub: text(cv, sub, x, y + s / 2 + lab_size * 1.35 + lab_size * 1.15, 'inter-m', lab_size * 0.78, MUTED, kk, align='center', shadow=0.6)

def beam(cv, t, t0, p0, p1, col=CYAN, a=1.0, bend=0.0, w=4):
    k = ap(t, t0, 0.7) * a
    if k <= 0.003: return
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - bend
    curve(cv, p0, (mx, my), (mx, my), p1, col, w=w, p=k, a=0.8 * clamp(a))
    if core_rec_on() and k > 0.5:   # layout check: where the line runs
        pts = []
        for i in range(1, 20):
            u = i / 20 * min(1, k)
            pts.append(((1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * mx + u * u * p1[0], (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * my + u * u * p1[1]))
        rec_line(cv, pts)
    # a bright packet travelling along
    if k >= 1:
        u = ((t - t0) * 0.6) % 1
        bx = (1 - u) ** 2 * p0[0] + 2 * (1 - u) * u * mx + u * u * p1[0]
        by = (1 - u) ** 2 * p0[1] + 2 * (1 - u) * u * my + u * u * p1[1]
        cv.drawCircle(bx, by, 7, paint('#ffffff', 0.9 * a, blur=4))

def headline(cv, t, T, lid, y, size=88, words=None, cols=(INK, CYAN), x=None, W=1920, fn='inter-k', a=1.0, sweep_at=None):
    """Words of a short headline rising in time with the matching spoken words of line `lid`."""
    words = words or []
    starts = []
    for w_ in words:
        starts.append(T.cue(lid, w_.strip('.,!?'), after=-0.05))
    words_in(cv, words, (x if x is not None else W / 2), y, size, t, starts, cols=cols, fn=fn, a=a)
    if sweep_at is not None and t > sweep_at:
        pass

def caption_box(cv, s, x, y, size=34, a=1.0, col=INK, maxw=900, align='center'):
    if a <= 0.003: return
    para(cv, s, x, y, 'inter-s', size, col, a, align=align, maxw=maxw, lh=1.25, shadow=0.8)

def fade_in_out(t, t0, t1, d=0.5):
    return ap(t, t0, d) * (1 - ap(t, t1 - d, d))

def counter(cv, t, t0, d, value, x, y, size, suffix='', cols=(AMBER, CORAL), a=1.0, fmt='{:,}'):
    k = eo(clamp((t - t0) / d))
    if t < t0: return
    v = int(value * k)
    gtext(cv, fmt.format(v) + suffix, x, y, size, cols, 'inter-k', a * ap(t, t0, 0.3))

def portrait(cv, t, t0, cx, cy, r, a=1.0, ring_col=AMBER):
    k = ap(t, t0, 0.8) * a
    if k <= 0.003: return
    im = img('/home/user/work/v2/logos/jalal-cutout.png')
    cv.drawCircle(cx, cy, r * 1.25, paint(ring_col, 0.25 * k, blur=r * 0.5))
    cv.save()
    path = skia.Path(); path.addCircle(cx, cy, r); cv.clipPath(path, doAntiAlias=True)
    p = skia.Paint(); p.setShader(skia.GradientShader.MakeLinear([skia.Point(cx - r, cy - r), skia.Point(cx + r, cy + r)], [C('#2a1a5e', k), C('#0b1c4a', k)]))
    cv.drawCircle(cx, cy, r, p)
    cv.drawCircle(cx, cy - r * 0.15, r * 0.7, paint(ring_col, 0.5 * k, blur=r * 0.35))
    draw_img(cv, im, cx - r, cy - r, 2 * r, 2 * r, k, src=(160, 40, 680, 680))
    cv.restore()
    e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=5)
    e.setShader(skia.GradientShader.MakeSweep(cx, cy, [C(AMBER, k), C(CYAN, k), C(VIOLET, k), C(AMBER, k)]))
    cv.drawCircle(cx, cy, r + 4, e)
    # orbiting light
    ang = t * 0.9
    cv.drawCircle(cx + (r + 4) * math.cos(ang), cy + (r + 4) * math.sin(ang), 7, paint('#ffffff', 0.9 * k, blur=3))

CUT = '/home/user/work/v2/logos/jalal-cutout.png'

def hero_photo(cv, t, x, y, w, h, a=1.0, t0=0.0, accent=AMBER):
    """The owner's photo, cut out, standing in a glowing frame: light behind him, a slow push in, a soft light passing."""
    if a <= 0.003: return
    im = img(CUT)
    rr = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), 44, 44)
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x - 12, y - 12, w + 24, h + 24), 54, 54), paint(accent, 0.3 * a, blur=60))
    cv.save(); cv.clipRRect(rr, doAntiAlias=True)
    p = skia.Paint()
    p.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y), skia.Point(x + w, y + h)], [C('#1a1450', a), C('#3a1d5c', a), C('#0b1c4a', a)]))
    cv.drawRect(skia.Rect.MakeXYWH(x, y, w, h), p)
    # light behind the head
    cv.drawCircle(x + w * 0.5, y + h * 0.38, w * 0.42, paint(accent, 0.55 * a, blur=w * 0.22))
    cv.drawCircle(x + w * 0.22, y + h * 0.85, w * 0.35, paint(CYAN, 0.35 * a, blur=w * 0.2))
    cv.drawCircle(x + w * 0.85, y + h * 0.2, w * 0.25, paint(VIOLET, 0.4 * a, blur=w * 0.2))
    # rings
    for j in range(3):
        cv.drawCircle(x + w * 0.5, y + h * 0.36, w * (0.3 + 0.09 * j) + 4 * math.sin(t * 1.2 + j), paint('#ffffff', 0.10 * a, stroke=2))
    # the cut-out, filling the frame from the chest up, slowly pushing in
    z = 1.0 + 0.05 * clamp((t - t0) / 12.0)
    side = max(w * 1.02, h * 0.86) * z
    px = x + w / 2 - side / 2; py = y + h - side * 0.98
    # rim light: a blurred glowing copy behind him
    gp = skia.Paint(); gp.setImageFilter(skia.ImageFilters.Blur(14, 14)); gp.setColorFilter(skia.ColorFilters.Blend(C(accent, 1.0), skia.BlendMode.kSrcIn)); gp.setAlphaf(0.7 * a)
    cv.drawImageRect(im, skia.Rect.MakeWH(im.width(), im.height()), skia.Rect.MakeXYWH(px, py - 6, side, side), SAMPLING, gp)
    q = skia.Paint(AntiAlias=True); q.setAlphaf(clamp(a))
    cv.drawImageRect(im, skia.Rect.MakeWH(im.width(), im.height()), skia.Rect.MakeXYWH(px, py, side, side), SAMPLING, q)
    # a soft light passing across every few seconds
    u = ((t - t0) / 5.0) % 1
    sx = x - w * 0.5 + u * w * 2
    sp = skia.Paint(); sp.setShader(skia.GradientShader.MakeLinear([skia.Point(sx - 120, y), skia.Point(sx + 120, y + 60)], [C('#ffffff', 0), C('#ffffff', 0.10 * a), C('#ffffff', 0)]))
    cv.drawRect(skia.Rect.MakeXYWH(x, y, w, h), sp)
    cv.restore()
    e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=4)
    e.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y), skia.Point(x + w, y + h)], [C(accent, a), C(CYAN, a), C(VIOLET, a)]))
    cv.drawRRect(rr, e)


# ---- v3: the owner's photo, softly fading into the scene, and his profile beside it ----
def fade_photo(cv, t, cx, bottom, size, a=1.0, t0=0.0, accent=None):
    """The cut-out standing in the scene with no frame: a warm glow behind, the lower edge fading away, a slow push in."""
    if a <= 0.003: return
    accent = accent or AMBER
    im = img(CUT)
    z = 1.0 + 0.05 * clamp((t - t0) / 12.0)
    s = size * z
    x, y = cx - s / 2, bottom - s
    g = skia.Paint(); g.setShader(skia.GradientShader.MakeRadial(skia.Point(cx, y + s * 0.42), s * 0.55,
        [C(accent, 0.5 * a), C(CYAN, 0.28 * a), C(CYAN, 0)], [0, 0.55, 1])); cv.drawCircle(cx, y + s * 0.42, s * 0.55, g)
    for j in range(3):
        cv.drawCircle(cx, y + s * 0.4, s * (0.3 + 0.07 * j) + 4 * math.sin(t * 1.1 + j), paint('#ffffff', 0.35 * a, stroke=2.5))
    cv.saveLayer(skia.Rect.MakeXYWH(x - 40, y - 40, s + 80, s + 80), None)
    q = skia.Paint(AntiAlias=True); q.setAlphaf(clamp(a))
    cv.drawImageRect(im, skia.Rect.MakeWH(im.width(), im.height()), skia.Rect.MakeXYWH(x, y, s, s), SAMPLING, q)
    m = skia.Paint(); m.setBlendMode(skia.BlendMode.kDstIn)
    m.setShader(skia.GradientShader.MakeLinear([skia.Point(0, y + s * 0.62), skia.Point(0, y + s)], [C('#ffffff', 1), C('#ffffff', 0)]))
    cv.drawRect(skia.Rect.MakeXYWH(x - 40, y - 40, s + 80, s + 80), m)
    cv.restore()

# From the owner's own trainer profile (23 Dec 2026), word for word.
PROFILE_TITLES = [('Senior AI Consultant', 'sparkles', AMBER), ('Technical Manager  |  Project Manager', 'briefcase', VIOLET),
                  ('Microsoft Certified Trainer since 2022', 'presentation', SKY)]
PROFILE_STATS = [('31', ['exams', 'passed']), ('27', ['active', 'certifications']), ('500+', ['corporate', 'trainings']),
                 ('3,000+', ['corporate', 'learners']), ('14+', ['years of', 'experience'])]
PROFILE_CLIENTS = ['MCIT Saudi Arabia', 'Bank of Tanzania', 'EY', 'Government of Bahrain', 'King Saud University and Taibah University',
                   'Microsoft Australia and New Zealand', 'Tech Mahindra']
# the owner asked for their real logos (23 Dec 2026), taken from each organisation's own website
CL = '/home/user/work/v3/clientlogos'
CLIENT_LOGOS = [(f'{CL}/final-mcit.png', None, '#ffffff'), (f'{CL}/final-bot.png', None, '#ffffff'), (f'{CL}/final-ey.png', None, '#2e2e38'),
                (f'{CL}/final-bahrain.png', None, '#ffffff'), (f'{CL}/final-ksu.png', None, '#ffffff'), (f'{CL}/final-taibah.png', None, '#ffffff'),
                ('/home/user/work/v2/logos/microsoft-tile.png', 'Australia & NZ', '#ffffff'), (f'{CL}/final-techm.png', None, '#ffffff')]

def logo_strip(cv, t, x, y, w, hh, t0, a=1.0, gap=12, step=0.1):
    """The client logos on small cards, in rows that fit the width. Returns the height used."""
    cx, cy = x, y
    for i, (path, cap, bgc) in enumerate(CLIENT_LOGOS):
        im = img(path); ih = hh - 16; iw = ih * im.width() / im.height()
        cw = iw + 24 + (text_w(cap, font('inter-b', hh * 0.32)) + 12 if cap else 0)
        if cx + cw > x + w: cx = x; cy += hh + gap
        k = ap(t, t0 + i * step, 0.3) * a
        if k > 0.003:
            cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx, cy + 4, cw, hh), 12, 12), paint('#1b2a55', 0.18 * k, blur=8))
            cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx, cy, cw, hh), 12, 12), paint(bgc, k))
            cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx, cy, cw, hh), 12, 12), paint('#c8d2e6', k, stroke=1.2))
            rec_box(cv, cx, cy, cw, hh, k)
            draw_img(cv, im, cx + 12, cy + 8, iw, ih, k)
            if cap: text(cv, cap, cx + 24 + iw, cy + hh * 0.62, 'inter-b', hh * 0.32, INK, k)
        cx += cw + gap
    return cy + hh - y
PROFILE_MS = ['AI-102', 'AI-103', 'AI-500', 'AB-100', 'AZ-400', 'DP-100', 'GH-300']
PROFILE_CLAUDE = ['Architect Pro', 'Architect', 'Developer', 'Associate']

def chip(cv, lab, x, y, k, dark=True, size=22):
    f = font('inter-b', size); tw = text_w(lab, f) + size * 1.6; hh = size * 2
    if k <= 0.003: return tw
    rr = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, tw, hh), hh / 2, hh / 2)
    rec_box(cv, x, y, tw, hh, k)
    if dark:
        cv.drawRRect(rr, paint(AMBER, 0.3 * k, blur=12)); cv.drawRRect(rr, paint('#14213d', k))
        text(cv, lab, x + size * 0.8, y + hh * 0.68, 'inter-b', size, '#ffffff', k)
    else:
        cv.drawRRect(rr, paint('#fff4ec', k)); cv.drawRRect(rr, paint(CORAL, 0.8 * k, stroke=1.8))
        text(cv, lab, x + size * 0.8, y + hh * 0.68, 'inter-b', size, '#a8401c', k)
    return tw

def profile_card(cv, t, x, y, w, t0, a=1.0, compact=False):
    """Who he is, from his trainer profile: name, titles, the numbers, then Claude and Microsoft certifications, a few lit up."""
    if a <= 0.003: return
    k = ap(t, t0, 0.6) * a
    h = 930 if not compact else 790
    dy = (1 - k) * 40
    glass(cv, x, y + dy, w, h, r=40, a=k, edge=(CYAN, AMBER))
    pad = 44; yy = y + dy + 90
    gtext(cv, 'Jalal Khan', x + pad, yy, 66, (INK, '#2b3f6b'), a=k, align='left', shadow=0)
    for i, (s_, ic, col) in enumerate(PROFILE_TITLES):
        kk = ap(t, t0 + 0.15 + i * 0.18, 0.35) * a
        yy += 52 if i else 62
        icon(cv, ic, x + pad + 16, yy - 10, 30, col, a=kk, sw=2.4)
        text(cv, s_, x + pad + 48, yy, 'inter-b', 28, INK, kk)
    # the numbers
    yy += 40
    stats = PROFILE_STATS if not compact else [PROFILE_STATS[i] for i in (0, 1, 2, 3)]
    cw = (w - 2 * pad) / len(stats)
    for i, (n, lab) in enumerate(stats):
        kk = ap(t, t0 + 0.7 + i * 0.14, 0.35) * a
        if kk <= 0.003: continue
        cx = x + pad + cw * i + cw / 2
        ns = 52
        while max(text_w(m, font('inter-k', ns)) for m, _ in stats) > cw - 26 and ns > 26: ns -= 2   # one size for all, each fits its column
        gtext(cv, n, cx, yy + 62, ns, (AMBER, CORAL), a=kk, shadow=0)
        for j, ln in enumerate(lab):
            text(cv, ln, cx, yy + 96 + j * 24, 'inter-s', 20, MUTED, kk, align='center')
    yy += 176
    # Claude by Anthropic
    kk = ap(t, t0 + 1.4, 0.35) * a
    logo_tile(cv, logo('claude'), x + pad + 26, yy + 22, 52, a=kk)
    text(cv, 'Claude by Anthropic: 4 certifications', x + pad + 66, yy + 31, 'inter-k', 24, INK, kk)
    cx = x + pad; yy += 62
    for i, lab in enumerate(PROFILE_CLAUDE):
        cx += chip(cv, lab, cx, yy, ap(t, t0 + 1.55 + i * 0.1, 0.3) * a, dark=False) + 10
    yy += 70
    # Microsoft, a few lit up
    kk = ap(t, t0 + 2.0, 0.35) * a
    logo_tile(cv, logo('microsoft-tile'), x + pad + 26, yy + 22, 52, a=kk)
    text(cv, 'Microsoft: 27 active, 3 at Expert level', x + pad + 66, yy + 31, 'inter-k', 24, INK, kk)
    cx = x + pad; yy += 62
    for i, lab in enumerate(PROFILE_MS if not compact else PROFILE_MS[:5]):
        kk = ap(t, t0 + 2.15 + i * 0.08, 0.3) * a
        f = font('inter-b', 22)
        if cx + text_w(lab, f) + 36 > x + w - pad: break
        cx += chip(cv, lab, cx, yy, kk, dark=True) + 10
    if compact: return
    # who he has trained for: their real logos
    yy += 82
    kk = ap(t, t0 + 2.7, 0.35) * a
    text(cv, 'DELIVERED FOR', x + pad, yy, 'inter-k', 20, MUTED, kk, spacing=2)
    logo_strip(cv, t, x + pad, yy + 14, w - 2 * pad, 52, t0 + 2.85, a, gap=10, step=0.08)
