import { BlobServiceClient, ContainerClient } from '@azure/storage-blob'
import crypto from 'crypto'
import { chatDay, isChatId, type Chat } from './chats'

// Storage layer for the public website GennoorBot.
//   site-index/meta.json    — chunks (url, title, text, hash) without vectors
//   site-index/vectors.bin  — one concatenated Float32Array (chunk order = meta order)
//   bot-usage/YYYY-MM-DD.json — daily request/token counters (budget breaker)
//   bot-cache/<sha1>.json   — 24h cached answers for repeated questions
//   bot-settings.json       — the controls on the GennoorCare page (./settings.ts)
//   bot-chats/YYYY-MM-DD/<id>.json — one chat: its turns, what the visitor wants, a one-line summary (./chats.ts)
//   bot-logs/YYYY-MM-DD.json — conversation log (rendered in CRM, AI-summarized weekly)
const CONTAINER = 'gennoorbot'
// Dimension of the active embedding model. nomic-embed-text-v2-moe = 768,
// bge-m3 = 1024. Changing it invalidates every stored vector, so the site
// index must be rebuilt from scratch after a change (POST /api/admin/site-index).
export const EMBED_DIM = Number(process.env.VECTOR_DIMENSIONS || 768)

export interface SiteChunk {
  id: string
  url: string
  title: string
  text: string
  hash: string
}

export interface SiteIndexMeta {
  chunks: SiteChunk[]
  pages: Record<string, string> // url -> content hash (delta detection)
  updatedAt: string
}

function getContainer(): ContainerClient {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  return BlobServiceClient.fromConnectionString(conn).getContainerClient(CONTAINER)
}

async function readJson<T>(name: string): Promise<T | null> {
  try {
    const buf = await getContainer().getBlockBlobClient(name).downloadToBuffer()
    return JSON.parse(buf.toString('utf-8')) as T
  } catch {
    return null
  }
}

async function writeBlob(name: string, body: Buffer | string, contentType: string) {
  const container = getContainer()
  await container.createIfNotExists()
  const data = Buffer.isBuffer(body) ? body : Buffer.from(body)
  await container.getBlockBlobClient(name).upload(data, data.length, { blobHTTPHeaders: { blobContentType: contentType } })
}

export const readBotJson = readJson
export const writeBotJson = (name: string, value: unknown) => writeBlob(name, JSON.stringify(value), 'application/json')

/* ---------- chats ---------- */

export const newChatId = () => `${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(12).toString('hex')}`

/** Null for an id that is not one of ours, so no name from outside ever becomes a path. */
export async function loadChat(id: unknown): Promise<Chat | null> {
  return isChatId(id) ? readJson<Chat>(`bot-chats/${chatDay(id)}/${id}.json`) : null
}

export async function saveChat(c: Chat): Promise<void> {
  if (!isChatId(c.id)) throw new Error('not a chat id')
  await writeBotJson(`bot-chats/${chatDay(c.id)}/${c.id}.json`, c)
}

/** The chats that began on these UTC days: the latest 500. */
export async function readChats(from: string, to: string): Promise<Chat[]> {
  const names: string[] = []
  const end = new Date(`${to}T00:00:00Z`).getTime()
  for (let t = new Date(`${from}T00:00:00Z`).getTime(), n = 0; t <= end && n < 92; t += 86_400_000, n++) {
    for await (const b of getContainer().listBlobsFlat({ prefix: `bot-chats/${new Date(t).toISOString().slice(0, 10)}/` })) names.push(b.name)
  }
  const last = names.slice(-500)
  const out: Chat[] = []
  for (let i = 0; i < last.length; i += 20) out.push(...(await Promise.all(last.slice(i, i + 20).map((n) => readJson<Chat>(n)))).filter((c): c is Chat => !!c))
  return out
}

/* ---------- index ---------- */

// The index is several megabytes and changes once a day: kept in memory for a few minutes, not read for each question
let metaCache: { at: number; meta: SiteIndexMeta } | null = null

export async function loadIndexMeta(fresh = false): Promise<SiteIndexMeta | null> {
  if (!fresh && metaCache && Date.now() - metaCache.at < 5 * 60_000) return metaCache.meta
  const meta = await readJson<SiteIndexMeta>('site-index/meta.json')
  if (meta) metaCache = { at: Date.now(), meta }
  return meta
}

export async function saveIndex(meta: SiteIndexMeta, vectors: Float32Array) {
  await writeBlob('site-index/meta.json', JSON.stringify(meta), 'application/json')
  await writeBlob('site-index/vectors.bin', Buffer.from(vectors.buffer, vectors.byteOffset, vectors.byteLength), 'application/octet-stream')
}

// Vectors cached in module memory — one blob read per server instance.
let vectorCache: { at: string; data: Float32Array } | null = null

export async function loadVectors(updatedAt: string): Promise<Float32Array | null> {
  if (vectorCache?.at === updatedAt) return vectorCache.data
  try {
    const buf = await getContainer().getBlockBlobClient('site-index/vectors.bin').downloadToBuffer()
    const data = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
    vectorCache = { at: updatedAt, data }
    return data
  } catch {
    return null
  }
}

export function topKScored(
  query: Float32Array,
  vectors: Float32Array,
  chunks: SiteChunk[],
  k: number
): Array<{ chunk: SiteChunk; score: number }> {
  const scored: Array<{ i: number; s: number }> = []
  for (let i = 0; i < chunks.length; i++) {
    let dot = 0
    const off = i * EMBED_DIM
    for (let d = 0; d < EMBED_DIM; d++) dot += query[d] * vectors[off + d]
    scored.push({ i, s: dot }) // embeddings are unit-normalized → dot = cosine
  }
  return scored
    .sort((a, b) => b.s - a.s)
    .slice(0, k)
    .map((x) => ({ chunk: chunks[x.i], score: x.s }))
}

export function topKChunks(query: Float32Array, vectors: Float32Array, chunks: SiteChunk[], k: number): SiteChunk[] {
  return topKScored(query, vectors, chunks, k).map((x) => x.chunk)
}

/* ---------- index job status (async indexing) ---------- */

export interface IndexStatus {
  state: 'running' | 'done' | 'error'
  startedAt: string
  finishedAt?: string
  progress?: string
  result?: {
    pages: number
    chunks: number
    changedPages: number
    embedded: number
    fetchErrors: number
    /** Chunks built from structured catalogue data (courses, POCs, cases…) */
    catalogueChunks?: number
    /** Course PDFs / brochures read out of blob storage */
    blobDocuments?: number
    blobSkipped?: number
    sources?: Record<string, number>
  }
  error?: string
}

export async function readIndexStatus(): Promise<IndexStatus | null> {
  return readJson<IndexStatus>('site-index/status.json')
}

export async function writeIndexStatus(status: IndexStatus) {
  await writeBlob('site-index/status.json', JSON.stringify(status), 'application/json')
}

/* ---------- daily usage / budget breaker ---------- */

/**
 * What a day cost, and what was kept from costing anything. `requests` are the questions the model answered.
 * Every field but the first two may be missing on an older day.
 */
export interface DayUsage { requests: number; tokens: number; saved?: number; fixed?: number; blocked?: number; limited?: number; offTopic?: number; mended?: number }
export type UsageBump = Partial<Omit<DayUsage, 'tokens'>>

export async function addUsage(tokens: number, bump: UsageBump = { requests: 1 }): Promise<DayUsage> {
  const name = `bot-usage/${new Date().toISOString().slice(0, 10)}.json`
  const container = getContainer()
  await container.createIfNotExists()
  const blob = container.getBlockBlobClient(name)
  for (let attempt = 0; attempt < 3; attempt++) {
    let usage: DayUsage = { requests: 0, tokens: 0 }
    let etag: string | undefined
    try {
      const dl = await blob.download()
      const chunks: Buffer[] = []
      for await (const c of dl.readableStreamBody as AsyncIterable<Buffer>) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
      usage = JSON.parse(Buffer.concat(chunks).toString())
      etag = dl.etag
    } catch { /* first request of the day */ }
    for (const k of Object.keys(bump) as Array<keyof UsageBump>) usage[k] = (usage[k] || 0) + (bump[k] || 0)
    usage.tokens += tokens
    try {
      const body = JSON.stringify(usage)
      await blob.upload(body, Buffer.byteLength(body), {
        blobHTTPHeaders: { blobContentType: 'application/json' },
        conditions: etag ? { ifMatch: etag } : { ifNoneMatch: '*' },
      })
      return usage
    } catch { /* etag race — retry */ }
  }
  return { requests: 0, tokens: 0 }
}

export async function getUsage(date: string): Promise<DayUsage> {
  return (await readJson<DayUsage>(`bot-usage/${date}.json`)) || { requests: 0, tokens: 0 }
}

/* ---------- answer cache ---------- */

/**
 * Normalised cache key for a question.
 *
 * This used to strip everything outside [a-z0-9 ], which was harmless while
 * the bot was English-only — but once it answered Arabic, Hindi and Chinese,
 * every non-Latin question normalised to the SAME empty string and therefore
 * the same cache entry. One visitor's answer was served to the next. Matching
 * on any Unicode letter or number keeps scripts distinct.
 */
function normalizeQuestion(q: string): string {
  return q
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// "v3" since 15 December 2026 (an answer is a checked decision now, not a text). "v2": an answer saved before 20 November 2026 was saved under looser rules (a visitor could shape what the
// next visitor was told: see isPlainQuestion in ./links.ts). The mark gives every question a new key, so none of
// those is read again. Change the mark whenever the rules for what may be saved are tightened.
export function questionKey(q: string, version = 1): string {
  return crypto.createHash('sha1').update(`v3.${version}\n` + normalizeQuestion(q)).digest('hex')
}

/**
 * Whether an opening question is distinctive enough to cache. "?", "hi" and
 * emoji-only messages carry no intent — caching them means replaying an
 * unrelated answer at whoever types one next.
 */
export function isCacheableQuestion(q: string): boolean {
  const norm = normalizeQuestion(q)
  return norm.length >= 12 && norm.split(' ').filter(Boolean).length >= 3
}

/** An answer kept for a day. The whole decision is kept, so the card and the quick replies come back with the words. */
export async function getCachedAnswer<T>(key: string): Promise<T | null> {
  const hit = await readJson<{ answer: T; at: string }>(`bot-cache/${key}.json`)
  if (!hit || Date.now() - new Date(hit.at).getTime() > 24 * 3600_000) return null
  return hit.answer
}

export async function setCachedAnswer(key: string, answer: unknown) {
  await writeBotJson(`bot-cache/${key}.json`, { answer, at: new Date().toISOString() })
}

/* ---------- conversation log ---------- */

export interface BotLogEntry {
  at: string
  sessionId: string
  q: string
  a: string
  links: string[]
  cached?: boolean
  leadCaptured?: boolean
}

export async function appendLog(entry: BotLogEntry) {
  const name = `bot-logs/${new Date().toISOString().slice(0, 10)}.json`
  const container = getContainer()
  await container.createIfNotExists()
  const blob = container.getBlockBlobClient(name)
  for (let attempt = 0; attempt < 3; attempt++) {
    let entries: BotLogEntry[] = []
    let etag: string | undefined
    try {
      const dl = await blob.download()
      const chunks: Buffer[] = []
      for await (const c of dl.readableStreamBody as AsyncIterable<Buffer>) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
      entries = JSON.parse(Buffer.concat(chunks).toString())
      etag = dl.etag
    } catch { /* first entry of the day */ }
    entries.push(entry)
    if (entries.length > 2000) entries = entries.slice(-2000)
    try {
      const body = JSON.stringify(entries)
      await blob.upload(body, Buffer.byteLength(body), {
        blobHTTPHeaders: { blobContentType: 'application/json' },
        conditions: etag ? { ifMatch: etag } : { ifNoneMatch: '*' },
      })
      return
    } catch { /* retry */ }
  }
}

export async function readLogs(days: number): Promise<BotLogEntry[]> {
  const out: BotLogEntry[] = []
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10)
    const entries = await readJson<BotLogEntry[]>(`bot-logs/${date}.json`)
    if (entries) out.push(...entries)
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}

// Logs for an explicit calendar range (inclusive YYYY-MM-DD dates) — powers
// the custom from→to filter in the CRM. Capped at 92 daily blobs per read.
export async function readLogsBetween(from: string, to: string): Promise<BotLogEntry[]> {
  const start = new Date(`${from}T00:00:00Z`).getTime()
  const end = new Date(`${to}T00:00:00Z`).getTime()
  if (isNaN(start) || isNaN(end) || end < start) return []
  const out: BotLogEntry[] = []
  for (let t = start, n = 0; t <= end && n < 92; t += 86_400_000, n++) {
    const date = new Date(t).toISOString().slice(0, 10)
    const entries = await readJson<BotLogEntry[]>(`bot-logs/${date}.json`)
    if (entries) out.push(...entries)
  }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
