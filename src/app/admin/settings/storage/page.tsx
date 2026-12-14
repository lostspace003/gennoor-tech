'use client'

import { AdminPage, DataError, DataTable, Loading, Section, Tile, TileRow, Pill } from '@/components/admin/ui'
import { BarChart, RankedBars } from '@/components/admin/charts'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, formatBytes, istDate } from '@/components/admin/dashboard/kit'
import { inRange } from '@/lib/ist-range'

interface ContainerStats { name: string; blobCount: number; totalSizeBytes: number; lastModified: string }
interface BlobInfo { name: string; containerName: string; size: number; contentType: string; lastModified: string }

/** What the website keeps in Azure Blob storage. */
export default function StoragePage() {
  const { period, setPeriod, range, label } = usePeriod(30)
  const { data, error, loading, readAt, reload } = useFigures<{ containers: ContainerStats[]; recentBlobs: BlobInfo[] }>('/api/admin/storage', {})
  const containers = data?.containers || []
  const recent = (data?.recentBlobs || []).filter(b => inRange(b.lastModified, range))
  const failed = !!error && !data
  return (
    <AdminPage title="Storage" description="Files the website keeps in Azure Blob storage, by container." asOf={readAt} actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {error && <DataError what="the storage figures" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading tiles={4} rows={2} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label="Files" value={containers.reduce((a, c) => a + c.blobCount, 0).toLocaleString()} error={failed} />
            <Tile label="Total size" value={formatBytes(containers.reduce((a, c) => a + c.totalSizeBytes, 0))} error={failed} />
            <Tile label="Containers" value={containers.length} error={failed} />
            <Tile label={`Changed · ${label.toLowerCase()}`} value={recent.length} error={failed} note="Of the latest files" />
          </TileRow>
          <div className="grid md:grid-cols-2 gap-4">
            <Section title="Size by container" description="Kilobytes"><BarChart data={containers.map(c => ({ name: c.name, value: Math.round(c.totalSizeBytes / 1024) }))} unit=" KB" empty="No containers." /></Section>
            <Section title="Files by container"><RankedBars items={containers.map(c => [c.name, c.blobCount] as const).sort((a, b) => b[1] - a[1])} empty="No containers." format={n => n.toLocaleString()} /></Section>
          </div>
          <Section title="Recent files" description={label}>
            <DataTable rows={recent} rowKey={(b, i) => `${b.containerName}/${b.name}/${i}`} csvName="storage-files" empty={`No files changed · ${label.toLowerCase()}.`}
              columns={[
                { key: 'name', header: 'File', cell: b => <span className="block max-w-[320px] truncate" title={b.name}>{b.name}</span>, value: b => b.name },
                { key: 'c', header: 'Container', cell: b => <Pill tone="accent">{b.containerName}</Pill>, value: b => b.containerName },
                { key: 'size', header: 'Size', numeric: true, cell: b => formatBytes(b.size), value: b => b.size },
                { key: 'when', header: 'Changed', cell: b => istDate(b.lastModified), value: b => b.lastModified },
              ]} />
          </Section>
        </div>
      )}
    </AdminPage>
  )
}
