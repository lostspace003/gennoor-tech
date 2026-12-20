import sys
from PIL import Image, ImageDraw
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_soc', 0.5, 0.5, 1.1); shade(c, 120)
for i, (n, col) in enumerate([('ag_watch', SKY), ('ag_count', AMBER), ('ag_keys', MINT)]):
    x = 1180 + i * 260; glow(c, x, 700, 300, col, 90); put(c, art(n, 620), x, H + 10)
put(c, logo_card(110, 14), 50, 250, anchor=(0, 0.5))
put(c, pill('AS REPORTED', 46, RED, WHITE, 'head', (26, 10)), 50, 380, anchor=(0, 0.5))
d = ImageDraw.Draw(c)
d.text((90, 420), '\u20b992.5 CRORE', font=font('bold', 160), fill=WHITE)
d.text((96, 615), 'CYBERATTACK', font=font('head', 150), fill=(255, 210, 90))
put(c, pill('Could AI agents catch it?', 56, WHITE, NAVY, 'bold', (34, 14)), 50, 900, anchor=(0, 0.5))
out = finish(c, 0.0)
out.resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
