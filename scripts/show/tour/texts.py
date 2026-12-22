import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
import timeline as T
OUT = sys.argv[1]
def ts(t): t = int(t); return f'{t // 60}:{t % 60:02d}'
def vt(t): h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60; return f'{h:02d}:{m:02d}:{s:06.3f}'
# captions: groups of words, at most two short lines
cues = []
for ln in T.TL['lines']:
    cur = []
    for w in ln['words']:
        cur.append(w)
        if len(' '.join(x['w'] for x in cur)) > 60 or (w['w'].endswith(('.', '?', ':')) and len(cur) > 2):
            cues.append(cur); cur = []
    if cur: cues.append(cur)
with open(f'{OUT}/Captions (English).vtt', 'w') as f:
    f.write('WEBVTT\n\n')
    for i, c in enumerate(cues):
        e = c[-1]['end'] + 0.25
        if i + 1 < len(cues): e = min(e, cues[i + 1][0]['start'] - 0.02)
        f.write(f"{vt(c[0]['start'])} --> {vt(e)}\n{' '.join(x['w'] for x in c)}\n\n")
P = T.TL['parts']
ch = [(0, 'A is for apple, and now A is for agent'), (P['p2']['start'] - 0.5, 'Why learning tools is not enough'),
      (P['p3']['start'] - 0.5, 'A tour of what I built with agents'), (P['p4']['start'] - 0.5, 'Behind the scenes, and the Azure services'),
      (P['p5']['start'] - 0.5, 'How I built the knowledge: three layers'), (P['p6']['start'] - 0.5, 'The new ABCD: create, understand, secure, test'),
      (P['p7']['start'] - 0.5, 'For people at work, freelancers and students'), (P['p8']['start'] - 0.5, 'What you will learn on our channel')]
desc = f"""A IS FOR AGENT: WHY LEARNING TOOLS WON'T BE ENOUGH

Tools change every few months. The way work gets done with agents is what lasts. In this film I take you on a tour of everything I built with agents: our website, our own Learning Studio, the jobs that run behind the scenes, my own reporting script, and the Microsoft Azure services underneath. Then I explain the three layers I learned (cloud, language models and agent frameworks) and the new ABCD everyone will need: create an agent, understand it, secure it and test it.

You don't need to be a programmer. You need to understand the concepts, so an agent can do the busywork and you can do the work that matters, and go home on time.

Chapters
""" + '\n'.join(f'{ts(t)} {n}' for t, n in ch) + """

On the channel: AI-103 (build and ship agents on Microsoft Azure), AB-620 (agents in Copilot Studio), AI-500 (teams of agents), AI agents that run a small business with Microsoft Foundry and Claude, Generative AI for Engineers, and short courses for leaders on AI foundations, strategy and governance.

The full course is in our playlist. Visit our website for more updates: https://www.gennoor.com
Tell us in the comments what you'd like us to teach next.

#AIAgents #AgenticAI #MicrosoftAzure #MicrosoftFoundry #Claude #CopilotStudio #LearnAI
"""
open(f'{OUT}/YouTube title, description and tags.txt', 'w').write(
"""TITLE (pick one)
1. A Is for Agent: Why Learning Tools Won't Be Enough
2. Stop Learning Tools. Learn Agents. (A Tour of Everything I Built)
3. The New ABCD of Work: Create, Understand, Secure and Test AI Agents

DESCRIPTION
""" + desc + """
TAGS
AI agents, agentic AI, learn AI agents, build AI agents, Microsoft Azure, Microsoft Foundry, Azure AI, Claude, Copilot Studio, AI-103, AB-620, AI-500, forward deployed engineer, AI for professionals, AI for students, AI for freelancers, AI career

PINNED COMMENT
What would you like us to teach next? Tell us here, and if it helps you, we'll build it. The full course is in our playlist, and https://www.gennoor.com has the updates.
""")
print('texts', len(cues), 'caption cues;', [ts(t) for t, _ in ch])
