import { NextResponse } from 'next/server'
import { requireCrmUser } from '@/lib/crm/access'
import { getLeads } from '@/lib/crm/store'
import { needsYou, todayLists } from '@/lib/crm/today'

/**
 * The CRM tile of the admin Overview (audit 2026-12-14): the same counts as the CRM's own Today page for the
 * person signed in (this desk), from the CRM's own `todayLists()`. Read only: unlike GET /api/admin/leads it
 * runs none of the syncs, so opening the Overview changes nothing in the CRM.
 */
export async function GET() {
  const user = await requireCrmUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const leads = await getLeads()
    const t = todayLists(leads, user.email)
    return NextResponse.json({
      needsYou: needsYou(t),
      replies: t.replies.length,
      due: t.due.length,
      toStart: t.toStart.length,
      pool: t.pool.length,
      readAt: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('CRM today counts:', error)
    return NextResponse.json({ error: 'Could not read the CRM' }, { status: 500 })
  }
}
