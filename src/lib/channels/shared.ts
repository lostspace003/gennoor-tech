// What the Channels page (admin/channels) shares between YouTube and Instagram: the cache, and the gate on links and
// pictures that come back from Google and Meta.
//
// The cache: a reading is kept in memory and in the private store (crm-data/channels/<key>.json, the same blob store as
// the YouTube comments) for 6 hours, so opening the page costs no API units. "Refresh now" reads again, at most once a
// minute. When a reading fails and an older one is kept, the older one is shown with the error beside it.

import { readBlob, writeBlob } from '@/lib/social/studio'

/** How long a reading is kept before the page reads again by itself. */
export const CHANNELS_CACHE_MS = 6 * 3_600_000
/** "Refresh now" pressed twice within this time reads only once. */
const MIN_FORCED_GAP_MS = 60_000

export interface Cached<T> { value: T; at: string; fromCache: boolean; error?: string }

const memory = new Map<string, { value: unknown; at: string }>()
const running = new Map<string, Promise<Cached<unknown>>>()

const blobName = (key: string) => `channels/${key}.json`

async function fromStore<T>(key: string): Promise<{ value: T; at: string } | null> {
  const m = memory.get(key)
  if (m) return m as { value: T; at: string }
  try {
    const raw = await readBlob(blobName(key))
    if (!raw) return null
    const j = JSON.parse(raw.toString('utf-8'))
    if (!j || typeof j.at !== 'string' || !j.value) return null
    memory.set(key, j)
    return j
  } catch { return null } // no store on this machine, or a damaged file: read afresh
}

/** The kept reading when it is young enough, else a new one (`read`), kept for next time. */
export async function cachedReading<T>(key: string, force: boolean, read: () => Promise<T>): Promise<Cached<T>> {
  const kept = await fromStore<T>(key)
  const age = kept ? Date.now() - Date.parse(kept.at) : Infinity
  if (kept && (age < (force ? MIN_FORCED_GAP_MS : CHANNELS_CACHE_MS))) return { ...kept, fromCache: true }
  const busy = running.get(key)
  if (busy) return busy as Promise<Cached<T>>
  const job = (async (): Promise<Cached<T>> => {
    try {
      const value = await read()
      const entry = { value, at: new Date().toISOString() }
      memory.set(key, entry)
      await writeBlob(blobName(key), JSON.stringify(entry), 'application/json').catch(() => {})
      return { ...entry, fromCache: false }
    } catch (e) {
      const error = e instanceof Error ? e.message.slice(0, 200) : 'The reading failed.'
      if (kept) return { ...kept, fromCache: true, error }
      throw e
    } finally { running.delete(key) }
  })()
  running.set(key, job as Promise<Cached<unknown>>)
  return job
}

/**
 * A link or picture address that came back from Google or Meta, kept only when it is https and its host is one of
 * ours to expect (read with new URL(), judged by the host; docs/SECURITY.md). Anything else becomes ''.
 */
export function safeUrl(raw: unknown, hosts: readonly string[]): string {
  if (typeof raw !== 'string' || !raw || raw.length > 2000) return ''
  let u: URL
  try { u = new URL(raw) } catch { return '' }
  if (u.protocol !== 'https:' || u.username || u.password) return ''
  const h = u.hostname.toLowerCase()
  return hosts.some(x => h === x || h.endsWith(`.${x}`)) ? u.toString() : ''
}

/** A website a profile names (its own bio link): any https or http host, but nothing else (no javascript:, no data:). */
export function profileWebsite(raw: unknown): string {
  if (typeof raw !== 'string' || !raw || raw.length > 500) return ''
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.toString() : ''
  } catch { return '' }
}

/** A count that came back from an API: a whole number of 0 or more, or null when it was not sent. */
export function count(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}

/** Plain text of a given length at most, on one line where asked (a caption's start, a comment). */
export function clip(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f‪-‮⁦-⁩]/g, '').slice(0, max) : ''
}

/** YYYY-MM-DD of a day `back` days before today, in UTC (the day the APIs count in). */
export function dayBefore(back: number): string {
  return new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10)
}
