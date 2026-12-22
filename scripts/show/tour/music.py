"""An original, made-from-scratch score: warm pads, piano-like arpeggios, soft bass and a light beat that grows,
lifting a step at the new ABCD and resolving at the end. No samples, nothing licensed."""
import numpy as np, soundfile as sf, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import timeline as T
SR = 44100
BPM = 84.0; BEAT = 60 / BPM; BAR = 4 * BEAT
total = T.TL['total'] + 2.0
N = int(total * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(3)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
P = T.TL['parts']
def part_at(t):
    cur = 'p1'
    for p, v in P.items():
        if t >= v['start'] - 1.0: cur = p
    return cur
LEVEL = {'p1': 0.35, 'p2': 0.45, 'p3': 0.62, 'p4': 0.6, 'p5': 0.55, 'p6': 0.82, 'p7': 0.78, 'p8': 0.92}
SHIFT = {'p6': 2, 'p7': 2, 'p8': 2}
PROG = [(0, [0, 4, 7]), (7, [-5, -1, 2]), (9, [-3, 0, 4]), (5, [-7, -3, 0])]   # C, G, Am, F (root offset, voicing around C)

def add(buf, start, sig, gain=1.0):
    a = int(start * SR); b = min(N, a + len(sig))
    if b > a: buf[a:b] += sig[:b - a] * gain

def pad(freqs, dur, amp):
    t = np.arange(int(dur * SR)) / SR; s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.12, 0.0, 0.11):
            ff = f * 2 ** (det / 12)
            s += np.sin(2 * np.pi * ff * t) + 0.35 * np.sin(2 * np.pi * 2 * ff * t) + 0.12 * np.sin(2 * np.pi * 3 * ff * t)
    env = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.2)
    return s * env * amp / (len(freqs) * 3)

def pluck(f, dur, amp):
    t = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6) + 0.25 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 9)
    return s * np.exp(-t * 2.6) * np.minimum(1, t / 0.004) * amp

def bass(f, dur, amp):
    t = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.minimum(1, t / 0.02) * np.exp(-t * 0.9) * amp

def kick(amp):
    t = np.arange(int(0.35 * SR)) / SR; f = 50 + 70 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * amp

def shaker(amp):
    n = int(0.08 * SR); t = np.arange(n) / SR; s = rng.standard_normal(n)
    s = s - np.concatenate([[0], s[:-1]])          # brighter
    return s * np.exp(-t * 60) * amp

def bell(f, amp):
    t = np.arange(int(2.5 * SR)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 3)) * np.exp(-t * 1.8) * amp

bar = 0; t = 0.0
end_t = T.TL['lines'][-1]['end'] + 1.0
while t < total - 0.1:
    p = part_at(t); lv = LEVEL[p]; sh = SHIFT.get(p, 0)
    if t > end_t: lv = 0.7 * max(0, 1 - (t - end_t) / 7)
    root, voicing = PROG[bar % 4]
    base = 60 + sh
    notes = [base + v for v in voicing]
    add(L, t, pad([hz(m) for m in notes], BAR + 1.0, 0.22 * (0.6 + 0.4 * lv)))
    add(R, t, pad([hz(m + 12) for m in notes], BAR + 1.0, 0.10 * lv))
    add(L, t, bass(hz(36 + sh + root % 12), BAR, 0.20 * lv)); add(R, t, bass(hz(36 + sh + root % 12), BAR, 0.20 * lv))
    # arpeggio: eighth notes, fuller as the film grows
    arp = notes + [notes[0] + 12, notes[1] + 12, notes[2] + 12]
    pattern = [0, 1, 2, 3, 4, 3, 2, 1]
    for k in range(8):
        if lv < 0.5 and k % 2: continue
        m = arp[pattern[k] % len(arp)] + 12
        s = pluck(hz(m), 1.6, 0.11 * lv)
        pan = 0.5 + 0.35 * np.sin(k)
        add(L, t + k * BEAT / 2, s, 1 - pan); add(R, t + k * BEAT / 2, s, pan)
    # beat from part 3 on
    if lv >= 0.6 and t < end_t:
        for b in range(4):
            add(L, t + b * BEAT, kick(0.22 * lv)); add(R, t + b * BEAT, kick(0.22 * lv))
            for h in range(2):
                s = shaker(0.05 * lv); add(L, t + b * BEAT + h * BEAT / 2 + BEAT / 4, s, 0.7); add(R, t + b * BEAT + h * BEAT / 2 + BEAT / 4, s, 1.0)
    bar += 1; t += BAR

# soft bells on the letters: the A that turns into an agent, and the new ABCD
for tt, m in [(T.cue('h03', 'agent'), 84), (T.cue('c01', 'ABCD'), 79), (T.cue('c01', 'ABCD') + 0.28, 83), (T.cue('c01', 'ABCD') + 0.56, 86), (T.cue('c01', 'ABCD') + 0.84, 91)]:
    s = bell(hz(m), 0.12); add(L, tt, s); add(R, tt, s)
# a closing chord
s = pad([hz(m) for m in (62, 66, 69, 74)], 7.0, 0.3); add(L, end_t + 0.5, s); add(R, end_t + 0.5, s)

st = np.stack([L, R], 1); st /= np.max(np.abs(st)) + 1e-9; st *= 0.8
sf.write('/home/user/work/tour/music.wav', st.astype(np.float32), SR)
print('music', round(total, 1), 's')
