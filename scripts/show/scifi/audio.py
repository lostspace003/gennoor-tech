"""Makes every sound of "The Last Approval" in code (music, effects, room) and mixes it with the recorded voice.
  python audio.py timeline.json voice-dir out-dir
Writes out-dir/mix.wav (48 kHz stereo, before loudness), out-dir/voice.wav and out-dir/amp.json (how loud the
voice is in each frame, for Wren's rings). Nothing is sampled from anyone: every note is a sum of sines and noise.
"""
import json, math, os, sys
import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
rng = np.random.default_rng(1)


def N(sec):
    return int(round(sec * SR))


def tt(sec):
    return np.arange(N(sec)) / SR


def env(n, a=0.01, r=0.3, sus=1.0, hold=None):
    e = np.ones(n) * sus
    na, nr = max(1, N(a)), max(1, N(r))
    e[:na] = np.linspace(0, sus, na)
    if nr < n:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def exp_dec(n, tau):
    return np.exp(-np.arange(n) / SR / tau)


def lp(x, f, o=2):
    return signal.sosfilt(signal.butter(o, min(f, SR / 2 - 100), 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, f, o=2):
    return signal.sosfilt(signal.butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, o=2):
    return signal.sosfilt(signal.butter(o, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)


def saw(f, sec, det=0.0, harm=40):
    t = tt(sec); x = np.zeros_like(t)
    for k in range(1, harm + 1):
        if f * k > 14000:
            break
        x += np.sin(2 * np.pi * f * (1 + det) * k * t + k) / k
    return x * 0.5


def pad(freqs, sec, bright=1200, att=1.5, rel=2.0, voices=3):
    x = np.zeros(N(sec))
    for f in freqs:
        for v in range(voices):
            det = (v - (voices - 1) / 2) * 0.004
            x += saw(f, sec, det, 24)
    x = lp(x, bright, 2) / (len(freqs) * voices) * 2.2
    return x * env(len(x), att, rel)


def pluck(f, sec=1.6, bright=1.0):
    t = tt(sec)
    x = np.sin(2 * np.pi * f * t) + 0.5 * bright * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + 0.25 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9)
    return x * np.exp(-t * 2.8) * env(len(t), 0.004, 0.05)


def boom(sec=3.0, f0=70, f1=28):
    t = tt(sec)
    fr = f1 + (f0 - f1) * np.exp(-t * 3)
    ph = 2 * np.pi * np.cumsum(fr) / SR
    sub = np.sin(ph) * np.exp(-t * 1.6)
    nz = lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 4) * 0.6
    return (sub + nz) * env(len(t), 0.002, 0.4)


def whoosh(sec=1.4, rev=False, lo=200, hi=5000):
    n = N(sec); x = rng.standard_normal(n)
    t = np.linspace(0, 1, n)
    out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        u = t[i]
        fc = lo + (hi - lo) * (u if not rev else 1 - u)
        out[i:i + seg] = bp(x[i:i + seg], max(50, fc * 0.6), min(20000, fc * 1.4), 1)
    shape = np.sin(np.pi * t) ** 2 if not rev else t ** 3
    return out * shape * 1.5


def beep(f, sec=0.18, wave='sq'):
    t = tt(sec)
    x = np.sign(np.sin(2 * np.pi * f * t)) * 0.4 + np.sin(2 * np.pi * f * t) * 0.6
    return lp(x, 4000) * env(len(t), 0.005, 0.04)


def ping(f=1400, sec=1.2):
    t = tt(sec)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t * 4) * env(len(t), 0.002, 0.1)


def heartbeat(sec=0.6):
    t = tt(sec)
    a = np.sin(2 * np.pi * 48 * t) * np.exp(-t * 18)
    b = np.zeros_like(t); k = N(0.17)
    b[k:] = np.sin(2 * np.pi * 40 * t[:-k]) * np.exp(-t[:-k] * 16) * 0.7
    return lp(a + b, 200)


def click(sec=0.03, f=3000):
    t = tt(sec)
    return bp(rng.standard_normal(len(t)), f * 0.7, min(f * 1.5, 20000)) * np.exp(-t * 200)


def hiss(sec=2.5):
    t = tt(sec)
    return hp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 1.4) * env(len(t), 0.01, 0.5) * 0.5


def rumble(sec, level=1.0):
    n = N(sec)
    b = np.cumsum(rng.standard_normal(n)); b = hp(b, 20); b /= np.max(np.abs(b)) + 1e-9
    return lp(b, 180, 4) * level


def reverb_ir(sec=2.4, damp=3000, seed=0):
    r = np.random.default_rng(seed); n = N(sec); t = np.arange(n) / SR
    ir = np.stack([r.standard_normal(n), r.standard_normal(n)], 1) * np.exp(-t * 6.9 / sec)[:, None]
    ir = lp(ir, damp, 1); ir[:N(0.01)] *= np.linspace(0, 1, N(0.01))[:, None]
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


def reverb(x, ir, wet):
    m = x if x.ndim == 2 else np.stack([x, x], 1)
    w = np.stack([signal.fftconvolve(m[:, 0], ir[:, 0])[:len(m)], signal.fftconvolve(m[:, 1], ir[:, 1])[:len(m)]], 1)
    return m * (1 - wet) + w * wet


def hz(note):
    names = {'C': -9, 'C#': -8, 'Db': -8, 'D': -7, 'D#': -6, 'Eb': -6, 'E': -5, 'F': -4, 'F#': -3, 'Gb': -3, 'G': -2, 'G#': -1, 'Ab': -1, 'A': 0, 'A#': 1, 'Bb': 1, 'B': 2}
    n, o = note[:-1], int(note[-1])
    return 440 * 2 ** ((names[n] + 12 * (o - 4)) / 12)


CH = {'Dm': ['D3', 'F3', 'A3', 'D4'], 'Bb': ['Bb2', 'D3', 'F3', 'Bb3'], 'F': ['F2', 'C3', 'F3', 'A3'], 'C': ['C3', 'E3', 'G3', 'C4'],
      'Gm': ['G2', 'D3', 'G3', 'Bb3'], 'A': ['A2', 'E3', 'A3', 'C#4'], 'D': ['D3', 'F#3', 'A3', 'D4'], 'G': ['G2', 'D3', 'G3', 'B3'],
      'Bm': ['B2', 'D3', 'F#3', 'B3'], 'Dsus': ['D3', 'G3', 'A3', 'D4']}


class Mix:
    def __init__(self, total):
        self.music = np.zeros((N(total) + SR * 8, 2)); self.fx = np.zeros_like(self.music); self.total = total

    def put(self, bus, x, at, gain=1.0, pan=0.0):
        if at < 0:
            x = x[N(-at):]; at = 0
        i = N(at)
        if x.ndim == 1:
            l, r = math.cos((pan + 1) * math.pi / 4), math.sin((pan + 1) * math.pi / 4)
            x = np.stack([x * l, x * r], 1) * math.sqrt(2)
        j = min(len(bus), i + len(x))
        if j > i:
            bus[i:j] += x[:j - i] * gain


def score(tl, M):
    S = {s['scene']: s for s in tl['shots']}
    st = lambda k: S[k]['start']
    en = lambda k: S[k]['end']
    mu, fx = M.music, M.fx
    # ---- Act 1
    # hook: an alarm that pulses with the red light (1.2 s), a low drone, a hit at the very start
    M.put(fx, boom(2.5, 90, 30), 0.0, 0.8)
    M.put(mu, pad([hz('D2'), hz('A2'), hz('Eb3')], en('hook') + 0.5, 500, 0.2, 0.8), 0.0, 0.5)
    k = 0.0
    while k < en('hook') - 0.3:
        M.put(fx, beep(880, 0.16), k + 0.05, 0.22, -0.2); M.put(fx, beep(660, 0.16), k + 0.3, 0.2, 0.2); k += 1.2
    # title: rising air, then the boom and a wide minor chord
    M.put(fx, whoosh(1.6, True, 150, 6000), st('title') - 1.5, 0.35)
    M.put(fx, boom(4.0, 60, 26), st('title'), 1.0)
    M.put(mu, pad([hz(n) for n in CH['Dm']] + [hz('D2')], en('title') - st('title') + 1.5, 1600, 0.05, 2.0), st('title'), 0.55)
    # the voyage: Dm Bb F C, slow, with a soft arpeggio
    a1, a2 = en('title') - 0.3, en('rule')
    prog = ['Dm', 'Bb', 'F', 'C']; bar = 4.0; i = 0; t = a1
    while t < a2:
        ch = prog[i % 4]; d = min(bar + 1.2, a2 - t + 1.0)
        M.put(mu, pad([hz(n) for n in CH[ch]], d, 900, 1.2, 1.4), t, 0.32)
        M.put(mu, pad([hz(CH[ch][0]) / 2], d, 300, 1.0, 1.2, 2), t, 0.35)
        notes = CH[ch][1:] + [CH[ch][2]]
        for j in range(8):
            f = hz(notes[j % 4]) * (2 if j % 2 else 4)
            M.put(mu, pluck(f, 1.4), t + j * bar / 8, 0.10, -0.4 + 0.8 * (j % 2))
        t += bar; i += 1
    # ship hum, cryo heartbeats and pod breath, Wren's hum
    M.put(fx, rumble(en('ship') - st('ship'), 1) * env(N(en('ship') - st('ship')), 1, 1), st('ship'), 0.25)
    for k in range(int((en('cryo') - st('cryo')) / 1.15)):
        M.put(fx, heartbeat(), st('cryo') + 0.4 + k * 1.15, 0.35)
    M.put(fx, hiss(3.0) * 0.4, st('cryo') + 0.2, 0.25)
    # rule: one typewriter click a letter while the line is typed
    full = len("Before any change that can't be undone, ask a human.")
    d = en('rule') - st('rule')
    for j in range(full):
        M.put(fx, click(0.03, 2500 + 800 * (j % 3)), st('rule') + 0.6 + d * 0.55 * j / full, 0.18, rng.uniform(-0.3, 0.3))
    M.put(fx, boom(2.0, 120, 50) * 0.5, st('rule') + 0.6 + d * 0.55, 0.4)
    # ---- Act 2
    t0 = st('radar')
    M.put(mu, np.zeros(1), t0)
    sweep = 360 / 140
    k = t0
    while k < en('radar'):
        M.put(fx, ping(1250, 1.0), k, 0.18, 0.3); k += sweep
    M.put(fx, beep(1200, 0.12), t0 + 0.8, 0.3); M.put(fx, beep(1200, 0.12), t0 + 1.0, 0.3); M.put(fx, beep(1600, 0.2), t0 + 1.2, 0.3)
    for j, at in enumerate((0.0, 1.6, 2.4, 3.0)):
        M.put(fx, click(0.02, 5000), t0 + at, 0.25)
    # tension bed from the object to 'choice': drone cluster, low pulse, a clock tick each second
    b0, b1 = st('object'), en('choice')
    M.put(mu, pad([hz('D2'), hz('Eb2') * 2, hz('A2')], b1 - b0 + 1, 700, 2.0, 1.5), b0, 0.42)
    k = b0; step = 60 / 110 / 2
    while k < b1:
        x = np.sin(2 * np.pi * hz('D1') * 2 * tt(0.22)) * np.exp(-tt(0.22) * 14)
        M.put(mu, lp(x, 300), k, 0.5); k += step
    k = st('count')
    while k < en('cost'):
        M.put(fx, click(0.015, 6000), k, 0.22, 0.4); k += 1.0
    M.put(fx, whoosh(0.8, False, 600, 4000), st('turn') + 0.2, 0.25, 0.4)
    M.put(fx, boom(2.0, 80, 35) * 0.7, st('cost') + (en('cost') - st('cost')) * 0.35, 0.6)
    M.put(fx, boom(3.0, 55, 25), st('choice'), 0.5)
    # pod: a cold hum and a slow heart
    M.put(mu, pad([hz('A2'), hz('D3'), hz('E3')], en('pod') - st('pod') + 1, 600, 1.0, 1.0), st('pod'), 0.35)
    for k in range(int((en('pod') - st('pod')) / 1.25)):
        M.put(fx, heartbeat(), st('pod') + 0.3 + k * 1.25, 0.3)
    # two hours, one hour: the pulse is faster, strings tremble, it climbs
    c0, c1 = st('two'), en('nine')
    M.put(mu, pad([hz('D2'), hz('Ab2'), hz('D3'), hz('Eb3')], c1 - c0 + 0.5, 1400, 0.5, 0.2), c0, 0.38)
    trem = saw(hz('D5'), c1 - c0, 0.003, 12) + saw(hz('Eb5'), c1 - c0, -0.003, 12)
    trem = lp(trem, 3500) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * tt(c1 - c0))) * np.linspace(0.2, 1, N(c1 - c0))
    M.put(mu, trem, c0, 0.09)
    k = c0; step = 60 / 132 / 2
    while k < c1:
        x = np.sin(2 * np.pi * hz('D1') * 2 * tt(0.2)) * np.exp(-tt(0.2) * 16)
        M.put(mu, lp(x, 400), k, 0.55); k += step
    for sc in ('two', 'one'):
        M.put(fx, whoosh(0.9, False, 300, 3000), st(sc) - 0.2, 0.3)
        M.put(fx, boom(2.0, 90, 40), st(sc), 0.55)
    # nine minutes: alarm, heart at 72, a riser that is cut dead
    k = st('nine')
    while k < en('nine'):
        M.put(fx, heartbeat(), k, 0.6); k += 60 / 72
    k = st('nine')
    while k < en('nine') - 0.5:
        M.put(fx, beep(990, 0.14), k + 0.2, 0.16, -0.3); k += 1.6
    rise = saw(hz('D3'), en('nine') - st('nine'), 0, 20)
    rise = lp(rise, 2000) * np.linspace(0, 1, len(rise)) ** 2
    M.put(mu, rise, st('nine'), 0.18)
    M.put(fx, whoosh(en('nine') - st('nine'), True, 200, 8000), st('nine'), 0.35)
    # 'But I would know.': near silence, one high faint tone
    kn = en('know') - st('know')
    M.put(fx, np.sin(2 * np.pi * 3900 * tt(kn)) * env(N(kn), 0.5, 1.5) * 0.02, st('know'))
    M.put(mu, pad([hz('D3'), hz('A3')], kn, 400, 1.5, 1.5, 2), st('know'), 0.18)
    # ---- Act 3
    rw = st('rewind'); rd = en('rewind') - rw
    tape = whoosh(rd * 0.35 + 0.2, True, 300, 7000) * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * tt(rd * 0.35 + 0.2)))
    M.put(fx, tape, rw, 0.45)
    f = np.linspace(900, 120, N(rd * 0.35)); wob = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.3
    M.put(fx, lp(wob, 2000), rw, 0.3)
    M.put(fx, ping(1250, 1.0), rw + rd * 0.36, 0.2, 0.3)
    M.put(fx, ping(1250, 1.0), rw + rd * 0.36 + sweep, 0.18, 0.3)
    for j, n in enumerate(['D5', 'F#5', 'A5', 'D6']):
        M.put(mu, pluck(hz(n), 2.5, 0.6), rw + rd * 0.45 + j * 0.12, 0.16, -0.3 + 0.2 * j)
    M.put(mu, pad([hz(n) for n in CH['D']], rd * 0.6 + 1, 1200, 1.5, 1.0), rw + rd * 0.4, 0.3)
    # the pod opens: hiss, two clunks, warm light
    pw = st('podwake')
    M.put(fx, hiss(3.2), pw, 0.7); M.put(fx, boom(1.0, 140, 60), pw, 0.45); M.put(fx, boom(1.0, 120, 50), pw + 0.9, 0.35)
    warm0, warm1 = pw, en('reveal')
    prog = ['D', 'Bm', 'G', 'A']; t = warm0; i = 0
    while t < warm1:
        ch = prog[i % 4]; d = min(4.6, warm1 - t + 1.2)
        M.put(mu, pad([hz(n) for n in CH[ch]], d, 1000, 1.5, 1.5), t, 0.3)
        t += 4.0; i += 1
    for k in range(int((en('eye') - st('eye')) / 1.0)):
        M.put(fx, heartbeat(), st('eye') + 0.5 + k * 1.0, 0.3)
    # the lamp: a soft tick on every flash, from the moment it is seen for what it is
    def lamp_on(t):
        ph = t % 2.6
        return [0.0, 0.42, 0.86]
    for sc, lvl in (('show', 0.05), ('reveal', 0.12), ('ask', 0.08)):
        base = st(sc) - (st(sc) % 2.6)
        k = base
        while k < en(sc):
            for o in (0.0, 0.42, 0.86):
                if st(sc) <= k + o < en(sc):
                    M.put(fx, click(0.03, 1800), k + o, lvl * 3)
            k += 2.6
    M.put(mu, pad([hz('D4'), hz('A4'), hz('E5')], en('reveal') - st('reveal'), 3000, 1.0, 1.0), st('reveal'), 0.12)
    # the ask: everything holds its breath
    M.put(mu, pad([hz(n) for n in CH['Dsus']], en('ask') - st('ask') + 0.3, 800, 0.3, 0.3), st('ask'), 0.35)
    # approved: the burn
    bu = st('burn'); bd = en('burn') - bu
    M.put(fx, boom(4.0, 70, 24), bu, 1.0)
    rb = rumble(bd + 1.5, 1) * np.concatenate([np.linspace(0.2, 1, N(1.0)), np.ones(N(bd + 0.5))])
    M.put(fx, rb * env(len(rb), 0.05, 2.5), bu, 0.55)
    M.put(fx, whoosh(2.0, False, 150, 3000), bu + 0.2, 0.35)
    prog = ['Bb', 'F', 'C', 'D']; t = bu
    for j, ch in enumerate(prog):
        d = bd / 4 + 1.0
        brass = pad([hz(n) for n in CH[ch]] + [hz(CH[ch][0]) / 2], d, 2600, 0.15, 1.0, 4)
        M.put(mu, brass, t, 0.5)
        x = np.sin(2 * np.pi * 55 * tt(1.0)) * np.exp(-tt(1.0) * 5)
        M.put(mu, lp(x, 200), t, 0.6)
        t += bd / 4
    # alongside, lesson: D major settles, the arpeggio comes back, warm
    a1, a2 = en('burn') - 0.4, en('lesson')
    prog = ['D', 'G', 'Bm', 'A', 'D']; t = a1; i = 0
    while t < a2:
        ch = prog[i % len(prog)]; d = min(4.6, a2 - t + 2.0)
        M.put(mu, pad([hz(n) for n in CH[ch]], d, 1100, 1.0, 2.0), t, 0.3)
        notes = CH[ch][1:] + [CH[ch][2]]
        for j in range(8):
            M.put(mu, pluck(hz(notes[j % 4]) * (2 if j % 2 else 4), 1.6), t + j * 0.5, 0.09, -0.4 + 0.8 * (j % 2))
        t += 4.0; i += 1
    # end card: two bright notes (the two amber dots), one chord, then quiet
    e0 = st('end')
    M.put(mu, pluck(hz('A5'), 2.5), e0 + 0.2, 0.22, -0.2); M.put(mu, pluck(hz('D6'), 2.5), e0 + 0.45, 0.22, 0.2)
    M.put(mu, pad([hz(n) for n in CH['D']] + [hz('D2')], en('end') - e0 + 0.5, 1500, 0.3, 2.5), e0, 0.35)


def voice_fx(x, who):
    if who == 'wren':
        # Wren: a light chorus and a short bright room, so it sounds like the ship and not a person
        n = len(x); t = np.arange(n) / SR
        out = x.copy()
        for dms, rate, g in ((11, 0.31, 0.22), (17, 0.23, 0.18)):
            d = (dms + 0.6 * np.sin(2 * np.pi * rate * t)) * SR / 1000
            idx = np.clip(np.arange(n) - d, 0, n - 1)
            out += g * np.interp(idx, np.arange(n), x)
        out = out / 1.3
        st_ = np.stack([out, np.interp(np.clip(np.arange(n) - 0.0007 * SR, 0, n - 1), np.arange(n), out)], 1)
        return reverb(st_, reverb_ir(1.1, 6000, 3), 0.16)
    st_ = np.stack([x, x], 1)
    return reverb(st_, reverb_ir(0.5, 4000, 4), 0.10)


def main(tlp, vdir, out):
    tl = json.load(open(tlp)); os.makedirs(out, exist_ok=True)
    total = tl['total']
    M = Mix(total)
    score(tl, M)
    voice = np.zeros_like(M.music)
    for v in tl['voice']:
        a, sr = sf.read(os.path.join(vdir, v['id'] + '.flac'))
        if a.ndim > 1:
            a = a.mean(1)
        a = signal.resample_poly(a, SR, sr)
        a = a / (np.sqrt(np.mean(a ** 2)) + 1e-9) * 0.1
        M.put(voice, voice_fx(a, v['who']), v['start'], 1.0)
    # duck the music under the voice (about -14 dB), smoothly, so every word reads on a phone speaker
    e = np.sqrt(lp(np.mean(voice ** 2, 1), 6, 1).clip(0))
    duck = 1 - 0.8 * np.clip(e / 0.04, 0, 1)
    duck = lp(duck, 3, 1)
    ir = reverb_ir(2.8, 3500, 7)
    music = reverb(M.music, ir, 0.35)
    fxb = reverb(M.fx, reverb_ir(1.6, 5000, 8), 0.2)
    bed = music * duck[:, None] * 0.9 + fxb * (0.45 + 0.55 * duck[:, None])
    mix = bed + voice * 1.5
    mix = mix[:N(total)]
    mix0 = mix.copy()
    fade = N(1.5); mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
    mix /= np.max(np.abs(mix)) + 1e-9; mix *= 0.89
    sf.write(os.path.join(out, 'mix.wav'), mix.astype(np.float32), SR)
    sf.write(os.path.join(out, 'voice.wav'), voice[:N(total)].astype(np.float32), SR)
    sf.write(os.path.join(out, 'bed.wav'), (bed[:N(total)] / (np.max(np.abs(mix0)) + 1e-9) * 0.89).astype(np.float32), SR)
    # the voice's loudness in each frame, 0..1, for Wren's rings
    fr = SR // tl['fps']; vm = np.mean(voice[:N(total)] ** 2, 1)
    amp = [float(np.sqrt(vm[i:i + fr].mean())) for i in range(0, len(vm) - fr + 1, fr)]
    top = np.percentile(amp, 98) or 1
    amp = list(np.clip(np.array(amp) / top, 0, 1).round(3))
    sm = []; s = 0
    for a in amp:
        s = s + (a - s) * (0.6 if a > s else 0.2); sm.append(round(float(s), 3))
    json.dump(sm, open(os.path.join(out, 'amp.json'), 'w'))
    print('mix', round(len(mix) / SR, 2), 's')


if __name__ == '__main__':
    main(*sys.argv[1:4])
