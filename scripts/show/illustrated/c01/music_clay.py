"""A warm, playful bed for the AI Foundations claymation film, made from scratch: a plucked ukulele strum, a glockenspiel tune,
a round upright bass and soft brushed drums, in F major, with the tune resting while the clay changes scenes.
python music_clay.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(8)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def pluck(m, d=1.0, bright=0.6):
    """Karplus-Strong: a plucked nylon string."""
    f = hz(m); p = max(2, int(SR / f)); n = int(d * SR)
    buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * (0.994 + 0.004 * bright)
    return out * np.minimum(1, np.arange(n) / 40)
_pl = {}
def pl(m, d=1.0):
    k = (m, d)
    if k not in _pl: _pl[k] = pluck(m, d)
    return _pl[k]
def glock(m, d=1.4):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 8)) * np.exp(-t * 3.2) * np.minimum(1, t / 0.002)
def bass(m, d=0.5):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 10)) * np.exp(-t * 4) * np.minimum(1, t / 0.006)
def brush(d=0.18, g=1.0):
    n = int(d * SR); x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(8) / 8, 'same')
    return x * np.exp(-np.arange(n) / SR * 18) * g
def kick():
    n = int(0.3 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (55 + 60 * np.exp(-t * 30)) * t) * np.exp(-t * 12)
BPM = 104; b = 60 / BPM; bar = 4 * b
CH = [(53, [65, 69, 72]), (50, [62, 65, 69]), (46, [58, 62, 65, 70]), (48, [60, 64, 67, 70])]     # F  Dm  Bb  C7
MEL = [[72, None, 74, 76, None, 77, 76, None], [74, None, 72, 69, None, None, 72, None], [70, None, 72, 74, None, 77, 74, None], [72, 74, 76, None, 79, None, None, None]]
starts = M['starts']; t_end = M['end']
nb = int(t_end / bar) + 1
for k in range(nb):
    t0 = k * bar
    if t0 >= t_end - 0.1: break
    root, ch = CH[k % 4]
    # is this bar near a scene change? then the tune rests (strum only)
    near = any(abs(t0 - s) < bar * 0.6 for s in starts[1:])
    # ukulele: down-up strum pattern, eighths
    for j, (on, g) in enumerate([(1, 1.0), (0, 0), (1, 0.6), (1, 0.7), (0, 0), (1, 0.6), (1, 0.8), (1, 0.5)]):
        if not on: continue
        at = t0 + j * b / 2
        for i, m in enumerate(ch[:3]):
            place(pl(m, 0.9), at + i * 0.012, 0.05 * g, -0.3 + 0.2 * i)
    place(bass(root - 12, b * 1.2), t0, 0.22); place(bass(root - 5, b * 1.2), t0 + 2 * b, 0.18)
    place(kick(), t0, 0.12); place(kick(), t0 + 2 * b, 0.08)
    for j in range(4): place(brush(0.16, 1.0 if j % 2 else 0.5), t0 + j * b + b / 2, 0.03, 0.4)
    if t0 >= starts[1] - 0.1 and not near:
        for j, m in enumerate(MEL[k % 4]):
            if m is None: continue
            place(glock(m + 12, 1.2), t0 + j * b / 2, 0.06, 0.25)
# the end: a last strum and a bell
te = min(t_end, nb * bar)
for i, m in enumerate([65, 69, 72, 77]): place(pl(m, 3.0), te + i * 0.03, 0.06, -0.3 + 0.2 * i)
place(bass(41, 2.0), te, 0.25)
for j, m in enumerate([84, 88, 91, 96]): place(glock(m, 2.5), te + 0.3 + j * 0.18, 0.05, -0.2 + 0.15 * j)
# a soft held loop under the end card
for k in range(int((T - te - 2.5) / bar)):
    t0 = te + 2.5 + k * bar
    root, ch = CH[k % 4]
    for j in (0, 3, 6):
        for i, m in enumerate(ch[:3]): place(pl(m, 0.9), t0 + j * b / 2 + i * 0.012, 0.035, -0.3 + 0.2 * i)
    place(bass(root - 12, b * 2), t0, 0.15)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.031, 0.25), (0.053, 0.2), (0.089, 0.14), (0.13, 0.08)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(1.0 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
fo = int(2.5 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
