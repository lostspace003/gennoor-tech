import sys
from PIL import Image, ImageDraw
from kit import *
c = Image.new('RGBA', (W, H)); bg(c, 'bg_street', 0.4, 0.5, 1.08); shade(c, 70, (40, 20, 90))
ray = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(ray)
for i in range(18):
    a0 = i * math.pi / 9
    d.polygon([(1450, 560), (1450 + math.cos(a0) * 1600, 560 + math.sin(a0) * 1600), (1450 + math.cos(a0 + 0.17) * 1600, 560 + math.sin(a0 + 0.17) * 1600)], fill=(255, 220, 90, 70))
c.alpha_composite(ray)
put(c, art('raccoons_b', 330), 1180, 700)
put(c, art('moneybag', 170), 1500, 300, anchor=(0.5, 0.5), rot=-12)
for i, (n, col) in enumerate([('bot_watch_b', SKY), ('bot_count_b', YEL), ('bot_keys_b', MINT)]):
    x = 1300 + i * 230; glow(c, x, 820, 220, col, 90); put(c, art(n, 420), x, H + 30)
put(c, logo_card(100, 12), 40, 240, anchor=(0, 0.5))
put(c, bubble('AS REPORTED', 44, RED, WHITE), 40, 370, anchor=(0, 0.5))
put(c, bubble('\u20b992.5 crore', 150, YEL, NAVY), 30, 540, anchor=(0, 0.5))
put(c, bubble('CYBERATTACK!', 104, WHITE, RED), 30, 760, anchor=(0, 0.5))
put(c, bubble('Could AI agents stop it?', 54, MINT, NAVY), 30, 940, anchor=(0, 0.5))
out = finish(c, 0.0)
out.resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
