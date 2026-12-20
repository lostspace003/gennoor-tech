"""8-bit sound effects for the Generative AI for Engineers film, made from scratch, on the cues film.py wrote (events.json)."""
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
def sq(f0, f1, d, duty=0.5, dec=0.0):
    n = int(d * SR); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / d) if f1 != f0 else np.full(n, f0)
    ph = np.cumsum(f) / SR % 1
    s = np.where(ph < duty, 1.0, -1.0) * np.minimum(1, t / 0.002) * np.minimum(1, (d - t) / 0.01)
    return s * (np.exp(-t * dec) if dec else 1)
def seq(notes, d, duty=0.5):
    return np.concatenate([sq(f, f, d, duty) for f in notes])
def nz(d, dec=20, lo=1):
    n = int(d * SR); x = np.sign(rng.standard_normal(n))
    if lo > 1: x = np.convolve(x, np.ones(lo) / lo, 'same')
    return x * np.exp(-np.arange(n) / SR * dec)
G = {
 'blip': (lambda: sq(880, 880, 0.05, 0.25), 0.18), 'text': (lambda: seq([660, 0.001, 660], 0.04), 0.1),
 'select': (lambda: seq([988, 1319], 0.06), 0.2), 'tick': (lambda: sq(1568, 1568, 0.04, 0.25), 0.15),
 'coin': (lambda: np.concatenate([sq(988, 988, 0.07), sq(1319, 1319, 0.28, dec=8)]), 0.22),
 'jump': (lambda: sq(300, 900, 0.18, 0.25), 0.2), 'powerup': (lambda: seq([523, 659, 784, 1047, 784, 1047, 1319], 0.05), 0.2),
 'level': (lambda: seq([392, 523, 659, 784], 0.07, 0.25), 0.2), 'fanfare': (lambda: seq([523, 523, 523, 659, 784, 784, 1047], 0.08), 0.22),
 'clear': (lambda: seq([784, 988, 1175, 1568], 0.1), 0.2), 'beep': (lambda: sq(1760, 1760, 0.18, 0.5), 0.14),
 'thump': (lambda: sq(140, 50, 0.25, 0.5, 8) * 0.8 + nz(0.25, 25, 8) * 0.5, 0.5), 'drop': (lambda: sq(500, 160, 0.12, 0.5) * 0.6, 0.2),
 'whoosh': (lambda: nz(0.35, 6, 12) * np.sin(np.pi * np.arange(int(0.35 * SR)) / (0.35 * SR)), 0.3),
 'warp': (lambda: sq(200, 1600, 0.35, 0.125) * 0.7, 0.14), 'ghost': (lambda: sq(500, 300, 0.5, 0.5) * (1 + 0.5 * np.sin(np.arange(int(0.5 * SR)) / SR * 2 * np.pi * 12)) / 1.5, 0.12),
 'scan': (lambda: np.concatenate([sq(1200, 1500, 0.08, 0.25)] * 5), 0.1), 'buzz': (lambda: sq(110, 100, 0.4, 0.5) * 0.8, 0.22),
 'boom': (lambda: nz(0.7, 5, 4), 0.35), 'rise': (lambda: sq(200, 700, 0.4, 0.25), 0.15), 'clank': (lambda: nz(0.12, 30) * 0.7 + sq(1800, 1700, 0.12, 0.5, 20) * 0.4, 0.3),
 'step': (lambda: sq(660, 660, 0.05, 0.5), 0.15), 'split': (lambda: seq([392, 523, 784], 0.06), 0.2), 'stamp': (lambda: nz(0.15, 30, 3) + sq(220, 110, 0.15, 0.5), 0.35),
 'flip': (lambda: nz(0.06, 60), 0.12), 'roar': (lambda: nz(0.9, 3, 10) * 1.5 + sq(90, 60, 0.9, 0.5) * 0.4, 0.35),
 'fire': (lambda: nz(1.2, 1.5, 3) * np.sin(np.pi * np.arange(int(1.2 * SR)) / (1.2 * SR)), 0.18), 'shield': (lambda: seq([1047, 1319, 1568], 0.05), 0.2),
 'count': (lambda: np.concatenate([sq(1200 + 60 * i, 1200 + 60 * i, 0.03, 0.25) for i in range(10)]), 0.12),
 'chest': (lambda: np.concatenate([sq(392, 392, 0.1), sq(523, 523, 0.1), sq(659, 659, 0.1), sq(1047, 1047, 0.4, dec=4)]), 0.2),
}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.stack([np.convolve(ch, np.ones(3) / 3, 'same') for ch in y])
y = np.clip(y * 0.8, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
