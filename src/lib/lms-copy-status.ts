import { BlobServiceClient, RestError } from '@azure/storage-blob'
import type { LmsCourse } from '@/lib/lms'
import { copyStatus } from '@/lib/lms-import'
import { studioCopyStatus } from '@/lib/lms-studio-package'

/**
 * How many of a course's files are in storage, without stalling the site.
 *
 * Until 14 December 2026 the admin course list counted every file of every course on every load (tens of
 * thousands of blobs listed and XML-parsed on the one Basic instance): a load took > 40 s and blocked the event
 * loop, so even /api/auth/session took 10-42 s. Now:
 *   - a course whose copy has finished is counted once and remembered (`copy-status.json` in `lms-import-jobs`);
 *     an import job that ends with its check passed writes it too;
 *   - the list returns at once with the remembered counts; a course still copying is counted on demand, one
 *     course per request (GET /api/admin/lms/courses/copy?slug=), at most once per 30 s.
 */

export interface CopyCounts { total: number; success: number; pending: number; failed: number; missing: number }
export interface FinishedCopy { total: number; at: number }

const CONTAINER = 'lms-import-jobs'
const BLOB = 'copy-status.json'
export const COUNT_CACHE_MS = 30_000

/** A copy is finished when every expected file is in place and nothing is still copying or failed. */
export function isFinished(c: CopyCounts | null | undefined): c is CopyCounts {
  return !!c && c.total > 0 && c.success === c.total && c.pending === 0 && c.failed === 0 && c.missing === 0
}

export const finishedCounts = (f: FinishedCopy): CopyCounts => ({ total: f.total, success: f.total, pending: 0, failed: 0, missing: 0 })

/** A small time-limited memo per key (one count per course per 30 s, and one count at a time for the same course). */
export function makeCountCache<T>(ttlMs: number, now: () => number = Date.now) {
  const hits = new Map<string, { at: number; value: Promise<T> }>()
  return {
    get(key: string, make: () => Promise<T>): Promise<T> {
      const hit = hits.get(key)
      if (hit && now() - hit.at < ttlMs) return hit.value
      const value = make()
      hits.set(key, { at: now(), value })
      value.catch(() => hits.delete(key)) // a failed count is not remembered
      return value
    },
    drop(key: string) { hits.delete(key) },
  }
}

const conn = () => process.env.LMS_STORAGE_CONNECTION_STRING || process.env.AZURE_STORAGE_CONNECTION_STRING || ''

async function blob() {
  const c = BlobServiceClient.fromConnectionString(conn()).getContainerClient(CONTAINER)
  await c.createIfNotExists()
  return c.getBlockBlobClient(BLOB)
}

let memo: { at: number; value: Record<string, FinishedCopy> } | null = null

export async function readFinished(): Promise<Record<string, FinishedCopy>> {
  if (memo && Date.now() - memo.at < 10_000) return memo.value
  if (!conn()) return {}
  try {
    const value = JSON.parse((await (await blob()).downloadToBuffer()).toString('utf8') || '{}')
    memo = { at: Date.now(), value }
    return value
  } catch (e) {
    if (e instanceof RestError && e.statusCode === 404) {
      memo = { at: Date.now(), value: {} }
      return {}
    }
    throw e
  }
}

async function change(edit: (m: Record<string, FinishedCopy>) => void) {
  if (!conn()) return
  for (let i = 0; i < 3; i++) {
    const b = await blob()
    let m: Record<string, FinishedCopy> = {}
    let etag: string | undefined
    try {
      const props = await b.getProperties()
      etag = props.etag
      m = JSON.parse((await b.downloadToBuffer()).toString('utf8') || '{}')
    } catch (e) {
      if (!(e instanceof RestError && e.statusCode === 404)) throw e
    }
    edit(m)
    const body = JSON.stringify(m)
    try {
      await b.upload(body, Buffer.byteLength(body), { blobHTTPHeaders: { blobContentType: 'application/json' }, conditions: etag ? { ifMatch: etag } : { ifNoneMatch: '*' } })
      memo = { at: Date.now(), value: m }
      return
    } catch (e) {
      if (!(e instanceof RestError && (e.statusCode === 412 || e.statusCode === 409))) throw e
    }
  }
}

export const markFinished = (slug: string, total: number) => change(m => { m[slug] = { total, at: Date.now() } })
/** A new import of the course may add files: count it again. */
export const clearFinished = (slug: string) => { cache.drop(slug); return change(m => { delete m[slug] }) }

const cache = makeCountCache<CopyCounts>(COUNT_CACHE_MS)

function expectedBlobs(c: LmsCourse): string[] {
  const out = new Set<string>()
  for (const s of c.sections) {
    for (const i of s.items) {
      if (i.type !== 'lecture') continue
      if (i.video) out.add(i.video)
      if (i.caption) out.add(i.caption)
      i.resources.forEach(r => out.add(r.blob))
    }
  }
  return [...out]
}

/** Counts one course (cached 30 s); a finished copy is remembered so it is never counted again. */
export async function countCourseCopy(c: LmsCourse & { packageFiles?: number }): Promise<CopyCounts> {
  const done = (await readFinished().catch(() => ({} as Record<string, FinishedCopy>)))[c.slug]
  if (done) return finishedCounts(done)
  return cache.get(c.slug, async () => {
    const counts = c.protected && c.packageFiles ? await studioCopyStatus(conn(), c) : await copyStatus(conn(), c.slug, expectedBlobs(c))
    if (isFinished(counts)) await markFinished(c.slug, counts.total).catch(() => {})
    return counts
  })
}
