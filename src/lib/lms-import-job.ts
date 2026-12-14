import { randomUUID } from 'node:crypto'
import { BlobServiceClient, ContainerClient, RestError } from '@azure/storage-blob'
import { saveCatalogCourse } from '@/lib/lms'
import { blobSource, buildCourseFromContainer, parseSasUrl } from '@/lib/lms-import'
import { readStudioPackage } from '@/lib/lms-studio-package'
import { KEYS_CONTAINER } from '@/lib/lms-hls'
import { clearFinished, markFinished } from '@/lib/lms-copy-status'
import {
  COPY_STEPS, checkCounts, currentStep, destKey, failStep, finishStep, isJobId, newJob, planCopies, progressStep,
  resumeJob, startStep, stepForEntry, stepOf,
  type CopyEntry, type CopyStepKey, type DestBlob, type ImportJob,
} from '@/lib/lms-import-progress'

/**
 * The admin course import as a background job that survives a restart.
 *
 * POST /api/admin/lms/import       creates the job (nothing is copied yet) and returns its id at once.
 * POST /api/admin/lms/import/run   does ONE round of work (at most ROUND_MS) and saves where it got to.
 * GET  /api/admin/lms/import?id=   reads the job: steps, counts, bytes, time left.
 *
 * The admin page calls /run again and again until the job is done, so no request comes near App Service's
 * ~230 s front-end limit. Every round starts by looking at what is already in storage, so a round cut off by a
 * restart costs nothing: the next one skips the files that arrived. The job (and the list of files, once read)
 * is a JSON blob in the private container `lms-import-jobs`. The SAS URL is NOT stored: the page sends it with
 * every round (it keeps it in the tab's sessionStorage), as the one-request importer did.
 */

const JOBS_CONTAINER = 'lms-import-jobs'
/** One round stops starting new work after this long; the slowest single call after that is a listing. */
export const ROUND_MS = 90_000
/** A round holds the job this long at most; a round killed by a restart lets go by itself after this. */
const LOCK_MS = 150_000
/** Check rounds that find files missing (each starts their copies again) before the job stops and says so. */
const MAX_CHECK_ROUNDS = 6
const WORKERS = 16

const conn = () => {
  const c = process.env.LMS_STORAGE_CONNECTION_STRING || process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!c) throw new Error('LMS_STORAGE_CONNECTION_STRING is not configured on the server')
  return c
}

async function jobs(): Promise<ContainerClient> {
  const c = BlobServiceClient.fromConnectionString(conn()).getContainerClient(JOBS_CONTAINER)
  await c.createIfNotExists()
  return c
}

const jobBlob = (id: string) => `${id}.json`
const entriesBlob = (id: string) => `${id}.entries.json`

async function readJob(id: string): Promise<{ job: ImportJob; etag: string } | null> {
  if (!isJobId(id)) return null
  const b = (await jobs()).getBlobClient(jobBlob(id))
  try {
    const res = await b.download()
    const text = (await streamText(res.readableStreamBody)) || '{}'
    return { job: JSON.parse(text) as ImportJob, etag: res.etag || '' }
  } catch (e) {
    if (e instanceof RestError && e.statusCode === 404) return null
    throw e
  }
}

async function streamText(s: NodeJS.ReadableStream | undefined): Promise<string> {
  if (!s) return ''
  const chunks: Buffer[] = []
  for await (const c of s) chunks.push(typeof c === 'string' ? Buffer.from(c) : (c as Buffer))
  return Buffer.concat(chunks).toString('utf8')
}

/** Writes the job; with `etag`, only if nobody else wrote it since (returns the new etag, or null when someone did). */
async function writeJob(job: ImportJob, etag?: string): Promise<string | null> {
  const body = JSON.stringify(job)
  try {
    const res = await (await jobs()).getBlockBlobClient(jobBlob(job.id)).upload(body, Buffer.byteLength(body), {
      blobHTTPHeaders: { blobContentType: 'application/json' },
      conditions: etag ? { ifMatch: etag } : { ifNoneMatch: '*' },
    })
    return res.etag || ''
  } catch (e) {
    if (e instanceof RestError && (e.statusCode === 412 || e.statusCode === 409)) return null
    throw e
  }
}

export async function getJob(id: string) {
  return (await readJob(id))?.job ?? null
}

export async function createJob(sasUrl: string, options: ImportJob['options']): Promise<ImportJob> {
  const { container, account } = parseSasUrl(sasUrl)
  const job = newJob({ id: randomUUID(), source: { account, container }, options, now: Date.now() })
  if ((await writeJob(job)) === null) throw new Error('Could not start the import, press Import course again')
  return job
}

export type RoundResult = { job: ImportJob; busy?: boolean; waitMs?: number }

/**
 * One round of work. `resume` = the admin pressed "Continue import" (a failed step runs again).
 * Returns { busy: true } when another round holds the job: the page waits and asks again.
 */
export async function runRound(id: string, sasUrl: string, opts: { resume?: boolean; roundMs?: number } = {}): Promise<RoundResult> {
  const found = await readJob(id)
  if (!found) throw new Error('That import is not known any more. Paste the link and press Import course again.')
  let { job, etag } = found
  const { container, account } = parseSasUrl(sasUrl)
  if (container !== job.source.container || account !== job.source.account) {
    throw new Error(`This import reads the container "${job.source.container}". Paste the link of that container.`)
  }
  if (job.status === 'done') return { job }
  if (job.status === 'failed' && !opts.resume) return { job }
  const now = Date.now()
  if (job.lockUntil && job.lockUntil > now) return { job, busy: true, waitMs: 3000 }

  // Take the job for this round (only if nobody else took it since we read it)
  if (opts.resume) resumeJob(job, now)
  job.lockId = randomUUID()
  job.lockUntil = now + LOCK_MS
  const taken = await writeJob(job, etag)
  if (taken === null) return { job: (await getJob(id)) ?? job, busy: true, waitMs: 3000 }
  etag = taken

  // Saves are queued one behind the other; a save refused because someone else wrote the job ends the round
  let lost = false
  let saving: Promise<void> = Promise.resolve()
  const save = () => {
    saving = saving.then(async () => {
      if (lost) return
      job.updatedAt = Date.now()
      const next = await writeJob(job, etag)
      if (next === null) lost = true
      else etag = next
    })
    return saving
  }
  let lastSave = Date.now()
  const saveSoon = () => {
    if (Date.now() - lastSave < 2500) return
    lastSave = Date.now()
    void save()
  }

  const deadline = Date.now() + (opts.roundMs ?? ROUND_MS)
  const ctx: RoundCtx = { job, sasUrl, deadline, saveSoon, lost: () => lost, entries: null, pkgSaved: false, waitMs: 0 }
  try {
    while (job.status === 'running' && Date.now() < deadline && !lost) {
      const step = currentStep(job)
      if (!step) break
      startStep(job, step.key, Date.now())
      await save()
      const keepGoing = await runStep(ctx, step.key)
      if (!keepGoing) break
    }
  } catch (e: any) {
    const step = currentStep(job)
    const msg = e?.statusCode === 403 || e?.statusCode === 401
      ? 'The SAS URL was refused - it may have expired or lack read + list permission. Paste a fresh link and press Continue import.'
      : e?.message || 'The import stopped.'
    if (step) failStep(job, step.key, msg, Date.now())
  } finally {
    job.lockUntil = 0
    job.lockId = undefined
    await save().catch(() => {})
  }
  return { job, waitMs: ctx.waitMs }
}

interface RoundCtx {
  job: ImportJob
  sasUrl: string
  deadline: number
  saveSoon: () => void
  lost: () => boolean
  entries: CopyEntry[] | null
  pkgSaved: boolean
  /** the check step is waiting for Azure to finish copies: the page asks again after this long */
  waitMs: number
}

async function loadEntries(ctx: RoundCtx): Promise<CopyEntry[]> {
  if (ctx.entries) return ctx.entries
  const text = (await (await jobs()).getBlobClient(entriesBlob(ctx.job.id)).downloadToBuffer().catch(() => null))?.toString('utf8')
  if (!text) throw new Error('The list of files is missing. Press Continue import to read the package again.')
  ctx.entries = JSON.parse(text) as CopyEntry[]
  return ctx.entries
}

/** Read the package and save its course (steps 1 and 2 both need the package in hand). */
async function readPackage(ctx: RoundCtx, save: boolean) {
  const { job, sasUrl } = ctx
  const o = job.options
  const pkg = await readStudioPackage(sasUrl, o.slug)
  if (pkg) {
    if (o.vendor) pkg.course.vendor = o.vendor
    if (o.kind) pkg.course.kind = o.kind as typeof pkg.course.kind
    if (o.topics?.length) pkg.course.topics_tags = o.topics
    if (o.domains?.length) pkg.course.domains = o.domains
    if (save) await saveCatalogCourse(pkg.course, pkg.quizzes, pkg.coding)
    const s = pkg.course.stats
    return { format: 'studio' as const, slug: pkg.course.slug, title: pkg.course.title, entries: pkg.entries, result: { lessons: s.lectures, quizzes: s.quizzes, coding: s.coding ?? 0, files: pkg.entries.length, protected: true } }
  }
  const built = await buildCourseFromContainer(sasUrl, o.slug, { vendor: o.vendor, kind: o.kind, topics: o.topics, domains: o.domains })
  if (save) await saveCatalogCourse(built.course, built.quizzes)
  const slug = built.course.slug
  const entries: CopyEntry[] = [
    ...built.blobs.map(name => ({ from: name, container: slug, to: name })),
    ...built.renamed.map(r => ({ from: r.from, container: slug, to: r.to })),
  ]
  const s = built.course.stats
  return { format: 'classic' as const, slug, title: built.course.title, entries, result: { lessons: s.lectures, quizzes: s.quizzes, coding: 0, files: entries.length, protected: false } }
}

/** Runs (part of) one step. Returns false when the round should stop here (waiting for Azure, or out of time). */
async function runStep(ctx: RoundCtx, key: ImportJob['steps'][number]['key']): Promise<boolean> {
  const { job } = ctx
  if (key === 'read' || key === 'outline') {
    const read = await readPackage(ctx, true)
    // a new import may add files: the course list counts this course again until the check below passes
    await clearFinished(read.slug).catch(() => {})
    job.format = read.format
    job.slug = read.slug
    job.title = read.title
    job.result = read.result
    const body = JSON.stringify(read.entries)
    await (await jobs()).getBlockBlobClient(entriesBlob(job.id)).upload(body, Buffer.byteLength(body), { blobHTTPHeaders: { blobContentType: 'application/json' } })
    ctx.entries = read.entries
    const now = Date.now()
    for (const k of COPY_STEPS) {
      const mine = read.entries.filter(e => stepForEntry(e, KEYS_CONTAINER) === k)
      const sized = mine.every(e => e.size !== undefined)
      progressStep(job, k, { total: mine.length, ...(sized ? { bytesTotal: mine.reduce((a, e) => a + (e.size ?? 0), 0) } : {}) }, now)
    }
    progressStep(job, 'check', { total: read.entries.length }, now)
    finishStep(job, 'read', now, `${read.title}: ${read.entries.length} files${read.format === 'classic' ? ' (older package, plain video)' : ''}`)
    startStep(job, 'outline', now)
    const r = read.result
    finishStep(job, 'outline', Date.now(), `${r.lessons} lessons, ${r.quizzes} quizzes${r.coding ? `, ${r.coding} coding exercises` : ''} - saved as a draft`)
    return true
  }
  if (key === 'check') return runCheck(ctx)
  return runCopy(ctx, key as CopyStepKey)
}

async function listDest(entries: CopyEntry[]): Promise<Map<string, DestBlob>> {
  const svc = BlobServiceClient.fromConnectionString(conn())
  const dest = new Map<string, DestBlob>()
  const byContainer = new Map<string, string | undefined>()
  for (const e of entries) {
    // the keys container is shared by every course: read only this course's folder
    const prefix = e.container === KEYS_CONTAINER ? e.to.split('/')[0] + '/' : undefined
    byContainer.set(e.container, prefix)
  }
  await Promise.all([...byContainer].map(async ([name, prefix]) => {
    const c = svc.getContainerClient(name)
    await c.createIfNotExists()
    for await (const b of c.listBlobsFlat({ includeCopy: true, prefix })) {
      dest.set(destKey(name, b.name), { size: b.properties.contentLength ?? -1, status: b.properties.copyStatus || 'success' })
    }
  }))
  return dest
}

/** Start copies with WORKERS at a time until the list is empty or the round's time is up. */
async function startCopies(ctx: RoundCtx, todo: CopyEntry[], onOne: (e: CopyEntry, ok: boolean) => void) {
  const svc = BlobServiceClient.fromConnectionString(conn())
  const { url } = parseSasUrl(ctx.sasUrl)
  const queue = [...todo].reverse()
  let refused: unknown = null
  const worker = async () => {
    while (Date.now() < ctx.deadline && !ctx.lost() && !refused) {
      const e = queue.pop()
      if (!e) return
      try {
        await svc.getContainerClient(e.container).getBlobClient(e.to).beginCopyFromURL(blobSource(url, e.from))
        onOne(e, true)
      } catch (err: any) {
        // A refused SAS stops the whole round with a plain message; any other failure is retried later
        if (err?.statusCode === 403 && /CannotVerifyCopySource|AuthenticationFailed|AuthorizationFailure/i.test(String(err?.code || err?.message))) refused = err
        onOne(e, false)
      }
      ctx.saveSoon()
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, worker))
  if (refused) throw Object.assign(new Error('refused'), { statusCode: 403 })
  return queue.length
}

async function runCopy(ctx: RoundCtx, key: CopyStepKey): Promise<boolean> {
  const { job } = ctx
  const step = stepOf(job, key)
  const mine = (await loadEntries(ctx)).filter(e => stepForEntry(e, KEYS_CONTAINER) === key)
  if (!mine.length) {
    finishStep(job, key, Date.now(), key === 'keys' && job.format === 'classic' ? 'None: older package, video not encrypted' : 'None in this package')
    return true
  }
  const { todo, present, presentBytes } = planCopies(mine, await listDest(mine))
  const first = step.skipped === undefined
  progressStep(job, key, {
    done: present,
    failed: 0,
    ...(first ? { skipped: present } : {}),
    ...(step.bytesTotal !== undefined ? { bytesDone: presentBytes } : {}),
  }, Date.now())
  if (first) {
    // the time estimate measures only the files this run copies, not the ones found in place
    step.runStartDone = present
    step.runStartedAt = Date.now()
  }
  let failed = 0
  const left = await startCopies(ctx, todo, (e, ok) => {
    if (ok) progressStep(job, key, { done: step.done + 1, ...(step.bytesTotal !== undefined ? { bytesDone: (step.bytesDone ?? 0) + (e.size ?? 0) } : {}) }, Date.now())
    else progressStep(job, key, { failed: (failed += 1) }, Date.now())
  })
  if (left > 0 || ctx.lost()) return false // out of time: the next round carries on
  if (failed > 0) {
    failStep(job, key, `${failed} of ${mine.length} files could not be copied. Press Continue import to try them again.`, Date.now())
    return false
  }
  const skippedNote = step.skipped ? `${step.skipped} were already there` : ''
  finishStep(job, key, Date.now(), skippedNote)
  return true
}

async function runCheck(ctx: RoundCtx): Promise<boolean> {
  const { job } = ctx
  const entries = await loadEntries(ctx)
  const c = checkCounts(entries, await listDest(entries))
  const step = stepOf(job, 'check')
  const firstLook = step.done === 0 && !step.runStartDone
  progressStep(job, 'check', { done: c.success, total: c.total, failed: c.missing.length, bytesDone: c.bytes }, Date.now())
  if (firstLook) {
    // the time estimate measures the copies Azure finishes from now on, not the ones already finished
    step.runStartDone = c.success
    step.runStartedAt = Date.now()
  }
  if (c.success === c.total) {
    finishStep(job, 'check', Date.now(), `All ${c.total} files are in storage`)
    // the course list uses this and never counts the course's files again
    await markFinished(job.slug, c.total).catch(() => {})
    return false
  }
  if (c.missing.length) {
    job.checkRounds = (job.checkRounds ?? 0) + 1
    if (job.checkRounds > MAX_CHECK_ROUNDS) {
      failStep(job, 'check', `${c.missing.length} files did not arrive (first: ${c.missing[0].to}). Press Continue import to copy them again.`, Date.now())
      return false
    }
    // copy the missing ones again; the next check sees them
    await startCopies(ctx, c.missing, () => {})
  }
  progressStep(job, 'check', { note: `Azure is finishing ${c.pending + c.missing.length} copies` }, Date.now())
  // each check lists every file of the course: not more often than every 10 s (a listing is heavy work for the one instance)
  ctx.waitMs = 10_000
  return false
}
