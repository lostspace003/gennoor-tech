"""From specs/<slug>.json: the picture jobs (for draw.mjs) and the narration file (for house_voice.py).
python3 make_jobs.py <repo root> <slug> [<slug> ...]   (writes course/jobs.json and scripts/show/narration/course-<slug>.json)"""
import json, sys
from pathlib import Path
repo = Path(sys.argv[1]); here = Path(__file__).resolve().parent
STYLE = "Bold, colourful cartoon illustration in the style of a popular tech meme poster: thick dark outlines, flat bright colours with simple cel shading, slightly exaggerated playful proportions, clean and crisp. Absolutely no text, no letters, no words, no numbers, no logos and no watermark anywhere in the image."
T = " Transparent background: nothing else in the image, no ground, no shadow."
jobs = []
art = here / 'art'
if not (art / 'bell.png').exists():
    jobs.append(dict(id='bell', size='1024x1024', transparent=True, prompt='One shiny golden notification bell, ringing, tilted slightly, with small curved ring lines on both sides of it. Centred, whole bell visible.' + T))
for slug in sys.argv[2:]:
    s = json.loads((here / 'specs' / f'{slug}.json').read_text()); d = s['draw']; a = s['art']
    if not (art / f"{a['bg']}.png").exists(): jobs.append(dict(id=a['bg'], size='1536x1024', transparent=False, prompt=d['bg']))
    if not (art / f"{a['char']}.png").exists(): jobs.append(dict(id=a['char'], size='1024x1536', transparent=True, prompt=d['char'] + ' Full body, standing, centred, feet at the bottom edge of the image.' + T))
    if not (art / f"{a['char_happy']}.png").exists(): jobs.append(dict(id=a['char_happy'], size='1024x1536', transparent=True, editFrom=a['char'], prompt=d['happy'] + ' Full body, standing, centred, feet at the bottom edge of the image.' + T))
    if not (art / f"{a['icons']}.png").exists():
        items = '; '.join(f'{i + 1}) {x}' for i, x in enumerate(d['icons']))
        jobs.append(dict(id=a['icons'], size='1536x1024', transparent=True, prompt='A sheet of six separate flat cartoon icons in a neat grid of exactly 3 columns and 2 rows, each icon centred in its own equal cell with generous empty space around it, no icon touching another or the edges, in this order from top left to bottom right: ' + items + '. Each icon a single simple object, chunky and readable when small.' + T))
    nar = {'film': f'course-{slug}', 'about': f'Illustrated course film for {s["code"]} (16:9). Facts from Microsoft Learn (research notes).', 'lead': 0.7, 'tail': 7.0,
           'voice': {'exaggeration': 0.35, 'cfg_weight': 0.35, 'temperature': 0.7, 'takes': 3}, 'lines': s['lines']}
    (repo / 'scripts/show/narration' / f'course-{slug}.json').write_text(json.dumps(nar, indent=1))
(here / 'jobs.json').write_text(json.dumps({'style': STYLE, 'jobs': jobs}, indent=1))
print(len(jobs), 'pictures to draw:', [j['id'] for j in jobs])
