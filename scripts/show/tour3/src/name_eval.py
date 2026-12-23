"""Hear each way of saying the name: the whole line and the name alone, with a second listener (parakeet)."""
import sherpa_onnx, soundfile as sf, json, numpy as np, subprocess, sys
V = '/home/user/work/v3/voice'
d = '/home/user/work/v2/asr/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/'
r = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=d + 'encoder.int8.onnx', decoder=d + 'decoder.int8.onnx', joiner=d + 'joiner.int8.onnx', tokens=d + 'tokens.txt', model_type='nemo_transducer')
y, sr = sf.read(f'{V}/tour3-name.voice.wav', dtype='float32')
if y.ndim > 1: y = y.mean(1)
tm = json.load(open(f'{V}/tour3-name.timing.json'))
rep = json.load(open(f'{V}/tour3-name.voice.report.json'))
heard = {i['line']: i['heard'] for i in rep.get('imperfect', [])}
def hear(seg):
    a = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '16000', '-f', 'f32le', '-'], input=seg.astype(np.float32).tobytes(), capture_output=True).stdout
    a = np.frombuffer(a, dtype=np.float32)
    s = r.create_stream(); s.accept_waveform(16000, a); r.decode_stream(s); return s.result.text
for ln in tm['lines']:
    a, b = int(ln['start'] * sr), int(ln['end'] * sr)
    w = [x for x in ln['words'] if 'ennoor' in x['w'].lower()][0]
    na, nb = int((w['start'] - 0.05) * sr), int((w['end'] + 0.08) * sr)
    print(ln['id'], f"{w['end'] - w['start']:.2f}s", '| line:', hear(y[a:b]), '| name alone:', hear(np.concatenate([np.zeros(sr // 4, np.float32), y[na:nb], np.zeros(sr // 4, np.float32)])), '| whisper:', heard.get(ln['id'], '(as written)'))
