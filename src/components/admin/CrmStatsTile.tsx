'use client'

import { useRouter } from 'next/navigation'
import { Tile } from '@/components/admin/ui'
import { useFigures } from '@/components/admin/dashboard/kit'

interface CrmToday { needsYou: number; replies: number; due: number; toStart: number; pool: number }

/**
 * The CRM on the Overview: the same counts as the CRM's own Today page for this desk (src/lib/crm/today.ts), read
 * from a read-only address that runs none of the CRM's syncs (audit 2026-12-14). Opens the CRM in the same frame.
 */
export default function CrmStatsTile() {
  const router = useRouter()
  const { data, error } = useFigures<CrmToday>('/api/admin/crm-today')
  return (
    <Tile label="CRM: needs you today" info="Replies to answer, conversations gone quiet and emails of the series to send, on your desk. The same count as the CRM's Today page."
      value={data?.needsYou ?? 0} loading={!data && !error} error={!!error && !data}
      note={data ? `${data.replies} replies · ${data.due + data.toStart} emails due · ${data.pool} unassigned` : undefined}
      onOpen={() => router.push('/crm/queue')} />
  )
}
