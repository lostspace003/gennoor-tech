# "A is for Agent", version 2: the journey film and the 1-minute reel (December 2026)

Not for main. The owner asked for a rebuild of the channel tour film: a catchy start, their own recording in a box
(re-voiced in the house voice over their lips), the website, Learning Studio, admin centre (made-up sample data) and
YouTube channel shown on floating 3D screens, real logos, punchier music, and a full-screen 1-minute reel.

- Narration: `scripts/show/narration/tour2-*.json` (house voice) plus the v1 lines in `tour-p1..p8.json`.
- Renderer: `render/` (skia-python; uses the v1 kit in `scripts/show/tour/`). Timing in `render/tl.py`, film scenes in
  `render/scenes_long.py`, the reel in `render/reel.py`, original music in `render/music2.py`.
- Admin screenshots with made-up data: `admin-shots/capture.mjs` (ran on a GitHub runner, which has Chrome).
- The films and their texts are in the project files under youtube-videos/a-is-for-agent-channel-tour/version-2.
