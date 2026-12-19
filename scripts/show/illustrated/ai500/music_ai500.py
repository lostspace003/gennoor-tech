"""A small chamber-orchestra bed for the AI-500 paper-theatre film, made from scratch (nothing sampled):
a lone violin line while the soloist plays, then bowed strings, pizzicato and a celesta once the orchestra arrives,
a darker, sparser passage for the 3:47 AM night, and the house bell on the home chord at the end.
python music_ai500.py <sections.json> <out.wav>   sections: {"total": s, "marks": {"orchestra": t, "night": t, "dawn": t, "end": t}}"""
import json, sys, wave
import numpy as np
SR = 48000
spec = json.load(open(sys.argv[1])); OUT = sys.argv[2]
T = spec['total']; M = spec['marks']
rng = np.random.default_rng(21)
N = int((T + 5) * SR); L = np.zeros(N); R = np.zeros(N)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def place(sig, at, g=1.0, pan=0.0):
    i = int(at * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    L[i:i+n] += sig[:n] * g * (1 - max(0, pan)); R[i:i+n] += sig[:n] * g * (1 + min(0, pan))
def bowed(m, d, att=0.25, rel=0.5, bright=1.0, vib=5.3):
    """A bowed string: a band-limited saw (harmonics 1..12), slow bow attack, vibrato that comes in late, a little bow noise."""
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    v = 1 + 0.0045 * np.sin(2 * np.pi * vib * t + rng.uniform(0, 6)) * np.clip((t - 0.25) / 0.4, 0, 1)
    ph = 2 * np.pi * f * np.cumsum(v) / SR
    s = sum(np.sin(k * ph) / k * (0.86 ** (k * (1.3 - 0.3 * bright))) for k in range(1, 13) if k * f < 9000)
    e = np.minimum(1, t / att) ** 1.6 * np.minimum(1, np.maximum(0, (d - t) / rel))
    noise = rng.standard_normal(n) * 0.012 * e
    return (s * 0.55 + noise) * e
def pizz(m, d=0.6):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-t * 14) + 0.15 * np.sin(6 * np.pi * f * t) * np.exp(-t * 25)
    return s * np.exp(-t * 7) * np.minimum(1, t / 0.003)
def celesta(m, d=2.2):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t * 6) + 0.1 * np.sin(2 * np.pi * 7.1 * f * t) * np.exp(-t * 12)
    return s * np.exp(-t * 2.2) * np.minimum(1, t / 0.002)
def bell(m, d=3.2):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.5*np.sin(2*np.pi*2.76*f*t)*np.exp(-t*3) + 0.25*np.sin(2*np.pi*5.4*f*t)*np.exp(-t*6)
    return s * np.exp(-t * 1.4) * np.minimum(1, t / 0.002)
def timp(m, d=1.4):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.3*np.sin(2*np.pi*1.5*f*t)) * np.exp(-t * 3.5) * np.minimum(1, t / 0.004)

BPM = 84; beat = 60 / BPM; bar = 4 * beat
# D major, a calm, hopeful progression: D  Bm  G  A | D  F#m G  A
CH = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 57, 61, 64],
      [50, 57, 62, 66], [42, 54, 57, 61], [43, 55, 59, 62], [45, 57, 61, 64]]
NIGHT = [[47, 54, 59, 62], [43, 50, 55, 59], [47, 54, 59, 62], [42, 49, 54, 61]]   # Bm  G  Bm  F#
MEL = [74, 73, 71, 69, 71, 73, 74, 76, 78, 76, 74, 73, 71, 69, 71, 69]   # a simple violin tune, two notes a bar
t_orch, t_night, t_dawn, t_end = M['orchestra'], M['night'], M['dawn'], M['end']
nb = int(t_end / bar) + 1
for b in range(nb):
    t0 = b * bar
    if t0 >= t_end: break
    night = t_night <= t0 < t_dawn
    full = t0 >= t_orch and not night
    k = b % 8
    ch = NIGHT[b % 4] if night else CH[k]
    if t0 < t_orch:
        # the soloist: one violin with a quiet pizzicato underneath
        for j in range(2):
            m = MEL[(b * 2 + j) % len(MEL)]
            place(bowed(m, bar / 2 * 1.02, 0.12, 0.25, 1.2), t0 + j * bar / 2, 0.16, 0.15)
        for j in range(4):
            place(pizz(ch[0] + 12 if j % 2 == 0 else ch[1] + 12), t0 + j * beat, 0.09, -0.3)
        continue
    # strings: a sustained chord (violas/cellos), two players per note
    for i, m in enumerate(ch):
        for det in (-0.07, 0.06):
            place(bowed(m + det + (12 if i == 3 else 0), bar * 1.04, 0.7, 0.9, 0.7), t0, 0.055 if not night else 0.04, -0.5 + i * 0.33)
    # bass on the root
    place(bowed(ch[0] - 12, bar * 1.02, 0.4, 0.6, 0.5), t0, 0.07 if not night else 0.06, 0)
    if night:
        # sparse: one low timpani pulse and a lone high note
        place(timp(ch[0] - 12), t0, 0.12, -0.2)
        if b % 2 == 0: place(celesta(ch[3] + 12, 3.0), t0 + 2 * beat, 0.05, 0.4)
        continue
    # pizzicato walking on every beat, celesta answering on bar 2 of each pair
    for j in range(4):
        place(pizz(ch[j % 3 + 1] + (12 if j == 3 else 0)), t0 + j * beat, 0.07, 0.35 if j % 2 else -0.35)
    if b % 2 == 1:
        for j, m in enumerate([ch[3] + 12, ch[2] + 12, ch[3] + 14]):
            place(celesta(m), t0 + (2 + j * 0.5) * beat, 0.05, 0.25)
    # the violin melody returns, now with the orchestra, every other pair of bars
    if (b // 2) % 2 == 1 and t0 >= t_dawn - 0.01 or (t_orch <= t0 < t_orch + 4 * bar):
        for j in range(2):
            place(bowed(MEL[(b * 2 + j) % len(MEL)], bar / 2 * 1.02, 0.15, 0.3, 1.1), t0 + j * bar / 2, 0.09, 0.15)
    if abs(t0 - t_orch) < 1e-6 or abs(t0 - t_dawn) < 0.01:
        place(timp(38), t0, 0.16, 0)
# the home chord and the house bell
te = nb * bar if nb * bar <= t_end + bar else t_end
te = min(te, t_end)
for i, m in enumerate([38, 50, 57, 62, 66, 69]):
    place(bowed(m, 5.0, 0.4, 2.5, 0.7), te, 0.06, -0.4 + i * 0.16)
for j, m in enumerate([74, 78, 81, 86]): place(bell(m), te + 0.4 + j * 0.22, 0.05, -0.2 + j * 0.13)
y = np.stack([L, R])[:, :int((T + 3) * SR)]
fi = int(1.2 * SR); y[:, :fi] *= np.linspace(0, 1, fi)
# hall: a few early reflections and a soft tail
wet = np.zeros_like(y)
for dl, g in [(0.023, 0.3), (0.041, 0.25), (0.067, 0.2), (0.097, 0.15), (0.13, 0.12), (0.19, 0.08), (0.27, 0.05)]:
    d = int(dl * SR); wet[:, d:] += y[::-1 if dl in (0.041, 0.097, 0.19) else 1, :-d] * g
y = y + wet
# soften the top end a little (moving average)
k = 4; y = np.stack([np.convolve(ch, np.ones(k) / k, 'same') for ch in y])
y = y / (np.abs(y).max() + 1e-9) * 0.7
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y.T * 32767).astype('<i2').tobytes())
print('bars', nb, 'music', round(y.shape[1] / SR, 1))
