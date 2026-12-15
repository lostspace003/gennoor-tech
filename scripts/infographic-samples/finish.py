# One-off test: puts the Gennoor strip (logo + gennoor.com) on the image model's pictures, and makes the
# step-by-step GIF from the level frames that headless Chrome drew.
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]
logo_png = sys.argv[2]  # white logo, PNG

def font(size):
    for f in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()

logo = Image.open(logo_png).convert("RGBA")
for p in sorted(glob.glob(f"{out}/model/*.png")):
    im = Image.open(p).convert("RGB")
    w, h = im.size
    strip = int(h * 0.06)
    canvas = Image.new("RGB", (w, h), (12, 20, 38))
    canvas.paste(im.crop((0, 0, w, h - strip)), (0, 0))
    d = ImageDraw.Draw(canvas)
    lh = int(strip * 0.9)
    lw = int(logo.width * lh / logo.height)
    lg = logo.resize((lw, lh))
    canvas.paste(lg, (28, h - strip + (strip - lh) // 2), lg)
    f = font(int(strip * 0.34))
    t = "gennoor.com"
    tw = d.textlength(t, font=f)
    d.text((w - 28 - tw, h - strip + (strip - f.size) // 2 - 2), t, fill="white", font=f)
    canvas.save(p.replace("/model/", "/model-branded/"))

frames = [Image.open(p).convert("RGB") for p in sorted(glob.glob(f"{out}/frames/levels-*.png"))]
if frames:
    small = [f.resize((810, 1012), Image.LANCZOS) for f in frames]
    durations = [700] + [900] * (len(small) - 2) + [4000]
    small[0].save(f"{out}/code/E-levels-build.gif", save_all=True, append_images=small[1:], duration=durations, loop=0, optimize=True)
print("done")
