import sys
from PIL import Image
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_board', 0.5, 0.6, 1.15)
c.alpha_composite(Image.new('RGBA', (W, H), BLACK + (80,)))
for i, (pc, x) in enumerate([('knight', 1260), ('king', 1520), ('queen', 1760)]):
    im = art(pc, [520, 700, 600][i]); shadow(c, x, 1040, im.width * 0.7); put(c, im, x, 1040)
put(c, plaque([L('From pilots', 110, 'deco'), L('to strategy', 110, 'deco')], pad=(70, 40)), 560, 330, anchor=(0.5, 0.5))
put(c, plaque([L('AI STRATEGY FOR THE C-SUITE', 56, 'sansb')]), 560, 700, anchor=(0.5, 0.5))
put(c, plaque([L('ON ONE PAGE', 60, 'deco', IVORY)], fill=RUBY + (255,)), 560, 900, anchor=(0.5, 0.5))
c.convert('RGB').resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
