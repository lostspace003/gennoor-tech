'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Tile } from '@/components/admin/ui'

interface BotFigures { conversations: number; questions: number; leads: number }

/**
 * GennoorCare on the Overview: conversations (different chats, not messages; the lead form's own line is not
 * counted) and leads, in the same India days as the page (audit 2026-12-14). Managers only: for anyone else the
 * address answers 403 and the tile is not shown.
 */
export default function GennoorCareTile({ query = 'days=7' }: { query?: string }) {
  const router = useRouter()
  const [data, setData] = useState<BotFigures | null>(null)
  const [error, setError] = useState('')
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let live = true
    setError('')
    fetch(`/api/admin/bot-insights?${query}`, { cache: 'no-store' })
      .then(async r => {
        if (!live) return
        if (r.status === 403) { setHidden(true); return }
        if (!r.ok) { setError(`the server answered ${r.status}`); return }
        const d = await r.json()
        setData({ conversations: d.conversations ?? 0, questions: d.questions ?? 0, leads: d.leads ?? 0 })
      })
      .catch(e => { if (live) setError(e instanceof Error ? e.message : 'no answer') })
    return () => { live = false }
  }, [query])
  if (hidden) return null
  return (
    <Tile label="GennoorCare chats" info="Conversations visitors had with the website's assistant (different chats, not messages), and the leads it captured."
      value={data?.conversations ?? 0} loading={!data && !error} error={!!error && !data}
      note={data ? `${data.questions} questions · ${data.leads} leads` : undefined}
      onOpen={() => router.push('/crm/botlog')} />
  )
}
