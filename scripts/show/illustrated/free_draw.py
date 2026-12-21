"""TEMPORARY, never merged: draws the pictures of one illustrated film with a free, open-source image model,
FLUX.1-schnell (Apache-2.0), running on this machine's CPU through stable-diffusion.cpp. No paid service is used.
python free_draw.py <jobs.json> <out dir> <models dir> <sd binary>"""
import json, os, subprocess, sys, time
jobs, out, models, sd = sys.argv[1:5]
J = json.load(open(jobs))['jobs']
os.makedirs(out, exist_ok=True)
log = []
for j in J:
    dst = os.path.join(out, j['id'] + '.png')
    if os.path.exists(dst): print('have', j['id']); continue
    w, h = (int(v) for v in j['size'].split('x'))
    k = 640 / max(w, h); w, h = int(w * k) // 64 * 64, int(h * k) // 64 * 64   # small enough for a CPU; the films show pictures at about this size
    t0 = time.time()
    cmd = [sd, '--diffusion-model', f'{models}/flux.gguf', '--vae', f'{models}/ae.safetensors', '--clip_l', f'{models}/clip_l.safetensors',
           '--t5xxl', f'{models}/t5.gguf', '-p', j['prompt'], '--cfg-scale', '1.0', '--sampling-method', 'euler', '--steps', '4',
           '-W', str(w), '-H', str(h), '--seed', str(sum(map(ord, j['id'])) * 97 % 100000), '-t', str(os.cpu_count() or 4), '-o', dst]
    r = subprocess.run(cmd)   # its progress goes straight to the log
    ok = r.returncode == 0 and os.path.exists(dst)
    log.append({'id': j['id'], 'ok': ok, 'seconds': round(time.time() - t0), 'size': f'{w}x{h}'})
    print(j['id'], 'ok' if ok else 'FAILED', round(time.time() - t0), 's', flush=True)
    if ok: subprocess.run(['bash', '-c', 'type save >/dev/null 2>&1 || true'])
json.dump(log, open(os.path.join(out, f'freelog-{int(time.time())}.json'), 'w'), indent=1)
