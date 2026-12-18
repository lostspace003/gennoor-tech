"""Lays the film out in time from the length of each recorded line, so that it ends at exactly 2:59.
  python timeline.py <voice-dir or -> timeline.json
With '-' the lengths are guessed from the words (for trying out the pictures before the voice exists).
"""
import json, os, re, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
TOTAL = 179.0
FPS = 30
GAP = 0.45  # between two lines in one shot

# scene, lines, time before the first line, time after the last, least length, can stretch
PLAN = [
    ('hook', ['01'], 0.4, 0.5, 4.5, 0),
    ('title', [], 0, 0, 4.0, 1),
    ('ship', ['02', '03'], 0.6, 0.8, 0, 1),
    ('cryo', ['04'], 0.5, 0.7, 0, 1),
    ('alone', ['05'], 0.5, 0.9, 0, 1),
    ('rule', ['06'], 0.5, 1.6, 0, 1),
    ('radar', ['07'], 0.6, 0.6, 4.6, 0),
    ('object', ['08'], 0.4, 0.8, 0, 1),
    ('count', ['09'], 0.4, 0.4, 0, 0),
    ('turn', ['10'], 0.3, 0.4, 0, 0),
    ('cost', ['11'], 0.3, 0.6, 0, 1),
    ('choice', ['12'], 0.4, 1.4, 0, 1),
    ('pod', ['13'], 0.5, 0.8, 0, 1),
    ('two', ['14'], 0.6, 0.4, 0, 0),
    ('one', ['15'], 0.3, 0.4, 0, 0),
    ('nine', ['16', '17'], 0.4, 0.6, 0, 1),
    ('know', ['18'], 0.5, 2.0, 0, 1),
    ('rewind', ['19'], 2.4, 1.2, 0, 1),
    ('podwake', [], 0, 0, 3.6, 0),
    ('eye', ['20', '21'], 1.6, 0.6, 0, 1),
    ('show', ['22'], 0.3, 0.6, 0, 0),
    ('reveal', ['23', '24'], 0.3, 0.8, 0, 1),
    ('ask', ['25'], 0.4, 0.5, 0, 0),
    ('burn', ['26'], 0.2, 4.0, 0, 1),
    ('alongside', ['27', '28'], 0.8, 1.2, 0, 1),
    ('lesson', [], 0, 0, 5.0, 0),
    ('end', [], 0, 0, 4.6, 0),
]
XFADE = {'ship': 0.5, 'cryo': 0.5, 'alone': 0.6, 'alongside': 0.6, 'title': 0.4}
FLASH = {'title', 'radar', 'podwake', 'burn', 'reveal'}


def lengths(vdir, lines):
    out = {}
    for ln in lines:
        if vdir == '-':
            out[ln['id']] = len(ln['text'].split()) / 2.7 + 0.3
        else:
            import soundfile as sf
            a, sr = sf.read(os.path.join(vdir, ln['id'] + '.flac'))
            out[ln['id']] = len(a) / sr
    return out


def captions(ln, start, dur):
    parts = [p.strip() for p in re.split(r'(?<=[.?!])\s+', ln['text']) if p.strip()]
    chunks = []
    for p in parts:
        if chunks and (len(chunks[-1]) < 22 or len(p) < 12) and len(chunks[-1]) + len(p) < 64:
            chunks[-1] += ' ' + p
        else:
            chunks.append(p)
    tot = sum(len(c) for c in chunks); t = start; out = []
    for c in chunks:
        d = dur * len(c) / tot
        out.append({'start': round(t, 3), 'end': round(t + d, 3), 'text': c, 'who': ln['who']}); t += d
    return out


def build(vdir):
    lines = {l['id']: l for l in json.load(open(os.path.join(HERE, 'lines.json')))}
    L = lengths(vdir, lines.values())
    k = 1.0
    while True:
        plan = [(s, ids, pre * k, post * k, least, st) for s, ids, pre, post, least, st in PLAN]
        base = []
        for scene, ids, pre, post, least, stretch in plan:
            need = pre + sum(L[i] for i in ids) + GAP * k * max(0, len(ids) - 1) + post
            base.append(max(need, least))
        slack = TOTAL - sum(base)
        if slack >= 0 or k < 0.5:
            break
        k -= 0.02
    print('pauses x', round(k, 2), file=sys.stderr)
    flex = [i for i, p in enumerate(PLAN) if p[5]]
    if slack < 0:
        raise SystemExit(f'too long by {-slack:.1f} s')
    for i in flex:
        base[i] += slack / len(flex)
    shots, voice, subs, t = [], [], [], 0.0
    for (scene, ids, pre, post, least, stretch), dur in zip(plan, base):
        sh = {'scene': scene, 'start': round(t, 3), 'end': round(t + dur, 3)}
        if scene in XFADE: sh['xfade'] = XFADE[scene]
        if scene in FLASH: sh['flash'] = True
        shots.append(sh)
        # lines sit after the 'pre' pause; any stretch goes after them
        u = t + pre
        for i in ids:
            voice.append({'id': i, 'who': lines[i]['who'], 'start': round(u, 3), 'dur': round(L[i], 3)})
            subs += captions(lines[i], u, L[i])
            u += L[i] + GAP * k
        t += dur
    shots[-1]['end'] = TOTAL
    by = {s['scene']: s for s in shots}
    marks = {'impact_clock_start': next(v['start'] for v in voice if v['id'] == '09'),
             'wake_start': by['radar']['start'] + 2.4}
    return {'total': TOTAL, 'fps': FPS, 'shots': shots, 'voice': voice, 'subs': subs, 'marks': marks}


if __name__ == '__main__':
    tl = build(sys.argv[1])
    if len(sys.argv) > 3 and os.path.exists(sys.argv[3]):
        tl['amp'] = json.load(open(sys.argv[3]))
    json.dump(tl, open(sys.argv[2], 'w'), indent=1)
    for s in tl['shots']:
        print(f"{s['start']:7.2f} {s['end']:7.2f}  {s['scene']}")
