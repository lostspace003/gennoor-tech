"""Sound effects for the AI-500 paper-theatre film, made from scratch, on the cues film.py wrote (events.json)."""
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
def whoosh(d=0.55, dark=40):
    n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n + dark + 2); s = np.zeros(n)
    for i in range(0, n, 400): m = len(s[i:i + 400]); s[i:i + m] = lp(x, max(2, int(dark - (dark - 6) * i / n)))[i:i + m]
    return s * np.sin(np.pi * t / d) ** 2 * 1.6
def curtain():   # heavy velvet sliding: a dark, slow rush with a little rustle
    n = int(0.9 * SR); t = np.arange(n) / SR
    rush = lp(rng.standard_normal(n + 80), 80)[:n] * 5
    rustle = (rng.standard_normal(n) - lp(rng.standard_normal(n + 6), 6)[:n]) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * 0.08
    return (rush + rustle) * np.sin(np.pi * t / 0.9) ** 1.5
def paper():     # a card set down: a crisp short rustle
    n = int(0.18 * SR); t, e = env(n, 26); x = rng.standard_normal(n); x = x - lp(np.concatenate([x, np.zeros(4)]), 4)[:n]
    return x * e * 0.6
def fold():      # a pop-up folding up from the floor: two paper snaps
    a = paper(); b = paper() * 0.7; out = np.zeros(int(0.3 * SR)); out[:len(a)] += a; i = int(0.11 * SR); out[i:i + len(b)] += b[:len(out) - i]; return out
def thud(f=58, d=0.5):
    n = int(d * SR); t, e = env(n, 9)
    return (np.sin(2 * np.pi * (f + 40 * np.exp(-t * 30)) * t) * e + lp(rng.standard_normal(n + 30), 30)[:n] * np.exp(-t * 40) * 2.5) * 0.9
def pop(f=880):
    n = int(0.14 * SR); t, e = env(n, 32); return np.sin(2 * np.pi * (f + 900 * t / 0.14) * t) * e * 0.55
def chime():
    out = np.zeros(int(1.6 * SR))
    for k, f in enumerate((1174.7, 1480.0, 1760.0)):
        n = int(1.2 * SR); t, e = env(n, 4); i = int(k * 0.09 * SR); out[i:i + n] += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * e * 0.25
    return out
def pluck(f=None):
    f = f or rng.choice([587.3, 659.3, 740.0, 880.0]); n = int(0.5 * SR); t, e = env(n, 9)
    return (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-t * 14)) * e * 0.5
def tick():
    n = int(0.05 * SR); t, e = env(n, 60); return (np.sin(2 * np.pi * 2200 * t) * e * 0.4 + rng.standard_normal(n) * np.exp(-t * 300) * 0.3)
def flip(): w = whoosh(0.22) * 0.8; c = np.zeros(len(w)); tk = paper() * 1.5; i = int(0.12 * SR); c[i:i + len(tk)] = tk[:len(c) - i]; return w + c
def topple():
    out = np.zeros(int(1.1 * SR))
    for j in range(7):
        p = paper() * (0.5 + 0.5 * rng.random()); i = int((0.05 + j * 0.12 + rng.uniform(0, 0.05)) * SR); out[i:i + len(p)] += p[:len(out) - i]
    th = thud(70, 0.4) * 0.5; i = int(0.75 * SR); out[i:i + len(th)] += th[:len(out) - i]; return out
def roll():
    n = int(1.4 * SR); t = np.arange(n) / SR; x = lp(rng.standard_normal(n + 60), 60)[:n] * 3
    clack = np.zeros(n)
    for c in np.arange(0.1, 1.3, 0.16):
        m = int(0.03 * SR); i = int(c * SR); clack[i:i + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (0.005 * SR)) * 0.4
    return (x + clack) * np.sin(np.pi * t / 1.4) ** 2
def beep():
    n = int(0.22 * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * 1320 * t) * np.minimum(1, t / 0.005) * np.minimum(1, (0.22 - t) / 0.03) * 0.35
def coins():
    out = np.zeros(int(0.8 * SR))
    for j in range(9):
        f = rng.uniform(3000, 5200); n = int(0.12 * SR); t, e = env(n, 40); i = int(rng.uniform(0, 0.6) * SR)
        out[i:i + n] += np.sin(2 * np.pi * f * t) * e * 0.25
    return out
def stamp(): return thud(110, 0.25) * 0.8 + np.pad(paper(), (0, int(0.07 * SR)))[:int(0.25 * SR)] * 0.6
def alarm():
    n = int(0.36 * SR); t = np.arange(n) / SR; s = np.sign(np.sin(2 * np.pi * 660 * t)) * 0.12 + np.sin(2 * np.pi * 660 * t) * 0.2
    return lp(np.concatenate([s, np.zeros(8)]), 8)[:n] * np.minimum(1, t / 0.01) * np.minimum(1, (0.36 - t) / 0.05)
def click(): return thud(220, 0.12) * 0.5 + np.pad(tick(), (0, int(0.07 * SR)))[:int(0.12 * SR)]
def card():
    w = whoosh(0.45) * 0.8; p = paper() * 1.3; i = int(0.3 * SR); w[i:i + len(p)] += p[:len(w) - i]; return w
G = {'curtain': (curtain, 0.55), 'paper': (paper, 0.5), 'fold': (fold, 0.55), 'swish': (lambda: whoosh(0.4), 0.25), 'flip': (flip, 0.4),
     'pop': (lambda: pop(rng.uniform(760, 1000)), 0.4), 'thud': (lambda: thud(rng.uniform(55, 75)), 0.7), 'thud_big': (lambda: thud(48, 0.9), 0.95),
     'chime': (chime, 0.5), 'pluck': (pluck, 0.45), 'topple': (topple, 0.6), 'roll': (roll, 0.5), 'beep': (beep, 0.6), 'coins': (coins, 0.6),
     'stamp': (stamp, 0.8), 'alarm': (alarm, 0.45), 'click': (click, 0.7), 'card': (card, 0.5)}
for t, k, p in E:
    f, g = G[k]; place(f(), t, g, p)
y = np.clip(y * 0.7, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
