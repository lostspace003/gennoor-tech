"""The YouTube text (title, description with chapters, tags) and the captions (.vtt) for the Rattle film.
    python yt_text.py <timing.json> <out-dir>"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from timeline import Timeline  # noqa: E402

T = Timeline.load(sys.argv[1])
out = Path(sys.argv[2])
CH = [(1, "Anthropic's new language, Rattle"), (5, "Who checks AI's code?"), (10, "Testing versus proving: the bridge"),
      (15, "Why nobody proved their code"), (20, "The tiny inspector: trust the checker"), (25, "Three parts in the box"),
      (34, "Requires and ensures: two promises"), (41, "What Rattle has already proved"), (46, "Three catches"),
      (51, "Why it matters"), (54, "Our Rattle course is coming")]


def mmss(s):
    s = int(s)
    return f"{s // 60}:{s % 60:02d}"


chapters = "\n".join(f"{'0:00' if n == 1 else mmss(T.start(n) - 0.8)} {title}" for n, title in CH)
desc = f"""Anthropic has released Rattle, a new Rust-like programming language with one big rule: your code is not built until it is proved correct. In this animated explainer we show, in plain words, why that matters now that AI writes so much of our code, how a proof differs from a test, what is inside the project, how "requires" and "ensures" work, and the catches to know before you try it.

We're going to teach Rattle on our channel, end to end, from your first program to your first proof. Press the bell icon so you don't miss the launch; the full course will be in our playlist as it goes live. Visit our website for more updates: https://gennoor.com

Chapters
{chapters}

Facts in this video come from Anthropic's Rattle project page (github.com/anthropics/rattle). Rattle is a research preview: it isn't maintained, isn't security audited, and isn't meant for production yet.

#Rattle #Anthropic #FormalVerification #AICoding #Rust"""
title = "Rattle Explained: When AI Has to Prove Its Code (Animated)"
tags = "Rattle, Anthropic Rattle, formal verification, proof, AI coding, AI generated code, Rust, programming language, requires ensures, AnTT, x86 model, testing vs proving, verified software"
(out / "YouTube title, description and tags.txt").write_text(f"TITLE\n{title}\n\nDESCRIPTION\n{desc}\n\nTAGS\n{tags}\n", encoding="utf-8")


def ts(s):
    h, m = int(s // 3600), int(s % 3600 // 60)
    return f"{h:02d}:{m:02d}:{s % 60:06.3f}"


cues = ["WEBVTT", ""]
for n in sorted(T.lines):
    ln = T.lines[n]
    words = ln["words"]
    chunk = []
    for i, wd in enumerate(words):
        chunk.append(wd)
        if len(" ".join(x["w"] for x in chunk)) > 60 or i == len(words) - 1 or wd["w"].endswith((".", "?", ",")) and len(chunk) > 5:
            cues += [f"{ts(chunk[0]['start'])} --> {ts(max(chunk[-1]['end'], chunk[0]['start'] + 0.8))}", " ".join(x["w"] for x in chunk), ""]
            chunk = []
(out / "Captions (English).vtt").write_text("\n".join(cues), encoding="utf-8")
print(chapters)
