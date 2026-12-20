import sys
from PIL import Image
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_storm', 0.5, 0.6, 1.1)
put(c, art('ship', 620), 1380, 1000, rot=-3)
put(c, art('lighthouse', 640), 1820, 1080)
put(c, cartouche([('AI governance', 96, SUMI), ('for boards', 96, VERM)], pad=(60, 34)), 560, 300, anchor=(0.5, 0.5))
put(c, cartouche([('5 questions  ·  6 risks', 60, SUMI), ('1 charter', 60, VERM)]), 560, 700, anchor=(0.5, 0.5))
c.convert('RGB').resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
