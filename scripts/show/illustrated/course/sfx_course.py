"""Sound effects for the full film, made from scratch, placed on the events the renderer wrote."""
import json, sys, wave, glob
import numpy as np
SR = 48000
OUT = sys.argv[1]
dur = json.load(open(f'{OUT}/timing.json'))['duration']
ev = []
for f in glob.glob(f'{OUT}/events*.json'): ev += json.load(open(f))
seen, E = set(), []
for t, k, p in sorted(ev):
    key = (round(t, 1), k)
    if key in seen: continue
    seen.add(key); E.append((t, k, p))
rng = np.random.default_rng(3)
y = np.zeros((2, int((dur + 2) * SR)))
def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), y.shape[1] - i)
    if n <= 0 or i < 0: return
    pan = max(-0.8, min(0.8, pan)); y[0, i:i + n] += sig[:n] * gain * (1 - max(0, pan)); y[1, i:i + n] += sig[:n] * gain * (1 + min(0, pan))
def lp(x, k): c = np.cumsum(np.insert(x, 0, 0)); return (c[k:] - c[:-k]) / k
def env(n, a): t = np.arange(n) / SR; return t, np.exp(-t * a)
def whoosh(d=0.55):
    n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n + 40); s = np.zeros(n)
    for i in range(0, n, 400): m = len(s[i:i + 400]); s[i:i + m] = lp(x, max(2, int(40 - 34 * i / n)))[i:i + m]
    return s * np.sin(np.pi * t / d) ** 2 * 1.6
def thud(f=58, d=0.5):
    n = int(d * SR); t, e = env(n, 9)
    return (np.sin(2 * np.pi * (f + 40 * np.exp(-t * 30)) * t) * e + lp(rng.standard_normal(n + 30), 30)[:n] * np.exp(-t * 40) * 2.5) * 0.9
def pop(f=880):
    n = int(0.14 * SR); t, e = env(n, 32); return np.sin(2 * np.pi * (f + 900 * t / 0.14) * t) * e * 0.55
def crack(d=0.7):
    n = int(d * SR); s = np.zeros(n)
    for _ in range(16):
        a = int(rng.uniform(0, 0.45) * SR); m = int(0.03 * SR)
        if a + m < n: s[a:a + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (0.006 * SR)) * rng.uniform(0.3, 1)
    return s * 0.8 + thud(45, 0.7) * 0.8
def chime():
    out = np.zeros(int(1.6 * SR))
    for k, f in enumerate((1046.5, 1318.5, 1568.0)):
        n = int(1.2 * SR); t, e = env(n, 4); i = int(k * 0.09 * SR); out[i:i + n] += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * e * 0.25
    return out
def tick():
    n = int(0.03 * SR); return rng.standard_normal(n) * np.exp(-np.arange(n) / (0.003 * SR)) * 0.35
def count():
    out = np.zeros(int(1.0 * SR))
    for k in range(12):
        i = int(0.9 * SR * (1 - (1 - k / 12) ** 2)); s = pop(1200 + 40 * k)[:int(0.05 * SR)] * 0.6; out[i:i + len(s)] += s
    return out
def flip():
    w = whoosh(0.22) * 0.8; c = np.zeros(len(w)); tk = tick() * 2; i = int(0.15 * SR); c[i:i + len(tk)] = tk[:len(c) - i]
    return w + c
def step():
    return thud(110, 0.18) * 0.6
def rocket():
    n = int(3.5 * SR); t = np.arange(n) / SR; x = lp(rng.standard_normal(n + 60), 60)[:n]
    return x * np.minimum(1, t / 0.3) * np.exp(-np.maximum(0, t - 1.2) * 1.2) * 3 + thud(40, 3.5)[:n] * 0.6
def ding():
    out = np.zeros(int(1.8 * SR))
    for k, f in enumerate((1568.0, 2093.0)):
        n = int(1.5 * SR); t, e = env(n, 3); i = int(k * 0.12 * SR); out[i:i + n] += (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t)) * e * 0.3
    return out
def click():
    return pop(1500)[:int(0.06 * SR)] * 1.2
G = {'pop': (lambda: pop(rng.uniform(760, 1000)), 0.45), 'thud': (lambda: thud(rng.uniform(55, 75)), 0.75), 'thud_big': (lambda: thud(50, 0.8), 1.0),
     'whoosh': (whoosh, 0.42), 'whoosh_s': (lambda: whoosh(0.4), 0.25), 'crack': (crack, 0.9), 'chime': (chime, 0.6), 'tick': (tick, 0.25),
     'count': (count, 0.5), 'flip': (flip, 0.4), 'step': (step, 0.6), 'rocket': (rocket, 0.7), 'click': (click, 0.6), 'ding': (ding, 0.7)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.7, -1, 1)
with wave.open(f'{OUT}/sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
