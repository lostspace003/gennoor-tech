'use client'

import { AdminPage, DataError, Loading, Section, Tile, TileRow, changePct, btn, EmptyState } from '@/components/admin/ui'
import { AreaChart, BarChart, RankedBars, StackedBar, byDayPoints } from '@/components/admin/charts'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures } from '@/components/admin/dashboard/kit'
import { countryName, series, type TrafficData } from '@/components/admin/dashboard/traffic'
import { useLiveVisitors } from '@/components/admin/dashboard/LiveVisitors'
import { RefreshCw } from 'lucide-react'

const COUNTRY_NOTE = "From the visitor's device time zone, since 14 Dec 2026; older views have no country. No IP address is looked up. Cities cannot be known this way, so they are not shown."

/**
 * Website traffic (audit 2026-12-14): page views, visitors and sessions by India day, where visitors come from,
 * what they open and when (IST hours). Staff traffic is never counted. The old Insights tab is gone: its figures
 * came from server telemetry (one masked IP a day, the server's own country) and were wrong.
 */
export default function TrafficPage() {
  const { period, setPeriod, label, body } = usePeriod(7)
  const { data, error, loading, readAt, reload } = useFigures<TrafficData>('/api/admin/analytics', body)
  const live = useLiveVisitors()
  const t = data?.traffic
  const p = data?.previous
  const failed = !!data && !t
  const short = (s: string) => (s.length > 48 ? `${s.slice(0, 47)}…` : s)

  return (
    <AdminPage title="Traffic" description={`Who visits the public website, from where, and what they read · ${label}.`} asOf={readAt}
      actions={<>
        <PeriodPicker value={period} onChange={setPeriod} />
        <button type="button" onClick={reload} disabled={loading} className={btn}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
      </>}>
      {error && <DataError what="the traffic figures" detail={error} onRetry={reload} />}
      {(data?.errors || []).length > 0 && <DataError what={(data?.errors || []).join(', ')} onRetry={reload} />}
      {loading && !data ? <Loading tiles={8} rows={3} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label="Page views" value={t?.totals.views.toLocaleString() ?? 0} error={failed} delta={changePct(t?.totals.views, p?.views)} spark={series(t?.viewsByDate)} note="vs the period before" />
            <Tile label="Visitors" value={t?.totals.visitors.toLocaleString() ?? 0} error={failed} delta={changePct(t?.totals.visitors, p?.visitors)} spark={series(t?.visitorsByDate)} note={t ? `${t.newVisitors} new · ${t.returningVisitors} returning` : undefined} />
            <Tile label="Sessions" value={t?.totals.sessions.toLocaleString() ?? 0} error={failed} delta={changePct(t?.totals.sessions, p?.sessions)} spark={series(t?.sessionsByDate)} note={t ? `${t.avgPagesPerSession} pages a session` : undefined} />
            <Tile label="On the site now" value={live.data?.count ?? 0} loading={!live.data && !live.error} error={!!live.error && !live.data} note="Last 5 minutes" />
          </TileRow>
          <TileRow>
            <Tile label="Average visit" info="From the first to the last page of a visit with two pages or more." value={t ? `${t.avgSessionDuration}s` : 0} error={failed} />
            <Tile label="Left after one page" info="Visits of a single page (bounce rate)." value={t ? `${t.bounceRate}%` : 0} error={failed} />
            <Tile label="Countries" info={COUNTRY_NOTE} value={t?.topCountries.length ?? 0} error={failed} note={t ? `${t.viewsWithCountry} of ${t.totals.views} views have one` : undefined} />
            <Tile label="Referring sites" info="Different websites that sent visitors." value={t?.referrerCount ?? 0} error={failed} />
          </TileRow>

          {t ? <>
            <div className="grid lg:grid-cols-2 gap-4">
              <Section title="Page views by day" description={label}><AreaChart data={byDayPoints(t.viewsByDate)} empty="No page views in this period." /></Section>
              <Section title="Sessions by day" description={label}><AreaChart data={byDayPoints(t.sessionsByDate)} empty="No sessions in this period." /></Section>
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              <Section title="Countries" description="Page views by country" info={COUNTRY_NOTE}>
                <RankedBars items={t.topCountries.map(([c, n]) => [countryName(c), n] as const)} empty="No page view in this period has a country yet." />
                <p className="mt-2 text-xs text-gray-500">{COUNTRY_NOTE}</p>
              </Section>
              <Section title="Traffic by hour" description="India time (IST), all days of the period">
                <BarChart data={t.hourlyTraffic.map(h => ({ name: `${String(h.hour).padStart(2, '0')}:00`, value: h.views }))} empty="No page views in this period." />
              </Section>
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              <Section title="Top pages" description="Most viewed"><RankedBars items={t.topPages.map(([pg, n]) => [short(pg), n] as const)} empty="No page views in this period." /></Section>
              <Section title="Landing pages" description="Where visits start"><RankedBars items={t.topLandingPages.map(([pg, n]) => [short(pg), n] as const)} empty="No visits in this period." /></Section>
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              <Section title="Time on page" description="Average seconds before the next page of the same visit">
                <RankedBars items={t.pagePerformance.filter(x => x.avgTime > 0).map(x => [short(x.page), x.avgTime] as const)} format={n => `${n}s`} empty="Not enough visits of two pages or more." />
              </Section>
              <Section title="Referring sites" description="Page views that came from another website"><RankedBars items={t.topReferrers} empty="No visits came from another website." /></Section>
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              <Section title="How visitors first found us" description="First touch, one per visitor"><StackedBar data={t.channels.map(([name, value]) => ({ name, value }))} empty="No visitors in this period." /></Section>
              <Section title="Engagement" description="Guide readers, buttons pressed, forms left half done">
                {!data?.behavior ? <EmptyState title="Could not load the behaviour events." /> : (
                  <div className="space-y-3 text-[13px] text-gray-700">
                    <p><span className="font-medium text-gray-900">Guide readers reaching </span>{data.behavior.scrollDepth.map(s => `${s.depth}%: ${s.readers}`).join(' · ')}</p>
                    <p><span className="font-medium text-gray-900">Buttons pressed most </span>{data.behavior.topCtas.length ? data.behavior.topCtas.slice(0, 5).map(([l, n]) => `${l} (${n})`).join(', ') : 'none in this period'}</p>
                    <p><span className="font-medium text-gray-900">Forms left at </span>{data.behavior.abandonedFields.length ? data.behavior.abandonedFields.slice(0, 5).map(([f, n]) => `${f} (${n})`).join(', ') : 'none in this period'}</p>
                  </div>
                )}
              </Section>
            </div>
            <Section title="On the site now" description="Pages open in the last five minutes, read every 30 seconds">
              {live.error && !live.data ? <EmptyState title="Could not load the live visitors." /> : <RankedBars items={(live.data?.byPage || []).map(x => [x.page, x.hits] as const)} empty="Nobody is on the site right now." />}
            </Section>
          </> : null}
        </div>
      )}
    </AdminPage>
  )
}
