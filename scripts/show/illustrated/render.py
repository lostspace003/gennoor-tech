"""Illustrated AI-103 sample scene: composes the model-drawn layers into a 1920x1080, 30 fps film, cued to the voice.
python3 render.py <art dir> <timing.json> <out.mp4> [--still t1,t2,...]   (stills go to /tmp/stills)
"""
import json, math, subprocess, sys, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1920, 1080, 30
ART = Path(sys.argv[1]); TIMING = json.loads(Path(sys.argv[2]).read_text()); OUT = sys.argv[3]
STILLS = [float(x) for x in sys.argv[sys.argv.index('--still') + 1].split(',')] if '--still' in sys.argv else None
LOGO = Path('/home/user/gennoor-tech/public/logos/gennoor-tech-horizontal-transparent_760x260_website-header.png')
FRED = '/home/user/work/fonts/Fredoka%5Bwdth,wght%5D.ttf'
INK, BLUE, YEL = (29, 36, 51), (31, 111, 235), (255, 214, 10)
random.seed(7)


def font(size, weight=700):
    f = ImageFont.truetype(FRED, size)
    try: f.set_variation_by_axes([weight, 100])
    except Exception: pass
    return f


# ---------------- timing ----------------
LINES = {l['id']: l for l in TIMING['lines']}
DUR = TIMING['duration']


def word_at(line, word, nth=0):
    hits = [w for w in LINES[line]['words'] if w['w'].lower().strip('.,:;?!') .startswith(word.lower())]
    return hits[nth]['start']


T_HEAD = LINES['i01']['start']
T_BUT = LINES['i02']['start']
T_SWAP = word_at('i02', 'look') - 0.1
CUES = [word_at('i03', 'Tools'), word_at('i03', 'MCP'), word_at('i03', 'data'),
        word_at('i04', 'Guardrails'), word_at('i04', 'Workflows'), word_at('i04', 'tracing')]
T_FINAL = LINES['i05']['start']
T_PROD = word_at('i05', 'production')
T_END = LINES['i05']['end'] + 0.35
Path('/home/user/work/cues.json').write_text(json.dumps(dict(head=T_HEAD, but=T_BUT, swap=T_SWAP, cues=CUES, prod=T_PROD, end=T_END, dur=DUR)))

# ---------------- easing ----------------
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def ease_out_cubic(x): x = clamp(x); return 1 - (1 - x) ** 3
def ease_in_out(x): x = clamp(x); return 3 * x * x - 2 * x * x * x
def ease_out_back(x, s=1.9):
    x = clamp(x); x -= 1; return x * x * ((s + 1) * x + s) + 1
def prog(t, start, dur): return clamp((t - start) / dur)


# ---------------- art ----------------
def load(n): return Image.open(ART / f'{n}.png').convert('RGBA')
def trim(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox(); return im.crop(bb)

bg_src = load('bg').convert('RGBA')
BGS = 1.42   # larger than the frame, so the camera can move over it
bg_big = bg_src.resize((int(bg_src.width * BGS), int(bg_src.height * BGS)), Image.LANCZOS)

# The straining robot: the slab (rows above 299) is stretched sideways so it carries six buildings, the robot stays as drawn.
rs = load('robot_strain')
SLAB_CUT, STRETCH, RS = 299, 1.75, 0.6
slab = rs.crop((0, 120, rs.width, SLAB_CUT)); body = rs.crop((0, SLAB_CUT, rs.width, rs.height))
slab = slab.resize((int(slab.width * STRETCH * RS), int(slab.height * RS)), Image.LANCZOS)
body = body.resize((int(body.width * RS), int(body.height * RS)), Image.LANCZOS)
GROUND_Y = 1046                                  # where the feet stand, in frame pixels
FEET_ROW = 986 - SLAB_CUT                        # in the body crop, unscaled
BODY_X = W // 2 - body.width // 2
BODY_Y = GROUND_Y - int(FEET_ROW * RS)
SLAB_X = W // 2 - slab.width // 2
SLAB_Y = BODY_Y - slab.height                    # slab crop sits right on the body crop
SLAB_TOP = SLAB_Y + int((190 - 120) * RS)        # where the buildings stand (middle of the slab's top face)
SLAB_L, SLAB_R = SLAB_X + int(45 * STRETCH * RS), SLAB_X + slab.width - int(45 * STRETCH * RS)

rh = trim(load('robot_happy'))
RH_H = 560
rh = rh.resize((int(rh.width * RH_H / rh.height), RH_H), Image.LANCZOS)

B = [  # id, title, small line, height on screen
    ('b_tools', 'Custom Tools', 'so it can act', 262),
    ('b_mcp', 'MCP Servers', 'reach other systems', 300),
    ('b_data', 'Foundry IQ', 'grounded in your data', 272),
    ('b_guard', 'Guardrails', 'Prompt Shields', 304),
    ('b_team', 'Workflows', 'multi-agent teams', 276),
    ('b_trace', 'Tracing', 'Application Insights', 292),
]
blds = []
span = SLAB_R - SLAB_L
for i, (n, title, sub, h) in enumerate(B):
    h += 40; im = trim(load(n)); im = im.resize((int(im.width * h / im.height * 1.22), h), Image.LANCZOS)
    cx = SLAB_L + span * (i + 0.5) / len(B)
    blds.append(dict(im=im, cx=cx, title=title, sub=sub, cue=CUES[i]))

cracks = trim(load('cracks'))
cracks = cracks.resize((900, int(cracks.height * 900 / cracks.width)), Image.LANCZOS)


# ---------------- text pieces ----------------
def outlined(text, f, fill, stroke=(255, 255, 255), sw=8, shadow=True):
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), text, font=f, stroke_width=sw)
    im = Image.new('RGBA', (r - l + 16, b - t + 20), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    if shadow:
        dd.text((8 - l + 4, 8 - t + 6), text, font=f, fill=(0, 0, 0, 90), stroke_width=sw, stroke_fill=(0, 0, 0, 90))
    dd.text((8 - l, 8 - t), text, font=f, fill=fill, stroke_width=sw, stroke_fill=stroke)
    return im

HF = font(86, 700)
head1 = [outlined(w, HF, c) for w, c in (('An', INK), ('AI agent', BLUE), ('is just a', INK), ('chatbot,', INK))]
head2 = outlined('they said...', HF, INK)

def banner():
    f = font(54, 700)
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), 'MEANWHILE, IN REALITY:', font=f)
    w, h = r - l + 70, b - t + 34
    im = Image.new('RGBA', (w + 20, h + 20), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((8, 10, w + 8, h + 10), 16, fill=(0, 0, 0, 90))
    dd.rounded_rectangle((2, 2, w, h), 16, fill=YEL, outline=INK, width=5)
    dd.text((35 - l, 17 - t), 'MEANWHILE, IN REALITY:', font=f, fill=INK)
    return im.rotate(1.5, resample=Image.BICUBIC, expand=True)
BANNER = banner()

def sign(title, sub):
    ft, fs = font(30, 700), font(19, 600)
    d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    tw = d.textbbox((0, 0), title, font=ft); sw_ = d.textbbox((0, 0), sub, font=fs)
    w = max(tw[2] - tw[0], sw_[2] - sw_[0]) + 26; h = (tw[3] - tw[1]) + (sw_[3] - sw_[1]) + 30
    im = Image.new('RGBA', (w + 10, h + 12), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((6, 9, w + 6, h + 9), 14, fill=(0, 0, 0, 80))
    dd.rounded_rectangle((2, 2, w, h), 14, fill=(255, 255, 255), outline=INK, width=4)
    dd.text(((w - (tw[2] - tw[0])) / 2 + 2 - tw[0], 12 - tw[1]), title, font=ft, fill=INK)
    dd.text(((w - (sw_[2] - sw_[0])) / 2 + 2 - sw_[0], 16 + (tw[3] - tw[1]) - sw_[1]), sub, font=fs, fill=(70, 80, 100))
    return im
for b in blds: b['sign'] = sign(b['title'], b['sub'])

def bubble():
    f = font(40, 600)
    tw = int(ImageDraw.Draw(Image.new('RGBA', (1, 1))).textlength('Hi! How can I help?', font=f)); BW = tw + 70
    im = Image.new('RGBA', (BW + 14, 150), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((6, 6, BW, 108), 30, fill=(255, 255, 255), outline=INK, width=5)
    d.polygon([(70, 104), (40, 146), (120, 104)], fill=(255, 255, 255), outline=INK)
    d.line([(72, 106), (118, 106)], fill=(255, 255, 255), width=6)
    d.line([(70, 104), (40, 146), (120, 106)], fill=INK, width=5, joint='curve')
    d.text((BW / 2 + 3, 57), 'Hi! How can I help?', font=f, fill=INK, anchor='mm')
    return im
BUBBLE = bubble()

# end card
def endcard():
    im = Image.new('RGBA', (1180, 560), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((12, 16, 1172, 552), 40, fill=(0, 0, 0, 70))
    d.rounded_rectangle((0, 0, 1160, 536), 40, fill=(255, 255, 255), outline=INK, width=6)
    logo = Image.open(LOGO).convert('RGBA'); logo = logo.resize((int(logo.width * 0.62), int(logo.height * 0.62)), Image.LANCZOS)
    im.alpha_composite(logo, (580 - logo.width // 2, 26))
    d.text((580, 250), 'AI-103', font=font(120, 700), fill=BLUE, anchor='mm')
    d.text((580, 352), 'Build and Ship AI Agents on Microsoft Azure', font=font(42, 600), fill=INK, anchor='mm')
    d.rounded_rectangle((225, 418, 935, 492), 37, fill=YEL, outline=INK, width=4)
    d.text((580, 455), 'One agent, all the way to production', font=font(30, 600), fill=INK, anchor='mm')
    return im
END = endcard()

def shadow_ellipse(w, h, a=70):
    im = Image.new('RGBA', (w + 40, h + 40), (0, 0, 0, 0))
    ImageDraw.Draw(im).ellipse((20, 20, w + 20, h + 20), fill=(60, 40, 20, a))
    return im.filter(ImageFilter.GaussianBlur(10))
SHADOW = shadow_ellipse(520, 60)

# dust puffs, drawn once
def puff(r):
    im = Image.new('RGBA', (r * 2 + 40, r * 2 + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((20, 20, r * 2 + 20, r * 2 + 20), fill=(240, 226, 198, 200))
    d.ellipse((20 + r * 0.3, 20 + r * 0.2, r * 1.6 + 20, r * 1.2 + 20), fill=(252, 244, 228, 150))
    return im.filter(ImageFilter.GaussianBlur(max(3, r // 5)))
PUFFS = {r: puff(r) for r in (18, 26, 34, 44)}


def put(canvas, im, x, y, alpha=1.0, scale=(1.0, 1.0), anchor=(0.5, 1.0), rot=0.0):
    if alpha <= 0.003: return
    if scale != (1.0, 1.0):
        sw, sh = max(1, int(im.width * scale[0])), max(1, int(im.height * scale[1])); im = im.resize((sw, sh), Image.BICUBIC)
    if rot: im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    if alpha < 0.999:
        a = im.getchannel('A').point(lambda v: int(v * alpha)); im = im.copy(); im.putalpha(a)
    canvas.alpha_composite(im, (int(round(x - im.width * anchor[0])), int(round(y - im.height * anchor[1]))))


def dust(canvas, t, t0, cx, cy, n=7, spread=160, seed=0):
    p = (t - t0) / 0.7
    if not 0 <= p <= 1: return
    rnd = random.Random(seed)
    for k in range(n):
        ang = math.pi * (0.05 + 0.9 * k / (n - 1)); r = rnd.choice([18, 26, 34, 44])
        d = spread * ease_out_cubic(p) * rnd.uniform(0.6, 1.1)
        put(canvas, PUFFS[r], cx - math.cos(ang) * d, cy - math.sin(ang) * d * 0.35 + 10, alpha=1 - p, scale=(1 + p * 0.6, 1 + p * 0.6), anchor=(0.5, 0.5))


def shake(t, t0, amp, dur=0.45):
    p = (t - t0) / dur
    if not 0 <= p <= 1: return 0, 0
    a = amp * (1 - p) ** 2
    return a * math.sin(t * 91), a * math.cos(t * 77)


def frame(t):
    reality = t >= T_SWAP
    landed = [b for b in blds if t >= b['cue']]
    load_n = len(landed) + (1 if t >= T_PROD else 0)

    # camera: a slow push on the happy chatbot, then wide on the slab, then a slow push again at the end
    if not reality:
        zoom = 1.0 + 0.05 * ease_in_out(prog(t, 0, T_SWAP)); fy = 640
    else:
        zoom = 1.0 + 0.045 * ease_in_out(prog(t, T_FINAL, T_END - T_FINAL)); fy = 560
    sx, sy = 0, 0
    for b in landed: dx, dy = shake(t, b['cue'] + 0.22, 9); sx += dx; sy += dy
    dx, dy = shake(t, T_SWAP, 22, 0.6); sx += dx; sy += dy
    dx, dy = shake(t, T_PROD, 14, 0.7); sx += dx; sy += dy

    canvas = Image.new('RGBA', (W, H))
    # background, with a little parallax drift
    bx = (bg_big.width - W) / 2 + 30 * math.sin(t / 9); by = bg_big.height - H - 40 + 12 * math.sin(t / 7)
    canvas.alpha_composite(bg_big.crop((int(bx), int(by), int(bx) + W, int(by) + H)))

    if not reality:
        bob = 6 * math.sin(t * 3.2)
        put(canvas, SHADOW, W / 2, GROUND_Y + 30, alpha=0.8, scale=(0.75, 1), anchor=(0.5, 0.5))
        p = prog(t, 0.15, 0.55)
        put(canvas, rh, W / 2, GROUND_Y + 8, alpha=ease_out_cubic(p), scale=(1, 1 + 0.012 * math.sin(t * 3.2)))
        bp = prog(t, T_HEAD + 1.1, 0.4)
        if bp > 0: put(canvas, BUBBLE, W / 2 + 230, GROUND_Y - RH_H + 70 + bob, alpha=bp, scale=(0.6 + 0.4 * ease_out_back(bp),) * 2, anchor=(0.1, 1.0))
    else:
        # cracks under the feet, growing with the weight
        cr = clamp(load_n / 7)
        if cr > 0:
            grow = ease_out_cubic(prog(t, ([b['cue'] for b in landed] + [T_PROD])[min(load_n, 7) - 1] + 0.2, 0.4)) if load_n else 0
            s = 0.35 + 0.65 * (clamp((load_n - 1 + grow) / 7))
            put(canvas, cracks, W / 2, GROUND_Y + 34, alpha=min(1, 0.25 + cr), scale=(s, s), anchor=(0.5, 0.5))
        put(canvas, SHADOW, W / 2, GROUND_Y + 22, alpha=0.9, scale=(1.1, 1), anchor=(0.5, 0.5))
        sag = 0.0
        for b in landed: sag += 5 * ease_out_back(prog(t, b['cue'] + 0.22, 0.35), 3)
        if t >= T_PROD: sag += 8 * ease_out_back(prog(t, T_PROD, 0.4), 3)
        tremble = (0.6 + 0.5 * load_n) * math.sin(t * 47)
        squash = 1 - sag / 900
        # the robot rises into view with the slab already on its hands
        rise = 1 - ease_out_back(prog(t, T_SWAP, 0.5), 1.4)
        ry = rise * 160
        # body: feet fixed on the ground, squashed by the weight
        bh = body.height * squash
        bodyimg = body.resize((body.width, int(bh)), Image.BICUBIC) if squash != 1 else body
        feet_off = body.height - FEET_ROW * RS        # transparent rows under the feet
        canvas.alpha_composite(bodyimg, (int(BODY_X + tremble), int(GROUND_Y - FEET_ROW * RS * squash + ry)))
        top = GROUND_Y - FEET_ROW * RS * squash + ry   # where the slab sits
        sx0 = SLAB_X + tremble
        # buildings first: they stand on the slab's top face
        for i, b in enumerate(blds):
            if t < b['cue'] - 0.35: continue
            p = prog(t, b['cue'] - 0.35, 0.57)
            fall = (1 - p ** 2) * -900 if p < 1 else 0
            land = prog(t, b['cue'] + 0.22, 0.4)
            sq = 1 - 0.18 * math.sin(math.pi * land) * (1 - land) if 0 < land < 1 else 1
            base = top - slab.height + (SLAB_TOP - SLAB_Y) + fall
            put(canvas, b['im'], b['cx'] + tremble, base, scale=(2 - sq, sq))
        canvas.alpha_composite(slab, (int(sx0), int(top - slab.height)))
        for i, b in enumerate(blds):
            if t < b['cue'] + 0.3: continue
            sp = prog(t, b['cue'] + 0.3, 0.38)
            base = top - slab.height + (SLAB_TOP - SLAB_Y)
            sy_ = base - b['im'].height * (0.42 if i % 2 else 0.56)
            put(canvas, b['sign'], b['cx'] + tremble, sy_, scale=(0.3 + 0.7 * ease_out_back(sp),) * 2, anchor=(0.5, 0.5), rot=(-3 if i % 2 else 3) * (1 - sp))
            dust(canvas, t, b['cue'] + 0.2, b['cx'], base, n=5, spread=110, seed=i)
        dust(canvas, t, T_SWAP + 0.15, W / 2, GROUND_Y + 10, n=9, spread=420, seed=99)
        dust(canvas, t, T_PROD, W / 2, GROUND_Y + 10, n=9, spread=380, seed=98)

    # headline (on screen, not moved by the camera shake)
    over = Image.new('RGBA', (W, H))
    if t >= T_HEAD - 0.1:
        words = LINES['i01']['words']
        cue_w = [words[0]['start'], next(w['start'] for w in words if w['w'].lower().startswith('ai')),
                 next(w['start'] for w in words if w['w'].lower() == 'just'), next(w['start'] for w in words if w['w'].lower().startswith('chatbot'))]
        e = ease_in_out(prog(t, T_BUT, 0.45)); g = 1 - 0.3 * e
        total_w = (sum(im.width for im in head1) + 10 * 3) * g
        x = W / 2 - total_w / 2; y1 = 190 - 92 * e
        for im, c in zip(head1, cue_w):
            p = prog(t, c - 0.08, 0.3); k = (0.7 + 0.3 * ease_out_back(p)) * g
            put(over, im, x + im.width * g / 2, y1, alpha=p, scale=(k, k), anchor=(0.5, 1.0))
            x += (im.width + 10) * g
        p2 = prog(t, LINES['i01']['end'] - 0.5, 0.35); k = (0.7 + 0.3 * ease_out_back(p2)) * g
        put(over, head2, W / 2, y1 + 100 * g, alpha=p2, scale=(k, k), anchor=(0.5, 1.0))
        if t >= T_BUT:
            bp = prog(t, T_BUT, 0.35)
            put(over, BANNER, W / 2, y1 + 100 * g + 48, alpha=bp, scale=(1.5 - 0.5 * ease_out_back(bp),) * 2, anchor=(0.5, 0.5), rot=-6 * (1 - bp))

    # camera: zoom about (W/2, fy), then shake
    if zoom != 1.0 or sx or sy:
        cw, ch = W / zoom, H / zoom
        x0 = W / 2 - cw / 2 - sx; y0 = fy - ch * fy / H - sy
        canvas = canvas.transform((W, H), Image.EXTENT, (x0, y0, x0 + cw, y0 + ch), Image.BICUBIC)
    canvas.alpha_composite(over)

    if t >= T_END:
        p = prog(t, T_END, 0.6)
        veil = Image.new('RGBA', (W, H), (255, 250, 235, int(150 * ease_out_cubic(p))))
        canvas = Image.alpha_composite(canvas.filter(ImageFilter.GaussianBlur(6 * p)) if p > 0 else canvas, veil)
        put(canvas, END, W / 2, H / 2 + 300 * (1 - ease_out_back(p, 1.2)), alpha=clamp(p * 2), anchor=(0.5, 0.5))
    # fade in from white at the start, fade out at the end
    fin = clamp(t / 0.4); fout = clamp((DUR - t) / 0.6)
    if fin < 1 or fout < 1:
        canvas = Image.blend(Image.new('RGBA', (W, H), (255, 255, 255, 255)), canvas, min(fin, fout))
    return canvas.convert('RGB')


if STILLS:
    Path('/tmp/stills').mkdir(exist_ok=True)
    for t in STILLS: frame(t).save(f'/tmp/stills/{t:06.2f}.jpg', quality=88); print('still', t)
    sys.exit()

n = int(DUR * FPS)
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
for i in range(n):
    ff.stdin.write(frame(i / FPS).tobytes())
    if i % 150 == 0: print('frame', i, '/', n, flush=True)
ff.stdin.close(); ff.wait()
print('cues', dict(head=T_HEAD, but=T_BUT, swap=T_SWAP, cues=CUES, prod=T_PROD, end=T_END, dur=DUR))
