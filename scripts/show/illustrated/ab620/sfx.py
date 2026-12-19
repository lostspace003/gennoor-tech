"""Sound effects for the AB-620 film, made from scratch, on the cues film.py wrote (events.json)."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(3)
y = np.zeros((2, int((dur + 3) * SR)))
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
def chime():
    out = np.zeros(int(1.6 * SR))
    for k, f in enumerate((1046.5, 1318.5, 1568.0)):
        n = int(1.2 * SR); t, e = env(n, 4); i = int(k * 0.09 * SR); out[i:i + n] += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * e * 0.25
    return out
def tick():
    n = int(0.05 * SR); t, e = env(n, 60); return (np.sin(2 * np.pi * 2200 * t) * e * 0.4 + rng.standard_normal(n) * np.exp(-t * 300) * 0.3)
def flip():
    w = whoosh(0.22) * 0.8; c = np.zeros(len(w)); tk = tick() * 2; i = int(0.15 * SR); c[i:i + len(tk)] = tk[:len(c) - i]; return w + c
def whistle():
    n = int(1.3 * SR); t = np.arange(n) / SR; a = np.minimum(1, t / 0.08) * np.minimum(1, (1.3 - t) / 0.3)
    s = sum(np.sin(2 * np.pi * f * t * (1 + 0.003 * np.sin(2 * np.pi * 5 * t))) for f in (523.3, 659.3, 784.0)) / 3
    return (s + lp(rng.standard_normal(n + 6), 6)[:n] * 0.15) * a * 0.6
def chug(d=2.6, rate=3.0):
    out = np.zeros(int(d * SR)); k = 0; tt = 0.0
    while tt < d - 0.2:
        n = int(0.16 * SR); t, e = env(n, 22); s = lp(rng.standard_normal(n + 20), 20)[:n] * e * 2.2
        i = int(tt * SR); out[i:i + n] += s * (0.6 + 0.4 * (k % 2)); k += 1; tt += 1 / (rate * (1 + tt * 0.5))
    return out * np.minimum(1, np.arange(len(out)) / SR / 0.2)
def train_pass():
    n = int(1.8 * SR); t = np.arange(n) / SR; x = lp(rng.standard_normal(n + 50), 50)[:n]
    clack = np.zeros(n)
    for c in np.arange(0.2, 1.6, 0.13):
        m = int(0.04 * SR); i = int(c * SR); clack[i:i + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (0.006 * SR))
    return (x * 2.5 + clack * 0.6) * np.sin(np.pi * t / 1.8) ** 2
def steam():
    n = int(0.9 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); x = x - np.concatenate([[0], x[:-1]])
    return x * np.minimum(1, t / 0.05) * np.exp(-t * 3) * 0.35
def plug():
    return thud(160, 0.12) * 0.5 + np.pad(tick(), (0, int(0.07 * SR)))[:int(0.12 * SR)]
def punch():
    return thud(200, 0.15) * 0.6 + np.pad(pop(1400)[:int(0.06 * SR)], (0, int(0.09 * SR)))
G = {'pop': (lambda: pop(rng.uniform(760, 1000)), 0.42), 'thud': (lambda: thud(rng.uniform(55, 75)), 0.7), 'thud_big': (lambda: thud(50, 0.8), 1.0),
     'whoosh': (whoosh, 0.4), 'whoosh_s': (lambda: whoosh(0.4), 0.24), 'chime': (chime, 0.55), 'tick': (tick, 0.5), 'flip': (flip, 0.4),
     'whistle': (whistle, 0.35), 'chug': (chug, 0.45), 'train_pass': (train_pass, 0.5), 'steam': (steam, 0.6), 'plug': (plug, 0.7), 'punch': (punch, 0.8)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.7, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
