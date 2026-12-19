"""Sound effects for the illustrated sample, made from scratch (noise and sine waves), placed on the film's cues."""
import json, sys, wave
import numpy as np
SR = 48000
cues = json.load(open(sys.argv[1])); dur = cues['dur']; out = sys.argv[2]
rng = np.random.default_rng(3)
y = np.zeros((2, int((dur + 1) * SR)))

def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), y.shape[1] - i)
    if n <= 0 or i < 0: return
    y[0, i:i + n] += sig[:n] * gain * (1 - max(0, pan)); y[1, i:i + n] += sig[:n] * gain * (1 + min(0, pan))

def lowpass(x, k):
    c = np.cumsum(np.insert(x, 0, 0)); return (c[k:] - c[:-k]) / k

def whoosh(d=0.55):
    n = int(d * SR); t = np.arange(n) / SR; x = rng.standard_normal(n + 40)
    sig = np.zeros(n); seg = 400
    for s in range(0, n, seg):
        k = int(40 - 34 * (s / n)); sig[s:s + seg] = lowpass(x, max(2, k))[s:s + seg]
    return sig * np.sin(np.pi * t / d) ** 2 * 1.6

def thud(f=58, d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    body = np.sin(2 * np.pi * (f + 40 * np.exp(-t * 30)) * t) * np.exp(-t * 9)
    hit = lowpass(rng.standard_normal(n + 30), 30)[:n] * np.exp(-t * 40) * 2.5
    return (body + hit) * 0.9

def pop(f=880):
    d = 0.14; n = int(d * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (f + 900 * t / d) * t) * np.exp(-t * 32) * 0.55

def crack(d=0.7):
    n = int(d * SR); t = np.arange(n) / SR; sig = np.zeros(n)
    for _ in range(16):
        at = int(rng.uniform(0, 0.45) * SR); m = int(0.03 * SR)
        if at + m < n: sig[at:at + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (0.006 * SR)) * rng.uniform(0.3, 1)
    return sig * 0.8 + thud(45, 0.7) * 0.8

def chime():
    out = np.zeros(int(1.6 * SR))
    for k, f in enumerate((1046.5, 1318.5, 1568.0)):
        n = int(1.2 * SR); t = np.arange(n) / SR
        s = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 4)
        i = int(k * 0.09 * SR); out[i:i + n] += s * 0.25
    return out

place(pop(700), cues['head'] + 1.1, 0.5)
place(whoosh(), cues['but'] - 0.25, 0.45)
place(whoosh(0.4), cues['swap'] - 0.3, 0.3)
place(thud(52, 0.8), cues['swap'] + 0.05, 1.0)
for k, c in enumerate(cues['cues']):
    place(whoosh(0.4), c - 0.38, 0.25, pan=-0.4 + 0.16 * k)
    place(thud(60 + 6 * k), c + 0.2, 0.75, pan=-0.4 + 0.16 * k)
    place(pop(820 + 60 * k), c + 0.32, 0.45, pan=-0.4 + 0.16 * k)
place(crack(), cues['prod'], 0.9)
place(whoosh(0.6), cues['end'] - 0.2, 0.35)
place(chime(), cues['end'] + 0.25, 0.6)
y = np.clip(y * 0.7, -1, 1)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('sfx', out)
