"""Chiptune for the Generative AI for Engineers video game film, made from scratch (square and pulse leads, a triangle bass,
noise drums): a quiet night loop, the title theme, a level theme, the boss fight, a victory fanfare, a calm theme, and the end.
python music_px.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(5)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def env(n, a=0.004, rel=0.03, dec=0.0):
    t = np.arange(n) / SR; d = n / SR
    return np.minimum(1, t / a) * np.minimum(1, np.maximum(0, (d - t) / rel)) * (np.exp(-t * dec) if dec else 1)
def pulse(m, d, duty=0.5, dec=0.0, vib=0.0):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m) * (1 + vib * np.sin(2 * np.pi * 6 * t) * np.clip((t - 0.12) / 0.1, 0, 1))
    ph = np.cumsum(f) / SR % 1.0
    return np.where(ph < duty, 1.0, -1.0) * env(n, 0.003, 0.02, dec)
def tri(m, d):
    n = int(d * SR); t = np.arange(n) / SR; ph = (hz(m) * t) % 1.0
    return (4 * np.abs(ph - 0.5) - 1) * env(n, 0.002, 0.02)
def noise(d, dec=30, hi=True):
    n = int(d * SR); x = rng.standard_normal(n)
    x = np.sign(x) * (np.abs(x) > 0.2)     # a crunchy 1-bit noise
    if not hi: x = np.convolve(x, np.ones(6) / 6, 'same')
    return x * env(n, 0.001, 0.01, dec)

BPM = 140; b = 60 / BPM; bar = 4 * b
def section(t0, t1, kind):
    nb = int((t1 - t0) / bar + 0.999)
    for k in range(nb):
        s = t0 + k * bar
        if s >= t1: break
        play_bar(s, k, kind, min(1.0, (t1 - s) / bar))
# chord roots per bar (MIDI) and melodies (8 eighth notes per bar, None = rest)
NIGHT = [45, 45, 41, 43]                     # Am  Am  F  G
TITLE = [48, 45, 41, 43]                     # C  Am  F  G
TMEL = [[72, 76, 79, 76, 81, 79, 76, 72], [72, 74, 76, 72, 69, None, 72, None], [77, 76, 74, 72, 74, 76, 77, 81], [79, None, 79, 81, 79, 77, 76, 74]]
LMEL = [[76, None, 76, 79, None, 76, 74, 72], [69, 72, 74, None, 72, None, 69, None], [77, None, 77, 81, None, 79, 77, 76], [74, 76, 77, 79, None, 74, 79, None]]
BOSS = [45, 45, 46, 44]                      # Am Am Bb G#(dim)
BMEL = [[69, 72, 76, 72, 69, 72, 76, 81], [69, 72, 76, 72, 80, 76, 72, 68], [70, 74, 77, 74, 82, 77, 74, 70], [68, 71, 74, 77, 80, 77, 74, 71]]
CALM = [48, 43, 45, 41]                      # C G Am F
CMEL = [[76, None, 79, None, 84, None, 79, None], [74, None, 79, None, 83, None, 79, None], [72, None, 76, None, 81, None, 76, None], [72, None, 77, None, 81, None, 77, 76]]
def chord(root, minor):
    return [root, root + (3 if minor else 4), root + 7]
def play_bar(s, k, kind, frac):
    e = b / 2
    if kind == 'night':
        r = NIGHT[k % 4]
        for j in range(8):
            if j * e > frac * bar: break
            c = chord(r + 12, r in (45,))
            place(pulse(c[j % 3] + 12, e * 0.9, 0.125, dec=6), s + j * e, 0.05, 0.3)
        place(tri(r - 12, bar * 0.98), s, 0.22)
        return
    if kind in ('title', 'level'):
        r = TITLE[k % 4]; mel = (TMEL if kind == 'title' else LMEL)[k % 4]
        minor = r == 45
        for j, m in enumerate(mel):
            if m is None or j * e > frac * bar: continue
            place(pulse(m, e * 0.95, 0.5, vib=0.004), s + j * e, 0.075, -0.15)
        for j in range(8):          # arpeggio harmony
            if j * e > frac * bar: break
            place(pulse(chord(r + 12, minor)[j % 3], e * 0.8, 0.25, dec=8), s + j * e, 0.04, 0.35)
        for j in range(8):          # bass: octave jumps
            if j * e > frac * bar: break
            place(tri(r - 12 + (12 if j % 2 else 0), e * 0.9), s + j * e, 0.2)
        for j in range(4):
            if j * b > frac * bar: break
            place(noise(0.12, 25, hi=False), s + j * b, 0.12 if j % 2 == 0 else 0.0)
            if j % 2 == 1: place(noise(0.16, 18), s + j * b, 0.07)
            place(noise(0.04, 90), s + j * b + e, 0.035, 0.3)
        return
    if kind == 'boss':
        r = BOSS[k % 4]; mel = BMEL[k % 4]
        for j, m in enumerate(mel):
            if j * e > frac * bar: break
            place(pulse(m, e * 0.9, 0.25), s + j * e, 0.07, -0.15)
        for j in range(16):
            if j * e / 2 > frac * bar: break
            place(tri(r - 12, e / 2 * 0.85), s + j * e / 2, 0.22)
        for j in range(8):
            if j * e > frac * bar: break
            place(noise(0.1, 30, hi=False), s + j * e, 0.11 if j % 2 == 0 else 0.0)
            if j % 4 == 2: place(noise(0.16, 16), s + j * e, 0.08)
        return
    if kind == 'calm':
        r = CALM[k % 4]; mel = CMEL[k % 4]
        for j, m in enumerate(mel):
            if m is None or j * e > frac * bar: continue
            place(pulse(m, e * 1.8, 0.5, dec=3, vib=0.005), s + j * e, 0.06, -0.1)
        place(tri(r - 12, bar * 0.98), s, 0.18)
        for j in range(4):
            if j * b > frac * bar: break
            place(pulse(chord(r + 12, r == 45)[j % 3], b * 0.9, 0.125, dec=5), s + j * b, 0.035, 0.35)
            place(noise(0.03, 120), s + j * b + e, 0.025, 0.3)
        return

lv = M['levels']   # s3..s9 starts
section(0, M['title'], 'night')
section(M['title'], lv[0], 'title')
section(lv[0], M['boss'], 'level')
section(M['boss'], M['clear'] - 0.05, 'boss')
# the fanfare
f0 = M['clear']
for j, (m, d) in enumerate([(72, 0.12), (76, 0.12), (79, 0.12), (84, 0.5), (79, 0.14), (84, 0.9)]):
    at = f0 + sum(x[1] for x in [(72, 0.12), (76, 0.12), (79, 0.12), (84, 0.5), (79, 0.14), (84, 0.9)][:j])
    place(pulse(m, d, 0.5), at, 0.09); place(pulse(m - 12, d, 0.25), at, 0.05, 0.3)
place(tri(36, 1.9), f0, 0.25)
section(f0 + 2.0, M['end'], 'calm')
# the end: a short continue jingle, then a held chord
e0 = M['end']
for j, m in enumerate([72, 76, 79, 84, 88]):
    place(pulse(m, 0.18, 0.5), e0 + j * 0.13, 0.07)
section(e0 + 1.0, T - 2.5, 'night')
for m in [60, 64, 67, 72]:
    place(pulse(m, 3.0, 0.125, dec=0.8), T - 2.6, 0.05)
place(tri(36, 3.0), T - 2.6, 0.2)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
y = np.stack([np.convolve(ch, np.ones(3) / 3, 'same') for ch in y])     # take the edge off the squares
fi = int(0.8 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
