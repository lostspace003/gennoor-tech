"""Mix the pixel film: voices on top, chiptune ducked well under them (lower at the start), game sounds between.
    python mix_px.py <work dir>   -> mix.wav"""
import json, math, sys
from pathlib import Path
import numpy as np
import soundfile as sf

W = Path(sys.argv[1]); SR = 48000
TL = json.loads((W / "timeline.json").read_text())
voice, _ = sf.read(W / "voice.wav", dtype="float64")
music, msr = sf.read(W / "music.wav", dtype="float64"); sfx, _ = sf.read(W / "sfx.wav", dtype="float64")
N = int(TL["duration"] * SR)
fit = lambda y: np.pad(y, ((0, max(0, N - len(y))),) + ((0, 0),) * (y.ndim - 1))[:N]
voice = fit(voice); music = fit(music); sfx = fit(sfx)
talk = np.zeros(N)
for ln in TL["lines"]:
    talk[max(0, int((ln["start"] - 0.12) * SR)):int((ln["end"] + 0.2) * SR)] = 1
n = int(0.4 * SR); cs = np.cumsum(np.pad(talk, (n // 2, n - n // 2))); talk = (cs[n:] - cs[:-n]) / n   # a fast moving average
ts = np.arange(N) / SR
start_low = np.where(ts < TL["lines"][6]["start"] + 3, 0.55, 1.0)
v = np.stack([voice, voice], 1)
sel = talk > 0.9
vr = np.sqrt(np.mean(voice[sel] ** 2))


def under(m):
    return 20 * math.log10(np.sqrt(np.mean(m[sel] ** 2)) / vr)


duck = ((0.18 + 0.82 * (1 - talk)) * start_low)[:, None]
m = music * duck
m *= 10 ** ((-18.5 - under(m)) / 20)            # the music sits about 18 dB under the voices
s = sfx * ((0.45 + 0.55 * (1 - talk)))[:, None]
s *= 10 ** ((-16.0 - under(s)) / 20)
mix = v + m + s
mix /= max(1.0, np.abs(mix).max() / 0.97)
sf.write(W / "mix.wav", mix.astype(np.float32), SR)
print(f"music under the voice: {under(m):.1f} dB, first 30 s: {20 * math.log10(np.sqrt(np.mean(m[:30 * SR][sel[:30 * SR]] ** 2)) / vr):.1f} dB; effects {under(s):.1f} dB")
