"""Listens to the finished files, one per line, with two listeners.   python verify.py <folder> <out.json>"""
import json, sys
from pathlib import Path
from faster_whisper import WhisperModel

res = {}
for name in ("small.en", "large-v3-turbo"):
    ear = WhisperModel(name, device="cpu", compute_type="int8")
    for f in sorted(Path(sys.argv[1]).glob("*.flac")):
        segs, _ = ear.transcribe(str(f), language="en", beam_size=5)
        res.setdefault(f.stem, {})[name] = " ".join(s.text.strip() for s in segs)
Path(sys.argv[2]).write_text(json.dumps(res, ensure_ascii=False, indent=1))
