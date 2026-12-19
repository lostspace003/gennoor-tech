from PIL import Image, ImageDraw, ImageFilter
from kit import *
TW, TH = 1280, 720
bgim = Image.open(ART / 's3_bg.png').convert('RGBA')
f = max(TW / bgim.width, TH / bgim.height) * 1.08
bgim = bgim.resize((int(bgim.width * f), int(bgim.height * f)), Image.LANCZOS)
c = bgim.crop((int((bgim.width - TW) * 0.6), int((bgim.height - TH) * 0.55), int((bgim.width - TW) * 0.6) + TW, int((bgim.height - TH) * 0.55) + TH))
# a soft cream wash on the left so the words stand out
m = Image.new('L', (TW, TH), 0); d = ImageDraw.Draw(m)
for x in range(TW):
    d.line([(x, 0), (x, TH)], fill=int(max(0, 215 * (1 - x / 760))))
c.paste(Image.new('RGBA', (TW, TH), PAPER + (255,)), (0, 0), m)
hero = Image.open(ART / 'thumb_hero.png').convert('RGBA'); hero = hero.crop(hero.getchannel('A').getbbox())
hero = hero.resize((900, int(hero.height * 900 / hero.width)), Image.LANCZOS)
sh = shadow_of(hero, 16, 90, (14, 20)); c.alpha_composite(sh, (TW - hero.width + 150 - 16, TH - hero.height + 70 - 16))
c.alpha_composite(hero, (TW - hero.width + 150, TH - hero.height + 70))
d = ImageDraw.Draw(c)
plate = sign('AB-620', 'Copilot Studio', size=86, subsize=36, fill=NAVY)
c.alpha_composite(plate, (40, 34))
for i, (txt, col) in enumerate([('3 STOPS TO A', NAVY), ('REAL AI AGENT', ORANGE)]):
    f2 = font('bebas', 150)
    y = 250 + i * 150
    d.text((48, y + 6), txt, font=f2, fill=(20, 28, 45, 90))
    d.text((44, y), txt, font=f2, fill=col, stroke_width=6, stroke_fill=CREAM)
out = film_look_t = c.convert('RGB')
out.save('/home/user/work/thumbnail.jpg', quality=92)
print(out.size)
