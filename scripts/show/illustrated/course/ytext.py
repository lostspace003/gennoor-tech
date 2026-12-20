"""YouTube title, description, pinned comment and tags for one course film, from its spec, the research and its timing.
python3 ytext.py <slug>  ->  prints the text"""
import json, re, sys
from pathlib import Path

RES = Path('/mnt/project-files/.task-notes/cmsg_01L1B7joKgd3BuPV4T67GMQH6hpCCTUhvMXB3JctDVWgAR/research')
slug = sys.argv[1]
S = json.load(open(f'specs/{slug}.json'))
R = json.load(open(RES / f"{S['code']}.json"))
L = {l['id']: l for l in S['lines']}
code = S['code']; title = S['exam']['title']; tag = code.replace('-', '')

said = S['said'].strip('"').strip()
said = said[0].upper() + said[1:]
t = f'"{said}," they said... What {code} really covers'
if len(t) > 100: t = f'{code}: {title}. What the Microsoft exam really covers'
if len(t) > 100: t = f'{code}: what the Microsoft exam really covers'

spaced = re.compile(r'\b(?:[A-Z] ){1,}[A-Z]\b')
def clean(x):
    return spaced.sub(lambda m: m.group(0).replace(' ', ''), x)
story = ' '.join(clean(L[k]['text']) for k in ('stl1', 'stl2') if k in L)
for k in ('stl1', 'stl2'):
    assert k not in L or not re.search(r'\b(one|two|three|four|five|six|seven|eight|nine) hundred\b', L[k]['text']), (slug, k)

areas = S['areas']
lines = []
for i, a in enumerate(areas, 1):
    lines.append(f"{i}. {a['name']} ({a['weight']} of the exam): " + '; '.join(c[2] for c in a['chips']))
ex = S['exam']
cert = ex.get('cert')
desc = [story, '',
        f"People say {said[0].lower() + said[1:] if said[1:2].islower() else said}. In reality, Microsoft's exam {code}, {title}, covers {len(areas)} skill areas:",
        *lines, '']
tail = []
if cert: tail.append(f"It leads to the {ex.get('cert_kicker', 'Microsoft Certified')}: {cert} certification ({ex.get('level', '').lower().replace(' level', ' level')}).".replace(' ().', '.'))
if ex.get('course'):
    c, _, length = ex['course'].partition(' · ')
    tail.append(f"Microsoft's official course for it is {c}" + (f", {length} long." if length else '.'))
status = (R.get('status') or '').lower()
if status.startswith('beta'): tail.append('Microsoft lists it as a beta exam for now.')
desc += [' '.join(tail), '',
         f"Our full {code} course is coming soon on the Gennoor Tech channel. Subscribe, stay tuned, and hit the bell icon for early access.",
         '', 'Sources: the Microsoft Learn study guide, exam page and course page for ' + code + '.', '']
fam = {'AB': '#MicrosoftCopilot #CopilotStudio #AIAgents', 'AI': '#AzureAI #MicrosoftFoundry #AIAgents', 'GH': '#GitHub #GitHubCopilot #DevOps',
       'SC': '#Security #MicrosoftSecurity #Azure', 'DP': '#Data #MicrosoftFabric #Azure', 'AZ': '#Azure #DevOps #AIAgents'}[code[:2]]
desc.append(f'#{tag} #MicrosoftCertification {fam}')

shorts = [a['short'] for a in areas]
q = ', '.join(shorts[:-1]) + ' or ' + shorts[-1] if len(shorts) > 1 else shorts[0]
pinned = (f"Which part of {code} would you start with: {q}?\n"
          f"Our full {code} course is coming soon on our channel. Subscribe and turn on the bell for early access.")

tags = [code, f'{code} exam', title, *( [cert] if cert else []), 'Microsoft certification', f'{code} study guide', *shorts[:4], 'Gennoor Tech']
seen = set(); tags = [x for x in tags if not (x.lower() in seen or seen.add(x.lower()))]

out = []
tm = Path(f'voice/{slug}.timing.json')
if tm.exists():
    T = json.load(open(tm)); ln = {l['id']: l for l in T['lines']}; dur = T.get('duration') or max(l['end'] for l in T['lines']) + 7
    e = ln['enl2']['start']; m, s = divmod(int(e), 60); M, Sx = divmod(int(dur), 60)
    endtxt = (f"The video ends on a card from {m}:{s:02d} to the end ({M}:{Sx:02d}). Add an end screen there with \"Subscribe\" "
              f"and \"Best for viewer\" or a playlist of your choice.")
else:
    endtxt = 'The video ends on a "Coming soon" card for its last few seconds. Add an end screen there with "Subscribe".'

for k, v in (('TITLE (under 100 characters)', t), ('DESCRIPTION', '\n'.join(desc)), ('PINNED COMMENT', pinned), ('TAGS', ', '.join(tags)),
             ('SETTINGS', 'Made for kids: No. Category: Education.'), ('END SCREEN (YouTube Studio, last 20 seconds)', endtxt)):
    out += [k, v, '']
print('\n'.join(out).rstrip() + '\n')
