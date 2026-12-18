"""Finishes a news Short: its own music, its own sound effects, the voice over them, the cover and the captions.

    python scripts/show/really/finish.py really-01

Reads .work/really-01.voice.wav and .timing.json (house_voice.py), .work/really/really-01.silent.mp4, .cover.png and
.events.json (render.mjs), and the narration's "music" (key, mode, speed, and which instruments). Writes
.work/really/really-01.mp4, -cover.jpg, .vtt and audio-sources.txt.

Every sound is made here, from sine waves and noise, by this script: nothing is sampled or downloaded, so there is no
licence question (owner, 17 December 2026: no copyright issue on the sound). Each Short gets its own key, mode, speed,
instruments and drum pattern, and its sound effects land where the picture moves (render.mjs writes when).
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
HERE = Path(__file__).resolve().parent
WORK = Path(__import__("os").environ.get("WORK", HERE.parent / ".work"))
OUT = WORK / "really"
name = sys.argv[1]
T = json.loads((WORK / f"{name}.timing.json").read_text(encoding="utf-8"))
EV = json.loads((OUT / f"{name}.events.json").read_text(encoding="utf-8"))
spec = json.loads((HERE.parent / "narration" / f"{name}.json").read_text(encoding="utf-8"))
MU = spec["music"]
DUR = T["duration"]
N = int((DUR + 0.6) * SR)
starts = {x["id"]: x["start"] for x in T["lines"]}
END_AT = next((starts[l["id"]] for l in spec["lines"] if l.get("end") is True), DUR - 7)
Q_AT = next((starts[l["id"]] for l in spec["lines"] if l.get("style") == "question"), END_AT - 5)
DARK = [(starts[l["id"]], starts[spec["lines"][i + 1]["id"]] if i + 1 < len(spec["lines"]) else DUR) for i, l in enumerate(spec["lines"]) if l.get("mood") == "dark"]
SEED = int(name[-2:])
RNG = np.random.default_rng(SEED * 101)

# ---------- notes ----------
NOTE = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}
MODES = {"major": [0, 2, 4, 5, 7, 9, 11], "minor": [0, 2, 3, 5, 7, 8, 10], "dorian": [0, 2, 3, 5, 7, 9, 10], "phrygian": [0, 1, 3, 5, 7, 8, 10],
         "lydian": [0, 2, 4, 6, 7, 9, 11], "harmonic": [0, 2, 3, 5, 7, 8, 11]}
PROG = {"major": [0, 4, 5, 3], "minor": [0, 5, 2, 6], "dorian": [0, 3, 0, 6], "phrygian": [0, 1, 0, 6], "lydian": [0, 1, 0, 4], "harmonic": [0, 3, 4, 0]}
ROOT = NOTE[MU["key"]]
SCALE = MODES[MU["mode"]]
BEAT = 60 / MU["bpm"]
BAR = BEAT * 4


def midi(degree, octave):
    """The scale degree (0 = the key note, may run past 7) in an octave, as a MIDI number."""
    o, d = divmod(degree, 7)
    return 12 * (octave + 1 + o) + ROOT + SCALE[d]


hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
t_of = lambda n: np.arange(n) / SR


def env(n, a, d, s=0.0, r=0.05):
    """Attack, then a fall to the sustain level, then a release at the end."""
    e = np.ones(n) * s
    a, r = max(1, min(int(a * SR), n)), max(1, min(int(r * SR), n))
    e[:a] = np.linspace(0, 1, a)
    k = np.arange(n - a)
    e[a:] = s + (1 - s) * np.exp(-k / max(1, d * SR))
    e[n - r:] *= np.linspace(1, 0, r)
    return e


def lowpass(y, cut):
    """A soft low-pass by FFT (enough for music beds; no filter state to carry)."""
    Y = np.fft.rfft(y)
    f = np.fft.rfftfreq(len(y), 1 / SR)
    return np.fft.irfft(Y / np.sqrt(1 + (f / cut) ** 4), len(y))


def bandpass(y, lo, hi):
    Y = np.fft.rfft(y)
    f = np.fft.rfftfreq(len(y), 1 / SR)
    return np.fft.irfft(Y / np.sqrt(1 + (f / hi) ** 4) / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4), len(y))


def voice(kind, f, secs, vel=1.0):
    """One note of an instrument made of sines (and noise for a little air)."""
    n = max(1, int(secs * SR))
    t = t_of(n)
    w = 2 * np.pi * f * t
    if kind == "rhodes":
        y = np.sin(w + 1.6 * np.sin(w) * np.exp(-t * 3)) * env(n, 0.004, 0.9, 0.25, 0.2)
    elif kind == "marimba":
        y = (np.sin(w) + 0.35 * np.sin(4 * w) * np.exp(-t * 18)) * env(n, 0.002, 0.28, 0, 0.05)
    elif kind == "bell":
        y = (np.sin(w + 2.2 * np.sin(3.5 * w) * np.exp(-t * 2.2)) * env(n, 0.002, 1.2, 0, 0.3))
    elif kind == "glass":
        y = (np.sin(w) + 0.4 * np.sin(3.01 * w) * np.exp(-t * 4) + 0.15 * np.sin(5.4 * w) * np.exp(-t * 7)) * env(n, 0.01, 1.4, 0.1, 0.4)
    elif kind == "square":
        y = lowpass(np.sign(np.sin(w)) * 0.5, 2600) * env(n, 0.003, 0.14, 0.15, 0.05)
    elif kind == "saw":
        y = lowpass(2 * ((f * t) % 1) - 1, 1800 + 1200 * vel) * 0.55 * env(n, 0.005, 0.2, 0.3, 0.06)
    elif kind == "pluck":
        y = sum(np.sin(k * w) * np.exp(-t * (5 + 3 * k)) / k for k in range(1, 7)) * env(n, 0.002, 2, 1, 0.05)
    elif kind == "piano":
        y = sum(np.sin(k * w * (1 + 0.0004 * k * k)) * np.exp(-t * (1.4 + 1.1 * k)) / k ** 1.3 for k in range(1, 8)) * env(n, 0.003, 3, 1, 0.12)
    else:
        y = np.sin(w) * env(n, 0.01, 0.5, 0.2, 0.1)
    return y * vel


def pad_chord(kind, notes, secs):
    n = int(secs * SR)
    t = t_of(n)
    y = np.zeros(n)
    for m in notes:
        f = hz(m)
        if kind == "strings":
            for det in (-0.12, 0, 0.13):
                ff = f * 2 ** (det / 12)
                y += 2 * ((ff * t + RNG.uniform()) % 1) - 1
            y = y
        elif kind == "warm":
            y += 2 * np.abs(2 * ((f * t) % 1) - 1) - 1 + 0.3 * np.sin(2 * np.pi * f * 2 * t)
        elif kind == "airy":
            y += np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2 * t + 1) + 0.2 * np.sin(2 * np.pi * f * 4 * t)
        elif kind == "dark":
            y += 2 * ((f / 2 * t + RNG.uniform()) % 1) - 1
        elif kind == "space":
            y += np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * 0.3 * t)) + 0.3 * np.sin(2 * np.pi * f * 3 * t)
        else:  # thin
            y += np.sin(2 * np.pi * f * 2 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 4 * t))
    cut = {"strings": 1400, "warm": 1600, "dark": 700, "space": 3000, "airy": 5000}.get(kind, 4000)
    y = lowpass(y, cut) if kind in ("strings", "warm", "dark") else y
    return y / max(1, len(notes)) * env(n, min(1.2, secs / 3), 99, 1, min(1.2, secs / 3))


def add(buf, at, y, gain=1.0):
    a = int(at * SR)
    if a >= len(buf) or a + len(y) <= 0:
        return
    if a < 0:
        y, a = y[-a:], 0
    m = min(len(y), len(buf) - a)
    buf[a:a + m] += y[:m] * gain


# ---------- drums, made of noise and sines ----------
def kick(depth=1.0):
    n = int(0.42 * SR)
    t = t_of(n)
    f = 46 + 110 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * depth


def snare(bright=1.0):
    n = int(0.25 * SR)
    t = t_of(n)
    return (bandpass(RNG.normal(0, 1, n), 900, 6000 * bright) * 0.6 + np.sin(2 * np.pi * 190 * t) * 0.5) * np.exp(-t * 18)


def hat(open_=False):
    n = int((0.22 if open_ else 0.05) * SR)
    return bandpass(RNG.normal(0, 1, n), 7000, 16000) * np.exp(-t_of(n) * (9 if open_ else 70)) * 0.5


def brush():
    n = int(0.3 * SR)
    t = t_of(n)
    return bandpass(RNG.normal(0, 1, n), 2500, 9000) * np.sin(np.pi * t / 0.3) ** 2 * 0.35


def rim():
    n = int(0.06 * SR)
    return (np.sin(2 * np.pi * 1700 * t_of(n)) + bandpass(RNG.normal(0, 1, n), 2000, 8000)) * np.exp(-t_of(n) * 60) * 0.4


def drums_track(style, start, end):
    y = np.zeros(N)
    if style == "none":
        return y
    K, S, Hc, Ho, B, R = kick(), snare(), hat(), hat(True), brush(), rim()
    s16 = BEAT / 4
    b = 0
    t = start
    while t < end:
        for step in range(16):
            at = t + step * s16
            if at >= end:
                break
            sw = s16 * 0.18 if step % 2 and style in ("brush", "soft", "march") else 0
            at += sw
            if style == "soft":
                if step in (0, 10): add(y, at, K, 0.7)
                if step in (4, 12): add(y, at, R, 0.5)
                if step % 4 == 2: add(y, at, Hc, 0.25)
            elif style == "brush":
                if step in (0, 8): add(y, at, K, 0.45)
                if step % 4 == 0: add(y, at, B, 0.6)
                if step in (4, 12): add(y, at, S, 0.25)
            elif style == "pop":
                if step in (0, 6, 8): add(y, at, K, 0.8)
                if step in (4, 12): add(y, at, S, 0.5)
                if step % 2 == 0: add(y, at, Hc, 0.3 if step % 4 else 0.45)
            elif style == "pulse":
                if step in (0, 3): add(y, at, K, 0.9 if step == 0 else 0.55)
                if step == 8: add(y, at, Ho, 0.15)
            elif style == "tick":
                add(y, at, Hc, 0.2 + 0.15 * (step % 4 == 0))
                if step in (0, 8): add(y, at, K, 0.55)
                if step in (4, 12): add(y, at, R, 0.5)
            elif style == "alarm":
                if step % 4 == 0: add(y, at, K, 0.8)
                add(y, at, Hc, 0.25)
                if step in (4, 12): add(y, at, S, 0.45)
            elif style == "glitch":
                if step in (0, 7, 10): add(y, at, K, 0.7)
                if step in (4, 12): add(y, at, R, 0.6)
                if RNG.uniform() < 0.35: add(y, at, Hc, RNG.uniform(0.1, 0.4))
            elif style == "march":
                if step in (0, 8): add(y, at, K, 0.6)
                if step in (4, 12, 14, 15): add(y, at, S, 0.35 if step > 12 else 0.5)
            elif style == "drive":
                if step % 4 == 0: add(y, at, K, 0.9)
                if step % 4 == 2: add(y, at, Ho, 0.25)
                if step in (4, 12): add(y, at, S, 0.55)
        t += BAR
        b += 1
    return y


# ---------- the music ----------
def music():
    y = np.zeros(N)
    prog = PROG[MU["mode"]]
    lead, padk, bass = MU["lead"], MU["pad"], MU["bass"]
    # the bed starts with the hook, thin; the beat comes in with the second line; it stops for the question;
    # the end gets the home chord, rising notes and a soft hit
    second = T["lines"][1]["start"] if len(T["lines"]) > 1 else 2.0
    bars = int(np.ceil(END_AT / BAR)) + 1
    pattern = [[0, 2, 4, 7, 4, 2, 0, 4], [0, 4, 2, 4, 7, 4, 2, 4], [4, 2, 0, 2, 4, 7, 9, 7], [0, 2, 4, 2, 0, 4, 7, 4]][SEED % 4]
    for b in range(bars):
        s = b * BAR
        if s >= END_AT:
            break
        deg = prog[b % len(prog)]
        chord = [midi(deg, 3), midi(deg + 2, 3), midi(deg + 4, 3)]
        secs = min(BAR + 0.6, END_AT - s + 1.2)
        add(y, s, pad_chord(padk, chord, secs), 0.11)
        # bass
        if bass == "drone":
            add(y, s, voice("glass", hz(midi(0, 1)), secs) * 0.6, 0.18)
        else:
            for k in range(4 if bass in ("pluck", "saw") else 1):
                at = s + k * BEAT
                if at > END_AT: break
                kind = {"sub": "rhodes", "pluck": "pluck", "saw": "saw"}[bass]
                n = voice(kind, hz(midi(deg, 2 if bass == "sub" else 2)), BEAT * (4 if bass == "sub" else 0.9))
                add(y, at, lowpass(n, 600) if bass == "sub" else n, 0.2 if bass == "sub" else 0.13)
        # the lead: an arpeggio in eighths, from the second line, quieter in the dark parts
        if s + BAR > second:
            for k, p in enumerate(pattern):
                at = s + k * BEAT / 2
                if at < second or at > Q_AT - 0.2 and at < END_AT:
                    continue
                dark = any(a <= at < b2 for a, b2 in DARK)
                note = midi(deg + p, 4 if lead not in ("bell", "glass") else 5)
                add(y, at, voice(lead, hz(note), BEAT * (2.5 if lead in ("bell", "glass", "piano", "rhodes") else 0.7), 0.8 if k % 2 else 1.0), (0.05 if dark else 0.075))
    # drums: from the second line to the question
    dr = drums_track(MU["drums"], second - (second % BEAT), Q_AT - 0.1)
    for a, b2 in DARK:  # the beat thins out under bad news
        a, b2 = int(a * SR), int(b2 * SR)
        dr[a:b2] *= 0.55
    y += dr * 0.32
    # under the question: only a held note
    add(y, Q_AT, pad_chord("space", [midi(0, 3), midi(4, 3)], END_AT - Q_AT + 0.6), 0.09)
    # the end: home chord, rising notes, soft hit
    secs = DUR - END_AT + 0.5
    add(y, END_AT, pad_chord(padk, [midi(0, 2), midi(4, 2), midi(0, 3), midi(2, 3)], secs), 0.14)
    add(y, END_AT, kick(1.2), 0.35)
    for i, p in enumerate([0, 2, 4, 7, 9, 11]):
        add(y, END_AT + 0.35 + i * BEAT / 2, voice("bell", hz(midi(p, 5)), 2.4, 0.9), 0.05)
    # a room: three early echoes
    wet = np.zeros_like(y)
    for d, g in ((0.071, 0.28), (0.113, 0.18), (0.197, 0.1)):
        k = int(d * SR)
        wet[k:] += g * y[:-k]
    y = y + wet
    y *= env(N, 0.6, 999, 1, 1.6)
    return y / max(1e-9, np.abs(y).max()) * 0.5


# ---------- the sound effects, where the picture moves ----------
def sfx():
    y = np.zeros(N)
    key = hz(midi(0, 5))
    for e in EV["events"]:
        k, at, g = e["kind"], e["t"], e.get("gain", 1)
        if k == "whoosh":
            n = int(0.5 * SR); t = t_of(n)
            s = bandpass(RNG.normal(0, 1, n), 300, 5000) * np.sin(np.pi * t / 0.5) ** 2
            s = s * (0.6 + 0.4 * np.sin(2 * np.pi * 1.8 * t)); add(y, at - 0.25, s, 0.25 * g)
        elif k == "boom":
            n = int(1.6 * SR); t = t_of(n)
            s = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-t * 6)) / SR) * np.exp(-t * 2.2) + lowpass(RNG.normal(0, 1, n), 300) * np.exp(-t * 5) * 0.6
            add(y, at, s, 0.55 * g)
        elif k == "blip":
            add(y, at, voice("marimba", key * 2 ** ((RNG.integers(0, 3) * 2) / 12), 0.12), 0.05 * g)
        elif k == "tick":
            add(y, at, rim(), 0.35 * g)
        elif k == "ding":
            add(y, at, voice("bell", key * 2, 1.4), 0.22 * g)
        elif k == "stamp":
            add(y, at, kick(1.4), 0.6 * g); add(y, at, snare(0.6), 0.35 * g)
        elif k == "pop":
            n = int(0.09 * SR); t = t_of(n)
            add(y, at, np.sin(2 * np.pi * np.cumsum(500 + 900 * t / 0.09) / SR) * np.exp(-t * 40), 0.3 * g)
        elif k == "type":
            for i in range(6):
                add(y, at + i * 0.09 + RNG.uniform(0, 0.03), rim(), 0.18 * g)
        elif k == "swell":
            n = int(1.0 * SR); t = t_of(n)
            add(y, at, bandpass(RNG.normal(0, 1, n), 400, 3000) * (t / 1.0) ** 2 * np.exp(-np.maximum(0, t - 0.85) * 30), 0.18 * g)
        elif k == "paper":
            n = int(0.35 * SR); t = t_of(n)
            add(y, at, bandpass(RNG.normal(0, 1, n), 1500, 7000) * np.exp(-t * 9) * (1 + np.sin(2 * np.pi * 40 * t)) / 2, 0.3 * g)
        elif k == "riser":
            n = int(1.2 * SR); t = t_of(n)
            s = np.sin(2 * np.pi * np.cumsum(key / 4 * 2 ** (t * 2)) / SR) * 0.5 + bandpass(RNG.normal(0, 1, n), 1000, 8000) * 0.5
            add(y, at, s * (t / 1.2) ** 2, 0.22 * g)
        elif k == "chime":
            for i, p in enumerate([0, 4, 7]):
                add(y, at + i * 0.12, voice("glass", hz(midi(p, 5)), 1.6), 0.12 * g)
        elif k == "click":
            n = int(0.03 * SR); add(y, at, RNG.normal(0, 1, n) * np.exp(-t_of(n) * 200), 0.35 * g)
        elif k == "bell":
            add(y, at, voice("bell", hz(midi(4, 5)), 1.2), 0.2 * g); add(y, at + 0.16, voice("bell", hz(midi(0, 6)), 1.4), 0.2 * g)
    return y


def write(path, y):
    stereo = np.stack([y, np.roll(y, int(0.009 * SR))], axis=1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((np.clip(stereo, -1, 1) * 32767).astype("<i2").tobytes())


def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *map(str, args)], check=True)


def vtt():
    def ts(x):
        return f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{x % 60:06.3f}"
    cues = []
    for ln in T["lines"]:
        ws, chunk = ln["words"], []
        for w in ws:
            chunk.append(w)
            if len(" ".join(x["w"] for x in chunk)) > 36 or w is ws[-1]:
                cues.append((chunk[0]["start"], chunk[-1]["end"] + 0.15, " ".join(x["w"] for x in chunk)))
                chunk = []
    (OUT / f"{name}.vtt").write_text("WEBVTT\n\n" + "\n\n".join(f"{ts(a)} --> {ts(b)}\n{t}" for a, b, t in cues) + "\n", encoding="utf-8")


write(OUT / f"{name}.music.wav", music())
fx = sfx()
write(OUT / f"{name}.sfx.wav", fx / max(1e-9, np.abs(fx).max()) * 0.6)
mix = ("[1:a]aresample=48000,pan=stereo|c0=c0|c1=c0,asplit=2[v][key];"
       "[2:a]aresample=48000,volume=0.85[m];"
       "[m][key]sidechaincompress=threshold=0.025:ratio=4:attack=50:release=600:makeup=1[bed];"
       "[3:a]aresample=48000,volume=0.55[fx];"
       "[v][bed][fx]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]")
ff("-i", OUT / f"{name}.silent.mp4", "-i", WORK / f"{name}.voice.wav", "-i", OUT / f"{name}.music.wav", "-i", OUT / f"{name}.sfx.wav",
   "-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", 48000, "-t", DUR,
   "-movflags", "+faststart", OUT / f"{name}.mp4")
ff("-i", OUT / f"{name}.cover.png", "-q:v", 2, OUT / f"{name}-cover.jpg")
vtt()
(OUT / f"{name}.audio-sources.txt").write_text(
    f"Audio of {name}, and where each part comes from\n\n"
    f"Voice: the house voice (Chatterbox TTS, MIT licence), made for this Short by scripts/show/house_voice.py.\n"
    f"Music: made by scripts/show/really/finish.py from sine waves and noise, in {MU['key']} {MU['mode']} at {MU['bpm']} beats a minute "
    f"({MU['lead']} lead, {MU['pad']} pad, {MU['bass']} bass, {MU['drums']} drums). Nothing sampled, nothing downloaded.\n"
    f"Sound effects: {len(EV['events'])} sounds made by the same script from sine waves and noise, placed where the picture moves.\n"
    "No third-party music or sound is used, so there is no copyright claim to expect on the sound.\n", encoding="utf-8")
print(f"[done] {OUT / (name + '.mp4')}  {DUR:.1f}s")
