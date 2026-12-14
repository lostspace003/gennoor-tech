'use client'

import { AdminPage, DataError, DataTable, Loading, Section, Tile, TileRow } from '@/components/admin/ui'
import { RankedBars, StackedBar } from '@/components/admin/charts'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, istDate } from '@/components/admin/dashboard/kit'
import { inRange } from '@/lib/ist-range'

interface Reg { fullName: string; email: string; country: string; timeZone: string; role: string; company: string; biggestWorkflow: string; createdAt: string }

const tally = (rows: Reg[], key: (r: Reg) => string) => {
  const o: Record<string, number> = {}
  for (const r of rows) { const k = key(r); if (k) o[k] = (o[k] || 0) + 1 }
  return Object.entries(o).sort((a, b) => b[1] - a[1])
}

/** Sign-ups for the Claude Cowork workshop (kept apart from enquiries: a sign-up is not an enquiry). */
export default function CoworkPage() {
  const { period, setPeriod, range, label } = usePeriod(90)
  const { data, error, loading, readAt, reload } = useFigures<{ total: number; registrations: Reg[] }>('/api/admin/cowork-registrations', {})
  const regs = (data?.registrations || []).filter(r => inRange(r.createdAt, range))
  const countries = tally(regs, r => r.country)
  const zones = tally(regs, r => r.timeZone)
  const failed = !!error && !data
  return (
    <AdminPage title="Claude workshop sign-ups" description="People who registered for the Claude Cowork workshop. Staff and test accounts are left out." asOf={readAt}
      actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {error && <DataError what="the workshop sign-ups" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading tiles={4} rows={2} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label={`Sign-ups · ${label.toLowerCase()}`} value={regs.length} error={failed} note={data ? `${data.total} in the last year` : undefined} />
            <Tile label="Countries" value={countries.length} error={failed} />
            <Tile label="Time zones" value={zones.length} error={failed} info="How many different time zones the people are in: helps pick a session time." />
            <Tile label="Gave a company" value={regs.filter(r => r.company).length} error={failed} />
          </TileRow>
          <div className="grid lg:grid-cols-2 gap-4">
            <Section title="By country" description={label}><StackedBar data={countries.map(([name, value]) => ({ name, value }))} empty="No sign-ups in this period." /></Section>
            <Section title="By time zone" description={label}><RankedBars items={zones} empty="No sign-ups in this period." /></Section>
          </div>
          <Section title="All sign-ups" description={label}>
            <DataTable rows={regs} rowKey={(r, i) => `${r.email}-${i}`} csvName="claude-workshop-sign-ups" empty={`No sign-ups · ${label.toLowerCase()}.`}
              columns={[
                { key: 'name', header: 'Name', cell: r => r.fullName, value: r => r.fullName },
                { key: 'email', header: 'Email', cell: r => r.email, value: r => r.email },
                { key: 'country', header: 'Country', cell: r => r.country || '-', value: r => r.country },
                { key: 'tz', header: 'Time zone', cell: r => <span className="text-xs text-gray-500">{r.timeZone || '-'}</span>, value: r => r.timeZone },
                { key: 'role', header: 'Role', cell: r => r.role || '-', value: r => r.role },
                { key: 'company', header: 'Company', cell: r => r.company || '-', value: r => r.company },
                { key: 'date', header: 'Date', cell: r => istDate(r.createdAt), value: r => r.createdAt },
              ]} />
          </Section>
        </div>
      )}
    </AdminPage>
  )
}
