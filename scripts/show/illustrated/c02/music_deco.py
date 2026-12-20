"""A 1920s-flavoured bed for the art deco C-suite film, made from scratch: a stride piano (bass note, then chord), brushed snare,
a walking upright bass and a muted-trumpet-like lead, slow and elegant, in E flat. python music_deco.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(14)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def piano(m, d=1.0):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) / k ** 1.3 * np.exp(-t * (1.5 + k * 0.9)) for k in range(1, 8))
    return s * np.minimum(1, t / 0.003) * np.minimum(1, (d - t) / 0.05)
def bass(m, d=0.6):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-t * 8)) * np.exp(-t * 3.5) * np.minimum(1, t / 0.01)
def horn(m, d=0.6):
    """A muted trumpet: odd-heavy harmonics, a soft wah, a little vibrato."""
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * (1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.15) / 0.2, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    wah = 0.5 + 0.5 * np.clip(t / 0.15, 0, 1)
    s = sum(np.sin(k * ph) * (0.9 ** k) * (wah if k > 3 else 1) for k in range(1, 9))
    return s * 0.25 * np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.08)
def brush(d=0.25):
    n = int(d * SR); x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(6) / 6, 'same')
    return x * np.exp(-np.arange(n) / SR * 10)
def ride():
    n = int(0.5 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(2) / 2, 'same')
    return (x * 0.3 + np.sin(2 * np.pi * 5200 * t) * 0.1) * np.exp(-t * 6)
BPM = 92; b = 60 / BPM; bar = 4 * b; sw = b * 2 / 3          # swung eighths
CH = [(51, [63, 67, 70, 74]), (48, [60, 63, 67, 70]), (53, [63, 65, 68, 72]), (46, [62, 65, 68, 70])]   # Ebmaj7 Cm7 Fm7 Bb7
MEL = [[(75, 0, 1.5), (74, 1.5, 0.5), (72, 2, 1), (70, 3, 1)], [(72, 0, 1), (75, 1, 1), (79, 2, 2)],
       [(77, 0, 1.5), (75, 1.5, 0.5), (72, 2, 2)], [(74, 0, 1), (72, 1, 1), (70, 2, 1), (74, 3, 1)]]
starts, end = M['starts'], M['end']
nb = int(end / bar) + 1
for k in range(nb):
    t0 = k * bar
    if t0 >= end: break
    root, ch = CH[k % 4]
    near = any(abs(t0 - s) < bar * 0.5 for s in starts[1:])
    # stride piano: bass on 1 and 3, chord on 2 and 4
    for j in range(4):
        if j % 2 == 0: place(piano(root - 12 + (7 if j == 2 else 0), b * 0.9), t0 + j * b, 0.07, -0.2)
        else:
            for i, m in enumerate(ch): place(piano(m, b * 0.8), t0 + j * b + i * 0.006, 0.035, 0.2)
    # walking bass
    walk = [root - 12, root - 12 + 4, root - 12 + 7, root - 12 + 9]
    for j, m in enumerate(walk): place(bass(m, b * 0.95), t0 + j * b, 0.16)
    for j in range(4):
        place(ride(), t0 + j * b, 0.03, 0.35); place(ride(), t0 + j * b + sw, 0.015, 0.35)
        if j % 2 == 1: place(brush(), t0 + j * b, 0.03, -0.3)
    if t0 >= starts[1] and not near and (k // 4) % 2 == 0:
        for m, at, d in MEL[k % 4]: place(horn(m, d * b * 0.95), t0 + at * b, 0.08, 0.1)
te = min(end, nb * bar)
for i, m in enumerate([39, 51, 58, 62, 67, 70]): place(piano(m, 4.0), te + i * 0.04, 0.06, -0.3 + 0.12 * i)
place(horn(75, 2.5), te + 0.3, 0.07)
for k in range(int((T - te - 3) / bar)):
    t0 = te + 3 + k * bar; root, ch = CH[k % 4]
    for j in range(4):
        if j % 2 == 0: place(piano(root - 12, b * 0.9), t0 + j * b, 0.05, -0.2)
        else:
            for i, m in enumerate(ch): place(piano(m, b * 0.8), t0 + j * b + i * 0.006, 0.025, 0.2)
    for j in range(4): place(ride(), t0 + j * b, 0.02, 0.35)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.029, 0.25), (0.047, 0.2), (0.071, 0.15), (0.11, 0.1), (0.17, 0.06)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
k = 3; y = np.stack([np.convolve(ch, np.ones(k) / k, 'same') for ch in y])
fi = int(1.2 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
fo = int(2.5 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
