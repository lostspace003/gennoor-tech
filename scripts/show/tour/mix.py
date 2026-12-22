"""Voice parts placed on the timeline, the music well below the voice (lower still at the start), ducked while the voice speaks."""
import numpy as np, soundfile as sf, subprocess, sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
import timeline as T
SR = 44100; ROOT = '/home/user/work/tour'
total = T.TL['total']; N = int(total * SR)
voice = np.zeros(N, np.float32)
for p, v in T.TL['parts'].items():
    f = f'{ROOT}/voice/tour-{p}.voice.wav'
    if not os.path.exists(f): print('missing', p); continue
    y, sr = sf.read(f, dtype='float32'); assert sr == SR
    a = int(v['start'] * SR); b = min(N, a + len(y)); voice[a:b] += y[:b - a]
m, sr = sf.read(f'{ROOT}/music.wav', dtype='float32'); m = m[:N]
if len(m) < N: m = np.concatenate([m, np.zeros((N - len(m), 2), np.float32)])
# loudness of the music alone, to place it under the voice
def lufs(x):
    sf.write('/tmp/_l.wav', x, SR)
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', '/tmp/_l.wav', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float([l for l in out.splitlines() if 'I:' in l][-1].split()[1])
ml = lufs(m[: int(120 * SR)] if N > 120 * SR else m)
target = -16 - float(os.environ.get('MUSIC_UNDER', '20'))      # music about 20 LU under the voice
g = 10 ** ((target - ml) / 20)
t = np.arange(N) / SR
start_low = np.interp(t, [0, 30, 40], [10 ** (-6 / 20), 10 ** (-6 / 20), 1.0])     # 6 dB lower still for the first 30 s
# duck while the voice speaks
env = np.abs(voice); k = int(0.25 * SR); cs = np.concatenate([[0], np.cumsum(env, dtype=np.float64)]); env = np.empty_like(env)
idx = np.arange(N); lo = np.clip(idx - k // 2, 0, N); hi = np.clip(idx + k // 2, 0, N); env = ((cs[hi] - cs[lo]) / np.maximum(1, hi - lo)).astype(np.float32)
env = env / (np.percentile(env[env > 1e-4], 95) + 1e-9); env = np.clip(env, 0, 1)
duck = 1 - 0.35 * env
gain = g * start_low * duck
mix = m * gain[:, None] + voice[:, None]
sf.write(f'{ROOT}/mix_raw.wav', mix.astype(np.float32), SR)
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', f'{ROOT}/mix_raw.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', f'{ROOT}/mix.wav'], check=True)
print('music LUFS', round(ml, 1), '-> gain', round(20 * np.log10(g), 1), 'dB; total', round(total, 1))
