# The house style: the voice, the script and the look

**This is the only style.** From 16 December 2026, everything we make to be watched or heard is made this way, and in
no other style: PowerPoint presentations, promotional videos, films, YouTube Shorts and Reels, and the lessons,
intros and explainers of the Course Factory.

The owner, on hearing the AB-620 Short: "the voice, the pitch ... everything is so perfect ... update the way the voice
will be generated in future via the Course Factory". On its picture: "Any content that we need to create, we need to
use this kind of presentation style only." And: "this is the only presentation style that you will be following for
creating the PPT, for creating promotional video, everything."

## The samples

`house-samples/` holds what to look at and listen to before making anything:

| File | What it is |
|---|---|
| `ab620-short-sample.mp4` | The AB-620 Short, the example of the whole style: voice, music, script and picture (a smaller copy, 720 x 1280; the full one is 1080 x 1920) |
| `ab620-short-script.txt` | Its script: what is said and what is shown, line by line |
| `ab620-short-cover.jpg` | Its cover picture |
| `house-voice-sample.wav` | Three lines of a lesson in the house voice (`narration/house-sample.json`) |

The sources of the Short are `narration/ab620.json` (its words) and `js/scenes-ab620-reel.js` (its scenes).

## 1. The voice

`house_voice.py` voices every narration.

| What | How it is set |
|---|---|
| Whose voice | The course voice, imitated from two lines the Course Factory recorded: `voice-reference/house-voice.wav` (14 seconds, 24 kHz mono). Never another person's voice, never a paid service. |
| The model | Chatterbox (Resemble AI, MIT licence: free for any use). Runs on a graphics card if there is one, otherwise on the processor. |
| The read | `exaggeration 0.35`, `cfg_weight 0.35`, `temperature 0.7`: calm and unhurried. Lower numbers read calmer and slower. Keep them. |
| The check | Every take is listened back to with Whisper. Up to three takes; the one heard closest to its words is kept. `imperfect` in the report must be empty, or list only a spelling (Whisper writes American English: "practise" is heard as "practice"). |
| The pauses | 0.7 s before the first line, 0.3 to 0.4 s between lines (0.35 unless a line says `pad`), 3 s after the last. |
| The finish | Rumble out, a little warmth, gentle compression, -16 LUFS, 44.1 kHz mono. Then the music from `music.py` under it. |

    python scripts/show/house_voice.py <film>              the whole narration of a film
    python scripts/show/house_voice.py house-sample        three lines, to hear the voice on a new machine
    python scripts/show/house_voice.py --line "Words."     one line, to .work/house-voice/line.wav

A line that changes is the only one voiced again. `voice.py` (the Course Factory's own recipe) is the older way and
is no longer used for new work.

## 2. The script

Written as one continuous talk, as a calm person explains something to a colleague. The AB-620 Short shows every rule.

- **Open on the viewer's own problem**, not on us: "Every day, your team answers the same questions..."
- **Each line leads into the next** with a joining word: "Now imagine...", "And the good news is...",
  "From there...", "And when one agent isn't enough...", "Put together...", "So, to get there...".
- **Say where we are going**: "It's built around three parts, so let's walk through them." Then "The first part...",
  "The second part...", "The third part...".
- **One breath a line**: about 12 to 30 words. Commas where the voice should breathe. No exclamation marks.
- **Plain words and "you"**. Contractions ("it's", "you'll"). Every technical word said in a way a manager follows.
- **Said as it should sound**: when a name must be read a certain way, `text` is what the voice says and `words` is
  how it is written: `"text": "... called A B six twenty ..."`, `"words": "... called AB-620 ..."`. The new voice has
  no pronunciation list, so spell it out in `text` whenever a name or a number could be misread.
- **End on what it gets them**, then one ask: "that's the step from a chatbot that only talks, to an agent that does
  real work, safely", then the course and where to find it.
- The usual rules hold: facts only from the source, no prices, never "free", no customer names, nobody named as trainer.

## 3. The look ("paper")

Light, calm and easy on the eyes (owner: "not dark color ... nice, light, and easy on eyes").

- **The ground**: warm paper (`#fbf9f4`), a faint dot grid (or ruled lines for a notebook page), two soft clouds of
  colour that drift slowly. `paper(a, b)` in `js/paper-kit.js`.
- **Ink and colour**: dark ink (`#1d2433`) for words. Blue, teal, violet, amber, rose and green only where something
  should be noticed, and each part of a story keeps its colour (part 1 blue, part 2 teal, part 3 violet).
- **Type**: Inter, heavy, for headings; Kalam hand lettering for notes, sticky notes and "What if...". A small
  coloured kicker above the headline ("Sound familiar?", "Part 1 of 3").
- **Pieces**: white cards with a soft shadow, chips, a blue pill for the one ask, icons on soft tiles, hand-drawn
  note cards with a firm shadow, marker highlights, a yellow sticky note set at a slant. All in `css/paper.css`
  (`pp-` classes) and `js/paper-kit.js` (`PAPER`).
- **A different picture for every idea**, never the same kind twice in a row. The AB-620 Short uses:

  | Idea | Picture | Scene in `scenes-ab620-reel.js` |
  |---|---|---|
  | The problem | a team chat filling with the same questions, a sticky note | `ask` |
  | What if | the agent answering in the chat, a tick | `whatif` |
  | The tool | an app window, its settings clicked in one by one | `studio` |
  | The offer | a badge, its title typing in, two cards | `ab620` |
  | The shape | a ring chart that draws itself | `parts` |
  | Part 1 | a notebook page, notes drawn as they are said | `plan` |
  | Part 2 | a diagram: the hub, lines drawn out to each box | `integrate` |
  | Part 3 | a test report ticking, then a pipeline drawing itself | `test` |
  | The change | before and after, an arrow down | `shift` |
  | The ask | the logo, the course card, the address in a pill | `cta` |

- **Motion**: every piece arrives on the very word that names it (`cues` in the scene), one after another: it rises,
  pops, slides in from a side, wipes or zooms in. Lines draw themselves, titles type, lists come in one by one, a
  pointer clicks each setting on. Each scene pushes in slowly and fades into the next. Never a hard cut, never a
  piece that stands still while the voice talks about something else.
- **Few words on screen**: the voice says the rest.
- **Tall films**: what must be read sits between 180 and 866 down and 48 and 632 across (of 720 x 1280).
  A Short has no words burned in; its captions go in a separate `.vtt` for YouTube.

- **A PowerPoint presentation** is made in the same look: the paper ground on every slide, the same colours, type
  and pieces, one idea and one kind of picture per slide, and each piece arriving on a click in the order it is said.

The older dark "stage" look stays on the films and the PowerPoint presentation made before this, until the owner
asks for them to be made again.

**One exception: the news Shorts.** The owner asked on 17 December 2026 for Shorts on AI news in the manner of a
sample: "This Really Happened" (something that happened this month, with its source) and "What's Coming" (a forecast,
from a named firm, with its year). The owner then said the sample's red was not to be copied: every Short has its own
look, drawn for its story (`really/themes.mjs`, the scenes in `really/scenes-*.mjs`), its own code-made music and
sounds (`finish.py`, with `Where the sound comes from.txt` beside each film), and voice settings to suit it (calm for a
forecast, urgent for an attack). Same house voice and script rules. Only this month's news; each story ends with where
it is heading, from a named report, on the "What's coming" card (`vis.kind: "forecast"`). The end says plainly that the
full course is on the Gennoor Tech channel, to subscribe and open its playlist, with the course on screen: links in a
Short's description cannot be pressed, so never "link in the description". Pictures are SVG drawn without a browser
(`really/render.mjs`: `check`, `stills`, `film`). Every fact names its source; a forecast is never ours.

## 4. Making one

1. Words: `narration/<name>.json`, written as in section 2.
2. Voice: `python scripts/show/house_voice.py <name>`; read `.work/<name>.voice.report.json`.
3. Scenes: copy `js/scenes-ab620-reel.js` to `js/scenes-<name>-reel.js`, keep the kit, change the pictures. Add the
   file to `stage.html` and the film to `SHOWS` in `build.mjs`, `mix.py` and `music.py`.
4. `node scripts/show/build.mjs stills <name>-reel`, look; then `film <name>-reel nocaptions`,
   `python scripts/show/music.py <name>`, `python scripts/show/mix.py <name>-reel`.
5. Look at frames of every scene, and listen. Say what nobody has heard.

## 5. In the Course Factory

The Course Factory is on the owner's PC (`C:\Users\losts\Desktop\Course Factory`), not in this repository. These are
the steps that make it work the same way. They change the Course Factory's own files, so they are done there, by the
owner or by Claude Code running in that folder.

### Once, on the PC

    cd "C:\Users\losts\Desktop\Course Factory\voice"
    py -3.11 -m venv .venv-house
    .venv-house\Scripts\python -m pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124
    .venv-house\Scripts\python -m pip install chatterbox-tts faster-whisper soundfile

- Without an NVIDIA graphics card, use `https://download.pytorch.org/whl/cpu` in the first install instead. It works,
  more slowly: on GitHub's machines each take of a line took about a minute and a half.
- `ffmpeg` must be on the PATH (`C:\Users\losts\ffmpeg\bin`).
- The first run downloads the two models (Chatterbox and Whisper, several gigabytes) from Hugging Face, once.
- Check it, in the repository: `<Course Factory>\voice\.venv-house\Scripts\python scripts\show\house_voice.py house-sample`,
  and listen to `scripts\show\.work\house-sample.voice.wav`. It should sound like `house-samples\house-voice-sample.wav`.

### What changes there

The Course Factory keeps its own copy of the style in a folder called `house-style` (the setup request below makes it):
`HOUSE-STYLE.md`, `house_voice.py`, `voice-reference\`, `house-samples\`, `css\paper.css` and `js\paper-kit.js`.

1. **The lesson voice**: where the Course Factory voices a lesson's lines (today `speak.py` with `voice.json`), it calls
   the house voice instead, line by line, and keeps its own file names and timings:

       import sys; sys.path.insert(0, r"C:\Users\losts\Desktop\Course Factory\house-style")
       import house_voice
       v = house_voice.Voice()                                   # once per lesson
       y, words, report = v.say(line_text)                       # each line: audio, word times, takes
       house_voice.master_to(y, v.sr, out_wav)                   # mastered, 44.1 kHz mono

   Keep the old recipe's files as they are (a lesson already published keeps its voice). Pauses between lines: 0.35 s.
   A word the old pronunciation list fixed is now spelled in the line as it is said.
2. **Its writing guidance** (the instructions it follows to write a lesson's narration, such as the `new-course` skill):
   section 2 of this file, word for word.
3. **Its pictures** (lesson intros, explainers, any slide or film it draws): section 3 of this file, with
   `css/paper.css` and `js/paper-kit.js` as the kit.
4. Voicing on Kaggle (as `claude-thing/flows/voice_kaggle.py` does) needs the same two installs in that notebook.

### What to type in the Course Factory

**Once**, to set it up (in Claude Code, in the Course Factory folder):

> From now on the Course Factory has one house style for everything it makes: lessons, PowerPoint presentations,
> promotional videos, Shorts and explainers, and no other style. The rules and the samples are in the gennoor-tech
> repository, on this PC or at github.com/lostspace003/gennoor-tech, in scripts/show: HOUSE-STYLE.md, house_voice.py,
> the folders house-samples and voice-reference, css/paper.css and js/paper-kit.js. Copy all of them into a folder
> called house-style here, keeping their names. Set up the house voice as section 5 of
> HOUSE-STYLE.md says, and make the Course Factory voice new lesson lines with house-style/house_voice.py, leaving the old
> voice recipe and every published lesson as they are. Put this rule at the top of this folder's CLAUDE.md: "Every piece
> of content follows house-style/HOUSE-STYLE.md and no other style." Then voice one short test line, and tell me which
> files you changed before you change anything else.

**Every time after that**, start a request like this, then say what you want made:

> Use our house style. Read house-style/HOUSE-STYLE.md, look at the samples in house-style/house-samples, and tell me
> back in five short lines how you will do the voice, the script and the look. Then make: ...
