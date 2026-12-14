/**
 * Money, counted one way everywhere (audit 2026-12-14, fix 3; owner rule 14 December 2026).
 *
 * A purchase row is one of three things:
 *   - paid:   real money received through Razorpay in live mode (amount > 0, a payment id, not test mode);
 *   - coupon: a course given through a coupon code with nothing to pay (amount 0). This is "coupon / granted
 *             access". It is NEVER revenue, never a payment, never a payer, never a paid customer and never part
 *             of a conversion rate;
 *   - test:   a payment made while Razorpay was in test mode (mode 'test', or a test payment id): never money.
 *
 * Staff and test accounts (src/lib/audience.ts) are left out of every figure. The Payments page, Paid customers,
 * Learner analytics, Autopilot analysis and the AI Weekend all call `revenue()`; nothing else adds money up.
 *
 * Plain functions over plain rows: the server and the browser share it.
 */
import { isStaffOrTest } from '@/lib/audience'
import { dayOf } from '@/lib/ist-range'

export type PurchaseKind = 'paid' | 'coupon' | 'test'

/** The fields of a purchase this file reads (LmsPurchases rows, AI Weekend registrations). */
export interface MoneyRow {
  email?: string
  amount?: number | string
  currency?: string
  paymentId?: string
  coupon?: string
  /** 'live' or 'test': written on every purchase from 14 December 2026. Older rows have none. */
  mode?: string
  /** Marked Paid by hand by staff (an AI Weekend seat paid by bank transfer): real money without a Razorpay id. */
  manual?: boolean
  at?: string
}

/** Razorpay's own test payments carry ids that say so; any row marked mode 'test' is one too. */
const TEST_PAYMENT = /^pay_test_|^test_/i

/** What a purchase row is: paid with real money, a coupon grant, or a test. */
export function purchaseKind(p: MoneyRow): PurchaseKind {
  if (String(p.mode || '').toLowerCase() === 'test' || TEST_PAYMENT.test(String(p.paymentId || ''))) return 'test'
  const amount = Number(p.amount || 0)
  if (!(Number.isFinite(amount) && amount > 0)) return 'coupon'
  if (!p.paymentId && !p.manual) return 'coupon' // nothing was charged through Razorpay or by hand: a grant
  return 'paid'
}

/** The Razorpay mode of a key id: rzp_live_... is live, anything else is test. */
export function razorpayMode(keyId: string | undefined | null): 'live' | 'test' {
  return /^rzp_live_/.test(String(keyId || '')) ? 'live' : 'test'
}

export interface Revenue {
  /** Real money: one row per purchase paid in live mode, by real people. */
  paid: number
  /** Different people who paid real money. */
  payers: number
  usd: number
  inr: number
  /** Courses given through a coupon (coupon / granted access): not money, not payments. */
  coupon: number
  /** Different people who got a course through a coupon and never paid. */
  couponPeople: number
  /** Test-mode payments, kept apart. */
  test: number
  /** Rows of staff and test accounts, left out of everything above. */
  staff: number
  /** Real money by India day. */
  byDay: Record<string, { usd: number; inr: number; paid: number }>
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Add up purchases. `range` (India days, both included) keeps only rows inside it; leave it out for all time.
 * `isStaff` can be swapped in a check; by default it is the shared staff and test list.
 */
export function revenue(rows: readonly MoneyRow[], range?: { from: string; to: string }, isStaff: (email: unknown) => boolean = isStaffOrTest): Revenue {
  const r: Revenue = { paid: 0, payers: 0, usd: 0, inr: 0, coupon: 0, couponPeople: 0, test: 0, staff: 0, byDay: {} }
  const payers = new Set<string>()
  const couponPeople = new Set<string>()
  for (const p of rows) {
    const day = dayOf(p.at)
    if (range && !(day && day >= range.from && day <= range.to)) continue
    const email = String(p.email || '').trim().toLowerCase()
    if (isStaff(email)) { r.staff++; continue }
    const kind = purchaseKind(p)
    if (kind === 'test') { r.test++; continue }
    if (kind === 'coupon') { r.coupon++; if (email) couponPeople.add(email); continue }
    const amount = Number(p.amount)
    const inr = String(p.currency || '').toUpperCase() === 'INR'
    r.paid++
    if (email) payers.add(email)
    if (inr) r.inr += amount; else r.usd += amount
    const d = (r.byDay[day] ||= { usd: 0, inr: 0, paid: 0 })
    d.paid++
    if (inr) d.inr += amount; else d.usd += amount
  }
  for (const e of payers) couponPeople.delete(e)
  r.payers = payers.size
  r.couponPeople = couponPeople.size
  r.usd = round2(r.usd)
  r.inr = Math.round(r.inr)
  return r
}

/** The label a purchase carries in tables and in the CRM: "Paid", "Coupon enrolment" or "Test payment". */
export function purchaseLabel(p: MoneyRow): string {
  const k = purchaseKind(p)
  return k === 'paid' ? 'Paid' : k === 'coupon' ? 'Coupon enrolment' : 'Test payment'
}

/** An AI Weekend registration as a money row: only seats marked Paid; a seat paid by hand counts as real money. */
export function weekendMoneyRow(r: { email?: string; payment?: string; fee?: number; currency?: string; paymentId?: string; paidAt?: string; at?: string; coupon?: string }): MoneyRow | null {
  if (r.payment !== 'paid') return null
  return { email: r.email, amount: r.fee, currency: r.currency || 'INR', paymentId: r.paymentId || '', coupon: r.coupon, manual: !r.paymentId, at: r.paidAt || r.at }
}

/** Is this row a paying customer? Only real money in live mode, by a real person. */
export function isPaidCustomer(p: MoneyRow, isStaff: (email: unknown) => boolean = isStaffOrTest): boolean {
  return purchaseKind(p) === 'paid' && !isStaff(p.email)
}
