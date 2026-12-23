"""Journey film v2: shared drawing helpers on top of the v1 kit (fonts, icons, easing)."""
import sys, math, functools
sys.path.insert(0, '/home/user/work/tour/src')
import skia, numpy as np
from kit import (C, INK, MUTED, GOLD, CORAL, TEAL, SKY, VIOLET, GREEN, ROSE, DARK, mix, clamp, lin, eo, eio, back, ap, pop,
                 font, paint, text_w, text, wrap, para, rrect, circle, glow, line, curve, icon, icon_paths)
from PIL import Image

V2 = '/home/user/work/v2'
# ---- version 3: the bright look. Dark navy ink, deeper colours that read on a light background.
INK = '#14213d'; MUTED = '#4b5a78'; CYAN = '#0aa5bd'; AMBER = '#f28a12'; VIOLET = '#6b4fe0'; CORAL = '#ff5b3a'
GREEN = '#16a35a'; BLUE = '#2f6bff'; ROSE = '#e94b86'; GOLD = '#f2a20c'; NAVY = '#14213d'; SKY = '#2f8cff'
import kit as _kit
_text0 = _kit.text
# ---- layout check: every word and every card drawn, in screen space (core.REC is None unless a check runs) ----
REC = None
def _map(cv, x, y, w, h):
    m = cv.getTotalMatrix(); r = m.mapRect(skia.Rect.MakeXYWH(x, y, w, h)); return (r.left(), r.top(), r.width(), r.height())
def rec_text(cv, s, x, y, size, w, a):
    if REC is not None and a > 0.6 and s.strip(): REC.append(('t', _map(cv, x, y - size * 0.74, w, size * 0.92), s, a))
def core_rec_on(): return REC is not None
def rec_line(cv, pts):
    if REC is None: return
    m = cv.getTotalMatrix(); REC.append(('l', [tuple(m.mapXY(x, y)) for x, y in pts], '', 1.0))
def rec_box(cv, x, y, w, h, a):
    if REC is not None and a > 0.5: REC.append(('b', _map(cv, x, y, w, h), '', a))
def text(cv, s, x, y, fn='inter-b', size=40, col=None, a=1.0, align='left', shadow=0.0, spacing=0):
    if REC is not None and a > 0.6:
        f = font(fn, size); w = text_w(s, f) + spacing * max(0, len(s) - 1)
        x0 = x - w / 2 if align == 'center' else (x - w if align == 'right' else x)
        rec_text(cv, s, x0, y, size, w, a)
    return _text0(cv, s, x, y, fn, size, INK if col is None else col, a, align, min(shadow, 0.12), spacing)
_kit.text = text
def para(cv, s, x, y, fn='inter-m', size=34, col=None, a=1.0, align='left', maxw=800, lh=1.25, shadow=0.0):
    return _kit.para(cv, s, x, y, fn, size, INK if col is None else col, a, align, maxw, lh, 0)

# ---------- images ----------
@functools.lru_cache(None)
def img(path, rgba=False):
    im = Image.open(path).convert('RGBA')
    a = np.ascontiguousarray(np.asarray(im))
    return skia.Image.fromarray(a, colorType=skia.ColorType.kRGBA_8888_ColorType)

def shot(name):
    for ext in ('.jpg', '.png'):
        for d in (f'{V2}/shots', f'{V2}/admin'):
            p = f'{d}/{name}{ext}'
            try:
                open(p).close(); return img(p)
            except OSError: pass
    raise FileNotFoundError(name)

def logo(name): return img(f'{V2}/logos/{name}.png')

SAMPLING = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)

def draw_img(cv, im, x, y, w, h, a=1.0, src=None, radius=0):
    p = skia.Paint(AntiAlias=True); p.setAlphaf(clamp(a))
    dst = skia.Rect.MakeXYWH(x, y, w, h)
    s = skia.Rect.MakeXYWH(*src) if src else skia.Rect.MakeWH(im.width(), im.height())
    cv.save()
    if radius: cv.clipRRect(skia.RRect.MakeRectXY(dst, radius, radius), doAntiAlias=True)
    cv.drawImageRect(im, s, dst, SAMPLING, p)
    cv.restore()

# ---------- glass ----------
def glass(cv, x, y, w, h, r=26, a=1.0, tint='#ffffff', fill=0.07, edge=(CYAN, AMBER), shadow=0.55, glow_col=None, glow_a=0.0):
    """Version 3: a bright white card with a soft shadow and a thin teal-to-orange edge. `tint` other than white keeps a coloured card."""
    if a <= 0.003: return
    rec_box(cv, x, y, w, h, a)
    rect = skia.Rect.MakeXYWH(x, y, w, h); rr = skia.RRect.MakeRectXY(rect, r, r)
    if shadow > 0:
        cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y + 14, w, h), r, r), paint('#1b2a55', 0.22 * a, blur=26))
    if glow_col and glow_a > 0:
        cv.drawRRect(rr, paint(glow_col, glow_a * a * 0.8, blur=36))
    p = skia.Paint(AntiAlias=True)
    if tint == '#ffffff':
        p.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y), skia.Point(x, y + h)], [C('#ffffff', 0.96 * a), C('#f3f7ff', 0.90 * a)]))
    else:
        p.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y), skia.Point(x, y + h)], [C(tint, min(1, fill + 0.45) * a), C(tint, min(1, fill + 0.3) * a)]))
    cv.drawRRect(rr, p)
    e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=2.5)
    e.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y), skia.Point(x + w, y + h)], [C(edge[0], 0.75 * a), C('#ffffff', 0.5 * a), C(edge[1], 0.75 * a)]))
    cv.drawRRect(rr, e)

def pill(cv, s, cx, cy, size=30, a=1.0, col=None, fill='#ffffff', fill_a=0.1, edge=(CYAN, AMBER), ic=None, ic_col=None, logo_im=None, fn='inter-s'):
    if a <= 0.003: return 0
    col = col or INK
    f = font(fn, size); tw = text_w(s, f); pad = size * 0.75; icw = size * 1.35 if (ic or logo_im) else 0
    w = tw + pad * 2 + icw; h = size * 1.9; x = cx - w / 2; y = cy - h / 2
    glass(cv, x, y, w, h, r=h / 2, a=a, tint=fill, fill=fill_a, edge=edge, shadow=0.5)
    if logo_im is not None:
        s_ = size * 1.25; rrect(cv, x + pad * 0.6, cy - s_ / 2 - 2, s_ + 4, s_ + 4, 8, '#ffffff', a)
        draw_img(cv, logo_im, x + pad * 0.6 + 2, cy - s_ / 2, s_, s_, a)
    elif ic:
        icon(cv, ic, x + pad * 0.6 + size * 0.6, cy, size * 1.05, ic_col or CYAN, a=a, sw=2.2)
    text(cv, s, x + pad + icw - (pad * 0.25 if icw else 0), cy + size * 0.36, fn, size, col, a)
    return w

def logo_tile(cv, im, cx, cy, s, a=1.0, glow_col=None, label=None, lab_size=26):
    glow_col = None
    if a <= 0.003: return
    if glow_col: cv.drawCircle(cx, cy, s * 0.75, paint(glow_col, 0.35 * a, blur=s * 0.4))
    rr = skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - s / 2, cy - s / 2, s, s), s * 0.22, s * 0.22)
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - s / 2, cy - s / 2 + s * 0.08, s, s), s * 0.22, s * 0.22), paint('#1b2a55', 0.25 * a, blur=s * 0.12))
    cv.drawRRect(rr, paint('#ffffff', a))
    m = s * 0.12
    ratio = im.height() / im.width()
    iw = s - 2 * m; ih = iw * ratio
    draw_img(cv, im, cx - iw / 2, cy - ih / 2, iw, ih, a)
    if label: pill(cv, label, cx, cy + s / 2 + lab_size * 1.3, lab_size * 0.8, a=a)

# ---------- gradient text ----------
def gtext(cv, s, x, y, size, cols=None, fn='inter-k', a=1.0, align='center', shadow=0.6, sweep=None, spacing=0):
    cols = cols or (INK, CYAN)
    if a <= 0.003 or not s: return 0
    f = font(fn, size); w = text_w(s, f)
    if align == 'center': x -= w / 2
    elif align == 'right': x -= w
    rec_text(cv, s, x, y, size, w, a)
    if shadow:  # a white halo so the words lift off the painting
        cv.drawString(s, x, y, f, paint('#ffffff', 0.9 * a, stroke=size * 0.14, blur=size * 0.06))
        cv.drawString(s, x, y + size * 0.05, f, paint('#1b2a55', 0.18 * a, blur=size * 0.1))
    p = skia.Paint(AntiAlias=True)
    p.setShader(skia.GradientShader.MakeLinear([skia.Point(x, y - size), skia.Point(x + w, y)], [C(c, a) for c in cols]))
    cv.drawString(s, x, y, f, p)
    if sweep is not None and 0 < sweep < 1:  # a soft light passing over the letters
        sx = x - 200 + (w + 400) * sweep
        q = skia.Paint(AntiAlias=True)
        q.setShader(skia.GradientShader.MakeLinear([skia.Point(sx - 120, y), skia.Point(sx + 120, y)],
                    [C('#ffffff', 0), C('#ffffff', 0.85 * a), C('#ffffff', 0)]))
        cv.drawString(s, x, y, f, q)
    return w

def words_in(cv, words, x, y, size, t, starts, cols=None, fn='inter-k', align='center', gap=0.28, a=1.0, rise=40):
    """Words that rise in one by one at their own start times (kinetic type)."""
    cols = cols or (INK, CYAN)
    f = font(fn, size); ws = [text_w(w_, f) for w_ in words]; sp = size * gap
    total = sum(ws) + sp * (len(words) - 1)
    cx = x - total / 2 if align == 'center' else x
    for w_, wd, st in zip(words, ws, starts):
        k = ap(t, st, 0.45)
        if k > 0:
            gtext(cv, w_, cx, y + rise * (1 - k), size, cols, fn, a * k, align='left')
        cx += wd + sp
    return total

# ---------- 3D panel (a screen floating with perspective) ----------
def quad(x, y, w, h, yaw=0.0, pitch=0.0, depth=0.0):
    """Corners of a w x h rectangle centred at (x+w/2, y+h/2) turned by yaw/pitch (radians), simple perspective."""
    cx, cy = x + w / 2, y + h / 2; f = 1800.0
    pts = []
    for (u, v) in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)):
        X = u * math.cos(yaw); Z = u * math.sin(yaw) + depth
        Y = v * math.cos(pitch); Z += v * math.sin(pitch)
        s = f / (f + Z)
        pts.append((cx + X * s, cy + Y * s))
    return pts

def panel3d(cv, im, x, y, w, h, yaw=0.0, pitch=0.0, a=1.0, src=None, radius=18, frame=True, glow_col=CYAN, glow_a=0.35, reflect=0.18, depth=0.0):
    if a <= 0.003: return None
    pts = quad(x, y, w, h, yaw, pitch, depth)
    m = skia.Matrix()
    m.setPolyToPoly([skia.Point(0, 0), skia.Point(w, 0), skia.Point(w, h), skia.Point(0, h)], [skia.Point(*p) for p in pts])
    # shadow + glow under the screen
    path = skia.Path(); path.addPoly([skia.Point(*p) for p in pts], True)
    sh = paint('#1b2a55', 0.3 * a, blur=40); cv.save(); cv.translate(0, 30); cv.drawPath(path, sh); cv.restore()
    if glow_a > 0: cv.drawPath(path, paint(glow_col, glow_a * a, blur=60))
    cv.save(); cv.concat(m)
    rr = skia.RRect.MakeRectXY(skia.Rect.MakeWH(w, h), radius, radius)
    cv.clipRRect(rr, doAntiAlias=True)
    p = skia.Paint(AntiAlias=True); p.setAlphaf(clamp(a))
    s = skia.Rect.MakeXYWH(*src) if src else skia.Rect.MakeWH(im.width(), im.height())
    cv.drawImageRect(im, s, skia.Rect.MakeWH(w, h), SAMPLING, p)
    # glass sheen
    q = skia.Paint(AntiAlias=True)
    q.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(w * 0.6, h)], [C('#ffffff', 0.10 * a), C('#ffffff', 0.0)]))
    cv.drawRect(skia.Rect.MakeWH(w, h), q)
    cv.restore()
    if frame:
        e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=2.5)
        e.setShader(skia.GradientShader.MakeLinear([skia.Point(*pts[0]), skia.Point(*pts[2])], [C(CYAN, 0.9 * a), C('#ffffff', 0.25 * a), C(VIOLET, 0.9 * a)]))
        cv.save(); cv.concat(m); cv.drawRRect(rr, e); cv.restore()
    if reflect > 0:  # a faint mirror image under the screen
        cv.save()
        rm = skia.Matrix(); rm.setPolyToPoly([skia.Point(0, 0), skia.Point(w, 0), skia.Point(w, h), skia.Point(0, h)],
                                             [skia.Point(pts[3][0], pts[3][1] + 8), skia.Point(pts[2][0], pts[2][1] + 8),
                                              skia.Point(pts[2][0], pts[2][1] + 8 + h * 0.35), skia.Point(pts[3][0], pts[3][1] + 8 + h * 0.35)])
        cv.concat(rm)
        p2 = skia.Paint(AntiAlias=True)
        p2.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, h)], [C('#ffffff', reflect * a), C('#ffffff', 0)]))
        cv.saveLayer(skia.Rect.MakeWH(w, h), None)
        flip = skia.Matrix(); flip.setScale(1, -1); flip.postTranslate(0, h)
        cv.save(); cv.concat(flip); cv.drawImageRect(im, s, skia.Rect.MakeWH(w, h), SAMPLING, skia.Paint()); cv.restore()
        p3 = skia.Paint(); p3.setBlendMode(skia.BlendMode.kDstIn)
        p3.setShader(skia.GradientShader.MakeLinear([skia.Point(0, 0), skia.Point(0, h)], [C('#ffffff', reflect * a), C('#ffffff', 0)]))
        cv.drawRect(skia.Rect.MakeWH(w, h), p3)
        cv.restore(); cv.restore()
    return pts, m

def map_pt(m, x, y):
    p = m.mapXY(x, y); return (p.x(), p.y())

def callout(cv, s, anchor, at, a=1.0, size=30, ic=None, col=CYAN, logo_im=None):
    """A glass label at `at` with a glowing thread to `anchor` (a point on a screen)."""
    if a <= 0.003: return
    ax, ay = anchor; bx, by = at
    k = clamp(a)
    curve(cv, (ax, ay), (ax, (ay + by) / 2), (bx, (ay + by) / 2), (bx, by), col, w=3, p=k, a=0.85 * k)
    cv.drawCircle(ax, ay, 9, paint(col, 0.5 * k, blur=8)); cv.drawCircle(ax, ay, 5, paint('#ffffff', k))
    pill(cv, s, bx, by, size, a=k, ic=ic, ic_col=col, logo_im=logo_im)

def big_number(cv, s, x, y, size, t, t0, col=AMBER, a=1.0):
    """A huge numeral that lands with a flash (for the ad's 1 to 5)."""
    k = lin(t, t0, 0.35)
    if k <= 0: return
    sc = 1.7 - 0.7 * eo(k)
    cv.save(); cv.translate(x, y); cv.scale(sc, sc)
    gtext(cv, s, 0, size * 0.36, size, (AMBER, CORAL), 'inter-k', a * min(1, k * 2), shadow=0.8)
    cv.restore()
    fl = 1 - lin(t, t0 + 0.05, 0.4)
    if 0 < fl < 1: cv.drawCircle(x, y, size * 0.9, paint(AMBER, 0.35 * fl * a, blur=size * 0.5))
