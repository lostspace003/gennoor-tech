"""Records every line of the sci-fi Short with Kokoro-82M (Apache 2.0), its Indian voices, and checks each
take by ear-by-machine (faster-whisper). Runs where Hugging Face can be reached (the temporary workflow).
  python voice.py out/            -> out/<config>/<id>.wav, out/report.json
"""
import json, os, re, sys, itertools
import numpy as np, soundfile as sf
from kokoro import KPipeline
from faster_whisper import WhisperModel

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
lines = json.load(open(os.path.join(os.path.dirname(__file__), 'lines.json')))
VOICES = {'wren': ['hf_alpha', 'hf_beta'], 'captain': ['hm_omega', 'hm_psi']}
SPEED = {'wren': 0.95, 'captain': 1.0}
pipes = {lc: KPipeline(lang_code=lc, repo_id='hexgrad/Kokoro-82M') for lc in ('a', 'b')}
asr = WhisperModel('small.en', device='cpu', compute_type='int8')

def norm(s):
    s = s.lower().replace("'", '').replace('-', ' ')
    return re.sub(r'[^a-z ]', ' ', s).split()

def wer(ref, hyp):
    r, h = norm(ref), norm(hyp)
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (r[i - 1] != h[j - 1]))
    return d[len(h)] / max(1, len(r))

report = {}
for who, voices in VOICES.items():
    for v, lc in itertools.product(voices, ('a', 'b')):
        cfg = f'{v}-{lc}'; os.makedirs(os.path.join(out, cfg), exist_ok=True)
        rows = []
        for ln in [l for l in lines if l['who'] == who]:
            parts = [a for _, _, a in pipes[lc](ln['text'], voice=v, speed=SPEED[who], split_pattern=None)]
            audio = np.concatenate([np.asarray(p, dtype=np.float32) for p in parts])
            path = os.path.join(out, cfg, ln['id'] + '.wav'); sf.write(path, audio, 24000)
            segs, _ = asr.transcribe(path, beam_size=5, language='en')
            heard = ' '.join(s.text.strip() for s in segs)
            rows.append({'id': ln['id'], 'said': ln['text'], 'heard': heard, 'wer': round(wer(ln['text'], heard), 3), 'sec': round(len(audio) / 24000, 2)})
            print(cfg, ln['id'], rows[-1]['wer'], heard, flush=True)
        report[cfg] = {'who': who, 'mean_wer': round(float(np.mean([r['wer'] for r in rows])), 4), 'lines': rows}
json.dump(report, open(os.path.join(out, 'report.json'), 'w'), indent=1)
for k, r in report.items(): print(k, r['who'], r['mean_wer'])

