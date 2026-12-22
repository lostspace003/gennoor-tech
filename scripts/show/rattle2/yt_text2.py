"""YouTube text (title, description with chapters, tags) and English captions for Rattle version 2.
    python yt_text2.py <work dir> <out dir>"""
import json
import re
import sys
from pathlib import Path

work, out = Path(sys.argv[1]), Path(sys.argv[2])
TL = json.loads((work / "timeline.json").read_text())
LN = {int(l["id"]): l for l in TL["lines"]}
CH = [(1, "2 AM: the train that passed every test"), (7, "Anthropic's new language, Rattle"), (8, "Who checks the AI's code?"),
      (13, "A test versus a proof: the bridge"), (21, "Why nobody proved their code"), (25, "A small checker you can trust"),
      (34, "Three parts: the language, the checker, the chip"), (46, "Requires and ensures: two promises"),
      (55, "What has already been proved"), (60, "Three catches"), (65, "Why it matters"), (68, "Our Rattle course is coming")]


def mmss(s):
    s = int(s)
    return f"{s // 60}:{s % 60:02d}"


chapters = "\n".join(f"{'0:00' if n == 1 else mmss(LN[n]['start'] - 0.8)} {t}" for n, t in CH)
desc = f"""Two in the morning, on a test track: every test on a train's software has passed, and the doors still open while it's moving. Meera and Kabir work out why, and that question leads to Anthropic's new language, Rattle, where AI writes the code and a proof that it's right, and a small, strict checker accepts or rejects that proof.

In this animated story you'll see the difference between a test and a proof, the three parts of the Rattle project, how "requires" and "ensures" work, what has already been proved with it, and the catches to know before you try it.

We're going to teach Rattle on our channel, end to end, from your first program to your first proof. Press the bell icon so you don't miss the launch; the full course will be in our playlist as it goes live. Visit our website for more updates: https://gennoor.com

Chapters
{chapters}

The train story is made up to explain the idea. Facts about Rattle come from Anthropic's project page (github.com/anthropics/rattle). Rattle is a research preview: it isn't maintained, isn't security audited, and isn't meant for production yet. Programs built without proofs get no guarantees.

#Rattle #Anthropic #FormalVerification #AICoding #Rust"""
title = "1,200 Tests Passed. The Doors Still Opened. | Rattle Explained (Animated Story)"
tags = ("Rattle, Anthropic Rattle, formal verification, proof, AI coding, AI generated code, Rust, programming language, "
        "requires ensures, AnTT, x86 model, testing vs proving, verified software, animated explainer")
(out / "YouTube title, description and tags.txt").write_text(f"TITLE\n{title}\n\nDESCRIPTION\n{desc}\n\nTAGS\n{tags}\n", encoding="utf-8")


def ts(s):
    return f"{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{s % 60:06.3f}"


cues, script = ["WEBVTT", ""], []
NAME = {"meera": "MEERA", "kabir": "KABIR", "narrator": "NARRATOR"}
for n in sorted(LN):
    ln = LN[n]
    script.append(f"[{mmss(ln['start'])}] {NAME[ln['who']]}: {ln['text']}")
    parts = []
    for sent in re.split(r"(?<=[.?!])\s+", ln["text"].strip()):
        cur = ""
        for w in sent.split():
            if cur and len(cur) + 1 + len(w) > 58:
                parts.append(cur); cur = w
            else:
                cur = f"{cur} {w}".strip()
        if cur:
            parts.append(cur)
    total = sum(len(p) for p in parts)
    t0, span = ln["start"], ln["end"] - ln["start"]
    for p in parts:
        t1 = t0 + span * len(p) / total
        cues += [f"{ts(t0)} --> {ts(t1)}", (f"{NAME[ln['who']].title()}: " if p is parts[0] and ln['who'] != 'narrator' else "") + p, ""]
        t0 = t1
(out / "Captions (English).vtt").write_text("\n".join(cues), encoding="utf-8")
(out / "Script v2 (the story as voiced).txt").write_text(
    "Rattle explained, version 2: the story as voiced\nMeera: a senior engineer in the control room. Kabir: a developer on the train.\n\n" + "\n\n".join(script) + "\n", encoding="utf-8")
print(chapters)
