"""Music and sound for the Rattle film, made here from sine waves and noise (nothing sampled, nothing licensed), mixed
well under the voice: the music ducks while the voice speaks and is kept especially low at the start.

    python sound.py <voice.wav> <out.wav>
"""
import math
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
import film  # noqa: E402

T, w, L, E = film.T, film.w, film.L, film.E
SR = 48000
RNG = np.random.default_rng(11)
DUR = T.duration
N = int(DUR * SR) + SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR


def env(n, a, r):
    e = np.ones(n)
    a, r = max(1, int(a * SR)), max(1, int(r * SR))
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.exp(-np.linspace(0, 6, r))
    return e


def place(track, y, at, gain):
    i = int(at * SR)
    if i < 0 or i >= len(track):
        return
    y = y[: len(track) - i]
    track[i:i + len(y)] += gain * y


# ---------------------------------------------------------------- music: 98 bpm, warm and playful
BPM = 98
beat = 60 / BPM
bar = 4 * beat
music = np.zeros(N)
prog_a = [(62, 66, 69), (59, 62, 66), (55, 59, 62), (57, 61, 64)]      # D Bm G A
prog_b = [(55, 59, 62), (57, 61, 64), (54, 57, 62), (59, 62, 66)]      # G A F#m Bm
k, t0 = 0, 0.2
while t0 < DUR - 2:
    sec = int(t0 // (bar * 8)) % 2
    ch = (prog_a if sec == 0 else prog_b)[k % 4]
    x = tt(bar + 0.4)
    pad = sum(np.sin(2 * np.pi * hz(m) * x) + 0.25 * np.sin(2 * np.pi * hz(m + 12) * x + 0.4) for m in ch) / 3
    place(music, pad * env(len(x), 0.4, 0.7), t0, 0.16)
    for b in (0, 1.5, 2, 3.5):
        x = tt(beat * 0.9)
        place(music, np.sin(2 * np.pi * hz(ch[0] - 24) * x) * env(len(x), 0.006, beat * 0.8), t0 + b * beat, 0.32)
    mel = [ch[0] + 12, ch[2] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 24, ch[2] + 12, ch[1] + 12, ch[0] + 12]
    for s, m in enumerate(mel):
        x = tt(0.3)
        y = (np.sin(2 * np.pi * hz(m) * x) + 0.5 * np.sin(6 * np.pi * hz(m) * x)) * np.exp(-x * 14)  # marimba-ish
        place(music, y, t0 + s * beat / 2, 0.13 if s % 2 == 0 else 0.09)
    if t0 > 20:  # light kick and shaker once the story is under way
        for b in range(4):
            x = tt(0.22)
            f = 48 + 80 * np.exp(-x * 32)
            place(music, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 16), t0 + b * beat, 0.34)
            sh = RNG.standard_normal(int(0.04 * SR))
            sh = np.diff(sh, prepend=0) * np.exp(-np.arange(len(sh)) / SR * 90)
            place(music, sh, t0 + (b + 0.5) * beat, 0.05)
    k += 1
    t0 += bar

# ---------------------------------------------------------------- sound effects
fx = np.zeros(N)


def pop_sfx(at, g=0.25, f0=700):
    x = tt(0.12)
    f = f0 + 900 * np.exp(-x * 40)
    place(fx, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 30), at, g)


def whoosh(at, g=0.18, d=0.6):
    n = RNG.standard_normal(int(d * SR))
    e = np.sin(np.linspace(0, np.pi, len(n))) ** 2
    y = np.convolve(n, np.ones(30) / 30, "same") * e
    place(fx, y, at - d / 2, g)


def thump(at, g=0.55):  # stamp
    x = tt(0.35)
    f = 70 + 120 * np.exp(-x * 25)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 12)
    n = RNG.standard_normal(len(x)) * np.exp(-x * 60) * 0.4
    place(fx, y + n, at, g)


def ding(at, g=0.16, m=88):
    x = tt(0.8)
    y = (np.sin(2 * np.pi * hz(m) * x) + 0.4 * np.sin(2 * np.pi * hz(m + 7) * x)) * np.exp(-x * 5)
    place(fx, y, at, g)


def buzz(at, g=0.14):
    x = tt(0.35)
    y = np.sign(np.sin(2 * np.pi * 110 * x)) * np.exp(-x * 6)
    place(fx, np.convolve(y, np.ones(20) / 20, "same"), at, g)


def hit(at, g=0.6):  # the punchy hit at key moments: a low boom and a snare
    x = tt(0.7)
    f = 42 + 90 * np.exp(-x * 14)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 4.5)
    sn = RNG.standard_normal(int(0.25 * SR)) * np.exp(-np.arange(int(0.25 * SR)) / SR * 18)
    place(fx, boom, at, g)
    place(fx, sn, at, g * 0.35)


def rumble(at, d, g=0.12):
    n = RNG.standard_normal(int(d * SR))
    y = np.convolve(n, np.ones(400) / 400, "same") * 8 * env(len(n), 0.3, 0.4)
    place(fx, y, at, g)


def wind(at, d, g=0.1):
    n = RNG.standard_normal(int(d * SR))
    lfo = 0.6 + 0.4 * np.sin(np.linspace(0, 9, len(n)))
    y = np.convolve(n, np.ones(60) / 60, "same") * lfo * env(len(n), 0.4, 0.6)
    place(fx, y, at, g)


def bell(at, g=0.22):
    for i in range(5):
        x = tt(1.2)
        y = sum(np.sin(2 * np.pi * hz(84) * r * x) / (j + 1) for j, r in enumerate((1, 2.76, 5.4))) * np.exp(-x * 3)
        place(fx, y, at + i * 0.11, g * (1 - i * 0.15))


def safe(f, *a, **kw):
    try:
        f(*a, **kw)
    except KeyError as e:
        print("skip", e)


# shot changes
for key, s, e, fn, lines in film.WIN[1:]:
    whoosh(s + 0.3, 0.12)
# punchy hits at the key moments (below the voice)
for at in [lambda: w(1, "Rattle"), lambda: w(3, "Proved"), lambda: w(22, "no"), lambda: w(25, "box"), lambda: w(46, "three"),
           lambda: w(54, "teach")]:
    try:
        hit(at() - 0.05)
    except KeyError as ex:
        print("skip", ex)
# details
safe(lambda: pop_sfx(w(2, "rule")))
safe(lambda: buzz(w(2, "built")))
safe(lambda: thump(w(3, "Proved")))
for i, word in enumerate(["why", "how", "inside", "shouldn"]):
    safe(lambda: pop_sfx(w(4, word) - 0.1, 0.22, 600 + i * 120))
for i in range(3):
    safe(lambda: ding(w(7, "inputs") - 0.6 + i * 0.75 + 2.4, 0.12, 86 + i * 2))
safe(lambda: whoosh(w(8, "slips"), 0.2))
for i in range(3):
    safe(lambda: rumble(w(10, "three") - 0.2 + i * 0.9, 3.0, 0.07))
    safe(lambda: ding(w(10, "three") - 0.2 + i * 0.9 + 1.65, 0.12, 86 + i * 2))
safe(lambda: rumble(w(11, "fourth") - 0.4, 2.6, 0.12))
safe(lambda: wind(w(11, "windy") - 0.3, 3.0, 0.12))
safe(lambda: thump(w(22, "no") - 0.05))
safe(lambda: thump(w(22, "trust", 1) - 0.35))
safe(lambda: thump(w(28, "checked") + 0.15))
safe(lambda: ding(w(31, "bytes") + 1.2, 0.14))
safe(lambda: ding(w(37, "exactly") + 0.8, 0.14))
safe(lambda: thump(w(38, "once") - 0.05))
for i in range(3):
    safe(lambda: thump(w(45, "proved") - 0.3 + i * 0.25, 0.35))
safe(lambda: thump(w(48, "happily") - 0.05, 0.4))
safe(lambda: bell(w(55, "bell") - 0.2))
safe(lambda: pop_sfx(w(56, "website") - 0.3))

# ---------------------------------------------------------------- mix
voice, vsr = sf.read(sys.argv[1], dtype="float64")
assert vsr == SR
voice = np.pad(voice, (0, max(0, N - len(voice))))[:N]
# where the voice speaks: an envelope from the line times, smoothed
talk = np.zeros(N)
for n in T.lines:
    a, b = int((L(n) - 0.15) * SR), int((E(n) + 0.25) * SR)
    talk[max(a, 0):b] = 1.0
ker = np.hanning(int(0.5 * SR))
talk = np.convolve(talk, ker / ker.sum(), "same")
tsec = np.arange(N) / SR
low = np.where(tsec < 45, 0.6, 1.0)              # especially low at the start
duck = (0.11 + 0.20 * (1 - talk)) * low          # under the voice: about -19 dB; between lines a little more
fade = np.clip(tsec / 1.5, 0, 1) * np.clip((DUR - tsec) / 2.5, 0, 1)
mus = music * duck * fade
sfx = fx * (0.55 + 0.45 * (1 - talk))
mix = voice * 1.0 + mus * 0.9 + sfx * 0.6
mix = mix[: int(DUR * SR)]
mix /= max(1.0, np.abs(mix).max() / 0.97)
sf.write(sys.argv[2], mix.astype(np.float32), SR)
v_rms = np.sqrt(np.mean(voice[talk > 0.9] ** 2))
m_rms = np.sqrt(np.mean((mus[talk > 0.9]) ** 2))
print(f"music under voice: {20 * math.log10(m_rms / v_rms):.1f} dB relative to the voice")
