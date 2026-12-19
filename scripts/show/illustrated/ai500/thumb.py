"""The AI-500 thumbnail, 1280x720, from the film's own layers; every word set here."""
import sys
from PIL import Image, ImageDraw, ImageFilter
import kit
from kit import *
TW, TH = 1280, 720
src = Image.open(ART / 'stage_bg.png').convert('RGBA')
f = TW / src.width * 1.25
src = src.resize((int(src.width * f), int(src.height * f)), Image.LANCZOS)
x0 = (src.width - TW) // 2; y0 = int((src.height - TH) * 0.85)
c = src.crop((x0, y0, x0 + TW, y0 + TH))
# darken the left half so the words read
m = Image.new('L', (TW, TH), 0); d = ImageDraw.Draw(m)
for x in range(TW): d.line([(x, 0), (x, TH)], fill=int(max(0, 190 * (1 - x / 720))))
c.alpha_composite(Image.composite(Image.new('RGBA', (TW, TH), DEEP + (255,)), Image.new('RGBA', (TW, TH), (0, 0, 0, 0)), m))
def stand(im, x, y, sh=True):
    if sh: c.alpha_composite(shadow_of(im, 10, 120, (10, 12)), (int(x - im.width / 2 - 10 + 10), int(y - im.height - 10 + 12)))
    c.alpha_composite(im, (int(x - im.width / 2), int(y - im.height)))
# the orchestra behind, the conductor in front
for name, x, y in [('m5', 1185, 560), ('m2', 760, 585), ('m1', 1150, 700), ('m4', 1230, 706)][:2]:
    stand(art(name, 250), x, y)
stand(art('m1', 270), 690, 712); stand(art('m4', 260), 1215, 712)
cond = art('conductor', 470)
glow_im = Image.new('RGBA', (TW, TH), (0, 0, 0, 0)); ImageDraw.Draw(glow_im).ellipse((760, 190, 1180, 640), fill=GOLD + (90,))
c.alpha_composite(glow_im.filter(ImageFilter.GaussianBlur(60)))
stand(cond, 960, 735)
def lab(text, x, y, fill=IVORY, ink=INK, edge=GOLD, size=35):
    im = tag(text, size, fill=fill, ink=ink, edge=edge, pad=(18, 8))
    c.alpha_composite(im, (int(x - im.width / 2), int(y - im.height / 2)))
lab('Orchestrator', 960, 244, fill=GOLD, edge=IVORY, size=38)
lab('MCP tools', 680, 425); lab('Memory', 735, 318); lab('Search (RAG)', 1165, 318); lab('Zero trust', 1180, 440)
# the words
k = card('AI-500', None, kicker='MICROSOFT EXAM', size=80, pad=(34, 14))
c.alpha_composite(k, (26, 22))
dd = ImageDraw.Draw(c)
for i, (txt, col) in enumerate([('Conduct a', IVORY), ('team of', IVORY), ('AI agents', GOLD)]):
    fnt = font('serif_black', 104)
    y = 225 + i * 120
    dd.text((40 + 5, y + 7), txt, font=fnt, fill=DEEP + (200,))
    dd.text((40, y), txt, font=fnt, fill=col, stroke_width=4, stroke_fill=DEEP)
dd.text((44, 615), 'Multi-Agent AI on Azure', font=font('sansx', 40), fill=MINT, stroke_width=3, stroke_fill=DEEP)
out = c.convert('RGB')
out.save(sys.argv[1] if len(sys.argv) > 1 else '/home/user/work/ai500/thumbnail.jpg', quality=92)
out.resize((320, 180), Image.LANCZOS).save('/tmp/thumb_small.png')
print(out.size)
