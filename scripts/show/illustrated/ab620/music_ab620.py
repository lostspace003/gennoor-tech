"""A light cool-jazz bed for the AB-620 train-line film, made from scratch: vibraphone chords, a soft walking bass,
brushes on a snare and a ride. Nothing sampled. python music_ab620.py <seconds> <out.wav>"""
import sys, wave
import numpy as np
SR = 48000
T = float(sys.argv[1]); OUT = sys.argv[2]
rng = np.random.default_rng(7)
BPM = 100; beat = 60 / BPM
N = int((T + 4) * SR)
L = np.zeros(N); R = np.zeros(N)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def vib(m, d=2.6):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    trem = 1 + 0.18 * np.sin(2 * np.pi * 5.2 * t)
    s = (np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*4*f*t)*np.exp(-t*9) + 0.08*np.sin(2*np.pi*10*f*t)*np.exp(-t*20))
    return s * np.exp(-t * 1.5) * np.minimum(1, t / 0.004) * trem
def bass(m, d):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.35*np.sin(4*np.pi*f*t) + 0.1*np.sin(6*np.pi*f*t)
    return s * np.exp(-t * 3.2) * np.minimum(1, t / 0.008) * np.minimum(1, (d - t) / 0.03).clip(0)
def lp(x, k): c = np.cumsum(np.insert(x, 0, 0)); return (c[k:] - c[:-k]) / k
def brush(d=0.22):
    n = int(d * SR); x = rng.standard_normal(n + 8); x = x[8:] - lp(x, 9)[:n]
    t = np.arange(n) / SR; return x * np.exp(-t * 18) * 0.5
def ride():
    n = int(0.6 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n + 3); x = x[3:] - x[:-3]
    return x * np.exp(-t * 9) * 0.25
# ii-V-I-VI in F, then IV, iv... 8-bar loop (Gm7 C7 Fmaj7 D7 | Gm7 C7 Am7 D7)
CH = [[55,58,62,65],[55,58,60,64],[57,60,64,65],[54,57,60,62],[55,58,62,65],[55,58,60,64],[57,60,64,67],[54,57,60,62]]
ROOT = [43,48,41,50,43,48,45,50]
WALK = [[43,46,50,49],[48,45,43,42],[41,45,48,52],[50,49,47,45],[43,46,50,49],[48,45,43,44],[45,48,52,51],[50,48,47,44]]
bar = 4 * beat; nb = int(T / bar)
for b in range(nb):
    t0 = b * bar; k = b % 8
    intro = b < 2
    # vibes: chord on 1 (soft) and an off-beat stab on the "and" of 2
    for m in CH[k]: place(vib(m + 12), t0 + 0.01 * rng.random(), 0.05, rng.uniform(-0.3, 0.3))
    if not intro:
        for m in CH[k][1:]: place(vib(m + 12, 1.2), t0 + 1.66 * beat, 0.03, 0.2)
        if b % 2 == 1:   # a little melody answer
            mel = [CH[k][3] + 12, CH[k][2] + 12, CH[k][3] + 14]
            for j, m in enumerate(mel): place(vib(m, 1.4), t0 + (2.66 + j * 0.34) * beat, 0.035, -0.35)
    # walking bass
    for j, m in enumerate(WALK[k] if not intro else [ROOT[k]] * 2):
        if intro: place(bass(m, 2 * beat * 0.9), t0 + j * 2 * beat, 0.32)
        else: place(bass(m, beat * 0.92), t0 + j * beat, 0.32)
    # brushes on 2 and 4, swung ride
    if not intro:
        for j in range(4):
            place(ride(), t0 + j * beat, 0.07, 0.45)
            if j % 2 == 1: place(ride(), t0 + (j + 0.66) * beat, 0.05, 0.45); place(brush(), t0 + j * beat, 0.1, -0.2)
# home chord and a bell at the end
te = nb * bar
for m in [53, 57, 60, 64, 69]: place(vib(m + 12, 4.0), te, 0.06)
place(bass(41, 3.0), te, 0.35)
for j, m in enumerate([77, 81, 84, 89]): place(vib(m, 3.0), te + 0.5 + j * 0.18, 0.04)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
# fade in, fade out at the very end
fi = int(1.5 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
# small room
d = int(0.031 * SR); wet = np.zeros_like(y); wet[:, d:] = y[:, :-d] * 0.25; y = y + wet[::-1]
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('bars', nb, 'music', round(y.shape[1] / SR, 1))
