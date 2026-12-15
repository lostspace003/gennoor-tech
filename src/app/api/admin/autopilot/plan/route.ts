import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { planSettings, setPlanAuto } from '@/lib/social/plan-live'
import { PLAN } from '@/lib/social/plan-posts'
import { draftIdOf, istLabel } from '@/lib/social/plan'
import { listDrafts } from '@/lib/social/studio'

/**
 * The 30-day LinkedIn plan on the Autopilot page: each post, where its draft stands, and the one switch that lets the
 * plan schedule by itself (off unless the owner turns it on; owner, 15 December 2026). Who may call it: a person on
 * ADMIN_USERS (`verifyAdmin`); everyone else gets 401. PUT takes one field, `autoSchedule`, and only `true` turns it on.
 */
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const [settings, drafts] = await Promise.all([planSettings(), listDrafts()])
  const posts = PLAN.map(p => {
    const d = drafts.find(x => x.id === draftIdOf(p))
    const state = !d ? 'waiting' : d.published.length ? 'posted' : d.scheduled && d.scheduled.state !== 'failed' ? 'scheduled' : d.plan?.state === 'failed' ? 'failed' : d.plan?.state === 'making' ? 'making' : 'ready'
    return { id: p.id, at: p.at, when: istLabel(p.at), page: p.page, format: p.format, first: p.text.split('\n')[0].slice(0, 140), draftId: d ? d.id : '', state, error: d?.plan?.error || '' }
  })
  return NextResponse.json({ settings, posts })
}

export async function PUT(req: NextRequest) {
  const { authorized, email } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const raw = await req.text()
  if (raw.length > 1024) return NextResponse.json({ error: 'Too large.' }, { status: 413 })
  let body: any
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Not JSON.' }, { status: 400 }) }
  await setPlanAuto(body?.autoSchedule === true, email || 'admin')
  return NextResponse.json({ settings: await planSettings() })
}
