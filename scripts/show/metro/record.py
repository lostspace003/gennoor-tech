"""Records the takes in plan.json ([line, take] pairs) from narration/<name>.json in the house voice, each heard by two
listeners. Every take is kept with headroom (0.6), because the model often goes over full scale and would be clipped.

    python scripts/show/metro/record.py <name> <plan.json> <job> <jobs> <out folder>

Unlike house_voice.py (one track, the first good take), the best take of each line is picked afterwards; master.py then
masters the chosen ones together and cuts one WAV per line.

A film with characters has a "cast" in its narration file (who: reference voice and settings) and a "who" on each line; the
reference voices are made by refs.py and looked for in REFS (a folder, from the environment). No "who" is the house voice.
"""
import json
import os
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import house_voice as hv  # noqa: E402

name, job, jobs, out = sys.argv[1], int(sys.argv[3]), int(sys.argv[4]), Path(sys.argv[5])
out.mkdir(parents=True, exist_ok=True)
spec = json.loads((hv.HERE / "narration" / f"{name}.json").read_text(encoding="utf-8"))
text = {ln["id"]: ln["text"] for ln in spec["lines"]}
who = {ln["id"]: ln.get("who") for ln in spec["lines"]}
v = hv.Voice(spec["voice"])
from faster_whisper import WhisperModel  # noqa: E402

ear2 = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
for code, take in json.loads(Path(sys.argv[2]).read_text())[job::jobs]:
    part = spec.get("cast", {}).get(who[code]) or {}
    s = {**v.settings, **part}
    ref = str(Path(os.environ["REFS"]) / f"{part['ref']}.wav") if part.get("ref") else v.reference
    v.torch.manual_seed(hv.SEED + take - 1)
    y = v.tts.generate(text[code], audio_prompt_path=ref, exaggeration=s["exaggeration"], cfg_weight=s["cfg_weight"],
                       temperature=s["temperature"]).squeeze(0).cpu().numpy().astype(np.float32)
    path = out / f"{code}.{take}.flac"
    sf.write(path, y * 0.6, v.sr)
    rep = {"id": code, "take": take, "text": text[code], "peak": float(np.abs(y).max()), "length": len(y) / v.sr}
    for key, ear in (("small", v.ear), ("turbo", ear2)):
        segs, _ = ear.transcribe(str(path), language="en", word_timestamps=True, beam_size=5)
        rep[key] = [[w.word.strip(), round(w.start, 2), round(w.end, 2), round(w.probability, 2)] for g in segs for w in g.words]
    path.with_suffix(".json").write_text(json.dumps(rep, ensure_ascii=False), encoding="utf-8")
    print(code, take, " ".join(w[0] for w in rep["turbo"]), flush=True)
