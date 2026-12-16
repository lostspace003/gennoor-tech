"""Voices a film's narration WITHOUT the Course Factory: the course voice imitated from lines it already recorded.

    python scripts/show/voice-sample.py notes

For when the Course Factory voice project (voice.py) cannot be reached, as on a cloud machine. The owner asked for it on
16 December 2026 ("use course factory sample to use the voice"). voice.py on the owner's PC stays the real recipe; when a
film can be voiced there, voice it there.

The sample is two lines the Course Factory recorded for the website-assistant film (.work/voice, 14 s together). The model is
Chatterbox (Resemble AI, MIT licence: free to use for anything, nothing to pay, no licence question), run on the CPU. Every
line is listened back to with Whisper (faster-whisper, MIT): up to four takes, and the one heard closest to its words is kept,
as the Course Factory does. The words' times come from that same listening.

Writes the same files as voice.py, so build.mjs, music.py and mix.py work unchanged:
    .work/<film>.voice.wav  .work/<film>.timing.json  .work/<film>.voice.report.json
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
WORK = HERE / ".work"
film = sys.argv[1] if len(sys.argv) > 1 else "notes"
spec = json.loads((HERE / "narration" / f"{film}.json").read_text(encoding="utf-8"))
SAMPLE = ["70bce5bbff9e70", "9698e6a70d83cf"]      # "In testing, the assistant ..." and "Now plain code checks the answer ..."
TAKES = 4


def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)


norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower().replace("-", " ")).split()


def distance(a: list[str], b: list[str]) -> int:
    """Words that differ between what was meant and what was heard (edit distance in words)."""
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (x != y))
    return d[-1]


tmp = Path(tempfile.mkdtemp())
# ---- the sample: the two lines, joined with a short breath, at 24 kHz mono
parts = []
for k in SAMPLE:
    y, sr = sf.read(WORK / "voice" / f"{k}.wav", dtype="float32")
    parts += [y if y.ndim == 1 else y.mean(1), np.zeros(int(0.35 * sr), np.float32)]
sf.write(tmp / "sample-raw.wav", np.concatenate(parts), sr)
ff("-i", tmp / "sample-raw.wav", "-ar", 24000, "-ac", 1, tmp / "sample.wav")

import torch  # noqa: E402
from chatterbox.tts import ChatterboxTTS  # noqa: E402
from faster_whisper import WhisperModel  # noqa: E402

torch.set_num_threads(max(1, torch.get_num_threads()))
tts = ChatterboxTTS.from_pretrained(device="cpu")
ear = WhisperModel("small.en", device="cpu", compute_type="int8")
SR = tts.sr

lines_out, report = [], {"film": film, "lines": len(spec["lines"]), "voice": "imitated from Course Factory lines (Chatterbox)", "takes": {}, "imperfect": []}
for ln in spec["lines"]:
    best = None
    for take in range(TAKES):
        torch.manual_seed(1000 + take)
        wav = tts.generate(ln["text"], audio_prompt_path=str(tmp / "sample.wav"), exaggeration=0.45, cfg_weight=0.5, temperature=0.75)
        y = wav.squeeze(0).cpu().numpy().astype(np.float32)
        # trim the silence the model leaves at both ends
        loud = np.where(np.abs(y) > 0.012)[0]
        if len(loud):
            y = y[max(0, loud[0] - int(0.06 * SR)):loud[-1] + int(0.12 * SR)]
        sf.write(tmp / "take.wav", y, SR)
        segs, _ = ear.transcribe(str(tmp / "take.wav"), language="en", word_timestamps=True, beam_size=5)
        words = [w for s in segs for w in s.words]
        miss = distance(norm(ln["text"]), norm(" ".join(w.word for w in words)))
        print(f"  {ln['id']} take {take + 1}: {miss} word(s) off, {len(y) / SR:.1f}s", flush=True)
        if best is None or miss < best[0]:
            best = (miss, y, words)
        if miss == 0:
            break
    miss, y, heard = best
    report["takes"][ln["id"]] = take + 1
    if miss:
        report["imperfect"].append({"line": ln["id"], "text": ln["text"], "heard": " ".join(w.word.strip() for w in heard), "words_off": miss})
    # the narration's own words, laid on the times Whisper heard (same count: one to one; otherwise spread evenly over the line)
    said = ln["text"].split()
    if len(heard) == len(said):
        times = [(w.start, w.end) for w in heard]
    else:
        n, L = len(said), len(y) / SR
        times = [(L * i / n, L * (i + 0.9) / n) for i in range(n)]
    lines_out.append((ln, y, [{"w": w, "start": float(a), "end": float(b)} for w, (a, b) in zip(said, times)]))

# ---- on the film's clock: lead, each line, its pad, tail (as voice.py)
t, timing, track = float(spec.get("lead", 1.0)), [], []
for ln, y, words in lines_out:
    timing.append({"id": ln["id"], "text": ln["text"], "start": round(t, 3), "end": round(t + len(y) / SR, 3),
                   "words": [{"w": w["w"], "start": round(t + w["start"], 3), "end": round(t + w["end"], 3)} for w in words]})
    track.append((t, y))
    t += len(y) / SR + float(ln.get("pad", 0.45))
total = t + float(spec.get("tail", 2.5))
mix = np.zeros(int(total * SR) + 1, np.float32)
for start, y in track:
    a = int(start * SR)
    mix[a:a + len(y)] += y
sf.write(tmp / "raw.wav", mix, SR)
# mastering, close to the course chain: rumble out, a little warmth, gentle compression, -16 LUFS, 44.1 kHz mono
ff("-i", tmp / "raw.wav", "-af", "highpass=f=70,equalizer=f=180:t=q:w=1:g=1.5,acompressor=threshold=0.1:ratio=2.5:attack=8:release=120,loudnorm=I=-16:TP=-1.5:LRA=7",
   "-ar", 44100, "-ac", 1, WORK / f"{film}.voice.wav")
(WORK / f"{film}.timing.json").write_text(json.dumps({"film": film, "duration": round(total, 3), "sr": 44100, "lines": timing}, indent=1), encoding="utf-8")
(WORK / f"{film}.voice.report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
print(f"[done] {film}: {total:.1f}s", json.dumps(report), flush=True)
