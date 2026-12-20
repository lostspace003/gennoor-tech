"""The illustrated AI Agents That Run a Business course video: film noir. Four robot detectives take on a small firm's week.
python3 film.py plan | scene s3:2.5,... | film <part> <parts>"""
import json, math, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw
from kit import *
from kit import _cache

VOICE = WORK / 'voice'
SCENES = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
PRE = {s: 0.7 for s in SCENES}; PRE['s1'] = 1.0
EXTRA = {s: 1.1 for s in SCENES}; EXTRA['s8'] = 12.0
IRIS = 0.8
TM, START = {}, {}
t = 0.0
for i, s in enumerate(SCENES):
    TM[s] = json.loads((VOICE / f'agentops-full-{s}.timing.json').read_text())
    START[s] = t
    t += PRE[s] + TM[s]['duration'] + EXTRA[s]
    if i + 1 < len(SCENES): t += IRIS
TOTAL = t
FLOOR = 1040


def sdur(s): return PRE[s] + TM[s]['duration'] + EXTRA[s]


def cue(s, li, word=None, nth=0, at='start'):
    ln = TM[s]['lines'][li - 1]
    if word is None: return PRE[s] + ln[at]
    hits = [w for w in ln['words'] if w['w'].lower().strip('.,:;?!"\'').startswith(word.lower())]
    return PRE[s] + hits[nth][at]


def figure(c, name, x, h, t, ph=0.0, y=FLOOR, alpha=1.0, flip=False):
    put(c, art(name, h, flip=flip), x, y + wob(t, 3, 0.3, ph), alpha=alpha)


def headline(c, lines, x, y, t, t0, t1=None):
    if t < t0 or (t1 is not None and t >= t1 + 0.3): return
    a = 1 - (prog(t, t1, 0.3) if t1 is not None else 0)
    drop_in(c, title_card(lines), x, y, t, t0, alpha=a)


JOBS = [('inbox', 'The inbox'), ('invoices', 'The invoices'), ('chasing', 'The chasing'), ('report', 'The report')]


def scene1(t):
    s = 's1'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_office', 0.4 + 0.2 * eio(t / sdur(s)), 0.5, 1.12 + 0.05 * eio(t / sdur(s)))
    put(c, art('envelopes', 330), 500, 1000)
    blinds(c, t)
    headline(c, [('EVERY MONDAY', 86, WHITE)], W / 2, 170, t, 0.3, cue(s, 2) - 0.2)
    for i, (w, lab) in enumerate(JOBS):
        note(c, lab, 1180 + (i % 2) * 420, 400 + (i // 2) * 210, t, cue(s, 1, w) - 0.25, 46, tilt=(-3, 2, 2, -2)[i])
    if t >= cue(s, 2) - 0.2:
        headline(c, [('EVERY SINGLE WEEK.', 80, WHITE)], W / 2, 170, t, cue(s, 2) - 0.2)
    return c


def scene2(t):
    s = 's2'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_street', 0.3 + 0.4 * eio(t / sdur(s)), 0.55, 1.12)
    rain(c, t)
    tc = cue(s, 1, 'four') - 0.4
    if t >= tc:
        q = eoc(prog(t, tc, 1.6))
        put(c, art('crew', 520), lerp(-500, 980, q), FLOOR + wob(t, 3, 1.5) * (1 - q))
    headline(c, [('AI AGENTS THAT', 72, WHITE), ('RUN A BUSINESS', 72, WHITE), ('MICROSOFT FOUNDRY + CLAUDE', 40, (220, 120, 120))], W / 2, 210, t, cue(s, 1, 'AI') - 0.4, cue(s, 2) - 0.3)
    note(c, ["One firm. Four agents.", "A whole week of work."], 560, 300, t, cue(s, 2, 'one') - 0.2, 42)
    note(c, "Monday's inbox to Monday's report", 1360, 300, t, cue(s, 2, 'inbox') - 0.2, 38, tilt=2)
    if t >= cue(s, 3) - 0.4:
        figure(c, 'boss', 1650, 520, t, y=FLOOR)
        slam(c, stamp('A PERSON APPROVES', 70), 1250, 560, t, cue(s, 3, 'approves') - 0.1)
    return c


def scene3(t):
    s = 's3'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_archive', 0.4 + 0.2 * eio(t / sdur(s)), 0.5, 1.12)
    l2, l3 = cue(s, 2), cue(s, 3)
    figure(c, 'sorter', 420, 620, t)
    headline(c, [('AGENT ONE: THE INBOX', 62, WHITE)], 1200, 140, t, cue(s, 1, 'inbox') - 0.4)
    note(c, [('Build 1', 34, RED), ('A prompt agent', 42, INK), ('in the Foundry portal', 36, INK)], 1000, 400, t, cue(s, 1, 'prompt') - 0.3, width=520, tilt=-2)
    note(c, [('Build 2', 34, RED), ('Python, Microsoft', 40, INK), ('Agent Framework,', 40, INK), ('a hosted agent', 36, INK)], 1540, 430, t, cue(s, 1, 'Python') - 0.3, width=520, tilt=2)
    if t >= l2 - 0.2:
        put(c, art('envelopes', 240), 1240, 1000, alpha=eoc(prog(t, l2 - 0.2, 0.4)))
        slam(c, stamp('40 REAL EMAILS', 64, rot=6), 1260, 720, t, cue(s, 2, 'forty') - 0.1)
    if t >= l3 - 0.2:
        put(c, art('magnifier', 260), 820, 760, anchor=(0.5, 0.5), rot=wob(t, 6, 0.4))
        note(c, 'What each way is good for', 1240, 900, t, l3 - 0.1, 40)
    return c


def scene4(t):
    s = 's4'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_lab', 0.4 + 0.2 * eio(t / sdur(s)), 0.5, 1.12)
    l2 = cue(s, 2)
    put(c, art('crate', 300), 640, 760)
    headline(c, [('ONE TOOL SERVER, THROUGH MCP', 56, WHITE)], W / 2, 140, t, cue(s, 1, 'tool') - 0.3)
    note(c, ['Invoices and clients', 'in a container'], 640, 860, t, cue(s, 1, 'container') - 0.4, 38)
    tb = cue(s, 1, 'toolbox') - 0.3
    if t >= tb:
        put(c, art('toolbox', 260), 1300, 700, alpha=eoc(prog(t, tb, 0.4)))
        slam(c, stamp('APPROVAL FIRST', 62, rot=-6), 1300, 820, t, cue(s, 1, 'approval') - 0.1)
    if t >= l2 - 0.3:
        q = prog(t, l2 - 0.3, 3.0)
        put(c, art('pigeon', 220), lerp(500, 2200, q), 420 - 160 * math.sin(math.pi * q), anchor=(0.5, 0.5))
        note(c, [('Used again from', 34, INK), ('Claude', 54, RED)], 1050, 360, t, cue(s, 2, 'Claude') - 0.3, width=380, tilt=-3)
        note(c, [('and from', 34, INK), ('Copilot', 54, RED)], 1500, 360, t, cue(s, 2, 'Copilot') - 0.3, width=380, tilt=3)
    return c


def scene5(t):
    s = 's5'; c = Image.new('RGBA', (W, H))
    l2 = cue(s, 2)
    bg(c, 'bg_office', 0.6, 0.5, 1.15)
    blinds(c, t, 0.3)
    if t < l2 - 0.3:
        figure(c, 'inspector', 420, 620, t)
        put(c, art('invoices', 240), 900, 1000)
        headline(c, [('AGENT TWO: INVOICES', 62, WHITE)], 1240, 140, t, cue(s, 1, 'invoice') - 0.4)
        note(c, ['Supplier PDFs', '>> clean data'], 1240, 400, t, cue(s, 1, 'PDFs') - 0.3, 46)
        note(c, 'Above a set amount?', 1240, 640, t, cue(s, 1, 'above') - 0.3, 42)
        if t >= cue(s, 1, 'person') - 0.5: figure(c, 'boss', 1700, 480, t)
        slam(c, stamp('TO A PERSON', 64), 1240, 800, t, cue(s, 1, 'person') - 0.1)
        return c
    figure(c, 'writer', 460, 560, t)
    put(c, art('tray', 260), 1000, 1000)
    headline(c, [('AGENT THREE: COLLECTIONS', 58, WHITE)], 1240, 140, t, l2 - 0.2)
    note(c, ['On the Claude Agent SDK'], 1240, 340, t, cue(s, 2, 'Claude') - 0.3, 40)
    note(c, ['Drafts every chase email', 'into an approval queue'], 1300, 540, t, cue(s, 2, 'drafts') - 0.3, 42)
    slam(c, stamp('NEVER SENDS ONE', 80, rot=-7), 1300, 800, t, cue(s, 2, 'never') - 0.1)
    return c


SECURE = [('evaluations', 'Evaluations', 'magnifier'), ('traces', 'Traces', None), ('cost', 'Cost meter', 'meter'), ('identities', 'Agent identities', None), ('Key', 'Key Vault', 'key'), ('prompt', 'Prompt shield', 'shield')]


def scene6(t):
    s = 's6'; c = Image.new('RGBA', (W, H))
    l2, l3 = cue(s, 2), cue(s, 3)
    if t < l3 - 0.3:
        bg(c, 'bg_dawn', 0.5, 0.5, 1.1)
        blinds(c, t, 0.2)
        figure(c, 'reporter', 520, 640, t)
        headline(c, [('AGENT FOUR: THE MONDAY REPORT', 56, WHITE)], 1240, 140, t, cue(s, 1, 'Monday') - 0.4)
        note(c, ['A hosted agent,', 'started by a Foundry routine'], 1240, 380, t, cue(s, 1, 'hosted') - 0.3, 40)
        slam(c, stamp('POSTED TO TEAMS', 64, rot=5), 1240, 600, t, cue(s, 1, 'Teams') - 0.2)
        note(c, 'The numbers are already there', 1240, 820, t, cue(s, 2, 'numbers') - 0.3, 42)
        return c
    bg(c, 'bg_lab', 0.3, 0.5, 1.15)
    headline(c, [('MEASURED, AND SECURED', 70, WHITE)], W / 2, 140, t, l3 - 0.2)
    for i, (w, lab, sp) in enumerate(SECURE):
        x = 380 + (i % 3) * 580; y = 430 + (i // 3) * 330
        t0 = cue(s, 3, w) - 0.3
        if sp and t >= t0: put(c, art(sp, 150), x - 170, y + 70, alpha=eoc(prog(t, t0, 0.3)))
        note(c, lab, x + 60, y, t, t0, 44, tilt=(-2, 1, 2, -1, 2, -2)[i])
    return c


def scene7(t):
    s = 's7'; c = Image.new('RGBA', (W, H))
    l2, l3 = cue(s, 2), cue(s, 3)
    if t < l2 - 0.3:
        bg(c, 'bg_street', 0.6, 0.55, 1.15)
        rain(c, t, 140)
        tp = cue(s, 1, 'poisoned') - 0.4
        if t >= tp:
            put(c, art('poison', 300), 960, 620, anchor=(0.5, 0.5), rot=wob(t, 3, 0.8), alpha=eoc(prog(t, tp, 0.5)))
        figure(c, 'inspector', 420, 600, t)
        figure(c, 'sorter', 1520, 600, t, 1.0, flip=True)
        headline(c, [('THE POISONED INVOICE', 70, WHITE)], W / 2, 140, t, tp)
        slam(c, stamp('CAUGHT', 90, rot=-10), 760, 760, t, cue(s, 1, 'catch') - 0.1)
        slam(c, stamp('CAUGHT AGAIN', 80, rot=8), 1200, 860, t, cue(s, 1, 'twice') - 0.1)
        return c
    bg(c, 'bg_office', 0.3, 0.5, 1.12)
    blinds(c, t, 0.25)
    if t < l3 - 0.3:
        headline(c, [('WHAT YOU HAND OVER', 66, WHITE)], W / 2, 140, t, l2 - 0.2)
        for i, (w, lab) in enumerate([('runbook', 'A runbook'), ('approvals', 'An approvals table'), ('switch', 'How to switch it all off')]):
            note(c, lab, (500, 1240, 860)[i], 420 if i < 2 else 640, t, cue(s, 2, w) - 0.3, 46, tilt=(-2, 2, -1)[i])
        if t >= cue(s, 2, 'switch') - 0.5: put(c, art('lever', 380), 1600, 980)
        return c
    headline(c, [('45 LESSONS', 90, WHITE), ('OVER 5 HOURS', 70, WHITE), ('QUIZZES ALONG THE WAY', 50, (220, 120, 120))], W / 2, 520, t, l3 - 0.2)
    return c


def logo_card():
    k = ('logo',)
    if k not in _cache:
        lg = Image.open(LOGO).convert('RGBA'); lg = lg.resize((int(lg.width * 120 / lg.height), 120), Image.LANCZOS)
        im = casefile([' '], 40, width=lg.width + 80, pad=(40, 60), clip=False).copy()
        im.alpha_composite(lg, ((im.width - lg.width) // 2, (im.height - lg.height) // 2 + 4))
        _cache[k] = im
    return _cache[k]


def scene8(t):
    s = 's8'; c = Image.new('RGBA', (W, H))
    bg(c, 'bg_dawn', 0.5, 0.5, 1.1)
    blinds(c, t, 0.18)
    l2 = cue(s, 2)
    put(c, art('crew', 460), 960, FLOOR)
    if t < l2 - 0.3:
        headline(c, [('THE SAME JOBS,', 70, WHITE), ('TAKEN ON SAFELY', 70, WHITE)], W / 2, 260, t, cue(s, 1, 'agents') - 0.4)
        return c
    c.alpha_composite(Image.new('RGBA', (W, H), INK + (int(190 * prog(t, l2 - 0.3, 0.5)),)))
    ts = cue(s, 2, 'Subscribe')
    pressed = ts + 0.1 <= t < ts + 0.4
    if t >= l2 - 0.2:
        drop_in(c, title_card([('SUBSCRIBE', 80, WHITE)], pad=(70, 40)).copy(), 620, 370 + (8 if pressed else 0), t, l2 - 0.2)
        slam(c, stamp('CASE CLOSED', 46, rot=-6), 700, 500, t, ts + 0.05)
    note(c, [('PLAYLIST', 34, RED), ('AI Agents That', 52, INK), ('Run a Business', 52, INK)], 1320, 400, t, cue(s, 2, 'playlist') - 0.6, width=620)
    drop_in(c, logo_card(), W / 2, 760, t, l2 + 0.4)
    note(c, '@GennoorTech', W / 2, 930, t, l2 + 0.6, 40, clip=False)
    return c


RENDER = {'s1': scene1, 's2': scene2, 's3': scene3, 's4': scene4, 's5': scene5, 's6': scene6, 's7': scene7, 's8': scene8}


def frame(T):
    for i, s in enumerate(SCENES):
        nxt = SCENES[i + 1] if i + 1 < len(SCENES) else None
        end = START[s] + sdur(s)
        if nxt and end <= T < START[nxt]:
            q = (T - end) / IRIS
            im = iris(RENDER[s](sdur(s)), eio(q * 2)) if q < 0.5 else iris(RENDER[nxt](0.0), eio(2 - q * 2))
            break
        if nxt is None or T < START[nxt]:
            im = RENDER[s](min(T - START[s], sdur(s)))
            break
    fin = clamp(T / 0.8); fout = clamp((TOTAL - T) / 1.2)
    rgb = film_look(im, T)
    if min(fin, fout) < 1: rgb = Image.blend(Image.new('RGB', (W, H), INK), rgb, min(fin, fout))
    return rgb


def all_events():
    E = []
    def e(s, t, k, p=0.0): E.append((round(START[s] + t, 3), k, p))
    for i, s in enumerate(SCENES[:-1]): e(s, sdur(s), 'iris', 0)
    s = 's1'
    e(s, 0.3, 'hit', 0)
    for i, (w, _) in enumerate(JOBS): e(s, cue(s, 1, w) - 0.25, 'slap', 0.2 + 0.1 * i)
    e(s, cue(s, 2) - 0.2, 'hit', 0)
    s = 's2'
    e(s, 0.0, 'rain', 0); e(s, cue(s, 1, 'AI') - 0.4, 'hit', 0); e(s, cue(s, 1, 'four') - 0.4, 'steps', -0.4)
    e(s, cue(s, 2, 'one') - 0.2, 'slap', -0.3); e(s, cue(s, 2, 'inbox') - 0.2, 'slap', 0.3); e(s, cue(s, 3, 'approves') - 0.1, 'stamp', 0.3)
    s = 's3'
    e(s, cue(s, 1, 'inbox') - 0.4, 'hit', 0)
    for w in ['prompt', 'Python']: e(s, cue(s, 1, w) - 0.3, 'type', 0.2)
    e(s, cue(s, 2, 'forty') - 0.1, 'stamp', 0.3); e(s, cue(s, 3) - 0.1, 'slap', 0.2)
    s = 's4'
    e(s, cue(s, 1, 'tool') - 0.3, 'hit', 0); e(s, cue(s, 1, 'container') - 0.4, 'slap', -0.3); e(s, cue(s, 1, 'approval') - 0.1, 'stamp', 0.3)
    e(s, cue(s, 2) - 0.3, 'wings', 0.3)
    for w in ['Claude', 'Copilot']: e(s, cue(s, 2, w) - 0.3, 'slap', 0.3)
    s = 's5'
    e(s, cue(s, 1, 'invoice') - 0.4, 'hit', 0); e(s, cue(s, 1, 'PDFs') - 0.3, 'type', 0.2); e(s, cue(s, 1, 'person') - 0.1, 'stamp', 0.3)
    e(s, cue(s, 2) - 0.2, 'hit', 0); e(s, cue(s, 2, 'drafts') - 0.3, 'type', -0.3); e(s, cue(s, 2, 'never') - 0.1, 'stamp', 0.3)
    s = 's6'
    e(s, cue(s, 1, 'Monday') - 0.4, 'hit', 0); e(s, cue(s, 1, 'Teams') - 0.2, 'stamp', 0.3); e(s, cue(s, 3) - 0.2, 'hit', 0)
    for i, (w, _, _) in enumerate(SECURE): e(s, cue(s, 3, w) - 0.3, 'slap', -0.6 + 0.24 * i)
    s = 's7'
    e(s, 0.0, 'rain', 0); e(s, cue(s, 1, 'poisoned') - 0.4, 'sting', 0)
    e(s, cue(s, 1, 'catch') - 0.1, 'stamp', -0.3); e(s, cue(s, 1, 'twice') - 0.1, 'stamp', 0.3)
    e(s, cue(s, 2) - 0.2, 'hit', 0)
    for w in ['runbook', 'approvals', 'switch']: e(s, cue(s, 2, w) - 0.3, 'slap', 0)
    e(s, cue(s, 2, 'switch') - 0.5, 'lever', 0.5); e(s, cue(s, 3) - 0.2, 'hit', 0)
    s = 's8'
    e(s, cue(s, 1, 'agents') - 0.4, 'hit', 0); e(s, cue(s, 2, 'Subscribe') + 0.05, 'stamp', -0.3); e(s, cue(s, 2, 'playlist') - 0.6, 'slap', 0.3)
    return E


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'plan':
        rate = 44100; out = np.zeros(int((TOTAL + 1) * rate), dtype=np.float32)
        for s in SCENES:
            with wave.open(str(VOICE / f'agentops-full-{s}.voice.wav')) as w:
                y = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768
            i = int((START[s] + PRE[s]) * rate); out[i:i + len(y)] += y
        with wave.open(str(WORK / 'full.voice.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
        (WORK / 'events.json').write_text(json.dumps(all_events()))
        (WORK / 'timing.json').write_text(json.dumps({'duration': round(TOTAL, 3)}))
        (WORK / 'sections.json').write_text(json.dumps({'total': TOTAL, 'marks': {'poison': START['s7'] + cue('s7', 1, 'poisoned') - 0.4, 'end': START['s8'] + cue('s8', 2) - 0.3, 'starts': [START[s] for s in SCENES]}}))
        print('total', round(TOTAL, 2), {s: (round(START[s], 2), round(sdur(s), 2)) for s in SCENES})
    elif mode == 'scene':
        from pathlib import Path; Path('/tmp/nstills').mkdir(exist_ok=True)
        for x in sys.argv[2].split(','):
            s, tl = x.split(':'); T = START[s] + float(tl)
            frame(T).save(f'/tmp/nstills/{s}_{float(tl):05.1f}.jpg', quality=86); print('still', s, tl)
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
