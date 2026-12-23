"""Timing for the journey film v2 and the ad: lines taken from the voiced parts (v1 and v2), placed in a new order.
The owner's own video lines are placed at the times the owner spoke them in their recording, slightly sped up or slowed down."""
import json, re, os
V1 = '/home/user/work/tour/voice'
V2 = '/home/user/work/v2/voice'

def _load(path):
    d = json.load(open(path)); return {l['id']: l for l in d['lines']}

V3 = '/home/user/work/v3/voice'
BANK = {}; SRC = {}
for p in ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']:
    for k, v in _load(f'{V1}/tour-{p}.timing.json').items(): BANK[k] = v; SRC[k] = f'{V1}/tour-{p}.voice.wav'
for p in ['op', 'own', 's', 'a', 'f', 'm', 'g', 'e', 'ad']:
    f = f'{V2}/tour2-{p}.timing.json'
    if os.path.exists(f):
        for k, v in _load(f).items(): BANK[k] = v; SRC[k] = f'{V2}/tour2-{p}.voice.wav'
for p in ['op', 'own', 'journey', 'why', 'tools', 'build', 'runs', 'cloud', 'abcd', 'path', 'offer', 'courses', 'next', 'close', 'ad', 'claude', 'ad2', 'story', 'ad3', 'apple', 'end', 'name']:
    f = f'{V3}/tour3-{p}.timing.json'      # the livelier voice (version 3) replaces the earlier takes where it exists
    if os.path.exists(f):
        for k, v in _load(f).items(): BANK[k] = v; SRC[k] = f'{V3}/tour3-{p}.voice.wav'

OWN = json.load(open('/home/user/work/v2/asr/own_targets.json'))
OWN_IDS = ['o01', 'o02', 'o03', 'o04', 'o05', 'o06', 'o07', 'o08', 'o09', 'o10', 'o11', 'o12', 'o13']
VID_IN, VID_OUT = 0.35, 55.9
LIPSYNC = False   # version 3: the owner's photo replaces the recording, so his lines simply follow one another      # the part of the owner's recording that is shown (leaves out "Thank you")

LONG = [
    ('cold', ['n01', 'n02', 'n03', 'n04']),
    ('op', ['op01', 'op02', 'n05']),
    ('own', OWN_IDS),
    ('journey', ['k02', 'k02b', 'k02d', 'k02e', 'k02c']),
    ('why', ['s01', 's02', 's03', 's04', 's05']),
    ('tools', ['t02', 't03', 't04', 't05', 't06', 't07']),
    ('build', ['r01', 'r02', 'r03', 'r04', 'r05', 'r06', 'r07']),
    ('runs', ['a01', 'a02', 'a03', 'b02', 'b03', 'b04', 'a04']),
    ('cloud', ['b06', 'b07', 'b08', 'k01', 'k03', 'k04', 'k05', 'k06', 'k07', 'k08']),
    ('abcd', ['c01', 'c02', 'c03', 'c04', 'c05', 'c06', 'c07', 'c08', 'c09', 'c10']),
    ('claude', ['cl01', 'cl02', 'cl03', 'cl04', 'cl05', 'cl06']),
    ('path', ['w01', 'w02', 'w03', 'w04', 'w05', 'w06', 'w07']),
    ('offer', ['f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f07']),
    ('courses', ['m01', 'm02', 'y01', 'y02', 'y03', 'y04', 'y05', 'y06', 'y07']),
    ('next', ['g01', 'g02', 'g03', 'y08', 'y09']),
    ('close', ['e01']),
]
AD = [
    ('ad', ['ad01']),
    ('own', ['o05']),
    ('ad', ['ad02', 'ad03', 'ad04', 'ad05', 'ad06', 'ad07', 'ad08']),
    ('own', ['o13']),
    ('ad', ['ad09']),
]
AD_KW = dict(lead=0.35, gap=0.22, pad=0.15, own_gap=0.18, tail=3.0, tempo=1.1, hold={'o05': 0.55})

# n05 began by repeating op02 ("I'll show you everything I built with agents"): keep only "And the four things...",
# and leave the cut time as a pause, so every later moment stays where it was.
# The name, said JEN-noor (owner, 23 Dec: G as in gentle). Of six spellings, these were heard as "Jen Noor" / "Gen Noor".
for _new, _old in (('f04e', 'f04'), ('ad06a', 'ad06')):
    BANK[_old] = BANK[_new]; SRC[_old] = SRC[_new]

PRE = {}
def _trim(i, word):
    L = BANK[i]; k = [tok(w['w']) for w in L['words']].index(word)
    new0 = L['words'][k]['start'] - 0.02; PRE[i] = new0 - L['start']
    ws = [dict(w) for w in L['words'][k:]]; ws[0]['w'] = ws[0]['w'].capitalize()
    BANK[i] = dict(L, start=new0, words=ws, text=' '.join(w['w'] for w in ws))

def tok(w): return re.sub(r'[^a-z0-9]', '', w.lower())

_trim('n05', 'and')

def place(blocks, lead=2.6, gap=1.1, pad=0.42, own_gap=0.5, tail=6.0, tempo=1.0, hold=None):
    """Returns (lines, segs, total). lines: id, start, end, words (film time). segs: audio pieces (src, s0, s1, at, tempo)."""
    t = lead; lines = []; segs = []; blocks_out = []
    for name, ids in blocks:
        b0 = t
        if name == 'own' and LIPSYNC:
            v0 = OWN['starts'][OWN_IDS.index(ids[0])] - 0.25     # video time where this piece starts
            v1 = OWN['ends'][OWN_IDS.index(ids[-1])] + 0.15
            if ids == OWN_IDS: v0, v1 = VID_IN, VID_OUT
            prev_end = -1
            for i in ids:
                k = OWN_IDS.index(i); L = BANK[i]; vl = L['end'] - L['start']
                st = max(OWN['starts'][k], prev_end + 0.08)
                target = max(0.6, OWN['ends'][k] - st)
                tp = min(1.2, max(0.88, vl / target))
                dur = vl / tp
                at = t + (st - v0)
                segs.append((SRC[i], L['start'] - 0.03, L['end'] + 0.1, at - 0.03 / tp, tp))
                lines.append({'id': i, 'start': at, 'end': at + dur, 'block': name, 'video': (v0, t),
                              'words': [{'w': w['w'], 'start': at + (w['start'] - L['start']) / tp, 'end': at + (w['end'] - L['start']) / tp} for w in L['words']]})
                prev_end = st + dur
            blocks_out.append({'name': name, 'start': b0, 'end': t + (v1 - v0), 'video': (v0, v1, t)})
            t = t + (v1 - v0) + own_gap
            continue
        for j, i in enumerate(ids):
            t += PRE.get(i, 0.0) + (hold or {}).get(i, 0.0)
            L = BANK[i]; dur = (L['end'] - L['start']) / tempo
            segs.append((SRC[i], L['start'] - 0.03, L['end'] + 0.12, t - 0.03 / tempo, tempo))
            lines.append({'id': i, 'start': t, 'end': t + dur, 'block': name,
                          'words': [{'w': w['w'], 'start': t + (w['start'] - L['start']) / tempo, 'end': t + (w['end'] - L['start']) / tempo} for w in L['words']]})
            t += dur + pad
        blocks_out.append({'name': name, 'start': b0, 'end': t - pad})
        t += gap - pad
    total = t + tail
    return lines, segs, blocks_out, total

class TL:
    def __init__(self, blocks, **kw):
        self.lines, self.segs, self.blocks, self.total = place(blocks, **kw)
        self.by = {l['id']: l for l in self.lines}
        self.bb = {}
        for b in self.blocks: self.bb.setdefault(b['name'], b)
    def start(self, i): return self.by[i]['start']
    def end(self, i): return self.by[i]['end']
    def cue(self, i, word, n=1, after=0.0):
        k = 0; want = tok(word)
        for w in self.by[i]['words']:
            tw = tok(w['w'])
            if (tw == want) if len(want) <= 2 else tw.startswith(want):
                k += 1
                if k == n: return w['start'] + after
        return self.by[i]['start'] + after
    def words(self, i): return self.by[i]['words']

if __name__ == '__main__':
    import sys
    for nm, bl in (('LONG', LONG), ('AD', AD)):
        T = TL(bl, **({} if nm == 'LONG' else AD_KW))
        print(nm, round(T.total, 1))
        for b in T.blocks: print('  ', b['name'], round(b['start'], 1), round(b['end'], 1))
