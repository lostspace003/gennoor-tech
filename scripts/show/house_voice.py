"""The house voice: how every narration is voiced from 16 December 2026 on, films, Shorts and Course Factory lessons alike.

    python scripts/show/house_voice.py <film>                 narration/<film>.json -> the same three files voice.py writes
    python scripts/show/house_voice.py --line "Some words."   one line, mastered, to .work/house-voice/line.wav (to listen)

The owner heard the AB-620 Short and asked for exactly this from now on (16 December 2026: "the voice, the pitch ...
everything is so perfect ... update the way the voice will be generated in future via the Course Factory"). HOUSE-STYLE.md
says how a script is written for it and how the Course Factory uses it.

How it works
- The voice is the course voice, imitated from two lines the Course Factory recorded (voice-reference/house-voice.wav,
  14 s: "In testing, the assistant ..." and "Now plain code checks the answer ...", joined with a short breath, 24 kHz mono).
- The model is Chatterbox (Resemble AI, MIT licence: free for any use, no service, nothing paid). The settings below are
  the AB-620 Short's: a calm, unhurried read. Lower exaggeration and cfg_weight read calmer and slower.
- Every take is listened back to with Whisper (faster-whisper, MIT). Up to three takes; the one heard closest to its
  words is kept, and the words' times come from that same listening.
- Lines are joined with short pauses (pad, 0.35 s unless a line says otherwise), then mastered as one: rumble out, a little
  warmth, gentle compression, -16 LUFS, 44.1 kHz mono.

A line can be said one way and written another: "text" is what the voice says ("A B six twenty"), "words" how it is
written in the timing, the captions and the scenes' cues ("AB-620").

Each take is kept in .work/house-voice/ under a name made from its words and the settings, so a changed line is the only
one voiced again. Runs on a graphics card when there is one (CUDA), otherwise on the processor.

As a library (the Course Factory):
    import house_voice
    v = house_voice.Voice()                              # loads the model once
    y, words, report = v.say("One line of a lesson.")    # 24 kHz float audio, each word's start and end, how it went
    house_voice.master_to(y, v.sr, "lesson-s1.wav")      # one line on its own, mastered like a film
    house_voice.film("ab620")                            # what the command line does for a film
"""
from __future__ import annotations

import difflib
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
WORK = HERE / ".work"
CACHE = WORK / "house-voice"
REFERENCE = Path(os.environ.get("HOUSE_VOICE_REF", HERE / "voice-reference" / "house-voice.wav"))

# The AB-620 Short's settings (16 December 2026). A film may change them in its narration ("voice": {...}); keep them.
HOUSE = {"exaggeration": 0.35, "cfg_weight": 0.35, "temperature": 0.7, "takes": 3}
PAD, LEAD, TAIL = 0.35, 0.7, 3.0          # pause after a line, silence before the first, after the last (seconds)
SEED = 1000                               # take n is seeded SEED + n, so a line comes out the same every time
LOUD = 0.012                              # what counts as sound when the silence at the ends is cut
MASTER = "highpass=f=70,equalizer=f=180:t=q:w=1:g=1.5,acompressor=threshold=0.1:ratio=2.5:attack=8:release=120,loudnorm=I=-16:TP=-1.5:LRA=7"
FFMPEG = os.environ.get("FFMPEG", "ffmpeg")


def ff(*args):
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *map(str, args)], check=True)


norm = lambda s: re.sub(r"[^a-z0-9 ]", "", s.lower().replace("-", " ")).split()
tok = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())


def distance(a: list[str], b: list[str]) -> int:
    """Words that differ between what was meant and what was heard (edit distance in words)."""
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (x != y))
    return d[-1]


def place_words(said: list[str], heard, length: float) -> list[tuple[float, float]]:
    """The written words laid on the times Whisper heard: one to one when the counts agree, otherwise matched, and a word
    not heard as such is placed evenly between its neighbours."""
    if len(heard) == len(said):
        return [(w.start, w.end) for w in heard]
    a, b = [tok(w) for w in said], [tok(w.word) for w in heard]
    got = {}
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            got[blk.a + k] = (heard[blk.b + k].start, heard[blk.b + k].end)
    times = []
    for i in range(len(said)):
        if i in got:
            times.append(got[i])
            continue
        lo = max([j for j in got if j < i], default=-1)
        hi = min([j for j in got if j > i], default=len(said))
        t0 = got[lo][1] if lo >= 0 else 0.0
        t1 = got[hi][0] if hi < len(said) else length
        step = (t1 - t0) / (hi - lo)
        times.append((t0 + step * (i - lo - 1) + step * 0.1, t0 + step * (i - lo)))
    return times


class Voice:
    """The model and the listener, loaded once."""

    def __init__(self, settings: dict | None = None, device: str | None = None, reference: Path | str = REFERENCE):
        import torch
        from chatterbox.tts import ChatterboxTTS
        from faster_whisper import WhisperModel

        self.settings = {**HOUSE, **(settings or {})}
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.reference = str(reference)
        self.torch = torch
        self.tts = ChatterboxTTS.from_pretrained(device=self.device)
        self.ear = WhisperModel("small.en", device=self.device, compute_type="float16" if self.device == "cuda" else "int8")
        self.sr = self.tts.sr
        ref = hashlib.sha1(Path(reference).read_bytes()).hexdigest()[:8]
        self.stamp = json.dumps({k: self.settings[k] for k in ("exaggeration", "cfg_weight", "temperature")}, sort_keys=True) + ref + self.device
        print(f"[house voice] {self.device}, {self.settings}", flush=True)

    def say(self, text: str, words: str | None = None):
        """One line: (24 kHz float audio, [{w, start, end}], {takes, words_off, heard}). Kept in the cache by its words."""
        written = words or text
        key = hashlib.sha1(f"{text}|{written}|{self.stamp}".encode("utf-8")).hexdigest()[:14]
        wav, meta = CACHE / f"{key}.wav", CACHE / f"{key}.json"
        if wav.exists() and meta.exists():
            m = json.loads(meta.read_text(encoding="utf-8"))
            y, _ = sf.read(wav, dtype="float32")
            return y, m["words"], m["report"]
        best, take = None, 0
        with tempfile.TemporaryDirectory() as td:
            for take in range(int(self.settings["takes"])):
                self.torch.manual_seed(SEED + take)
                out = self.tts.generate(text, audio_prompt_path=self.reference, exaggeration=float(self.settings["exaggeration"]),
                                        cfg_weight=float(self.settings["cfg_weight"]), temperature=float(self.settings["temperature"]))
                y = out.squeeze(0).cpu().numpy().astype(np.float32)
                loud = np.where(np.abs(y) > LOUD)[0]           # cut the silence the model leaves at both ends
                if len(loud):
                    y = y[max(0, loud[0] - int(0.06 * self.sr)):loud[-1] + int(0.12 * self.sr)]
                sf.write(Path(td) / "take.wav", y, self.sr)
                segs, _ = self.ear.transcribe(str(Path(td) / "take.wav"), language="en", word_timestamps=True, beam_size=5)
                heard = [w for s in segs for w in s.words]
                miss = distance(norm(written), norm(" ".join(w.word for w in heard)))
                print(f"  take {take + 1}: {miss} word(s) off, {len(y) / self.sr:.1f}s  {written[:60]}", flush=True)
                if best is None or miss < best[0]:
                    best = (miss, y, heard)
                if miss == 0:
                    break
        miss, y, heard = best
        said = written.split()
        times = place_words(said, heard, len(y) / self.sr)
        out_words = [{"w": w, "start": round(float(a), 3), "end": round(float(b), 3)} for w, (a, b) in zip(said, times)]
        report = {"takes": take + 1, "words_off": miss, "heard": " ".join(w.word.strip() for w in heard)}
        CACHE.mkdir(parents=True, exist_ok=True)
        sf.write(wav, y, self.sr)
        meta.write_text(json.dumps({"text": text, "words": out_words, "report": report}, ensure_ascii=False, indent=1), encoding="utf-8")
        return y, out_words, report


def master_to(y: np.ndarray, sr: int, path: Path | str):
    """Mastered as the films are: rumble out, a little warmth, gentle compression, -16 LUFS, 44.1 kHz mono."""
    with tempfile.TemporaryDirectory() as td:
        sf.write(Path(td) / "raw.wav", y, sr)
        ff("-i", Path(td) / "raw.wav", "-af", MASTER, "-ar", 44100, "-ac", 1, path)


def film(name: str, voice: Voice | None = None) -> dict:
    """Voices narration/<name>.json. Writes .work/<name>.voice.wav, .timing.json and .voice.report.json (as voice.py does),
    so build.mjs, music.py and mix.py work unchanged."""
    path = HERE / "narration" / f"{name}.json"
    spec = json.loads(path.read_text(encoding="utf-8"))
    voice = voice or Voice(spec.get("voice"))
    report = {"film": name, "narration": hashlib.sha256(path.read_bytes()).hexdigest()[:16], "lines": len(spec["lines"]),
              "voice": "house voice (Chatterbox, imitating the Course Factory voice)", "settings": voice.settings, "device": voice.device,
              "takes": {}, "imperfect": []}
    t, timing, track = float(spec.get("lead", LEAD)), [], []
    for ln in spec["lines"]:
        written = ln.get("words") or ln["text"]
        y, words, rep = voice.say(ln["text"], ln.get("words"))
        report["takes"][ln["id"]] = rep["takes"]
        if rep["words_off"]:
            report["imperfect"].append({"line": ln["id"], "text": written, "heard": rep["heard"], "words_off": rep["words_off"]})
        timing.append({"id": ln["id"], "text": written, "start": round(t, 3), "end": round(t + len(y) / voice.sr, 3),
                       "words": [{"w": w["w"], "start": round(t + w["start"], 3), "end": round(t + w["end"], 3)} for w in words]})
        track.append((t, y))
        t += len(y) / voice.sr + float(ln.get("pad", PAD))
    total = t + float(spec.get("tail", TAIL))
    mix = np.zeros(int(total * voice.sr) + 1, np.float32)
    for start, y in track:
        a = int(start * voice.sr)
        mix[a:a + len(y)] += y
    WORK.mkdir(parents=True, exist_ok=True)
    master_to(mix, voice.sr, WORK / f"{name}.voice.wav")
    (WORK / f"{name}.timing.json").write_text(json.dumps({"film": name, "duration": round(total, 3), "sr": 44100, "lines": timing}, indent=1), encoding="utf-8")
    (WORK / f"{name}.voice.report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    print(f"[done] {name}: {total:.1f}s, imperfect lines: {len(report['imperfect'])}", flush=True)
    return report


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--line"] and len(args) > 1:
        v = Voice()
        y, words, rep = v.say(args[1])
        master_to(y, v.sr, CACHE / "line.wav")
        print(json.dumps(rep), "->", CACHE / "line.wav")
    elif args:
        film(args[0])
    else:
        sys.exit(__doc__)
