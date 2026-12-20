'use client'

import { useMemo, useState } from 'react'
import { TvMinimalPlay } from 'lucide-react'
import { DataTable, EmptyState, Notice, Pill, Section, Segmented, Tile, TileRow, card, field, type Column } from '@/components/admin/ui'
import { BarChart, RankedBars } from '@/components/admin/charts'
import type { YtChannelReading, YtChannelVideo, YtChannelPlaylist, VideoKind } from '@/lib/channels/youtube-stats'
import { Out, Thumb, day, duration, num, shortDay } from './kit'

const watch = (id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`
const shortLink = (id: string) => `https://www.youtube.com/shorts/${encodeURIComponent(id)}`
const listLink = (id: string) => `https://www.youtube.com/playlist?list=${encodeURIComponent(id)}`
const thumbOf = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`

const KIND: Record<VideoKind, string> = { lesson: 'Lesson', short: 'Short', film: 'Course film' }
const privacyPill = (p: string) => (p === 'public' ? <Pill tone="good">Public</Pill> : p === 'unlisted' ? <Pill tone="warn">Unlisted</Pill> : <Pill tone="neutral">{p === 'private' ? 'Private' : p}</Pill>)

export default function YouTubeTab({ data }: { data: YtChannelReading }) {
  const [kind, setKind] = useState<'all' | VideoKind>('all')
  const [list, setList] = useState('')

  const s = data.reading?.value
  const videos = useMemo(() => s?.videos ?? [], [s])
  const playlists = useMemo(() => s?.playlists ?? [], [s])
  const listName = useMemo(() => new Map(playlists.map(p => [p.id, p.title])), [playlists])
  const counts = useMemo(() => ({
    all: videos.length,
    lesson: videos.filter(v => v.kind === 'lesson').length,
    short: videos.filter(v => v.kind === 'short').length,
    film: videos.filter(v => v.kind === 'film').length,
    hidden: videos.filter(v => v.privacy !== 'public').length,
    privateN: videos.filter(v => v.privacy === 'private').length,
    unlisted: videos.filter(v => v.privacy === 'unlisted').length,
  }), [videos])
  const shown = useMemo(() => videos.filter(v => (kind === 'all' || v.kind === kind) && (!list || v.playlists.includes(list))), [videos, kind, list])

  if (!data.configured) {
    return <div className={card}><EmptyState icon={TvMinimalPlay} title="YouTube is not connected" hint="The website needs YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN in its App Service settings (the same sign-in the YouTube comments page uses)." /></div>
  }
  if (!s) return null
  const a = s.analytics
  const link = (v: YtChannelVideo) => (v.kind === 'short' ? shortLink(v.id) : watch(v.id))

  const videoColumns: Column<YtChannelVideo>[] = [
    { key: 'title', header: 'Video', value: v => v.title, className: 'min-w-[260px]', cell: v => (
      <div className="flex items-center gap-3 min-w-0">
        <Thumb src={thumbOf(v.id)} />
        <div className="min-w-0">
          <Out href={link(v)} className="line-clamp-2 font-medium">{v.title || '(no title)'}</Out>
          {v.playlists.length > 0 && <div className="truncate text-xs text-gray-500">{v.playlists.map(p => listName.get(p) || '').filter(Boolean).join(' · ')}</div>}
        </div>
      </div>
    ) },
    { key: 'published', header: 'Published', value: v => v.publishedAt, className: 'whitespace-nowrap', cell: v => day(v.publishedAt) },
    { key: 'kind', header: 'Type', value: v => KIND[v.kind], cell: v => KIND[v.kind] },
    { key: 'views', header: 'Views', numeric: true, value: v => v.views ?? -1, cell: v => num(v.views) },
    { key: 'likes', header: 'Likes', numeric: true, value: v => v.likes ?? -1, cell: v => num(v.likes) },
    { key: 'comments', header: 'Comments', numeric: true, value: v => v.comments ?? -1, cell: v => num(v.comments) },
    { key: 'duration', header: 'Length', numeric: true, value: v => v.durationSec, cell: v => duration(v.durationSec) },
    { key: 'privacy', header: 'Privacy', value: v => v.privacy, cell: v => privacyPill(v.privacy) },
  ]
  const latestColumns = videoColumns.filter(c => ['title', 'published', 'kind', 'views', 'privacy'].includes(c.key))
  const listColumns: Column<YtChannelPlaylist>[] = [
    { key: 'title', header: 'Playlist', value: p => p.title, className: 'min-w-[240px]', cell: p => (
      <div className="flex items-center gap-3 min-w-0"><Thumb src={p.cover} className="h-10 w-[72px]" /><Out href={listLink(p.id)} className="font-medium line-clamp-2">{p.title}</Out></div>
    ) },
    { key: 'count', header: 'Videos', numeric: true, value: p => p.count, cell: p => num(p.count) },
    { key: 'views', header: 'Views (all its videos)', numeric: true, value: p => p.views, cell: p => num(p.views) },
    { key: 'privacy', header: 'Privacy', value: p => p.privacy, cell: p => privacyPill(p.privacy) },
  ]

  return (
    <div className="space-y-4">
      {s.notes.length > 0 && <Notice tone="warning">{s.notes.join(' ')}</Notice>}

      <div className="flex items-center gap-3">
        {s.channel.picture && <Thumb src={s.channel.picture} alt="" className="h-10 w-10 !rounded-full" />}
        <div className="min-w-0">
          <div className="text-sm font-semibold text-gray-900">{s.channel.title}</div>
          <Out href={`https://www.youtube.com/${/^@[\w.-]{1,60}$/.test(s.channel.handle) ? encodeURIComponent(s.channel.handle).replace('%40', '@') : '@GennoorTech'}`} className="text-xs">{s.channel.handle || 'Open the channel'}</Out>
        </div>
      </div>

      <TileRow>
        <Tile label="Subscribers" value={num(s.channel.subscribers)} note={s.channel.hiddenSubscribers ? 'Hidden on the channel page' : 'YouTube rounds this above 1,000'} />
        <Tile label="Total views" value={num(s.channel.views)} note="All videos, since the channel began" />
        <Tile label="Videos" value={num(s.channel.videos)} note={`${counts.lesson} lessons · ${counts.film} course films (public count)`} info="YouTube's own count of public videos. The tables below also list private and unlisted ones, because the page reads as the channel." />
        <Tile label="Shorts" value={num(counts.short)} note="60 seconds or less, or up to 3 minutes with #shorts" info="YouTube does not mark a Short in its API; a video is counted as a Short by its length and its #shorts tag." />
      </TileRow>

      <Section title="Last 28 days" description={a ? `${shortDay(a.from)} to ${shortDay(a.to)}, from YouTube Analytics (a day or two behind).` : 'From YouTube Analytics.'}
        info="YouTube Analytics counts in Pacific time and is usually one to two days behind. Watch time is the minutes viewers watched, in hours.">
        {a ? (
          <div className="space-y-4">
            <TileRow>
              <Tile label="Views" value={num(a.views)} spark={a.daily.map(d => d.views)} />
              <Tile label="Watch hours" value={a.watchHours == null ? '–' : a.watchHours.toLocaleString('en-IN')} />
              <Tile label="Subscribers gained" value={num(a.subscribersGained)} note={`${num(a.subscribersLost)} lost`} />
              <Tile label="Net subscribers" value={a.subscribersGained == null || a.subscribersLost == null ? '–' : `${a.subscribersGained - a.subscribersLost >= 0 ? '+' : ''}${(a.subscribersGained - a.subscribersLost).toLocaleString('en-IN')}`} />
            </TileRow>
            <BarChart data={a.daily.map(d => ({ name: shortDay(d.day), value: d.views }))} empty="No views in these 28 days." />
            <div className="grid gap-4 lg:grid-cols-2">
              <div><h3 className="mb-2 text-xs font-medium text-gray-600">Top traffic sources (views)</h3><RankedBars items={a.traffic.map(t => [t.source, t.views] as const)} empty="No traffic recorded." format={n => n.toLocaleString('en-IN')} /></div>
              <div><h3 className="mb-2 text-xs font-medium text-gray-600">Top countries (views)</h3><RankedBars items={a.countries.map(c => [c.country, c.views] as const)} empty="No countries recorded." format={n => n.toLocaleString('en-IN')} /></div>
            </div>
          </div>
        ) : (
          <Notice tone="warning">{s.analyticsNote || 'The last 28 days could not be read.'}</Notice>
        )}
      </Section>

      <Section title="Today: the newest uploads" flush
        description={`The 20 newest videos. ${counts.hidden ? `${counts.hidden} of ${counts.all} videos are not public: ${counts.privateN} private, ${counts.unlisted} unlisted.` : `All ${counts.all} videos are public.`}`}>
        <div className="p-4 pt-3"><DataTable rows={videos.slice(0, 20)} columns={latestColumns} rowKey={v => v.id} search={false} pageSize={20} empty="No videos on the channel yet." /></div>
      </Section>

      <Section title="Playlists" description={`${playlists.length} playlists. Views add up the views of the videos in each one.`} flush>
        <div className="p-4 pt-3"><DataTable rows={playlists} columns={listColumns} rowKey={p => p.id} csvName="youtube-playlists" empty="The channel has no playlists." /></div>
      </Section>

      <Section title="Videos" description="Every video of the channel, newest first. Press a column's name to sort by it." flush
        actions={
          <select value={list} onChange={e => setList(e.target.value)} aria-label="Show the videos of one playlist" className={`${field} !w-auto max-w-[260px] pr-9 !py-1.5`}>
            <option value="">All playlists</option>
            {playlists.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        }>
        <div className="p-4 pt-3">
          <Segmented className="mb-3" ariaLabel="Type of video" value={kind} onChange={setKind}
            options={[{ key: 'all', label: 'All', count: counts.all }, { key: 'lesson', label: 'Lessons', count: counts.lesson }, { key: 'short', label: 'Shorts', count: counts.short }, { key: 'film', label: 'Course films', count: counts.film }]} />
          <DataTable rows={shown} columns={videoColumns} rowKey={v => v.id} csvName="youtube-videos" pageSize={25}
            empty={list || kind !== 'all' ? 'No videos of this type in this playlist.' : 'No videos on the channel yet.'} />
        </div>
      </Section>

      <Section title="How these are counted">
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-gray-600">
          <li>Channel, playlists and videos come from the YouTube Data API, read as the channel, so private and unlisted videos are included.</li>
          <li>The type of a video is a guess from its title and length: a numbered title is a lesson, 60 seconds or less (or up to 3 minutes with #shorts) is a Short, the rest are course films.</li>
          <li>Figures are kept for 6 hours, so opening this page costs nothing of YouTube&apos;s daily allowance. &quot;Refresh now&quot; reads again (a few dozen units of the 10,000 a day the uploads and comment replies also use).</li>
          <li>The last 28 days come from YouTube Analytics, which runs a day or two behind.</li>
        </ul>
      </Section>
    </div>
  )
}
