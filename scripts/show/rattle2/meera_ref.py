"""Meera's reference voice: an Indian English woman's voice from Indic Parler-TTS (AI4Bharat, Apache 2.0), a few clean
sentences that Chatterbox then imitates.   python meera_ref.py <out dir>"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from faster_whisper import WhisperModel
from parler_tts import ParlerTTSForConditionalGeneration
from transformers import AutoTokenizer
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from house_voice import distance, norm  # noqa: E402

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
TEXT = ("Every system we build is a promise to someone. So we check it carefully, step by step, until we are sure it holds. "
        "And when it does, we can finally relax.")
name = "ai4bharat/indic-parler-tts"
model = ParlerTTSForConditionalGeneration.from_pretrained(name)
tok = AutoTokenizer.from_pretrained(name)
dtok = AutoTokenizer.from_pretrained(model.config.text_encoder._name_or_path)
ear = WhisperModel("small.en", device="cpu", compute_type="int8")
report, best = [], None
words = norm(TEXT)
for spk in ["Mary", "Swapna", "Sneha", "Priya"]:
    desc = (f"{spk} speaks in a warm, confident and expressive voice at a moderate pace, with a clear Indian English accent. "
            "The recording is very high quality, close to the microphone, with no background noise.")
    for take in range(2):
        torch.manual_seed(7 + take)
        d = dtok(desc, return_tensors="pt"); p = tok(TEXT, return_tensors="pt")
        y = model.generate(input_ids=d.input_ids, attention_mask=d.attention_mask, prompt_input_ids=p.input_ids,
                           prompt_attention_mask=p.attention_mask).cpu().numpy().squeeze().astype(np.float32)
        f = out / f"{spk}-{take}.wav"
        sf.write(f, y, model.config.sampling_rate)
        heard = " ".join(s.text for s in ear.transcribe(str(f), language="en")[0])
        print(spk, take, round(len(y) / model.config.sampling_rate, 1), heard, flush=True)
        miss = distance(words, norm(heard))
        if best is None or miss < best[0]:
            best = (miss, f, y)
        report.append(f"{spk}-{take}\t{len(y) / model.config.sampling_rate:.1f}s\t{heard}")
(out / "report.txt").write_text("\n".join(report) + f"\nchosen: {best[1].name}\n")
sf.write(out / "meera-ref.wav", best[2], model.config.sampling_rate)
print("chosen", best[1].name, best[0])
