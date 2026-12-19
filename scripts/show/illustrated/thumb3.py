"""One thumbnail: 'just a chatbot' beside what an agent really carries (six course ideas as icon cards), with the AI-103 badge."""
from PIL import Image, ImageDraw
import full as F
from thumb import bg, hexbadge, ribbon, W, H, OUT, INK, BLUE, YEL, WHITE

# the icons: each idea's symbol, cut from the facade of its building in the video (drawn by the image model)
CROPS = {'b_tools': (340, 515, 585, 825), 'b_mcp': (330, 420, 620, 720), 'b_data': (320, 595, 610, 940),
         'b_guard': (290, 400, 600, 755), 'b_team': (305, 475, 650, 840), 'b_trace': (420, 410, 735, 755)}
IDEAS = [('b_tools', 'Custom', 'Tools'), ('b_mcp', 'MCP', 'Servers'), ('b_data', 'Foundry IQ', 'your data'),
         ('b_guard', 'Guard-', 'rails'), ('b_team', 'Agent', 'Teams'), ('b_trace', 'Tracing', '')]
LABEL = {'b_guard': ('Guardrails', ''), 'b_data': ('Foundry IQ', '')}


def icon(n, size=78):
    im = Image.open(F.ART / f'{n}.png').convert('RGBA').crop(CROPS[n])
    im.thumbnail((size, size), Image.LANCZOS)
    tile = Image.new('RGBA', (size + 8, size + 8), (0, 0, 0, 0))
    mask = Image.new('L', tile.size, 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, size + 7, size + 7), 16, fill=255)
    bgc = Image.new('RGBA', tile.size, im.resize((1, 1)).getpixel((0, 0))[:3] + (255,))
    bgc.alpha_composite(im, ((tile.width - im.width) // 2, (tile.height - im.height) // 2))
    tile.paste(bgc, (0, 0), mask); ImageDraw.Draw(tile).rounded_rectangle((0, 0, size + 7, size + 7), 16, outline=INK, width=3)
    return tile


def idea_card(n, l1, l2, w=250, h=104):
    im = Image.new('RGBA', (w + 12, h + 14), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 11, w + 8, h + 11), 18, fill=(0, 0, 0, 95))
    d.rounded_rectangle((2, 2, w, h), 18, fill=WHITE, outline=INK, width=5)
    ic = icon(n); im.alpha_composite(ic, (12, (h - ic.height) // 2 + 2))
    tx = 12 + ic.width + 10; cw = w - tx - 6
    lines = [x for x in (l1, l2) if x]
    size = 34
    while any(d.textlength(x, font=F.font(size, 700)) > cw for x in lines): size -= 1
    if len(lines) == 1: d.text((tx, h / 2 + 2), lines[0], font=F.font(size, 700), fill=INK, anchor='lm')
    else:
        d.text((tx, h / 2 - 16), lines[0], font=F.font(size, 700), fill=INK, anchor='lm')
        d.text((tx, h / 2 + 22), lines[1], font=F.font(size, 700), fill=BLUE, anchor='lm')
    return im


base = bg(); left, right = base.copy(), base.copy()
# right: the straining robot, its slab loaded with the six ideas
RH, CX = 420, 870
rs = Image.open(F.ART / 'robot_strain.png').convert('RGBA'); bb = rs.getbbox(); rs = rs.crop(bb)
f = RH / rs.height; rs = rs.resize((int(rs.width * f), RH), Image.LANCZOS)
top = H + 40 - RH; seat = top + int((200 - bb[1]) * f)
F.put(right, F.art('cracks', None, 560), CX, 705, anchor=(0.5, 0.5))
right.alpha_composite(rs, (int(CX - rs.width / 2), top))
cards = [('b_tools', 'Custom', 'Tools'), ('b_mcp', 'MCP', 'Servers'), ('b_data', 'Foundry IQ', ''),
         ('b_guard', 'Guardrails', ''), ('b_team', 'Workflows', ''), ('b_trace', 'Tracing', '')]
xs = [605, 865, 1125]
for k, (n, a, b) in enumerate(cards):
    row, col = divmod(k, 3)
    cd = idea_card(n, a, b)
    y = seat - 2 - row * 108
    F.put(right, cd, xs[col] + (6 if row else 0), y, anchor=(0.5, 1.0), rot=(-1.5, 1, -1)[col] * (1 if row else -1))
# left: the cheerful chatbot
left = Image.alpha_composite(left, Image.new('RGBA', (W, H), (255, 252, 240, 70)))
F.put(left, F.art('robot_happy', 330), 225, 690, anchor=(0.5, 1.0))
F.put(left, F.bubble('Hi!', 42), 330, 360, anchor=(0.2, 1.0))
mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon([(0, 0), (478, 0), (438, H), (0, H)], fill=255)
img = right.copy(); img.paste(left, (0, 0), mask)
d = ImageDraw.Draw(img); d.line([(478, 0), (438, H)], fill=INK, width=10); d.line([(484, 0), (444, H)], fill=WHITE, width=3)
F.put(img, ribbon('JUST A CHATBOT', 40, fill=WHITE, rot=3), 232, 92, anchor=(0.5, 0.5))
F.put(img, ribbon('NOT JUST A CHATBOT', 52, fill=YEL, rot=-2), 865, 68, anchor=(0.5, 0.5))
F.put(img, hexbadge(230, sub='Build AI Agents\non Azure'), 452, 585, anchor=(0.5, 0.5))
img.convert('RGB').save(OUT + 'Thumbnail (just a chatbot, not just a chatbot).jpg', quality=92)
print('ok')
