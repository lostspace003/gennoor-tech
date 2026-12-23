"""Captions (VTT), the YouTube text with chapters, the script, for the journey film v2 and the ad."""
import sys, os
from tl import TL, LONG, AD, AD_KW, BANK
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'

def vtt(T, path, maxc=42):
    cues = []
    for ln in T.lines:
        words = BANK[ln['id']].get('words_text') or None
        ws = ln['words']
        cur = [];
        def flush():
            if cur: cues.append((cur[0]['start'], cur[-1]['end'] + 0.25, ' '.join(w['w'] for w in cur)))
        for w in ws:
            if cur and (len(' '.join(x['w'] for x in cur + [w])) > maxc * 2 or (cur[-1]['w'].endswith(('.', '?')) and len(' '.join(x['w'] for x in cur)) > 30)):
                flush(); cur = []
            cur.append(w)
        flush()
    out = ['WEBVTT', '']
    for i, (a, b, s) in enumerate(cues):
        if i + 1 < len(cues): b = min(b, cues[i + 1][0] - 0.02)
        # two lines at most
        words = s.split(); l1 = [];
        while words and len(' '.join(l1 + [words[0]])) <= maxc: l1.append(words.pop(0))
        s2 = ' '.join(l1) + ('\n' + ' '.join(words) if words else '')
        out += [f'{ts(a)} --> {ts(b)}', s2, '']
    open(path, 'w').write('\n'.join(out))

def script(T, path, title):
    names = {'cold': 'Cold open', 'claude': 'Building with Claude', 'op': 'Opening', 'own': 'Who I am', 'journey': 'My road', 'why': 'Why we are here',
             'tools': 'Concepts beat tools', 'build': 'Built with agents', 'runs': 'A business that runs itself', 'cloud': 'The cloud underneath',
             'abcd': 'The new ABCD', 'path': 'Your path', 'offer': 'What you get', 'courses': 'How we teach', 'next': "What's next", 'close': 'Close', 'ad': ''}
    out = [title, '']
    last = None
    for ln in T.lines:
        if ln['block'] != last:
            last = ln['block']
            if names.get(last): out += ['', f'[{ts(ln["start"])[3:8]}] {names[last].upper()}']
        out.append(BANK[ln['id']].get('text'))
    open(path, 'w').write('\n'.join(out) + '\n')

T = TL(LONG)
vtt(T, f'{OUT}/Captions, journey film (English).vtt')
script(T, f'{OUT}/Script, journey film (what is said).txt', 'A IS FOR AGENT: MY JOURNEY, AND WHY YOU SHOULD LEARN TO BUILD AGENTS (journey film, version 3)')
A = TL(AD, **AD_KW)
vtt(A, f'{OUT}/Captions, 1-minute reel (English).vtt', maxc=30)
script(A, f'{OUT}/Script, 1-minute reel (what is said).txt', 'THE 1-MINUTE REEL (version 3)')
chap = [('cold', 'What should you learn that will not go out of date?'), ('own', 'Who I am'), ('journey', 'My road, from automobile engineer to founder'), ('why', 'Why we are here (and Rattle)'),
        ('tools', 'Concepts beat tools'), ('build', 'Built with agents: the website and the Learning Studio'), ('runs', 'A business that runs itself: the admin centre'),
        ('cloud', 'The cloud underneath'), ('abcd', 'The new ABCD: create, understand, secure, test'), ('claude', 'Building with Claude: Claude Code, your own agents, certifications'),
        ('path', 'Your path: company, freelancer, student'), ('offer', 'What you get'), ('courses', 'How we design a course'), ('next', 'Our trainers, and what is coming next'), ('close', 'See you inside')]
lines = []
for name, lab in chap:
    t = 0 if name == 'cold' else T.bb[name]['start'] - 0.9
    lines.append(f'{int(t // 60)}:{int(t % 60):02d} {lab}')
open(f'{OUT}/_chapters.txt', 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))
