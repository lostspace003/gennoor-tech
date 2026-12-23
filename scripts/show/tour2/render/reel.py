"""The one-minute ad, full screen 1080x1920: a hook, the owner's own video, five fast beats, free on YouTube, go watch.
python reel.py frames F0 F1 OUT | sheet T... OUT | len"""
import sys, math, subprocess
import skia
from core import *
from kitv2 import *
from bg import background, vignette
from tl import TL, AD, AD_KW
import video

W, H, FPS = 1080, 1920, 30
T = TL(AD, **AD_KW)
st, en, cue = T.start, T.end, T.cue
END = T.total

def captions(cv, t):
    """Words on screen, a few at a time, the spoken word lit (for people watching with the sound off)."""
    for ln in T.lines:
        if not (ln['start'] - 0.1 <= t <= ln['end'] + 0.25): continue
        ws = ln['words']
        # chunks of up to 4 words, broken at punctuation
        chunks = []; cur = []
        for w in ws:
            cur.append(w)
            if len(cur) >= 4 or w['w'].endswith(('.', ',', '?', ':')):
                chunks.append(cur); cur = []
        if cur: chunks.append(cur)
        for ch in chunks:
            if ch[0]['start'] - 0.08 <= t <= (ch[-1]['end'] + 0.18):
                f = font('inter-k', 62); sp = 18
                parts = [w['w'].upper().strip(',') for w in ch]
                widths = [text_w(p, f) for p in parts]
                tot = sum(widths) + sp * (len(parts) - 1)
                x = W / 2 - tot / 2; y = 1505
                k = ap(t, ch[0]['start'] - 0.08, 0.12)
                glass(cv, W / 2 - tot / 2 - 36, y - 70, tot + 72, 100, r=30, a=0.9 * k, fill=0.35, tint='#0a1030', shadow=0.4)
                for p, wd, w in zip(parts, widths, ch):
                    on = w['start'] - 0.05 <= t
                    col = AMBER if (w['start'] - 0.05 <= t <= w['end'] + 0.1) else (INK if on else MUTED)
                    text(cv, p, x, y, 'inter-k', 62, col, k * (1 if on else 0.55), shadow=0.6)
                    x += wd + sp
                return

def own_box(cv, t, blk, box, a=1.0):
    v0, v1, at = blk['video']; vt = v0 + (t - at)
    x, y, w, h = box
    k = ap(t, blk['start'] - 0.15, 0.35) * (1 - ap(t, blk['end'] - 0.15, 0.3)) * a
    if k <= 0.01: return
    sc = 0.92 + 0.08 * eo(ap(t, blk['start'] - 0.15, 0.5))
    cx, cy = x + w / 2, y + h / 2; w2, h2 = w * sc, h * sc
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - w2 / 2 - 12, cy - h2 / 2 - 12, w2 + 24, h2 + 24), 56, 56), paint(AMBER, 0.35 * k, blur=60))
    draw_img(cv, video.frame_tall(vt), cx - w2 / 2, cy - h2 / 2, w2, h2, k, radius=48)
    e = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=5)
    e.setShader(skia.GradientShader.MakeLinear([skia.Point(cx - w2 / 2, cy - h2 / 2), skia.Point(cx + w2 / 2, cy + h2 / 2)], [C(AMBER, k), C(CYAN, k), C(VIOLET, k)]))
    cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(cx - w2 / 2, cy - h2 / 2, w2, h2), 48, 48), e)
    pill(cv, 'Jalal, Founder of Gennoor Tech', cx, cy - h2 / 2 + 64, 30, a=k, ic='sparkles', ic_col=AMBER)

def beat_head(cv, t, n, title, sub=None, col=AMBER):
    c = st(f'ad0{n + 2}')
    big_number(cv, str(n), 190, 330, 260, t, c - 0.05)
    k = ap(t, c + 0.1, 0.4)
    gtext(cv, title, 340, 300, 64, (INK, col), a=k, align='left')
    if sub: text(cv, sub, 342, 370, 'inter-m', 36, MUTED, k, shadow=0.6)

def s_hook(cv, t):
    c0 = st('ad01'); cn = cue('ad01', 'not')
    cx, cy = W / 2, 760
    k = pop(t, c0 - 0.25, 0.5)
    fl = clamp((t - cn - 0.1) / 0.45)
    sx = abs(math.cos(fl * math.pi)); face = 'apple' if fl < 0.5 else 'bot'; col = CORAL if fl < 0.5 else CYAN
    s = 520 * clamp(k)
    if s > 1:
        cv.save(); cv.translate(cx, cy); cv.scale(max(0.02, sx), 1)
        glass(cv, -s / 2, -s / 2, s, s, r=s * 0.2, a=clamp(k), edge=(col, VIOLET), fill=0.12, glow_col=col, glow_a=0.45)
        gtext(cv, 'A', 0, s * 0.02, s * 0.55, (INK, col), 'inter-k', clamp(k))
        icon(cv, face, 0, s * 0.3, s * 0.18, col, a=clamp(k), sw=2.6, glow_a=0.6)
        cv.restore()
    if fl < 0.5 and t > cn - 0.1:
        from pieces import cross
        cross(cv, cx, cy, 300, p=ap(t, cn - 0.1, 0.25), col=CORAL, w=16)
    gtext(cv, 'A IS FOR AGENT', W / 2, 1200, 104, (INK, CYAN), a=ap(t, cn + 0.5, 0.3), sweep=clamp((t - cn - 0.7) / 1.0))

def s_built(cv, t):
    c0 = st('ad02')
    gtext(cv, 'What I built', W / 2, 330, 96, (INK, CYAN), a=ap(t, c0, 0.4))
    gtext(cv, 'with AI agents', W / 2, 440, 72, (AMBER, CORAL), a=ap(t, cue('ad02', 'agents') - 0.1, 0.4))
    for j, nm in enumerate(('home-dark', 'studio-2', 'dashboard-dark-top', 'youtube-channel')):
        kk = ap(t, c0 + 0.4 + j * 0.25, 0.5)
        panel3d(cv, shot(nm), 140 + (j % 2) * 40, 540 + j * 170 + (1 - kk) * 200, 760, 400, yaw=(-0.3 if j % 2 else 0.3) * (1 - 0.5 * kk), pitch=0.12, a=kk, glow_a=0.25, reflect=0)

def s_one(cv, t):
    c = st('ad03'); beat_head(cv, t, 1, 'A website', 'built with an agent')
    showcase(cv, t, shot('home-dark'), (70, 470, 940, 486), [(c, (0, 0, 1527, 789)), (c + 1.8, (380, 0, 1000, 520))], c - 0.05, None, yaw=(-0.25, -0.05), pitch=0.06)
    for j, (lab, ic) in enumerate((('Pages', 'panels-top-left'), ('Courses', 'library'), ('Blog', 'pen-line'), ('Assistant', 'bot'))):
        pill(cv, lab, 270 + (j % 2) * 540, 1110 + (j // 2) * 110, 36, a=ap(t, c + 0.5 + j * 0.25, 0.35), ic=ic, ic_col=CYAN)

def s_two(cv, t):
    c = st('ad04'); beat_head(cv, t, 2, 'My own platform', 'the Learning Studio')
    showcase(cv, t, shot('studio-2'), (70, 470, 940, 529), [(c, (0, 0, 1464, 823)), (c + 1.6, (300, 150, 830, 400))], c - 0.05, None, yaw=(0.25, 0.05), pitch=0.06)
    for j, (w_, lab, ic, col) in enumerate((('courses', 'Courses', 'library', CYAN), ('labs', 'Labs', 'flask-conical', VIOLET), ('certificates', 'Certificates', 'award', AMBER))):
        pill(cv, lab, W / 2, 1120 + j * 105, 38, a=ap(t, cue('ad04', w_) - 0.1, 0.35), ic=ic, ic_col=col)

def s_three(cv, t):
    c = st('ad05'); beat_head(cv, t, 3, 'Runs by itself', 'agents do the work')
    showcase(cv, t, shot('crm-today-dark-top'), (70, 470, 940, 588), [(c, (0, 0, 2400, 1500)), (c + 2.5, (380, 250, 1500, 937))], c - 0.05, None, yaw=(-0.22, -0.04), pitch=0.06, sample=True)
    items = [('leads', 'Leads', 'user-plus', CYAN), ('emails', 'Emails', 'mail', VIOLET), ('posts', 'Posts', 'send', AMBER), ('reports', 'Reports', 'file-chart-column', GREEN)]
    for j, (w_, lab, ic, col) in enumerate(items):
        pill(cv, lab, 270 + (j % 2) * 540, 1150 + (j // 2) * 105, 36, a=ap(t, cue('ad05', w_) - 0.1, 0.3), ic=ic, ic_col=col)
    pill(cv, 'Checked by me', W / 2, 1370, 34, a=ap(t, cue('ad05', 'checked') - 0.1, 0.3), ic='user-check', ic_col=GREEN)

def s_four(cv, t):
    c = st('ad06'); beat_head(cv, t, 4, 'Real certifications', 'Microsoft and Claude')
    lg = [('microsoft-tile', 'Microsoft'), ('azure', 'Azure'), ('foundry', 'Foundry'), ('copilot-studio', 'Copilot Studio'), ('claude', 'Claude'), ('github', 'GitHub')]
    for j, (nm, lab) in enumerate(lg):
        x = 210 + (j % 3) * 330; y = 560 + (j // 3) * 270
        kk = pop(t, c + 0.2 + j * 0.15, 0.45)
        logo_tile(cv, logo(nm), x, y, 170 * clamp(kk) if kk > 0 else 1, a=clamp(kk), glow_col=CYAN, label=lab, lab_size=30)
    cp = cue('ad06', 'gennoor')
    k = pop(t, cp - 0.15, 0.5)
    if k > 0.01:
        im = img('/home/user/work/v2/logos/cpn-certified-horizontal.png')
        w = 860 * (0.85 + 0.15 * clamp(k)); h = w * im.height() / im.width()
        cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(W / 2 - w / 2 - 20, 1100 - 20, w + 40, h + 40), 26, 26), paint(CORAL, 0.35 * clamp(k), blur=50))
        draw_img(cv, im, W / 2 - w / 2, 1100, w, h, clamp(k), radius=16)

def s_five(cv, t):
    c = st('ad07'); beat_head(cv, t, 5, 'The future', 'agents that prove their work')
    k = ap(t, c + 0.2, 0.4)
    glass(cv, 110, 470, 860, 430, r=36, a=k, edge=(CYAN, VIOLET))
    for j in range(9):
        y = 520 + j * 40 - ((t - c) * 70) % 40
        cv.drawRoundRect(skia.Rect.MakeXYWH(160 + (j % 3) * 30, y, 160 + (j * 97) % 420, 16), 8, 8, paint((CYAN, VIOLET, MUTED)[j % 3], 0.55 * k))
    cp = cue('ad07', 'prove')
    kk = pop(t, cp - 0.1, 0.5)
    if kk > 0.01:
        cv.drawCircle(760, 820, 130, paint(GREEN, 0.25 * clamp(kk), blur=60))
        icon(cv, 'shield-check', 760, 820, 170 * clamp(kk), GREEN, a=clamp(kk), glow_a=0.6, sw=2.6)
    cd = cue('ad07', 'people')
    for j, (w_, lab, ic, col) in enumerate((('design', 'Design agents', 'drafting-compass', AMBER), ('check', 'Check agents', 'search-check', GREEN), ('lead', 'Lead what comes next', 'rocket', CORAL))):
        pill(cv, lab, W / 2, 1040 + j * 110, 40, a=ap(t, cue('ad07', w_) - 0.1, 0.3), ic=ic, ic_col=col)

def s_free(cv, t):
    c = st('ad08')
    k = pop(t, c - 0.05, 0.5)
    showcase(cv, t, shot('youtube-channel'), (70, 330, 940, 486), [(c, (0, 0, 1527, 789)), (c + 3, (330, 30, 1050, 542))], c - 0.1, None, yaw=(0.2, 0.05), pitch=0.08, reflect=0.1)
    cf = cue('ad08', 'free')
    kf = pop(t, cf - 0.1, 0.45)
    if kf > 0.01:
        cv.save(); cv.translate(W / 2, 1010); s = 1.25 - 0.25 * clamp(kf); cv.scale(s, s)
        gtext(cv, 'FREE', 0, 70, 230, (AMBER, CORAL), a=clamp(kf), sweep=clamp((t - cf) / 1.0))
        cv.restore()
        text(cv, 'on our YouTube channel', W / 2, 1130, 'inter-b', 48, INK, clamp(kf), align='center', shadow=0.7)
    pill(cv, 'Training companies pay a lot for', W / 2, 260, 36, a=ap(t, c + 0.2, 0.3), ic='building-2', ic_col=MUTED)
    pill(cv, 'No coding needed', W / 2, 1270, 40, a=ap(t, cue('ad08', 'coding') - 0.1, 0.3), ic='lightbulb', ic_col=GREEN)

def s_cta(cv, t):
    c = st('ad09')
    showcase(cv, t, shot('youtube-channel'), (70, 300, 940, 486), [(c, (0, 0, 1527, 789))], c - 0.2, None, yaw=(-0.15, 0.0), pitch=0.08, reflect=0.1)
    k = ap(t, c, 0.4)
    gtext(cv, 'Watch my whole journey', W / 2, 950, 76, (INK, AMBER), a=k)
    glass(cv, W / 2 - 300, 1030, 600, 130, r=65, a=k, tint=CORAL, fill=0.55, edge=(CORAL, AMBER), glow_col=CORAL, glow_a=0.4)
    icon(cv, 'youtube', W / 2 - 200, 1095, 70, '#ffffff', a=k, sw=2.4)
    text(cv, 'on YouTube', W / 2 - 140, 1115, 'inter-k', 56, '#ffffff', k)
    lg = img('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-dark-bright_1200x410_email-signature.png')
    draw_img(cv, lg, W / 2 - 220, 1200, 440, 440 * lg.height() / lg.width(), ap(t, c + 0.5, 0.4))
    # an arrow down to the link
    ka = ap(t, cue('ad09', 'link') - 0.1, 0.3)
    if ka > 0.01:
        y = 1660 + 20 * math.sin(t * 6)
        icon(cv, 'arrow-down', W / 2, y, 110, AMBER, a=ka, sw=3, glow_a=0.6)

def render(cv, t):
    background(cv, t, W, H, warm=0.25, energy=0.9, road=0.0)
    blocks = T.blocks
    own1, own2 = [b for b in blocks if b['name'] == 'own']
    scenes = [(0, s_hook), (own1['start'] - 0.15, None), (st('ad02') - 0.1, s_built), (st('ad03') - 0.1, s_one), (st('ad04') - 0.1, s_two),
              (st('ad05') - 0.1, s_three), (st('ad06') - 0.1, s_four), (st('ad07') - 0.1, s_five), (st('ad08') - 0.1, s_free), (own2['start'] - 0.15, None), (st('ad09') - 0.15, s_cta)]
    idx = 0
    for i, (at, fn) in enumerate(scenes):
        if t >= at: idx = i
    at, fn = scenes[idx]
    # fast cuts: a quick flash and a push at each beat
    if fn is not None:
        zoom = 1.0 + 0.04 * (1 - eo(clamp((t - at) / 0.5)))
        cv.save(); cv.translate(W / 2, H / 2); cv.scale(zoom, zoom); cv.translate(-W / 2, -H / 2)
        fn(cv, t); cv.restore()
    else:
        b = own1 if idx == 1 else own2
        own_box(cv, t, b, (150, 300, 780, 1083))
        if idx == 1:
            gtext(cv, 'THE AGE TO BUILD', W / 2, 220, 84, (AMBER, CORAL), a=ap(t, cue('o05', 'build') - 0.1, 0.3))
        else:
            gtext(cv, 'MY JOURNEY', W / 2, 220, 90, (AMBER, CORAL), a=ap(t, b['start'], 0.3))
    fl = 1 - clamp((t - at) / 0.18)
    if idx > 0 and fl > 0: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 0.35 * fl))
    captions(cv, t)
    if t < 0.25: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#000000', 1 - t / 0.25))
    vignette(cv, W, H, 0.4)

if __name__ == '__main__':
    cmd = sys.argv[1]
    srf = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
    if cmd == 'len': print(END, int(END * FPS))
    elif cmd == 'sheet':
        from PIL import Image, ImageDraw
        ts = [float(x) for x in sys.argv[2:-1]]; out = sys.argv[-1]; cols = 6; w, h = 270, 480
        sheet = Image.new('RGB', (cols * w, ((len(ts) + cols - 1) // cols) * h))
        for i, t in enumerate(ts):
            cv = srf.getCanvas(); cv.clear(skia.ColorBLACK); render(cv, t)
            im = Image.frombytes('RGBA', (W, H), srf.makeImageSnapshot().tobytes()).convert('RGB').resize((w, h))
            d = ImageDraw.Draw(im); d.rectangle((0, 0, 50, 14), fill=(0, 0, 0)); d.text((2, 1), f'{t:.1f}', fill=(255, 255, 0))
            sheet.paste(im, ((i % cols) * w, (i // cols) * h))
        sheet.save(out, quality=85)
    elif cmd == 'frames':
        f0, f1, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        p = subprocess.Popen(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                              '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
        for f in range(f0, f1):
            cv = srf.getCanvas(); cv.clear(skia.ColorBLACK); render(cv, f / FPS)
            p.stdin.write(srf.makeImageSnapshot().tobytes())
        p.stdin.close(); p.wait()
