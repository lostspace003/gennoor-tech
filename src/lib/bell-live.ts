/** The live side of the bell (./bell.ts): reads the courses, the discussions and the notes; keeps what each learner has seen. */
import { TableClient } from '@azure/data-tables'
import { createHash } from 'crypto'
import { getEnrollments, listLmsCourses } from '@/lib/lms'
import { listAllPostsForAdmin } from '@/lib/lms-community'
import { loadUpdates } from '@/lib/course-updates-live'
import { bellItems, firstState, noticeCourses, seenUntil, type BellItem, type BellState } from '@/lib/bell'

const PK = 'bell'
let made = false
async function table(): Promise<TableClient> {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  const c = TableClient.fromConnectionString(conn, 'LmsBell')
  if (!made) { try { await c.createTable() } catch (e) { if ((e as { statusCode?: number })?.statusCode !== 409) throw e } made = true }
  return c
}
const keyOf = (email: string) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex')

async function read(email: string): Promise<BellState | null> {
  try {
    const e = await (await table()).getEntity(PK, keyOf(email))
    return { seenAt: String(e.seenAt || ''), courses: JSON.parse(String(e.courses || '{}')) }
  } catch (e) { if ((e as { statusCode?: number })?.statusCode === 404) return null; throw e }
}
const write = async (email: string, s: BellState) => { await (await table()).upsertEntity({ partitionKey: PK, rowKey: keyOf(email), seenAt: s.seenAt, courses: JSON.stringify(s.courses) }, 'Replace') }

// The same for everybody, so it is read once a minute at most, however many learners have the Studio open
let shared: { until: number; data: Promise<[Awaited<ReturnType<typeof listAllPostsForAdmin>>, Awaited<ReturnType<typeof loadUpdates>>]> } | null = null
function everything() {
  if (!shared || shared.until < Date.now()) {
    const data = Promise.all([listAllPostsForAdmin(), loadUpdates()])
    const mine = { until: Date.now() + 60_000, data }
    shared = mine
    data.catch(() => { if (shared === mine) shared = null })
  }
  return shared.data
}

async function stateOf(email: string, slugs: string[], now: Date): Promise<BellState> {
  const known = await read(email)
  const n = known ? noticeCourses(known, slugs, now) : { state: firstState(slugs, now), changed: true }
  if (n.changed) await write(email, n.state)
  return n.state
}

export async function bellFor(email: string, now = new Date()): Promise<{ items: BellItem[]; unread: number; at: string }> {
  const [courses, enrolled, [posts, notes]] = await Promise.all([listLmsCourses(), getEnrollments(email), everything()])
  const state = await stateOf(email, courses.map(c => c.slug), now)
  const r = bellItems({
    me: email, state, now, courses, enrolled: Object.keys(enrolled), posts,
    updates: notes.updates.filter(u => u.status !== 'draft').map(u => ({ id: u.id, slug: u.slug, note: u.note, at: u.approvedAt || u.createdAt })),
  })
  return { ...r, at: now.toISOString() }
}

export async function bellSeen(email: string, until: unknown, now = new Date()): Promise<void> {
  const state = await stateOf(email, (await listLmsCourses()).map(c => c.slug), now)
  await write(email, { ...state, seenAt: seenUntil(until, state, now) })
}
