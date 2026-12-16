/**
 * The bell in the Learning Studio (owner, 16 December 2026: no email, "a notification number highlighted", "unread
 * messages, new courses"). What a signed-in learner is told about: new courses, new topics, announcements, polls and
 * quizzes in the community and in the courses they are enrolled in, replies in threads they wrote in, and approved
 * "what's new" notes of their courses. Never their own words, nothing hidden, nothing of a course they are not in.
 * Pure: the reading and the saving are in ./bell-live.ts.
 */
export type BellKind = 'course' | 'reply' | 'announcement' | 'vote' | 'topic' | 'update'
export interface BellItem { id: string; kind: BellKind; title: string; text: string; href: string; at: string; unread: boolean }

export interface BellPost { id: string; scope: string; parentId: string; title: string; body: string; kind: string; author: string; email: string; isTeam: boolean; createdAt: string; hidden: boolean }
/** Kept for each learner: up to when they have seen everything, and when each course was first noticed ('' = there from the start). */
export interface BellState { seenAt: string; courses: Record<string, string> }

export const BELL_DAYS = 30
export const BELL_MAX = 20
const COMMUNITY = 'community'

/** Somebody's first visit: the courses of today are not news, what was written in the last two weeks is. */
export const firstState = (slugs: string[], now: Date): BellState => ({ seenAt: new Date(now.getTime() - 14 * 86_400_000).toISOString(), courses: Object.fromEntries(slugs.map(s => [s, ''])) })

/** Courses not noticed before get today's date. `changed` says whether there is something to save. */
export function noticeCourses(state: BellState, slugs: string[], now: Date): { state: BellState; changed: boolean } {
  const fresh = slugs.filter(s => !(s in state.courses))
  return fresh.length ? { state: { ...state, courses: { ...state.courses, ...Object.fromEntries(fresh.map(s => [s, now.toISOString()])) } }, changed: true } : { state, changed: false }
}

const short = (s: string, n: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t }

export function bellItems(o: {
  me: string; state: BellState; now: Date
  courses: { slug: string; code: string; title: string }[]
  /** The slugs this learner is enrolled in. */
  enrolled: string[]
  posts: BellPost[]
  updates: { id: string; slug: string; note: string; at: string }[]
}): { items: BellItem[]; unread: number } {
  const me = o.me.trim().toLowerCase(), since = new Date(o.now.getTime() - BELL_DAYS * 86_400_000).toISOString()
  const course = new Map(o.courses.map(c => [c.slug, c]))
  const spaces = new Set([COMMUNITY, ...o.enrolled.filter(s => course.has(s))])
  const out: Omit<BellItem, 'unread'>[] = []

  for (const c of o.courses) {
    const at = o.state.courses[c.slug]
    if (at) out.push({ id: `course:${c.slug}`, kind: 'course', title: `New course: ${short(c.title, 90)}`, text: 'Open the course page', href: `/studio/${encodeURIComponent(c.slug)}`, at })
  }

  const posts = o.posts.filter(p => !p.hidden && spaces.has(p.scope))
  const threads = new Map(posts.filter(p => !p.parentId).map(p => [`${p.scope}|${p.id}`, p]))
  // The threads this learner wrote in, as the first or in a reply
  const mine = new Set(posts.filter(p => p.email === me).map(p => `${p.scope}|${p.parentId || p.id}`))
  for (const p of posts) {
    if (p.email === me) continue
    const key = `${p.scope}|${p.parentId || p.id}`, thread = threads.get(key)
    if (!thread || (p.parentId && !mine.has(key))) continue
    const place = p.scope === COMMUNITY ? '/community' : `/studio/${encodeURIComponent(p.scope)}/discussion`
    const where = p.scope === COMMUNITY ? '' : ` in ${course.get(p.scope)!.code}`
    const kind: BellKind = p.parentId ? 'reply' : p.kind === 'announcement' ? 'announcement' : p.kind === 'poll' || p.kind === 'quiz' ? 'vote' : 'topic'
    const title = p.parentId ? `${p.author} replied: ${short(thread.title, 70)}`
      : kind === 'announcement' ? `Announcement${where}: ${short(p.title, 80)}`
      : kind === 'vote' ? `New ${p.kind}${where}: ${short(p.title, 80)}`
      : `${p.author} started a topic${where}: ${short(p.title, 70)}`
    out.push({ id: `post:${p.scope}:${p.id}`, kind, title, text: short(p.body, 110), href: `${place}?topic=${encodeURIComponent(thread.id)}`, at: p.createdAt })
  }

  for (const u of o.updates) {
    if (!o.enrolled.includes(u.slug) || !course.has(u.slug)) continue
    out.push({ id: `update:${u.id}`, kind: 'update', title: `What's new in ${course.get(u.slug)!.code}`, text: short(u.note, 110), href: `/studio/${encodeURIComponent(u.slug)}`, at: u.at })
  }

  const items = out.filter(i => i.at > since).sort((a, b) => b.at.localeCompare(a.at)).map(i => ({ ...i, unread: i.at > o.state.seenAt }))
  return { items: items.slice(0, BELL_MAX), unread: items.filter(i => i.unread).length }
}

/** The moment up to which the browser says it has shown everything: a real date, never later than now, never earlier than before. */
export function seenUntil(v: unknown, state: BellState, now: Date): string {
  const t = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]{8,12}Z$/.test(v) ? Date.parse(v) : NaN
  const at = Number.isFinite(t) ? new Date(Math.min(t, now.getTime())).toISOString() : now.toISOString()
  return at > state.seenAt ? at : state.seenAt
}
