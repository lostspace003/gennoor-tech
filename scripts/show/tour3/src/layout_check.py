"""Layout check: render frames, and list every word that is off the screen, half in and half out of a card, or on top of other words.
python layout_check.py film|reel STEP OUT.json"""
import sys, json
import skia
import core
which, step, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
if which == 'film':
    import film2 as R; W, H = 1920, 1080; total = R.S.T.total
    cuts = [a for a, _ in R.ORDER]
else:
    import reel as R; W, H = 1080, 1920; total = R.END
    cuts = []
srf = skia.Surface(skia.ImageInfo.Make(W, H, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType))
def inside(a, b, tol=3):
    return a[0] >= b[0] - tol and a[1] >= b[1] - tol and a[0] + a[2] <= b[0] + b[2] + tol and a[1] + a[3] <= b[1] + b[3] + tol
def inter(a, b):
    w = min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]); h = min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1])
    return max(0, w) * max(0, h)
probs = []
import os
t = float(os.environ.get("LC_FROM", 0.3)); total = min(total, float(os.environ.get("LC_TO", 1e9)))
while t < total:
    if any(abs(t - c) < 0.75 for c in cuts): t += step; continue
    core.REC = []
    cv = srf.getCanvas(); cv.clear(skia.ColorWHITE); R.render(cv, t)
    T = [r for r in core.REC if r[0] == 't']; B = [r for r in core.REC if r[0] == 'b']
    for _, r, s, a in T:
        if r[0] < -2 or r[1] < -2 or r[0] + r[2] > W + 2 or r[1] + r[3] > H + 2:
            probs.append((round(t, 2), 'off screen', s, [round(v) for v in r]))
        for _, b, _, _ in B:
            ov = inter(r, b)
            if ov > 0.08 * r[2] * r[3] and ov < 0.97 * r[2] * r[3] and not inside(r, b):
                # text that sticks out of a card it partly sits on
                if not inside(b, r): probs.append((round(t, 2), 'out of its card', s, [round(v) for v in r], [round(v) for v in b]))
    Ls = [r for r in core.REC if r[0] == 'l']
    for _, r, s, a in T:
        for _, pts, _, _ in Ls:
            if any(r[0] + 2 < px < r[0] + r[2] - 2 and r[1] + 2 < py < r[1] + r[3] - 2 for px, py in pts):
                probs.append((round(t, 2), 'line over words', s)); break
    # a small card that sticks out through the edge of a bigger card it sits on
    for i, (_, b1, _, _) in enumerate(B):
        for _, b2, _, _ in B[:i]:
            if b2[2] * b2[3] > 4 * b1[2] * b1[3]:
                ov = inter(b1, b2)
                if 0.05 * b1[2] * b1[3] < ov < 0.97 * b1[2] * b1[3]:
                    probs.append((round(t, 2), 'pokes out of its card', 'box', [round(v) for v in b1], [round(v) for v in b2]))
    # a card drawn later that lands on words still on screen (a new group covering an earlier one)
    R_ = core.REC
    for i, (kind, r, s, a) in enumerate(R_):
        if kind != 't': continue
        for kind2, b, _, _ in R_[i + 1:]:
            if kind2 == 'b' and inter(r, b) > 0.08 * r[2] * r[3] and not inside(r, b):
                probs.append((round(t, 2), 'covered by a later card', s, [round(v) for v in r], [round(v) for v in b]))
    for i in range(len(T)):
        for j in range(i + 1, len(T)):
            a_, b_ = T[i][1], T[j][1]
            ov = inter(a_, b_)
            if ov > 0.03 * min(a_[2] * a_[3], b_[2] * b_[3]) and T[i][2] != T[j][2]:
                probs.append((round(t, 2), 'words on words', T[i][2] + ' | ' + T[j][2]))
    t += step
core.REC = None
# collapse repeats
seen = {}; outl = []
for p in probs:
    key = (p[1], p[2])
    if key in seen: seen[key][1] = p[0]; continue
    seen[key] = [p[0], p[0]]; outl.append((key, p))
res = [{'from': seen[k][0], 'to': seen[k][1], 'what': k[0], 'text': k[1], 'detail': p[3:] } for k, p in outl]
json.dump(res, open(out, 'w'), indent=1)
print(which, 'problems', len(res))
for r_ in res[:80]: print(r_['from'], '-', r_['to'], r_['what'], '|', r_['text'][:70], r_['detail'][:2])
