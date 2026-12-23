"""Original, made-from-scratch music for the journey film v2 and the ad: warm supersaw pads, a bright plucked
arpeggio, piano chords, sub bass, a real drum groove (kick, clap, hats) that comes and goes with the story,
risers into the big moments and soft impacts on each turning point. No samples, nothing licensed.

    python music2.py long OUT.wav      python music2.py ad OUT.wav"""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
rng = np.random.default_rng(7)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

class Mix:
    def __init__(self, total):
        self.N = int(total * SR); self.L = np.zeros(self.N); self.R = np.zeros(self.N); self.side = np.ones(self.N)
        self.bus = {k: (np.zeros(self.N), np.zeros(self.N)) for k in ('pad', 'arp', 'piano', 'bass', 'drums', 'fx')}
    def add(self, bus, start, sig, gain=1.0, pan=0.0):
        a = int(start * SR); b = min(self.N, a + len(sig))
        if b <= a or a < 0: return
        l, r = self.bus[bus]
        l[a:b] += sig[:b - a] * gain * (1 - max(0, pan)); r[a:b] += sig[:b - a] * gain * (1 + min(0, pan))

def lp(x, f, order=2): return sosfilt(butter(order, f / (SR / 2), 'low', output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f / (SR / 2), 'high', output='sos'), x)
def bp(x, f1, f2): return sosfilt(butter(2, [f1 / (SR / 2), f2 / (SR / 2)], 'band', output='sos'), x)

def saw(f, t):
    # band-limited-ish saw from a handful of harmonics
    s = np.zeros_like(t)
    for k in range(1, 12):
        if f * k > 14000: break
        s += np.sin(2 * np.pi * f * k * t) / k
    return s

def supersaw(freqs, dur, amp, att=0.6, rel=1.0, cutoff=2400):
    t = np.arange(int(dur * SR)) / SR; s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.14, -0.06, 0.0, 0.07, 0.15):
            s += saw(f * 2 ** (det / 12), t + rng.random())
    s = lp(s, cutoff)
    env = np.minimum(1, t / att) * np.clip((dur - t) / rel, 0, 1)
    return s * env * amp / (len(freqs) * 5)

def pluck(f, dur, amp, bright=1.0):
    t = np.arange(int(dur * SR)) / SR
    s = (np.sin(2 * np.pi * f * t) + 0.6 * bright * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 9)
         + 0.3 * bright * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 14) + 0.15 * saw(f, t) * np.exp(-t * 20))
    return s * np.exp(-t * 5.5) * np.minimum(1, t / 0.003) * amp

def piano(f, dur, amp):
    t = np.arange(int(dur * SR)) / SR; s = np.zeros_like(t)
    for k, (g, d) in enumerate(((1, 1.6), (0.45, 2.4), (0.25, 3.5), (0.12, 5), (0.06, 7))):
        s += g * np.sin(2 * np.pi * f * (k + 1) * (1 + 0.0004 * k * k) * t) * np.exp(-t * d)
    return s * np.minimum(1, t / 0.004) * amp

def sub(f, dur, amp):
    t = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    return s * np.minimum(1, t / 0.01) * np.clip((dur - t) / 0.05, 0, 1) * amp

def kick(amp):
    t = np.arange(int(0.5 * SR)) / SR
    f = 46 + 160 * np.exp(-t * 35)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 5.5)
    click = hp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 300) * 0.5
    return np.tanh((body + click) * 2.4) * amp

def snare(amp):
    n = int(0.35 * SR); t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 25)
    noise = bp(rng.standard_normal(n), 1500, 9000) * np.exp(-t * 14)
    return np.tanh((0.6 * tone + noise) * 1.5) * amp

def lead(f, dur, amp):
    t = np.arange(int(dur * SR)) / SR
    s = saw(f, t) + 0.6 * saw(f * 1.005, t + 0.01) + 0.4 * np.sin(2 * np.pi * f * 2 * t)
    s = lp(s, 5000)
    env = np.minimum(1, t / 0.01) * np.exp(-t * 2.2) * np.clip((dur - t) / 0.05, 0, 1)
    return s * env * amp

def clap(amp):
    n = int(0.3 * SR); t = np.arange(n) / SR
    s = bp(rng.standard_normal(n), 900, 4200)
    env = np.exp(-t * 18) + 0.6 * np.exp(-((t - 0.012) % 0.011) * 300) * (t < 0.035)
    return s * env * amp

def hat(amp, open_=False):
    n = int((0.25 if open_ else 0.06) * SR); t = np.arange(n) / SR
    s = hp(rng.standard_normal(n), 7000)
    return s * np.exp(-t * (14 if open_ else 70)) * amp

def riser(dur, amp):
    n = int(dur * SR); t = np.arange(n) / SR; x = t / dur
    noise = rng.standard_normal(n)
    out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        fc = 300 + 7000 * x[min(i, n - 1)] ** 2
        out[i:i + seg] = bp(noise[i:i + seg], fc * 0.7, min(SR / 2 - 100, fc * 1.4))
    tone = np.sin(2 * np.pi * np.cumsum(200 + 900 * x ** 2) / SR) * 0.3
    return (out + tone) * x ** 2 * amp

def impact(amp):
    n = int(3.0 * SR); t = np.arange(n) / SR
    boom = np.sin(2 * np.pi * np.cumsum(40 + 60 * np.exp(-t * 6)) / SR) * np.exp(-t * 2.2)
    tail = lp(rng.standard_normal(n), 3000) * np.exp(-t * 3.0) * 0.35
    return (boom + tail) * amp

def reverb(x, secs=2.6, mix=0.25):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t * 3.2 / secs * 2.2); ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
    return x * (1 - mix) + fftconvolve(x, ir)[:len(x)] * mix * 3

# chord progression (semitones from the key's root): I  V  vi  IV, and a lift to IV  V  vi  I for the big parts
PROG_A = [(0, [0, 4, 7, 11]), (7, [-5, -1, 2, 7]), (9, [-3, 0, 4, 9]), (5, [-7, -3, 0, 4])]
PROG_B = [(5, [-7, -3, 0, 4]), (7, [-5, -1, 2, 7]), (9, [-3, 0, 4, 9]), (0, [0, 4, 7, 11])]

def score(total, bpm, key, level, events, prog_for=None, out=None):
    """level(t) -> dict of layer gains 0..1 ('pad','arp','piano','bass','kick','clap','hat'); events: [(t, 'riser'|'impact'|'stop', amount)]"""
    M = Mix(total); beat = 60 / bpm; bar = 4 * beat
    nb = int(total / bar) + 1
    for b in range(nb):
        t0 = b * bar
        g = level(t0 + bar / 2)
        prog = (prog_for(t0) if prog_for else PROG_A)
        root_off, voic = prog[b % 4]
        k = key(t0)
        if g['pad'] > 0.01:
            M.add('pad', t0, supersaw([hz(60 + k + v) for v in voic[:3]], bar + 0.6, 0.55 * g['pad'], att=0.25, cutoff=1800 + 1600 * g['pad']), pan=0)
            M.add('pad', t0, supersaw([hz(72 + k + voic[3])], bar + 0.6, 0.25 * g['pad'], att=0.4, cutoff=3000), pan=0.3)
        if g['piano'] > 0.01:
            for j, v in enumerate(voic):
                M.add('piano', t0 + j * 0.012, piano(hz(60 + k + v), bar * 1.1, 0.16 * g['piano']), pan=-0.2 + j * 0.12)
            M.add('piano', t0 + 2 * beat, piano(hz(48 + k + root_off), bar * 0.6, 0.12 * g['piano']))
        if g['arp'] > 0.01:
            notes = [voic[0], voic[1], voic[2], voic[3], voic[2] + 12, voic[1], voic[2], voic[3]]
            for j in range(8):
                f = hz(72 + k + notes[j]); tt = t0 + j * beat / 2
                M.add('arp', tt, pluck(f, 0.7, 0.16 * g['arp']), pan=(-0.45 if j % 2 else 0.45))
        if g['bass'] > 0.01:
            for j in range(8):
                if g['bass'] >= 0.5:
                    if j % 2 == 1: M.add('bass', t0 + j * beat / 2, sub(hz(36 + k + root_off), beat / 2 * 0.85, 0.75 * g['bass']))
                elif j % 4 == 0:
                    M.add('bass', t0 + j * beat / 2, sub(hz(36 + k + root_off), beat * 1.8, 0.5 * g['bass']))
        if g.get('lead', 0) > 0.01:
            HOOK = [(0, 0, 0.5), (0.5, 2, 0.5), (1.0, 4, 1.0), (2.0, 7, 0.5), (2.5, 4, 0.5), (3.0, 2, 1.0)]
            HOOK2 = [(0, 4, 0.5), (0.5, 7, 0.5), (1.0, 9, 1.0), (2.0, 7, 0.75), (2.75, 4, 0.25), (3.0, 2, 1.0)]
            for (bt, n_, d) in (HOOK if b % 2 == 0 else HOOK2):
                M.add('arp', t0 + bt * beat, lead(hz(72 + k + root_off + n_ - (12 if root_off > 6 else 0)), d * beat * 0.95, 0.12 * g['lead']), pan=0.0)
        for j in range(4):
            tt = t0 + j * beat
            if g['kick'] > 0.01 and (j % 2 == 0 or g['kick'] > 0.55):
                M.add('drums', tt, kick(0.9 * g['kick']))
                n = int(beat * SR); a = int(tt * SR); env = 1 - 0.85 * g['kick'] * np.exp(-np.arange(n) / SR * 7)
                e = min(M.N, a + n)
                if e > a: M.side[a:e] = np.minimum(M.side[a:e], env[:e - a])
            if g['clap'] > 0.01 and j in (1, 3):
                M.add('drums', tt, clap(0.5 * g['clap']), pan=0.05); M.add('drums', tt, snare(0.55 * g['clap']))
            if g['hat'] > 0.01:
                for h in range(4 if g['hat'] > 0.6 else 2):
                    sub_t = tt + h * beat / (4 if g['hat'] > 0.6 else 2)
                    M.add('drums', sub_t + (beat / 8 if h % 2 else 0) * 0.15, hat((0.16 if h % 2 else 0.1) * g['hat'], open_=(h == 2 and g['hat'] > 0.8)), pan=0.25)
    for (t, kind, amt) in events:
        if kind == 'riser':
            M.add('fx', t - amt, riser(amt, 0.4))
            beat_ = 60 / bpm; n_hits = 16
            for h in range(n_hits):
                x = h / n_hits; tt = t - amt + amt * (1 - (1 - x) ** 1.6)
                M.add('drums', tt, snare(0.12 + 0.4 * x))
        elif kind == 'impact': M.add('fx', t, impact(0.75 * amt))
    # bus processing
    L = np.zeros(M.N); R = np.zeros(M.N)
    gains = {'pad': 0.9, 'arp': 0.9, 'piano': 0.8, 'bass': 1.0, 'drums': 0.85, 'fx': 0.7}
    for name, (l, r) in M.bus.items():
        if name in ('pad', 'arp', 'piano'):
            l = reverb(l, 2.8, 0.3); r = reverb(r, 3.1, 0.3)
        if name in ('pad', 'bass', 'arp'):
            l = l * M.side; r = r * M.side
        if name == 'arp':  # ping-pong delay
            d = int(60 / bpm * 0.75 * SR)
            l2 = l.copy(); r2 = r.copy(); l2[d:] += 0.35 * r[:-d]; r2[2 * d:] += 0.25 * l[:-2 * d]; l, r = l2, r2
        L += l * gains[name]; R += r * gains[name]
    y = np.stack([L, R], 1)
    y = hp(y.T, 30).T
    mono = np.abs(y).max(1)
    a_ = np.exp(-1 / (0.005 * SR)); r_ = np.exp(-1 / (0.15 * SR))
    from scipy.signal import lfilter
    env = lfilter([1 - r_], [1, -r_], mono)
    thr = np.percentile(env, 85); ratio = 3.0
    gr = np.where(env > thr, (thr + (env - thr) / ratio) / np.maximum(env, 1e-9), 1.0)
    y = y * gr[:, None] * 1.6
    y = np.tanh(y * 1.3) / 1.3
    y /= np.max(np.abs(y)) + 1e-9
    return y * 0.9

def smooth(points, t):
    """points: [(time, value)] -> eased value at t"""
    if t <= points[0][0]: return points[0][1]
    for (t0, v0), (t1, v1) in zip(points, points[1:]):
        if t < t1:
            x = (t - t0) / max(1e-6, t1 - t0); x = x * x * (3 - 2 * x); return v0 + (v1 - v0) * x
    return points[-1][1]

def layers(i):
    """intensity 0..1 -> layer gains"""
    return {'lead': 0 if i < 0.7 else min(1, (i - 0.68) * 3),'pad': min(1, 0.45 + 0.6 * i), 'piano': max(0, 0.9 - 0.6 * i) if i < 0.9 else 0.3, 'arp': max(0, min(1, (i - 0.2) * 1.6)),
            'bass': max(0, min(1, (i - 0.3) * 1.8)), 'kick': 0 if i < 0.35 else min(1, (i - 0.3) * 2.2), 'clap': 0 if i < 0.5 else min(1, (i - 0.48) * 2.5),
            'hat': 0 if i < 0.5 else min(1, (i - 0.45) * 1.8)}

if __name__ == '__main__':
    which, out = sys.argv[1], sys.argv[2]
    sys.path.insert(0, '/home/user/work/v3/src')
    from tl import TL, LONG, AD, AD_KW
    if which == 'long':
        T = TL(LONG); bb = T.bb; total = T.total + 2
        I = {'op': 0.92, 'own': 0.62, 'journey': 0.7, 'claude': 0.92, 'why': 0.7, 'tools': 0.72, 'build': 0.85, 'runs': 0.9, 'cloud': 0.75, 'abcd': 0.88,
             'path': 0.66, 'offer': 0.92, 'courses': 0.85, 'next': 0.95, 'close': 1.0}
        q = T.start('n04') - 0.1; bdrop = T.start('op01') - 0.35
        pts = [(0, 0.2), (T.start('n02'), 0.45), (T.start('n03'), 0.8), (q - 0.05, 0.85), (q, 0.06), (bdrop - 0.05, 0.06), (bdrop, 0.92)]
        for name in ['op', 'own', 'journey', 'why', 'tools', 'build', 'runs', 'cloud', 'abcd', 'claude', 'path', 'offer', 'courses', 'next', 'close']:
            b = bb[name]; pts += [(b['start'] - 1.2, pts[-1][1]), (b['start'] + 0.8, I[name])]
        pts += [(T.total - 4, 0.95), (T.total - 1.5, 0.35), (total, 0.0)]
        lift = bb['abcd']['start']
        y = score(total, 118, key=lambda t: 2 if t < lift else 4, level=lambda t: layers(smooth(pts, t)),
                  events=[(T.start('n03'), 'riser', 2.0), (bdrop, 'impact', 1.2), (T.cue('op01', 'not') + 0.1, 'impact', 0.6), (T.cue('n05', 'four'), 'impact', 0.9)] +
                         [(bb[n]['start'] - 0.9, 'impact', 0.55) for n in ['why', 'tools', 'build', 'runs', 'cloud', 'abcd', 'claude', 'path', 'offer', 'courses', 'next']] +
                         [(bb['offer']['start'] - 0.9, 'riser', 4.0), (bb['close']['start'], 'riser', 3.0), (bb['close']['start'], 'impact', 0.8)],
                  prog_for=lambda t: PROG_B if t >= bb['offer']['start'] - 1 else PROG_A)
    else:
        T = TL(AD, **AD_KW); total = T.total + 1.5
        beats = [T.start(i) for i in ('ad03', 'ad04', 'ad05', 'ad06', 'ad07')]
        pts = [(0, 0.85), (2.6, 0.85), (T.bb['own']['start'], 0.45), (T.start('ad02') - 0.5, 0.7), (beats[0] - 0.3, 1.0), (T.total - 3, 1.0), (total, 0.4)]
        y = score(total, 126, key=lambda t: 2, level=lambda t: layers(smooth(pts, t)),
                  events=[(0.4, 'impact', 1.0), (beats[0], 'riser', 3.0)] + [(b, 'impact', 0.7) for b in beats] + [(T.start('ad09'), 'impact', 0.9)],
                  prog_for=lambda t: PROG_B)
    sf.write(out, y, SR)
    print(out, y.shape[0] / SR)
