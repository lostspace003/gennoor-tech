"""A news-explainer bed, made from scratch: a soft ticking pulse, a low synth bass, warm pads in a minor key for the news,
brighter major chords from the agents onwards, quicker for the alert, resolving at the end.
python music_news.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(41)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def pad(ms, d):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for det in (-0.12, 0.0, 0.12):
            f = hz(m + det); s += np.sin(2*np.pi*f*t) + 0.3*np.sin(2*np.pi*2*f*t) + 0.12*np.sin(2*np.pi*3*f*t)
    env = np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 0.8)
    return s * env / (len(ms) * 3)
def bass(m, d):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.25*np.sin(4*np.pi*f*t)) * np.exp(-t * 3) * np.minimum(1, t / 0.005)
def tick(d=0.06):
    n = int(d * SR); x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(3)/3, 'same'); return x * np.exp(-np.arange(n)/SR*70)
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR; f = 60 + 60 * np.exp(-t * 30)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t * 9)
def bell(m, d=1.5):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.3*np.sin(2*np.pi*2.01*f*t)*np.exp(-t*4)) * np.exp(-t * 2.5) * np.minimum(1, t / 0.003)
MINOR = [(45, [57, 60, 64]), (41, [57, 60, 65]), (43, [55, 59, 62]), (40, [56, 59, 64])]      # Am F G E
MAJOR = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [57, 60, 64]), (41, [57, 60, 65])]      # C G Am F
turn, alarm, end = M['turn'], M['alarm'], M['end']; alarm_end = M['starts'][6]
b = 60 / 96; bar = 4 * b
t0 = 0.0; k = 0
while t0 < end:
    bright = t0 >= turn; fast = alarm <= t0 < alarm_end
    root, ch = (MAJOR if bright else MINOR)[k % 4]
    place(pad(ch, bar + 0.8), t0, 0.07 if t0 > 8 else 0.04)
    if t0 >= 4.0:
        for j in range(4):
            place(bass(root - 12, b * 0.9), t0 + j * b, 0.09 if j == 0 else 0.05)
            for h in range(4 if fast else 2):
                place(tick(), t0 + j * b + h * b / (4 if fast else 2), 0.035 if h == 0 else 0.018, 0.3)
        if bright: place(kick(), t0, 0.12); place(kick(), t0 + 2 * b, 0.09)
        if bright and k % 2 == 0:
            for i, m in enumerate([ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12]): place(bell(m), t0 + i * b, 0.035, -0.3 + 0.2 * i)
    t0 += bar; k += 1
for i, m in enumerate([60, 64, 67, 72, 76]): place(bell(m, 3.0), end + i * 0.12, 0.05, -0.4 + 0.2 * i)
place(pad([60, 64, 67, 71], T - end + 1), end, 0.08)
for k in range(int((T - end - 2) / bar)):
    t0 = end + 2 + k * bar
    for j in range(4): place(bass(36, b * 0.9), t0 + j * b, 0.04); place(tick(), t0 + j * b, 0.015, 0.3)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.031, 0.25), (0.053, 0.2), (0.089, 0.15), (0.14, 0.1), (0.22, 0.06)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(3.0 * SR); y[:, :fi] *= np.linspace(0, 1, fi) ** 2
fo = int(3.0 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
