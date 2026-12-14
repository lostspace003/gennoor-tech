'use client'

import { AdminPage, DataError, DataTable, Loading, Section, Tile, TileRow } from '@/components/admin/ui'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, istDateTime } from '@/components/admin/dashboard/kit'
import { inRange } from '@/lib/ist-range'

interface AuthLogEntry { rowKey: string; email: string; name?: string; ip: string; userAgent: string; loginAt: string }

/** Who signed in to the admin centre, and from where. */
export default function AuthLogPage() {
  const { period, setPeriod, range, label } = usePeriod(30)
  const { data, error, loading, readAt, reload } = useFigures<{ logs: AuthLogEntry[] }>('/api/admin/auth-log')
  const all = data?.logs || []
  const rows = all.filter(l => inRange(l.loginAt, range))
  const failed = !!error && !data
  return (
    <AdminPage title="Auth log" description="Sign-ins to the admin centre." asOf={readAt} actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {error && <DataError what="the sign-in log" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading tiles={4} rows={3} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label={`Sign-ins · ${label.toLowerCase()}`} value={rows.length} error={failed} />
            <Tile label="Different people" value={new Set(rows.map(l => l.email)).size} error={failed} />
            <Tile label="Different IP addresses" value={new Set(rows.map(l => l.ip)).size} error={failed} />
            <Tile label="All recorded" value={all.length} error={failed} />
          </TileRow>
          <Section title="Sign-in history" description={label} flush>
            <div className="p-4">
              <DataTable rows={rows} rowKey={(l, i) => l.rowKey || String(i)} csvName="admin-sign-ins" empty={`No sign-ins · ${label.toLowerCase()}.`}
                columns={[
                  { key: 'when', header: 'When (IST)', cell: l => istDateTime(l.loginAt), value: l => l.loginAt },
                  { key: 'who', header: 'Who', cell: l => l.name || l.email, value: l => l.email },
                  { key: 'ip', header: 'IP address', cell: l => <span className="font-mono text-xs">{l.ip}</span>, value: l => l.ip },
                  { key: 'ua', header: 'Browser', cell: l => <span className="block max-w-[420px] truncate text-xs text-gray-500" title={l.userAgent}>{l.userAgent}</span>, value: l => l.userAgent },
                ]} />
            </div>
          </Section>
        </div>
      )}
    </AdminPage>
  )
}
