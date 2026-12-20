# Illustrated course films (16:9, about 3 minutes)

Six "why take this course" films, each in a look of its own (see `scripts/show/HOUSE-STYLE.md` for the voice and the rules):

| Folder | Course | Look |
|---|---|---|
| `genai` | Generative AI for Engineers | 16-bit pixel-art video game, seven levels |
| `fabric` | Build Real-Time AI on Microsoft Fabric | isometric toy town, tilt-shift |
| `c01` | AI Foundations | claymation on twos |
| `c02` | AI Strategy for the C-Suite | art deco gold and black, chess |
| `c03` | AI Governance, Risk and Boards | Japanese woodblock print, a ship at sea |
| `agentops` | AI Agents That Run a Business | film noir, case files and stamps |

Each folder holds:

- `jobs.json`: the briefs for every picture, drawn by the Azure image model with `draw.mjs` (`JOBS=<film>/jobs.json`).
- `kit.py` and `film.py`: the drawing kit and the film. `python3 film.py plan` lays the voice on the timeline,
  `python3 film.py scene s3:6,s5:12` writes test frames, `python3 film.py film <part> <parts>` renders one part.
- `music_*.py` and `sfx_*.py`: the music and the sound effects, made in code.
- `thumb.py <out.jpg>`: the 1280x720 thumbnail.

What is said is in `scripts/show/narration/<film>-full-sN.json` and is voiced with `scripts/show/house_voice.py`.

`mix.sh <workdir> <out.mp4>` joins the parts, ducks the music under the voice, adds the effects and sets the
loudness to -14 LUFS. `checkvoice.py <film>` checks that each recorded line still matches the script,
`placeholders.py` makes stand-in pictures for testing, and `sheet.py` makes a contact sheet of frames.

The scripts expect a working folder per film at `/home/user/work/<film>` with `art/` (the pictures) and `voice/`
(the recorded lines), and the fonts in `/home/user/work/fonts`. Change `WORK` and `FONTS` at the top of `kit.py`
to work elsewhere.

## The voice comes first

Music and sound effects stay well below the voice, above all at the start, where a viewer decides whether to
stay (owner, 20 December 2026: the rain at the start of the Agent Ops film drowned the voice). A long background
sound such as rain, wind or a crowd sits at least 12 dB under the voice; check with
`ffmpeg -i sfx.wav -af volumedetect` against `full.voice.wav` before mixing.
