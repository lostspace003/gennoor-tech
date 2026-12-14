import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { buildLearnerAnalytics } from '@/lib/learner-analytics'
import { lastDaysIST } from '@/lib/ist-range'

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** Admin > Learner analytics: who is learning what, between two days (India time, both included). */
export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const q = req.nextUrl.searchParams
  // With no days given, the last thirty India days, today included (src/lib/ist-range.ts)
  const last30 = lastDaysIST(30)
  const to = DAY.test(q.get('to') || '') ? q.get('to')! : last30.to
  const from = DAY.test(q.get('from') || '') ? q.get('from')! : last30.from
  if (from > to) return NextResponse.json({ error: 'The first day is after the last day.' }, { status: 400 })
  try {
    return NextResponse.json(await buildLearnerAnalytics({ from, to }), { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[learner-analytics]', e)
    return NextResponse.json({ error: 'The learner records could not be read. Try again in a moment.' }, { status: 500 })
  }
}
