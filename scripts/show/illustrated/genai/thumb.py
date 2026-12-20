"""The Generative AI for Engineers thumbnail, 1280x720, from the film's own layers, made at 1920x1080 then scaled."""
import sys
from PIL import Image, ImageDraw
import film
from kit import *
c = Image.new('RGBA', (W, H))
bg(c, 'bg_title', 0.4, 0.6, 1.25)
c.alpha_composite(Image.new('RGBA', (W, H), DEEP + (90,)))
d = ImageDraw.Draw(c)
put(c, ptext('FIRST PROMPT', 11, WHITE, shadow_col=MAGENTA), 60, 70, anchor=(0, 0))
put(c, ptext('TO AI AGENTS', 11, AMBER, shadow_col=MAGENTA), 60, 200, anchor=(0, 0))
put(c, boxed([('7 LEVELS', LIME)], 7, pad=(30, 26)), 60, 340, anchor=(0, 0))
hero = sprite('hero_cheer', 520); shadow(c, 1480, 1000, hero.width * 0.7); put(c, hero, 1480, 1000)
put(c, sprite('bot_happy', 260), 1240, 640)
for i in range(7):
    x = 150 + i * 150; y = 700
    c.alpha_composite(panel(132, 132, DEEP, WHITE, TEAL), (snap(x - 66), snap(y - 66)))
    put(c, film.icon(i, 96), x, y, anchor=(0.5, 0.5))
    put(c, ptext(str(i + 1), 3, AMBER), x + 46, y + 46, anchor=(0.5, 0.5))
put(c, ptext('GENERATIVE AI FOR ENGINEERS', 5, CREAM), 60, 860, anchor=(0, 0))
out = c.convert('RGB').resize((1280, 720), Image.LANCZOS)
out.save(sys.argv[1], quality=92); print(out.size)
