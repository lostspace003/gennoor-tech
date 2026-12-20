"""A noir jazz bed for the Agent Ops film, made from scratch: a slow walking upright bass, brushed snare, a vibraphone on minor
seventh chords and a breathy tenor-sax-like line; tense and thin for the poisoned invoice, warm at the end.
python music_noir.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(19)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def vibe(m, d=2.0):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m); trem = 1 + 0.25 * np.sin(2 * np.pi * 5.5 * t)
    return (np.sin(2*np.pi*f*t) + 0.2*np.sin(2*np.pi*4*f*t)*np.exp(-t*8)) * np.exp(-t*1.4) * trem * np.minimum(1, t/0.003)
def bass(m, d=0.7):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.35*np.sin(4*np.pi*f*t)*np.exp(-t*7)) * np.exp(-t*3) * np.minimum(1, t/0.01)
def sax(m, d=1.0):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * (1 + 0.007 * np.sin(2*np.pi*5*t) * np.clip((t-0.2)/0.3, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = sum(np.sin(k*ph) * (0.8 ** k) for k in range(1, 9)); breath = np.convolve(rng.standard_normal(n), np.ones(12)/12, 'same') * 0.4
    return (s * 0.3 + breath * 0.3) * np.minimum(1, t/0.08) * np.minimum(1, (d-t)/0.15)
def brush(d=0.3):
    n = int(d * SR); x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(6)/6, 'same')
    return x * np.exp(-np.arange(n)/SR*8)
def ride():
    n = int(0.6 * SR); t = np.arange(n)/SR; x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(2)/2, 'same')
    return (x*0.3 + np.sin(2*np.pi*4800*t)*0.08) * np.exp(-t*5)
BPM = 72; b = 60 / BPM; bar = 4 * b; sw = b * 2 / 3
CH = [(45, [60, 64, 67, 71]), (50, [60, 65, 69, 72]), (45, [60, 64, 67, 71]), (52, [59, 62, 68, 71])]   # Am7 Dm7 Am7 E7
SAX = [[(76, 0, 1.5), (74, 1.5, 0.5), (72, 2, 2)], [(69, 0, 1), (72, 1, 1), (74, 2, 1), (77, 3, 1)], [(76, 0, 3), (72, 3, 1)], [(71, 0, 1), (74, 1, 1), (76, 2, 2)]]
poison, end = M['poison'], M['end']; starts = M['starts']
nb = int(end / bar) + 1
for k in range(nb):
    t0 = k * bar
    if t0 >= end: break
    root, ch = CH[k % 4]
    tense = poison <= t0 < poison + 2 * bar
    near = any(abs(t0 - s) < bar * 0.5 for s in starts[1:])
    walk = [root - 12, root - 12 + 3, root - 12 + 7, root - 12 + 10]
    for j, m in enumerate(walk):
        place(bass(m if not tense else root - 12, b * 0.95), t0 + j * b, 0.17)
    for j in range(4):
        place(ride(), t0 + j * b, 0.025, 0.35); place(ride(), t0 + j * b + sw, 0.012, 0.35)
        if j % 2 == 1: place(brush(), t0 + j * b, 0.03, -0.3)
    if tense:
        for j in range(8): place(vibe(ch[0] + 13, 0.4), t0 + j * b / 2, 0.03, 0.3)
        continue
    for i, m in enumerate(ch): place(vibe(m, bar * 0.9), t0 + i * 0.015, 0.03, -0.2 + 0.13 * i)
    place(vibe(ch[2] + 12, 1.5), t0 + 2.5 * b, 0.025, 0.4)
    if t0 >= starts[1] and not near and (k // 4) % 2 == 1:
        for m, at, d in SAX[k % 4]: place(sax(m - 12, d * b * 0.95), t0 + at * b, 0.09, 0.15)
te = min(end, nb * bar)
for i, m in enumerate([45, 57, 60, 64, 67, 71]): place(vibe(m + 12, 4.0), te + i * 0.05, 0.04, -0.3 + 0.12 * i)
place(bass(33, 2.5), te, 0.2); place(sax(64, 3.0), te + 0.4, 0.08, 0.1)
for k in range(int((T - te - 3.5) / bar)):
    t0 = te + 3.5 + k * bar; root, ch = CH[k % 4]
    for j in range(4): place(bass(root - 12 + [0, 3, 7, 10][j], b * 0.95), t0 + j * b, 0.12); place(ride(), t0 + j * b, 0.018, 0.35)
    for i, m in enumerate(ch): place(vibe(m, bar * 0.9), t0 + i * 0.015, 0.022)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.033, 0.25), (0.057, 0.2), (0.091, 0.15), (0.14, 0.1), (0.21, 0.06)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(1.2 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
fo = int(2.5 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
