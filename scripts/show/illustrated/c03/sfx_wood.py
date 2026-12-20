"""Sound effects for the woodblock-print governance film, made from scratch: wood blocks, taiko, a temple bell, thunder, waves,
a scroll unrolling, the press of a seal."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(18)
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
def block(): return add(tone(880, 860, 0.15, 30) * 0.7, tone(2300, 2250, 0.05, 80) * 0.3)
def clack(): return add(block(), np.concatenate([np.zeros(int(0.08 * SR)), block() * 0.8]))
def taiko(): return add(tone(80, 60, 0.9, 4), lp(rng.standard_normal(int(0.4 * SR)), 30) * np.exp(-np.arange(int(0.4 * SR)) / SR * 25) * 2)
def bell():
    n = int(4.0 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f, a, dk in [(110, 1, 0.5), (220.5, 0.6, 0.7), (331, 0.4, 0.9), (592, 0.25, 1.3), (870, 0.12, 2)]: s += np.sin(2 * np.pi * f * t) * a * np.exp(-t * dk)
    return s * 0.4 * np.minimum(1, t / 0.005)
def thunder():
    n = int(3.0 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 120) * 8 * np.exp(-t * 1.2) * np.minimum(1, t / 0.05)
def wave_():
    n = int(2.5 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 25) * 3 * np.sin(np.pi * t / 2.5) ** 2
def unroll():
    n = int(0.9 * SR); x = rng.standard_normal(n); x = x - lp(x, 5)
    return x * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 11 * np.arange(n) / SR))) * np.sin(np.pi * np.arange(n) / n) * 0.6
def scroll(): return add(unroll(), np.concatenate([np.zeros(int(0.9 * SR)), block() * 0.5]))
def seal(): return add(tone(160, 120, 0.25, 15), lp(rng.standard_normal(int(0.1 * SR)), 6) * np.exp(-np.arange(int(0.1 * SR)) / SR * 50) * 2)
def chime():
    out = np.zeros(int(2.0 * SR))
    for k, f in enumerate((1174.7, 1568.0, 1760.0)):
        s = tone(f, f, 1.8, 3) * 0.3; i = int(k * 0.12 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def wings():
    n = int(2.0 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 15) * 2 * (0.5 + 0.5 * np.sin(2 * np.pi * 2.5 * t)) ** 2 * np.sin(np.pi * t / 2)
G = {'block': (block, 0.4), 'clack': (clack, 0.45), 'taiko': (taiko, 0.55), 'bell': (bell, 0.45), 'thunder': (thunder, 0.4), 'wave': (wave_, 0.35),
     'unroll': (unroll, 0.4), 'scroll': (scroll, 0.4), 'seal': (seal, 0.6), 'chime': (chime, 0.3), 'wings': (wings, 0.25)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.8, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
