# The owner's avatars

Two drawn avatars of the owner, made on 15 December 2026 from the course-video photo with the Azure image model
(gpt-image-2). Kept here for later use; this folder is not served by the website.

| File | What it is |
|---|---|
| `avatar-2-illustration.png`, `...-blinking.webp` | The illustration. **This one is the face of GennoorCare**, the website's assistant. |
| `avatar-1-3d.png`, `...-blinking.webp` | The 3D character. Not used yet. |

The PNGs are 1024 x 1024, still. The WebPs are 420 x 420, round, see-through outside the circle, and loop every six seconds.

`bella.png` is Bella, the assistant inside a course (16 December 2026): a drawn character, nobody real, made with the same
image model from words only. `bella-headscarf.png` is the other version offered. Neither blinks yet.

The website's own small copies are `public/logos/buzz-face*.webp` and `bella-face*.webp`, the whole picture in a circle,
drawn by `<BotFace>`.

`blink.py` made the blinking with LivePortrait (MIT licence), run on the owner's machine:
`python blink.py <picture> <folder for the frames> <how open the eyes are: 0.30 for the illustration, 0.38 for the 3D one>`.
It needs the LivePortrait code in `repo/` and its weights in `weights/`. It leaves out InsightFace on purpose: that part
may not be used by a business. The square around the face is written in the script, for these two pictures.
