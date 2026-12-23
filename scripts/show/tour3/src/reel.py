"""The one-minute ad, full screen 1080x1920: a hook, the owner's own video, five fast beats, free on YouTube, go watch.
python reel.py frames F0 F1 OUT | sheet T... OUT | len"""
import sys, math, subprocess
import skia
from core import *
from kitv2 import *
from bg3 import backdrop, vignette, bg_soft
from tl import TL, AD, AD_KW

W, H, FPS = 1080, 1920, 30
T = TL(AD, **AD_KW)
st, en, cue = T.start, T.end, T.cue
END = T.total

def captions(cv, t):
    """Words on screen, a few at a time, the spoken word lit (for people watching with the sound off)."""
    for ln in T.lines:
        if not (ln['start'] - 0.1 <= t <= ln['end'] + 0.25): continue
        if ln['id'] == 'ad09' and t >= T.cue('ad09', 'stay') - 0.1: continue   # the screen itself says 'Stay tuned, Link in bio'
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
                parts = [w['w'].upper().strip(',') for w in ch]
                fs = 62
                while True:   # shrink the words until the bar fits the screen with a margin
                    f = font('inter-k', fs); sp = fs * 0.29
                    widths = [text_w(p, f) for p in parts]
                    tot = sum(widths) + sp * (len(parts) - 1)
                    if tot <= W - 150 or fs <= 40: break
                    fs -= 2
                x = W / 2 - tot / 2; y = 1790 if any(b['name'] == 'own' and b['start'] - 0.2 <= t <= b['end'] + 0.2 for b in T.blocks) else 1505
                k = ap(t, ch[0]['start'] - 0.08, 0.12)
                cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(W / 2 - tot / 2 - 36, y - 70, tot + 72, 100), 30, 30), paint('#14213d', 0.92 * k)); rec_box(cv, W / 2 - tot / 2 - 36, y - 70, tot + 72, 100, k)
                for p, wd, w in zip(parts, widths, ch):
                    on = w['start'] - 0.05 <= t
                    col = '#ffd27a' if (w['start'] - 0.05 <= t <= w['end'] + 0.1) else ('#ffffff' if on else '#9fb0d0')
                    text(cv, p, x, y, 'inter-k', fs, col, k * (1 if on else 0.8))
                    x += wd + sp
                return

def own_box(cv, t, blk, box=None, a=1.0):
    """v3: the screen in halves: his photo fading into the scene above, his profile below."""
    k = ap(t, blk['start'] - 0.15, 0.35) * (1 - ap(t, blk['end'] - 0.15, 0.3)) * a
    if k <= 0.01: return
    fade_photo(cv, t, W / 2, 900, 740, k, t0=blk['start'])
    first = blk['start'] < 20
    profile_card(cv, t, 50, 860, W - 100, blk['start'] + 0.05 if first else blk['start'] - 4.2, a=k, compact=True)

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
    fl = clamp((t - cn + 0.05) / 0.35)
    sx = abs(math.cos(fl * math.pi)); face = 'apple' if fl < 0.5 else 'bot'; col = CORAL if fl < 0.5 else CYAN
    from scenes_long import block
    drop = eo(ap(t, c0 - 0.3, 0.4))
    block(cv, cx, -300 + (cy + 300) * drop, 520, 'A', face, col, a=1.0, spin=fl)
    from scenes_long import apple_agent_words
    apple_agent_words(cv, t, W / 2, 1230, 112, c0, cue('ad01', 'apple'), cn, cue('ad01', 'agent'))

def s_built(cv, t):
    c0 = st('ad02')
    gtext(cv, 'What I built', W / 2, 330, 96, (INK, CYAN), a=ap(t, c0, 0.4))
    gtext(cv, 'with AI agents', W / 2, 440, 72, (AMBER, CORAL), a=ap(t, cue('ad02', 'agents') - 0.1, 0.4))
    for j, nm in enumerate(('home-light', 'studio-2', 'dashboard-paper-top', 'youtube-channel')):
        kk = ap(t, c0 + 0.4 + j * 0.25, 0.5)
        panel3d(cv, shot(nm), 140 + (j % 2) * 40, 540 + j * 170 + (1 - kk) * 200, 760, 400, yaw=(-0.3 if j % 2 else 0.3) * (1 - 0.5 * kk), pitch=0.12, a=kk, glow_a=0.25, reflect=0)

def s_one(cv, t):
    c = st('ad03'); beat_head(cv, t, 1, 'A website', 'built with an agent')
    showcase(cv, t, shot('home-light'), (70, 470, 940, 486), [(c, (0, 0, 1527, 789)), (c + 1.8, (380, 0, 1000, 520))], c - 0.05, None, yaw=(-0.25, -0.05), pitch=0.06)
    for j, (lab, ic) in enumerate((('Pages', 'panels-top-left'), ('Courses', 'library'), ('Blog', 'pen-line'), ('Assistant', 'bot'))):
        pill(cv, lab, 270 + (j % 2) * 540, 1110 + (j // 2) * 110, 36, a=ap(t, c + 0.5 + j * 0.25, 0.35), ic=ic, ic_col=CYAN)

def s_two(cv, t):
    c = st('ad04'); beat_head(cv, t, 2, 'My own platform', 'the Learning Studio')
    showcase(cv, t, shot('studio-2'), (70, 470, 940, 529), [(c, (0, 0, 1464, 823)), (c + 1.6, (300, 150, 830, 400))], c - 0.05, None, yaw=(0.25, 0.05), pitch=0.06)
    for j, (w_, lab, ic, col) in enumerate((('courses', 'Courses', 'library', CYAN), ('labs', 'Labs', 'flask-conical', VIOLET), ('certificates', 'Certificates', 'award', AMBER))):
        pill(cv, lab, W / 2, 1120 + j * 105, 38, a=ap(t, cue('ad04', w_) - 0.1, 0.35), ic=ic, ic_col=col)

def s_three(cv, t):
    c = st('ad05'); beat_head(cv, t, 3, 'Runs by itself', 'agents do the work')
    showcase(cv, t, shot('crm-today-paper-top'), (70, 470, 940, 588), [(c, (0, 0, 2400, 1500)), (c + 2.5, (380, 250, 1500, 937))], c - 0.05, None, yaw=(-0.22, -0.04), pitch=0.06, sample=True)
    items = [('leads', 'Leads', 'user-plus', CYAN), ('emails', 'Emails', 'mail', VIOLET), ('posts', 'Posts', 'send', AMBER), ('reports', 'Reports', 'file-chart-column', GREEN)]
    for j, (w_, lab, ic, col) in enumerate(items):
        pill(cv, lab, 270 + (j % 2) * 540, 1150 + (j // 2) * 105, 36, a=ap(t, cue('ad05', w_) - 0.1, 0.3), ic=ic, ic_col=col)
    pill(cv, 'Checked by me', W / 2, 1370, 34, a=ap(t, cue('ad05', 'checked') - 0.1, 0.3), ic='user-check', ic_col=GREEN)

def s_four(cv, t):
    # ad06: Four. Claude Code, and real certifications on Claude and Microsoft. Gennoor is Certified in the Claude Partner Network.
    c = st('ad06'); beat_head(cv, t, 4, 'Claude Code', 'and real certifications', col=CORAL)
    from scenes_long import terminal
    lines = [(c + 0.5, 'you', 'Build the course page'), (c + 0.9, 'write', 'Writing  Course.tsx'), (c + 1.3, 'ok', 'Done. All checks pass.')]
    terminal(cv, t, 90, 460, 900, 330, lines, c, a=ap(t, c + 0.2, 0.4), title='Claude Code')
    cc = cue('ad06', 'certifications') - 0.1
    for j, (nm, lab) in enumerate((('claude', 'Claude'), ('microsoft-tile', 'Microsoft'), ('azure', 'Azure'))):
        kk = pop(t, cc + j * 0.15, 0.45)
        if kk > 0.01: logo_tile(cv, logo(nm), 230 + j * 310, 930, 150 * clamp(kk), a=clamp(kk), label=lab, lab_size=30)
    cp = cue('ad06', 'gennoor')
    k = pop(t, cp - 0.15, 0.5)
    if k > 0.01:
        im = img('/home/user/work/v2/logos/cpn-certified-horizontal.png')
        w = 860 * (0.85 + 0.15 * clamp(k)); h = w * im.height() / im.width()
        cv.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(W / 2 - w / 2 - 20, 1120 - 20, w + 40, h + 40), 26, 26), paint('#1b2a55', 0.25 * clamp(k), blur=40))
        draw_img(cv, im, W / 2 - w / 2, 1120, w, h, clamp(k), radius=16)

def s_five(cv, t):
    # ad07: Five. Build your own agents on the models themselves, like Claude Fable 5.2, Opus 5.6, or GPT-6.3 Astra. The people who design agents will lead what comes next.
    c = st('ad07'); beat_head(cv, t, 5, 'Your own agents', 'on the models themselves', col=VIOLET)
    # the agent is built first ("build your own agents"), then each model drops in as it is named and plugs into it
    ka = pop(t, cue('ad07', 'agents') - 0.1, 0.5)
    if ka > 0.01:
        kk = clamp(ka)
        cv.drawCircle(W / 2, 1010, 150, paint(VIOLET, 0.25 * kk, blur=70))
        glass(cv, W / 2 - 160, 930, 320, 170, r=44, a=kk, edge=(VIOLET, CYAN))
        icon(cv, 'bot', W / 2, 995, 80, VIOLET, a=kk, sw=2.6)
        text(cv, 'Your agent', W / 2, 1075, 'inter-b', 32, INK, kk, align='center')
    models = [('Fable', 'Claude Fable 5.2', 'claude', CORAL), ('Opus', 'Claude Opus 5.6', 'claude', AMBER), ('GPT', 'GPT-6.3 Astra', 'openai', GREEN)]
    for i, (w_, lab, lg, col) in enumerate(models):
        cm = cue('ad07', w_) - 0.15
        x = 200 + i * 340
        node(cv, t, cm, x, 580, None, lab, col, size=190, logo_name=lg, lab_size=30)
        beam(cv, t, cm + 0.3, (x, 760), (W / 2, 925), col, bend=10)
    for j, (w_, lab, ic, col) in enumerate((('design', 'Design agents', 'drafting-compass', AMBER), ('lead', 'Lead what comes next', 'rocket', CORAL))):
        pill(cv, lab, W / 2, 1200 + j * 115, 42, a=ap(t, cue('ad07', w_) - 0.1, 0.3), ic=ic, ic_col=col)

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
        text(cv, 'on our YouTube channel', W / 2, 1185, 'inter-b', 48, INK, clamp(kf), align='center', shadow=0.7)
    pill(cv, 'Training companies pay a lot for', W / 2, 260, 36, a=ap(t, c + 0.2, 0.3), ic='building-2', ic_col=MUTED)
    pill(cv, 'No coding needed', W / 2, 1300, 40, a=ap(t, cue('ad08', 'coding') - 0.1, 0.3), ic='lightbulb', ic_col=GREEN)

def s_cta(cv, t):
    c = st('ad09')
    showcase(cv, t, shot('youtube-channel'), (70, 300, 940, 486), [(c, (0, 0, 1527, 789))], c - 0.2, None, yaw=(-0.15, 0.0), pitch=0.08, reflect=0.1)
    k = ap(t, c, 0.4)
    gtext(cv, 'Watch my whole journey', W / 2, 890, 76, (INK, AMBER), a=k)
    glass(cv, W / 2 - 300, 950, 600, 130, r=65, a=k, tint=CORAL, fill=0.55, edge=(CORAL, AMBER), glow_col=CORAL, glow_a=0.4)
    icon(cv, 'youtube', W / 2 - 200, 1015, 70, '#ffffff', a=k, sw=2.4)
    text(cv, 'on YouTube', W / 2 - 140, 1035, 'inter-k', 56, '#ffffff', k)
    pill(cv, 'Full course in our playlist', W / 2, 1165, 38, a=ap(t, cue('ad09', 'playlist') - 0.2, 0.35), ic='list-video', ic_col=AMBER)
    lg = img('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_1200x410_email-signature.png')
    kl = ap(t, cue('ad09', 'website') - 0.2, 0.4)
    glass(cv, W / 2 - 330, 1240, 660, 150, r=40, a=kl, edge=(CYAN, AMBER))
    draw_img(cv, lg, W / 2 - 310, 1253, 300, 300 * lg.height() / lg.width(), kl)
    text(cv, 'More updates on', W / 2 + 150, 1300, 'inter-s', 26, MUTED, kl, align='center')
    gtext(cv, 'gennoor.com', W / 2 + 150, 1352, 48, (INK, CYAN), a=kl, shadow=0)
    # stay tuned, link in the bio
    ks = ap(t, cue('ad09', 'stay') - 0.15, 0.35)
    gtext(cv, 'Stay tuned', W / 2, 1490, 64, (INK, VIOLET), a=ks)
    kb = ap(t, cue('ad09', 'link') - 0.15, 0.35)
    if kb > 0.01:
        glass(cv, W / 2 - 230, 1535, 460, 110, r=55, a=kb, tint=AMBER, fill=0.5, edge=(AMBER, CORAL), glow_col=AMBER, glow_a=0.35)
        icon(cv, 'link', W / 2 - 150, 1590, 56, '#ffffff', a=kb, sw=2.6)
        text(cv, 'Link in bio', W / 2 - 100, 1610, 'inter-k', 50, '#ffffff', kb)
        icon(cv, 'arrow-down', W / 2, 1700 + 16 * math.sin(t * 6), 70, AMBER, a=kb, sw=3, glow_a=0.6)

def render(cv, t):
    blocks = T.blocks
    own1, own2 = [b for b in blocks if b['name'] == 'own']
    arts = [(0, 'reel_hook'), (own1['start'] - 0.15, 'journey'), (st('ad02') - 0.1, 'website'), (st('ad04') - 0.1, 'studio'), (st('ad05') - 0.1, 'control'),
            (st('ad06') - 0.1, 'layers'), (st('ad07') - 0.1, 'next'), (st('ad08') - 0.1, 'reel_free'), (own2['start'] - 0.15, 'journey'), (st('ad09') - 0.15, 'close')]
    ai = 0
    for j, (a_, _) in enumerate(arts):
        if t >= a_: ai = j
    # background 2, the owner's pick: the paintings in soft focus
    if ai and t - arts[ai][0] < 0.3:
        bg_soft(cv, t, W, H, arts[ai - 1][1])
        cv.saveLayerAlpha(skia.Rect.MakeWH(W, H), int(255 * clamp((t - arts[ai][0]) / 0.3))); bg_soft(cv, t, W, H, arts[ai][1]); cv.restore()
    else: bg_soft(cv, t, W, H, arts[ai][1])
    veil = skia.Paint(); veil.setShader(skia.GradientShader.MakeRadial(skia.Point(W / 2, H * 0.45), H * 0.6,
        [C('#ffffff', 0.32), C('#ffffff', 0.2), C('#ffffff', 0.04)], [0, 0.6, 1])); cv.drawRect(skia.Rect.MakeWH(W, H), veil)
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
        own_box(cv, t, b)
        if idx == 1:
            gtext(cv, 'THE AGE TO BUILD', W / 2, 130, 76, (AMBER, CORAL), a=ap(t, cue('o05', 'build') - 0.1, 0.3))
        else:
            gtext(cv, 'MY JOURNEY', W / 2, 130, 80, (AMBER, CORAL), a=ap(t, b['start'], 0.3))
    fl = 1 - clamp((t - at) / 0.18)
    if idx > 0 and fl > 0: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 0.35 * fl))
    captions(cv, t)
    if t < 0.25: cv.drawRect(skia.Rect.MakeWH(W, H), paint('#ffffff', 1 - t / 0.25))
    vignette(cv, W, H, 0.14)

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
