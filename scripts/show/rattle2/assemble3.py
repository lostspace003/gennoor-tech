"""Version 3: lays the v3 recordings (voice3.py) in a row with the film's pauses, after shaping each voice.
Kabir: the owner's voice a semitone brighter. Narrator: the owner's voice a little deeper and warmer. Meera: as recorded.
    python assemble3.py <rattle3-out dir> <work dir>   -> voice.wav (48 kHz), timeline.json, amp.npy, voices.json"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
from assemble2 import END_CARD, LEAD, LINES, SR, gap, level, trim  # noqa: E402

SHAPE = {
    "kabir": "rubberband=pitch=1.0595:formant=preserved,",
    "narrator": "rubberband=pitch=0.9170:formant=preserved,equalizer=f=160:t=q:w=1:g=2,",
    "meera": "",
}
CLEAN = "highpass=f=75,equalizer=f=3500:t=q:w=1.2:g=1.5,acompressor=threshold=0.12:ratio=2.5:attack=8:release=120"


def shaped(path, who):
    tmp = Path("/tmp") / f"v3-{Path(path).stem}.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), "-af", SHAPE[who] + CLEAN, "-ar", str(SR), "-ac", "1", str(tmp)], check=True)
    return sf.read(tmp, dtype="float32")[0]


def assemble(src, work):
    src, work = Path(src) / "lines", Path(work)
    work.mkdir(parents=True, exist_ok=True)
    pieces, rep = [], {}
    for ln in LINES:
        meta = json.loads((src / f"{ln['id']}.json").read_text())
        y, off = trim(shaped(src / f"{ln['id']}.wav", ln["who"]))
        words = [{"w": w["w"], "start": w["start"] - off, "end": w["end"] - off} for w in meta["words"]]
        f = int(0.015 * SR)
        y[:f] *= np.linspace(0, 1, f)
        y[-f:] *= np.linspace(1, 0, f)
        pieces.append((ln, level(y), words))
        rep[ln["id"]] = {k: meta[k] for k in ("who", "mood", "settings", "words_off", "heard")}
    t, out, track = LEAD, [], []
    for j, (ln, y, words) in enumerate(pieces):
        d = len(y) / SR
        track.append((t, y))
        out.append({"id": ln["id"], "who": ln["who"], "scene": ln["scene"], "text": ln["text"], "start": round(t, 3), "end": round(t + d, 3),
                    "words": [{"w": x["w"], "start": round(t + x["start"], 3), "end": round(t + x["end"], 3)} for x in words]})
        t += d + gap(int(ln["id"]), LINES[j + 1] if j + 1 < len(LINES) else None)
    total = t + END_CARD
    mix = np.zeros(int(total * SR) + SR, np.float32)
    for at, y in track:
        i = int(at * SR)
        mix[i:i + len(y)] += y
    mix = mix[: int(total * SR)]
    sf.write(work / "voice.wav", mix, SR)
    env = np.abs(mix)
    hop = SR // 50
    env = np.array([env[i:i + hop].max() for i in range(0, len(env), hop)])
    env = np.convolve(env, np.ones(3) / 3, "same")
    np.save(work / "amp.npy", np.clip(env / np.percentile(env[env > 0.02], 95), 0, 1))
    (work / "timeline.json").write_text(json.dumps({"duration": round(total, 3), "lines": out}, indent=1))
    (work / "voices.json").write_text(json.dumps(rep, indent=1))
    bad = {k: v for k, v in rep.items() if v["words_off"]}
    print(f"{total:.1f}s; lines with words off: {len(bad)}")
    for k, v in bad.items():
        print(" ", k, v["who"], v["words_off"], v["heard"])


if __name__ == "__main__":
    assemble(sys.argv[1], sys.argv[2])
