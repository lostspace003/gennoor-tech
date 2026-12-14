import { NextResponse } from 'next/server'
import { requireCrmUser } from '@/lib/crm/access'
import { getEnquiries, updateEnquiry } from '@/lib/azure-storage'
import { isRealEnquiry } from '@/lib/admin-figures'
import { isStaffOrTest } from '@/lib/audience'
import { inRange, lastDaysIST } from '@/lib/ist-range'

// Every form on the site lands in one table: who sent it, what for, and where it came from.
// GET ?days=90        the list, newest first, for the last N India days (today included)
//                     Each row says its kind: 'enquiry' (a real enquiry, src/lib/admin-figures.ts) or 'signup'
//                     (workshop, webinar, newsletter, outline download). The two are counted apart, never added up.
//                     Staff and test accounts (src/lib/audience.ts) and unsubscribes are left out.
// PATCH               { type, rowKey, status?, note? }  status: New | Replied | Closed
const STATUSES = ['New', 'Replied', 'Closed']
const HIDDEN = new Set(['Unsubscribe'])

export async function GET(request: Request) {
  const user = await requireCrmUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get('days')) || 90, 1), 365)
  const range = lastDaysIST(days)
  try {
    // One day more than asked from the store (it cuts by the server's clock), then India days exactly
    const all = (await getEnquiries(undefined, days + 1)).filter((r) => !HIDDEN.has(String(r.type)) && inRange(r.createdAt, range))
    const staff = all.filter((r) => isStaffOrTest(r.email)).length
    const rows = all
      .filter((r) => !isStaffOrTest(r.email))
      .map((r) => ({
        kind: isRealEnquiry(r.type) ? 'enquiry' as const : 'signup' as const,
        type: r.type,
        rowKey: r.rowKey,
        createdAt: r.createdAt,
        status: r.status || 'New',
        note: r.note || '',
        name: r.name || '',
        email: r.email || '',
        phone: r.phone || r.whatsapp || '',
        organization: r.organization || r.company || '',
        about: r.topic || r.service || r.role || r.programTitle || r.webinarTitle || r.serviceName || '',
        message: r.detail || r.message || r.brief || '',
        source: r.srcTag || '',
        campaign: r.srcCampaign || '',
        referrer: r.srcReferrer || '',
        landing: r.srcLanding || '',
        page: r.srcPage || r.page || '',
        hasJourney: !!r.visitorId,
      }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    const enquiries = rows.filter((r) => r.kind === 'enquiry').length
    return NextResponse.json({ rows, range: { from: range.from, to: range.to }, counts: { enquiries, signups: rows.length - enquiries, staff }, readAt: new Date().toISOString() })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Could not load the enquiries' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const user = await requireCrmUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const b = await request.json().catch(() => ({}))
  const type = String(b.type || ''), rowKey = String(b.rowKey || '')
  if (!type || !rowKey) return NextResponse.json({ error: 'type and rowKey required' }, { status: 400 })
  const updates: Record<string, string> = { handledBy: user.email, handledAt: new Date().toISOString() }
  if (b.status !== undefined) {
    if (!STATUSES.includes(b.status)) return NextResponse.json({ error: 'Unknown status' }, { status: 400 })
    updates.status = b.status
  }
  if (b.note !== undefined) updates.note = String(b.note).slice(0, 1000)
  await updateEnquiry(type, rowKey, updates)
  return NextResponse.json({ ok: true })
}
