"""A bed for the woodblock-print governance film, made from scratch: a plucked koto-like zither on a pentatonic scale, a breathy
bamboo flute, a low drone and soft taiko; darker drums for the storm, then calm. python music_wood.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(17)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def koto(m, d=1.6):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * (1 + 0.003 * np.exp(-t * 6))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.5 * np.sin(2 * ph) * np.exp(-t * 4) + 0.3 * np.sin(3 * ph) * np.exp(-t * 7) + 0.15 * np.sin(5 * ph) * np.exp(-t * 12)
    return s * np.exp(-t * 2.2) * np.minimum(1, t / 0.002)
def flute(m, d=2.0):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * (1 + 0.005 * np.sin(2 * np.pi * 5 * t) * np.clip((t - 0.3) / 0.3, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    breath = np.convolve(rng.standard_normal(n), np.ones(30) / 30, 'same') * 0.3
    return (np.sin(ph) + 0.15 * np.sin(2 * ph) + breath) * np.minimum(1, t / 0.25) * np.minimum(1, (d - t) / 0.4)
def drone(m, d):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * hz(m) * t) + 0.5 * np.sin(2 * np.pi * hz(m + 7) * t)) * np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.5)
def taiko(big=True):
    n = int(0.9 * SR); t = np.arange(n) / SR; f = 70 if big else 140
    return (np.sin(2 * np.pi * (f + 40 * np.exp(-t * 20)) * t) * np.exp(-t * (4 if big else 9)) + np.convolve(rng.standard_normal(n), np.ones(20) / 20, 'same') * np.exp(-t * 30) * 2)
SCALE = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83]          # D major pentatonic (D E G A B)
BPM = 76; b = 60 / BPM; bar = 4 * b
storm, calm, end = M['storm'], M['calm'], M['end']
starts = M['starts']
place(drone(38, end + 1), 0, 0.05)
nb = int(end / bar) + 1
pat = [0, 2, 4, 5, 4, 2, 3, 1]
for k in range(nb):
    t0 = k * bar
    if t0 >= end: break
    in_storm = storm <= t0 < calm
    near = any(abs(t0 - s) < bar * 0.6 for s in starts[1:])
    base = (k % 4) in (0, 1)
    for j in range(8 if not in_storm else 4):
        if (j + k) % 3 == 2 and not in_storm: continue
        m = SCALE[pat[(j + k) % 8] + (2 if k % 4 == 2 else 0)]
        place(koto(m - (12 if in_storm else 0)), t0 + j * b / 2 * (2 if in_storm else 1), 0.05, -0.4 + 0.1 * j)
    if in_storm:
        for j in range(4): place(taiko(j % 2 == 0), t0 + j * b, 0.14 if j % 2 == 0 else 0.08, 0)
        place(taiko(False), t0 + 3.5 * b, 0.07, 0.3)
    else:
        place(taiko(True), t0, 0.06, 0)
        if not near and k % 4 == 1 and t0 > starts[1]:
            phrase = [(79, 0, 1.5), (76, 1.5, 0.5), (74, 2, 2), (71, 4, 1), (74, 5, 3)]
            for m, at, d in phrase: place(flute(m, d * b), t0 + at * b, 0.05, 0.2)
te = min(end, nb * bar)
for i, m in enumerate([62, 67, 71, 74, 79, 83]): place(koto(m, 3.0), te + i * 0.12, 0.06, -0.4 + 0.15 * i)
place(taiko(True), te, 0.12)
place(flute(74, 4.0), te + 0.8, 0.05, 0.2)
for k in range(int((T - te - 3) / bar)):
    t0 = te + 3 + k * bar
    for j in (0, 3, 5): place(koto(SCALE[pat[(j + k) % 8]], 1.6), t0 + j * b / 2, 0.03, -0.2 + 0.1 * j)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.041, 0.25), (0.067, 0.2), (0.11, 0.15), (0.17, 0.1), (0.25, 0.07), (0.36, 0.04)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(1.5 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
fo = int(2.5 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
