"""Global timing: the eight voiced parts joined with breaths between them. Uses real timing when present, else an estimate."""
import json, os, re
ROOT = '/home/user/work/tour'
NARR = '/home/user/gennoor-tech/scripts/show/narration'
PARTS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']
LEAD = 2.4          # stars and a little music before the first word
GAP = {'p1': 1.3, 'p2': 1.2, 'p3': 1.3, 'p4': 1.2, 'p5': 1.3, 'p6': 1.2, 'p7': 1.3}   # breath after each part
END = 9.0           # end card after the last word
TEMPO = float(os.environ.get('TOUR_TEMPO', '1.0'))   # voice speed-up (atempo) used in the mix

def tok(w): return re.sub(r'[^a-z0-9]', '', w.lower())

def part_timing(p):
    real = f'{ROOT}/voice/tour-{p}.timing.json'
    if os.path.exists(real):
        d = json.load(open(real)); d['real'] = True
        if TEMPO != 1.0:
            for ln in d['lines']:
                ln['start'] /= TEMPO; ln['end'] /= TEMPO
                for w in ln['words']: w['start'] /= TEMPO; w['end'] /= TEMPO
            d['duration'] /= TEMPO
        return d
    spec = json.load(open(f'{NARR}/tour-{p}.json')); t = spec.get('lead', 0.3); lines = []
    for ln in spec['lines']:
        ws = (ln.get('words') or ln['text']).split(); words = []; s = t
        for w in ws:
            dur = 0.17 + 0.045 * len(w) + (0.25 if w.endswith((',', '.', '?', ':')) else 0)
            words.append({'w': w, 'start': s, 'end': s + dur}); s += dur
        lines.append({'id': ln['id'], 'text': ' '.join(ws), 'start': t, 'end': s, 'words': words}); t = s + ln.get('pad', 0.4)
    return {'duration': t + spec.get('tail', 0.5), 'lines': lines, 'real': False}

def build():
    t = LEAD; lines = []; parts = {}
    for p in PARTS:
        d = part_timing(p); parts[p] = {'start': t, 'duration': d['duration'], 'real': d['real']}
        for ln in d['lines']:
            lines.append({'id': ln['id'], 'part': p, 'text': ln['text'], 'start': t + ln['start'], 'end': t + ln['end'],
                          'words': [{'w': w['w'], 'start': t + w['start'], 'end': t + w['end']} for w in ln['words']]})
        t += d['duration'] + GAP.get(p, 0)
    total = lines[-1]['end'] + END
    return {'lines': lines, 'parts': parts, 'total': total}

TL = build()
BY = {ln['id']: ln for ln in TL['lines']}

def start(i): return BY[i]['start']
def end(i): return BY[i]['end']
def cue(i, word, n=1, after=0.0):
    """Start time of the n-th word in line i that matches `word` (a prefix match on letters and digits)."""
    k = 0; want = tok(word)
    for w in BY[i]['words']:
        tw = tok(w['w'])
        if (tw == want) if len(want) <= 2 else tw.startswith(want):
            k += 1
            if k == n: return w['start'] + after
    return BY[i]['start'] + after
