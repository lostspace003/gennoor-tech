"""Finishes a red news Short: a music bed made here, the voice laid over it, the cover and the captions.

    python scripts/show/really/finish.py really-01

Reads .work/really-01.voice.wav and .timing.json (house_voice.py), .work/really/really-01.silent.mp4 and .cover.png
(render.mjs). Writes .work/really/really-01.mp4, -cover.jpg and .vtt.

The music is a few sine waves and a soft pulse, made by this script: nothing is sampled or downloaded, so there is no
licence question. It is lower and tenser than the Course Factory bed, to fit news, and it ducks under the voice.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
HERE = Path(__file__).resolve().parent
WORK = HERE.parent / ".work"
OUT = WORK / "really"
name = sys.argv[1]
T = json.loads((WORK / f"{name}.timing.json").read_text(encoding="utf-8"))
DUR = T["duration"]
END_AT = None
spec = json.loads((HERE.parent / "narration" / f"{name}.json").read_text(encoding="utf-8"))
for ln in spec["lines"]:
    if ln.get("end"):
        END_AT = next(x["start"] for x in T["lines"] if x["id"] == ln["id"])
        break
END_AT = END_AT or DUR - 6
RNG = np.random.default_rng(7)
NAMES = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
hz = lambda n: 440.0 * 2 ** ((NAMES[n[:-1]] + 12 * (int(n[-1]) + 1) - 69) / 12)


def env(n, a, r):
    e = np.ones(n)
    a, r = min(int(a * SR), n // 2), min(int(r * SR), n // 2)
    e[:a] = np.linspace(0, 1, a) ** 1.5
    e[n - r:] = np.linspace(1, 0, r) ** 1.5
    return e


def tone(f, secs, level, a=0.8, r=1.2, harm=(1, 0.35, 0.12)):
    n = int(secs * SR)
    t = np.arange(n) / SR
    y = sum(h * np.sin(2 * np.pi * f * (k + 1) * t + RNG.uniform(0, 6)) for k, h in enumerate(harm))
    return y * env(n, a, r) * level


def music():
    n = int((DUR + 0.5) * SR)
    y = np.zeros(n)
    t = np.arange(n) / SR
    # a low drone that breathes
    y += 0.05 * (np.sin(2 * np.pi * hz("A1") * t) + 0.6 * np.sin(2 * np.pi * hz("E2") * t)) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.11 * t))
    # chords, four bars each: A minor, F, C, G
    bar = 60 / 92 * 4
    chords = [["A2", "C3", "E3"], ["F2", "A2", "C3"], ["C3", "E3", "G3"], ["G2", "B2", "D3"]]
    k, s = 0, 0.0
    while s < END_AT:
        secs = min(bar * 2, END_AT - s + 1.5)
        for note in chords[k % 4]:
            seg = tone(hz(note), secs, 0.035, a=1.2, r=1.4)
            a = int(s * SR)
            y[a:a + len(seg)] += seg[: n - a]
        s += bar * 2
        k += 1
    # a soft pulse on every beat, a clock that keeps going
    beat = 60 / 92
    s = 0.0
    click = tone(hz("A4"), 0.09, 0.05, a=0.003, r=0.08, harm=(1, 0.5)) + RNG.normal(0, 0.012, int(0.09 * SR)) * env(int(0.09 * SR), 0.002, 0.07)
    while s < END_AT:
        a = int(s * SR)
        y[a:a + len(click)] += click[: n - a]
        s += beat
    # the end: the home chord and a bell, four notes
    for note in ["A2", "E3", "A3", "C4"]:
        seg = tone(hz(note), DUR - END_AT + 0.5, 0.05, a=0.6, r=2.5)
        a = int(END_AT * SR)
        y[a:a + len(seg)] += seg[: n - a]
    for i, note in enumerate(["E5", "A5", "C6", "E6"]):
        seg = tone(hz(note), 2.2, 0.05, a=0.005, r=2.0, harm=(1, 0.2))
        a = int((END_AT + 0.4 + i * 0.28) * SR)
        y[a:a + len(seg)] += seg[: max(0, n - a)]
    # a little room
    d = int(0.083 * SR)
    wet = np.zeros_like(y)
    wet[d:] += 0.3 * y[:-d]
    wet[2 * d:] += 0.15 * y[:-2 * d]
    y = (y + wet) * env(n, 0.8, 1.5)
    y = y / max(1e-9, np.abs(y).max()) * 0.5
    stereo = np.stack([y, np.roll(y, int(0.011 * SR))], axis=1)
    with wave.open(str(OUT / f"{name}.music.wav"), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((stereo * 32767).astype("<i2").tobytes())


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *map(str, args)], check=True)


def vtt():
    def ts(x):
        h, m = int(x // 3600), int(x % 3600 // 60)
        return f"{h:02d}:{m:02d}:{x % 60:06.3f}"
    cues = []
    for ln in T["lines"]:
        ws = ln["words"]
        chunk = []
        for w in ws:
            chunk.append(w)
            if len(" ".join(x["w"] for x in chunk)) > 36 or w is ws[-1]:
                cues.append((chunk[0]["start"], chunk[-1]["end"] + 0.15, " ".join(x["w"] for x in chunk)))
                chunk = []
    body = "WEBVTT\n\n" + "\n\n".join(f"{ts(a)} --> {ts(b)}\n{txt}" for a, b, txt in cues) + "\n"
    (OUT / f"{name}.vtt").write_text(body, encoding="utf-8")


music()
voice = WORK / f"{name}.voice.wav"
silent = OUT / f"{name}.silent.mp4"
mix = ("[1:a]aresample=48000,pan=stereo|c0=c0|c1=c0,asplit=2[v][key];"
       "[2:a]aresample=48000,volume=0.9[m];"
       "[m][key]sidechaincompress=threshold=0.025:ratio=4:attack=50:release=600:makeup=1[bed];"
       "[v][bed]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
ff("-i", silent, "-i", voice, "-i", OUT / f"{name}.music.wav", "-filter_complex", mix, "-map", "0:v", "-map", "[a]",
   "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", 48000, "-t", DUR, "-movflags", "+faststart", OUT / f"{name}.mp4")
ff("-i", OUT / f"{name}.cover.png", "-q:v", 2, OUT / f"{name}-cover.jpg")
vtt()
print(f"[done] {OUT / (name + '.mp4')}  {DUR:.1f}s")
