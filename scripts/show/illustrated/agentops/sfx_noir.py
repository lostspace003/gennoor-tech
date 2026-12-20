"""Noir sound effects for the Agent Ops film, made from scratch: rubber stamps, paper slapped on a desk, typewriter keys,
rain, footsteps, an iris whirr, a lever, wings, a dark sting."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(20)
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
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec) * np.minimum(1, t / 0.002)
def stamp(): return add(tone(120, 70, 0.3, 14), lp(rng.standard_normal(int(0.12 * SR)), 5) * np.exp(-np.arange(int(0.12 * SR)) / SR * 40) * 3)
def slap():
    n = int(0.2 * SR); x = rng.standard_normal(n); x = x - lp(x, 3); return x * np.exp(-np.arange(n) / SR * 30) * 0.9
def keys():
    out = np.zeros(int(1.2 * SR))
    for k in range(10):
        s = add(tone(1500, 1400, 0.03, 120) * 0.3, lp(rng.standard_normal(int(0.03 * SR)), 2) * np.exp(-np.arange(int(0.03 * SR)) / SR * 200)); i = int((k * 0.1 + rng.uniform(0, 0.03)) * SR)
        out[i:i + len(s)] += s[:len(out) - i]
    i = int(1.05 * SR); b = tone(2600, 2600, 0.12, 20) * 0.4; out[i:i + len(b)] += b[:len(out) - i]
    return out
def rain():
    n = int(min(20, dur) * SR); x = lp(rng.standard_normal(n), 3) * 0.5 + lp(rng.standard_normal(n), 40) * 2
    t = np.arange(n) / SR; return x * np.minimum(1, t / 1.5) * np.minimum(1, (n / SR - t) / 2)
def steps():
    out = np.zeros(int(1.8 * SR))
    for k in range(5):
        s = add(tone(140, 90, 0.12, 30), lp(rng.standard_normal(int(0.06 * SR)), 4) * np.exp(-np.arange(int(0.06 * SR)) / SR * 80) * 1.5); i = int(k * 0.36 * SR)
        out[i:i + len(s)] += s[:len(out) - i]
    return out
def iris(): n = int(0.8 * SR); t = np.arange(n) / SR; return lp(rng.standard_normal(n), 10) * np.sin(np.pi * t / 0.8) * 1.5 + tone(220, 110, 0.8, 2) * 0.2
def hit(): return add(tone(65, 50, 1.2, 3) * 0.8, tone(196, 190, 1.0, 4) * 0.2, tone(233, 230, 1.0, 4) * 0.15)
def sting():
    n = int(2.0 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in (220, 233.1, 311.1): s += np.sin(2 * np.pi * f * t) * 0.3
    return s * np.minimum(1, t / 0.05) * np.exp(-t * 1.5)
def lever(): return add(tone(300, 200, 0.2, 15), np.concatenate([np.zeros(int(0.15 * SR)), stamp() * 0.6]))
def wings():
    n = int(2.0 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 12) * 2 * (0.5 + 0.5 * np.sin(2 * np.pi * 4 * t)) ** 2 * np.sin(np.pi * t / 2)
def type_(): return keys()
G = {'stamp': (stamp, 0.6), 'slap': (slap, 0.5), 'type': (type_, 0.4), 'rain': (rain, 0.06), 'steps': (steps, 0.45), 'iris': (iris, 0.3),
     'hit': (hit, 0.4), 'sting': (sting, 0.35), 'lever': (lever, 0.5), 'wings': (wings, 0.3)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.8, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
