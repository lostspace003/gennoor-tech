"""The score and sound of the Rattle story film, made in code (nothing sampled, nothing licensed): a tense pulse and drone
for the night on the test track, a hit on the title, a soft piano and strings while Meera and Kabir talk, and a warm swell
at the end. Everything ducks under the voices, and the start is kept low.

    python sound2.py <work dir>      reads voice.wav and timeline.json, writes mix.wav
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

WORK = Path(sys.argv[1])
TL = json.loads((WORK / "timeline.json").read_text())
LN = {int(x["id"]): x for x in TL["lines"]}
SR = 48000
DUR = TL["duration"]
N = int(DUR * SR) + SR
RNG = np.random.default_rng(21)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR
L = lambda i: LN[i]["start"]
E = lambda i: LN[i]["end"]


def wt(i, word):
    for x in LN[i]["words"]:
        if x["w"].lower().strip(".,?!").startswith(word.lower()):
            return x["start"]
    return L(i)


def place(tr, y, at, g=1.0):
    i = int(at * SR)
    if i < 0:
        y, i = y[-i:], 0
    if i >= len(tr):
        return
    y = y[: len(tr) - i]
    tr[i:i + len(y)] += g * y


def adsr(n, a, r, s=1.0):
    e = np.full(n, s)
    a, r = max(1, int(a * SR)), max(1, int(r * SR))
    e[:a] = np.linspace(0, s, a)
    e[-r:] *= np.linspace(1, 0, r) ** 2
    return e


def lowpass(y, cut):
    # one-pole, run twice
    a = math.exp(-2 * math.pi * cut / SR)
    for _ in range(2):
        out = np.empty_like(y)
        acc = 0.0
        # vectorised enough for short notes; long beds use fft_lp
        for k in range(len(y)):
            acc = (1 - a) * y[k] + a * acc
            out[k] = acc
        y = out
    return y


def fft_lp(y, cut, hp=0.0):
    Y = np.fft.rfft(y)
    f = np.fft.rfftfreq(len(y), 1 / SR)
    m = 1 / (1 + (f / cut) ** 4)
    if hp:
        m *= 1 - 1 / (1 + (f / hp) ** 4)
    return np.fft.irfft(Y * m, len(y))


def piano(m, d=2.6, vel=1.0):
    x = tt(d)
    f0 = hz(m)
    y = np.zeros_like(x)
    for k in range(1, 9):
        fk = f0 * k * math.sqrt(1 + 0.0004 * k * k)
        if fk > 12000:
            break
        y += (0.9 / k ** 1.3) * np.sin(2 * np.pi * fk * x + k) * np.exp(-x * (0.9 + 0.55 * k))
    y += 0.15 * RNG.standard_normal(len(x)) * np.exp(-x * 80)  # hammer
    return y * vel * adsr(len(x), 0.004, 0.25)


def strings(m, d, vel=1.0):
    x = tt(d)
    y = np.zeros_like(x)
    for det in (-0.07, 0.0, 0.06):
        f0 = hz(m + det)
        vib = 1 + 0.003 * np.sin(2 * np.pi * 5.2 * x + det * 30)
        ph = 2 * np.pi * np.cumsum(f0 * vib) / SR
        for k in range(1, 10):
            y += np.sin(k * ph) / k * (0.85 ** k)
    return y / 6 * vel * adsr(len(x), min(1.2, d * 0.35), min(1.5, d * 0.4))


def drone(m, d, bright=0.4):
    x = tt(d)
    y = np.zeros_like(x)
    for det in (-0.1, 0.0, 0.08, 12.0):
        ph = 2 * np.pi * np.cumsum(np.full(len(x), hz(m + det))) / SR
        for k in range(1, 7):
            y += np.sin(k * ph) / k * (bright ** (k - 1))
    sw = 0.6 + 0.4 * np.sin(2 * np.pi * 0.07 * x)
    return y / 4 * sw * adsr(len(x), 2.0, 2.0)


def boom(d=3.0):
    x = tt(d)
    f = 38 + 70 * np.exp(-x * 6)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.6)
    n = RNG.standard_normal(len(x)) * np.exp(-x * 9) * 0.5
    return y + fft_lp(n, 900)


def braam(m, d=3.5):
    x = tt(d)
    y = np.zeros_like(x)
    for mm in (m, m + 7, m + 12):
        ph = 2 * np.pi * hz(mm) * x
        for k in range(1, 14):
            y += np.sin(k * ph + k) / k
    y = np.tanh(y * 1.6) * adsr(len(x), 0.05, 2.2)
    return fft_lp(y, 1600)


def riser(d=2.5):
    x = tt(d)
    f = 200 * (8 ** (x / d))
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.4 + RNG.standard_normal(len(x)) * 0.5
    return fft_lp(y, 4000, 300) * (x / d) ** 2


def reverb(y, secs=2.4, wet=0.35):
    n = int(secs * SR)
    ir = RNG.standard_normal(n) * np.exp(-np.linspace(0, 7, n))
    ir = fft_lp(ir, 5000)
    ir /= np.sqrt(np.sum(ir ** 2))
    size = 1 << int(math.ceil(math.log2(len(y) + n)))
    wetsig = np.fft.irfft(np.fft.rfft(y, size) * np.fft.rfft(ir, size), size)[: len(y)]
    return y * (1 - wet) + wetsig * wet * 2.2


# ---------------------------------------------------------------- the score
music = np.zeros(N)
amb = np.zeros(N)
fx = np.zeros(N)

T_TITLE = wt(7, "Rattle")
# A. the night on the test track: drone, heartbeat, ticking
place(music, drone(38, T_TITLE + 0.5, 0.35), 0.0, 0.32)
place(music, drone(45, T_TITLE - L(2) + 0.5, 0.5), L(2), 0.18)
beat = 60 / 72
k = 0
t0 = 0.6
while t0 < T_TITLE - 0.3:
    x = tt(0.3)
    f = 45 + 50 * np.exp(-x * 25)
    hb = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 14)
    g = 0.55 if L(2) - 0.5 < t0 < E(5) else 0.38
    place(music, hb, t0, g)
    place(music, hb, t0 + 0.24, g * 0.6)
    tick = RNG.standard_normal(int(0.02 * SR)) * np.exp(-np.arange(int(0.02 * SR)) / SR * 300)
    place(music, fft_lp(tick, 9000, 2500), t0 + beat / 2, 0.12)
    t0 += beat
place(music, riser(2.4), T_TITLE - 2.4, 0.55)
place(fx, boom(4.0), T_TITLE - 0.02, 1.0)
place(music, braam(26, 4.0), T_TITLE - 0.02, 0.55)

# B-F. after the title: piano and strings, by section
SECTIONS = [  # start line, end line, chords (midi roots), mood
    (8, 34, [(50, 54, 57, 62), (47, 50, 54, 59), (43, 47, 50, 55), (45, 49, 52, 57)], "calm"),        # D Bm G A
    (34, 55, [(48, 52, 55, 60), (45, 48, 52, 57), (41, 45, 48, 53), (43, 47, 50, 55)], "curious"),    # C Am F G
    (55, 60, [(50, 54, 57, 62), (52, 55, 59, 64), (55, 59, 62, 67), (57, 61, 64, 69)], "wonder"),     # D Em G A
    (60, 65, [(45, 48, 52, 57), (41, 45, 48, 53), (43, 46, 50, 55), (40, 44, 47, 52)], "careful"),    # Am F Gm E
    (65, 71, [(43, 47, 50, 55), (50, 54, 57, 62), (47, 50, 54, 59), (45, 49, 52, 57)], "warm"),       # G D Bm A
]
BPM = {"calm": 76, "curious": 84, "wonder": 72, "careful": 70, "warm": 80}
for a, b, chords, mood in SECTIONS:
    s0 = L(a) - 1.0 if a != 8 else E(7) + 1.0
    s1 = (L(b) - 1.0) if b in LN else DUR - 1.0
    bar = 4 * 60 / BPM[mood]
    t0, j = s0, 0
    while t0 < s1 - 0.3:
        ch = chords[j % 4]
        d = min(bar, s1 - t0) + 0.6
        sv = {"calm": 0.10, "curious": 0.09, "wonder": 0.16, "careful": 0.12, "warm": 0.17}[mood]
        for m in ch[1:]:
            place(music, strings(m, d + 0.8), t0, sv)
        place(music, strings(ch[0] - 12, d + 0.8), t0, sv * 0.9)
        # piano: a broken chord, a few notes per bar
        pat = [ch[0] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12] if mood != "curious" else [ch[0] + 12, ch[2] + 12, ch[3] + 12, ch[1] + 24, ch[3] + 12, ch[2] + 12, ch[3] + 12, ch[1] + 24]
        step = bar / len(pat)
        for q, m in enumerate(pat):
            pv = 0.32 if q == 0 else 0.22
            place(music, piano(m, 2.4, pv), t0 + q * step)
        if mood in ("curious", "warm"):
            for q in range(4):
                x = tt(0.18)
                f = 50 + 70 * np.exp(-x * 30)
                place(music, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 18), t0 + q * bar / 4, 0.22 if mood == "warm" else 0.16)
        if mood == "wonder" and j % 2 == 0:
            for q, m in enumerate([ch[3] + 24, ch[2] + 24, ch[3] + 24 + 5]):
                x = tt(1.6)
                place(music, np.sin(2 * np.pi * hz(m) * x) * np.exp(-x * 2.2), t0 + q * bar / 3, 0.07)
        t0 += bar
        j += 1
# the final swell into the course announcement
place(music, riser(2.0), L(69) - 2.0, 0.25)
place(music, boom(3.0), L(69) - 0.05, 0.35)

# ---------------------------------------------------------------- ambience
def bed(d, cut, hp=0.0):
    n = RNG.standard_normal(int(d * SR))
    return fft_lp(n, cut, hp)


place(amb, bed(T_TITLE + 0.5, 220) * 4.0 * adsr(int((T_TITLE + 0.5) * SR), 1.0, 1.5), 0.0, 0.5)  # tunnel rumble
office = [ln for ln in LN.values() if ln["scene"] in ("office", "laptop")]
if office:
    place(amb, bed(L(65) - E(7), 1800, 120) * adsr(int((L(65) - E(7)) * SR), 2.0, 2.0), E(7) + 1.0, 0.012)  # room tone
place(amb, bed(L(68) - L(65), 500, 60) * adsr(int((L(68) - L(65)) * SR), 1.5, 1.5), L(65), 0.05)          # roof breeze
place(amb, bed(DUR - L(68), 160) * 3 * adsr(int((DUR - L(68)) * SR), 1.5, 3.0), L(68), 0.25)             # the train, running fine

# ---------------------------------------------------------------- effects
def alarm(d=3.2):
    x = tt(d)
    f = np.where((x * 2.2 % 1) < 0.5, 960, 720)
    return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 * adsr(len(x), 0.01, 0.3)


def screech(d=2.6):
    x = tt(d)
    y = sum(np.sin(2 * np.pi * np.cumsum(f0 * (1 - 0.15 * x / d) + 30 * np.sin(2 * np.pi * 7 * x)) / SR) for f0 in (2300, 3100, 4200))
    y = y / 3 + 0.4 * fft_lp(RNG.standard_normal(len(x)), 6000, 1500)
    return y * adsr(len(x), 0.08, 1.2) * np.linspace(1, 0.4, len(x))


def whoosh(d=0.8):
    n = RNG.standard_normal(int(d * SR))
    return fft_lp(n, 2500, 300) * np.sin(np.linspace(0, np.pi, len(n))) ** 2


def thump():
    x = tt(0.4)
    f = 70 + 120 * np.exp(-x * 25)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 12) + RNG.standard_normal(len(x)) * np.exp(-x * 60) * 0.3


def ding(m=88):
    x = tt(1.0)
    return (np.sin(2 * np.pi * hz(m) * x) + 0.4 * np.sin(2 * np.pi * hz(m + 7) * x)) * np.exp(-x * 4)


def keys(d):
    y = np.zeros(int(d * SR))
    t = 0.0
    while t < d - 0.1:
        c = RNG.standard_normal(int(0.012 * SR)) * np.exp(-np.arange(int(0.012 * SR)) / SR * 500)
        i = int(t * SR)
        y[i:i + len(c)] += fft_lp(c, 7000, 1500)
        t += RNG.uniform(0.07, 0.2)
    return y


def bell():
    out = np.zeros(int(2.4 * SR))
    for q in range(5):
        x = tt(1.4)
        y = sum(np.sin(2 * np.pi * hz(84) * r * x) / (j + 1) for j, r in enumerate((1, 2.76, 5.4))) * np.exp(-x * 3)
        i = int(q * 0.11 * SR)
        out[i:i + len(y)] += y * (1 - q * 0.15)
    return out


place(fx, alarm(E(4) - L(2) + 0.5), L(2) - 0.3, 0.10)
place(fx, screech(2.8), E(3) + 0.1, 0.22)
place(fx, boom(2.5), E(3) + 2.4, 0.25)  # the train stops
prev = None
for ln in TL["lines"]:
    if prev and ln["scene"] != prev:
        place(fx, whoosh(), ln["start"] - 0.75, 0.10)
    prev = ln["scene"]
for i in (19, 26, 47):
    place(fx, keys(1.6), L(i) - 0.5, 0.05)
for j in range(3):
    place(fx, fft_lp(RNG.standard_normal(int(3.4 * SR)), 180) * 3 * adsr(int(3.4 * SR), 0.5, 0.8), wt(13, "three") - 0.3 + j * 0.9, 0.05)
    place(fx, ding(86 + j * 2), wt(13, "three") - 0.3 + j * 0.9 + 1.9, 0.08)
place(fx, fft_lp(RNG.standard_normal(int(4 * SR)), 600, 100) * adsr(int(4 * SR), 0.6, 1.0), wt(15, "windy") - 0.4, 0.08)
place(fx, thump(), wt(29, "no") - 0.05, 0.45)
for j in range(3):
    place(fx, thump(), wt(59, "proved") - 0.3 + j * 0.25, 0.28)
place(fx, ding(84), wt(20, "reset"), 0.05)
place(fx, bell(), wt(70, "bell") - 0.25, 0.20)

# ---------------------------------------------------------------- mix
music = reverb(music[:N], 2.6, 0.32)
fx = reverb(fx[:N], 1.4, 0.18)
voice, vsr = sf.read(WORK / "voice.wav", dtype="float64")
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]
talk = np.zeros(N)
for ln in TL["lines"]:
    a, b = int((ln["start"] - 0.12) * SR), int((ln["end"] + 0.2) * SR)
    talk[max(a, 0):b] = 1.0
ker = np.hanning(int(0.4 * SR))
talk = np.convolve(talk, ker / ker.sum(), "same")
ts = np.arange(N) / SR
start_low = np.where(ts < T_TITLE + 0.1, 0.5, 1.0)
duck = (0.042 + 0.143 * (1 - talk)) * start_low
fade = np.clip(ts / 1.0, 0, 1) * np.clip((DUR - ts) / 2.5, 0, 1)
mus = music * duck * fade
mix = voice + mus + amb * (0.6 + 0.4 * (1 - talk)) + fx * (0.6 + 0.4 * (1 - talk))
mix = mix[: int(DUR * SR)]
mix /= max(1.0, np.abs(mix).max() / 0.97)
sf.write(WORK / "mix.wav", mix.astype(np.float32), SR)
sel = talk[: len(mix)] > 0.9
v = np.sqrt(np.mean(voice[: len(mix)][sel] ** 2))
m = np.sqrt(np.mean(mus[: len(mix)][sel] ** 2))
print(f"music under the voice: {20 * math.log10(m / v):.1f} dB; first 30 s: "
      f"{20 * math.log10(np.sqrt(np.mean(mus[:30 * SR][sel[:30 * SR]] ** 2)) / v):.1f} dB")
