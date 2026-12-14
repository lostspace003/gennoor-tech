'use client'

import { useState } from 'react'
import { AdminPage, DataError, DataTable, Loading, Section, Segmented, Tile, TileRow, Pill } from '@/components/admin/ui'
import { RankedBars } from '@/components/admin/charts'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, istDateTime } from '@/components/admin/dashboard/kit'

interface EmailLog { rowKey: string; to: string; from: string; subject: string; status: string; error?: string; source?: string; createdAt: string }
interface EmailData { logs: EmailLog[]; totalSent: number; totalFailed: number; uniqueRecipients: number; total: number; bySource: Record<string, number> }

type Filter = 'all' | 'sent' | 'failed'

/**
 * Every email the site sent, from the EmailLogs table. `source` says which sender logged it (the website's own mail,
 * the CRM, the weekly email...). Days are India days.
 */
export default function EmailLogPage() {
  const { period, setPeriod, label, body } = usePeriod(7)
  const [filter, setFilter] = useState<Filter>('all')
  const { data, error, loading, readAt, reload } = useFigures<EmailData>('/api/admin/email-logs', body)
  const logs = data?.logs || []
  const shown = filter === 'all' ? logs : logs.filter(l => l.status === filter)
  const failed = !!error && !data
  return (
    <AdminPage title="Email log" description="Every email the website logged as sent or failed, and which part of the site sent it." asOf={readAt}
      actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {error && <DataError what="the email log" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading tiles={4} rows={3} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label="Sent" value={data?.totalSent ?? 0} error={failed} note={label} />
            <Tile label="Failed" value={data?.totalFailed ?? 0} error={failed} />
            <Tile label="Different recipients" value={data?.uniqueRecipients ?? 0} error={failed} />
            <Tile label="All logged" value={data?.total ?? 0} error={failed} />
          </TileRow>
          <Section title="By sender" description="Which part of the site sent them">
            <RankedBars items={Object.entries(data?.bySource || {}).sort((a, b) => b[1] - a[1])} empty="No emails in this period." />
          </Section>
          <Section title="Emails" description={label} actions={
            <Segmented<Filter> ariaLabel="Which emails" value={filter} onChange={setFilter}
              options={[{ key: 'all', label: 'All', count: logs.length }, { key: 'sent', label: 'Sent', count: data?.totalSent ?? 0 }, { key: 'failed', label: 'Failed', count: data?.totalFailed ?? 0 }]} />
          }>
            <DataTable rows={shown} rowKey={(l, i) => l.rowKey || String(i)} csvName={`emails-${filter}`} empty={`No emails · ${label.toLowerCase()}.`}
              columns={[
                { key: 'status', header: 'Status', cell: l => <Pill tone={l.status === 'sent' ? 'good' : 'bad'}>{l.status}</Pill>, value: l => l.status },
                { key: 'to', header: 'To', cell: l => <span className="block max-w-[200px] truncate" title={l.to}>{l.to}</span>, value: l => l.to },
                { key: 'subject', header: 'Subject', cell: l => <span className="block max-w-[320px] truncate" title={l.subject}>{l.subject}{l.error ? <span className="block text-xs text-red-700 truncate">{l.error}</span> : null}</span>, value: l => l.subject },
                { key: 'source', header: 'Sender', cell: l => <span className="text-xs text-gray-600">{l.source || 'website'}</span>, value: l => l.source || 'website' },
                { key: 'when', header: 'When (IST)', cell: l => istDateTime(l.createdAt), value: l => l.createdAt },
              ]} />
          </Section>
        </div>
      )}
    </AdminPage>
  )
}
