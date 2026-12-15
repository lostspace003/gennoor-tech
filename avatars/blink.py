"""Your photo, blinking: LivePortrait (MIT) without InsightFace; the crop is given by hand. Runs on this machine only."""
import math, subprocess, sys
import cv2, numpy as np, torch
sys.path.insert(0, 'repo')
from src.config.inference_config import InferenceConfig
from src.live_portrait_wrapper import LivePortraitWrapper
from src.utils.camera import get_rotation_matrix
W = 'weights/liveportrait/'
B = W + 'base_models/'
cfg = InferenceConfig(models_config='repo/src/config/models.yaml', checkpoint_F=B+'appearance_feature_extractor.pth', checkpoint_M=B+'motion_extractor.pth', checkpoint_G=B+'spade_generator.pth', checkpoint_W=B+'warping_module.pth', checkpoint_S=W+'retargeting_models/stitching_retargeting_module.pth')
m = LivePortraitWrapper(cfg)
src = cv2.cvtColor(cv2.imread(sys.argv[1]), cv2.COLOR_BGR2BGRA)
alpha, rgb = src[..., 3], cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2RGB)
x0, y0, side = 108, 27, 800
crop = rgb[y0:y0+side, x0:x0+side]
I = m.prepare_source(cv2.resize(crop, (256, 256), interpolation=cv2.INTER_AREA))
k = m.get_kp_info(I); f = m.extract_feature_3d(I); x_s = m.transform_keypoint(k)
print('head pose', *(round(k[a].item(), 1) for a in ('pitch', 'yaw', 'roll')))
OPEN = float(sys.argv[3])
eye = lambda t: m.retarget_eye(x_s, torch.tensor([[OPEN, OPEN, t]], device=m.device).float())
e_open = eye(OPEN)
FPS, SEC = 25, 6
def lid(t):                       # 0 open, 1 shut: down fast, a moment, up slower
    v = 0
    for at in (1.5, 4.3):
        d = t - at
        if 0 <= d < .10: v = d / .10
        elif .10 <= d < .16: v = 1
        elif .16 <= d < .36: v = 1 - (d - .16) / .20
    return v * v * (3 - 2 * v)
yy, xx = np.mgrid[0:side, 0:side].astype(np.float32)
r = np.maximum(np.abs(xx - side/2) / (side/2), np.abs(yy - side/2) / (side/2))
mask = np.clip((0.94 - r) / 0.16, 0, 1)[..., None]
def frame(shut, yaw, pitch):
    R = get_rotation_matrix(k['pitch'] + pitch, k['yaw'] + yaw, k['roll'])
    x_d = k['scale'][..., None] * (k['kp'] @ R + k['exp']); x_d[:, :, :2] += k['t'][:, None, :2]
    x_d = x_d + (eye(OPEN * (1 - shut)) - e_open) * (1 if shut else 0)
    x_d = m.stitching(x_s, x_d) - (m.stitching(x_s, x_s) - x_s)
    out = m.parse_output(m.warp_decode(f, x_s, x_d)['out'])[0]
    out = cv2.resize(out, (side, side), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    full = rgb.copy().astype(np.float32)
    full[y0:y0+side, x0:x0+side] = out * mask + full[y0:y0+side, x0:x0+side] * (1 - mask)
    return np.dstack([np.clip(full, 0, 255).astype(np.uint8), alpha])
import os; N = sys.argv[2]; os.makedirs(N, exist_ok=True)
w = lambda n, a: cv2.imwrite(n, cv2.cvtColor(a, cv2.COLOR_RGBA2BGRA))
w(N + '-open.png', frame(0, 0, 0)); w(N + '-half.png', frame(.5, 0, 0)); w(N + '-shut.png', frame(1, 0, 0))
for i in range(FPS * SEC):
    t = i / FPS; a = 2 * math.pi * t / SEC
    w(f'{N}/{i:03d}.png', frame(lid(t), 1.4 * math.sin(a), 0.8 * math.sin(2 * a)))
