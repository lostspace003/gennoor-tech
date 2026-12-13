/**
 * The figures of the Autopilot analysis page (admin centre, LinkedIn, Autopilot analysis). Owner, 13 December 2026:
 * "can we have a dashbaord view for analysis with simple charts in admin panel? with filters".
 *
 * Everything here is counted from what the site itself keeps: the autopilot's plan (every post it planned, where
 * it went and how it ended) and the LinkedIn comments the site reads (lib/linkedin-comments.ts). LinkedIn's own figures
 * (impressions, reactions, reposts), followers and sales come beside these from lib/autopilot/reach.ts and the
 * learner analytics; what cannot be read is listed there.
 * Pure: no storage, no network, so the checks can run it.
 */
import type { DayPlan, Slot, TargetKey } from './types'
import { mondayOf } from './weekly'

export type Account = 'profile' | 'page'
export type RowStatus = 'posted' | 'planned' | 'held' | 'failed' | 'skipped'
export interface PostRow {
  /** slot id and account */
  id: string
  date: string
  /** Monday of the post's week */
  week: string
  account: Account
  /** The page reposting the profile's post (weekly plan), or the profile resharing the page's (daily plan). */
  repost: boolean
  plan: 'weekly' | 'daily'
  postType: string
  title: string
  status: RowStatus
  /** Comments the site has read on this post; null when the post is not out, or its comments cannot be read. */
  comments: number | null
  /** The post's address on LinkedIn, when it is out (for its figures; lib/autopilot/reach.ts). */
  urn?: string
  reason?: string
}
/** The part of a comment the counting needs (lib/linkedin-comments.ts, LiComment). */
export interface CommentLike { postId: string; as: 'member' | 'organization'; others?: number }

export const TYPE_LABEL: Record<string, string> = {
  career: 'Career and certification', courses: 'My courses', partner: 'Claude Partner Network', news: 'News, what I would do',
  course: 'Page: a course', lab: 'Page: a lab', 'new-course': 'Page: a new course', daily: 'Daily news (old plan)',
}
export const STATUS_LABEL: Record<RowStatus, string> = { posted: 'Posted', planned: 'Planned', held: 'Held for you', failed: 'Failed', skipped: 'Skipped' }

/** What this page cannot show, said plainly on it. */
export const NOT_MEASURED = [
  'Comments on your profile posts come from LinkedIn\'s emails to you, so a comment LinkedIn did not email about is not counted. Comments on page posts are counted only while the page\'s comment permission works (LinkedIn comments page).',
  'Posts you published yourself outside the autopilot are not in these figures.',
  'LinkedIn\'s figures and the Udemy students are read at most once an hour (Refresh reads them again); followers and students over time are kept once a day.',
]

const digits = (urn?: string) => (urn?.match(/(\d{6,})\)?$/) || [])[1] || ''
const statusOf = (s?: string): RowStatus => (s === 'done' || s === 'manual' ? 'posted' : s === 'held' ? 'held' : s === 'failed' ? 'failed' : s === 'skipped' ? 'skipped' : 'planned')

/** One row for each account a planned post was meant for. */
export function postRows(days: DayPlan[], comments: CommentLike[], profileReshares = true): PostRow[] {
  const count = new Map<string, number>()
  for (const c of comments) if (c.postId) count.set(c.postId, (count.get(c.postId) || 0) + 1 + Math.max(0, Math.min(1000, Number(c.others) || 0)))
  const rows: PostRow[] = []
  for (const day of days) for (const slot of day.slots as Slot[]) {
    const weekly = !!slot.stream
    for (const t of ['member', 'organization'] as TargetKey[]) {
      const target = slot.targets[t]
      if (!target) continue
      const account: Account = t === 'member' ? 'profile' : 'page'
      const status = slot.status === 'skipped' && target.status !== 'done' && target.status !== 'manual' ? 'skipped' : statusOf(target.status)
      const id = digits(target.urn)
      rows.push({
        id: `${slot.id}:${account}`, date: day.date, week: mondayOf(day.date), account,
        repost: weekly ? slot.stream === 'profile' && t === 'organization' : t === 'member' && profileReshares,
        plan: weekly ? 'weekly' : 'daily',
        postType: weekly ? String(slot.postType || 'news') : 'daily',
        title: slot.subject?.title || slot.topic?.title || (slot.postType === 'news' ? 'News, with what I would do' : 'Post'),
        status,
        comments: status === 'posted' && id ? count.get(id) || 0 : null,
        ...(status === 'posted' && /^urn:li:(share|ugcPost):\d+$/.test(target.urn || '') ? { urn: target.urn } : {}),
        ...(target.reason || slot.reason ? { reason: String(target.reason || slot.reason).slice(0, 200) } : {}),
      })
    }
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
}

export interface Filters { from: string; to: string; account: Account | 'all'; postType: string; status: RowStatus | 'all' }
export const applyFilters = (rows: PostRow[], f: Filters) => rows.filter(r =>
  (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to) && (f.account === 'all' || r.account === f.account) &&
  (f.postType === 'all' || r.postType === f.postType) && (f.status === 'all' || r.status === f.status))

/** The headline numbers and the charts, counted by the same code so they always agree. */
export function summarise(rows: PostRow[], from: string, to: string) {
  const weeks: string[] = []
  if (from && to) for (let w = mondayOf(from); w <= to; w = mondayOf(new Date(Date.parse(`${w}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10))) weeks.push(w)
  const perWeek = weeks.map(w => {
    const r = rows.filter(x => x.week === w)
    return { week: w, posted: r.filter(x => x.status === 'posted').length, planned: r.filter(x => x.status === 'planned').length, notPosted: r.filter(x => ['held', 'failed', 'skipped'].includes(x.status)).length }
  })
  const by = <K extends string>(key: (r: PostRow) => K) => {
    const m = new Map<K, number>()
    for (const r of rows) m.set(key(r), (m.get(key(r)) || 0) + 1)
    return [...m.entries()].map(([k, n]) => ({ key: k, n })).sort((a, b) => b.n - a.n)
  }
  const posted = rows.filter(r => r.status === 'posted')
  return {
    total: rows.length,
    posted: posted.length,
    planned: rows.filter(r => r.status === 'planned').length,
    held: rows.filter(r => r.status === 'held' || r.status === 'failed').length,
    skipped: rows.filter(r => r.status === 'skipped').length,
    comments: posted.reduce((n, r) => n + (r.comments || 0), 0),
    perWeek,
    byType: by(r => r.postType),
    byAccount: by(r => (r.account === 'profile' ? (r.repost ? 'Profile, reshare' : 'Profile') : r.repost ? 'Page, repost' : 'Page')),
    topComments: posted.filter(r => (r.comments || 0) > 0).sort((a, b) => (b.comments || 0) - (a.comments || 0)).slice(0, 8),
  }
}
