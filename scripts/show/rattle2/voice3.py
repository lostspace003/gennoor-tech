"""Version 3 voices: every line through Chatterbox (MIT) with its own emotion. Kabir and the narrator imitate the owner's
course voice (voice-reference/house-voice.wav); Meera imitates rattle2-v3/meera-ref.wav. Best of up to 3 takes, judged by
Whisper.   python voice3.py <out dir> <shard> <shards>"""
import json
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from house_voice import distance, norm, place_words  # noqa: E402

HERE = Path(__file__).resolve().parent
out, shard, shards = Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
LINES = json.loads((HERE / "lines.json").read_text())
MOODS = json.loads((HERE / "moods.json").read_text())
REF = {"kabir": HERE.parent / "voice-reference" / "house-voice.wav", "narrator": HERE.parent / "voice-reference" / "house-voice.wav",
       "meera": HERE / "v3" / "meera-ref.wav"}
SHIFT = {"kabir": 0.05, "narrator": -0.12, "meera": 0.0}     # a little brighter for Kabir, steadier for the narrator
tts = ChatterboxTTS.from_pretrained(device="cpu")
ear = WhisperModel("small.en", device="cpu", compute_type="int8")
sr = tts.sr
import os
WHO = os.environ.get("VOICE_WHO") or ""
pool = [ln for ln in LINES if not WHO or ln["who"] in WHO.split(",")]
mine = [ln for k, ln in enumerate(pool) if k % shards == shard]
for ln in mine:
    mood = MOODS["lines"][ln["id"]]
    ex, cfg, temp = MOODS["settings"][mood]
    ex = max(0.25, min(1.1, ex + SHIFT[ln["who"]]))
    best = None
    for take in range(3):
        torch.manual_seed(2000 + take)
        y = tts.generate(ln["text"], audio_prompt_path=str(REF[ln["who"]]), exaggeration=ex, cfg_weight=cfg, temperature=temp)
        y = y.squeeze(0).cpu().numpy().astype(np.float32)
        loud = np.where(np.abs(y) > 0.012)[0]
        if len(loud):
            y = y[max(0, loud[0] - int(0.06 * sr)):loud[-1] + int(0.15 * sr)]
        f = out / f"{ln['id']}.tmp.wav"
        sf.write(f, y, sr)
        heard = [w for s in ear.transcribe(str(f), language="en", word_timestamps=True, beam_size=5)[0] for w in s.words]
        miss = distance(norm(ln["text"]), norm(" ".join(w.word for w in heard)))
        print(f"{ln['id']} {ln['who']} {mood} take {take + 1}: {miss} off, {len(y) / sr:.1f}s", flush=True)
        if best is None or miss < best[0]:
            best = (miss, y, heard)
        if miss == 0:
            break
    miss, y, heard = best
    said = ln["text"].split()
    times = place_words(said, heard, len(y) / sr)
    sf.write(out / f"{ln['id']}.wav", y, sr)
    (out / f"{ln['id']}.tmp.wav").unlink(missing_ok=True)
    (out / f"{ln['id']}.json").write_text(json.dumps({"id": ln["id"], "who": ln["who"], "mood": mood, "settings": [ex, cfg, temp],
        "words_off": miss, "heard": " ".join(w.word.strip() for w in heard),
        "words": [{"w": w, "start": round(float(a), 3), "end": round(float(b), 3)} for w, (a, b) in zip(said, times)]}, indent=1))
