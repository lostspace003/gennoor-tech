"""Drawing kit for the 'A is for Agent' film: skia, 1920x1080."""
import math, re, os, json, functools
import skia
import svgpath
import numpy as np

W, H = 1920, 1080
ROOT = '/home/user/work/tour'
FONTS = f'{ROOT}/fonts'

# ---------- colours ----------
def C(hexs, a=1.0):
    hexs = hexs.lstrip('#'); r, g, b = int(hexs[0:2], 16), int(hexs[2:4], 16), int(hexs[4:6], 16)
    return skia.Color4f(r / 255, g / 255, b / 255, a)
INK = '#f7f2e8'; MUTED = '#c9c3d9'; GOLD = '#ffc857'; CORAL = '#ff7a59'; TEAL = '#3ddbd9'; SKY = '#6cb8ff'
VIOLET = '#b49cff'; GREEN = '#7ee08a'; ROSE = '#ff8fb1'; DARK = '#1d2433'; PAPER = '#fbf8f1'

def mix(a, b, t):
    a = a.lstrip('#'); b = b.lstrip('#'); t = max(0, min(1, t))
    ca = [int(a[i:i + 2], 16) for i in (0, 2, 4)]; cb = [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(ca, cb))

# ---------- easing ----------
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def lin(t, t0, d): return clamp((t - t0) / d) if d > 0 else (1.0 if t >= t0 else 0.0)
def eo(x): return 1 - (1 - x) ** 3
def eio(x): return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2
def back(x, s=1.6): x = clamp(x); return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2
def ap(t, t0, d=0.6): return eo(lin(t, t0, d))
def pop(t, t0, d=0.55): return back(lin(t, t0, d))

# ---------- fonts ----------
@functools.lru_cache(None)
def tf(name):
    paths = {'inter': '/usr/share/fonts/opentype/inter/Inter-Regular.otf', 'inter-m': '/usr/share/fonts/opentype/inter/Inter-Medium.otf',
             'inter-s': '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', 'inter-b': '/usr/share/fonts/opentype/inter/Inter-Bold.otf',
             'inter-x': '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf', 'inter-k': '/usr/share/fonts/opentype/inter/Inter-Black.otf',
             'serif': f'{FONTS}/DMSerifDisplay-Regular.ttf', 'serif-i': f'{FONTS}/DMSerifDisplay-Italic.ttf', 'hand': f'{FONTS}/Caveat.ttf'}
    return skia.Typeface.MakeFromFile(paths[name])
@functools.lru_cache(None)
def font(name, size): f = skia.Font(tf(name), size); f.setEdging(skia.Font.Edging.kAntiAlias); f.setSubpixel(True); return f

def paint(col, a=1.0, stroke=None, blur=None, cap='round'):
    c = C(col, a) if isinstance(col, str) else col
    p = skia.Paint(Color4f=c, AntiAlias=True)
    if stroke is not None:
        p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(stroke)
        p.setStrokeCap(skia.Paint.kRound_Cap if cap == 'round' else skia.Paint.kButt_Cap); p.setStrokeJoin(skia.Paint.kRound_Join)
    if blur: p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    return p

def text_w(s, f): return f.measureText(s)
def text(cv, s, x, y, fn='inter-b', size=40, col=INK, a=1.0, align='left', shadow=0.0, spacing=0):
    if a <= 0.003 or not s: return 0
    f = font(fn, size); w = text_w(s, f) + spacing * max(0, len(s) - 1)
    if align == 'center': x -= w / 2
    elif align == 'right': x -= w
    if shadow > 0:
        cv.drawString(s, x, y + size * 0.05, f, paint('#000000', a * shadow, blur=size * 0.12))
        if fn == 'hand': cv.drawString(s, x, y + size * 0.03, f, paint('#000000', a * shadow * 0.8, blur=size * 0.05))
    if spacing:
        for ch in s:
            cv.drawString(ch, x, y, f, paint(col, a)); x += text_w(ch, f) + spacing
    else:
        cv.drawString(s, x, y, f, paint(col, a))
    return w

def wrap(s, fn, size, maxw):
    f = font(fn, size); words = s.split(); lines = []; cur = ''
    for w_ in words:
        t = (cur + ' ' + w_).strip()
        if text_w(t, f) > maxw and cur: lines.append(cur); cur = w_
        else: cur = t
    if cur: lines.append(cur)
    return lines

def para(cv, s, x, y, fn='inter-m', size=34, col=INK, a=1.0, align='left', maxw=800, lh=1.25, shadow=0.0):
    for i, ln in enumerate(wrap(s, fn, size, maxw)):
        text(cv, ln, x, y + i * size * lh, fn, size, col, a, align, shadow)

def typed(s, p):  # first part of a string, as if typed
    n = int(round(len(s) * clamp(p))); return s[:n]

# ---------- shapes ----------
def rrect(cv, x, y, w, h, r, col, a=1.0, stroke=None, shadow=0.0, blur=None):
    rr = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), r, r)
    if shadow > 0:
        sp = paint('#000000', shadow * a, blur=18); rs = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y + 10, w, h), r, r); cv.drawRRect(rs, sp)
    cv.drawRRect(rr, paint(col, a, stroke=stroke, blur=blur))

def circle(cv, x, y, r, col, a=1.0, stroke=None, blur=None): cv.drawCircle(x, y, r, paint(col, a, stroke=stroke, blur=blur))
def glow(cv, x, y, r, col, a=0.5): cv.drawCircle(x, y, r, paint(col, a, blur=r * 0.6))

def line(cv, pts, col, w=4, p=1.0, a=1.0, arrow=False, dash=None):
    if p <= 0 or a <= 0: return
    path = skia.Path(); path.moveTo(*pts[0])
    for q in pts[1:]: path.lineTo(*q)
    draw_trim(cv, path, p, paint(col, a, stroke=w), dash)
    if arrow and p > 0.97:
        (x0, y0), (x1, y1) = pts[-2], pts[-1]; ang = math.atan2(y1 - y0, x1 - x0); L = w * 3.6
        hp = skia.Path(); hp.moveTo(x1 - L * math.cos(ang - 0.45), y1 - L * math.sin(ang - 0.45)); hp.lineTo(x1, y1)
        hp.lineTo(x1 - L * math.cos(ang + 0.45), y1 - L * math.sin(ang + 0.45)); cv.drawPath(hp, paint(col, a, stroke=w))

def curve(cv, p0, c0, c1, p1, col, w=4, p=1.0, a=1.0, dash=None):
    if p <= 0 or a <= 0: return
    path = skia.Path(); path.moveTo(*p0); path.cubicTo(*c0, *c1, *p1); draw_trim(cv, path, p, paint(col, a, stroke=w), dash)

def draw_trim(cv, path, p, pt, dash=None):
    if dash: pt.setPathEffect(skia.DashPathEffect.Make(dash, 0))
    if p >= 0.999: cv.drawPath(path, pt); return
    meas = skia.PathMeasure(path, False); total = 0.0; segs = []
    while True:
        L = meas.getLength(); segs.append(L); total += L
        if not meas.nextContour(): break
    want = total * p; meas = skia.PathMeasure(path, False); out = skia.Path()
    while True:
        L = meas.getLength()
        if want <= 0: break
        meas.getSegment(0, min(L, want), out, True); want -= L
        if not meas.nextContour(): break
    cv.drawPath(out, pt)

# ---------- icons (lucide, ISC licence) ----------
ICON_DIR = f'{ROOT}/icons'
@functools.lru_cache(None)
def icon_paths(name):
    s = open(f'{ICON_DIR}/{name}.svg').read(); paths = []
    for tag, attrs in re.findall(r'<(path|circle|rect|line|ellipse)\b([^>]*)/?>', s):
        a = dict(re.findall(r'([a-z0-9-]+)="([^"]*)"', attrs)); p = skia.Path()
        if tag == 'path': p = svgpath.parse(a['d'])
        elif tag == 'circle': p.addCircle(float(a['cx']), float(a['cy']), float(a['r']))
        elif tag == 'ellipse':
            cx, cy, rx, ry = (float(a[k]) for k in ('cx', 'cy', 'rx', 'ry')); p.addOval(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry))
        elif tag == 'line': p.moveTo(float(a['x1']), float(a['y1'])); p.lineTo(float(a['x2']), float(a['y2']))
        elif tag == 'rect':
            x, y = float(a.get('x', 0)), float(a.get('y', 0)); w_, h_ = float(a['width']), float(a['height']); rx = float(a.get('rx', 0))
            p.addRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w_, h_), rx, rx))
        paths.append(p)
    return paths

def icon(cv, name, cx, cy, size, col=INK, p=1.0, a=1.0, sw=2.0, glow_a=0.0):
    if a <= 0 or p <= 0: return
    s = size / 24.0; cv.save(); cv.translate(cx - size / 2, cy - size / 2); cv.scale(s, s)
    ps = icon_paths(name); n = len(ps)
    for i, path in enumerate(ps):
        q = clamp(p * n - i) if p < 1 else 1.0
        if q <= 0: continue
        if glow_a > 0: draw_trim(cv, path, q, paint(col, a * glow_a, stroke=sw * 2.4, blur=1.6))
        draw_trim(cv, path, q, paint(col, a, stroke=sw))
    cv.restore()

def tile(cv, name, cx, cy, size, col, t=1.0, a=1.0, label=None, lab_size=None, lab_col=INK, fill_a=0.16, ring=True):
    """An icon on a soft rounded tile; t = arrival 0..1 (pops in, icon draws)."""
    if t <= 0 or a <= 0: return
    sc = back(clamp(t * 1.4)) ; aa = a * clamp(t * 3)
    cv.save(); cv.translate(cx, cy); cv.scale(sc, sc)
    r = size * 0.26
    glow(cv, 0, 0, size * 0.55, col, 0.18 * aa)
    rrect(cv, -size / 2, -size / 2, size, size, r, col, fill_a * aa)
    if ring: rrect(cv, -size / 2, -size / 2, size, size, r, col, 0.55 * aa, stroke=2.2)
    icon(cv, name, 0, 0, size * 0.56, col, p=clamp(t * 1.25), a=aa, sw=2.0)
    cv.restore()
    if label: text(cv, label, cx, cy + size / 2 + (lab_size or size * 0.22) * 1.35, 'inter-s', lab_size or size * 0.22, lab_col, aa, 'center', shadow=0.4)

def chip(cv, s, x, y, col, a=1.0, size=28, fill=None, align='center', ink=DARK):
    f = font('inter-s', size); w = text_w(s, f) + size * 1.2; h = size * 1.75
    if align == 'center': x -= w / 2
    rrect(cv, x, y - h / 2, w, h, h / 2, fill or col, a)
    text(cv, s, x + w / 2, y + size * 0.36, 'inter-s', size, ink, a, 'center')
    return w

# ---------- images ----------
@functools.lru_cache(None)
def image(path):
    return skia.Image.open(path)

def draw_image(cv, img, x, y, w, h, a=1.0, src=None, radius=0):
    p = skia.Paint(AntiAlias=True); p.setAlphaf(a)
    dst = skia.Rect.MakeXYWH(x, y, w, h)
    cv.save()
    if radius: cv.clipRRect(skia.RRect.MakeRectXY(dst, radius, radius), True)
    s = src or skia.Rect.MakeWH(img.width(), img.height())
    cv.drawImageRect(img, s, dst, skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), p)
    cv.restore()
