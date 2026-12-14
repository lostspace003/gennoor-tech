/**
 * The page's side of the coding worker (public/lms/coding-worker.js): start it, load Python once, run the tests
 * or a live call, and kill the worker when a run takes too long (a loop that never ends cannot be stopped any
 * other way). Browser only; the worker factory can be replaced in checks.
 */
import {
  CODING_RUNNER_PY, LIVE_TIMEOUT_MS, LOAD_TIMEOUT_MS, PYODIDE_INDEX_URL, RUN_TIMEOUT_MS,
  parseLiveResult, parseRunResult, runPayload,
  type CodingFile, type CodingRunResult, type LiveProvider, type LiveRunResult,
} from '@/lib/lms-coding'

export interface WorkerLike {
  postMessage(msg: unknown): void
  terminate(): void
  onmessage: ((e: { data: any }) => void) | null
  onerror: ((e: unknown) => void) | null
}

export type RunOutcome =
  | { kind: 'done'; result: CodingRunResult }
  | { kind: 'timeout'; seconds: number }
  | { kind: 'failed'; message: string }

export type LiveOutcome =
  | { kind: 'done'; result: LiveRunResult }
  | { kind: 'timeout'; seconds: number }
  | { kind: 'failed'; message: string }

type Pending = { resolve: (v: { type: string; json?: string; message?: string } | null) => void; timer: ReturnType<typeof setTimeout> }

export class CodingRuntime {
  private worker: WorkerLike | null = null
  private ready: Promise<void> | null = null
  private pending = new Map<number, Pending>()
  private seq = 0

  constructor(
    private makeWorker: () => WorkerLike = () => new Worker('/lms/coding-worker.js') as unknown as WorkerLike,
    private limits = { load: LOAD_TIMEOUT_MS, run: RUN_TIMEOUT_MS, live: LIVE_TIMEOUT_MS },
  ) {}

  get loaded(): boolean {
    return !!this.worker && !!this.ready
  }

  /** Start the worker and download Python (cached by the browser after the first time). */
  load(): Promise<void> {
    if (this.ready) return this.ready
    const w = this.makeWorker()
    this.worker = w
    this.ready = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => { this.kill(); reject(new Error('Python took too long to download. Check your connection and press Run tests again.')) }, this.limits.load)
      w.onmessage = e => {
        const m = e.data || {}
        if (m.type === 'ready') { clearTimeout(timer); resolve(); return }
        if (m.type === 'load-error') { clearTimeout(timer); this.kill(); reject(new Error('Python could not be loaded in this browser. Check your connection and try again.')); return }
        const p = this.pending.get(m.id)
        if (p) { clearTimeout(p.timer); this.pending.delete(m.id); p.resolve(m) }
      }
      w.onerror = () => { clearTimeout(timer); this.kill(); reject(new Error('Python could not be started in this browser.')) }
      w.postMessage({ type: 'load', indexURL: PYODIDE_INDEX_URL, runner: CODING_RUNNER_PY })
    })
    // a failed load must not stay cached: the next press tries again
    this.ready.catch(() => { this.ready = null })
    return this.ready
  }

  /** Stop everything at once: the worker, and every run waiting for it. */
  kill() {
    this.worker?.terminate()
    this.worker = null
    this.ready = null
    for (const p of this.pending.values()) { clearTimeout(p.timer); p.resolve(null) }
    this.pending.clear()
  }

  private request(msg: Record<string, unknown>, timeoutMs: number): Promise<{ type: string; json?: string; message?: string } | 'timeout'> {
    const id = ++this.seq
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        this.kill()
        resolve('timeout')
      }, timeoutMs)
      this.pending.set(id, { resolve: v => resolve(v ?? { type: 'run-error', message: 'The run was stopped.' }), timer })
      this.worker!.postMessage({ ...msg, id })
    })
  }

  async run(learner: CodingFile[], tests: CodingFile[]): Promise<RunOutcome> {
    try { await this.load() } catch (e) { return { kind: 'failed', message: (e as Error).message } }
    const r = await this.request({ type: 'run', payload: runPayload(learner, tests, this.seq + 1) }, this.limits.run)
    if (r === 'timeout') return { kind: 'timeout', seconds: Math.round(this.limits.run / 1000) }
    if (r.type !== 'result') return { kind: 'failed', message: r.message || 'The tests could not run.' }
    return { kind: 'done', result: parseRunResult(r.json) }
  }

  /** "Try it live": the key goes to the worker for this one run and is dropped there afterwards. */
  async live(learner: CodingFile[], live: { provider: LiveProvider; model: string; code: string }, key: string): Promise<LiveOutcome> {
    try { await this.load() } catch (e) { return { kind: 'failed', message: (e as Error).message } }
    const payload = { ...runPayload(learner, [], this.seq + 1), model: live.model, code: live.code }
    const r = await this.request({ type: 'live', payload, provider: live.provider, key }, this.limits.live)
    if (r === 'timeout') return { kind: 'timeout', seconds: Math.round(this.limits.live / 1000) }
    if (r.type !== 'live-result') return { kind: 'failed', message: r.message || 'The live run could not start.' }
    return { kind: 'done', result: parseLiveResult(r.json) }
  }
}
