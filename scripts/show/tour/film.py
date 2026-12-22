"""Frames for the film: python film.py stills | python film.py frames START END OUT.mp4"""
import sys, os, subprocess, math
sys.path.insert(0, os.path.dirname(__file__))
import skia, numpy as np
from kit import *
import timeline as T
from timeline import start
import timeline
import world, pieces
import scenes1
SC = [scenes1]
try:
    import scenes2; SC.append(scenes2)
except ImportError: pass
try:
    import scenes3; SC.append(scenes3)
except ImportError: pass

FPS = 30
# (first line of the scene, drawing function)
ORDER = [('h01', 's_alphabet'), ('h03', 's_agent_flip'), ('h04', 's_what_agent', 'chatbot', -0.5), ('h05', 's_tour_map'),
         ('t01', 's_tools_treadmill'), ('t04', 's_sell_work'), ('t06', 's_question'),
         ('r01', 's_open_laptop'), ('r02', 's_site'), ('r03', 's_chat'), ('r04', 's_studio'), ('r05', 's_course'), ('r06', 's_lesson'), ('r07', 's_built'),
         ('b01', 's_backstage'), ('b02', 's_jobs'), ('b03', 's_comments'), ('b04', 's_numbers'), ('b05', 's_this_film'), ('b06', 's_azure'),
         ('k01', 's_not_memorise'), ('k02', 's_road'), ('k02d', 's_world'), ('k02c', 's_badges'), ('k03', 's_layers'), ('k04', 's_layer_cloud'), ('k05', 's_layer_model'),
         ('k06', 's_layer_framework'), ('k07', 's_paths'), ('k08', 's_see_work'),
         ('c01', 's_abcd'), ('c02', 's_create'), ('c04', 's_understand'), ('c06', 's_secure'), ('c08', 's_test'), ('c10', 's_recap'),
         ('w01', 's_concepts'), ('w03', 's_corporate'), ('w04', 's_freelancer'), ('w05', 's_student'), ('w06', 's_balance'),
         ('y01', 's_channel'), ('y02', 's_courses'), ('y07', 's_fde'), ('y08', 's_ask'), ('y09', 's_one_ask'), ('y10', 's_end')]

def fn_of(name):
    for m in SC:
        if hasattr(m, name): return getattr(m, name)
    return None

SCENES = []
for i, entry in enumerate(ORDER):
    lid, name = entry[0], entry[1]
    if lid not in T.BY: continue
    t0 = 0.0 if i == 0 else (T.cue(lid, entry[2]) + entry[3] if len(entry) > 2 else start(lid) + 0.15)
    SCENES.append([t0, None, name, fn_of(name)])
for i in range(len(SCENES)):
    SCENES[i][1] = SCENES[i + 1][0] if i + 1 < len(SCENES) else T.TL['total']
XF = 0.5   # crossfade

def draw_scene(cv, sc, t, alpha):
    t0, t1, name, fn = sc
    if fn is None: text(cv, name, W / 2, H / 2, 'inter-b', 60, CORAL, alpha, 'center'); return
    # slow push-in
    k = 1 + 0.035 * clamp((t - t0) / max(1.0, t1 - t0))
    cv.save(); cv.translate(W / 2, H / 2); cv.scale(k, k); cv.translate(-W / 2, -H / 2)
    if alpha < 0.999:
        cv.saveLayerAlpha(None, int(255 * alpha)); fn(cv, t, t0, t1); cv.restore()
    else:
        fn(cv, t, t0, t1)
    cv.restore()

def frame(cv, t):
    pieces.T_NOW[0] = t
    world.background(cv, t)
    for i, sc in enumerate(SCENES):
        t0, t1 = sc[0], sc[1]
        if t < t0 - XF / 2 or t > t1 + XF / 2: continue
        a = 1.0
        if i > 0 and t < t0 + XF / 2: a = clamp((t - (t0 - XF / 2)) / XF)
        if i + 1 < len(SCENES) and t > t1 - XF / 2: a = min(a, clamp(((t1 + XF / 2) - t) / XF))
        if a > 0: draw_scene(cv, sc, t, a)
    world.vignette(cv)

def render_png(t, path):
    surf = skia.Surface(W, H); cv = surf.getCanvas(); frame(cv, t); surf.makeImageSnapshot().save(path, skia.kPNG)

def render_range(f0, f1, out):
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    surf = skia.Surface(W, H); cv = surf.getCanvas()
    info = skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType); buf = np.empty((H, W, 4), np.uint8)
    for f in range(f0, f1):
        cv.clear(skia.ColorBLACK); frame(cv, f / FPS)
        surf.readPixels(info, buf, W * 4, 0, 0); pr.stdin.write(buf.tobytes())
    pr.stdin.close(); pr.wait()

if __name__ == '__main__':
    if sys.argv[1] == 'stills':
        os.makedirs(f'{ROOT}/stills', exist_ok=True)
        sel = sys.argv[2:] or None
        for sc in SCENES:
            if sel and sc[2] not in sel: continue
            for k, fr in enumerate([0.35, 0.8]):
                t = sc[0] + (sc[1] - sc[0]) * fr
                render_png(t, f'{ROOT}/stills/{int(sc[0]):04d}-{sc[2]}-{k}.png')
        print('stills done')
    elif sys.argv[1] == 'at':
        render_png(float(sys.argv[2]), sys.argv[3])
    elif sys.argv[1] == 'frames':
        render_range(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif sys.argv[1] == 'list':
        for sc in SCENES: print(f'{sc[0]:7.1f} {sc[1]:7.1f} {sc[2]}')
