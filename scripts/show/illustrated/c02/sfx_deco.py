"""Sound effects for the art deco C-suite film, made from scratch: chess pieces set on wood, a soft brass sting, coins, a shimmer."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(15)
y = np.zeros((2, int((dur + 3) * SR)))
def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), y.shape[1] - i)
    if n <= 0 or i < 0: return
    pan = max(-0.8, min(0.8, pan)); y[0, i:i + n] += sig[:n] * gain * (1 - max(0, pan)); y[1, i:i + n] += sig[:n] * gain * (1 + min(0, pan))
def lp(x, k): c = np.cumsum(np.insert(x, 0, 0)); return np.concatenate([(c[k:] - c[:-k]) / k, np.zeros(k - 1)])
def add(*a):
    n = max(len(x) for x in a); o = np.zeros(n)
    for x in a: o[:len(x)] += x
    return o
def tone(f0, f1, d, dec=8):
    n = int(d * SR); t = np.arange(n) / SR; f = f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec) * np.minimum(1, t / 0.003)
def piece(): return add(tone(520, 500, 0.12, 40) * 0.6, tone(1460, 1400, 0.06, 70) * 0.3, lp(rng.standard_normal(int(0.04 * SR)), 3) * np.exp(-np.arange(int(0.04 * SR)) / SR * 120) * 1.5)
def clatter():
    out = np.zeros(int(1.2 * SR))
    for k in range(9):
        p = piece() * rng.uniform(0.4, 1); i = int(rng.uniform(0, 0.9) * SR); out[i:i + len(p)] += p[:len(out) - i]
    return out
def shimmer():
    n = int(1.2 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in (2093, 2637, 3136, 3951): s += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t * 4) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t))
    return s * 0.15 * np.minimum(1, t / 0.05)
def brass():
    n = int(1.4 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m, dl in [(63, 0), (67, 0.02), (70, 0.04), (75, 0.06)]:
        f = 440 * 2 ** ((m - 69) / 12); ph = 2 * np.pi * f * np.maximum(0, t - dl)
        s += sum(np.sin(k * ph) * 0.85 ** k for k in range(1, 8)) * np.minimum(1, np.maximum(0, t - dl) / 0.06)
    return s * np.exp(-t * 1.6) * 0.12
def coins():
    out = np.zeros(int(0.9 * SR))
    for j in range(10):
        f = rng.uniform(3000, 5200); s = tone(f, f, 0.12, 40) * 0.25; i = int(rng.uniform(0, 0.7) * SR); out[i:i + len(s)] += s
    return out
def step(): return add(tone(180, 140, 0.3, 10), lp(rng.standard_normal(int(0.2 * SR)), 20) * np.exp(-np.arange(int(0.2 * SR)) / SR * 25) * 2)
def low(): return tone(80, 60, 1.4, 2) * 0.8
def line(): return tone(900, 1800, 0.6, 2) * 0.2
def paper():
    n = int(0.35 * SR); x = rng.standard_normal(n); x = x - lp(x, 4); return x * np.exp(-np.arange(n) / SR * 10) * 0.7
def tick(): return tone(2200, 2100, 0.04, 90) * 0.5
def click(): return add(tone(1800, 1600, 0.04, 80) * 0.6, tone(200, 120, 0.1, 30) * 0.5)
def fan():
    n = int(0.6 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 20) * 3 * np.sin(np.pi * t / 0.6) ** 2 + shimmer()[:n] * 0.5
G = {'piece': (piece, 0.6), 'clatter': (clatter, 0.4), 'shimmer': (shimmer, 0.35), 'brass': (brass, 0.5), 'coins': (coins, 0.5), 'step': (step, 0.45),
     'low': (low, 0.4), 'line': (line, 0.3), 'paper': (paper, 0.4), 'tick': (tick, 0.35), 'click': (click, 0.5), 'fan': (fan, 0.35)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.8, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
