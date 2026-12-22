"""Lays the recorded lines of the Rattle story film in a row with the film's own pauses.

    python assemble2.py <rattle2-out dir> <work dir>      -> voice.wav (48 kHz), timeline.json, amp.npy, voices.json
    python assemble2.py --estimate <work dir>              a timing from word counts, for drafts
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
LINES = json.loads((HERE / "lines.json").read_text(encoding="utf-8"))
SR = 48000
LEAD = 1.4
AFTER = {2: 0.35, 3: 2.8, 4: 0.6, 5: 1.3, 6: 0.9, 7: 2.6, 15: 0.8, 20: 0.9, 33: 1.0, 59: 1.0, 64: 1.0, 67: 1.2, 68: 1.0}
END_CARD = 12.0
TEMPO = 0.95  # the characters a touch slower, more natural
FORCE = {"meera": "hf_alpha-b", "kabir": "hm_psi-a"}  # the clearest on the lines that matter most (names, "train", "today")


def gap(i, nxt):
    if i in AFTER:
        return AFTER[i]
    return 0.62 if nxt and nxt["scene"] == LINES[i - 1]["scene"] else 1.15


def ff_read(path, tempo=1.0):
    import soundfile as sf
    tmp = Path("/tmp") / (Path(path).stem + ".48k.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), *(["-af", f"atempo={tempo}"] if tempo != 1.0 else []), "-ar", str(SR), "-ac", "1", str(tmp)], check=True)
    y, _ = sf.read(tmp, dtype="float32")
    return y


def trim(y, thr=0.008):
    idx = np.where(np.abs(y) > thr)[0]
    if not len(idx):
        return y, 0.0
    a, b = max(idx[0] - int(0.03 * SR), 0), min(idx[-1] + int(0.12 * SR), len(y))
    return y[a:b], a / SR


def level(y, target=-19.0):
    rms = np.sqrt(np.mean(y[np.abs(y) > 0.01] ** 2)) if np.any(np.abs(y) > 0.01) else 1e-3
    return y * (10 ** (target / 20) / rms)


def assemble(src, work):
    import soundfile as sf
    src, work = Path(src), Path(work)
    work.mkdir(parents=True, exist_ok=True)
    rep = json.loads((src / "voice-k" / "report.json").read_text())
    best = {}
    for cfg, v in rep.items():
        if v["who"] not in best or v["mean_wer"] < rep[best[v["who"]]]["mean_wer"]:
            best[v["who"]] = cfg
    best.update(FORCE)
    kw = {r["id"]: r for cfg in best.values() for r in rep[cfg]["lines"]}
    fixdir = src / "voice-fix"
    fixed = {}
    if (fixdir / "report.json").exists():
        for cfg, v in json.loads((fixdir / "report.json").read_text()).items():
            for r in v["lines"]:
                kw[r["id"]] = r
                fixed[r["id"]] = fixdir / cfg / f"{r['id']}.wav"
    ntime = json.loads((src / "voice-n" / "rattle2-narrator.timing.json").read_text())
    nwav = ff_read(src / "voice-n" / "rattle2-narrator.voice.wav")
    nlines = {ln["id"][1:]: ln for ln in ntime["lines"]}
    pieces = []
    for ln in LINES:
        if ln["who"] == "narrator":
            n = nlines[ln["id"]]
            a, b = int((n["start"] - 0.03) * SR), int((n["end"] + 0.12) * SR)
            y = nwav[a:b].copy()
            words = [{"w": w["w"], "start": w["start"] - n["start"] + 0.03, "end": w["end"] - n["start"] + 0.03} for w in n["words"]]
        else:
            y = ff_read(fixed.get(ln["id"], src / "voice-k" / best[ln["who"]] / f"{ln['id']}.wav"), TEMPO)
            y, off = trim(y)
            words = [{"w": w["w"], "start": w["start"] / TEMPO - off, "end": w["end"] / TEMPO - off} for w in kw[ln["id"]]["words"]]
        f = int(0.015 * SR)
        y[:f] *= np.linspace(0, 1, f)
        y[-f:] *= np.linspace(1, 0, f)
        pieces.append((ln, level(y), words))
    t, out, track = LEAD, [], []
    for j, (ln, y, words) in enumerate(pieces):
        d = len(y) / SR
        track.append((t, y))
        out.append({"id": ln["id"], "who": ln["who"], "scene": ln["scene"], "text": ln.get("words") or ln["text"], "start": round(t, 3),
                    "end": round(t + d, 3), "words": [{"w": x["w"], "start": round(t + x["start"], 3), "end": round(t + x["end"], 3)} for x in words]})
        nxt = LINES[j + 1] if j + 1 < len(LINES) else None
        t += d + gap(int(ln["id"]), nxt)
    total = t + END_CARD
    mix = np.zeros(int(total * SR) + SR, np.float32)
    for at, y in track:
        i = int(at * SR)
        mix[i:i + len(y)] += y
    mix = mix[: int(total * SR)]
    sf.write(work / "voice.wav", mix, SR)
    env = np.abs(mix)
    hop = SR // 50
    env = np.array([env[i:i + hop].max() if i < len(env) else 0 for i in range(0, len(env), hop)])
    env = np.convolve(env, np.ones(3) / 3, "same")
    np.save(work / "amp.npy", np.clip(env / (np.percentile(env[env > 0.02], 95) if np.any(env > 0.02) else 1), 0, 1))
    (work / "timeline.json").write_text(json.dumps({"duration": round(total, 3), "lines": out}, indent=1))
    (work / "voices.json").write_text(json.dumps({"best": best, "wer": {k: rep[k]["mean_wer"] for k in rep}}, indent=1))
    print(f"{total:.1f}s; voices {best}")


def estimate(work):
    work = Path(work)
    work.mkdir(parents=True, exist_ok=True)
    t, out = LEAD, []
    for j, ln in enumerate(LINES):
        ws = (ln.get("words") or ln["text"]).split()
        d = len(ws) / 2.6
        st = d / len(ws)
        out.append({"id": ln["id"], "who": ln["who"], "scene": ln["scene"], "text": ln["text"], "start": t, "end": t + d,
                    "words": [{"w": w, "start": t + k * st, "end": t + (k + 0.8) * st} for k, w in enumerate(ws)]})
        nxt = LINES[j + 1] if j + 1 < len(LINES) else None
        t += d + gap(int(ln["id"]), nxt)
    (work / "timeline.json").write_text(json.dumps({"duration": round(t + END_CARD, 3), "lines": out}, indent=1))
    print(f"estimated {t + END_CARD:.1f}s")


if __name__ == "__main__":
    if sys.argv[1] == "--estimate":
        estimate(sys.argv[2])
    else:
        assemble(sys.argv[1], sys.argv[2])
