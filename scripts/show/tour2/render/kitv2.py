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
    im = img('/home/user/work/v2/logos/jalal-portrait.jpeg')
    cv.drawCircle(cx, cy, r * 1.25, paint(ring_col, 0.25 * k, blur=r * 0.5))
    cv.save()
    path = skia.Path(); path.addCircle(cx, cy, r); cv.clipPath(path, doAntiAlias=True)
    # the face sits in the upper half of the portrait; leave out the lower corner mark
    sw = im.width(); sh = sw
    draw_img(cv, im, cx - r, cy - r, 2 * r, 2 * r, k, src=(0, 120, sw, sh))
    cv.restore()
    e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=5)
    e.setShader(skia.GradientShader.MakeSweep(cx, cy, [C(AMBER, k), C(CYAN, k), C(VIOLET, k), C(AMBER, k)]))
    cv.drawCircle(cx, cy, r + 4, e)
    # orbiting light
    ang = t * 0.9
    cv.drawCircle(cx + (r + 4) * math.cos(ang), cy + (r + 4) * math.sin(ang), 7, paint('#ffffff', 0.9 * k, blur=3))
