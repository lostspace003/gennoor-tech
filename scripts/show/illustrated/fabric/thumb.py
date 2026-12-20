import sys
from PIL import Image
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_town', 0.5, 0.5, 1.1)
c.alpha_composite(Image.new('RGBA', (W, H), (20, 60, 70, 70)))
for i, (x, y) in enumerate([(1180, 700), (1380, 640), (1560, 760), (1300, 860), (1700, 600)]):
    put(c, art('parcel', 120), x, y); glowdot(c, x + 40, y - 130, 22, [MINT, SUN, MINT, CORAL, MINT][i])
put(c, art('dashboard', 520), 1560, 560, anchor=(0.5, 0.5))
put(c, card([('Score every order', 92, INK), ('the moment it arrives', 74, TEAL)], pad=(56, 36)), 60, 120, anchor=(0, 0))
put(c, card([('LIVE', 80, WHITE)], fill=CORAL, dot=WHITE, pad=(40, 24)), 80, 560, anchor=(0, 0))
put(c, card([('Real-time AI on Microsoft Fabric', 54, WHITE)], fill=TEAL, pad=(40, 22)), 60, 860, anchor=(0, 0))
c.convert('RGB').resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
