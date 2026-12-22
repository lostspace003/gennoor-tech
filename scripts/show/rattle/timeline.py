"""Timing for the Rattle film: puts the voiced lines in a row with our own gaps and answers "when is this word said".

    python timeline.py assemble <voice-dir> <out-dir>   cut each line out of the six voiced parts and lay them in a row
    (without voice files, Timeline.estimate() gives a timing from word counts, for drafts)
"""
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
NARR = HERE.parent / "narration"
PART_STARTS = {1, 5, 10, 15, 20, 25, 34, 41, 46, 51, 54}
LEAD = 2.0       # picture and soft music before the first word
GAP = 0.75       # between lines
PART_GAP = 1.5   # before the first line of a part
END_CARD = 13.0  # after the last line
SR = 48000
TEMPO = 0.95     # the voice a touch slower than it was read, calmer and nearer the original's length


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower())


def narration():
    lines = []
    for i in range(1, 7):
        spec = json.loads((NARR / f"rattle-p{i}.json").read_text(encoding="utf-8"))
        for ln in spec["lines"]:
            lines.append({"n": int(ln["id"][1:]), "id": ln["id"], "text": ln.get("words") or ln["text"], "part": i})
    return lines


class Timeline:
    def __init__(self, data):
        self.duration = data["duration"]
        self.lines = {ln["n"]: ln for ln in data["lines"]}

    @classmethod
    def load(cls, path):
        return cls(json.loads(Path(path).read_text(encoding="utf-8")))

    @classmethod
    def estimate(cls, wps=2.05):
        t, out = LEAD, []
        for ln in narration():
            if ln["n"] in PART_STARTS and ln["n"] != 1:
                t += PART_GAP - GAP
            ws = ln["text"].split()
            d = len(ws) / wps
            step = d / len(ws)
            out.append({**ln, "start": t, "end": t + d,
                        "words": [{"w": w, "start": t + i * step, "end": t + (i + 0.8) * step} for i, w in enumerate(ws)]})
            t += d + GAP
        return cls({"duration": t - GAP + END_CARD, "lines": out})

    def start(self, n):
        return self.lines[n]["start"]

    def end(self, n):
        return self.lines[n]["end"]

    def w(self, n, word, occ=0, at="start"):
        """When the given word of line n is said (its occ-th appearance)."""
        target, seen = norm(word), 0
        for x in self.lines[n]["words"]:
            if norm(x["w"]).startswith(target):
                if seen == occ:
                    return x[at]
                seen += 1
        raise KeyError(f"line {n}: no '{word}' #{occ} in: {self.lines[n]['text']}")

    def speaking(self, t):
        """0..1, roughly how loud the voice is at time t (for mouths and ducking)."""
        for ln in self.lines.values():
            if ln["start"] <= t <= ln["end"]:
                return 1.0
        return 0.0


def assemble(vdir, out):
    import numpy as np
    import soundfile as sf
    vdir, out = Path(vdir), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    pieces, lines = [], []
    for i in range(1, 7):
        timing = json.loads((vdir / f"rattle-p{i}.timing.json").read_text(encoding="utf-8"))
        raw = out / f"p{i}.48k.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(vdir / f"rattle-p{i}.voice.wav"), "-af", f"atempo={TEMPO}", "-ar", str(SR), "-ac", "1", str(raw)], check=True)
        y, sr = sf.read(raw, dtype="float32")
        for ln in timing["lines"]:
            ln = {**ln, "start": ln["start"] / TEMPO, "end": ln["end"] / TEMPO,
                  "words": [{**x, "start": x["start"] / TEMPO, "end": x["end"] / TEMPO} for x in ln["words"]]}
            a, b = int((ln["start"] - 0.03) * sr), int((ln["end"] + 0.12) * sr)
            seg = y[max(a, 0):b].copy()
            f = int(0.02 * sr)
            seg[:f] *= np.linspace(0, 1, f)
            seg[-f:] *= np.linspace(1, 0, f)
            pieces.append((int(ln["id"][1:]), seg, ln, ln["start"] - 0.03))
    t, track = LEAD, []
    for n, seg, ln, off in pieces:
        if n in PART_STARTS and n != 1:
            t += PART_GAP - GAP
        track.append((t, seg))
        shift = t - off
        lines.append({"n": n, "id": ln["id"], "text": ln["text"], "start": round(ln["start"] + shift, 3), "end": round(ln["end"] + shift, 3),
                      "words": [{"w": w["w"], "start": round(w["start"] + shift, 3), "end": round(w["end"] + shift, 3)} for w in ln["words"]]})
        t += len(seg) / SR + GAP
    total = t - GAP + END_CARD
    mix = np.zeros(int(total * SR) + SR, np.float32)
    for at, seg in track:
        i = int(at * SR)
        mix[i:i + len(seg)] += seg
    sf.write(out / "voice.wav", mix, SR)
    (out / "timing.json").write_text(json.dumps({"duration": round(total, 3), "lines": lines}, indent=1), encoding="utf-8")
    print(f"voice {total:.1f}s, {len(lines)} lines -> {out}")


if __name__ == "__main__":
    if sys.argv[1:2] == ["assemble"]:
        assemble(sys.argv[2], sys.argv[3])
    else:
        T = Timeline.estimate()
        print(f"estimated {T.duration:.1f}s")
