"""The illustrated AI Governance, Risk and Boards course video: a woodblock print of a ship, its crew, and the sea.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {s: 0.8 for s in SCENES}; PRE['s1'] = 1.1
EXTRA = {s: 1.9 for s in SCENES}; EXTRA['s8'] = 13.0
ROLL = 1.1
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'c03-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += ROLL
TOTAL = t


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def ship(c, x, y, t, h=420, alpha=1.0):
    im = art('ship', h)
    put(c, im, x + wob(t, 6, 0.12), y + wob(t, 8, 0.3), rot=rock(t, 2.2, 0.28), alpha=alpha)


# =========================================================================================
def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_sea', 0.3 + 0.3 * eio(t / sdur(s)), 0.6, 1.12)
    l2, l3 = cue(s, 2), cue(s, 3)
    storm = eio(prog(t, l3 - 0.3, 1.2))
    if storm > 0: c.alpha_composite(Image.new('RGBA', (W, H), (20, 26, 50, int(110 * storm))))
    ship(c, 960, 860, t, 460)
    if storm > 0: drift(c, art('cloud', 380), 1350, 320, t, l3 - 0.3, dx=500, dur=1.6)
    say(c, 'AI is already on board', W / 2, 150, t, cue(s, 1, 'room') - 0.4, 54, t1=l2 - 0.2)
    say(c, 'Teams already use it', 460, 300, t, cue(s, 2, 'teams') - 0.3, 44)
    say(c, 'Vendors build it into what you buy', 1380, 300, t, cue(s, 2, 'vendors') - 0.3, 44)
    if t >= cue(s, 2, 'vendors') - 0.3 and t < l3:
        drift(c, art('traders', 300), 1500, 1060, t, cue(s, 2, 'vendors') - 0.3, dx=400)
    say(c, [('What did the board know?', 62, VERM)], W / 2, 520, t, cue(s, 3, 'what') - 0.3)
    return c


AUD = [('board', 'Board directors'), ('audit', 'Audit committees'), ('risk', 'Risk officers'), ('security', 'Security chiefs'), ('general', 'General counsel')]


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_paper', 0.5, 0.5, 1.05)
    l2 = cue(s, 2)
    say(c, [('AI Governance,', 84, SUMI), ('Risk and Boards', 84, SUMI)], W / 2, 250, t, cue(s, 1, 'governance') - 0.5, seal=True, pad=(70, 36))
    for i, (w, lab) in enumerate(AUD):
        x = (490 + i * 470) if i < 3 else (725 + (i - 3) * 470)
        say(c, lab, x, 540 if i < 3 else 660, t, cue(s, 1, w) - 0.3, 40, seal=False)
    if t >= l2 - 0.4:
        q = prog(t, l2 - 0.4, 4.0)
        put(c, art('crane', 300), lerp(-300, 2200, q), 760 - 120 * math.sin(math.pi * q), anchor=(0.5, 0.5))
    say(c, '9 lessons, under an hour', W / 2, 850, t, cue(s, 2, 'nine') - 0.3, 46)
    say(c, [('How a board steers AI safely', 46, VERM)], W / 2, 970, t, cue(s, 2, 'steers') - 0.3)
    return c


QS = [('what', 'What AI do we have?'), ('risky', 'How risky is each use?'), ('controls', 'What controls are in place?'), ('incident', "What's our incident scenario?"), ('checks', 'Who checks independently?')]


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_deck', 0.4 + 0.2 * eio(t / sdur(s)), 0.6, 1.1)
    l2 = cue(s, 2)
    put(c, art('council', 380), 470, 1000 + wob(t, 3, 0.3))
    say(c, [('Five questions, every meeting', 52, SUMI)], 1250, 130, t, cue(s, 1, 'five') - 0.4)
    for i, (w, q) in enumerate(QS):
        say(c, [(f'{i + 1}.  {q}', 42, SUMI)], 1250, 270 + i * 118, t, cue(s, 1, w) - 0.3, seal=False, width=900)
    if t >= l2 - 0.3:
        c.alpha_composite(Image.new('RGBA', (W, H), (20, 26, 50, int(120 * prog(t, l2 - 0.3, 0.4)))))
        drift(c, art('chart', 300), 700, 760, t, l2 - 0.2, dx=-200)
        say(c, [('"We follow a framework"', 52, SUMI), ('is not a control', 52, VERM)], 1250, 560, t, cue(s, 2, 'framework') - 0.4)
    return c


RISKS = [('model', 'Model'), ('bias', 'Bias'), ('data', 'Data'), ('vendor', 'Vendor'), ('operational', 'Operational'), ('reputation', 'Reputation')]


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    l2 = cue(s, 2)
    if t < l2 - 0.2:
        bg(c, 'bg_night', 0.4 + 0.2 * eio(t / l2), 0.5, 1.1)
        put(c, art('chart', 420), 520, 700, anchor=(0.5, 0.5), rot=wob(t, 1, 0.2))
        put(c, art('compass', 220), 560, 900, anchor=(0.5, 0.5))
        say(c, [('The frameworks', 56, SUMI)], 1300, 150, t, cue(s, 1, 'frameworks') - 0.4)
        say(c, [('ISO 42001', 50, VERM), ('the practical anchor', 38, SUMI)], 1300, 340, t, cue(s, 1, 'ISO') - 0.3, width=640)
        say(c, [('NIST', 50, VERM), ('for the US', 38, SUMI)], 1300, 560, t, cue(s, 1, 'NIST') - 0.3, width=640)
        say(c, [('EU AI Act', 50, VERM), ('if you sell into Europe', 38, SUMI)], 1300, 780, t, cue(s, 1, 'EU') - 0.3, width=640)
        return c
    bg(c, 'bg_storm', 0.3 + 0.3 * eio((t - l2) / (sdur(s) - l2)), 0.6, 1.12)
    ship(c, 960, 840, t, 380)
    say(c, [('Six kinds of risk, each with its own owner', 46, SUMI)], W / 2, 130, t, cue(s, 2, 'six') - 0.3)
    pos = [(330, 360), (960, 330), (1590, 360), (330, 620), (1590, 620), (960, 960)]
    for i, (w, lab) in enumerate(RISKS):
        x, y = pos[i]
        t0 = cue(s, 2, w) - 0.3
        if t >= t0 and i != 5:
            put(c, art('wave', 150), x, y + 70 + wob(t, 6, 0.4, i), alpha=eoc(prog(t, t0, 0.5)), anchor=(0.5, 0.5))
        say(c, [(lab, 46, SUMI)], x, y if i != 5 else 1000, t, t0, width=360)
    return c


PAGE = ['One page', 'Trended over four quarters', 'Sent a week before', 'The time in the room goes to decisions']
VEND = ['Terms that change', 'Models that retire', 'Leaning on one vendor', 'Data that leaks', 'A vendor that closes or is bought']


def wide_scroll(h, extra):
    """The hanging scroll, made wider by stretching only its paper, so the border and rod keep their shape."""
    k = ('wscroll', h, extra)
    if k not in _wcache:
        sc = art('scroll', h); w = sc.width
        a, b = int(w * 0.30), int(w * 0.80)
        out = Image.new('RGBA', (w + extra, sc.height))
        out.alpha_composite(sc.crop((0, 0, a, sc.height)), (0, 0))
        out.alpha_composite(sc.crop((a, 0, b, sc.height)).resize((b - a + extra, sc.height), Image.LANCZOS), (a, 0))
        out.alpha_composite(sc.crop((b, 0, w, sc.height)), (b + extra, 0))
        _wcache[k] = out
    return _wcache[k]


_wcache = {}


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_harbor', 0.4 + 0.2 * eio(t / sdur(s)), 0.6, 1.1)
    l2 = cue(s, 2)
    if t < l2 - 0.3:
        sc = wide_scroll(760, 260)
        tp = cue(s, 1, 'page') - 0.6
        q = eio(prog(t, tp, 0.8))
        if q > 0:
            crop = sc.crop((0, 0, sc.width, max(1, int(sc.height * q))))
            put(c, crop, 540, 160, anchor=(0.5, 0))
        if q >= 1:
            d = ImageDraw.Draw(c)
            for i, ln in enumerate(['quarters', 'week', 'decisions']):
                if t >= cue(s, 1, ln) - 0.3:
                    fz = 34
                    while text_w(PAGE[i + 1], font(fz))[0] > 470: fz -= 2
                    w_, b = text_w(PAGE[i + 1], font(fz))
                    d.text((540 - w_ / 2, 380 + i * 120), PAGE[i + 1], font=font(fz), fill=SUMI)
        say(c, [('What the board should get', 50, SUMI)], 1340, 200, t, cue(s, 1, 'board') - 0.4)
        say(c, [('One page', 64, VERM)], 1340, 420, t, cue(s, 1, 'page') - 0.3)
        say(c, [('so the meeting is for decisions', 42, SUMI)], 1340, 640, t, cue(s, 1, 'decisions') - 0.6)
        return c
    put(c, art('boats', 300), lerp(-300, 1100, eio(prog(t, l2 - 0.3, 4))), 900 + wob(t, 6, 0.3))
    say(c, [('Five vendor risks', 56, SUMI)], W / 2, 140, t, cue(s, 2, 'vendor') - 0.4)
    ws = ['terms', 'retired', 'retired', 'closes', 'closes']
    for i, lab in enumerate(VEND):
        t0 = cue(s, 2, ws[i]) - 0.3 + (0.25 if i in (2, 4) else 0)
        say(c, [(lab, 40, SUMI)], 960 + (i % 2 * 2 - 1) * 380 if i < 4 else 960, 300 + (i // 2) * 150, t, t0, width=700)
    return c


STEPS = [('detect', 'Detect'), ('contain', 'Contain'), ('disclose', 'Disclose'), ('remediate', 'Remediate')]


def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    l3 = cue(s, 3)
    calm = eio(prog(t, l3 - 0.3, 1.5))
    bg(c, 'bg_storm', 0.4, 0.6, 1.1)
    if calm > 0:
        tmp = Image.new('RGBA', (W, H)); bg(tmp, 'bg_sea', 0.5, 0.6, 1.1); tmp.putalpha(int(255 * calm)); c.alpha_composite(tmp)
    ship(c, 1300, 900, t * (1.8 - calm), 360)
    tb = cue(s, 1, 'wrong') - 0.3
    if t >= tb:
        put(c, art('bell', 260), 300, 120, anchor=(0.5, 0), rot=wob(t, 10 * (1 - calm), 1.4))
    say(c, [('When something goes wrong', 50, VERM)], 1000, 120, t, cue(s, 1, 'wrong') - 0.4, t1=cue(s, 2) - 0.2)
    for i, (w, lab) in enumerate(STEPS):
        say(c, [(f'{i + 1}', 34, VERM), (lab, 48, SUMI)], 330 + i * 420, 420, t, cue(s, 1, w) - 0.3, width=330)
    say(c, 'Each with an owner and a time limit', 760, 640, t, cue(s, 2, 'owner') - 0.4, 42)
    say(c, 'Rehearsed once a year', 760, 790, t, cue(s, 2, 'rehearsed') - 0.3, 42)
    if t >= l3 - 0.3:
        drift(c, art('lighthouse', 520), 1700, 1060, t, l3 - 0.3, dx=300, dur=1.4)
        say(c, [('An independent review', 48, SUMI), ('so the lessons stick', 40, VERM)], 1280, 200, t, cue(s, 3, 'independent') - 0.3)
    return c


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    l2 = cue(s, 2)
    bg(c, 'bg_deck', 0.6, 0.6, 1.12)
    if t < l2 - 0.3:
        put(c, art('council', 360), 1400, 1000)
        put(c, art('book', 300), 560, 800, anchor=(0.5, 0.5))
        say(c, [("Directors don't need", 50, SUMI), ('to be engineers', 50, SUMI)], 560, 230, t, cue(s, 1, 'directors') - 0.3)
        say(c, [('The bar is engagement', 52, VERM)], 1300, 260, t, cue(s, 1, 'engagement') - 0.4)
        say(c, 'It shows in the board minutes', 1300, 470, t, cue(s, 1, 'minutes') - 0.4, 44)
        return c
    sc = wide_scroll(820, 160)
    q = eio(prog(t, l2 - 0.3, 0.9))
    if q > 0:
        crop = sc.crop((0, 0, sc.width, max(1, int(sc.height * q))))
        put(c, crop, 700, 120, anchor=(0.5, 0))
    if q >= 1:
        d = ImageDraw.Draw(c)
        for i, ln in enumerate(['AI governance', 'charter']):
            w_, b = text_w(ln, font(46)); d.text((700 - w_ / 2, 330 + i * 70), ln, font=font(46), fill=SUMI)
        for i in range(5):
            d.line([(560, 520 + i * 60), (840, 520 + i * 60)], fill=(120, 110, 100), width=3)
        ts = cue(s, 2, 'ratify') - 0.2
        if t >= ts:
            p = eoc(prog(t, ts, 0.25)); r = int(70 * (1.6 - 0.6 * p))
            d.rectangle((700 - r, 860 - r, 700 + r, 860 + r), fill=VERM + (int(255 * p),))
            d.rectangle((700 - r + 14, 860 - r + 14, 700 + r - 14, 860 + r - 14), outline=CREAM + (int(255 * p),), width=5)
    say(c, [('On one page', 60, SUMI)], 1380, 360, t, cue(s, 2, 'page') - 0.3)
    say(c, [('Ready for the board to ratify', 46, VERM)], 1380, 580, t, cue(s, 2, 'ratify') - 0.4)
    return c


def logo_cart():
    k = ('logo',)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * 130 / lg.height), 130), Image.LANCZOS)
        im = cartouche([(' ', 40, SUMI)], seal=False, width=lg.width + 90, pad=(40, 60)).copy()
        im.alpha_composite(lg, ((im.width - lg.width) // 2, (im.height - lg.height) // 2 - 6))
        _cache[k] = im
    return _cache[k]


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_sea', 0.6, 0.6, 1.12)
    l2 = cue(s, 2)
    sx = lerp(960, 1600, eio(prog(t, 0, sdur(s))))
    ship(c, sx, 900, t, 380, alpha=1 - 0.5 * prog(t, l2, 1))
    if t < l2 - 0.3:
        say(c, [('This is where to start', 62, VERM)], W / 2, 220, t, cue(s, 1, 'start') - 0.6)
        q = prog(t, 0.5, 5)
        put(c, art('crane', 260), lerp(2100, -300, q), 380 - 80 * math.sin(math.pi * q), anchor=(0.5, 0.5))
        return c
    c.alpha_composite(Image.new('RGBA', (W, H), (236, 224, 196, int(150 * prog(t, l2 - 0.3, 0.5)))))
    ts = cue(s, 2, 'Subscribe')
    pressed = ts + 0.1 <= t < ts + 0.4
    say(c, [('Subscribe', 72, CREAM)], 620, 360 + (8 if pressed else 0), t, l2 - 0.2, base=VERM, seal=False)
    say(c, [('Playlist', 38, VERM), ('AI Governance,', 60, SUMI), ('Risk and Boards', 60, SUMI)], 1320, 400, t, cue(s, 2, 'playlist') - 0.6)
    print_in(c, logo_cart(), W / 2, 760, t, l2 + 0.4)
    say(c, '@GennoorTech', W / 2, 940, t, l2 + 0.6, 40, seal=False)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        end = START[s] + sdur(s)
        if nxt and end <= T < START[nxt]:
            im = handscroll(RENDER[s](sdur(s)), RENDER[nxt](0.0), (T - end) / ROLL)
            break
        if nxt is None or T < START[nxt]:
            im = RENDER[s](min(T - START[s], sdur(s)))
            break
    fin = clamp(T / 0.8); fout = clamp((TOTAL - T) / 1.2)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), (60, 50, 40)), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]): e(s, sdur(s), 'scroll', 0)
    s = 's1'
    e(s, cue(s, 1, 'room') - 0.4, 'block', 0)
    for w in ['teams', 'vendors']: e(s, cue(s, 2, w) - 0.3, 'block', 0.3)
    e(s, cue(s, 3) - 0.3, 'thunder', 0.3); e(s, cue(s, 3, 'what') - 0.3, 'taiko', 0)
    s = 's2'
    e(s, cue(s, 1, 'governance') - 0.5, 'taiko', 0)
    for i, (w, _) in enumerate(AUD): e(s, cue(s, 1, w) - 0.3, 'block', -0.6 + 0.3 * i)
    e(s, cue(s, 2) - 0.4, 'wings', 0); e(s, cue(s, 2, 'steers') - 0.3, 'chime', 0.3)
    s = 's3'
    e(s, cue(s, 1, 'five') - 0.4, 'taiko', 0)
    for w, _ in QS: e(s, cue(s, 1, w) - 0.3, 'block', 0.3)
    e(s, cue(s, 2, 'framework') - 0.4, 'clack', 0.3)
    s = 's4'
    for w in ['ISO', 'NIST', 'EU']: e(s, cue(s, 1, w) - 0.3, 'block', 0.3)
    e(s, cue(s, 2) - 0.2, 'wave', 0)
    for i, (w, _) in enumerate(RISKS): e(s, cue(s, 2, w) - 0.3, 'block', -0.6 + 0.24 * i)
    s = 's5'
    e(s, cue(s, 1, 'page') - 0.6, 'unroll', -0.3); e(s, cue(s, 1, 'page') - 0.3, 'taiko', 0.3)
    e(s, cue(s, 2) - 0.3, 'wave', 0)
    s = 's6'
    for j in range(3): e(s, cue(s, 1, 'wrong') - 0.3 + 1.1 * j, 'bell', -0.6)
    e(s, cue(s, 1, 'wrong'), 'thunder', 0.4)
    for i, (w, _) in enumerate(STEPS): e(s, cue(s, 1, w) - 0.3, 'taiko', -0.6 + 0.4 * i)
    e(s, cue(s, 3) - 0.3, 'chime', 0.5)
    s = 's7'
    e(s, cue(s, 1, 'engagement') - 0.4, 'block', 0.3); e(s, cue(s, 2) - 0.3, 'unroll', -0.3); e(s, cue(s, 2, 'ratify') - 0.2, 'seal', -0.2)
    s = 's8'
    e(s, cue(s, 1, 'start') - 0.6, 'chime', 0); e(s, cue(s, 2, 'Subscribe') + 0.1, 'clack', -0.3); e(s, cue(s, 2, 'playlist') - 0.6, 'block', 0.3)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'c03-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'storm': START['s6'], 'calm': START['s6'] + cue('s6', 3) - 0.3, 'end': START['s8'] + cue('s8', 2) - 0.3, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/estills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/estills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
    elif mode == 'film':
        part, parts = int(sys.argv[2]), int(sys.argv[3])
        n = int(TOTAL * FPS); a, b = n * part // parts, n * (part + 1) // parts
        (WORK / 'parts').mkdir(exist_ok=True)
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', str(WORK / 'parts' / f'part{part}.mp4')], stdin=subprocess.PIPE)
        for i in range(a, b):
            ff.stdin.write(frame(i / FPS).tobytes())
            if (i - a) % 300 == 0: print('part', part, i - a, '/', b - a, flush=True)
        ff.stdin.close(); ff.wait()
