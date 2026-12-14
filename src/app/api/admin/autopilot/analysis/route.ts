import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { loadState } from '@/lib/autopilot/live'
import { loadComments } from '@/lib/linkedin-comments'
import { NOT_MEASURED, postRows } from '@/lib/autopilot/analysis'
import { loadReach } from '@/lib/autopilot/reach-live'
import { buildLearnerAnalytics } from '@/lib/learner-analytics'

/**
 * The rows of the Autopilot analysis page: one for each post the autopilot planned, on each account, with how it
 * ended and the comments the site has read on it. Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone
 * else gets 401. It only reads. The period comes as ?from=YYYY-MM-DD&to=YYYY-MM-DD, at most 400 days, checked here;
 * ?fresh=1 reads LinkedIn and Udemy again now instead of using the reading of the last hour.
 *
 * Beside the plan it gives the results (owner, 13 December 2026: "I want everything: impression, how many sales"):
 * LinkedIn's figures for each post and the page's followers, the Udemy courses' students (lib/autopilot/reach.ts), and
 * the website's own sales and enrolments (lib/learner-analytics.ts). A figure that cannot be read is null and left off
 * the page, never made up; why goes to the site's log.
 */
export const dynamic = 'force-dynamic'

const YMD = /^\d{4}-\d{2}-\d{2}$/
const DAY = 86_400_000

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const q = req.nextUrl.searchParams
  const today = new Date().toISOString().slice(0, 10)
  let to = YMD.test(q.get('to') || '') && !Number.isNaN(Date.parse(q.get('to')!)) ? q.get('to')! : new Date(Date.now() + 14 * DAY).toISOString().slice(0, 10)
  let from = YMD.test(q.get('from') || '') && !Number.isNaN(Date.parse(q.get('from')!)) ? q.get('from')! : new Date(Date.now() - 56 * DAY).toISOString().slice(0, 10)
  if (from > to) [from, to] = [to, from]
  if (Date.parse(to) - Date.parse(from) > 400 * DAY) from = new Date(Date.parse(to) - 400 * DAY).toISOString().slice(0, 10)
  const [s, store] = await Promise.all([loadState(), loadComments().catch(() => ({ items: [] as { postId: string; as: 'member' | 'organization'; others?: number }[] }))])
  const days = Object.values(s.days).filter(d => d.date >= from && d.date <= to)
  const rows = postRows(days, store.items, s.config.profileMode !== 'own')
  const salesTo = to < today ? to : today
  const [reach, learn] = await Promise.all([
    loadReach(rows.filter(r => r.urn && r.account === 'page').map(r => r.urn!), rows.filter(r => r.urn && r.account === 'profile').map(r => r.urn!), q.get('fresh') === '1').catch(() => null),
    from <= salesTo ? buildLearnerAnalytics({ from, to: salesTo }).catch(() => null) : Promise.resolve(null),
  ])
  const sales = learn ? {
    totals: { payments: learn.totals.paymentsInRange, coupons: learn.totals.couponsInRange, usd: learn.totals.usdInRange, inr: learn.totals.inrInRange, enrolments: learn.totals.enrolmentsInRange, learnersJoined: learn.totals.joinedInRange },
    daily: learn.daily.map(d => ({ day: d.day, enrolments: d.enrolments, usd: d.usd, inr: d.inr })),
    courses: learn.courses.filter(c => c.enrolledInRange || c.paidInRange || c.couponsInRange).map(c => ({ key: c.key, kind: c.kind, title: c.title, enrolments: c.enrolledInRange, payments: c.paidInRange, usd: c.usdInRange, inr: c.inrInRange, coupons: c.couponsInRange })),
  } : null
  return NextResponse.json({
    from, to, today, rows,
    reach: reach ? { readAt: reach.reach.readAt, posts: reach.reach.posts, pageFollowers: reach.reach.pageFollowers, udemy: reach.reach.udemy } : null, history: reach?.history?.days || {}, sales,
    salesProblem: learn ? null : 'The website\'s sales could not be read just now (its storage did not answer).',
    notMeasured: NOT_MEASURED,
    commentsRead: { profile: 'mailCheckedAt' in store ? store.mailCheckedAt || null : null, page: 'pageCheckedAt' in store ? store.pageCheckedAt || null : null },
  })
}
