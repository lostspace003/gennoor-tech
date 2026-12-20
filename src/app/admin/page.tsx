'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { FileText, RefreshCw } from 'lucide-react'
import { AdminPage, DataError, Loading, Section, Tile, TileRow, ask, btn, btnPrimary, changePct, EmptyState } from '@/components/admin/ui'
import { AreaChart, Funnel, StackedBar, byDayPoints } from '@/components/admin/charts'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, istDate } from '@/components/admin/dashboard/kit'
import { series, type TrafficData } from '@/components/admin/dashboard/traffic'
import LiveVisitorsTile from '@/components/admin/dashboard/LiveVisitors'
import CrmStatsTile from '@/components/admin/CrmStatsTile'
import GennoorCareTile from '@/components/admin/GennoorCareTile'
import { inRange } from '@/lib/ist-range'
import { isStaffOrTest } from '@/lib/audience'

/**
 * The admin Overview (audit 2026-12-14): the business at a glance for a period of India days. It was a 2,310-line
 * page of sixteen tabs; each tab is its own page now (Traffic, SEO health, Indexing, Calls & bookings, Email log,
 * Certificates, Course feedback, Setup, Storage, Auth log) and this page keeps only the headline figures.
 *
 * Every figure says when it was read; a source that could not be read says so, never 0. Days are India days and
 * "7 days" is today and the six days before. Staff and test accounts are not counted.
 */
export default function AdminOverview() {
  const { status } = useSession()
  const { period, setPeriod, range, label, body } = usePeriod(7)
  const { data, error, loading, readAt, reload } = useFigures<TrafficData>('/api/admin/analytics', body)
  const [bookings, setBookings] = useState<{ rows: Array<{ email: string; date: string; createdAt: string; status: string }> | null; error: string }>({ rows: null, error: '' })
  const [report, setReport] = useState<{ busy: boolean; msg?: string; ok?: boolean }>({ busy: false })

  // The sign-in is recorded in the auth log once per visit of the Overview (as the old dashboard did)
  useEffect(() => {
    if (status !== 'authenticated') return
    try { if (sessionStorage.getItem('admin-signin-logged')) return; sessionStorage.setItem('admin-signin-logged', '1') } catch { /* no storage: log anyway */ }
    fetch('/api/admin/auth-log', { method: 'POST' }).catch(() => { /* the log is a record, not a figure */ })
  }, [status])

  const loadBookings = () => {
    fetch('/api/bookings/appointments', { cache: 'no-store' })
      .then(async r => { if (!r.ok) throw new Error(`the server answered ${r.status}`); const d = await r.json(); setBookings({ rows: d.appointments || [], error: '' }) })
      .catch(e => setBookings(b => ({ rows: b.rows, error: e instanceof Error ? e.message : 'no answer' })))
  }
  useEffect(loadBookings, [])

  async function emailReport() {
    if (report.busy || !(await ask({ title: "Email today's report now?", body: "Today's report is made and emailed to the report recipients.", yes: 'Email it' }))) return
    setReport({ busy: true })
    try {
      const r = await fetch('/api/admin/daily-report', { method: 'POST' })
      const j = await r.json().catch(() => ({}))
      setReport({ busy: false, ok: r.ok, msg: r.ok ? 'Report sent by email.' : (j.error || 'The report could not be sent.') })
    } catch { setReport({ busy: false, ok: false, msg: 'The report could not be sent.' }) }
  }

  const t = data?.traffic
  const p = data?.previous
  const trafficFailed = !!data && !t
  const enquiriesFailed = !!data && !data.enquiries
  const failedSources = data?.errors || []
  const bookingRows = (bookings.rows || []).filter(b => !isStaffOrTest(b.email) && (inRange(b.createdAt, range) || inRange(b.date, range)))
  const botQuery = 'from' in body ? `from=${body.from}&to=${body.to}` : `days=${body.days}`

  return (
    <AdminPage title="Dashboard" description={`The business at a glance · ${label}. Days are India days.`} asOf={readAt}
      meta={report.msg ? <span role="status" className={report.ok ? 'text-emerald-700' : 'text-red-700'}>{report.msg}</span> : undefined}
      actions={<>
        <PeriodPicker value={period} onChange={setPeriod} />
        <button type="button" onClick={() => { reload(); loadBookings() }} disabled={loading} className={btn} aria-label="Read the figures again"><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
        <button type="button" onClick={emailReport} disabled={report.busy} className={btnPrimary} title="Make today's report and email it with the Excel file"><FileText className="w-3.5 h-3.5" />{report.busy ? 'Making the report…' : "Email today's report"}</button>
      </>}>
      {error && <DataError what="the website figures" detail={error} onRetry={reload} />}
      {failedSources.length > 0 && <DataError what={failedSources.join(', ')} onRetry={reload} />}
      {bookings.error && <DataError what="the bookings" detail={bookings.error} onRetry={loadBookings} />}

      {loading && !data ? <Loading tiles={8} rows={2} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label="Page views" info="Views of public pages. Staff, the admin centre and test hosts are not counted." value={t?.totals.views.toLocaleString() ?? 0} error={trafficFailed}
              delta={changePct(t?.totals.views, p?.views)} spark={series(t?.viewsByDate)} note="vs the period before" />
            <Tile label="Visitors" info="Different browsers that opened a public page." value={t?.totals.visitors.toLocaleString() ?? 0} error={trafficFailed}
              delta={changePct(t?.totals.visitors, p?.visitors)} spark={series(t?.visitorsByDate)} note={t ? `${t.newVisitors} new · ${t.returningVisitors} returning` : undefined} />
            <Tile label="Sessions" info="Visits: a gap of 30 minutes starts a new one." value={t?.totals.sessions.toLocaleString() ?? 0} error={trafficFailed}
              delta={changePct(t?.totals.sessions, p?.sessions)} spark={series(t?.sessionsByDate)} note={t ? `${t.bounceRate}% left after one page` : undefined} />
            <Tile label="Enquiries" info="Real enquiries only: contact, training, certification, custom training, proof of concept and call bookings. Workshop, webinar and newsletter sign-ups, outline downloads and unsubscribes are not enquiries." value={data?.enquiries?.total ?? 0} error={enquiriesFailed}
              delta={changePct(data?.enquiries?.total, data?.enquiries?.previous)} spark={series(data?.enquiries?.byDate)} note={<Link href="/crm/enquiries" className="underline">Open enquiries</Link>} />
          </TileRow>
          <TileRow>
            <Tile label="Bookings" info="Microsoft Bookings appointments asked for or held in the period (India days). Staff and test bookings are not counted." value={bookingRows.length} loading={!bookings.rows && !bookings.error} error={!bookings.rows && !!bookings.error}
              note={bookings.rows ? `${bookingRows.filter(b => b.status === 'pending').length} waiting` : undefined} />
            <CrmStatsTile />
            <GennoorCareTile query={botQuery} />
            <LiveVisitorsTile />
          </TileRow>

          <div className="grid lg:grid-cols-2 gap-4">
            <Section title="Page views by day" description={label}>
              {t ? <AreaChart data={byDayPoints(t.viewsByDate)} empty="No page views in this period." /> : <EmptyState title="Could not load the page views." />}
            </Section>
            <Section title="From visit to enquiry" description="Different visitors at each step, in the period" info="All visitors, those who opened a services or training page, those who opened the calendar, and those who sent a real enquiry.">
              {data?.funnel ? <Funnel steps={data.funnel} /> : <EmptyState title="Could not load the visitor journey." />}
            </Section>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Section title="Enquiries by kind" description={label}>
              {data?.enquiries ? <StackedBar data={Object.entries(data.enquiries.byType).map(([name, value]) => ({ name, value }))} empty="No enquiries in this period." /> : <EmptyState title="Could not load the enquiries." />}
            </Section>
            <Section title="Latest enquiries" description={label} actions={<Link href="/crm/enquiries" className={btn}>All enquiries</Link>}>
              {!data?.enquiries ? <EmptyState title="Could not load the enquiries." /> : data.enquiries.recent.length === 0 ? <EmptyState title={`No enquiries · ${label.toLowerCase()}.`} /> : (
                <ul className="divide-y divide-gray-200 text-[13px]">
                  {data.enquiries.recent.slice(0, 8).map((e, i) => (
                    <li key={i} className="flex items-center gap-3 py-2">
                      <span className="w-36 shrink-0 truncate text-gray-500">{e.type}</span>
                      <span className="flex-1 min-w-0 truncate text-gray-900">{e.name || e.email}</span>
                      <span className="shrink-0 text-gray-500 tabular-nums">{istDate(e.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
          <p className="text-xs text-gray-500">
            More: <Link href="/admin/analytics/traffic" className="underline">Traffic</Link> · <Link href="/admin/bookings" className="underline">Calls &amp; bookings</Link> · <Link href="/admin/learners" className="underline">Learner analytics</Link> · <Link href="/admin/payments" className="underline">Payments</Link> · <Link href="/admin/channels" className="underline">YouTube, Instagram &amp; Threads</Link>
          </p>
        </div>
      )}
    </AdminPage>
  )
}
