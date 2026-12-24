"""The chosen takes mastered together, as the films are, then cut into one WAV per line.

    python scripts/show/metro/master.py <takes folder> <picks.json: {"o1": "o1.2", ...}> <out folder>
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import house_voice as hv  # noqa: E402

takes, picks, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
LEAD, TAIL, GAP = 0.12, 0.25, 0.7
parts, marks, t = [], {}, 0
for code, name in picks.items():
    y, sr = sf.read(takes / f"{name}.flac", dtype="float32")
    y = y / 0.6                                              # record.py leaves headroom
    loud = np.where(np.abs(y) > hv.LOUD)[0]
    y = y[max(0, loud[0] - int(0.06 * sr)):loud[-1] + int(0.12 * sr)].copy()
    f = int(0.02 * sr)                                       # soft ends, so no line starts or stops with a click
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    pad = np.zeros(int(GAP / 2 * sr), np.float32)
    marks[code] = ((t + len(pad)) / sr, (t + len(pad) + len(y)) / sr)
    parts += [pad, y, pad]
    t += len(y) + 2 * len(pad)
with tempfile.TemporaryDirectory() as td:
    hv.master_to(np.concatenate(parts), sr, Path(td) / "all.wav")
    m, sr = sf.read(Path(td) / "all.wav", dtype="float32")


def lufs(path):
    e = subprocess.run([hv.FFMPEG, "-hide_banner", "-nostats", "-i", str(path), "-af", "apad=pad_dur=1,ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(e.rsplit("I:", 1)[1].split("LUFS")[0])


for code, (a, b) in marks.items():
    y = m[int((a - LEAD) * sr):int((b + TAIL - 0.12) * sr)].copy()
    f = int(0.02 * sr)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    p = out / f"{code}.wav"
    sf.write(p, y, sr, subtype="PCM_16")
    got = lufs(p)
    raw = out / f".{code}.wav"                               # every line at the same loudness, peaks held at -1.5 dB
    p.rename(raw)
    hv.ff("-i", raw, "-af", f"volume={-16 - got:.2f}dB,alimiter=limit=0.84:level=false", "-ar", sr, "-ac", 1, "-c:a", "pcm_s16le", p)
    raw.unlink()
    print(code, f"{len(y) / sr:.2f}s", f"{got:.1f} -> {lufs(p):.1f} LUFS")
