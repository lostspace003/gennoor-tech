import { NextRequest, NextResponse } from 'next/server'
import { requireCrmUser } from '@/lib/crm/access'
import { coursePriceList, listPurchases, saveOfferSetting, savePriceSetting, DEFAULT_PRICE, PREVIEW_MAX } from '@/lib/lms-access'
import { getRegistrations } from '@/lib/weekend'
import { cohortById, WEEKEND } from '@/data/ai-weekend'
import { razorpayConfigured, razorpayTestMode } from '@/lib/razorpay'
import { getLmsCourse } from '@/lib/lms'
import { purchaseKind, purchaseLabel, weekendMoneyRow, type PurchaseKind } from '@/lib/revenue'
import { isStaffOrTest } from '@/lib/audience'

export const dynamic = 'force-dynamic'

/** One row of money received, whatever it was for. */
interface PaymentRow {
  at: string
  kind: 'course' | 'weekend'
  what: string
  name: string
  email: string
  amount: number
  currency: 'USD' | 'INR'
  paymentId: string
  /** The coupon code used, when there was one */
  coupon?: string
  /** For an AI Weekend seat: which weekend, as "2026-11", and its dates in words. The Payments page filters by it. */
  cohort?: string
  cohortLabel?: string
  /** paid (real money), coupon (a coupon enrolment: never money) or test (Razorpay test mode): src/lib/revenue.ts */
  purchase: PurchaseKind
  label: string
  mode?: string
  /** Paid by hand (an AI Weekend seat marked Paid without a Razorpay payment). */
  manual?: boolean
  /** A staff or test account (src/lib/audience.ts): shown, never counted. */
  staff: boolean
}

/** Staff: every payment received (courses and AI Weekend seats) and the price of each course. */
export async function GET() {
  const user = await requireCrmUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    // A source that cannot be read is named in `errors`, never shown as "no payments" (audit 2026-12-14).
    const [p1, p2, p3] = await Promise.allSettled([listPurchases(), getRegistrations(), coursePriceList()])
    const errors: string[] = []
    if (p1.status === 'rejected') { console.error('payments: purchases', p1.reason); errors.push('course purchases') }
    if (p2.status === 'rejected') { console.error('payments: weekend', p2.reason); errors.push('AI Weekend registrations') }
    if (p3.status === 'rejected') { console.error('payments: prices', p3.reason); errors.push('course prices') }
    const purchases = p1.status === 'fulfilled' ? p1.value : []
    const registrations = p2.status === 'fulfilled' ? p2.value : []
    const prices = p3.status === 'fulfilled' ? p3.value : []
    const rows: PaymentRow[] = [
      ...purchases.map((p) => ({
        at: p.at, kind: 'course' as const, what: p.courseTitle, name: p.name, email: p.email, amount: p.amount, currency: p.currency, paymentId: p.paymentId, coupon: p.coupon,
        mode: p.mode, purchase: purchaseKind(p), label: purchaseLabel(p), staff: isStaffOrTest(p.email),
      })),
      // AI Weekend seats marked Paid. Ones paid online carry a payment reference; ones marked by hand do not.
      ...registrations.flatMap((r) => {
        const m = weekendMoneyRow(r)
        if (!m) return []
        return [{
          at: r.paidAt || r.at, kind: 'weekend' as const, what: `${WEEKEND.name}, ${cohortById(r.cohort)?.label || r.cohort}`,
          name: r.name, email: r.email, amount: r.fee, currency: r.currency || ('INR' as const), paymentId: r.paymentId || '', coupon: r.coupon, cohort: r.cohort, cohortLabel: cohortById(r.cohort)?.label || r.cohort,
          manual: m.manual, purchase: purchaseKind(m), label: purchaseLabel(m), staff: isStaffOrTest(r.email),
        }]
      }),
    ].sort((a, b) => b.at.localeCompare(a.at))

    return NextResponse.json({
      payments: rows,
      prices,
      defaultPrice: DEFAULT_PRICE,
      previewMax: PREVIEW_MAX,
      online: razorpayConfigured(),
      testMode: razorpayConfigured() && razorpayTestMode(),
      errors,
      readAt: new Date().toISOString(),
    })
  } catch (e) {
    console.error('payments list failed', e)
    return NextResponse.json({ error: 'Could not load payments' }, { status: 500 })
  }
}

/**
 * Managers: set what a course costs.
 *   { slug, usd, inr }   its own price
 *   { slug, free: true } make it free (sign in and enroll, as before)
 *   { slug, reset: true } back to the standard price
 *   { slug, offer: { on, percent } } show (or stop showing) the course as discounted
 */
export async function PUT(req: NextRequest) {
  const user = await requireCrmUser()
  if (!user?.isManager) return NextResponse.json({ error: 'Only managers can change prices' }, { status: 403 })
  try {
    const b = await req.json()
    const course = await getLmsCourse(String(b.slug || ''))
    if (!course) return NextResponse.json({ error: 'Unknown course' }, { status: 404 })
    if (b.offer) {
      const percent = Math.round(Number(b.offer.percent))
      if (!(percent >= 5 && percent <= 90)) return NextResponse.json({ error: 'Enter an offer between 5 and 90 percent.' }, { status: 400 })
      await saveOfferSetting(course.slug, { on: !!b.offer.on, percent })
    }
    else if (b.reset) await savePriceSetting(course.slug, null)
    else if (b.free) await savePriceSetting(course.slug, { free: true })
    else {
      const usd = Number(b.usd), inr = Number(b.inr)
      if (!(usd >= 1 && usd <= 5000) || !(inr >= 10 && inr <= 500000)) {
        return NextResponse.json({ error: 'Enter a dollar price between 1 and 5,000 and a rupee price between 10 and 5,00,000.' }, { status: 400 })
      }
      await savePriceSetting(course.slug, { usd: Math.round(usd * 100) / 100, inr: Math.round(inr) })
    }
    return NextResponse.json({ success: true, prices: await coursePriceList() })
  } catch (e) {
    console.error('price save failed', e)
    return NextResponse.json({ error: 'Could not save the price' }, { status: 500 })
  }
}
