'use client'

import { ExternalLink } from 'lucide-react'
import { AdminPage, DataError, DataTable, Loading, Section, Tile, TileRow, btn, small } from '@/components/admin/ui'
import { RankedBars } from '@/components/admin/charts'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, istDate } from '@/components/admin/dashboard/kit'
import { inRange } from '@/lib/ist-range'

interface Cert { certId: string; recipientName: string; recipientEmail: string; workshopTitle: string; workshopSlug: string; issueDate: string; verifyUrl: string; status: string; createdAt: string }
interface CertData { summary: { total: number; staffOrTest: number; issued: number; revoked: number; uniqueLearners: number; past7: number; past30: number }; perCourse: Array<{ slug: string; title: string; count: number }>; recent: Cert[] }

/** Certificates issued to learners. Staff and test accounts are left out (src/lib/audience.ts); days are India days. */
export default function CertificatesPage() {
  const { period, setPeriod, range, label } = usePeriod(30)
  const { data, error, loading, readAt, reload } = useFigures<CertData>('/api/admin/certificates', {})
  const inPeriod = (data?.recent || []).filter(c => inRange(c.createdAt || c.issueDate, range))
  const s = data?.summary
  return (
    <AdminPage title="Certificates" description="Certificates issued to learners. Staff and test accounts are not counted." asOf={readAt}
      actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {error && <DataError what="the certificates" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading tiles={4} rows={2} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label="Issued, all time" value={s?.issued ?? 0} error={!!error && !data} note={s?.staffOrTest ? `${s.staffOrTest} staff or test left out` : undefined} />
            <Tile label="Different learners" value={s?.uniqueLearners ?? 0} error={!!error && !data} />
            <Tile label={`Issued · ${label.toLowerCase()}`} value={inPeriod.filter(c => c.status !== 'revoked').length} error={!!error && !data} note="Of the latest 100" />
            <Tile label="Revoked" value={s?.revoked ?? 0} error={!!error && !data} />
          </TileRow>
          <div className="grid lg:grid-cols-2 gap-4">
            <Section title="Issued by course" description="All time">
              <RankedBars items={(data?.perCourse || []).map(c => [c.title || c.slug, c.count] as const)} empty="No certificates yet." />
            </Section>
            <Section title="Recent certificates" description={label}>
              <DataTable rows={inPeriod} rowKey={c => c.certId} csvName="certificates" pageSize={10}
                empty={`No certificates · ${label.toLowerCase()}.`}
                columns={[
                  { key: 'name', header: 'Learner', cell: c => c.recipientName, value: c => c.recipientName },
                  { key: 'course', header: 'Course', cell: c => c.workshopTitle || c.workshopSlug, value: c => c.workshopTitle || c.workshopSlug },
                  { key: 'date', header: 'Date', cell: c => istDate(c.createdAt || c.issueDate), value: c => c.createdAt || c.issueDate },
                  { key: 'verify', header: '', cell: c => c.verifyUrl ? <a href={c.verifyUrl} target="_blank" rel="noopener noreferrer" className={`${btn} ${small}`} title="Open the verify page"><ExternalLink className="w-3.5 h-3.5" /></a> : null, value: c => c.verifyUrl },
                ]} />
            </Section>
          </div>
        </div>
      )}
    </AdminPage>
  )
}
