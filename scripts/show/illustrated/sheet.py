import sys,glob
from PIL import Image
fs=sorted(glob.glob(sys.argv[1]+'/*.jpg')); cols=4; rows=(len(fs)+3)//4
sheet=Image.new('RGB',(cols*480,rows*270))
for i,f in enumerate(fs): sheet.paste(Image.open(f).resize((480,270)),((i%cols)*480,(i//cols)*270))
sheet.save(sys.argv[2],quality=85)
