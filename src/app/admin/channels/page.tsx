'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { AdminPage, DataError, Loading, Notice, Segmented, btn } from '@/components/admin/ui'
import YouTubeTab from '@/components/admin/channels/YouTubeTab'
import InstagramTab from '@/components/admin/channels/InstagramTab'
import type { YtChannelReading } from '@/lib/channels/youtube-stats'
import type { IgChannelReading } from '@/lib/channels/instagram-stats'

// Channels: the Gennoor Tech YouTube channel and the Instagram account @studybro.genai in figures, read only.
// The server keeps each reading 6 hours (lib/channels/shared.ts), so opening this page costs no API units;
// "Refresh now" reads the open tab again.

type Platform = 'youtube' | 'instagram'
type Reading = YtChannelReading | IgChannelReading
interface State { data?: Reading; error?: string; loading: boolean }

const NAME: Record<Platform, string> = { youtube: 'YouTube', instagram: 'Instagram' }

export default function ChannelsPage() {
  const [tab, setTab] = useState<Platform>('youtube')
  const [state, setState] = useState<Record<Platform, State>>({ youtube: { loading: false }, instagram: { loading: false } })
  const asked = useRef<Record<Platform, boolean>>({ youtube: false, instagram: false })

  const load = useCallback(async (p: Platform, refresh = false) => {
    asked.current[p] = true
    setState(s => ({ ...s, [p]: { ...s[p], loading: true, error: undefined } }))
    try {
      const r = await fetch(`/api/admin/channels?platform=${p}${refresh ? '&refresh=1' : ''}`)
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        const error = r.status === 401 ? 'Your sign-in has ended. Sign in again to see the channels.' : j.error || `${NAME[p]} could not be read just now.`
        setState(s => ({ ...s, [p]: { ...s[p], loading: false, error } }))
        return
      }
      setState(s => ({ ...s, [p]: { data: j as Reading, loading: false } }))
    } catch {
      setState(s => ({ ...s, [p]: { ...s[p], loading: false, error: 'The website could not be reached. Check the connection and try again.' } }))
    }
  }, [])

  // The tab named in the address (?tab=instagram) opens first; a tab is read the first time it is opened.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab')
    if (t === 'instagram') setTab('instagram')
  }, [])
  useEffect(() => {
    if (!asked.current[tab]) load(tab)
    const u = new URL(window.location.href)
    if (tab === 'youtube') u.searchParams.delete('tab'); else u.searchParams.set('tab', tab)
    window.history.replaceState(null, '', u.toString())
  }, [tab, load])

  const cur = state[tab]
  const reading = cur.data?.reading
  return (
    <AdminPage
      title="Channels"
      description="The YouTube channel and the Instagram account in figures: followers, views, every video and Reel, and the newest comments."
      info="Read only. Figures are kept for 6 hours so the page costs almost nothing of each platform's daily allowance; Refresh now reads the open tab again (at most once a minute)."
      asOf={reading?.at}
      lag={reading ? (reading.fromCache ? 'kept up to 6 hours' : 'just read') : undefined}
      actions={<button type="button" onClick={() => load(tab, true)} disabled={cur.loading} className={btn}><RefreshCw className={`w-3.5 h-3.5 ${cur.loading ? 'animate-spin' : ''}`} aria-hidden="true" />Refresh now</button>}
    >
      <Segmented className="mb-4" ariaLabel="Channel" value={tab} onChange={setTab}
        options={[{ key: 'youtube', label: 'YouTube' }, { key: 'instagram', label: 'Instagram' }]} />

      {cur.error && <div className="mb-4"><DataError what={NAME[tab]} detail={cur.error} onRetry={() => load(tab, true)} /></div>}
      {reading?.error && <Notice tone="warning" className="mb-4">These are the figures of {new Date(reading.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })} IST: the newest reading failed ({reading.error}).</Notice>}

      {cur.loading && !cur.data && <Loading tiles={4} rows={4} label={`Reading ${NAME[tab]}`} />}
      {cur.data && (
        <div className={cur.loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {tab === 'youtube' ? <YouTubeTab data={cur.data as YtChannelReading} /> : <InstagramTab data={cur.data as IgChannelReading} />}
        </div>
      )}
    </AdminPage>
  )
}
