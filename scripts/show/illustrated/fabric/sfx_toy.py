"""Toy-world sound effects for the Fabric film, made from scratch, on the cues in events.json: wooden toys set down, little dings,
a race, a train, water."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(12)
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
def plonk(f=420):   # a wooden toy set down on the board, with a small second bounce
    a = add(tone(f, f * 0.9, 0.18, 22), tone(f * 2.7, f * 2.6, 0.08, 50) * 0.4, lp(rng.standard_normal(int(0.05 * SR)), 4) * np.exp(-np.arange(int(0.05 * SR)) / SR * 80))
    b = np.zeros(int(0.12 * SR)); return add(a, np.concatenate([b, a * 0.35]))
def swoosh():
    n = int(0.8 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 30) * 4 * np.sin(np.pi * t / 0.8) ** 2
def swish():
    n = int(0.4 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 12) * 2.5 * np.sin(np.pi * t / 0.4) ** 2
def ding(): return add(tone(1568, 1568, 0.8, 5) * 0.5, tone(2349, 2349, 0.5, 8) * 0.25)
def pop(): return tone(600, 1200, 0.08, 30) * 0.7
def tick(): return tone(2000, 1900, 0.04, 90) * 0.5
def thud(): return add(tone(90, 50, 0.4, 9), lp(rng.standard_normal(int(0.3 * SR)), 50) * np.exp(-np.arange(int(0.3 * SR)) / SR * 25) * 3)
def whirr():
    n = int(0.9 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(300 + 500 * t) / SR) * np.sin(np.pi * t / 0.9) * 0.3 + lp(rng.standard_normal(n), 8) * np.sin(np.pi * t / 0.9) * 0.6
def clink(): return add(tone(2637, 2637, 0.6, 6) * 0.4, tone(3520, 3520, 0.4, 9) * 0.25, plonk(500) * 0.5)
def race():
    n = int(3.0 * SR); t = np.arange(n) / SR
    f = 90 + 140 * np.minimum(1, t / 2.0)
    s = np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.35 + np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f * 1.07) / SR)) * 0.3
    return s * np.minimum(1, t / 0.2) * np.minimum(1, (3.0 - t) / 0.6)
def train():
    n = int(5.0 * SR); t = np.arange(n) / SR; out = np.zeros(n)
    for c in np.arange(0.2, 4.8, 0.32):
        i = int(c * SR); m = int(0.05 * SR); out[i:i + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (0.008 * SR)) * 0.5
    out += lp(rng.standard_normal(n), 40) * 2
    return out * np.minimum(1, t / 0.8) * np.minimum(1, (5.0 - t) / 1.2)
def water():
    n = int(1.6 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 6) * (0.5 + 0.5 * np.sin(2 * np.pi * 3 * t) ** 2) * np.sin(np.pi * t / 1.6) * 0.8
def bell():
    out = np.zeros(int(2.4 * SR))
    for k in range(10):
        s = add(tone(1320, 1320, 0.25, 12) * 0.5, tone(1980, 1980, 0.2, 20) * 0.2); i = int(k * 0.11 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def click(): return add(tone(1800, 1600, 0.04, 80) * 0.6, tone(200, 120, 0.1, 30) * 0.5)
def zip_():
    n = int(2.2 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(400 + 900 * t / 2.2) / SR) * 0.25 * np.minimum(1, t / 0.1) * np.minimum(1, (2.2 - t) / 0.2)
G = {'plonk': (plonk, 0.45), 'plonk_big': (lambda: plonk(260), 0.6), 'swoosh': (swoosh, 0.3), 'swish': (swish, 0.25), 'ding': (ding, 0.3), 'pop': (pop, 0.3),
     'tick': (tick, 0.35), 'thud': (thud, 0.5), 'whirr': (whirr, 0.3), 'clink': (clink, 0.35), 'race': (race, 0.3), 'train': (train, 0.4),
     'water': (water, 0.3), 'bell': (bell, 0.3), 'click': (click, 0.5), 'zip': (zip_, 0.25)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.8, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
