"""Music and sound effects for the AI-103 map Reel, made from sine waves and noise here (nothing sampled, no licence
question), then mixed under the house voice: the music sits well below the voice and ducks further while it speaks.

    python sound.py timing.json voice.wav out.wav
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
import render  # noqa: E402

SR = 48000
RNG = np.random.default_rng(5)
timing_path, voice_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
T = render.Timing(timing_path)
reel = render.Reel(T, None)
PRE = render.PRE
DUR = T.duration + PRE
N = int(DUR * SR) + SR


def env(n, a, r):
    e = np.ones(n)
    a, r = max(1, int(a * SR)), max(1, int(r * SR))
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.exp(-np.linspace(0, 6, r))
    return e


def place(track, y, at, gain):
    i = int(at * SR)
    if i >= len(track) or i < 0:
        return
    y = y[: len(track) - i]
    track[i:i + len(y)] += gain * y


hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR

# ---------------------------------------------------------------- music: 116 bpm, C G Am F, soft and bright
BPM = 116
beat = 60 / BPM
bar = 4 * beat
music = np.zeros(N)
chords = [(60, 64, 67), (55, 59, 62), (57, 60, 64), (53, 57, 60)]
start = PRE - 0.02
k = 0
t0 = start
while t0 < DUR - 0.5:
    ch = chords[k % 4]
    # pad
    d = bar + 0.3
    x = tt(d)
    y = sum(np.sin(2 * np.pi * hz(m) * x) + 0.3 * np.sin(2 * np.pi * hz(m + 12) * x + 0.3) for m in ch) / 3
    place(music, y * env(len(x), 0.25, 0.6), t0, 0.22)
    # bass on 1 and the "and" of 3
    for b in (0, 2.5):
        x = tt(beat * 1.2)
        place(music, np.sin(2 * np.pi * hz(ch[0] - 24) * x) * env(len(x), 0.005, beat), t0 + b * beat, 0.45)
    # arpeggio, 8ths
    arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24, ch[2] + 12, ch[1] + 12, ch[0] + 24, ch[2] + 12]
    for s, m in enumerate(arp):
        x = tt(0.35)
        y = (np.sin(2 * np.pi * hz(m) * x) + 0.4 * np.sin(4 * np.pi * hz(m) * x)) * np.exp(-x * 11)
        place(music, y, t0 + s * beat / 2, 0.16 if s % 2 == 0 else 0.11)
    # soft kick and hat once the story is under way
    if t0 > PRE + bar * 1.9:
        for b in range(4):
            x = tt(0.25)
            f = 50 + 90 * np.exp(-x * 30)
            place(music, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 14), t0 + b * beat, 0.5)
            hat = RNG.standard_normal(int(0.05 * SR))
            hat = np.diff(hat, prepend=0) * np.exp(-np.arange(len(hat)) / SR * 70)
            place(music, hat, t0 + (b + 0.5) * beat, 0.06)
    t0 += bar
    k += 1
# end on C with a bright bell
x = tt(3.0)
bell = sum(np.sin(2 * np.pi * hz(m) * x) * np.exp(-x * 1.6) for m in (72, 76, 79, 84)) / 4
place(music, bell, T.cue("m08", "link") + PRE + 0.4, 0.35)
music *= np.clip((np.arange(N) / SR - (DUR - 1.2)) * -1 / 1.2, 0, 1) if True else 1  # fade the last 1.2 s

# ---------------------------------------------------------------- effects
fx = np.zeros(N)


def whoosh(at, d=0.55, g=0.22):
    n = RNG.standard_normal(int(d * SR))
    # sweep a simple one-pole low-pass up then down
    cut = np.sin(np.linspace(0, np.pi, len(n))) ** 1.5
    y = np.zeros_like(n)
    acc = 0.0
    for i in range(len(n)):
        a = 0.02 + 0.35 * cut[i]
        acc += a * (n[i] - acc)
        y[i] = acc
    place(fx, y * cut, at - d * 0.5, g)


def pop(at, f=880, g=0.16):
    x = tt(0.12)
    fr = f * (1 + 0.6 * np.exp(-x * 60))
    place(fx, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-x * 38), at, g)


def tick(at, g=0.1):
    x = tt(0.05)
    place(fx, np.sin(2 * np.pi * 2400 * x) * np.exp(-x * 120), at, g)


c = reel.c
# the dive into the first card, and each camera move
whoosh(PRE - 0.1, 0.8, 0.3)
for (at, foc, sc, dur) in reel.cam[1:]:
    whoosh(at + PRE + dur * 0.5, 0.6, 0.16)
for key in ("most", "builders"):
    pop(c[key] + PRE, 700)
for key in ("type", "answer1", "build", "agent2", "answer2", "ai103", "azure"):
    pop(c[key] + PRE, 980, 0.12)
pop(c["work"] + PRE, 1320, 0.16)
for i in range(4):
    pop(reel.card_at[i] + PRE + 0.1, 660, 0.15)
    for k, at in enumerate(reel.chip_at[i]):
        pop(at + PRE, 990 + 90 * k, 0.1)
        tick(at + PRE + 0.02)
# a little rising chord when the map is whole, and when the agent cheers
for j, m in enumerate((72, 76, 79)):
    pop(c["works"] + PRE + j * 0.07, hz(m), 0.12)
pop(c["full"] + PRE, 784, 0.14)
pop(c["link"] + PRE, 1046, 0.16)

sf.write("/tmp/reel_music.wav", music.astype(np.float32), SR)
sf.write("/tmp/reel_fx.wav", fx.astype(np.float32), SR)

# ---------------------------------------------------------------- mix: voice in front; music about 22 dB under it, ducking
delay = int(PRE * 1000)
fg = (
    f"[0:a]aresample={SR},adelay={delay}|{delay},apad=whole_dur={DUR:.3f},atrim=0:{DUR:.3f},asplit=2[v][key];"
    f"[1:a]volume=0.12,highpass=f=60[m];"
    f"[m][key]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=350[md];"
    f"[2:a]volume=0.55[f];"
    f"[v][md][f]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=9[o]"
)
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", voice_path, "-i", "/tmp/reel_music.wav",
                "-i", "/tmp/reel_fx.wav", "-filter_complex", fg, "-map", "[o]", "-ar", "48000", "-ac", "2", out], check=True)
print("sound ->", out, f"{DUR:.1f}s")
