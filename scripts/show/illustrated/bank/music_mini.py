"""Music for the Bank Watch film, made from scratch: a tanpura drone throughout, soft low tabla strokes, and santoor phrases.
The news half is dark (notes of raga Bhairav, sparse); from the agents onwards it brightens (raga Bhupali) with a gentle tabla cycle;
the alarm quickens it; the end resolves. python music_mini.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(23)
SA = 50  # D
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def tanpura(m, d=3.2):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = sum(np.sin(2*np.pi*f*k*t + k) * (0.75 ** k) * (1 + 0.35*np.sin(2*np.pi*(0.6+0.13*k)*t)) for k in range(1, 14))
    return s * np.exp(-t * 0.7) * np.minimum(1, t / 0.02) * 0.25
def santoor(m, d=1.2):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.5*np.sin(2*np.pi*f*1.003*t) + 0.25*np.sin(2*np.pi*2*f*t)*np.exp(-t*6) + 0.1*np.sin(2*np.pi*3.01*f*t)*np.exp(-t*10)
    return s * np.exp(-t * 2.6) * np.minimum(1, t / 0.002)
def dha(d=0.6):
    n = int(d * SR); t = np.arange(n) / SR; f = 95 * np.exp(-t * 2.5) + 55
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t * 6) + rng.standard_normal(n) * np.exp(-t * 60) * 0.15
def na(d=0.4):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2*np.pi*hz(SA+24)*t) + 0.4*np.sin(2*np.pi*hz(SA+24)*2.7*t)) * np.exp(-t * 14) * 0.5
BHAIRAV = [0, 1, 4, 5, 7, 8, 11, 12]
BHUPALI = [0, 2, 4, 7, 9, 12, 14, 16]
turn, alarm, end = M['turn'], M['alarm'], M['end']
alarm_end = M['starts'][6]
# tanpura: Pa Sa Sa Sa(low), endlessly
cyc = 3.0; k = 0; t0 = 0.0
while t0 < T:
    for j, m in enumerate([SA + 7 - 12, SA, SA, SA - 12]):
        place(tanpura(m), t0 + j * cyc / 4, 0.05 if t0 < 6 else 0.07, -0.25 + 0.15 * j)
    t0 += cyc
b = 0.75  # one beat
t0 = 0.0; k = 0
while t0 < end:
    bright = t0 >= turn
    fast = alarm <= t0 < alarm_end
    sc = BHUPALI if bright else BHAIRAV
    if t0 >= 6.0:   # nothing but the drone under the opening lines
        if not bright:
            if k % 8 == 0: place(dha(1.0), t0, 0.14)
            if k % 8 == 6: place(na(), t0, 0.03, 0.3)
        else:
            beat = b / (2 if fast else 1)
            for j in range(4):
                place(dha(), t0 + j * beat, 0.11 if j == 0 else 0.06)
                place(na(), t0 + j * beat + beat / 2, 0.035, 0.3)
    if k % 4 == 0 and t0 >= 6.0:
        # a short santoor phrase, quieter in the news part
        ph = [(0, 0), (2, 0.5), (4, 1.0), (3, 1.5), (2, 2.25)] if bright else [(0, 0), (1, 0.75), (0, 1.5)]
        rot = (k // 4) % 3
        for idx, at in ph:
            m = SA + 12 + sc[(idx + rot) % len(sc)]
            for r in range(2 if bright else 1):   # the santoor's quick repeated stroke
                place(santoor(m, 1.4), t0 + at + r * 0.09, (0.05 if bright else 0.035) * (0.6 if r else 1), -0.3 + 0.12 * idx)
    t0 += b * 4 if not (bright and not fast) else b * 4
    k += 1
# the ending: a rising Bhupali run and the drone
for i, d in enumerate(BHUPALI):
    place(santoor(SA + 12 + d, 2.0), end + i * 0.14, 0.06, -0.4 + 0.1 * i)
place(tanpura(SA - 12, 6.0), end + 1.2, 0.09)
for k in range(int((T - end - 3) / 3.0)):
    t0 = end + 3 + k * 3.0
    for idx, at in [(0, 0), (2, 0.75), (4, 1.5), (5, 2.25)]: place(santoor(SA + 12 + BHUPALI[(idx + k) % 8], 1.4), t0 + at, 0.035, -0.2 + 0.1 * idx)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.029, 0.28), (0.051, 0.22), (0.083, 0.17), (0.13, 0.12), (0.19, 0.08), (0.27, 0.05)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(3.0 * SR); y[:, :fi] *= np.linspace(0, 1, fi) ** 2
fo = int(3.0 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
