import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { loadState } from '@/lib/autopilot/live'
import { loadComments } from '@/lib/linkedin-comments'
import { NOT_MEASURED, postRows } from '@/lib/autopilot/analysis'

/**
 * The rows of the Autopilot analysis page: one for each post the autopilot planned, on each account, with how it
 * ended and the comments the site has read on it. Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone
 * else gets 401. It only reads. The period comes as ?from=YYYY-MM-DD&to=YYYY-MM-DD, at most 400 days, checked here.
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
  return NextResponse.json({
    from, to, today, rows: postRows(days, store.items, s.config.profileMode !== 'own'),
    notMeasured: NOT_MEASURED,
    commentsRead: { profile: 'mailCheckedAt' in store ? store.mailCheckedAt || null : null, page: 'pageCheckedAt' in store ? store.pageCheckedAt || null : null },
  })
}
