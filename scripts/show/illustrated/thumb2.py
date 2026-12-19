"""One thumbnail: 'just a chatbot' beside 'not just a chatbot', framed by the AI-103 badge (1280x720)."""
from PIL import Image, ImageDraw
import full as F
from thumb import bg, hexbadge, ribbon, W, H, OUT, INK, BLUE, YEL, WHITE

base = bg()
left, right = base.copy(), base.copy()
# right: the straining robot under the slab, with labelled buildings on it
RH, CX = 500, 985
rs = Image.open(F.ART / 'robot_strain.png').convert('RGBA'); bb = rs.getbbox(); rs = rs.crop(bb)
f = RH / rs.height; rs = rs.resize((int(rs.width * f), RH), Image.LANCZOS)
top = H + 40 - RH                                   # top of the slab
seat = top + int((200 - bb[1]) * f)                 # where the buildings stand on its top face
F.put(right, F.art('cracks', None, 600), CX, 705, anchor=(0.5, 0.5))
bl = [('b_tools', 'Tools', 175), ('b_mcp', 'MCP', 205), ('b_data', 'Your Data', 185), ('b_guard', 'Guardrails', 210)]
xs = [695, 850, 1010, 1165]
for (n, lab, h), x in zip(bl, xs):
    im = F.art(n, h, int(F.art(n).width * h / F.art(n).height * 1.25))
    F.put(right, im, x, seat)
right.alpha_composite(rs, (int(CX - rs.width / 2), top))
for i, ((n, lab, h), x) in enumerate(zip(bl, xs)):
    F.put(right, F.card([(lab, 32, 700, INK)], pad=(14, 7), radius=14), x, seat - h * (0.3 if i % 2 else 0.78), anchor=(0.5, 0.5))
# left: the cheerful chatbot, small and light, on a softer ground
left = Image.alpha_composite(left, Image.new('RGBA', (W, H), (255, 252, 240, 70)))
F.put(left, F.art('robot_happy', 380), 300, 690, anchor=(0.5, 1.0))
F.put(left, F.bubble('Hi!', 46), 430, 300, anchor=(0.2, 1.0))
# join the halves along a slanted line
mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon([(0, 0), (610, 0), (560, H), (0, H)], fill=255)
img = right.copy(); img.paste(left, (0, 0), mask)
d = ImageDraw.Draw(img); d.line([(610, 0), (560, H)], fill=INK, width=10); d.line([(616, 0), (566, H)], fill=WHITE, width=3)
# the two labels, and the badge on the line
F.put(img, ribbon('JUST A CHATBOT', 50, fill=WHITE, rot=3), 290, 95, anchor=(0.5, 0.5))
F.put(img, ribbon('NOT JUST A CHATBOT', 50, fill=YEL, rot=-2), 935, 72, anchor=(0.5, 0.5))
F.put(img, hexbadge(250, sub='Build AI Agents\non Azure'), 585, 560, anchor=(0.5, 0.5))
img.convert('RGB').save(OUT + 'Thumbnail (just a chatbot, not just a chatbot).jpg', quality=92)
print('ok')
