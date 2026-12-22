"""The LinkedIn cut: square 1080x1080, the wide film in the middle, a title above, spoken words below; ends on the YouTube card."""
import sys, os, subprocess, json
sys.path.insert(0, os.path.dirname(__file__))
import skia, numpy as np, soundfile as sf
from kit import *
import timeline as T, film, world, pieces
S = 1080; FPS = 30; ROOT = '/home/user/work/tour'
SEGS = [(0.6, T.end('h04') + 0.9), (T.start('t04') - 0.3, T.end('t07') + 0.9), (T.start('c01') - 0.3, T.end('c01') + 1.0), (T.start('c10') - 0.3, T.end('c10') + 1.2)]
li = json.load(open(f'{ROOT}/voice/tour-li.timing.json')) if os.path.exists(f'{ROOT}/voice/tour-li.timing.json') else {'duration': 9.0, 'lines': []}
END_LEN = li['duration'] + 2.5
XF = 0.4
# output timeline: (out_start, src_start, src_end)
PLAN = []; o = 0.0
for a, b in SEGS: PLAN.append((o, a, b)); o += b - a
END_AT = o; TOTAL = o + END_LEN

WORDS = []  # (out_time_start, out_time_end, word) for captions
for (os_, a, b) in PLAN:
    for ln in T.TL['lines']:
        for w in ln['words']:
            if a <= w['start'] < b - 0.2: WORDS.append((os_ + w['start'] - a, os_ + w['end'] - a, w['w']))
for ln in li['lines']:
    for w in ln['words']: WORDS.append((END_AT + 0.6 + w['start'], END_AT + 0.6 + w['end'], w['w']))

def caption_at(t):
    # groups of up to ~6 words shown together
    groups = []; cur = []
    for w in WORDS:
        if cur and (len(cur) >= 6 or w[0] - cur[-1][1] > 0.6 or cur[-1][2].endswith(('.', '?', ':'))): groups.append(cur); cur = []
        cur.append(w)
    if cur: groups.append(cur)
    for g in groups:
        if g[0][0] - 0.05 <= t <= g[-1][1] + 0.35: return g
    return None
CAP_GROUPS = None

def end_card(cv, t):
    world.background(cv, 0, override=0.9)
    q = pop(t, 0.2, 0.7)
    cv.save(); cv.translate(S / 2, 330); cv.scale(clamp(q), clamp(q))
    glow(cv, 0, 0, 200, CORAL, 0.4); circle(cv, 0, 0, 170, CORAL, 1.0); circle(cv, 0, 0, 200, '#ffffff', 0.5, stroke=4)
    p = skia.Path(); p.moveTo(-50, -85); p.lineTo(90, 0); p.lineTo(-50, 85); p.close(); cv.drawPath(p, paint('#ffffff'))
    cv.restore()
    text(cv, 'The full film is on YouTube', S / 2, 620, 'serif', 64, INK, ap(t, 0.6, 0.7), 'center', shadow=0.6)
    text(cv, '@GennoorTech', S / 2, 700, 'inter-b', 46, GOLD, ap(t, 1.0, 0.7), 'center', shadow=0.5)
    text(cv, 'link in the comments', S / 2, 770, 'hand', 50, INK, ap(t, 1.6, 0.7), 'center', shadow=0.5)

def frame(cv, t):
    cv.clear(C('#0b1030').toColor())
    if t < END_AT:
        for (os_, a, b) in PLAN:
            if os_ <= t < os_ + (b - a): src = a + (t - os_); break
        pieces.T_NOW[0] = src
        # the wide picture, scaled into the middle
        cv.save(); cv.translate(0, 236); cv.scale(S / W, S / W)
        cv.clipRect(skia.Rect.MakeWH(W, H)); film.frame(cv, src); cv.restore()
        # fade at segment joins
        for (os_, a, b) in PLAN[1:]:
            d = abs(t - os_)
            if d < XF: cv.drawRect(skia.Rect.MakeWH(S, S), paint('#0b1030', 1 - d / XF))
        # top band
        text(cv, 'A is for Agent', S / 2, 120, 'serif', 76, INK, 1.0, 'center')
        text(cv, 'Why learning tools is not enough', S / 2, 182, 'inter-s', 32, GOLD, 1.0, 'center')
    else:
        end_card(cv, t - END_AT)
    g = caption_at(t)
    if g:
        s = ' '.join(w[2] for w in g)
        lines = wrap(s, 'inter-b', 44, 960)
        for i, ln in enumerate(lines[:2]):
            y = 930 + i * 60 - (len(lines[:2]) - 1) * 30
            wd = text_w(ln, font('inter-b', 44))
            rrect(cv, S / 2 - wd / 2 - 18, y - 46, wd + 36, 62, 14, '#000000', 0.55)
            text(cv, ln, S / 2, y, 'inter-b', 44, '#ffffff', 1.0, 'center')

def render(f0, f1, out):
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{S}x{S}', '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE); surf = skia.Surface(S, S); cv = surf.getCanvas()
    info = skia.ImageInfo.Make(S, S, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType); buf = np.empty((S, S, 4), np.uint8)
    for f in range(f0, f1):
        frame(cv, f / FPS); surf.readPixels(info, buf, S * 4, 0, 0); pr.stdin.write(buf.tobytes())
    pr.stdin.close(); pr.wait()

def audio():
    SR = 48000
    mix, sr = sf.read(f'{ROOT}/mix_raw.wav', dtype='float32')
    out = np.zeros((int(TOTAL * sr) + 1, 2), np.float32)
    fade = int(0.25 * sr)
    for (os_, a, b) in PLAN:
        seg = mix[int(a * sr):int(b * sr)].copy(); r = np.linspace(0, 1, fade)[:, None]
        seg[:fade] *= r; seg[-fade:] *= r[::-1]
        i = int(os_ * sr); out[i:i + len(seg)] += seg[:len(out) - i]
    mus, _ = sf.read(f'{ROOT}/music.wav', dtype='float32')
    tail = mus[int((T.TL['total'] - END_LEN - 2) * sr):][: int(END_LEN * sr)] * 0.12
    i = int(END_AT * sr); out[i:i + len(tail)] += tail[:len(out) - i]
    if os.path.exists(f'{ROOT}/voice/tour-li.voice.wav'):
        v, _ = sf.read(f'{ROOT}/voice/tour-li.voice.wav', dtype='float32'); i = int((END_AT + 0.6) * sr); out[i:i + len(v)] += v[:len(out) - i, None]
    sf.write(f'{ROOT}/li_raw.wav', out, sr)
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', f'{ROOT}/li_raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', f'{ROOT}/li.wav'], check=True)

if __name__ == '__main__':
    if sys.argv[1] == 'at':
        surf = skia.Surface(S, S); frame(surf.getCanvas(), float(sys.argv[2])); surf.makeImageSnapshot().save(sys.argv[3], skia.kPNG)
    elif sys.argv[1] == 'frames': render(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif sys.argv[1] == 'audio': audio()
    elif sys.argv[1] == 'len': print(round(TOTAL, 2), int(TOTAL * FPS))
