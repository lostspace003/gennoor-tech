import sys
from PIL import Image
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_street', 0.5, 0.55, 1.1); rain(c, 0.0, 140)
c.alpha_composite(Image.new('RGBA', (W, H), INK + (60,)))
put(c, art('crew', 640), 1320, 1080)
put(c, title_card([('4 AI AGENTS', 120, WHITE), ('RUN THE BACK OFFICE', 64, WHITE)]), 520, 300, anchor=(0.5, 0.5))
put(c, stamp('A PERSON APPROVES', 70, rot=-6), 520, 640, anchor=(0.5, 0.5))
put(c, casefile([('Microsoft Foundry + Claude', 54, INK)], clip=False), 520, 880, anchor=(0.5, 0.5))
c.convert('RGB').resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
