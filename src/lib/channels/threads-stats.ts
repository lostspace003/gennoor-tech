// The Threads account @studybro.genai in figures, for the admin page Channels (admin/channels, the Threads tab).
// Read with the Threads API (graph.threads.net v1.0) with the account's long-lived token: THREADS_ACCESS_TOKEN and
// THREADS_USER_ID (App Service settings, never in the code or the logs). The token goes in the Authorization header,
// never in an address, so it cannot end up in a log line.
// Kept 6 hours (lib/channels/shared.ts): one reading is about 3 calls, plus one per post for its insights and one per
// newest post for its replies (about 40 calls).

import { cachedReading, clip, count, dayBefore, safeUrl, type Cached } from './shared'

const GRAPH = 'https://graph.threads.net/v1.0'
/** Where Threads' pictures come from; any other address is dropped. */
const TH_IMG = ['cdninstagram.com', 'fbcdn.net'] as const
const TH_LINK = ['threads.net', 'threads.com'] as const
const NUM_ID = /^\d{5,30}$/
/** Our own account: its replies are ours, not ones waiting for an answer. */
const OWN_USERNAME = 'studybro.genai'

export const threadsConfigured = () => !!(process.env.THREADS_ACCESS_TOKEN && NUM_ID.test(process.env.THREADS_USER_ID || ''))

/** A Threads API error, with Meta's own code (10 and 200 = a permission is missing, 190 = the token no longer works). */
class ThreadsError extends Error {
  constructor(message: string, public code: number) { super(message) }
}
const isPermission = (e: unknown) => e instanceof ThreadsError && (e.code === 10 || (e.code >= 200 && e.code < 300))
const isTokenDead = (e: unknown) => e instanceof ThreadsError && e.code === 190

async function threads(path: string, params: Record<string, string> = {}): Promise<any> {
  const url = new URL(`${GRAPH}/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.THREADS_ACCESS_TOKEN}` }, cache: 'no-store' })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j?.error) {
    const code = Number(j?.error?.code) || res.status
    // Meta's message names the problem, never the token; cut short all the same.
    throw new ThreadsError(`Threads answered ${res.status}: ${clip(j?.error?.message, 160) || 'error'}`, code)
  }
  return j
}

export interface ThPost {
  id: string
  text: string
  at: string
  /** TEXT_POST, IMAGE, VIDEO, CAROUSEL_ALBUM, AUDIO, REPOST_FACADE. */
  type: string
  link: string
  /** Null where Threads gave no figure for the post. */
  views: number | null
  likes: number | null
  replies: number | null
  reposts: number | null
  quotes: number | null
}

export interface ThReply { id: string; postId: string; postText: string; postLink: string; user: string; text: string; at: string; link: string }

export interface ThInsights28 {
  from: string
  to: string
  views: number | null
  likes: number | null
  replies: number | null
  reposts: number | null
  quotes: number | null
  /** Views per day, oldest first. */
  daily: { day: string; views: number }[]
}

export interface ThChannelStats {
  profile: { id: string; username: string; name: string; bio: string; picture: string; followers: number | null }
  insights: ThInsights28 | null
  insightsNote?: string
  posts: ThPost[]
  /** Replies from other people on the newest posts, newest first. */
  replies: ThReply[]
  notes: string[]
}

const PERMISSION_NOTE = 'Views, likes, replies, reposts, quotes and followers need the permission threads_manage_insights on the Threads token. Make a new long-lived token in the Meta app with it added and put it in THREADS_ACCESS_TOKEN.'

/** One metric of an insights answer: its total_value, or its daily values added up. */
function metricValue(d: any): number | null {
  if (!d) return null
  if (d.total_value) return count(d.total_value.value)
  const values = Array.isArray(d.values) ? d.values : []
  if (!values.length) return null
  return values.reduce((n: number, v: any) => n + (count(v?.value) ?? 0), 0)
}
const byName = (j: any) => new Map<string, any>((Array.isArray(j?.data) ? j.data : []).map((d: any) => [String(d?.name), d]))

/** The day a daily value counts for: Threads gives the end of the day ("2026-12-02T08:00:00+0000"), so one moment before it. */
function dayOf(endTime: unknown): string {
  const s = clip(endTime, 40).replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
  const t = Date.parse(s)
  return Number.isFinite(t) ? new Date(t - 1).toISOString().slice(0, 10) : ''
}

/** The account's last 28 days, and its followers (asked on their own: followers_count takes no period). */
async function readInsights(user: string): Promise<{ insights: ThInsights28 | null; followers: number | null; permission: boolean; error?: unknown }> {
  const since = String(Math.floor(Date.parse(`${dayBefore(28)}T00:00:00Z`) / 1000))
  const until = String(Math.floor(Date.parse(`${dayBefore(0)}T00:00:00Z`) / 1000))
  const [period, fol] = await Promise.allSettled([
    threads(`${user}/threads_insights`, { metric: 'views,likes,replies,reposts,quotes', since, until }),
    threads(`${user}/threads_insights`, { metric: 'followers_count' }),
  ])
  for (const r of [period, fol]) if (r.status === 'rejected' && isTokenDead(r.reason)) throw r.reason
  const followers = fol.status === 'fulfilled' ? metricValue(byName(fol.value).get('followers_count')) : null
  if (period.status === 'rejected') {
    return { insights: null, followers, permission: isPermission(period.reason), error: period.reason }
  }
  const m = byName(period.value)
  const viewsRaw = m.get('views')
  const daily = (Array.isArray(viewsRaw?.values) ? viewsRaw.values : [])
    .map((v: any) => ({ day: dayOf(v?.end_time), views: count(v?.value) ?? 0 }))
    .filter((d: { day: string }) => d.day)
    .sort((a: { day: string }, b: { day: string }) => a.day.localeCompare(b.day))
  return {
    insights: {
      from: dayBefore(28), to: dayBefore(1),
      views: metricValue(viewsRaw), likes: metricValue(m.get('likes')), replies: metricValue(m.get('replies')),
      reposts: metricValue(m.get('reposts')), quotes: metricValue(m.get('quotes')), daily,
    },
    followers,
    permission: false,
  }
}

async function postInsights(id: string): Promise<Partial<ThPost>> {
  const m = byName(await threads(`${id}/insights`, { metric: 'views,likes,replies,reposts,quotes' }))
  return {
    views: metricValue(m.get('views')), likes: metricValue(m.get('likes')), replies: metricValue(m.get('replies')),
    reposts: metricValue(m.get('reposts')), quotes: metricValue(m.get('quotes')),
  }
}

async function readThreads(): Promise<ThChannelStats> {
  const user = process.env.THREADS_USER_ID!
  const notes: string[] = []

  const p = await threads('me', { fields: 'id,username,name,threads_profile_picture_url,threads_biography' })
  const username = clip(p?.username, 60)
  const own = (username || OWN_USERNAME).toLowerCase()

  // Posts, newest first (at most 25)
  const j = await threads(`${user}/threads`, { fields: 'id,text,media_type,permalink,timestamp', limit: '25' })
  const posts: ThPost[] = (Array.isArray(j?.data) ? j.data : []).filter((m: any) => NUM_ID.test(String(m?.id || ''))).map((m: any) => ({
    id: String(m.id), text: clip(m.text, 500).replace(/\s+/g, ' ').trim(), at: clip(m.timestamp, 30), type: clip(m.media_type, 30),
    link: safeUrl(m.permalink, TH_LINK), views: null, likes: null, replies: null, reposts: null, quotes: null,
  }))

  const { insights, followers, permission, error } = await readInsights(user)
  let insightsNote: string | undefined = permission ? PERMISSION_NOTE
    : error ? `The last 28 days could not be read: ${error instanceof Error ? error.message : 'error'}` : undefined

  // Each post's figures, all at once; a post that fails keeps – in its row
  if (posts.length) {
    const res = await Promise.allSettled(posts.map(m => postInsights(m.id)))
    res.forEach((r, k) => { if (r.status === 'fulfilled') Object.assign(posts[k], r.value) })
    const refused = res.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (refused.some(r => isTokenDead(r.reason))) throw refused.find(r => isTokenDead(r.reason))!.reason
    if (refused.length && refused.every(r => isPermission(r.reason))) insightsNote = insightsNote || PERMISSION_NOTE
    else if (refused.length) notes.push(`The figures of ${refused.length} post${refused.length === 1 ? '' : 's'} could not be read.`)
  }

  // Replies from other people on the 10 newest posts (read only)
  const replies: ThReply[] = []
  const newest = posts.slice(0, 10)
  const got = await Promise.allSettled(newest.map(m => threads(`${m.id}/replies`, { fields: 'id,text,username,timestamp,permalink' })))
  got.forEach((r, k) => {
    const m = newest[k]
    if (r.status === 'rejected') {
      if (isTokenDead(r.reason)) return
      notes.push(isPermission(r.reason) ? 'Replies need the permission threads_read_replies on the Threads token.' : 'The replies of one post could not be read.')
      return
    }
    for (const c of (Array.isArray(r.value?.data) ? r.value.data : [])) {
      if (!NUM_ID.test(String(c?.id || ''))) continue
      const from = clip(c.username, 60)
      if (from.toLowerCase() === own || from.toLowerCase() === OWN_USERNAME) continue
      replies.push({
        id: String(c.id), postId: m.id, postText: m.text.slice(0, 80), postLink: m.link,
        user: from, text: clip(c.text, 1000), at: clip(c.timestamp, 30), link: safeUrl(c.permalink, TH_LINK),
      })
    }
  })
  const dead = got.find(r => r.status === 'rejected' && isTokenDead(r.reason)) as PromiseRejectedResult | undefined
  if (dead) throw dead.reason
  replies.sort((a, b) => b.at.localeCompare(a.at))

  return {
    profile: {
      id: clip(p?.id, 40), username, name: clip(p?.name, 120), bio: clip(p?.threads_biography, 600),
      picture: safeUrl(p?.threads_profile_picture_url, TH_IMG), followers,
    },
    insights, insightsNote, posts, replies: replies.slice(0, 100), notes: [...new Set(notes)],
  }
}

export interface ThChannelReading { configured: boolean; reading?: Cached<ThChannelStats> }

/** The account's figures, kept 6 hours; `force` reads again ("Refresh now"). */
export async function threadsChannelStats(force = false): Promise<ThChannelReading> {
  if (!threadsConfigured()) return { configured: false }
  try {
    return { configured: true, reading: await cachedReading('threads', force, readThreads) }
  } catch (e) {
    if (isTokenDead(e)) throw new Error('Threads no longer accepts the token (it expired, was changed or withdrawn). Make a new long-lived Threads token and put it in THREADS_ACCESS_TOKEN.')
    throw e
  }
}
