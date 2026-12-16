import { NextRequest, NextResponse } from 'next/server'
import { verifyLearnerSession } from '@/lib/learner-auth'
import { bellFor, bellSeen } from '@/lib/bell-live'
import { rateLimit } from '@/lib/rate-limit'
import { noStore } from '@/lib/lms-guard'

export const dynamic = 'force-dynamic'

/**
 * The bell of the signed-in learner (lib/bell.ts). Who it is comes from their session only, never from the request.
 * GET: their news and how much of it is unread. POST { at }: they have seen everything up to that moment.
 */
export async function GET() {
  const learner = await verifyLearnerSession()
  if (!learner) return NextResponse.json({ error: 'Sign in first.' }, { status: 401, headers: noStore })
  if (!rateLimit(`bell:${learner.email}`, 60, 10 * 60_000)) return NextResponse.json({ error: 'Slow down a little.' }, { status: 429, headers: noStore })
  try { return NextResponse.json(await bellFor(learner.email), { headers: noStore }) } catch (e) {
    console.error('bell: load failed', e)
    return NextResponse.json({ error: 'Could not load.' }, { status: 500, headers: noStore })
  }
}

export async function POST(req: NextRequest) {
  const learner = await verifyLearnerSession()
  if (!learner) return NextResponse.json({ error: 'Sign in first.' }, { status: 401, headers: noStore })
  if (!rateLimit(`bell-seen:${learner.email}`, 60, 10 * 60_000)) return NextResponse.json({ error: 'Slow down a little.' }, { status: 429, headers: noStore })
  const b = await req.json().catch(() => ({}))
  try { await bellSeen(learner.email, b?.at); return NextResponse.json({ ok: true }, { headers: noStore }) } catch (e) {
    console.error('bell: save failed', e)
    return NextResponse.json({ error: 'Could not save.' }, { status: 500, headers: noStore })
  }
}
