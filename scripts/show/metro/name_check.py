"""Hears the sounds, not the words, of every take of the closing line: is the name said JEN-noor? Also of two takes the
owner already accepted (the channel tour), to compare with.    python name_check.py <folder with takes> <out.json>"""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf, torch, torchaudio
from huggingface_hub import hf_hub_download
from transformers import Wav2Vec2ForCTC

M = "facebook/wav2vec2-lv-60-espeak-cv-ft"
vocab = {i: t for t, i in json.loads(Path(hf_hub_download(M, "vocab.json")).read_text()).items()}
model = Wav2Vec2ForCTC.from_pretrained(M).eval()
res = {}
for f in sorted([*Path(sys.argv[1]).glob("*.flac"), *Path(sys.argv[1]).glob("*.wav")]):
    y, sr = sf.read(f, dtype="float32")
    x = torchaudio.functional.resample(torch.from_numpy(y), sr, 16000)
    x = (x - x.mean()) / (x.std() + 1e-7)
    with torch.no_grad():
        ids = model(x[None]).logits[0].argmax(-1).tolist()
    out, prev = [], None
    for n, i in enumerate(ids):
        if i != prev and vocab[i] not in ("<pad>", "<s>", "</s>", "<unk>"):
            out.append([vocab[i], round(n * 0.02, 2)])
        prev = i
    res[f.name] = out
    print(f.name, "".join(p for p, _ in out), flush=True)
Path(sys.argv[2]).write_text(json.dumps(res, ensure_ascii=False))
