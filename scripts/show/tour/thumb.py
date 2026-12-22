import sys, os; sys.path.insert(0, os.path.dirname(__file__))
import skia
from kit import *
import world
from pieces import letter_block, cross
TW, TH = 1280, 720
surf = skia.Surface(TW, TH); cv = surf.getCanvas()
cv.save(); cv.scale(TW / W, TH / H); world.background(cv, 0, override=0.78); cv.restore()
glow(cv, 1110, 330, 240, TEAL, 0.35)
letter_block(cv, 'A', 760, 340, 180, CORAL, a=0.55, back_icon='apple', flip=1.0, back_col='#c0564a', ink='#ffffff')
cross(cv, 760, 340, 75, 1, 0.95, '#ffd0c4', 14)
line(cv, [(880, 340), (950, 340)], INK, 10, 1, 0.9, arrow=True)
letter_block(cv, 'A', 1110, 330, 240, TEAL, back_icon='bot', flip=1.0, back_col=TEAL)
text(cv, 'A is for', 60, 160, 'serif-i', 86, INK, 1, 'left', shadow=0.8)
text(cv, 'AGENT', 50, 300, 'inter-k', 150, GOLD, 1, 'left', shadow=0.9)
rrect(cv, 60, 560, 610, 96, 48, '#101634', 0.92); rrect(cv, 60, 560, 610, 96, 48, GOLD, 0.9, stroke=3)
text(cv, 'Tools won\'t be enough', 365, 624, 'inter-b', 44, INK, 1, 'center')
surf.makeImageSnapshot().save('/home/user/work/tour/thumbnail.png', skia.kPNG)
print('thumb')
