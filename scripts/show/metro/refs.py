"""The characters' reference voices: open-source Kokoro voices (Apache 2.0) already used in the Rattle films, some pitched up
or down as a whole so that the imitation (Chatterbox) sounds like a small robot or a big old one.
    python refs.py <folder>      Which character uses which is in the narration file's "cast"."""
import subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro import KPipeline

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
CALM = "Every system we build is a promise to someone. So we check it carefully, step by step, until we are sure it holds. And when it does, we can finally relax."
EAGER = "Oh, hello! What a lovely morning. May I help you with that? I would be so happy to help! I can carry it, and I can count it, and then we are all done!"
TIRED = "I have been at this desk for a very, very long time. Forms in the morning. Forms in the evening. And not one of them, in all these years, was filled in correctly."
JUMPY = "Did you hear that? Something moved over there! No, no, no, this is not good at all. Quick, tell everybody! We have to do something about it, right now!"
SALES = "Hi there! It is so good to finally meet you! I love your work, I really do. Trust me, my friend, this is the chance of a lifetime, and it is only for you!"
SET = {"woman": ("hf_alpha", CALM, 1.0, 0), "small": ("hf_beta", EAGER, 1.0, 3), "grand": ("hm_omega", TIRED, 0.82, -3), "grand2": ("hm_psi", TIRED, 0.82, -3),
       "sales": ("hm_psi", SALES, 1.05, 0), "jumpy": ("hm_psi", JUMPY, 1.05, 2)}
p = KPipeline(lang_code="b")
for name, (voice, text, speed, semi) in SET.items():
    y = np.concatenate([a.numpy() for _, _, a in p(text, voice=voice, speed=speed)])
    sf.write(out / "raw.wav", y, 24000)
    r = 2 ** (semi / 12)                         # pitch and vocal tract together, length kept
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", out / "raw.wav", "-af", f"asetrate={round(24000 * r)},aresample=24000,atempo={1 / r:.5f}", "-ac", "1", out / f"{name}.wav"], check=True)
    print(name, voice, f"{len(y) / 24000:.1f}s", flush=True)
(out / "raw.wav").unlink()
