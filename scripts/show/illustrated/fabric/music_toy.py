"""A bright, light bed for the Fabric toy-world film, made from scratch: marimba patterns, a kalimba tune, a soft pad, a round
synth bass and a gentle electronic beat; it lifts when the dashboard goes live and softens for the night train.
python music_toy.py <sections.json> <out.wav>"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
N = int((T + 4) * SR); L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(11)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def marimba(m, d=0.6):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*4*f*t)*np.exp(-t*30) + 0.1*np.sin(2*np.pi*9.9*f*t)*np.exp(-t*60)) * np.exp(-t*7) * np.minimum(1, t/0.002)
def kalimba(m, d=1.2):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.2*np.sin(2*np.pi*5.4*f*t)*np.exp(-t*25)) * np.exp(-t*3.5) * np.minimum(1, t/0.002)
def pad(ms, d):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for det in (-0.08, 0.08):
            f = hz(m + det); s += np.sin(2*np.pi*f*t) + 0.3*np.sin(4*np.pi*f*t)
    return s / len(ms) * np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 0.8)
def bass(m, d):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return np.tanh(2 * np.sin(2*np.pi*f*t)) * np.exp(-t * 3) * np.minimum(1, t / 0.005)
def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    return np.sin(2*np.pi*(50 + 90*np.exp(-t*35))*t) * np.exp(-t*9)
def hat(o=False):
    n = int((0.2 if o else 0.05) * SR); x = rng.standard_normal(n); x = x - np.convolve(x, np.ones(3)/3, 'same')
    return x * np.exp(-np.arange(n) / SR * (12 if o else 70))
def clap():
    n = int(0.2 * SR); x = rng.standard_normal(n); e = np.exp(-np.arange(n) / SR * 18)
    for d in (0.0, 0.012, 0.024): e[int(d*SR):] += 0.0
    return x * e * 0.6
BPM = 112; b = 60 / BPM; bar = 4 * b
CH = [(48, [60, 64, 67, 71]), (45, [57, 60, 64, 67]), (41, [57, 60, 65, 69]), (43, [59, 62, 67, 71])]   # Cmaj7 Am7 Fmaj7 G
MAR = [0, 2, 1, 3, 2, 1, 3, 2]
KAL = [[79, None, 76, None, 74, 76, None, 72], [76, None, 72, None, 69, 72, None, None], [77, None, 76, 74, None, 72, None, 74], [74, None, 76, None, 79, None, None, None]]
live, night, day, end = M['live'], M['night'], M['day'], M['end']
nb = int(end / bar) + 1
for k in range(nb):
    t0 = k * bar
    if t0 >= end: break
    root, ch = CH[k % 4]
    is_night = night <= t0 < day
    lifted = t0 >= live and not is_night
    place(pad(ch, bar * 1.05), t0, 0.035 if not is_night else 0.045, 0)
    for j in range(8):
        m = ch[MAR[j]] + 12
        place(marimba(m), t0 + j * b / 2, 0.06 if not is_night else 0.035, -0.35 if j % 2 else 0.35)
    if lifted:
        place(bass(root - 12, b * 1.5), t0, 0.12); place(bass(root - 12, b * 0.9), t0 + 1.5 * b, 0.09); place(bass(root - 5, b), t0 + 2.5 * b, 0.09)
        for j in range(4): place(kick(), t0 + j * b, 0.13 if j % 2 == 0 else 0.07)
        for j in range(8): place(hat(j % 4 == 2), t0 + j * b / 2 + (0.02 if j % 2 else 0), 0.025, 0.4)
        place(clap(), t0 + b, 0.05); place(clap(), t0 + 3 * b, 0.05)
        for j, m in enumerate(KAL[k % 4]):
            if m is not None: place(kalimba(m), t0 + j * b / 2, 0.07, 0.15)
    elif is_night:
        place(bass(root - 12, bar), t0, 0.08)
        place(kalimba(ch[3] + 12, 1.6), t0 + 2 * b, 0.04, 0.4)
te = end
for i, m in enumerate([60, 64, 67, 71, 72]): place(kalimba(m + 12, 2.5), te + i * 0.1, 0.06, -0.3 + 0.15 * i)
place(pad([48, 60, 64, 67, 71], 6.0), te, 0.05)
for k in range(int((T - te - 3) / bar)):
    t0 = te + 2.5 + k * bar; root, ch = CH[k % 4]
    place(pad(ch, bar * 1.05), t0, 0.03)
    for j in (0, 3, 6): place(marimba(ch[MAR[j]] + 12), t0 + j * b / 2, 0.035, 0.2)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
wet = np.zeros_like(y)
for dl, g in [(0.027, 0.22), (0.049, 0.18), (0.083, 0.12), (0.14, 0.07)]:
    d = int(dl * SR); wet[:, d:] += y[::-1, :-d] * g
y = y + wet
fi = int(1.0 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
fo = int(2.5 * SR); y[:, -fo:] *= np.linspace(1, 0, fo)
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('music', round(y.shape[1] / SR, 1))
