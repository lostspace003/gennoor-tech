# Blur prices, discounts and the trainer's name in the tour screenshots (house rules: no prices, nobody named as trainer).
from PIL import Image, ImageFilter
import sys
R = {
 'home-2': [(1035, 440, 1130, 472)],
 'chat-0': [(1035, 440, 1130, 472)],
 'studio-2': [(320, 448, 545, 508), (588, 470, 725, 502), (856, 470, 965, 502), (490, 224, 562, 296), (758, 224, 830, 296), (1026, 224, 1098, 296),
              (468, 680, 560, 702), (736, 680, 828, 702), (1004, 680, 1096, 702), (1272, 680, 1364, 702), (876, 340, 934, 358),
              (490, 618, 562, 690), (758, 618, 830, 690), (1026, 618, 1098, 690), (1294, 618, 1366, 690)],
 'course-0': [(288, 545, 805, 695), (1280, 365, 1386, 470)],
 'course-1': [(1085, 788, 1464, 823)],
 'lesson-0': [(832, 598, 1128, 642)],
}
for name, rects in R.items():
    im = Image.open(f'shots/{name}.jpg').convert('RGB')
    for (a, b, c, d) in rects:
        box = im.crop((a, b, c, d)).filter(ImageFilter.GaussianBlur(9)).filter(ImageFilter.GaussianBlur(9))
        im.paste(box, (a, b))
    im.save(f'shots/{name}.jpg', quality=95)
print('cleaned')
