"""Bigger pieces: letter blocks, the browser frame, the cursor, cards, the person figure."""
import math
import skia
from kit import *

def letter_block(cv, ch, cx, cy, size, col, a=1.0, flip=0.0, back_icon=None, back_col=None, sub=None, tilt=0.0, ink=DARK):
    """A toy block with a big serif letter. flip 0->1 turns it over; past halfway the back face shows back_icon."""
    if a <= 0: return
    cv.save(); cv.translate(cx, cy); cv.rotate(tilt)
    sx = abs(math.cos(flip * math.pi)); showing_back = flip > 0.5
    face = back_col if (showing_back and back_col) else col
    s = size; d = s * 0.16
    cv.scale(max(0.02, sx), 1)
    # depth faces
    top = skia.Path(); top.moveTo(-s / 2, -s / 2); top.lineTo(-s / 2 + d, -s / 2 - d); top.lineTo(s / 2 + d, -s / 2 - d); top.lineTo(s / 2, -s / 2); top.close()
    side = skia.Path(); side.moveTo(s / 2, -s / 2); side.lineTo(s / 2 + d, -s / 2 - d); side.lineTo(s / 2 + d, s / 2 - d); side.lineTo(s / 2, s / 2); side.close()
    cv.drawPath(top, paint(mix(face, '#ffffff', 0.35), a)); cv.drawPath(side, paint(mix(face, '#000000', 0.3), a))
    rrect(cv, -s / 2, -s / 2, s, s, s * 0.07, face, a, shadow=0.35)
    rrect(cv, -s / 2 + s * 0.06, -s / 2 + s * 0.06, s * 0.88, s * 0.88, s * 0.05, '#ffffff', 0.35 * a, stroke=s * 0.012)
    if showing_back and back_icon:
        icon(cv, back_icon, 0, 0, s * 0.62, ink, a=a, sw=2.2)
    else:
        f = font('serif', s * 0.78); w = text_w(ch, f)
        cv.drawString(ch, -w / 2, s * 0.27, f, paint(ink, a))
    cv.restore()
    if sub: text(cv, sub, cx, cy + s / 2 + s * 0.28, 'hand', s * 0.26, INK, a, 'center', shadow=0.5)

def browser(cv, x, y, w, h, shots, times, url='gennoor.com', a=1.0, zoom=None):
    """A light browser window. shots: list of image paths; times: when each next shot scrolls in.
    zoom: (t, cx, cy, k) zoom into a point of the page (page coords 0..1)."""
    if a <= 0: return
    bar = h * 0.065
    rrect(cv, x, y, w, h, 18, '#000000', 0.35 * a, blur=30)
    rrect(cv, x, y, w, h, 18, '#f3f1ec', a)
    for i, c in enumerate(['#ff6b6b', '#ffc94d', '#46d17a']): circle(cv, x + 26 + i * 22, y + bar / 2, 7, c, a)
    rrect(cv, x + w * 0.3, y + bar * 0.2, w * 0.4, bar * 0.6, bar * 0.3, '#ffffff', a)
    icon(cv, 'lock', x + w * 0.3 + 22, y + bar / 2, bar * 0.36, '#6b7280', a=a, sw=2.2)
    text(cv, url, x + w * 0.3 + 40, y + bar * 0.5 + bar * 0.17, 'inter-m', bar * 0.42, '#374151', a)
    cx, cy, cw, ch = x + 6, y + bar, w - 12, h - bar - 6
    cv.save(); cv.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx, cy, cw, ch), 12, 12), True)
    k = 0
    for i, tt in enumerate(times):
        if T_NOW[0] >= tt: k = i + 1
    k = min(k, len(shots) - 1)
    cur = image(shots[k]); p = 1.0
    if k > 0:
        p = eio(lin(T_NOW[0], times[k - 1], 0.75))
    if zoom:
        zt, zx, zy, zk = zoom; z = 1 + (zk - 1) * eio(lin(T_NOW[0], zt, 1.2))
        cv.translate(cx + cw * zx, cy + ch * zy); cv.scale(z, z); cv.translate(-(cx + cw * zx), -(cy + ch * zy))
    if p < 1 and k > 0:
        prev = image(shots[k - 1]); off = ch * p
        draw_image(cv, prev, cx, cy - off, cw, ch, a)
        draw_image(cv, cur, cx, cy - off + ch, cw, ch, a)
    else:
        draw_image(cv, cur, cx, cy, cw, ch, a)
    cv.restore()

T_NOW = [0.0]

def cursor(cv, x, y, a=1.0, click=None):
    if a <= 0: return
    if click is not None and 0 <= T_NOW[0] - click < 0.6:
        q = (T_NOW[0] - click) / 0.6; circle(cv, x, y, 14 + 40 * q, GOLD, a * (1 - q) * 0.8, stroke=4)
    p = skia.Path(); p.moveTo(x, y); p.lineTo(x, y + 34); p.lineTo(x + 9, y + 26); p.lineTo(x + 16, y + 40); p.lineTo(x + 22, y + 37); p.lineTo(x + 15, y + 23); p.lineTo(x + 26, y + 23); p.close()
    cv.drawPath(p, paint('#000000', 0.35 * a, blur=4)); cv.drawPath(p, paint('#ffffff', a)); cv.drawPath(p, paint('#111827', a, stroke=2))

def card(cv, x, y, w, h, a=1.0, col='#ffffff', r=22, glass=False):
    if glass:
        rrect(cv, x, y, w, h, r, '#ffffff', 0.08 * a); rrect(cv, x, y, w, h, r, '#ffffff', 0.25 * a, stroke=1.5)
    else:
        rrect(cv, x, y, w, h, r, col, a, shadow=0.35)

def person(cv, x, y, s, col=INK, a=1.0, sw=None):
    """A simple line person: head and shoulders."""
    if a <= 0: return
    sw = sw or s * 0.06
    circle(cv, x, y - s * 0.32, s * 0.2, col, a, stroke=sw)
    path = skia.Path(); path.moveTo(x - s * 0.38, y + s * 0.42); path.cubicTo(x - s * 0.38, y - s * 0.02, x + s * 0.38, y - s * 0.02, x + s * 0.38, y + s * 0.42)
    cv.drawPath(path, paint(col, a, stroke=sw))

def cross(cv, x, y, s, p=1.0, a=1.0, col=CORAL, w=10):
    line(cv, [(x - s, y - s), (x + s, y + s)], col, w, clamp(p * 2), a)
    line(cv, [(x + s, y - s), (x - s, y + s)], col, w, clamp(p * 2 - 1), a)

def tick(cv, x, y, s, p=1.0, a=1.0, col=GREEN, w=10):
    line(cv, [(x - s, y), (x - s * 0.3, y + s * 0.7), (x + s, y - s * 0.7)], col, w, p, a)

def headline(cv, s, y, t0, t, size=64, fn='serif', col=INK, x=W / 2, align='center'):
    a = ap(t, t0, 0.7); dy = (1 - a) * 24
    text(cv, s, x, y + dy, fn, size, col, a, align, shadow=0.6)

def kicker(cv, s, y, t0, t, col=GOLD, x=W / 2, align='center', size=30):
    a = ap(t, t0, 0.6)
    text(cv, s.upper(), x, y, 'inter-b', size, col, a, align, spacing=3, shadow=0.4)
