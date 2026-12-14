import { describe, expect, it } from 'vitest'
import { addDays, dayOf, daysBetween, inRange, istHour, istStamp, lastDaysIST, previousRange, rangeFromParams, rangeIST, utcPartitions } from '../ist-range'
import { isStaffOrTest, realPeople } from '../audience'
import { isPaidCustomer, purchaseKind, purchaseLabel, razorpayMode, revenue, weekendMoneyRow, type MoneyRow } from '../revenue'
import { botFigures, isRealEnquiry, realEnquiries } from '../admin-figures'
import { TZ_COUNTRY } from '../tz-country'

// 14 Dec 2026 03:58 UTC = 09:28 IST (the audit's snapshot time)
const NOW = Date.parse('2026-12-14T03:58:00Z')

describe('IST date range', () => {
  it('cuts days at India midnight, not UTC midnight', () => {
    expect(dayOf('2026-12-13T18:29:59Z')).toBe('2026-12-13') // 23:59:59 IST
    expect(dayOf('2026-12-13T18:30:00Z')).toBe('2026-12-14') // 00:00 IST
    expect(dayOf('2026-12-14T03:58:00Z')).toBe('2026-12-14')
    expect(dayOf('not a date')).toBe('')
    expect(dayOf(undefined)).toBe('')
  })
  it('"Today" is the India day, even before 05:30 IST', () => {
    const early = Date.parse('2026-12-13T19:00:00Z') // 00:30 IST on 14 Dec, still 13 Dec in UTC
    const r = lastDaysIST(1, early)
    expect(r).toMatchObject({ from: '2026-12-14', to: '2026-12-14', days: 1 })
    expect(r.startIso).toBe('2026-12-13T18:30:00.000Z')
    expect(r.endIso).toBe('2026-12-14T18:30:00.000Z')
  })
  it('"7 days" is exactly seven India days, today included', () => {
    const r = lastDaysIST(7, NOW)
    expect(r).toMatchObject({ from: '2026-12-08', to: '2026-12-14', days: 7 })
    expect(daysBetween(r.from, r.to)).toHaveLength(7)
  })
  it('the previous period has the same length and ends the day before', () => {
    expect(previousRange(lastDaysIST(7, NOW))).toMatchObject({ from: '2026-12-01', to: '2026-12-07', days: 7 })
  })
  it('reads ?days= and ?from&to, swaps reversed days and falls back on junk', () => {
    expect(rangeFromParams(new URLSearchParams('days=30'), 7, NOW)).toMatchObject({ from: '2026-11-15', to: '2026-12-14', days: 30 })
    expect(rangeFromParams(new URLSearchParams('from=2026-12-10&to=2026-12-01'), 7, NOW)).toMatchObject({ from: '2026-12-01', to: '2026-12-10', days: 10 })
    expect(rangeFromParams(new URLSearchParams('days=abc'), 7, NOW)).toMatchObject({ days: 7 })
    expect(rangeIST('x', 'y', NOW)).toMatchObject({ from: '2026-12-14', to: '2026-12-14' })
  })
  it('names the UTC partitions an IST range touches', () => {
    expect(utcPartitions(rangeIST('2026-12-12', '2026-12-13'))).toEqual({ first: '2026-12-11', last: '2026-12-13' })
  })
  it('in range, hours and stamps in IST', () => {
    expect(inRange('2026-12-13T19:00:00Z', { from: '2026-12-14', to: '2026-12-14' })).toBe(true)
    expect(inRange('2026-12-13T18:00:00Z', { from: '2026-12-14', to: '2026-12-14' })).toBe(false)
    expect(istHour('2026-12-14T03:58:00Z')).toBe(9)
    expect(istStamp(NOW)).toBe('14 Dec 09:28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('staff and test exclusion', () => {
  it('leaves out our own domain, everyone on the sign-in list and test domains', () => {
    expect(isStaffOrTest('admin@gennoor.com', [])).toBe(true)
    expect(isStaffOrTest('Somebody@Gennoor.com ', [])).toBe(true)
    expect(isStaffOrTest('luthermarak@gennoor.com', [])).toBe(true)
    expect(isStaffOrTest('x@example.com', [])).toBe(true)
  })
  it('reads the TEST_EMAILS list: whole addresses and "@domain" entries', () => {
    expect(isStaffOrTest('owner.test@gmail.com', ['owner.test@gmail.com'])).toBe(true)
    expect(isStaffOrTest('a@qa.example.net', ['@qa.example.net'])).toBe(true)
    expect(isStaffOrTest('a@example.net', ['@qa.example.net'])).toBe(false)
  })
  it('keeps real learners, and junk is not staff', () => {
    expect(isStaffOrTest('asha@company.in', [])).toBe(false)
    expect(isStaffOrTest('', [])).toBe(false)
    expect(isStaffOrTest('not-an-address', [])).toBe(false)
    expect(realPeople([{ e: 'asha@company.in' }, { e: 'admin@gennoor.com' }], r => r.e)).toEqual([{ e: 'asha@company.in' }])
  })
})

describe('revenue: paid vs coupon vs test (owner rule 14 Dec 2026)', () => {
  const notStaff = (e: unknown) => String(e).endsWith('@gennoor.com')
  const paidUsd: MoneyRow = { email: 'a@x.in', amount: 19.99, currency: 'USD', paymentId: 'pay_Live1', mode: 'live', at: '2026-12-12T06:00:00Z' }
  const paidInr: MoneyRow = { email: 'b@x.in', amount: 849, currency: 'INR', paymentId: 'pay_Live2', at: '2026-12-13T06:00:00Z' }
  const coupon: MoneyRow = { email: 'c@x.in', amount: 0, currency: 'USD', paymentId: '', coupon: 'FULL100', at: '2026-12-12T06:00:00Z' }
  const test: MoneyRow = { email: 'd@x.in', amount: 19.99, currency: 'USD', paymentId: 'pay_T1', mode: 'test', at: '2026-12-12T06:00:00Z' }
  const staff: MoneyRow = { email: 'admin@gennoor.com', amount: 19.99, currency: 'USD', paymentId: 'pay_S', at: '2026-12-12T06:00:00Z' }

  it('a 100% coupon enrolment adds 0 to revenue, payments, payers and paid customers', () => {
    const r = revenue([coupon], undefined, notStaff)
    expect(r).toMatchObject({ paid: 0, payers: 0, usd: 0, inr: 0, coupon: 1, couponPeople: 1, test: 0 })
    expect(Object.keys(r.byDay)).toHaveLength(0)
    expect(isPaidCustomer(coupon, notStaff)).toBe(false)
    expect(purchaseKind(coupon)).toBe('coupon')
    expect(purchaseLabel(coupon)).toBe('Coupon enrolment')
  })
  it('the audit case: 8 coupon grants are 0 payments, not 8', () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ ...coupon, email: `l${i}@x.in` }))
    expect(revenue(rows, undefined, notStaff)).toMatchObject({ paid: 0, usd: 0, inr: 0, coupon: 8 })
  })
  it('a coupon row that says an amount but carries no payment id is still not money', () => {
    expect(purchaseKind({ ...coupon, amount: 19.99 })).toBe('coupon')
  })
  it('counts real money once per row, by currency and India day; tests and staff apart', () => {
    const r = revenue([paidUsd, paidInr, coupon, test, staff], undefined, notStaff)
    expect(r).toMatchObject({ paid: 2, payers: 2, usd: 19.99, inr: 849, coupon: 1, test: 1, staff: 1 })
    expect(r.byDay['2026-12-12']).toEqual({ usd: 19.99, inr: 0, paid: 1 })
    expect(isPaidCustomer(paidUsd, notStaff)).toBe(true)
    expect(isPaidCustomer(staff, notStaff)).toBe(false)
    expect(purchaseLabel(test)).toBe('Test payment')
    expect(purchaseKind({ ...paidUsd, mode: undefined, paymentId: 'pay_test_abc' })).toBe('test')
  })
  it('a person who paid once and used a coupon once is a payer, not a coupon person', () => {
    const r = revenue([paidUsd, { ...coupon, email: paidUsd.email }], undefined, notStaff)
    expect(r).toMatchObject({ payers: 1, couponPeople: 0, coupon: 1 })
  })
  it('keeps only rows inside an India-day range', () => {
    expect(revenue([paidUsd, paidInr], { from: '2026-12-13', to: '2026-12-13' }, notStaff)).toMatchObject({ paid: 1, inr: 849, usd: 0 })
  })
  it('AI Weekend: a seat marked paid by hand is money; a seat with nothing to pay is a coupon; unpaid is nothing', () => {
    expect(purchaseKind(weekendMoneyRow({ email: 'w@x.in', payment: 'paid', fee: 4999, currency: 'INR', paidAt: '2026-12-10T06:00:00Z' })!)).toBe('paid')
    expect(purchaseKind(weekendMoneyRow({ email: 'w@x.in', payment: 'paid', fee: 0, coupon: 'FULL' })!)).toBe('coupon')
    expect(weekendMoneyRow({ email: 'w@x.in', payment: 'pending', fee: 4999 })).toBeNull()
  })
  it('tells a live Razorpay key from a test key', () => {
    expect(razorpayMode('rzp_live_abc')).toBe('live')
    expect(razorpayMode('rzp_test_abc')).toBe('test')
    expect(razorpayMode(undefined)).toBe('test')
  })
})

describe('enquiries are real enquiry types only', () => {
  const notStaff = (e: unknown) => String(e).endsWith('@gennoor.com')
  const rows = [
    { type: 'ContactEnquiry', email: 'a@x.in', createdAt: '2026-12-12T05:00:00Z' },
    { type: 'ClaudeCoworkRegistration', email: 'b@x.in', createdAt: '2026-12-12T05:00:00Z' },
    { type: 'NewsletterSubscription', email: 'c@x.in', createdAt: '2026-12-12T05:00:00Z' },
    { type: 'OutlineDownload', email: 'd@x.in', createdAt: '2026-12-12T05:00:00Z' },
    { type: 'Unsubscribe', email: 'e@x.in', createdAt: '2026-12-12T05:00:00Z' },
    { partitionKey: 'TrainingEnquiry', email: 'f@x.in', createdAt: '2026-11-12T05:00:00Z' },
    { type: 'ExpertCallBooking', email: 'admin@gennoor.com', createdAt: '2026-12-12T05:00:00Z' },
  ]
  it('sign-ups, downloads and unsubscribes are not enquiries; staff are left out', () => {
    expect(realEnquiries(rows, undefined, notStaff).map(r => r.type ?? r.partitionKey)).toEqual(['ContactEnquiry', 'TrainingEnquiry'])
    expect(isRealEnquiry('Unsubscribe')).toBe(false)
    expect(isRealEnquiry('CertificationEnquiry')).toBe(true)
  })
  it('a range keeps the India days asked for', () => {
    expect(realEnquiries(rows, { from: '2026-12-08', to: '2026-12-14' }, notStaff)).toHaveLength(1)
  })
})

describe('GennoorCare counts conversations, not messages', () => {
  const logs = [
    { at: '2026-12-13T10:00:00Z', sessionId: 's1', q: 'Hi' },
    { at: '2026-12-13T10:01:00Z', sessionId: 's1', q: 'Prices?' },
    { at: '2026-12-13T10:02:00Z', sessionId: 's1', q: '[lead captured]', leadCaptured: true },
    { at: '2026-12-13T11:00:00Z', sessionId: 's2', q: 'AI-103?' },
    { at: '2026-12-13T12:00:00Z', sessionId: 'anon', q: 'Hello' },
    { at: '2026-12-01T12:00:00Z', sessionId: 's9', q: 'old' },
  ]
  it('three messages and a lead in one session are one conversation; the lead row is not a chat', () => {
    expect(botFigures(logs)).toEqual({ conversations: 4, questions: 5, leads: 1 })
    expect(botFigures(logs, { from: '2026-12-13', to: '2026-12-13' })).toEqual({ conversations: 3, questions: 4, leads: 1 })
  })
})

describe('country from the device time zone', () => {
  it('maps zones and their old names to countries', () => {
    expect(TZ_COUNTRY['Asia/Kolkata']).toBe('IN')
    expect(TZ_COUNTRY['Asia/Calcutta']).toBe('IN')
    expect(TZ_COUNTRY['Europe/London']).toBe('GB')
    expect(TZ_COUNTRY['America/New_York']).toBe('US')
    expect(TZ_COUNTRY['Etc/UTC']).toBeUndefined()
  })
})
