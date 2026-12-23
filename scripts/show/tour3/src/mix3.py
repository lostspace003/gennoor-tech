"""Voice pieces placed on the timeline (sped up or slowed a little where the timeline says), the music under the voice,
lower still at the start, ducked while the voice speaks; then loudness to -14 LUFS.   python mix2.py long|ad OUT.wav"""
import sys, subprocess, numpy as np, soundfile as sf
from tl import TL, LONG, AD, AD_KW
import importlib
SR = 48000
which, out = sys.argv[1], sys.argv[2]
T = TL(LONG) if which == 'long' else (TL(AD, **AD_KW) if which == 'ad' else importlib.import_module('sample').T)
total = T.total; N = int(total * SR)
voice = np.zeros(N, np.float32)
for (src, s0, s1, at, tempo) in T.segs:
    af = f'atempo={tempo:.4f},aresample={SR}' if abs(tempo - 1) > 1e-3 else f'aresample={SR}'
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-ss', f'{max(0, s0):.3f}', '-to', f'{s1:.3f}', '-i', src, '-af', af, '-ac', '1', '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    y = np.frombuffer(raw, np.float32).copy()
    fade = int(0.012 * SR); y[:fade] *= np.linspace(0, 1, fade); y[-fade:] *= np.linspace(1, 0, fade)
    a = int(at * SR); b = min(N, a + len(y))
    if a < 0: y = y[-a:]; a = 0
    voice[a:b] += y[:b - a]
m, sr = sf.read(f'/home/user/work/v3/audio/music-{which}.wav', dtype='float32'); assert sr == SR
m = m[:N]
if len(m) < N: m = np.concatenate([m, np.zeros((N - len(m), 2), np.float32)])

def lufs(x):
    sf.write('/tmp/_l2.wav', x, SR)
    o = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-i', '/tmp/_l2.wav', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float([l for l in o.splitlines() if 'I:' in l][-1].split()[1])
vl = lufs(voice); ml = lufs(m)
under = 14.5 if which in ('long', 'sample') else 11.5          # how far the music sits under the voice, in LU
g = 10 ** ((vl - under - ml) / 20)
t = np.arange(N) / SR
if which in ('long', 'sample'): low = np.interp(t, [0, 0.8, 1.6, 22, 28], [1.0, 1.0, 0.5, 0.5, 1.0])     # 6 dB lower once the voice starts, for the opening
else: low = np.interp(t, [0, 0.35, 0.6, 3.5, 4.5], [1.0, 1.0, 0.5, 0.5, 1.0])
env = np.abs(voice); k = int(0.25 * SR); cs = np.concatenate([[0], np.cumsum(env, dtype=np.float64)])
idx = np.arange(N); lo = np.clip(idx - k // 2, 0, N); hi = np.clip(idx + k // 2, 0, N)
env = ((cs[hi] - cs[lo]) / np.maximum(1, hi - lo)).astype(np.float32)
env = np.clip(env / (np.percentile(env[env > 1e-4], 95) + 1e-9), 0, 1)
duck = 1 - 0.62 * env   # deeper under the words, so the music can hit harder between them
mix = m * (g * low * duck)[:, None] + voice[:, None]
sf.write('/tmp/_mixraw.wav', mix.astype(np.float32), SR)
subprocess.run(['ffmpeg', '-y', '-nostdin', '-hide_banner', '-loglevel', 'error', '-i', '/tmp/_mixraw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', out], check=True)
sf.write(out.replace('.wav', '.voice.wav'), voice, SR)
print(which, 'voice', round(vl, 1), 'music', round(ml, 1), '-> music gain', round(20 * np.log10(g), 1), 'dB; total', round(total, 1))
