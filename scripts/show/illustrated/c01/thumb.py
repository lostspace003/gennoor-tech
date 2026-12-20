import sys
from PIL import Image
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_stage', 0.5, 0.6, 1.1)
figure(c, art('worker_happy', 760), 1500, 1060, 0.0, 'w')
put(c, art('dolls', 330), 1000, 1040)
letters = 'AI FOUNDATIONS'
for i, ch in enumerate(letters):
    if ch == ' ': continue
    put(c, tile(ch, 110, tint=[TERRA, BUTTER, SAGE, SKY, CORAL][i % 5], pad=(26, 16)), 120 + i * 92 + (40 if i > 2 else 0), 200, anchor=(0.5, 0.5), rot=[-4, 3, 0, -3, 4, -2, 3, -4, 2, -3, 4, -2, 3, 0][i])
put(c, tile(['What AI really is,', 'for people who', "don't code"], 66, tint=CREAM), 470, 620, anchor=(0.5, 0.5))
put(c, tile('No hype. No fear.', 60, tint=BUTTER), 470, 900, anchor=(0.5, 0.5))
c.convert('RGB').resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
