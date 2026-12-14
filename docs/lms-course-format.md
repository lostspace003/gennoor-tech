# Learning Studio: course text format and learner rules

What a course package (`<CODE> Studio\studio.json`, imported in `/admin/lms` from a SAS URL) has to carry for the lesson page to
show it properly, and the rules the site applies to every course.

## Text is markdown

The quiz (question, answers, explanation) and the lesson description are rendered as markdown by `src/components/academy/RichText.tsx`
(built on `ChatMarkdown`). Nothing is passed to the page as HTML.

| Write | Shows as |
|---|---|
| a blank line between paragraphs | separate paragraphs |
| `- item` or `* item` | bullet list |
| `1. item` | numbered list |
| `**label**` | bold |
| `` `name` `` | inline code |
| three backticks, the code, three backticks | a code block (indentation and line breaks kept) |
| `[text](https://...)` | a link |
| `## heading` | a bold heading line |

An answer can be a short text or several paragraphs with a code block. The importer keeps the text exactly as it is in `studio.json`.

Descriptions that arrive as one long paragraph (older courses) get paragraph breaks every couple of sentences when they are shown
(`paragraphize` in `RichText.tsx`). Text with line breaks is shown as written.

## Where it comes from (Course Factory)

`recording\tools\quiz_parse.py` reads the Knowledge check .docx: a paragraph in a monospace font or a Code style becomes a fenced code
block, a monospace run inside a sentence becomes inline code. `make_studio_package.py` builds each description as two short paragraphs from
the narration (a bold label line for labs and demos), or uses `<CODE> Studio\descriptions.json` (`{"M1-1.01": "markdown"}`). Its readiness
report lists "format warnings": clear them before sharing the SAS URL.

## Course map bars

`CourseStrip` draws one thin bar per lesson, all the same width, coloured by type and as TALL as the video is long (`durationSec`, on the
scale of the longest lesson of the course, eased so short demos stay visible); a quiz has no video and gets one fixed lower height.
Every lecture, lab and demo in the package needs its duration.

## Learner rules

- A lesson always opens **paused at 0:00**. Only the **Resume** button (`?resume=1`) continues where the learner stopped. Once the learner
  has pressed play in a visit, the next lesson they pick plays by itself, still from the start.
- Clicking a lesson in the **course outline** (course page): signed in and enrolled goes straight to the lesson; signed out opens the sign-in,
  then enrolls and opens that lesson; signed in but not enrolled enrolls and opens it. The lesson is kept as `?open=<id>` in the address so
  the full-page Microsoft sign-in comes back to it. The Microsoft callback only returns to paths on this site.
- Never write the word "free" in course text (courses may become paid).

## Coding exercises (item type `coding`)

A course can carry interactive coding exercises (owner, 14 December 2026: every course from now on). The learner reads the task,
writes Python in an editor on the lesson page and presses **Run tests**: the tests run in the learner's own browser (Pyodide, Python
compiled to WebAssembly, in a Web Worker), never on our server. A pass marks the lesson done, like a quiz; the learner's last code is
kept in their progress and comes back on their next visit.

### In studio.json

A `coding` item sits in a section's `items` like a lecture or a quiz:

```json
{
  "id": "code-m01-1",
  "type": "coding",
  "title": "Coding exercise 1.1: Fit a conversation into the token budget",
  "description": "One short paragraph for the lesson details panel (markdown, optional).",
  "language": "python",
  "instructions": "Markdown: the task, the signature, the rules, an example.",
  "starter":  [{ "name": "exercise.py", "content": "def trim_history(history, count_tokens, budget):\n    pass\n" }],
  "tests":    [{ "name": "test_exercise.py", "content": "import unittest\nfrom exercise import trim_history\n..." }],
  "solution": [{ "name": "exercise.py", "content": "def trim_history(history, count_tokens, budget):\n    ...\n" }],
  "hints": ["Optional. One short markdown text per hint, shown one at a time."],
  "explanation": "Markdown shown under the solution (optional).",
  "live": {
    "note": "Markdown: what the live run does.",
    "provider": "openai",
    "model": "gpt-4o-mini",
    "code": "from exercise import trim_history\nimport gennoor_live\nprint(gennoor_live.chat([...]))\n"
  }
}
```

| Field | Rule (checked by the importer, `parseCodingItem` in `src/lib/lms-coding.ts`) |
|---|---|
| `id` | letters, digits, `-`, `_`, up to 48; unique in the course. Coding items do not use the `i001` numbers of the videos. |
| `language` | `"python"` (the only one for now) |
| `starter` | 1 to 10 files the learner edits, shown as editor tabs. A name is a Python module name ending in `.py` (`exercise.py`), never a path. |
| `tests` | 1 to 10 files named `test*.py`, standard-library `unittest` only. **No network, no packages, no keys**: a model is a fake function the test passes in, so the same files serve Udemy. Every test of every file is run. |
| `solution` | files with the names of starter files; each replaces that file. Shown after a pass, or with **Show solution** after at least one run. |
| `hints`, `explanation`, `description` | optional markdown |
| `live` | optional, see below |
| size | a file up to 100,000 characters, the whole item up to 400,000 |

A broken item stops the import with the item's title and every problem in one message. In the site the course JSON keeps only
`{ id, type, title, description, language, testCount, live }`; the files, hints and solution go to `lms-catalog/<slug>.coding.json` and
are sent only to learners who own the course (`/api/lms/coding`).

### How a run works

The worker downloads Pyodide once per visit (pinned version `PYODIDE_VERSION` in `src/lib/lms-coding.ts`, from Pyodide's own CDN, about
13 MB, cached by the browser), writes the learner's files and the tests into a fresh folder and runs `unittest`. The results panel lists
every test: passed, failed (the assertion message), error (the exception), what it printed and the traceback. A run that takes more than
10 seconds is stopped by killing the worker ("look for a loop that never ends"); the next run starts a new one. `input()` is not available.

### "Try it live" (optional `live` block)

Below the results, once the tests have been run, a learner can make ONE real model call with their own API key: the live `code`
imports their finished functions and calls the helper module `gennoor_live`:

| In `gennoor_live` | Does |
|---|---|
| `chat(messages, model=None, **options)` | one chat completion, returns the reply text. `messages` may be a single prompt text. |
| `complete(messages, model=None, **options)` | the same, returns `{"text", "finish_reason", "usage": {"prompt_tokens", "completion_tokens"}}` |
| `call_model(prompt, **options)` | `chat` for exercises written around `call_model(prompt) -> text` |
| `MODEL` | the block's `model` |

Options go to the provider as they are (`max_tokens`, `temperature`, `response_format`). Providers: `openai` (Chat Completions). A new
provider is one entry in `LIVE_PROVIDERS` (`src/lib/lms-coding.ts`) and in `PROVIDERS` (`public/lms/coding-live.js`).

The key stays in the browser: in memory, or in that tab's sessionStorage if the learner ticks "remember", cleared by Reset; it is handed
to the worker for one run and goes only to the provider. A wrong key (401), a rate limit or no credit (429), a model the key cannot use
(404), a blocked call (network or CORS) and a timeout come back as one plain line. **Grading never depends on it**, and a block never
holds a key (the importer refuses one that looks like `sk-...`). Udemy coding exercises cannot take keys, so a live block is for the
Studio only.

### Checks

```bash
npx tsx scripts/coding-check.ts                    # the format, the gates, the results, the screens in every state (no browser)
npm install --no-save pyodide@314.0.8
npx tsx scripts/coding-pyodide-check.ts "<CODE> Studio/studio.json" --samples "<CODE> Studio/_src/coding_live_samples.json"
                                                    # every solution passes and every starter fails in the browser's Python;
                                                    # every live block runs against a fake provider
```

### Where it comes from (Course Factory)

`recording\tools\coding_items.py` turns the exercise folders (`M01-1`, `M01-2`, ... with `instructions.md`, `exercise.py`, `test_*.py`,
`solution.py`) into items; `make_studio_package.py` adds them to studio.json at the end of their module, and writes
`coding_items.json` next to it. For a course that is already live, `recording\tools\studio_add_coding.py <slug> <studio.json>` adds the
items to the imported course without importing it again (backup first, `--dry-run` by default, published state kept).
