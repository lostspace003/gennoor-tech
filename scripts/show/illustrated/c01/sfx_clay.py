"""Soft, squishy sound effects for the AI Foundations claymation film, made from scratch, on the cues in events.json."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(6)
y = np.zeros((2, int((dur + 3) * SR)))
def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), y.shape[1] - i)
    if n <= 0 or i < 0: return
    pan = max(-0.8, min(0.8, pan)); y[0, i:i + n] += sig[:n] * gain * (1 - max(0, pan)); y[1, i:i + n] += sig[:n] * gain * (1 + min(0, pan))
def lp(x, k): c = np.cumsum(np.insert(x, 0, 0)); return np.concatenate([(c[k:] - c[:-k]) / k, np.zeros(k - 1)])
def tone(f0, f1, d, dec=8):
    n = int(d * SR); t = np.arange(n) / SR; f = f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * dec) * np.minimum(1, t / 0.004)
def add(*a):
    n = max(len(x) for x in a); o = np.zeros(n)
    for x in a: o[:len(x)] += x
    return o
def squish():   # wet clay pressed down: a low thump with a squelchy wobble
    n = int(0.28 * SR); t = np.arange(n) / SR
    return tone(180, 70, 0.28, 12) * 0.8 + lp(rng.standard_normal(n), 30) * np.exp(-t * 20) * 3 * (1 + 0.5 * np.sin(2 * np.pi * 30 * t))
def boing():
    n = int(0.5 * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(220 + 120 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 4)) / SR) * np.exp(-t * 5) * 0.7
def pop(): return tone(500, 1100, 0.09, 30) * 0.7
def tap(): return lp(rng.standard_normal(int(0.07 * SR)), 6) * np.exp(-np.arange(int(0.07 * SR)) / SR * 60) * 2.5 + tone(700, 600, 0.07, 50) * 0.3
def splat():
    n = int(0.35 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 10) * np.exp(-t * 14) * 3 + tone(120, 50, 0.35, 10) * 0.5
def thud(): return tone(110, 45, 0.4, 9) + lp(rng.standard_normal(int(0.4 * SR)), 40) * np.exp(-np.arange(int(0.4 * SR)) / SR * 30) * 3
def chime():
    out = np.zeros(int(1.4 * SR))
    for k, f in enumerate((1046.5, 1318.5, 1568.0)):
        s = tone(f, f, 1.1, 4) * 0.3; i = int(k * 0.08 * SR); out[i:i + len(s)] += s
    return out
def click(): return add(tone(1800, 1600, 0.04, 80) * 0.6, tone(200, 120, 0.1, 30) * 0.5)
def steps():
    out = np.zeros(int(1.4 * SR))
    for k in range(4):
        s = squish() * 0.5; i = int(k * 0.33 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def paper():
    n = int(0.3 * SR); x = rng.standard_normal(n); x = x - lp(x, 4)
    return x * np.exp(-np.arange(n) / SR * 12) * 0.8
def clunk(): return add(tone(300, 200, 0.18, 25) * 0.8, tone(900, 850, 0.08, 60) * 0.4)
def wipe():
    n = int(0.75 * SR); t = np.arange(n) / SR
    return lp(rng.standard_normal(n), 60) * 5 * np.sin(np.pi * t / 0.75) ** 2
G = {'squish': (squish, 0.55), 'boing': (boing, 0.35), 'pop': (pop, 0.35), 'tap': (tap, 0.45), 'splat': (splat, 0.5), 'thud': (thud, 0.6),
     'chime': (chime, 0.4), 'click': (click, 0.6), 'steps': (steps, 0.45), 'paper': (paper, 0.4), 'clunk': (clunk, 0.5), 'wipe': (wipe, 0.4)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.75, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
