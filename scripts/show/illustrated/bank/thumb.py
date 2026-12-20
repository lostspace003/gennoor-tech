import sys
from PIL import Image
from kit import *
c = Image.new('RGBA', (W, H)); cam = (0.1, 0.42, 1.2); bg(c, 'bg_fort_night', *cam); stars(c, 0.0, 50, 0.3)
c.alpha_composite(Image.new('RGBA', (W, H), (20, 14, 30, 70)))
put(c, art('cart', 300), 560, 960)
put(c, cartouche([('\u20b992.5 crore', 150, VERM), ('taken in a bank cyberattack', 52, INK, 'body')], pad=(90, 30)), 1330, 300, anchor=(0.5, 0.5))
for i, n in enumerate(['a_watch', 'a_count', 'a_keys']):
    put(c, art(n, 430 if n != 'a_count' else 380), 1000 + i * 300, H - 40)
put(c, cartouche([('Is this normal?', 84, LAPIS)], pad=(80, 24)), 1330, 600, anchor=(0.5, 0.5))
out = folio(c, 0.0)
out.convert('RGB').resize((1280, 720), Image.LANCZOS).save(sys.argv[1], quality=92)
