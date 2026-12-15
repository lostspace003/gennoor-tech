import { getLeads } from '@/lib/crm/store'
import { getRegistrations } from '@/lib/weekend'
import { listPurchases } from '@/lib/lms-access'
import { getEnquiries } from '@/lib/azure-storage'
import { buildLearnerAnalytics } from '@/lib/learner-analytics'
import { sendEmail } from '@/lib/email-service'
import { syncReplies } from '@/lib/crm/reply-sync'
import { buildDailyReport, istDay } from '@/lib/daily-report'

/** The evening report with the real records. Server only. The counting is in ./daily-report.ts. */

const FROM = process.env.EMAIL_FROM_INFO || 'info@gennoor.com'
/** Who reads the evening report, and who is copied. Changed here, or with the two settings named. */
export const TO = (process.env.DAILY_REPORT_TO || 'yusufchaudhary@gennoor.com,jalalkhan@gennoor.com').split(',').map((s) => s.trim()).filter(Boolean)
export const CC = (process.env.DAILY_REPORT_CC || process.env.EMAIL_ADMIN || 'admin@gennoor.com').split(',').map((s) => s.trim()).filter(Boolean)

/** Reads the day (India time, YYYY-MM-DD) and makes the report. Sends nothing. */
export async function makeDailyReport(day: string) {
  // The mailboxes are looked at first, so a reply that came in this evening is in the report
  await syncReplies(true).catch(() => null)
  const [leads, registrations, purchases, enquiries, analytics] = await Promise.all([
    getLeads(),
    getRegistrations().catch(() => []),
    listPurchases().catch(() => []),
    getEnquiries(undefined, 3).catch(() => []),
    buildLearnerAnalytics({ from: day, to: day }).catch(() => null),
  ])
  const t = analytics?.totals
  const report = buildDailyReport({
    leads, registrations, purchases, enquiries,
    learners: t ? { active: t.activeInRange, lessons: t.lessonsInRange, enrolments: t.enrolmentsInRange, joined: t.joinedInRange, hours: t.hoursInRange } : null,
    newSubscribers: enquiries.filter((e) => e.type === 'NewsletterSubscription' && e.createdAt && istDay(e.createdAt) === day).length,
  }, day)
  return report
}

/** Today's report, or another day's, made and emailed. Throws when the email service does not take it. */
export async function sendDailyReport(day = istDay(Date.now())) {
  const report = await makeDailyReport(day)
  const r = await sendEmail({ to: TO, cc: CC, from: FROM, fromName: 'Gennoor Tech', subject: report.subject, html: report.html, attachments: [{ filename: report.filename, content: report.workbook, contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }] })
  if (!r.success) throw new ReportNotSent(`The email service did not take the report: ${r.error || 'unknown'}`, report.totals)
  return { day, totals: report.totals }
}

export class ReportNotSent extends Error {
  constructor(message: string, readonly totals: unknown) { super(message) }
}
