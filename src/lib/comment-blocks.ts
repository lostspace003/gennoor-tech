/**
 * Who may no longer write on our own site (the community, course discussions, course reviews, the exam questions'
 * comments), because of the fixed word rule in ./comment-rules.ts. Only a signed-in learner is ever blocked: an address
 * typed into an open form proves nothing, and blocking it would let a stranger silence somebody else. Their courses are
 * not touched. A person in the admin centre (Community, Blocked) can let them write again.
 */
import { TableClient } from '@azure/data-tables'
import { createHash } from 'crypto'
import { isStaffOrTest } from '@/lib/audience'
import { BLOCKED, REFUSED, verdictFor } from '@/lib/comment-rules'

const TABLE = 'CommentBlocks', PK = 'learner'
let made = false
async function table(): Promise<TableClient> {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  const c = TableClient.fromConnectionString(conn, TABLE)
  if (!made) { try { await c.createTable() } catch (e) { if ((e as { statusCode?: number })?.statusCode !== 409) throw e } made = true }
  return c
}
const norm = (email: string) => email.trim().toLowerCase()
export const blockKey = (email: string) => createHash('sha256').update(norm(email)).digest('hex')

export interface WriterRecord { key: string; email: string; name: string; refused: number; blocked: boolean; reason: string; words: string; place: string; at: string }

async function recordOf(email: string): Promise<WriterRecord | null> {
  try {
    const e = await (await table()).getEntity(PK, blockKey(email))
    return { key: String(e.rowKey), email: String(e.email || ''), name: String(e.name || ''), refused: Number(e.refused) || 0, blocked: e.blocked === true, reason: String(e.reason || ''), words: String(e.words || ''), place: String(e.place || ''), at: String(e.at || '') }
  } catch (e) { if ((e as { statusCode?: number })?.statusCode === 404) return null; throw e }
}

/**
 * Called before anything a signed-in learner wrote is saved. Null: it may be saved. Otherwise the words to show them,
 * and nothing is saved. When the record cannot be read the word rule still holds.
 */
export async function refuseWriting(w: { email: string; name?: string; text: string; place: string }): Promise<string | null> {
  if (isStaffOrTest(w.email)) return null
  let before: WriterRecord | null = null
  try { before = await recordOf(w.email) } catch (e) { console.error('comment blocks: read failed', e) }
  if (before?.blocked) return BLOCKED
  const v = verdictFor(w.text, before?.refused || 0)
  if (!v) return null
  try {
    await (await table()).upsertEntity({
      partitionKey: PK, rowKey: blockKey(w.email), email: norm(w.email), name: String(w.name || '').slice(0, 100), refused: (before?.refused || 0) + 1,
      blocked: v.block, reason: v.reason, words: w.text.slice(0, 500), place: w.place.slice(0, 80), at: new Date().toISOString(),
    }, 'Replace')
  } catch (e) { console.error('comment blocks: save failed', e) }
  return v.block ? BLOCKED : REFUSED
}

/** For the admin centre: everyone the rule refused, the blocked ones first. */
export async function listRefused(): Promise<WriterRecord[]> {
  const out: WriterRecord[] = []
  for await (const e of (await table()).listEntities({ queryOptions: { filter: `PartitionKey eq '${PK}'` } })) {
    out.push({ key: String(e.rowKey), email: String(e.email || ''), name: String(e.name || ''), refused: Number(e.refused) || 0, blocked: e.blocked === true, reason: String(e.reason || ''), words: String(e.words || ''), place: String(e.place || ''), at: String(e.at || '') })
  }
  return out.sort((a, b) => Number(b.blocked) - Number(a.blocked) || b.at.localeCompare(a.at))
}

/** A person lets somebody write again: the count starts over. */
export async function allowAgain(key: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(key)) return false
  await (await table()).updateEntity({ partitionKey: PK, rowKey: key, blocked: false, refused: 0 }, 'Merge')
  return true
}
