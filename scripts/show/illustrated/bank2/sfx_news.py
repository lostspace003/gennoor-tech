"""Sound effects for the news-report version of the Bank Watch film, made from scratch: page turns, small bells and chimes, a temple-free gong (a plain bronze
gong), coins, cart wheels, wings, brass gears, keys, a chain, a scroll unrolling, a signal fire, a hand bell.
Everything sits well under the voice; long sounds (night air, wheels, fire) are very quiet."""
import json, wave
import numpy as np
SR = 48000
dur = json.load(open('timing.json'))['duration']
E = sorted(set(tuple(e) for e in json.load(open('events.json'))))
rng = np.random.default_rng(31)
y = np.zeros((2, int((dur + 3) * SR)))
def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), y.shape[1] - i)
    if n <= 0 or i < 0: return
    pan = max(-0.8, min(0.8, pan)); y[0, i:i + n] += sig[:n] * gain * (1 - max(0, pan)); y[1, i:i + n] += sig[:n] * gain * (1 + min(0, pan))
def lp(x, k): c = np.cumsum(np.insert(x, 0, 0)); return np.concatenate([(c[k:] - c[:-k]) / k, np.zeros(k - 1)])
def env(n, a, dec): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t * dec)
def tone(f, d, dec, a=0.002, parts=((1, 1),)):
    n = int(d * SR); t = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * m * t) * g for m, g in parts) * env(n, a, dec)
def noise(d, k=1): return lp(rng.standard_normal(int(d * SR)), k)
def turn():
    n = int(0.9 * SR); t = np.arange(n) / SR
    x = noise(0.9, 2) - noise(0.9, 30); return x * np.sin(np.pi * t / 0.9) ** 2 * 1.2
def chime(): return tone(1318, 2.2, 2.2, parts=((1, 1), (2.76, 0.35), (5.4, 0.12)))
def ding(): return tone(1760, 1.4, 3.5, parts=((1, 1), (2.76, 0.3)))
def gong():
    n = int(3.5 * SR); t = np.arange(n) / SR; f = 110 * (1 + 0.02 * np.exp(-t * 3))
    s = sum(np.sin(2 * np.pi * np.cumsum(f * m) / SR) * g for m, g in [(1, 1), (1.47, 0.5), (2.09, 0.35), (2.56, 0.25), (3.2, 0.15)])
    return s * env(n, 0.01, 1.1) * 0.8
def coins():
    out = np.zeros(int(2.2 * SR))
    for k in range(40):
        s = tone(rng.uniform(3000, 6000), 0.15, 30, parts=((1, 1), (1.5, 0.4))) * rng.uniform(0.3, 1)
        i = int(rng.uniform(0, 2.0) * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def wheels():
    n = int(min(12, dur) * SR); t = np.arange(n) / SR
    x = noise(n / SR, 60) * 3 * (0.6 + 0.4 * np.sin(2 * np.pi * 1.6 * t) ** 2)
    return x * np.minimum(1, t / 2) * np.minimum(1, (n / SR - t) / 3)
def night():
    n = int(min(14, dur) * SR); t = np.arange(n) / SR; x = noise(n / SR, 80) * 2
    for k in range(10):   # a few far crickets
        i = int(rng.uniform(1, n / SR - 1) * SR); c = tone(4200, 0.25, 4) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 30 * np.arange(int(0.25 * SR)) / SR)))
        x[i:i + len(c)] += c[:n - i] * 0.15
    return x * np.minimum(1, t / 3) * np.minimum(1, (n / SR - t) / 3)
def thud():
    o = tone(70, 0.5, 9, 0.004); c = noise(0.08, 6) * env(int(0.08 * SR), 0.001, 50); o[:len(c)] += c; return o
def shimmer():
    out = np.zeros(int(1.6 * SR))
    for k, f in enumerate([1568, 1760, 2093, 2349, 2637, 3136]):
        s = tone(f, 1.0, 4); i = int(k * 0.08 * SR); out[i:i + len(s)] += s[:len(out) - i] * 0.5
    return out
def swish(): n = int(0.7 * SR); t = np.arange(n) / SR; return (noise(0.7, 3) - noise(0.7, 25)) * np.sin(np.pi * t / 0.7) ** 3
def scatter():
    out = np.zeros(int(3.4 * SR))
    for k in range(90):
        s = tone(rng.uniform(2500, 5500), 0.08, 40) * rng.uniform(0.2, 0.7); i = int((k / 90) ** 0.7 * 3.2 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def drone():
    n = int(2.4 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 147 * t) + np.sin(2 * np.pi * 155.6 * t)) * 0.4 * np.sin(np.pi * t / 2.4)
def gears():
    out = np.zeros(int(0.9 * SR))
    for k in range(9):
        s = tone(rng.uniform(1800, 2600), 0.04, 90); c = noise(0.02, 1) * env(int(0.02 * SR), 0.0005, 200) * 0.6; s[:len(c)] += c; i = int(k * 0.09 * SR)
        out[i:i + len(s)] += s[:len(out) - i]
    return out
def flag(): n = int(0.6 * SR); t = np.arange(n) / SR; return (noise(0.6, 4) - noise(0.6, 20)) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * np.exp(-t * 4)
def keys():
    out = np.zeros(int(1.2 * SR))
    for k in range(14):
        s = tone(rng.uniform(2800, 4800), 0.2, 20, parts=((1, 1), (2.3, 0.4))) * rng.uniform(0.3, 0.8); i = int(rng.uniform(0, 1.0) * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def wings():
    n = int(2.0 * SR); t = np.arange(n) / SR
    return noise(2.0, 12) * 2 * (0.5 + 0.5 * np.sin(2 * np.pi * 5 * t)) ** 2 * np.sin(np.pi * t / 2)
def chain():
    out = np.zeros(int(1.0 * SR))
    for k in range(10):
        s = tone(rng.uniform(1200, 2200), 0.12, 25, parts=((1, 1), (1.7, 0.5))); c = noise(0.03, 2) * env(int(0.03 * SR), 0.0005, 100); s[:len(c)] += c; i = int(k * 0.07 * SR)
        out[i:i + len(s)] += s[:len(out) - i]
    i = int(0.75 * SR); s = thud(); out[i:i + len(s)] += s[:len(out) - i]
    return out
def scroll(): n = int(0.8 * SR); t = np.arange(n) / SR; return (noise(0.8, 2) - noise(0.8, 12)) * np.sin(np.pi * t / 0.8) * 0.8
def fire():
    n = int(4.0 * SR); t = np.arange(n) / SR; x = noise(4.0, 30) * 2
    for k in range(40):
        i = int(rng.uniform(0, 3.9) * SR); c = noise(0.01, 1) * env(int(0.01 * SR), 0.0002, 300); x[i:i + len(c)] += c * 0.8
    return x * np.minimum(1, t / 0.4) * np.minimum(1, (4 - t) / 1.5)
def bell():
    out = np.zeros(int(1.6 * SR))
    for k in range(4):
        s = tone(2200, 0.6, 6, parts=((1, 1), (2.4, 0.4))); i = int(k * 0.16 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def whoosh():
    n = int(0.8 * SR); t = np.arange(n) / SR; return (noise(0.8, 2) - noise(0.8, 18)) * np.sin(np.pi * t / 0.8) ** 2 * 1.4
def blip(): return tone(1046, 0.25, 14, parts=((1, 1), (2, 0.3)))
def hit():
    o = tone(55, 1.2, 3, 0.003) * 0.9; c = noise(0.12, 2) * env(int(0.12 * SR), 0.001, 30) * 0.6; o[:len(c)] += c; return o
def sting():
    out = np.zeros(int(2.5 * SR))
    for i, f in enumerate([220, 277.2, 329.6, 440]):
        s = tone(f, 2.0, 1.6); k = int(i * 0.09 * SR); out[k:k + len(s)] += s[:len(out) - k] * 0.4
    h = hit(); out[:len(h)] += h[:len(out)] * 0.8; return out
def paper(): n = int(0.6 * SR); t = np.arange(n) / SR; return (noise(0.6, 1) - noise(0.6, 6)) * np.exp(-t * 5)
def alarm():
    n = int(1.4 * SR); t = np.arange(n) / SR; f = 880 + 220 * np.sign(np.sin(2 * np.pi * 3 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / 0.02) * np.minimum(1, (1.4 - t) / 0.2) * 0.5
def keyring(): return keys()
def pulses():
    out = np.zeros(int(3.5 * SR))
    for k in range(8):
        s = tone(1568 + 200 * (k % 3), 0.2, 12); i = int(k * 0.4 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def vault(): return chain()
def ticks():
    out = np.zeros(int(2.0 * SR))
    for k in range(6):
        s = tone(1318, 0.2, 15); i = int((0.4 + 0.25 * k) * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
def ring():
    out = np.zeros(int(1.6 * SR))
    for k in range(6):
        s = tone(1400 + 300 * (k % 2), 0.12, 8); i = int(k * 0.1 * SR); out[i:i + len(s)] += s[:len(out) - i]
    return out
G = {'whoosh': (whoosh, 0.2), 'blip': (blip, 0.07), 'hit': (hit, 0.2), 'sting': (sting, 0.14), 'paper': (paper, 0.1), 'keys': (keys, 0.08),
     'alarm': (alarm, 0.06), 'scatter': (scatter, 0.07), 'ding': (ding, 0.07), 'drone': (drone, 0.06), 'shimmer': (shimmer, 0.06), 'flag': (flag, 0.12),
     'keyring': (keyring, 0.1), 'pulses': (pulses, 0.05), 'vault': (vault, 0.12), 'ticks': (ticks, 0.06), 'ring': (ring, 0.06)}
for t, k, p in E:
    f, g = G[k]
    if t < 8.0: g *= 0.6     # the opening lines stay clear
    place(f(), t, g, p)
y = np.clip(y * 0.8, -1, 1)
with wave.open('sfx.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print(len(E), 'effects')
