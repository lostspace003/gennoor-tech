import { NextResponse } from 'next/server'
import { requireCrmUser } from '@/lib/crm/access'
import { listCustomersAndCoupons, syncCustomersIfDue } from '@/lib/crm/customers-live'

export const dynamic = 'force-dynamic'

/** Everyone who has paid real money for a course or an AI Weekend, for the CRM's "Paid customers" page; coupon enrolments apart. */
export async function GET() {
  const user = await requireCrmUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    await syncCustomersIfDue(true)
    return NextResponse.json({ ...(await listCustomersAndCoupons()), readAt: new Date().toISOString() })
  } catch (e) {
    console.error('customers failed', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'The paid customers could not be read' }, { status: 500 })
  }
}
