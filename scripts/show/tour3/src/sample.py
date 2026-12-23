"""The opening of the new story (version 3), about 40 seconds: the treadmill of tools, the question, the A block, hello.
python sample.py frames F0 F1 OUT | sheet T... OUT | len | music OUT | mix OUT"""
import sys, math, subprocess
import skia
from core import *
from kitv2 import *
import bg3
from tl import TL

W, H, FPS = 1920, 1080, 30
BG = 'soft'          # the background picked for the sample
SAMPLE = [('cold', ['n01', 'n02', 'n03', 'n04']), ('op', ['op01', 'op02', 'n05']), ('own', ['o01', 'o02'])]
T = TL(SAMPLE, lead=0.8, gap=1.3, pad=0.35, tail=1.6)
st, en, cue = T.start, T.end, T.cue
END = T.total

# ---------- the recurring object: a wooden alphabet block ----------
def block(cv, cx, cy, s, letter='A', face=None, face_col=None, a=1.0, spin=0.0, letter_col=None):
    """A wooden toy block seen slightly from above. spin 0..1 turns it about its vertical axis (the face swaps at half)."""
    if a <= 0.003 or s < 2: return
    sx = abs(math.cos(spin * math.pi))
    cv.save(); cv.translate(cx, cy)
    cv.drawOval(skia.Rect.MakeXYWH(-s * 0.6, s * 0.42, s * 1.2, s * 0.22), paint('#1b2a55', 0.25 * a, blur=s * 0.08))
    d = s * 0.16   # depth of the top face
    top = skia.Path(); top.moveTo(-s / 2 * sx, -s / 2); top.lineTo(-s / 2 * sx + d, -s / 2 - d); top.lineTo(s / 2 * sx + d, -s / 2 - d); top.lineTo(s / 2 * sx, -s / 2); top.close()
    cv.drawPath(top, paint('#f6d4a2', a))
    side = skia.Path(); side.moveTo(s / 2 * sx, -s / 2); side.lineTo(s / 2 * sx + d, -s / 2 - d); side.lineTo(s / 2 * sx + d, s / 2 - d); side.lineTo(s / 2 * sx, s / 2); side.close()
    cv.drawPath(side, paint('#b9773a', a))
    rect = skia.Rect.MakeXYWH(-s / 2 * sx, -s / 2, s * sx, s)
    p = skia.Paint(AntiAlias=True); p.setShader(skia.GradientShader.MakeLinear([skia.Point(0, -s / 2), skia.Point(0, s / 2)], [C('#f0c48a', a), C('#dca066', a)]))
    cv.drawRRect(skia.RRect.MakeRectXY(rect, s * 0.06, s * 0.06), p)
    # wood grain
    for j in range(5):
        y = -s / 2 + s * (0.15 + j * 0.18)
        cv.drawLine(-s / 2 * sx + 6, y, s / 2 * sx - 6, y + s * 0.02, paint('#c98d52', 0.35 * a, stroke=2))
    inner = skia.Rect.MakeXYWH(-s * 0.42 * sx, -s * 0.42, s * 0.84 * sx, s * 0.84)
    cv.drawRRect(skia.RRect.MakeRectXY(inner, s * 0.05, s * 0.05), paint('#a8682f', 0.6 * a, stroke=s * 0.02))
    cv.scale(max(0.02, sx), 1)
    if letter:
        f = font('inter-k', s * 0.5); w = text_w(letter, f)
        cv.drawString(letter, -w / 2 + 3, s * 0.1 + 3, f, paint('#7a4a1c', 0.5 * a, blur=2))
        cv.drawString(letter, -w / 2, s * 0.1, f, paint(letter_col or '#14213d', a))
    if face: icon(cv, face, 0, s * 0.3, s * 0.2, face_col or CORAL, a=a, sw=2.8)
    cv.restore()

# ---------- background ----------
def background(cv, t):
    nm = 'treadmill' if t < st('op01') - 0.4 else ('hook' if t < st('o01') - 0.5 else 'journey')
    if BG == 'soft': bg3.bg_soft(cv, t, W, H, nm)
    else: bg3.backdrop(cv, t, W, H, nm, haze=0)
    v = skia.Paint(); v.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H * 0.52), W * 0.62, [C('#ffffff', 0.26), C('#ffffff', 0.16), C('#ffffff', 0.0)], [0, 0.6, 1]))
    cv.drawRect(skia.Rect.MakeWH(W, H), v)

# ---------- scene 1: the treadmill of tools ----------
TOOLS = [('wrench', 'Tool 1.0', SKY), ('layout-grid', 'Tool 2.0', VIOLET), ('cpu', 'Tool 3.0', GREEN), ('sparkles', 'Tool 4.0', AMBER), ('boxes', 'Tool 5.0', CORAL), ('bot', 'Tool 6.0', CYAN)]
def card(cv, x, y, ic, lab, col, a=1.0, grey=0.0, s=1.0):
    w, h = 360 * s, 400 * s
    glass(cv, x - w / 2, y - h / 2, w, h, r=34 * s, a=a, edge=(col, AMBER) if grey < 0.5 else ('#9fb0d0', '#9fb0d0'))
    c = col if grey < 0.5 else '#9fb0d0'
    icon(cv, ic, x, y - 50 * s, 160 * s, c, a=a, sw=2.6)
    text(cv, lab, x, y + 130 * s, 'inter-k', 52 * s, INK if grey < 0.5 else MUTED, a, align='center')

def certificate(cv, x, y, a=1.0, grey=0.0, rot=0.0):
    if a <= 0.003: return
    cv.save(); cv.translate(x, y); cv.rotate(rot)
    glass(cv, -150, -100, 300, 200, r=16, a=a, edge=(GOLD, AMBER) if grey < 0.5 else ('#b8c2d6', '#b8c2d6'))
    icon(cv, 'award', 0, -22, 90, GOLD if grey < 0.5 else '#aab4c8', a=a, sw=2.4)
    cv.drawRoundRect(skia.Rect.MakeXYWH(-80, 56, 160, 10), 5, 5, paint('#c8d2e6' if grey >= 0.5 else '#f2c46b', a))
    cv.restore()

def s_tread(cv, t):
    # the belt
    by = 800
    belt_a = ap(t, 0.6, 0.6)
    speed = 1.0 + 3.0 * ap(t, st('n03'), 1.2)      # it speeds up on "start again"
    frozen = ap(t, st('n04') - 0.1, 0.4)           # and freezes on the question
    cv.drawRoundRect(skia.Rect.MakeXYWH(200, by, 1520, 46), 23, 23, paint('#14213d', 0.85 * belt_a * (1 - 0.7 * frozen)))
    off = (t * 140 * speed * (1 - frozen)) % 60
    for j in range(26):
        x = 210 + j * 60 - off
        if 210 < x < 1700: cv.drawRect(skia.Rect.MakeXYWH(x, by + 10, 26, 26), paint('#2b3f6b', belt_a))
    # n01: a tool arrives, an exam is passed, a certificate is earned
    c_tool = cue('n01', 'tool'); c_exam = cue('n01', 'exam'); c_cert = cue('n01', 'certificate')
    c_months = cue('n02', 'six'); c_repl = cue('n02', 'replaced')
    # the current tool card: slides in, then is swept off the left on "replaced"
    n_swaps = 0
    if t > c_repl - 0.2: n_swaps = 1
    if t > st('n03'):
        n_swaps = 1 + int((t - st('n03')) * 1.6 * (1 - frozen)) if frozen < 1 else n_swaps_at_freeze()
    for k in range(min(n_swaps + 1, len(TOOLS))):
        ic, lab, col = TOOLS[k]
        t_in = c_tool - 0.3 if k == 0 else (c_repl - 0.1 if k == 1 else st('n03') + (k - 1) / 1.6)
        t_out = (c_repl - 0.2) if k == 0 else (st('n03') + k / 1.6 if k < n_swaps or t > st('n03') + k / 1.6 else None)
        kin = eo(ap(t, t_in, 0.5)); kout = eo(ap(t, t_out, 0.45)) if t_out else 0
        if frozen > 0 and k == n_swaps: kout = 0
        x = 1900 - (1900 - 960) * kin - 380 * kout
        if -200 < x < 2100 and kin > 0: card(cv, x, by - 250 - 60 * kout, ic, lab, col, a=(1 - kout) * (1 - frozen), grey=kout)
    # exam passed: a big green tick stamps the card
    if c_exam - 0.1 < t < c_repl - 0.3:
        kk = pop(t, c_exam, 0.4)
        icon(cv, 'circle-check', 1130, by - 440, 120 * clamp(kk), GREEN, a=clamp(kk), sw=3)
    # certificates pile up on the left; each turns grey when its tool is replaced
    n_cert = (1 if t > c_cert - 0.1 else 0) + max(0, n_swaps - 1 + (1 if t > c_repl + 0.3 else 0))
    for j in range(min(n_cert, 7)):
        tc = c_cert if j == 0 else (c_repl + 0.3 if j == 1 else st('n03') + (j - 1) / 1.6 + 0.2)
        k = pop(t, tc, 0.45)
        grey = 1.0 if (j == 0 and t > c_repl) or (j > 0 and j < n_cert - 1) else 0.0
        if frozen > 0.5: grey = 1.0
        certificate(cv, 420 + (j % 2) * 22, 660 - j * 58, a=clamp(k) * (1 - frozen), grey=grey, rot=(-0.06 + 0.04 * (j % 3)))
    # "six months later": a calendar flips
    if c_months - 0.2 < t < st('n03') + 0.3 and frozen < 0.01:
        kk = ap(t, c_months - 0.2, 0.4) * (1 - ap(t, st('n03'), 0.3))
        glass(cv, 1500, 170, 260, 230, r=26, a=kk, edge=(CORAL, AMBER))
        cv.drawRoundRect(skia.Rect.MakeXYWH(1500, 170, 260, 60), 26, 26, paint(CORAL, 0.9 * kk))
        m = min(6, int((t - c_months) * 5) + 1) if t > c_months else 0
        gtext(cv, f'+{m}', 1630, 340, 96, (INK, CORAL), a=kk, shadow=0)
        text(cv, 'MONTHS', 1630, 212, 'inter-k', 26, '#ffffff', kk, align='center', spacing=3)
    # n04: everything freezes, the colour drains, the question arrives
    if frozen > 0:
        cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 0.55 * frozen))
        c1 = cue('n04', 'what'); c2 = cue('n04', 'that')
        gtext(cv, 'What should you actually learn', W / 2, 460, 92, (INK, '#2b3f6b'), a=ap(t, c1 - 0.1, 0.35), shadow=0.5)
        gtext(cv, "that won't go out of date?", W / 2, 590, 92, (AMBER, CORAL), a=ap(t, c2 - 0.1, 0.35), sweep=clamp((t - c2 - 0.6) / 1.2))

_freeze_cache = {}
def n_swaps_at_freeze():
    if 'n' not in _freeze_cache: _freeze_cache['n'] = 1 + int((st('n04') - 0.1 - st('n03')) * 1.6)
    return _freeze_cache['n']

# ---------- scene 2: the block ----------
def s_block(cv, t):
    c0 = st('op01'); c_not = cue('op01', 'not')
    drop = eo(ap(t, c0 - 0.35, 0.45))
    bounce = math.sin(clamp((t - c0 + 0.0) / 0.35) * math.pi) * 18 * (1 - ap(t, c0 + 0.35, 0.2))
    cy = -300 + (560 + 300) * drop - bounce
    spin = ap(t, c_not + 0.1, 0.7)
    face, col = ('apple', CORAL) if spin < 0.5 else ('bot', CYAN)
    s = 420
    ce = cue('op02', 'everything') - 0.2
    c4 = cue('n05', 'four')
    shift = eo(ap(t, ce, 0.7)) * (1 - eo(ap(t, c4 - 0.5, 0.6)))      # aside for the screens, back for the row
    row = eo(ap(t, c4 - 0.5, 0.6))
    cx = W / 2 - 600 * shift - 405 * row; s_ = s * (1 - 0.35 * shift - 0.45 * row)
    block(cv, cx, cy + 40 * shift + 20 * row, s_, 'A', face, col, a=1.0, spin=spin)
    ka = ap(t, cue('op02', 'agent') - 0.15, 0.35) * (1 - ap(t, ce, 0.4))
    gtext(cv, 'A is for agent', W / 2, 960, 104, (INK, CYAN), a=ka, sweep=clamp((t - cue('op02', 'agent')) / 1.2))
    # what he built flies out of the block into a clear 2 x 2 grid, then leaves before the next thing arrives
    shots_ = [('home-light', 'Website'), ('studio-1', 'Learning Studio'), ('dashboard-paper-top', 'Admin centre'), ('youtube-channel', 'YouTube channel')]
    gone = eo(ap(t, c4 - 0.7, 0.5))
    for i, (nm, lab) in enumerate(shots_):
        k = eo(ap(t, ce + 0.25 + i * 0.22, 0.6)) * (1 - gone)
        if k <= 0.01: continue
        tx, ty = 760 + (i % 2) * 560, 120 + (i // 2) * 430
        bx, by_ = cx, cy - 100
        x = bx + (tx - bx) * k; y = by_ + (ty - by_) * k; sc = 0.4 + 0.6 * k
        panel3d(cv, shot(nm), x, y, 500 * sc, 281 * sc, yaw=-0.16 + 0.12 * (i % 2), pitch=0.05, a=k, glow_a=0.15, reflect=0)
        pill(cv, lab, x + 250 * sc, y + 281 * sc + 48, 26, a=k * ap(t, ce + 0.6 + i * 0.22, 0.3))
    # n05: three more blocks drop into the row beside A, faces hidden: the four things that never expire
    if t > c4 - 0.3:
        for i in range(3):
            k = eo(ap(t, c4 - 0.1 + i * 0.2, 0.4))
            block(cv, W / 2 - 405 + (i + 1) * 270, -200 + 760 * k, s * 0.55, '?', None, a=k, letter_col='#a8682f')
        kq = ap(t, cue('n05', 'never') - 0.1, 0.4)
        gtext(cv, 'The four things that never expire', W / 2, 900, 80, (INK, AMBER), a=kq, shadow=0.5)

def s_block_cover(cv, t):
    """When the three blocks arrive, the screens clear away and the A block moves to the row."""
    pass

# ---------- scene 3: hello ----------
def s_hello(cv, t):
    b = T.bb['own']
    k = ap(t, b['start'] - 0.3, 0.7)
    fade_photo(cv, t, 1440, H + 10, 980, k, t0=b['start'])
    profile_card(cv, t, 70, 70, 900, b['start'], a=k)

def render(cv, t):
    background(cv, t)
    zoom = 1.0
    if t < st('op01') - 0.4:
        zoom = 1.0 + 0.06 * eio(ap(t, st('n04') - 0.2, 1.6))     # push in on the question
        cv.save(); cv.translate(W / 2, H / 2); cv.scale(zoom, zoom); cv.translate(-W / 2, -H / 2)
        s_tread(cv, t); cv.restore()
    elif t < T.bb['own']['start'] - 0.4:
        s_block(cv, t)
    else:
        s_hello(cv, t)
    # cut flashes on the beat
    for c in (st('op01') - 0.4, T.bb['own']['start'] - 0.4):
        fl = 1 - clamp((t - c) / 0.25)
        if 0 < fl < 1 and t >= c: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 0.6 * fl))
    if t < 0.6: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 1 - t / 0.6))
    bg3.vignette(cv, W, H, 0.14)

if __name__ == '__main__':
    cmd = sys.argv[1]
    srf = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
    if cmd == 'len': print(END, int(END * FPS)); [print(l['id'], round(l['start'], 2), round(l['end'], 2)) for l in T.lines]
    elif cmd == 'sheet':
        from PIL import Image, ImageDraw
        ts = [float(x) for x in sys.argv[2:-1]]; out = sys.argv[-1]; cols = 4; w, h = 480, 270
        sheet = Image.new('RGB', (cols * w, ((len(ts) + cols - 1) // cols) * h))
        for i, t in enumerate(ts):
            cv = srf.getCanvas(); cv.clear(skia.ColorWHITE); render(cv, t)
            im = Image.frombytes('RGBA', (W, H), srf.makeImageSnapshot().tobytes()).convert('RGB').resize((w, h))
            d = ImageDraw.Draw(im); d.rectangle((0, 0, 60, 14), fill=(0, 0, 0)); d.text((2, 1), f'{t:.1f}', fill=(255, 255, 0))
            sheet.paste(im, ((i % cols) * w, (i // cols) * h))
        sheet.save(out, quality=85)
    elif cmd == 'frames':
        f0, f1, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                              '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
        for f in range(f0, f1):
            cv = srf.getCanvas(); cv.clear(skia.ColorWHITE); render(cv, f / FPS)
            p.stdin.write(srf.makeImageSnapshot().tobytes())
        p.stdin.close(); p.wait()


def music(out):
    import music as M, soundfile as sf
    tot = END + 1.0
    q = st('n04') - 0.1; b = st('op01') - 0.35; h = T.bb['own']['start'] - 0.4
    pts = [(0, 0.2), (st('n02'), 0.45), (st('n03'), 0.8), (q - 0.05, 0.85), (q, 0.08), (b - 0.05, 0.08), (b, 0.9), (h - 0.5, 0.95), (h, 0.55), (tot, 0.5)]
    y = M.score(tot, 120, key=lambda t: 2, level=lambda t: M.layers(M.smooth(pts, t)),
                events=[(st('n03'), 'riser', 2.0), (b, 'impact', 1.2), (cue('op01', 'not') + 0.1, 'impact', 0.6), (cue('op02', 'everything'), 'riser', 2.0),
                        (cue('n05', 'four'), 'impact', 0.9), (h, 'impact', 0.8)],
                prog_for=lambda t: M.PROG_B)
    sf.write(out, y, M.SR); print(out, len(y) / M.SR)

if __name__ == '__main__' and sys.argv[1] == 'music': music(sys.argv[2])
