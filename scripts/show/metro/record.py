"""Records narration/<name>.json line by line in the house voice: every take kept, each heard by two listeners.

    python scripts/show/metro/record.py <name> <job> <jobs> <out folder>

Unlike house_voice.py (one track, the first good take), this keeps all takes as they came, so the best one of each line can
be picked afterwards. Mastering happens later, on the chosen takes together, with house_voice.master_to.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import house_voice as hv  # noqa: E402

name, job, jobs, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
out.mkdir(parents=True, exist_ok=True)
spec = json.loads((hv.HERE / "narration" / f"{name}.json").read_text(encoding="utf-8"))
v = hv.Voice(spec["voice"])
from faster_whisper import WhisperModel  # noqa: E402

ear2 = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
s = v.settings
for ln in spec["lines"][job::jobs]:
    takes = 5 if ln["id"].startswith("z3") else int(s["takes"])
    for take in range(takes):
        v.torch.manual_seed(hv.SEED + take)
        y = v.tts.generate(ln["text"], audio_prompt_path=v.reference, exaggeration=s["exaggeration"], cfg_weight=s["cfg_weight"],
                           temperature=s["temperature"]).squeeze(0).cpu().numpy().astype(np.float32)
        path = out / f"{ln['id']}.{take + 1}.flac"
        sf.write(path, np.clip(y, -1, 1), v.sr)
        rep = {"id": ln["id"], "take": take + 1, "text": ln["text"], "peak": float(np.abs(y).max()), "length": len(y) / v.sr}
        for key, ear in (("small", v.ear), ("turbo", ear2)):
            segs, _ = ear.transcribe(str(path), language="en", word_timestamps=True, beam_size=5)
            rep[key] = [[w.word.strip(), round(w.start, 2), round(w.end, 2), round(w.probability, 2)] for g in segs for w in g.words]
        path.with_suffix(".json").write_text(json.dumps(rep, ensure_ascii=False), encoding="utf-8")
        print(ln["id"], take + 1, " ".join(w[0] for w in rep["turbo"]), flush=True)
