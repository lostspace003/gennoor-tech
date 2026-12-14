/**
 * The course import as a job of seven steps (pure: no storage, no network, so the tests can run it).
 *
 *   1 read     Read the package (studio.json)
 *   2 outline  Course outline + quizzes + coding exercises
 *   3 keys     Video keys
 *   4 pieces   Video pieces
 *   5 docs     Documents and images
 *   6 promo    Promo + thumbnail
 *   7 check    Check (every file landed)
 *
 * The work runs in short rounds (src/lib/lms-import-job.ts); this file holds what a round changes on the job,
 * the plan of which files still need a copy, and the view the admin page draws (per cent, time left).
 */

export type StepKey = 'read' | 'outline' | 'keys' | 'pieces' | 'docs' | 'promo' | 'check'
export type StepState = 'waiting' | 'running' | 'done' | 'failed'
export type CopyStepKey = 'keys' | 'pieces' | 'docs' | 'promo'

export const STEPS: { key: StepKey; label: string }[] = [
  { key: 'read', label: 'Read the package' },
  { key: 'outline', label: 'Course outline, quizzes and coding exercises' },
  { key: 'keys', label: 'Video keys' },
  { key: 'pieces', label: 'Video pieces' },
  { key: 'docs', label: 'Documents and images' },
  { key: 'promo', label: 'Promo and thumbnail' },
  { key: 'check', label: 'Check that every file arrived' },
]

export const COPY_STEPS: CopyStepKey[] = ['keys', 'pieces', 'docs', 'promo']

export interface JobStep {
  key: StepKey
  label: string
  state: StepState
  /** items finished (files copied or found, for a copy step) */
  done: number
  /** items in the step; 0 when not known yet or nothing to do */
  total: number
  /** files that were already in place with the same size when the step first looked */
  skipped?: number
  failed?: number
  bytesDone?: number
  bytesTotal?: number
  /** a short plain line under the step (what it found, or what went wrong) */
  note?: string
  startedAt?: number
  finishedAt?: number
  /** when the current run of this step began, and how far it had got then: the time estimate measures from here */
  runStartedAt?: number
  runStartDone?: number
  /** last time `done` moved */
  progressAt?: number
}

export interface ImportJob {
  id: string
  /** course slug; the container name until the package has been read */
  slug: string
  title: string
  /** where the package comes from: a SAS for any other container is refused for this job */
  source: { account: string; container: string }
  options: { slug?: string; vendor?: string; kind?: string; topics?: string[]; domains?: string[] }
  /** 'studio' (encrypted video) or 'classic' (older plain MP4 packages); known after step 1 */
  format?: 'studio' | 'classic'
  status: 'running' | 'done' | 'failed'
  error?: string
  steps: JobStep[]
  createdAt: number
  updatedAt: number
  finishedAt?: number
  /** rounds of the check step that found files missing (each starts their copies again) */
  checkRounds?: number
  result?: { lessons: number; quizzes: number; coding: number; files: number; protected: boolean }
  /** a round holds the job until this time, so two tabs never work on it at once (expires on its own after a restart) */
  lockUntil?: number
  lockId?: string
}

export function newJob(o: { id: string; source: ImportJob['source']; options: ImportJob['options']; now: number }): ImportJob {
  return {
    id: o.id,
    slug: o.options.slug || o.source.container,
    title: '',
    source: o.source,
    options: o.options,
    status: 'running',
    steps: STEPS.map(s => ({ key: s.key, label: s.label, state: 'waiting', done: 0, total: 0 })),
    createdAt: o.now,
    updatedAt: o.now,
  }
}

export const stepOf = (job: ImportJob, key: StepKey): JobStep => {
  const s = job.steps.find(x => x.key === key)
  if (!s) throw new Error(`No step ${key}`)
  return s
}

/** The step the next round works on: the first that is not done (null when the job is finished). */
export function currentStep(job: ImportJob): JobStep | null {
  return job.steps.find(s => s.state !== 'done') ?? null
}

export function startStep(job: ImportJob, key: StepKey, now: number): JobStep {
  const s = stepOf(job, key)
  if (s.state === 'done') return s
  if (s.state !== 'running') {
    s.state = 'running'
    s.startedAt ??= now
    s.runStartedAt = now
    s.runStartDone = s.done
    s.progressAt = now
  }
  job.updatedAt = now
  return s
}

export function progressStep(job: ImportJob, key: StepKey, p: Partial<Pick<JobStep, 'done' | 'total' | 'skipped' | 'failed' | 'bytesDone' | 'bytesTotal' | 'note'>>, now: number): JobStep {
  const s = stepOf(job, key)
  if (p.done !== undefined && p.done !== s.done) s.progressAt = now
  Object.assign(s, p)
  job.updatedAt = now
  return s
}

export function finishStep(job: ImportJob, key: StepKey, now: number, note?: string): JobStep {
  const s = stepOf(job, key)
  s.state = 'done'
  s.finishedAt = now
  if (s.total && s.done < s.total) s.done = s.total
  if (note !== undefined) s.note = note
  job.updatedAt = now
  if (!currentStep(job)) {
    job.status = 'done'
    job.finishedAt = now
    job.error = undefined
  }
  return s
}

export function failStep(job: ImportJob, key: StepKey, message: string, now: number): JobStep {
  const s = stepOf(job, key)
  s.state = 'failed'
  s.note = message
  job.status = 'failed'
  job.error = message
  job.updatedAt = now
  return s
}

/** "Continue import": the failed step goes back to waiting and the job runs again from where it stopped. */
export function resumeJob(job: ImportJob, now: number): ImportJob {
  if (job.status === 'done') return job
  for (const s of job.steps) {
    if (s.state === 'failed') {
      s.state = 'waiting'
      s.note = undefined
    }
  }
  if (job.status === 'failed') job.checkRounds = 0
  job.status = 'running'
  job.error = undefined
  job.updatedAt = now
  return job
}

// ───────────────────────────── which files still need a copy ─────────────────────────────

export interface CopyEntry { from: string; container: string; to: string; size?: number }
export interface DestBlob { size: number; status: string }

export const destKey = (container: string, name: string) => `${container}/${name}`

/** Which copy step a file belongs to. */
export function stepForEntry(e: CopyEntry, keysContainer: string): CopyStepKey {
  if (e.container === keysContainer) return 'keys'
  if (e.container.endsWith('-hls')) return 'pieces'
  if (/^_public\/(promo|trailer|thumbnail)[^/]*$/i.test(e.to)) return 'promo'
  if (/\.mp4$/i.test(e.to)) return 'pieces' // older packages: the lecture videos themselves
  return 'docs'
}

/**
 * Files already in place are skipped: present with the same size (or still copying), never a failed copy.
 * A file whose size is not known counts as in place when it exists at all.
 */
export function isInPlace(e: CopyEntry, d: DestBlob | undefined): boolean {
  if (!d) return false
  if (d.status === 'failed' || d.status === 'aborted') return false
  if (d.status === 'pending') return true
  return e.size === undefined || d.size === e.size
}

export function planCopies(entries: CopyEntry[], dest: Map<string, DestBlob>) {
  const todo: CopyEntry[] = []
  let present = 0
  let presentBytes = 0
  for (const e of entries) {
    if (isInPlace(e, dest.get(destKey(e.container, e.to)))) {
      present += 1
      presentBytes += e.size ?? 0
    } else todo.push(e)
  }
  return { todo, present, presentBytes }
}

/** Step 7: how many of the expected files have finished copying in Azure. */
export function checkCounts(entries: CopyEntry[], dest: Map<string, DestBlob>) {
  let success = 0
  let pending = 0
  let bytes = 0
  const missing: CopyEntry[] = []
  for (const e of entries) {
    const d = dest.get(destKey(e.container, e.to))
    if (d && d.status === 'pending') pending += 1
    else if (d && isInPlace(e, d)) {
      success += 1
      bytes += e.size ?? d.size ?? 0
    } else missing.push(e)
  }
  return { total: entries.length, success, pending, missing, bytes }
}

// ───────────────────────────── what the page shows ─────────────────────────────

/** Not enough measured yet to say how long is left: wait this long and this much work. */
export const ETA_MIN_SECONDS = 10
export const ETA_MIN_ITEMS = 5

export function estimate(s: JobStep, now: number): { pct: number | null; etaSec: number | null } {
  const pct = s.state === 'done' ? 100 : s.total > 0 ? Math.min(99, Math.floor((s.done / s.total) * 100)) : null
  if (s.state !== 'running' || !s.total || s.runStartedAt === undefined) return { pct, etaSec: null }
  const startDone = s.runStartDone ?? 0
  const worked = s.done - startDone
  const measuredMs = (s.progressAt ?? now) - s.runStartedAt
  const left = s.total - s.done
  if (left <= 0) return { pct, etaSec: null }
  // Enough data: some seconds of work AND some items (or 2% of what this run has to do, whichever is more)
  if (measuredMs < ETA_MIN_SECONDS * 1000 || worked < Math.max(ETA_MIN_ITEMS, Math.ceil((s.total - startDone) * 0.02))) return { pct, etaSec: null }
  const rate = worked / (measuredMs / 1000)
  const sinceProgress = Math.max(0, (now - (s.progressAt ?? now)) / 1000)
  return { pct, etaSec: Math.max(0, Math.round(left / rate - sinceProgress)) }
}

export function formatEta(sec: number | null): string {
  if (sec === null) return ''
  if (sec < 60) return 'less than a minute left'
  const min = Math.ceil(sec / 60)
  if (min < 60) return `about ${min} min left`
  const h = Math.floor(min / 60)
  const m = min % 60
  return `about ${h} h${m ? ` ${m} min` : ''} left`
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i += 1
  }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`
}

export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ${s % 60} s`
  return `${Math.floor(m / 60)} h ${m % 60} min`
}

export interface StepView extends Omit<JobStep, 'runStartedAt' | 'runStartDone' | 'progressAt'> { pct: number | null; etaSec: number | null; eta: string }
export interface JobView extends Omit<ImportJob, 'steps' | 'lockUntil' | 'lockId' | 'options' | 'source'> {
  steps: StepView[]
  /** a round is working on it right now */
  working: boolean
  elapsedMs: number
  bytesDone: number
  bytesTotal: number
  summary: string
  container: string
}

export function importSummary(job: Pick<ImportJob, 'result' | 'title'>): string {
  const r = job.result
  if (!r) return ''
  const parts = [`${r.lessons} lessons`, `${r.quizzes} quizzes`]
  if (r.coding) parts.push(`${r.coding} coding exercises`)
  parts.push(`${r.files} files`)
  return `Imported: ${parts.join(', ')}${r.protected ? '' : ' (older package: video is not encrypted)'} - now press Publish.`
}

/** What GET /api/admin/lms/import?id= returns: the job without its lock or the import options, plus per cent and time left. */
export function jobView(job: ImportJob, now: number): JobView {
  const { steps, lockUntil, lockId: _lockId, options: _options, source, ...rest } = job
  const views = steps.map(s => {
    const { runStartedAt: _a, runStartDone: _b, progressAt: _c, ...pub } = s
    const e = estimate(s, now)
    return { ...pub, ...e, eta: formatEta(e.etaSec) }
  })
  const copy = steps.filter(s => (COPY_STEPS as string[]).includes(s.key))
  return {
    ...rest,
    container: source.container,
    steps: views,
    working: !!lockUntil && lockUntil > now,
    elapsedMs: (job.finishedAt ?? now) - job.createdAt,
    bytesDone: copy.reduce((a, s) => a + (s.bytesDone ?? 0), 0),
    bytesTotal: copy.reduce((a, s) => a + (s.bytesTotal ?? 0), 0),
    summary: importSummary(job),
  }
}

/** A job id is ours only: letters, digits and dashes, so it can never name another blob. */
export const isJobId = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9-]{8,64}$/.test(id)
