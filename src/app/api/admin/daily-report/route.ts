import { NextRequest, NextResponse } from 'next/server'
import { istDay } from '@/lib/daily-report'
import { CC, makeDailyReport, ReportNotSent, sendDailyReport, TO } from '@/lib/daily-report-live'
import { verifyAdmin } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * The evening report (lib/daily-report.ts). Sent every evening at 19:30 India time by the site's own
 * heartbeat (lib/daily-runs.ts). This address is for a run started by hand: from the admin centre, or in GitHub.
 *   POST            (the schedule, or a signed-in admin) reads the day, sends the email with the Excel file
 *   POST ?dry=1     reads the day and answers with the numbers and the email, sending nothing
 *   POST ?day=YYYY-MM-DD   another day than today (India time)
 */
export async function POST(req: NextRequest) {
  // The schedule comes with the cron secret; a person comes from the admin centre's "Generate report" button
  const secret = process.env.CRM_CRON_SECRET
  const byCron = !!secret && req.headers.get('x-cron-secret') === secret
  if (!byCron && !(await verifyAdmin(req)).authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const wanted = req.nextUrl.searchParams.get('day') || ''
    const day = /^\d{4}-\d{2}-\d{2}$/.test(wanted) ? wanted : istDay(Date.now())
    if (req.nextUrl.searchParams.get('dry') === '1') {
      const report = await makeDailyReport(day)
      return NextResponse.json({ day, subject: report.subject, totals: report.totals, html: report.html, to: TO.length, cc: CC.length })
    }
    return NextResponse.json({ success: true, ...(await sendDailyReport(day)) })
  } catch (e) {
    if (e instanceof ReportNotSent) return NextResponse.json({ error: e.message, totals: e.totals }, { status: 502 })
    console.error('daily report failed', e)
    return NextResponse.json({ error: 'The report could not be made' }, { status: 500 })
  }
}
