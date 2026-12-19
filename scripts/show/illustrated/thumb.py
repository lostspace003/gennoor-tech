"""Two YouTube thumbnails (1280x720) for the illustrated AI-103 video, from its own drawn layers; words set here."""
import math
from PIL import Image, ImageDraw, ImageFilter
import full as F

W, H = 1280, 720
INK, BLUE, YEL, WHITE = F.INK, F.BLUE, F.YEL, F.WHITE
OUT = '/mnt/project-files/youtube-shorts/illustrated-course-videos/ai-103-full/'


def bg():
    im = Image.open(F.ART / 'bg.png').convert('RGBA')
    f = max(W / im.width, H / im.height) * 1.15
    im = im.resize((int(im.width * f), int(im.height * f)), Image.LANCZOS)
    x, y = (im.width - W) // 2, int((im.height - H) * 0.55)
    return im.crop((x, y, x + W, y + H))


def hexbadge(size=330, code='AI-103', sub='Build AI Agents on Azure'):
    s = size; im = Image.new('RGBA', (s + 30, s + 34), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy, r = s / 2 + 6, s / 2 + 6, s / 2
    pts = [(cx + r * math.sin(math.pi / 3 * k), cy - r * math.cos(math.pi / 3 * k)) for k in range(6)]
    d.polygon([(x + 10, y + 14) for x, y in pts], fill=(0, 0, 0, 90))
    # a blue to violet fill, like the AB-620 badge
    grad = Image.new('RGBA', im.size)
    gd = ImageDraw.Draw(grad)
    for yy in range(im.height):
        q = yy / im.height; gd.line([(0, yy), (im.width, yy)], fill=(int(59 + (108 - 59) * q), int(130 + (80 - 130) * q), int(246 + (226 - 246) * q), 255))
    mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).polygon(pts, fill=255)
    im.paste(grad, (0, 0), mask)
    d.polygon(pts, outline=INK, width=7)
    ri = r * 0.84; inner = [(cx + ri * math.sin(math.pi / 3 * k), cy - ri * math.cos(math.pi / 3 * k)) for k in range(6)]
    d.polygon(inner, outline=(255, 255, 255, 150), width=3)
    d.text((cx, cy - r * 0.34), 'MICROSOFT', font=F.font(int(s * 0.075), 600), fill=(255, 255, 255, 230), anchor='mm')
    d.text((cx, cy + r * 0.02), code, font=F.font(int(s * 0.25), 700), fill=WHITE, anchor='mm', stroke_width=3, stroke_fill=(40, 60, 160))
    for i, line in enumerate(sub.split('\n')):
        d.text((cx, cy + r * 0.36 + i * s * 0.085), line, font=F.font(int(s * 0.072), 600), fill=WHITE, anchor='mm')
    return im


def slab_scene(scale):
    """The robot under the slab with all six buildings, as in the video, drawn once at full size then scaled."""
    P = F.s2_parts(); c = Image.new('RGBA', (1920, 1080), (0, 0, 0, 0))
    ct = F.art('cracks', None, 900)
    F.put(c, ct, 960, F.GROUND_Y + 34, scale=1.0, anchor=(0.5, 0.5))
    body, slab = P['body'], P['slab']
    top = F.GROUND_Y - P['feet']
    c.alpha_composite(body, (int(960 - body.width / 2), int(top)))
    base = top - slab.height + int((190 - 120) * F.RS)
    for b in P['b']: F.put(c, b['im'], b['cx'], base)
    c.alpha_composite(slab, (int(960 - slab.width / 2), int(top - slab.height)))
    for i, b in enumerate(P['b']):
        F.put(c, b['sign'], b['cx'], base - b['im'].height * (0.40 if i % 2 else 0.6), anchor=(0.5, 0.5))
    c = c.crop(c.getbbox())
    return c.resize((int(c.width * scale), int(c.height * scale)), Image.LANCZOS)


def ribbon(text, size, fill=YEL, fg=INK, rot=-2):
    f = F.font(size, 700); d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    l, t, r, b = d.textbbox((0, 0), text, font=f); w, h = r - l + 50, b - t + 30
    im = Image.new('RGBA', (w + 16, h + 16), (0, 0, 0, 0)); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle((8, 10, w + 8, h + 10), 14, fill=(0, 0, 0, 100))
    dd.rounded_rectangle((2, 2, w, h), 14, fill=fill, outline=INK, width=6)
    dd.text((27 - l, 17 - t), text, font=f, fill=fg)
    return im.rotate(rot, resample=Image.BICUBIC, expand=True)


# ---- A: the whole joke. Headline on top, the slab scene, the AI-103 badge in a corner
a = bg()
sc = slab_scene(0.62)
a.alpha_composite(sc, (int(W * 0.60 - sc.width / 2), H - sc.height + 20))
F.put(a, F.text_im('"JUST A CHATBOT"', 84, INK, sw=10), 455, 112, anchor=(0.5, 0.5))
F.put(a, ribbon('THEY SAID...', 46, fill=YEL), 455, 205, anchor=(0.5, 0.5))
F.put(a, hexbadge(270, sub='Build AI Agents\non Azure'), 175, 560, anchor=(0.5, 0.5))
a.convert('RGB').save(OUT + 'Thumbnail A (just a chatbot, they said).jpg', quality=92)

# ---- B: the straining face, big, with a short hook
b = bg()
rs = Image.open(F.ART / 'robot_strain.png').convert('RGBA')
rs = rs.crop(rs.getbbox()); f = 820 / rs.height
rs = rs.resize((int(rs.width * f), 820), Image.LANCZOS)
ct = F.art('cracks', None, 820); F.put(b, ct, 830, 720, anchor=(0.5, 0.5))
b.alpha_composite(rs, (int(830 - rs.width / 2), H - rs.height + 110))
F.put(b, F.text_im('NOT JUST', 92, INK, sw=11), 290, 330, anchor=(0.5, 0.5), rot=4)
F.put(b, F.text_im('A CHATBOT', 92, BLUE, sw=11), 295, 428, anchor=(0.5, 0.5), rot=4)
F.put(b, hexbadge(250, sub='Build AI Agents\non Azure'), 1135, 590, anchor=(0.5, 0.5))
b.convert('RGB').save(OUT + 'Thumbnail B (not just a chatbot).jpg', quality=92)
print('ok')
