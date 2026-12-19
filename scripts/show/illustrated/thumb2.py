"""One thumbnail: 'just a chatbot' beside 'not just a chatbot', framed by the AI-103 badge (1280x720)."""
from PIL import Image, ImageDraw
import full as F
from thumb import bg, hexbadge, ribbon, W, H, OUT, INK, BLUE, YEL, WHITE

base = bg()
left, right = base.copy(), base.copy()
# right: the straining robot under the slab, big, with the cracked ground
rs = Image.open(F.ART / 'robot_strain.png').convert('RGBA'); rs = rs.crop(rs.getbbox())
f = 600 / rs.height; rs = rs.resize((int(rs.width * f), 600), Image.LANCZOS)
F.put(right, F.art('cracks', None, 620), 960, 700, anchor=(0.5, 0.5))
right.alpha_composite(rs, (int(960 - rs.width / 2), H - rs.height + 50))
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
F.put(img, ribbon('NOT JUST A CHATBOT', 50, fill=YEL, rot=-2), 930, 85, anchor=(0.5, 0.5))
F.put(img, hexbadge(250, sub='Build AI Agents\non Azure'), 585, 560, anchor=(0.5, 0.5))
img.convert('RGB').save(OUT + 'Thumbnail (just a chatbot, not just a chatbot).jpg', quality=92)
print('ok')
