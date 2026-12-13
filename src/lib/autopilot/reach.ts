/**
 * The results the Autopilot analysis page shows beside the plan (owner, 13 December 2026: "In dashboard, I want
 * everything: impression, how many sales, whatever is possible. Overall, I want to see those things clearly." and
 * "Saves."): what LinkedIn says about each post and the page's followers, and the owner's Udemy courses' students.
 *
 * Everything here only READS. Nothing is posted, liked or changed on LinkedIn or Udemy.
 *
 * A figure that cannot be read is never guessed: it is null, and `unavailable` says why in one line and what would
 * make it readable. What LinkedIn and Udemy send is a stranger's words (AGENTS.md, rule 8): only whole numbers are
 * kept, a post address is checked before it goes into a request, and no text from them is shown.
 *
 * The network parts take `get` (fetch) so the checks can run them on made-up answers.
 */

export interface PostStats {
  impressions: number | null
  reactions: number | null
  comments: number | null
  reposts: number | null
  clicks: number | null
}
export interface UdemyStat { id: string; title: string; url: string | null; published: boolean; students: number | null; reviews: number | null; rating: number | null }
export interface Unavailable { what: string; why: string; unlock: string }

export interface Reach {
  readAt: string
  /** LinkedIn's figures for each post, keyed by the post's address (urn:li:share:… or urn:li:ugcPost:…). */
  posts: Record<string, PostStats>
  pageFollowers: number | null
  udemy: UdemyStat[] | null
  unavailable: Unavailable[]
}

/** The followers and students on each day the site read them (YYYY-MM-DD), for the line over time. */
export interface ReachHistory { days: Record<string, { pageFollowers?: number; udemyStudents?: number }> }

const LI = 'https://api.linkedin.com/rest'
const VERSION = '202609'
const POST_URN = /^urn:li:(share|ugcPost):\d{6,25}$/

/** A count from LinkedIn or Udemy: a whole number from 0 to a billion, else null. */
export const count = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e9 ? Math.round(v) : null)
export const isPostUrn = (u: unknown): u is string => typeof u === 'string' && POST_URN.test(u)

const headers = (token: string) => ({ Authorization: `Bearer ${token}`, 'Linkedin-Version': VERSION, 'X-Restli-Protocol-Version': '2.0.0' })
const listParam = (urns: string[]) => `List(${urns.map(encodeURIComponent).join(',')})`

/** Saves are not given to any app by LinkedIn; profile followers need a permission the site does not have. Said once. */
export const ALWAYS_UNAVAILABLE: Unavailable[] = [
  { what: 'Saves', why: 'LinkedIn does not give the number of saves to any app, for a profile or a page.', unlock: 'Nothing on our side can: it is shown on LinkedIn, in each post\'s analytics.' },
  { what: 'Profile followers', why: 'LinkedIn gives a member\'s follower count only to apps approved for its member analytics permission.', unlock: 'LinkedIn approving the profile app for member analytics (r_member_profileAnalytics), then reconnecting the profile.' },
  { what: 'Udemy revenue', why: 'Udemy\'s Instructor API gives courses, students and reviews, not money.', unlock: 'Udemy\'s revenue report (Instructor, Performance, Revenue). The site cannot read it.' },
]

/** Pure: one post's figures from an organizationalEntityShareStatistics element. */
export function pageStats(el: unknown): { urn: string; stats: PostStats } | null {
  const e = el as { share?: unknown; ugcPost?: unknown; totalShareStatistics?: Record<string, unknown> } | null
  const urn = isPostUrn(e?.share) ? e!.share as string : isPostUrn(e?.ugcPost) ? e!.ugcPost as string : ''
  const t = e?.totalShareStatistics
  if (!urn || !t || typeof t !== 'object') return null
  return { urn, stats: { impressions: count(t.impressionCount), reactions: count(t.likeCount), comments: count(t.commentCount), reposts: count(t.shareCount), clicks: count(t.clickCount) } }
}

/** The company page's posts and followers. `orgUrn` and the token are ours (LinkedIn state); the posts come from the plan. */
export async function readPage(token: string, orgUrn: string, urns: string[], get: typeof fetch = fetch): Promise<{ posts: Record<string, PostStats>; followers: number | null; problem?: string }> {
  const posts: Record<string, PostStats> = {}
  let problem: string | undefined
  if (!/^urn:li:organization:\d{1,20}$/.test(orgUrn)) return { posts, followers: null, problem: 'the page is not connected' }
  const ok = [...new Set(urns.filter(isPostUrn))]
  for (let i = 0; i < ok.length; i += 20) {
    const part = ok.slice(i, i + 20)
    const shares = part.filter(u => u.startsWith('urn:li:share:')), ugc = part.filter(u => u.startsWith('urn:li:ugcPost:'))
    const q = `q=organizationalEntity&organizationalEntity=${encodeURIComponent(orgUrn)}${shares.length ? `&shares=${listParam(shares)}` : ''}${ugc.length ? `&ugcPosts=${listParam(ugc)}` : ''}`
    try {
      const r = await get(`${LI}/organizationalEntityShareStatistics?${q}`, { headers: headers(token), signal: AbortSignal.timeout(20_000) })
      if (!r.ok) { problem = `LinkedIn answered ${r.status} for the page's post figures`; break }
      const j = await r.json().catch(() => ({})) as { elements?: unknown[] }
      for (const el of Array.isArray(j.elements) ? j.elements : []) { const s = pageStats(el); if (s && part.includes(s.urn)) posts[s.urn] = s.stats }
    } catch { problem = 'LinkedIn did not answer for the page\'s post figures'; break }
  }
  let followers: number | null = null
  try {
    const r = await get(`${LI}/networkSizes/${encodeURIComponent(orgUrn)}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`, { headers: headers(token), signal: AbortSignal.timeout(20_000) })
    if (r.ok) followers = count(((await r.json().catch(() => ({}))) as { firstDegreeSize?: unknown }).firstDegreeSize)
    else problem ||= `LinkedIn answered ${r.status} for the page's followers`
  } catch { problem ||= 'LinkedIn did not answer for the page\'s followers' }
  return { posts, followers, problem }
}

const MEMBER_QUERIES = [['IMPRESSION', 'impressions'], ['REACTION', 'reactions'], ['COMMENT', 'comments'], ['RESHARE', 'reposts']] as const
/** The scope LinkedIn needs before it gives a member's post figures. */
export const MEMBER_ANALYTICS_SCOPE = 'r_member_postAnalytics'

/** The profile's posts, only when the profile token carries the member analytics permission. At most 30 posts. */
export async function readProfile(token: string, urns: string[], get: typeof fetch = fetch): Promise<{ posts: Record<string, PostStats>; problem?: string }> {
  const posts: Record<string, PostStats> = {}
  for (const urn of [...new Set(urns.filter(isPostUrn))].slice(0, 30)) {
    const s: PostStats = { impressions: null, reactions: null, comments: null, reposts: null, clicks: null }
    const kind = urn.startsWith('urn:li:share:') ? 'share' : 'ugc'
    for (const [q, key] of MEMBER_QUERIES) {
      try {
        const r = await get(`${LI}/memberCreatorPostAnalytics?q=entity&entity=(${kind}:${encodeURIComponent(urn)})&queryType=${q}&aggregation=TOTAL`, { headers: headers(token), signal: AbortSignal.timeout(20_000) })
        if (!r.ok) return { posts, problem: `LinkedIn answered ${r.status} for the profile's post figures` }
        const j = await r.json().catch(() => ({})) as { elements?: { count?: unknown }[] }
        s[key] = count(j.elements?.[0]?.count)
      } catch { return { posts, problem: 'LinkedIn did not answer for the profile\'s post figures' } }
    }
    posts[urn] = s
  }
  return { posts }
}

export const UDEMY_STATS_API = 'https://www.udemy.com/instructor-api/v1/taught-courses/courses/?page_size=100&fields[course]=title,url,is_published,num_subscribers,num_reviews,rating'

/** Pure: one page of Udemy's answer, with the counts. A link is kept only when it is a udemy.com course page. */
export function parseUdemyStats(json: unknown, udemyUrl: (v: unknown) => string | null): { courses: UdemyStat[]; next: string | null } {
  const j = json as { results?: unknown[]; next?: unknown } | null
  const courses: UdemyStat[] = []
  for (const x of Array.isArray(j?.results) ? j!.results!.slice(0, 200) : []) {
    const r = x as Record<string, unknown>
    const id = String(r?.id ?? '').replace(/\D/g, '').slice(0, 20)
    const title = String(r?.title ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)
    if (!id || !title) continue
    const rating = typeof r.rating === 'number' && r.rating >= 0 && r.rating <= 5 ? Math.round(r.rating * 10) / 10 : null
    courses.push({ id, title, url: udemyUrl(r.url), published: r.is_published !== false, students: count(r.num_subscribers), reviews: count(r.num_reviews), rating })
  }
  let next: string | null = null
  try { const n = new URL(String(j?.next || '')); if (n.protocol === 'https:' && n.hostname === 'www.udemy.com' && n.pathname.startsWith('/instructor-api/v1/taught-courses/courses/')) next = n.toString() } catch { /* no next page */ }
  return { courses, next }
}

export async function readUdemy(token: string, udemyUrl: (v: unknown) => string | null, get: typeof fetch = fetch): Promise<UdemyStat[]> {
  const out: UdemyStat[] = []
  let url: string | null = UDEMY_STATS_API
  for (let page = 0; url && page < 10; page++) {
    const r: Response = await get(url, { headers: { Authorization: `bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) throw new Error(`Udemy answered ${r.status}`)
    const p = parseUdemyStats(await r.json(), udemyUrl)
    out.push(...p.courses)
    url = p.next
  }
  return out
}

export interface ReachInput {
  orgToken?: string
  orgUrn?: string
  memberToken?: string
  memberScope?: string
  udemyToken?: string
  pageUrns: string[]
  profileUrns: string[]
  udemyUrl: (v: unknown) => string | null
  now?: Date
}

/** Reads everything that can be read and says plainly what could not. Never throws. */
export async function readReach(i: ReachInput, get: typeof fetch = fetch): Promise<Reach> {
  const unavailable: Unavailable[] = []
  const posts: Record<string, PostStats> = {}
  let pageFollowers: number | null = null
  if (i.orgToken && i.orgUrn) {
    const p = await readPage(i.orgToken, i.orgUrn, i.pageUrns, get)
    Object.assign(posts, p.posts); pageFollowers = p.followers
    if (p.problem) unavailable.push({ what: 'Company page impressions, reactions, comments, reposts, clicks and followers', why: `${p.problem}.`, unlock: 'Reconnecting the company page (LinkedIn page, Connect) with its admin permission (rw_organization_admin).' })
  } else unavailable.push({ what: 'Company page impressions, reactions, comments, reposts, clicks and followers', why: 'The company page is not connected, or its sign-in has expired.', unlock: 'Connecting the company page again (admin centre, LinkedIn).' })

  const scopes = (i.memberScope || '').split(/[\s,]+/)
  if (i.memberToken && scopes.includes(MEMBER_ANALYTICS_SCOPE)) {
    const p = await readProfile(i.memberToken, i.profileUrns, get)
    Object.assign(posts, p.posts)
    if (p.problem) unavailable.push({ what: 'Profile post impressions, reactions, comments and reposts', why: `${p.problem}.`, unlock: 'Reconnecting the profile, so LinkedIn gives a fresh sign-in with member analytics.' })
  } else unavailable.push({ what: 'Profile post impressions, reactions, comments and reposts', why: 'LinkedIn gives a member\'s post figures only to apps approved for member analytics (r_member_postAnalytics); the profile app has not been granted it.', unlock: 'Asking LinkedIn for the Community Management API on the profile app, adding r_member_postAnalytics to its sign-in, then reconnecting the profile.' })

  let udemy: UdemyStat[] | null = null
  if (!i.udemyToken) unavailable.push({ what: 'Udemy students, reviews and rating', why: 'No Udemy instructor token is set.', unlock: 'Setting UDEMY_INSTRUCTOR_TOKEN on the site (Udemy, Instructor, Tools, API).' })
  else {
    try {
      udemy = await readUdemy(i.udemyToken, i.udemyUrl, get)
      if (udemy.length && udemy.every(c => c.students === null)) unavailable.push({ what: 'Udemy students', why: 'Udemy sent the courses without their student counts.', unlock: 'Udemy giving num_subscribers on the Instructor API; the count is on Udemy, Instructor, Performance.' })
    } catch (e) { unavailable.push({ what: 'Udemy students, reviews and rating', why: `${e instanceof Error ? e.message : 'Udemy did not answer'}.`, unlock: 'A working Udemy instructor token (UDEMY_INSTRUCTOR_TOKEN).' }) }
  }
  return { readAt: (i.now || new Date()).toISOString(), posts, pageFollowers, udemy, unavailable: [...unavailable, ...ALWAYS_UNAVAILABLE] }
}

/** Pure: today's followers and students added to the history, at most 400 days kept. */
export function addToHistory(h: ReachHistory, day: string, r: Pick<Reach, 'pageFollowers' | 'udemy'>): ReachHistory {
  const days = { ...(h?.days || {}) }
  const students = r.udemy?.reduce((n, c) => (c.students === null ? n : n + c.students), 0)
  const entry: { pageFollowers?: number; udemyStudents?: number } = { ...days[day] }
  if (r.pageFollowers !== null) entry.pageFollowers = r.pageFollowers
  if (r.udemy && r.udemy.some(c => c.students !== null)) entry.udemyStudents = students
  if (Object.keys(entry).length) days[day] = entry
  const keep = Object.keys(days).sort().slice(-400)
  return { days: Object.fromEntries(keep.map(k => [k, days[k]])) }
}
