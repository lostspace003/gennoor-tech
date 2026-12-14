'use client'

import { Tile } from '@/components/admin/ui'
import { useFigures } from '@/components/admin/dashboard/kit'

export interface Live { count: number; byPage: Array<{ page: string; hits: number }>; asOf?: string }

/** Visitors on the public site in the last five minutes (staff traffic left out); read every 30 seconds. */
export function useLiveVisitors() {
  return useFigures<Live>('/api/admin/live-visitors', undefined, { every: 30_000 })
}

export default function LiveVisitorsTile() {
  const { data, error } = useLiveVisitors()
  return (
    <Tile label="On the site now" info="Different visitors on the public site in the last five minutes. Read every 30 seconds."
      value={data?.count ?? 0} loading={!data && !error} error={!!error && !data}
      note={data?.byPage?.[0] ? <span className="truncate">Busiest: {data.byPage[0].page}</span> : 'Last 5 minutes'} />
  )
}
