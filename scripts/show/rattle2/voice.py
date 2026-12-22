"""Records Meera's and Kabir's lines with Kokoro-82M (Apache 2.0) and its Indian voices, two voices and two accents each,
and checks every take with faster-whisper; the voice heard closest to its words is kept. TEMPORARY job only.
  python voice.py out/   -> out/<voice-accent>/<id>.wav, out/report.json
"""
import itertools, json, os, re, sys
import numpy as np, soundfile as sf
from kokoro import KPipeline
from faster_whisper import WhisperModel

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
lines = json.load(open(os.path.join(os.path.dirname(__file__), 'lines.json')))
VOICES = {'meera': ['hf_beta', 'hf_alpha'], 'kabir': ['hm_omega', 'hm_psi']}
SPEED = {'meera': 0.94, 'kabir': 1.0}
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

ONLY = os.environ.get('VOICE_ONLY')  # e.g. "meera:hf_alpha:b:05,54" re-records just those lines
report = {}
plan = [(w, v, lc) for w, vs in VOICES.items() for v, lc in itertools.product(vs, ('a', 'b'))]
if ONLY:
    w_, v_, lc_, ids_ = ONLY.split(':'); plan = [(w_, v_, lc_)]; KEEP = set(ids_.split(','))
for who, v, lc in plan:
    if True:
        cfg = f'{v}-{lc}'; os.makedirs(os.path.join(out, cfg), exist_ok=True)
        rows = []
        for ln in [l for l in lines if l['who'] == who and (not ONLY or l['id'] in KEEP)]:
            parts = [a for _, _, a in pipes[lc](ln['text'], voice=v, speed=SPEED[who], split_pattern=None)]
            audio = np.concatenate([np.asarray(p, dtype=np.float32) for p in parts])
            path = os.path.join(out, cfg, ln['id'] + '.wav'); sf.write(path, audio, 24000)
            segs, _ = asr.transcribe(path, beam_size=5, language='en', word_timestamps=True)
            segs = list(segs)
            heard = ' '.join(s.text.strip() for s in segs)
            words = [{'w': w.word.strip(), 'start': round(w.start, 3), 'end': round(w.end, 3)} for s in segs for w in (s.words or [])]
            rows.append({'id': ln['id'], 'said': ln['text'], 'heard': heard, 'wer': round(wer(ln['text'], heard), 3),
                         'sec': round(len(audio) / 24000, 2), 'words': words})
            print(cfg, ln['id'], rows[-1]['wer'], heard, flush=True)
        report[cfg] = {'who': who, 'mean_wer': round(float(np.mean([r['wer'] for r in rows])), 4), 'lines': rows}
json.dump(report, open(os.path.join(out, 'report.json'), 'w'), indent=1)
for k, r in report.items(): print(k, r['who'], r['mean_wer'])
