/**
 * Learning Studio coding exercises ("coding" items): the format, the importer's checks, the Python
 * that runs the tests in the learner's browser, and how its answer is read. Client-safe: no storage,
 * no secrets. The player (`src/components/academy/CodingPane.tsx`), the API (`/api/lms/coding`),
 * the importer (`lms-studio-package.ts`) and `scripts/coding-check.ts` all use this one file.
 *
 * Where things live:
 *   course JSON  (lms-catalog/<slug>.json)          { id, type: 'coding', title, description, language, testCount, live? }
 *   coding bank  (lms-catalog/<slug>.coding.json)   { [id]: CodingExercise }  instructions, files, hints, solution, live block
 * The bank is sent only to learners who own the course, and the solution only after they have run the tests.
 *
 * Grading happens in the browser (Pyodide in a Web Worker), so it is a practice check, not an exam: a learner
 * who wants to can fake a pass. It counts as "done" like a quiz, nothing more is built on it.
 */

export interface CodingFile { name: string; content: string }

/** Optional "Try it live": one real model call with the learner's own key. Never graded. */
export interface CodingLive {
  /** short markdown shown above the key field */
  note: string
  /** who is called: a key of LIVE_PROVIDERS */
  provider: LiveProvider
  /** the model name passed to the provider */
  model: string
  /**
   * a small Python program that imports the learner's finished functions and makes the call with the helper module
   * `gennoor_live`: chat(messages, model=None, **options) -> text; complete(...) -> {text, finish_reason, usage};
   * call_model(prompt) -> text; MODEL. Options go to the provider as they are (max_tokens, temperature, response_format).
   */
  code: string
}

export interface CodingExercise {
  title: string
  language: 'python'
  /** markdown */
  instructions: string
  /** the files the learner edits, in the order of the editor tabs */
  starter: CodingFile[]
  /** stdlib unittest files: test*.py */
  tests: CodingFile[]
  /** the model answer: replaces the starter files of the same name */
  solution: CodingFile[]
  hints: string[]
  /** markdown, shown with the solution */
  explanation: string
  live?: CodingLive
}

export type LmsCodingBank = Record<string, CodingExercise>

/** Providers a live block may call. The endpoints themselves are fixed in public/lms/coding-live.js. */
export const LIVE_PROVIDERS = {
  openai: { label: 'OpenAI', host: 'api.openai.com' },
} as const
export type LiveProvider = keyof typeof LIVE_PROVIDERS

/**
 * Pyodide, pinned. Loaded from Pyodide's own CDN (jsDelivr) by the worker, and only when a coding lesson is open.
 * Why the CDN and not our own server: the runtime is about 13 MB (WebAssembly + the standard library); self-hosting
 * would add that to every deploy of the site and to public/. The version is in the address, so the files never change
 * under us. To move to a new version: change it here, run `npx tsx scripts/coding-check.ts` and the 24-exercise check.
 */
export const PYODIDE_VERSION = '314.0.8'
export const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`
/** a run of the tests is stopped (the worker is killed) after this */
export const RUN_TIMEOUT_MS = 10_000
/** a live run waits for the provider, so it gets longer */
export const LIVE_TIMEOUT_MS = 60_000
/** first download of Python */
export const LOAD_TIMEOUT_MS = 120_000

// --------------------------------------------------------------------------- limits
export const CODING_LIMITS = {
  idPattern: /^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/,
  /** a Python module name + .py: importable by the tests, never a path */
  filePattern: /^[A-Za-z_][A-Za-z0-9_]{0,63}\.py$/,
  testFilePattern: /^test[A-Za-z0-9_]{0,60}\.py$/,
  maxFiles: 10,
  maxFileChars: 100_000,
  maxItemChars: 400_000,
  maxText: 20_000,
  maxTitle: 200,
  maxHints: 10,
  maxHint: 2_000,
  maxModel: 80,
  maxLiveCode: 20_000,
  /** what is kept of a learner's code: one Azure Table text value holds 32K characters */
  maxSavedChars: 30_000,
}

export interface LmsCodingItem {
  id: string
  type: 'coding'
  title: string
  description: string
  language: 'python'
  testCount: number
  /** the provider of the optional live block, when there is one */
  live?: LiveProvider
}

const isStr = (v: unknown): v is string => typeof v === 'string'

function files(raw: unknown, label: string, errs: string[], pattern = CODING_LIMITS.filePattern): CodingFile[] {
  if (!Array.isArray(raw) || raw.length === 0) { errs.push(`${label}: at least one file is needed`); return [] }
  if (raw.length > CODING_LIMITS.maxFiles) errs.push(`${label}: at most ${CODING_LIMITS.maxFiles} files`)
  const out: CodingFile[] = []
  for (const f of raw.slice(0, CODING_LIMITS.maxFiles)) {
    const name = (f as { name?: unknown })?.name
    const content = (f as { content?: unknown })?.content
    if (!isStr(name) || !pattern.test(name)) { errs.push(`${label}: "${String(name).slice(0, 80)}" is not an allowed file name (${pattern === CODING_LIMITS.testFilePattern ? 'test*.py' : 'a Python module name ending in .py'})`); continue }
    if (!isStr(content)) { errs.push(`${label}: ${name} has no text content`); continue }
    if (content.length > CODING_LIMITS.maxFileChars) errs.push(`${label}: ${name} is longer than ${CODING_LIMITS.maxFileChars} characters`)
    if (out.some(o => o.name === name)) errs.push(`${label}: ${name} appears twice`)
    out.push({ name, content })
  }
  return out
}

/**
 * Check one "coding" item of studio.json (or of coding_items.json) and split it into what the course JSON shows
 * (no files) and what the bank holds. Throws one Error that lists every problem, prefixed with the item's title.
 */
export function parseCodingItem(raw: unknown): { item: LmsCodingItem; exercise: CodingExercise } {
  const it = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const errs: string[] = []
  const id = it.id
  if (!isStr(id) || !CODING_LIMITS.idPattern.test(id)) errs.push(`id "${String(id)}" must be letters, digits, - or _ (up to 48)`)
  if (it.type !== 'coding') errs.push('type must be "coding"')
  const title = isStr(it.title) ? it.title.trim() : ''
  if (!title || title.length > CODING_LIMITS.maxTitle) errs.push(`title is needed (up to ${CODING_LIMITS.maxTitle} characters)`)
  if (it.language !== 'python') errs.push('language must be "python"')
  const instructions = isStr(it.instructions) ? it.instructions.trim() : ''
  if (!instructions || instructions.length > CODING_LIMITS.maxText) errs.push('instructions (markdown) are needed')
  const description = it.description === undefined ? '' : isStr(it.description) ? it.description.trim() : (errs.push('description must be text'), '')
  if (description.length > CODING_LIMITS.maxText) errs.push('description is too long')

  const starter = files(it.starter, 'starter', errs)
  const tests = files(it.tests, 'tests', errs, CODING_LIMITS.testFilePattern)
  const solution = files(it.solution, 'solution', errs)
  for (const t of tests) if (starter.some(s => s.name === t.name)) errs.push(`tests: ${t.name} has the same name as a starter file`)
  for (const s of solution) if (!starter.some(f => f.name === s.name)) errs.push(`solution: ${s.name} is not one of the starter files`)

  let hints: string[] = []
  if (it.hints !== undefined) {
    if (!Array.isArray(it.hints) || !it.hints.every(isStr)) errs.push('hints must be a list of texts')
    else {
      hints = (it.hints as string[]).map(h => h.trim()).filter(Boolean)
      if (hints.length > CODING_LIMITS.maxHints) errs.push(`at most ${CODING_LIMITS.maxHints} hints`)
      if (hints.some(h => h.length > CODING_LIMITS.maxHint)) errs.push('a hint is too long')
    }
  }
  const explanation = it.explanation === undefined ? '' : isStr(it.explanation) ? it.explanation.trim() : (errs.push('explanation must be text'), '')
  if (explanation.length > CODING_LIMITS.maxText) errs.push('explanation is too long')

  let live: CodingLive | undefined
  if (it.live !== undefined && it.live !== null) {
    const l = (typeof it.live === 'object' ? it.live : {}) as Record<string, unknown>
    const provider = l.provider
    if (!isStr(provider) || !Object.prototype.hasOwnProperty.call(LIVE_PROVIDERS, provider)) errs.push(`live.provider must be one of: ${Object.keys(LIVE_PROVIDERS).join(', ')}`)
    const model = isStr(l.model) ? l.model.trim() : ''
    if (!model || model.length > CODING_LIMITS.maxModel || !/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(model)) errs.push('live.model must be a model name')
    const code = isStr(l.code) ? l.code : ''
    if (!code.trim() || code.length > CODING_LIMITS.maxLiveCode) errs.push('live.code (Python) is needed')
    const note = isStr(l.note) ? l.note.trim() : ''
    if (!note || note.length > CODING_LIMITS.maxText) errs.push('live.note (markdown) is needed')
    if (/sk-[A-Za-z0-9_-]{16,}/.test(code + note)) errs.push('live: looks like an API key is written in the block; keys come only from the learner')
    live = { note, provider: provider as LiveProvider, model, code }
  }

  const size = [...starter, ...tests, ...solution].reduce((n, f) => n + f.content.length, 0) + instructions.length + explanation.length + (live?.code.length ?? 0)
  if (size > CODING_LIMITS.maxItemChars) errs.push(`the item is larger than ${CODING_LIMITS.maxItemChars} characters`)

  if (errs.length) throw new Error(`Coding item "${title || String(id)}": ${errs.join('; ')}`)
  const testCount = tests.reduce((n, t) => n + (t.content.match(/^\s*def test\w*\s*\(/gm)?.length ?? 0), 0)
  return {
    item: { id: id as string, type: 'coding', title, description, language: 'python', testCount, ...(live ? { live: live.provider } : {}) },
    exercise: { title, language: 'python', instructions, starter, tests, solution, hints, explanation, ...(live ? { live } : {}) },
  }
}

/**
 * The learner's code as the browser sends it back: only the starter file names of this exercise, only text, and
 * not more than one table value can hold. Anything else is dropped (never trusted for a name or a size).
 */
export function cleanSubmittedFiles(raw: unknown, allowed: string[]): CodingFile[] | null {
  if (!Array.isArray(raw)) return null
  const out: CodingFile[] = []
  for (const f of raw.slice(0, CODING_LIMITS.maxFiles)) {
    const name = (f as { name?: unknown })?.name
    const content = (f as { content?: unknown })?.content
    if (!isStr(name) || !isStr(content) || !allowed.includes(name) || out.some(o => o.name === name)) continue
    out.push({ name, content })
  }
  if (!out.length) return null
  if (JSON.stringify(out).length > CODING_LIMITS.maxSavedChars) return null
  return out
}

/** The pass/total pair the browser reports after a run, checked. */
export function cleanRunReport(raw: unknown): { total: number; passed: number } | null {
  const r = (raw && typeof raw === 'object' ? raw : null) as { total?: unknown; passed?: unknown } | null
  if (!r) return null
  const total = Number(r.total)
  const passed = Number(r.passed)
  if (!Number.isInteger(total) || !Number.isInteger(passed) || total < 0 || total > 1000 || passed < 0 || passed > total) return null
  return { total, passed }
}

/** Saved code read back from the progress table: only files the exercise has. */
export function readSavedFiles(text: unknown, allowed: string[]): CodingFile[] | null {
  if (!isStr(text) || !text) return null
  try { return cleanSubmittedFiles(JSON.parse(text), allowed) } catch { return null }
}

// --------------------------------------------------------------------------- the Python that runs in the browser

/**
 * Defines `_gennoor_run(payload_json)` and `_gennoor_live(payload_json)`. The payload is
 * { dir, files: [{name, content}], tests: ["test_exercise", ...] } (plus { code } for a live run).
 * Each run writes the files to a fresh folder, forgets modules of a previous run, runs the tests with unittest
 * and answers with JSON: per test the status, the message, the traceback and what it printed.
 */
export const CODING_RUNNER_PY = String.raw`
import sys, os, io, json, shutil, time, traceback, unittest, importlib
import builtins

def _gennoor_no_input(*args, **kwargs):
    raise RuntimeError("input() cannot be used here: the tests call your functions with their own values.")

builtins.input = _gennoor_no_input

def _gennoor_prepare(p):
    root = p["dir"]
    if os.path.isdir(root):
        shutil.rmtree(root)
    os.makedirs(root)
    for f in p["files"]:
        with open(os.path.join(root, f["name"]), "w", encoding="utf-8") as fh:
            fh.write(f["content"])
    for f in p["files"]:
        sys.modules.pop(f["name"][:-3], None)
    sys.modules.pop("gennoor_live", None)
    importlib.invalidate_caches()
    while root in sys.path:
        sys.path.remove(root)
    sys.path.insert(0, root)
    os.chdir(root)
    return root

def _gennoor_cut(s, n=8000):
    s = s or ""
    return s if len(s) <= n else s[:n] + "\n... (cut, " + str(len(s) - n) + " more characters)"

class _GennoorResult(unittest.TestResult):
    def __init__(self, sink):
        super().__init__()
        self.rows = []
        self._sink = sink
    def startTest(self, test):
        super().startTest(test)
        self._buf = io.StringIO()
        self._cur = {"status": "pass", "message": "", "traceback": ""}
        self._t = time.perf_counter()
        sys.stdout = self._buf
        sys.stderr = self._buf
    def _err(self, status, test, err):
        msg = "".join(traceback.format_exception_only(err[0], err[1])).strip()
        if status == "fail" and msg.startswith("AssertionError: "):
            msg = msg[len("AssertionError: "):]
        if status == "fail" and msg == "AssertionError":
            msg = "An assertion failed"
        self._cur = {"status": status, "message": msg, "traceback": self._exc_info_to_string(err, test)}
    def addFailure(self, test, err):
        super().addFailure(test, err); self._err("fail", test, err)
    def addError(self, test, err):
        super().addError(test, err); self._err("error", test, err)
    def addSkip(self, test, reason):
        super().addSkip(test, reason); self._cur = {"status": "skip", "message": str(reason), "traceback": ""}
    def addExpectedFailure(self, test, err):
        super().addExpectedFailure(test, err); self._cur = {"status": "pass", "message": "expected failure", "traceback": ""}
    def addUnexpectedSuccess(self, test):
        super().addUnexpectedSuccess(test); self._cur = {"status": "fail", "message": "passed, but was expected to fail", "traceback": ""}
    def addSubTest(self, test, subtest, err):
        super().addSubTest(test, subtest, err)
        if err is not None and self._cur["status"] == "pass":
            st = "fail" if issubclass(err[0], test.failureException) else "error"
            self._err(st, test, err)
            self._cur["message"] = subtest._subDescription() + ": " + self._cur["message"]
    def stopTest(self, test):
        sys.stdout = self._sink
        sys.stderr = self._sink
        name = getattr(test, "_testMethodName", str(test))
        doc = test.shortDescription() if hasattr(test, "shortDescription") else None
        self.rows.append(dict(self._cur, id=test.id(), name=name, doc=doc or "",
                              stdout=_gennoor_cut(self._buf.getvalue()), ms=round((time.perf_counter() - self._t) * 1000)))
        super().stopTest(test)

def _gennoor_run(payload_json):
    p = json.loads(payload_json)
    out = {"tests": [], "stdout": "", "error": None}
    real_out, real_err, cwd = sys.stdout, sys.stderr, os.getcwd()
    sink = io.StringIO()
    try:
        _gennoor_prepare(p)
        sys.stdout = sink
        sys.stderr = sink
        loader = unittest.TestLoader()
        suite = unittest.TestSuite()
        for mod in p["tests"]:
            try:
                suite.addTests(loader.loadTestsFromModule(importlib.import_module(mod)))
            except BaseException as e:
                out["tests"].append({"id": mod, "name": "Loading " + mod + ".py", "doc": "", "status": "error",
                                     "message": "".join(traceback.format_exception_only(type(e), e)).strip(),
                                     "traceback": _gennoor_cut("".join(traceback.format_exception(type(e), e, e.__traceback__))),
                                     "stdout": "", "ms": 0})
        result = _GennoorResult(sink)
        suite.run(result)
        out["tests"].extend(result.rows)
    except BaseException as e:
        out["error"] = _gennoor_cut("".join(traceback.format_exception(type(e), e, e.__traceback__)))
    finally:
        sys.stdout, sys.stderr = real_out, real_err
        os.chdir(cwd)
    out["stdout"] = _gennoor_cut(sink.getvalue())
    return json.dumps(out)

_GENNOOR_LIVE_PY = '''
"""One real model call from the browser, with the key the learner typed. The key never enters Python."""
import json as _json
import js as _js

MODEL = %r

class LiveCallError(Exception):
    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = kind

def complete(messages, model=None, **options):
    """One chat completion. messages: [{"role": ..., "content": ...}] or one prompt text.
    Returns {"text", "finish_reason", "usage": {"prompt_tokens", "completion_tokens"}}."""
    if isinstance(messages, str):
        messages = [{"role": "user", "content": messages}]
    body = dict(options, model=model or MODEL, messages=messages)
    answer = _json.loads(_js.gennoorLiveCall(_json.dumps(body)))
    if not answer.get("ok"):
        raise LiveCallError(answer.get("kind", "error"), answer.get("message", "The call did not work."))
    return {"text": answer["text"], "finish_reason": answer.get("finish_reason", ""),
            "usage": answer.get("usage") or {"prompt_tokens": 0, "completion_tokens": 0}}

def chat(messages, model=None, **options):
    """The same, returning only the reply text."""
    return complete(messages, model, **options)["text"]

def call_model(prompt, **options):
    """the same, for exercises written around call_model(prompt) -> text"""
    return chat(prompt, **options)
'''

def _gennoor_live(payload_json):
    p = json.loads(payload_json)
    out = {"stdout": "", "error": None, "liveError": None}
    real_out, real_err, cwd = sys.stdout, sys.stderr, os.getcwd()
    sink = io.StringIO()
    try:
        root = _gennoor_prepare(p)
        with open(os.path.join(root, "gennoor_live.py"), "w", encoding="utf-8") as fh:
            fh.write(_GENNOOR_LIVE_PY % p["model"])
        sys.stdout = sink
        sys.stderr = sink
        exec(compile(p["code"], "live.py", "exec"), {"__name__": "__main__"})
    except BaseException as e:
        if type(e).__name__ == "LiveCallError":
            out["liveError"] = {"kind": getattr(e, "kind", "error"), "message": str(e)}
        else:
            out["error"] = _gennoor_cut("".join(traceback.format_exception(type(e), e, e.__traceback__)))
    finally:
        sys.stdout, sys.stderr = real_out, real_err
        os.chdir(cwd)
    out["stdout"] = _gennoor_cut(sink.getvalue())
    return json.dumps(out)
`

/** What the worker is asked to run: the learner's files and the tests, in one fresh folder. */
export function runPayload(learner: CodingFile[], tests: CodingFile[], n: number) {
  return {
    dir: `/home/pyodide/run${n}`,
    files: [...learner, ...tests],
    tests: tests.map(t => t.name.replace(/\.py$/, '')),
  }
}

// --------------------------------------------------------------------------- reading the answer

export type TestStatus = 'pass' | 'fail' | 'error' | 'skip'
export interface TestRow { id: string; name: string; doc: string; status: TestStatus; message: string; traceback: string; stdout: string; ms: number }
export interface CodingRunResult {
  tests: TestRow[]
  stdout: string
  /** the runner itself broke (not a failing test) */
  error: string | null
  total: number
  passed: number
  failed: number
  skipped: number
  /** every test passed, and there was at least one */
  ok: boolean
}

const str = (v: unknown, n = 20_000) => (isStr(v) ? v.slice(0, n) : '')

/** Read the runner's JSON. Never throws: a broken answer becomes `error`. */
export function parseRunResult(json: unknown): CodingRunResult {
  let raw: Record<string, unknown>
  try {
    raw = (isStr(json) ? JSON.parse(json) : json) as Record<string, unknown>
    if (!raw || typeof raw !== 'object') throw new Error('empty')
  } catch {
    return { tests: [], stdout: '', error: 'The test runner gave no readable answer.', total: 0, passed: 0, failed: 0, skipped: 0, ok: false }
  }
  const statuses: TestStatus[] = ['pass', 'fail', 'error', 'skip']
  const tests: TestRow[] = (Array.isArray(raw.tests) ? raw.tests : []).slice(0, 500).map((t: Record<string, unknown>) => ({
    id: str(t?.id, 300),
    name: str(t?.name, 300) || 'test',
    doc: str(t?.doc, 1000),
    status: statuses.includes(t?.status as TestStatus) ? (t.status as TestStatus) : 'error',
    message: str(t?.message, 4000),
    traceback: str(t?.traceback, 12_000),
    stdout: str(t?.stdout, 12_000),
    ms: Number.isFinite(Number(t?.ms)) ? Math.max(0, Math.round(Number(t?.ms))) : 0,
  }))
  const passed = tests.filter(t => t.status === 'pass').length
  const skipped = tests.filter(t => t.status === 'skip').length
  const failed = tests.length - passed - skipped
  const error = isStr(raw.error) && raw.error ? raw.error.slice(0, 12_000) : null
  return { tests, stdout: str(raw.stdout), error, total: tests.length, passed, failed, skipped, ok: !error && tests.length > 0 && failed === 0 && passed > 0 }
}

export interface LiveRunResult { stdout: string; error: string | null; liveError: { kind: string; message: string } | null }

export function parseLiveResult(json: unknown): LiveRunResult {
  try {
    const raw = (isStr(json) ? JSON.parse(json) : json) as Record<string, unknown>
    const le = raw?.liveError as { kind?: unknown; message?: unknown } | null
    return {
      stdout: str(raw?.stdout),
      error: isStr(raw?.error) && raw.error ? raw.error.slice(0, 12_000) : null,
      liveError: le && typeof le === 'object' ? { kind: str(le.kind, 40) || 'error', message: str(le.message, 1000) || 'The call did not work.' } : null,
    }
  } catch {
    return { stdout: '', error: 'The live run gave no readable answer.', liveError: null }
  }
}

/** One line for the results panel. */
export function summaryLine(r: CodingRunResult): string {
  if (r.error) return 'The tests could not run. See the details below.'
  if (!r.total) return 'No tests were found.'
  if (r.ok) return `All ${r.total} tests passed.`
  return `${r.passed} of ${r.total} tests passed.`
}
