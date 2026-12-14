'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronRight, CircleDashed, Eye, KeyRound, Lightbulb, Loader2, Play, RotateCcw, Sparkles, XCircle } from 'lucide-react'
import CodeEditor from './CodeEditor'
import { RichText } from './RichText'
import { LIVE_PROVIDERS, summaryLine, type CodingFile, type CodingLive, type CodingRunResult, type LiveRunResult, type TestRow } from '@/lib/lms-coding'
import { CodingRuntime } from '@/lib/lms-coding-runtime'
import type { LmsItem } from '@/lib/lms'

/**
 * A coding exercise in the lesson player: the instructions, an editor, "Run tests" (Python in the browser, in a
 * worker), the results test by test, Reset, Show solution, hints, and the optional "Try it live".
 * The layout and every state are drawn by the plain components below (CodingLayout, RunResults, LivePanel), so
 * scripts/coding-check.ts can draw each state without a browser. CodingPane holds the state and the effects.
 */

export type RunState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'running' }
  | { phase: 'done'; result: CodingRunResult }
  | { phase: 'timeout'; seconds: number }
  | { phase: 'failed'; message: string }

export type LiveState =
  | { phase: 'idle' }
  | { phase: 'running' }
  | { phase: 'done'; result: LiveRunResult }
  | { phase: 'timeout'; seconds: number }
  | { phase: 'failed'; message: string }

interface ExerciseData {
  title: string
  instructions: string
  starter: CodingFile[]
  tests: CodingFile[]
  hints: string[]
  live: CodingLive | null
  saved: CodingFile[] | null
  runs: number
  passed: boolean
  solutionUnlocked: boolean
}

const btn = 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-full text-[13.5px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600'
const btnMain = `${btn} bg-primary-600 hover:bg-primary-500 text-white`
const btnLine = `${btn} border border-gray-300 text-gray-800 hover:border-gray-900 bg-raised`
const keyName = (p: string) => `gnr-live-key-${p}`

// --------------------------------------------------------------------------- the pane (state + effects)

export default function CodingPane({
  slug,
  itemId,
  title,
  next,
  onNext,
  onResult,
}: {
  slug: string
  itemId: string
  title: string
  next?: LmsItem
  onNext: () => void
  /** a run finished: update the outline (done = passed at least once) */
  onResult: (passed: boolean, score: number, runs: number) => void
}) {
  const [data, setData] = useState<ExerciseData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [files, setFiles] = useState<Record<string, string>>({})
  const [active, setActive] = useState('')
  const [editorKey, setEditorKey] = useState(0)
  const [run, setRun] = useState<RunState>({ phase: 'idle' })
  const [runs, setRuns] = useState(0)
  const [passed, setPassed] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [solution, setSolution] = useState<{ files: CodingFile[]; explanation: string } | null>(null)
  const [showSolution, setShowSolution] = useState(false)
  const [hints, setHints] = useState(0)
  const [note, setNote] = useState('')
  // "Try it live": the key is kept in memory only (or this tab's sessionStorage when the learner asks); never sent to us.
  const [apiKey, setApiKey] = useState('')
  const [remember, setRemember] = useState(false)
  const [live, setLive] = useState<LiveState>({ phase: 'idle' })

  const runtime = useRef<CodingRuntime | null>(null)
  const dirty = useRef(false)
  const filesRef = useRef(files)
  filesRef.current = files

  // Load the exercise, and start downloading Python while the learner reads (only on a coding lesson).
  useEffect(() => {
    let off = false
    fetch(`/api/lms/coding?slug=${encodeURIComponent(slug)}&item=${encodeURIComponent(itemId)}`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: ExerciseData) => {
        if (off) return
        setData(d)
        const start = Object.fromEntries(d.starter.map(f => [f.name, d.saved?.find(s => s.name === f.name)?.content ?? f.content]))
        setFiles(start)
        setActive(d.starter[0]?.name ?? '')
        setRuns(d.runs)
        setPassed(d.passed)
        setUnlocked(d.solutionUnlocked)
      })
      .catch(() => { if (!off) setLoadError('This exercise could not be opened. Reload the page to try again.') })
    const rt = new CodingRuntime()
    runtime.current = rt
    rt.load().catch(() => { /* shown when Run tests is pressed */ })
    return () => { off = true; rt.kill(); runtime.current = null }
  }, [slug, itemId])

  // The remembered key of this tab, if the learner chose that.
  useEffect(() => {
    const p = data?.live?.provider
    if (!p) return
    try { const k = sessionStorage.getItem(keyName(p)); if (k) { setApiKey(k); setRemember(true) } } catch { /* private mode */ }
  }, [data?.live?.provider])

  const learnerFiles = useCallback((): CodingFile[] => (data?.starter ?? []).map(f => ({ name: f.name, content: filesRef.current[f.name] ?? '' })), [data])

  const save = useCallback(async (result?: { total: number; passed: number }) => {
    if (!data) return null
    dirty.current = false
    const r = await fetch('/api/lms/coding', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, item: itemId, files: learnerFiles(), ...(result ? { result } : {}) }),
      keepalive: true,
    }).catch(() => null)
    if (!r || !r.ok) return null
    const d = await r.json().catch(() => null)
    setNote(d && d.saved === false ? 'Your code is too long to be kept between visits. The run still counts.' : '')
    return d as { runs: number; passed: boolean; solutionUnlocked: boolean } | null
  }, [data, slug, itemId, learnerFiles])

  // Keep the code a few seconds after the last change, and when the lesson is left.
  useEffect(() => {
    if (!dirty.current) return
    const t = setTimeout(() => { void save() }, 5000)
    return () => clearTimeout(t)
  }, [files, save])
  useEffect(() => () => { if (dirty.current) void save() }, [save])

  const onEdit = (name: string, text: string) => {
    dirty.current = true
    setFiles(f => ({ ...f, [name]: text }))
  }

  const runTests = async () => {
    const rt = runtime.current
    if (!data || !rt || run.phase === 'running' || run.phase === 'loading') return
    setRun({ phase: rt.loaded ? 'running' : 'loading' })
    const loading = rt.load().then(() => setRun({ phase: 'running' }), () => {})
    const out = await rt.run(learnerFiles(), data.tests)
    await loading
    if (out.kind === 'timeout') setRun({ phase: 'timeout', seconds: out.seconds })
    else if (out.kind === 'failed') { setRun({ phase: 'failed', message: out.message }); return }
    else setRun({ phase: 'done', result: out.result })
    const report = out.kind === 'done' ? { total: out.result.total, passed: out.result.passed } : { total: data.tests.length ? 1 : 0, passed: 0 }
    const ok = out.kind === 'done' && out.result.ok
    const nextRuns = runs + 1
    setRuns(nextRuns)
    setUnlocked(true)
    if (ok) setPassed(true)
    const score = report.total ? Math.round((report.passed / report.total) * 100) : 0
    onResult(passed || ok, score, nextRuns)
    if (ok && !solution) void loadSolution(true)
    void save(report)
  }

  const loadSolution = async (open: boolean) => {
    if (!solution) {
      const r = await fetch(`/api/lms/coding?slug=${encodeURIComponent(slug)}&item=${encodeURIComponent(itemId)}&solution=1`, { cache: 'no-store' }).catch(() => null)
      if (!r || !r.ok) return
      const d = await r.json()
      setSolution({ files: d.solution, explanation: d.explanation || '' })
    }
    if (open) setShowSolution(true)
  }

  const reset = () => {
    if (!data) return
    if (!window.confirm('Put back the starting code? Your changes in the editor will be lost.')) return
    setFiles(Object.fromEntries(data.starter.map(f => [f.name, f.content])))
    setEditorKey(k => k + 1)
    setRun({ phase: 'idle' })
    setLive({ phase: 'idle' })
    forgetKey()
    dirty.current = true
    void save()
  }

  const forgetKey = () => {
    setApiKey('')
    setRemember(false)
    const p = data?.live?.provider
    if (p) try { sessionStorage.removeItem(keyName(p)) } catch { /* ignore */ }
  }

  const changeKey = (k: string) => {
    setApiKey(k)
    const p = data?.live?.provider
    if (p && remember) try { sessionStorage.setItem(keyName(p), k) } catch { /* ignore */ }
  }
  const changeRemember = (v: boolean) => {
    setRemember(v)
    const p = data?.live?.provider
    if (!p) return
    try { if (v && apiKey) sessionStorage.setItem(keyName(p), apiKey); else sessionStorage.removeItem(keyName(p)) } catch { /* ignore */ }
  }

  const runLive = async () => {
    const rt = runtime.current
    if (!data?.live || !rt || !apiKey.trim() || live.phase === 'running') return
    setLive({ phase: 'running' })
    const out = await rt.live(learnerFiles(), data.live, apiKey.trim())
    setLive(out.kind === 'done' ? { phase: 'done', result: out.result } : out.kind === 'timeout' ? { phase: 'timeout', seconds: out.seconds } : { phase: 'failed', message: out.message })
  }

  if (loadError) return <div className="bg-raised rounded-2xl border border-gray-200 px-5 sm:px-10 py-8 text-[15px] text-gray-700">{loadError}</div>
  if (!data) return <div className="p-16 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-gray-400" aria-label="Loading the exercise" /></div>

  return (
    <CodingLayout
      title={title}
      instructions={data.instructions}
      testCount={countTests(data.tests)}
      fileNames={data.starter.map(f => f.name)}
      active={active}
      onActive={setActive}
      editor={
        <CodeEditor
          key={`${active}-${editorKey}`}
          initial={files[active] ?? ''}
          label={`Your code, ${active}`}
          onChange={t => onEdit(active, t)}
          onRun={runTests}
        />
      }
      run={run}
      runs={runs}
      passed={passed}
      unlocked={unlocked}
      hints={data.hints}
      hintsShown={hints}
      onHint={() => setHints(h => h + 1)}
      onRun={runTests}
      onReset={reset}
      onSolution={() => (showSolution ? setShowSolution(false) : void loadSolution(true))}
      solutionOpen={showSolution}
      solution={showSolution ? solution : null}
      note={note}
      live={data.live}
      liveState={live}
      apiKey={apiKey}
      onKey={changeKey}
      remember={remember}
      onRemember={changeRemember}
      onLive={runLive}
      next={next ? { title: next.title, onNext } : null}
    />
  )
}

function countTests(tests: CodingFile[]): number {
  return tests.reduce((n, t) => n + (t.content.match(/^\s*def test\w*\s*\(/gm)?.length ?? 0), 0)
}

// --------------------------------------------------------------------------- the plain parts (drawn by the checks too)

export function CodingLayout(p: {
  title: string
  instructions: string
  testCount: number
  fileNames: string[]
  active: string
  onActive: (name: string) => void
  editor: React.ReactNode
  run: RunState
  runs: number
  passed: boolean
  unlocked: boolean
  hints: string[]
  hintsShown: number
  onHint: () => void
  onRun: () => void
  onReset: () => void
  onSolution: () => void
  solutionOpen: boolean
  solution: { files: CodingFile[]; explanation: string } | null
  note: string
  live: CodingLive | null
  liveState: LiveState
  apiKey: string
  onKey: (k: string) => void
  remember: boolean
  onRemember: (v: boolean) => void
  onLive: () => void
  next: { title: string; onNext: () => void } | null
}) {
  const busy = p.run.phase === 'running' || p.run.phase === 'loading'
  return (
    <div className="bg-raised rounded-2xl border border-gray-200 px-5 sm:px-8 py-7 lms-fade">
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold text-gray-900">{p.title}</h1>
          <p className="text-sm text-gray-500 mt-1">Coding exercise · Python · {p.testCount} tests, run in your browser</p>
        </div>
        {p.passed && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[13px] font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Passed
          </span>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section aria-labelledby="coding-task" className="min-w-0">
          <h2 id="coding-task" className="text-[13px] font-semibold uppercase tracking-wide text-gray-500 mb-2">The task</h2>
          <RichText text={p.instructions} className="text-[14.5px] leading-[1.65] text-gray-800 [&_pre]:text-[12.5px]" />
          {p.hints.length > 0 && (
            <div className="mt-5">
              {p.hints.slice(0, p.hintsShown).map((h, i) => (
                <div key={i} className="mt-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-[14px] text-amber-900">
                  <span className="font-semibold">Hint {i + 1}. </span><RichText text={h} className="inline [&_p]:inline" />
                </div>
              ))}
              {p.hintsShown < p.hints.length && (
                <button type="button" onClick={p.onHint} className={`${btnLine} mt-3`}>
                  <Lightbulb className="w-4 h-4" aria-hidden="true" /> {p.hintsShown ? 'Another hint' : 'Show a hint'}
                </button>
              )}
            </div>
          )}
        </section>

        <section aria-label="Your code" className="min-w-0">
          {p.fileNames.length > 1 && (
            <div role="tablist" aria-label="Files" className="flex flex-wrap gap-1 mb-2">
              {p.fileNames.map(n => (
                <button key={n} type="button" role="tab" aria-selected={n === p.active} onClick={() => p.onActive(n)}
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-mono ${n === p.active ? 'bg-primary-50 text-primary-700 font-semibold' : 'text-gray-600 hover:bg-gray-50'}`}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {p.fileNames.length === 1 && <p className="text-[12.5px] font-mono text-gray-500 mb-2">{p.fileNames[0]}</p>}
          {p.editor}
          <p className="mt-2 text-[12px] text-gray-500">Tab indents. Esc then Tab leaves the editor. Ctrl + Enter runs the tests.</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" onClick={p.onRun} disabled={busy} className={btnMain}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
              {busy ? 'Running…' : 'Run tests'}
            </button>
            <button type="button" onClick={p.onReset} disabled={busy} className={btnLine}>
              <RotateCcw className="w-4 h-4" aria-hidden="true" /> Reset
            </button>
            <button type="button" onClick={p.onSolution} disabled={!p.unlocked} aria-expanded={p.solutionOpen}
              title={p.unlocked ? undefined : 'Run the tests once to unlock the solution'} className={btnLine}>
              <Eye className="w-4 h-4" aria-hidden="true" /> {p.solutionOpen ? 'Hide solution' : 'Show solution'}
            </button>
          </div>
          {!p.unlocked && <p className="mt-2 text-[12.5px] text-gray-500">The solution opens after your first run of the tests.</p>}
          {p.note && <p className="mt-2 text-[12.5px] text-amber-800">{p.note}</p>}
        </section>
      </div>

      <RunResults state={p.run} />

      {p.passed && p.next && (
        <div className="mt-5">
          <button type="button" onClick={p.next.onNext} className={btnMain}>Next lesson <ChevronRight className="w-4 h-4" aria-hidden="true" /></button>
        </div>
      )}

      {p.solution && (
        <section aria-label="Solution" className="mt-7 border-t border-gray-200 pt-6">
          <h2 className="font-heading text-lg font-bold text-gray-900 mb-3">Solution</h2>
          {p.solution.files.map(f => (
            <div key={f.name} className="mb-4">
              <p className="text-[12.5px] font-mono text-gray-500 mb-1.5">{f.name}</p>
              <pre className="overflow-x-auto rounded-xl bg-[#0f1824] text-[#e6edf7] text-[12.5px] leading-relaxed p-4 font-mono whitespace-pre">{f.content}</pre>
            </div>
          ))}
          {p.solution.explanation && <RichText text={p.solution.explanation} className="text-[14.5px] leading-[1.65] text-gray-800" />}
        </section>
      )}

      {p.live && p.runs > 0 && (
        <LivePanel live={p.live} state={p.liveState} apiKey={p.apiKey} onKey={p.onKey} remember={p.remember} onRemember={p.onRemember} onRun={p.onLive} />
      )}
    </div>
  )
}

const STATUS_WORD: Record<TestRow['status'], string> = { pass: 'Passed', fail: 'Failed', error: 'Error', skip: 'Skipped' }

export function RunResults({ state }: { state: RunState }) {
  return (
    <section aria-label="Test results" aria-live="polite" className="mt-6">
      {state.phase === 'idle' && (
        <p className="rounded-xl border border-dashed border-gray-300 px-4 py-3 text-[14px] text-gray-500">Write your code, then press Run tests. The results show here, test by test.</p>
      )}
      {state.phase === 'loading' && (
        <p className="flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3 text-[14px] text-gray-700">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading Python in your browser. The first time takes a few seconds.
        </p>
      )}
      {state.phase === 'running' && (
        <p className="flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3 text-[14px] text-gray-700">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Running the tests…
        </p>
      )}
      {state.phase === 'timeout' && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-[14px] text-amber-900">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>Your code ran for more than {state.seconds} seconds, so it was stopped. Look for a loop that never ends, then run the tests again.</span>
        </p>
      )}
      {state.phase === 'failed' && (
        <p className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-[14px] text-red-800">
          <XCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" /> <span>{state.message}</span>
        </p>
      )}
      {state.phase === 'done' && <ResultList result={state.result} />}
    </section>
  )
}

function ResultList({ result }: { result: CodingRunResult }) {
  return (
    <div>
      <p className={`rounded-xl px-4 py-3 text-[15px] font-medium ${result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
        {summaryLine(result)}{result.ok ? ' Well done.' : ''}
      </p>
      {result.error && <pre className="mt-3 overflow-x-auto rounded-xl bg-gray-50 border border-gray-200 p-3 text-[12.5px] text-gray-800 whitespace-pre-wrap font-mono">{result.error}</pre>}
      <ul className="mt-3 divide-y divide-gray-100 rounded-xl border border-gray-200">
        {result.tests.map((t, i) => (
          <li key={`${t.id}-${i}`} className="px-4 py-3">
            <div className="flex items-start gap-2.5">
              {t.status === 'pass' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                : t.status === 'skip' ? <CircleDashed className="w-4 h-4 mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
                  : <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />}
              <div className="min-w-0 flex-1">
                <p className="text-[14px] text-gray-900 break-words">
                  <span className="font-mono text-[13px]">{t.name}</span>
                  <span className="sr-only"> {STATUS_WORD[t.status]}</span>
                  {t.status !== 'pass' && <span className={`ml-2 text-[12px] font-semibold ${t.status === 'skip' ? 'text-gray-500' : 'text-red-700'}`}>{STATUS_WORD[t.status]}</span>}
                </p>
                {t.message && t.status !== 'pass' && <p className="mt-1 text-[13.5px] text-gray-700 whitespace-pre-wrap break-words">{t.message}</p>}
                {(t.traceback || t.stdout) && t.status !== 'pass' && (
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-[12.5px] font-semibold text-primary-600">Details</summary>
                    {t.stdout && <><p className="mt-2 text-[12px] text-gray-500">Printed</p><pre className="mt-1 overflow-x-auto rounded-lg bg-gray-50 p-2.5 text-[12px] text-gray-800 whitespace-pre-wrap font-mono">{t.stdout}</pre></>}
                    {t.traceback && <><p className="mt-2 text-[12px] text-gray-500">Traceback</p><pre className="mt-1 overflow-x-auto rounded-lg bg-gray-50 p-2.5 text-[12px] text-gray-800 whitespace-pre-wrap font-mono">{t.traceback}</pre></>}
                  </details>
                )}
                {t.stdout && t.status === 'pass' && (
                  <details className="mt-1"><summary className="cursor-pointer text-[12.5px] text-gray-500">Printed</summary>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-gray-50 p-2.5 text-[12px] text-gray-800 whitespace-pre-wrap font-mono">{t.stdout}</pre>
                  </details>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {result.stdout && (
        <details className="mt-3"><summary className="cursor-pointer text-[12.5px] font-semibold text-gray-600">Printed while loading your code</summary>
          <pre className="mt-1 overflow-x-auto rounded-lg bg-gray-50 p-2.5 text-[12px] text-gray-800 whitespace-pre-wrap font-mono">{result.stdout}</pre>
        </details>
      )}
    </div>
  )
}

/** "Try it live (optional)": one real call with the learner's own key. Never graded, never sent to our server. */
export function LivePanel({ live, state, apiKey, onKey, remember, onRemember, onRun }: {
  live: CodingLive
  state: LiveState
  apiKey: string
  onKey: (k: string) => void
  remember: boolean
  onRemember: (v: boolean) => void
  onRun: () => void
}) {
  const name = LIVE_PROVIDERS[live.provider]?.label ?? live.provider
  const running = state.phase === 'running'
  return (
    <section aria-labelledby="coding-live" className="mt-7 rounded-2xl border border-gray-200 bg-gray-50 px-5 py-5">
      <h2 id="coding-live" className="flex items-center gap-2 font-heading text-[17px] font-bold text-gray-900">
        <Sparkles className="w-4 h-4 text-primary-600" aria-hidden="true" /> Try it live (optional)
      </h2>
      <p className="mt-1 text-[13px] text-gray-500">Not part of the grade. Uses your own {name} key and model {live.model}; the call may cost a little on your account.</p>
      <RichText text={live.note} className="mt-3 text-[14px] leading-[1.6] text-gray-800" />
      <form className="mt-4 flex flex-col sm:flex-row sm:items-end gap-3" onSubmit={e => { e.preventDefault(); onRun() }}>
        <label className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-800"><KeyRound className="w-3.5 h-3.5" aria-hidden="true" /> Your {name} API key</span>
          <input type="password" value={apiKey} onChange={e => onKey(e.target.value)} autoComplete="off" spellCheck={false}
            placeholder="sk-..." aria-describedby="coding-live-key-note"
            className="mt-1.5 w-full min-h-[40px] rounded-xl border border-gray-300 bg-raised px-3 text-[14px] font-mono text-gray-900 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100" />
        </label>
        <button type="submit" disabled={!apiKey.trim() || running} className={btnMain}>
          {running ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />} {running ? 'Calling…' : 'Run live'}
        </button>
      </form>
      <p id="coding-live-key-note" className="mt-2 text-[12.5px] text-gray-600">Your key stays in this browser and is sent only to {name}.</p>
      <label className="mt-2 inline-flex items-center gap-2 text-[13px] text-gray-700">
        <input type="checkbox" checked={remember} onChange={e => onRemember(e.target.checked)} className="rounded border-gray-300" />
        Remember it for this browser tab until I close it
      </label>
      <div aria-live="polite" className="mt-4">
        {state.phase === 'timeout' && <p className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-[14px] text-amber-900">No answer after {state.seconds} seconds, so the call was stopped. Try again.</p>}
        {state.phase === 'failed' && <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-[14px] text-red-800">{state.message}</p>}
        {state.phase === 'done' && (
          <>
            {state.result.liveError && <p className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-[14px] text-amber-900">{state.result.liveError.message}</p>}
            {state.result.stdout && (
              <>
                <p className="mt-3 text-[12px] font-semibold text-gray-500">Output</p>
                <pre className="mt-1 overflow-x-auto rounded-xl bg-raised border border-gray-200 p-3 text-[12.5px] text-gray-900 whitespace-pre-wrap font-mono">{state.result.stdout}</pre>
              </>
            )}
            {state.result.error && (
              <>
                <p className="mt-3 text-[12px] font-semibold text-gray-500">Python stopped with an error</p>
                <pre className="mt-1 overflow-x-auto rounded-xl bg-raised border border-gray-200 p-3 text-[12.5px] text-gray-900 whitespace-pre-wrap font-mono">{state.result.error}</pre>
              </>
            )}
            {!state.result.stdout && !state.result.error && !state.result.liveError && <p className="text-[14px] text-gray-600">The program finished without printing anything.</p>}
          </>
        )}
      </div>
    </section>
  )
}
