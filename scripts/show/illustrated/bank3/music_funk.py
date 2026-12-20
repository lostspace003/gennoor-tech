"""A funky, thumping bed for the animated film, made from scratch at 112 BPM (the same beat everything on screen bounces to):
four-on-the-floor kick, claps on 2 and 4, a syncopated slap bass, chord stabs and a bright lead hook in the gaps.
Sneaky and minor for the news, a drop at the attack, major and bouncy from the agents, double-time for the alarm, a big finish.
The first seconds stay soft and thin so the voice is clearly heard. python music_funk.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(57)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def kick():
    n = int(0.4 * SR); t = np.arange(n) / SR; f = 50 + 110 * np.exp(-t * 28)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t * 7) + 0.3 * np.sin(2*np.pi*np.cumsum(f*2)/SR) * np.exp(-t * 30)
def clap():
    n = int(0.25 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(4)/4, 'same')
    e = sum(np.exp(-np.maximum(0, t - d) * 60) * (t >= d) for d in (0, 0.012, 0.024)) / 3
    return x * e
def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(2)/2, 'same')
    return x * np.exp(-t * (12 if open_ else 80))
def slap(m, d):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.6*np.sin(4*np.pi*f*t)*np.exp(-t*12) + 0.3*np.sin(6*np.pi*f*t)*np.exp(-t*20)
    return np.tanh(s * 1.5) * np.exp(-t * 4) * np.minimum(1, t / 0.003)
def stab(ms, d=0.18):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        f = hz(m); ph = 2*np.pi*f*t; s += np.sign(np.sin(ph)) * 0.25 + np.sin(ph) * 0.5
    return s / len(ms) * np.exp(-t * 10) * np.minimum(1, t / 0.004)
def lead(m, d):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * (1 + 0.004 * np.sin(2*np.pi*6*t))
    ph = 2*np.pi*np.cumsum(f)/SR; s = np.sin(ph) + 0.4*np.sin(2*ph) + 0.15*np.sin(3*ph)
    return s * np.minimum(1, t / 0.01) * np.minimum(1, (d - t) / 0.05) * 0.6
def pad(ms, d):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for det in (-0.1, 0.1): s += np.sin(2*np.pi*hz(m + det)*t)
    return s / (2 * len(ms)) * np.minimum(1, t / 0.6) * np.minimum(1, (d - t) / 0.6)
def riser(d=1.5):
    n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(6)/6, 'same')
    f = 200 + 1800 * (t / d) ** 2
    return (x * 0.5 + np.sin(2*np.pi*np.cumsum(f)/SR) * 0.3) * (t / d) ** 2
b = 60 / 112; bar = 4 * b
MINOR = [(38, [62, 65, 69]), (38, [62, 65, 69]), (36, [60, 63, 67]), (41, [60, 65, 69])]       # Dm Dm Cm F: sneaky
MAJOR = [(43, [62, 67, 71]), (40, [64, 67, 71]), (36, [64, 67, 72]), (38, [62, 66, 69])]       # G Em C D: bouncy
BASS = [(0, 0), (0.75, 0), (1.5, 12), (2.5, 7), (3.0, 10), (3.5, 12)]
HOOK = [(0, 74, 0.5), (0.5, 76, 0.25), (0.75, 79, 0.75), (2, 76, 0.5), (2.5, 74, 1.0)]
attack, turn, alarm, end = M['attack'], M['turn'], M['alarm'], M['end']; alarm_end = M['starts'][6]
k = 0; t0 = 0.0
while t0 < end:
    bright = t0 >= turn; fast = alarm <= t0 < alarm_end
    root, ch = (MAJOR if bright else MINOR)[k % 4]
    soft = t0 < 9.0                       # the opening stays thin under the first lines
    drop = attack - bar <= t0 < attack     # a bar of only a riser before the attack hit
    if drop:
        place(riser(bar), t0, 0.06)
    else:
        place(pad([m - 12 for m in ch], bar + 0.6), t0, 0.05)
        for j in range(4):
            tb = t0 + j * b
            if not soft: place(kick(), tb, 0.16)
            if j % 2 == 1 and not soft: place(clap(), tb, 0.07, 0.1)
            for h in range(4 if fast else 2):
                place(hat(open_=(h == 1 and not fast)), tb + h * b / (4 if fast else 2), 0.018 if h else 0.025, 0.35)
        if not soft:
            for at, iv in BASS: place(slap(root - 12 + iv, b * 0.45), t0 + at * b, 0.09)
            for at in (0.5, 1.5, 2.75):
                place(stab([m + (12 if bright else 0) for m in ch]), t0 + at * b, 0.03, -0.2)
        if bright and k % 4 == 3 and not fast:     # the hook, every fourth bar, in the gaps
            for at, m, d in HOOK: place(lead(m - 12 if not bright else m, d * b), t0 + at * b, 0.03, 0.15)
    t0 += bar; k += 1
place(riser(1.2), end - 1.2, 0.05)
for i, m in enumerate([67, 71, 74, 79]): place(stab([m, m + 4, m + 7], 0.6), end + i * b / 2, 0.06)
k = 0; t0 = end + 2 * b
while t0 < T - 1:
    root, ch = MAJOR[k % 4]
    for j in range(4): place(kick(), t0 + j * b, 0.12); place(hat(), t0 + j * b + b / 2, 0.02, 0.3)
    for at, iv in BASS: place(slap(root - 12 + iv, b * 0.45), t0 + at * b, 0.07)
    place(pad([m for m in ch], bar + 0.6), t0, 0.04)
    t0 += bar; k += 1
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.027, 0.2), (0.047, 0.15), (0.081, 0.1), (0.13, 0.06)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(2.0 * SR); y[:, :fi] *= np.linspace(0, 1, fi) ** 2
fo = int(3.0 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
