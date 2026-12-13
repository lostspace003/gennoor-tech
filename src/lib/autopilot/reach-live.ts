/**
 * Where the results of lib/autopilot/reach.ts are kept: the last reading (read again at most once an hour, so the
 * page opens quickly and LinkedIn is not asked on every visit) and the followers and students day by day.
 * Only reads LinkedIn and Udemy; nothing is posted.
 */
import { getLinkedInState } from '@/lib/linkedin'
import { readBlob, writeBlob } from '@/lib/social/studio'
import { udemyUrl } from './discover'
import { addToHistory, readReach, type Reach, type ReachHistory } from './reach'

const LAST = 'autopilot/reach.json'
const HISTORY = 'autopilot/reach-history.json'
const HOUR = 3_600_000

const readJson = async <T,>(name: string, fallback: T): Promise<T> => { try { const b = await readBlob(name); return b ? JSON.parse(b.toString('utf-8')) as T : fallback } catch { return fallback } }
const live = (token?: string, until?: string) => (token && until && new Date(until) > new Date() ? token : undefined)
const today = () => new Date().toISOString().slice(0, 10)

async function readNow(pageUrns: string[], profileUrns: string[]): Promise<Reach> {
  const s = await getLinkedInState().catch(() => ({} as Awaited<ReturnType<typeof getLinkedInState>>))
  const r = await readReach({
    orgToken: live(s.orgAccessToken, s.orgExpiresAt), orgUrn: s.orgUrn, memberToken: live(s.accessToken, s.expiresAt), memberScope: s.scope,
    udemyToken: process.env.UDEMY_INSTRUCTOR_TOKEN, pageUrns, profileUrns, udemyUrl,
  })
  // What could not be read goes to the log, not on the page.
  for (const u of r.unavailable) console.warn(`[reach] not read: ${u.what}. ${u.why}`)
  const h = addToHistory(await readJson<ReachHistory>(HISTORY, { days: {} }), today(), r)
  await writeBlob(HISTORY, JSON.stringify(h), 'application/json').catch(() => {})
  return r
}

/** The figures for these posts: the last reading when it is under an hour old and covers them, else a fresh one. */
export async function loadReach(pageUrns: string[], profileUrns: string[], fresh = false): Promise<{ reach: Reach; history: ReachHistory }> {
  const last = await readJson<(Reach & { asked?: string[] }) | null>(LAST, null)
  const asked = [...pageUrns, ...profileUrns].sort()
  const covered = !!last && asked.every(u => last.asked?.includes(u))
  let reach: Reach = last as Reach
  if (fresh || !last || !covered || Date.now() - Date.parse(last.readAt) > HOUR) {
    reach = await readNow(pageUrns, profileUrns)
    await writeBlob(LAST, JSON.stringify({ ...reach, asked }), 'application/json').catch(() => {})
  }
  return { reach, history: await readJson<ReachHistory>(HISTORY, { days: {} }) }
}

/** Once a day, from the heartbeat: the page's followers and the Udemy students, so the line over time has no gaps. */
let triedOn = ''
export async function snapshotReachDaily(): Promise<string[]> {
  if (triedOn === today()) return ['already read today']
  triedOn = today()
  const h = await readJson<ReachHistory>(HISTORY, { days: {} })
  if (h.days[today()]) return ['already read today']
  const r = await readNow([], [])
  return [`page followers ${r.pageFollowers ?? 'unavailable'}`, `udemy courses ${r.udemy?.length ?? 'unavailable'}`]
}
