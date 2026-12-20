'use client'

import { useMemo, useState } from 'react'
import { Instagram } from 'lucide-react'
import { DataTable, EmptyState, Notice, Pill, Section, Segmented, Tile, TileRow, card, type Column } from '@/components/admin/ui'
import type { IgChannelReading, IgComment, IgMedia } from '@/lib/channels/instagram-stats'
import { Out, Thumb, day, dayTime, num, shortDay } from './kit'

const PRODUCT: Record<string, string> = { REELS: 'Reel', FEED: 'Post', STORY: 'Story', AD: 'Ad' }
const productOf = (m: IgMedia) => PRODUCT[m.product] || (m.type === 'CAROUSEL_ALBUM' ? 'Carousel' : 'Post')

export default function InstagramTab({ data }: { data: IgChannelReading }) {
  const [kind, setKind] = useState<'all' | 'REELS' | 'FEED'>('all')
  const s = data.reading?.value
  const media = useMemo(() => s?.media ?? [], [s])
  const shown = useMemo(() => (kind === 'all' ? media : media.filter(m => m.product === kind)), [media, kind])
  const counts = useMemo(() => ({ all: media.length, reels: media.filter(m => m.product === 'REELS').length, posts: media.filter(m => m.product === 'FEED').length }), [media])

  if (!data.configured) {
    return <div className={card}><EmptyState icon={Instagram} title="Instagram is not connected" hint="The website needs META_PAGE_TOKEN, META_PAGE_ID and META_IG_USER_ID in its App Service settings: the long-lived token of the Facebook Page Gennoor Tech, and the id of the Instagram account linked to it." /></div>
  }
  if (!s) return null
  const p = s.profile
  const i = s.insights
  const noInsights = media.every(m => m.views == null && m.reach == null && m.saves == null && m.shares == null)
  const ins = (n: number | null) => (noInsights ? '–' : num(n))

  const mediaColumns: Column<IgMedia>[] = [
    { key: 'caption', header: 'Reel or post', value: m => m.caption, className: 'min-w-[260px]', cell: m => (
      <div className="flex items-center gap-3 min-w-0">
        <Thumb src={m.thumb} className="h-14 w-10" />
        <Out href={m.link} className="line-clamp-2">{m.caption ? m.caption.slice(0, 120) : '(no caption)'}</Out>
      </div>
    ) },
    { key: 'at', header: 'Date', value: m => m.at, className: 'whitespace-nowrap', cell: m => day(m.at) },
    { key: 'kind', header: 'Type', value: m => productOf(m), cell: m => productOf(m) },
    { key: 'views', header: 'Views', numeric: true, value: m => m.views ?? -1, cell: m => ins(m.views) },
    { key: 'reach', header: 'Reach', numeric: true, value: m => m.reach ?? -1, cell: m => ins(m.reach) },
    { key: 'likes', header: 'Likes', numeric: true, value: m => m.likes ?? -1, cell: m => num(m.likes) },
    { key: 'comments', header: 'Comments', numeric: true, value: m => m.comments ?? -1, cell: m => num(m.comments) },
    { key: 'saves', header: 'Saves', numeric: true, value: m => m.saves ?? -1, cell: m => ins(m.saves) },
    { key: 'shares', header: 'Shares', numeric: true, value: m => m.shares ?? -1, cell: m => ins(m.shares) },
  ]
  const commentColumns: Column<IgComment>[] = [
    { key: 'text', header: 'Comment', value: c => c.text, className: 'min-w-[280px]', cell: c => <div className="whitespace-pre-line break-words">{c.text}</div> },
    { key: 'user', header: 'From', value: c => c.user, cell: c => (c.user ? `@${c.user}` : '–') },
    { key: 'on', header: 'On', value: c => c.mediaCaption, className: 'min-w-[180px]', cell: c => <Out href={c.mediaLink} className="line-clamp-2 text-xs">{c.mediaCaption || '(no caption)'}</Out> },
    { key: 'at', header: 'When', value: c => c.at, className: 'whitespace-nowrap', cell: c => dayTime(c.at) },
    { key: 'likes', header: 'Likes', numeric: true, value: c => c.likes ?? -1, cell: c => num(c.likes) },
  ]

  return (
    <div className="space-y-4">
      {s.notes.length > 0 && <Notice tone="warning">{s.notes.join(' ')}</Notice>}

      <Section>
        <div className="flex flex-wrap items-start gap-4">
          <Thumb src={p.picture} alt="" className="h-16 w-16 !rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Out href={`https://www.instagram.com/${encodeURIComponent(p.username)}/`} className="text-base font-semibold">@{p.username}</Out>
              {p.name && <span className="text-sm text-gray-600">{p.name}</span>}
            </div>
            {p.bio && <p className="mt-1 whitespace-pre-line text-[13px] text-gray-700">{p.bio}</p>}
            {p.website && <Out href={p.website} className="mt-1 inline-block text-[13px] break-all">{p.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</Out>}
            {s.page && <p className="mt-1 text-xs text-gray-500">Linked to the Facebook Page {s.page.name}{s.page.followers != null ? `, ${num(s.page.followers)} followers` : ''}.</p>}
          </div>
        </div>
      </Section>

      <TileRow>
        <Tile label="Followers" value={num(p.followers)} />
        <Tile label="Following" value={num(p.follows)} />
        <Tile label="Reels and posts" value={num(p.media)} note={`${counts.reels} Reels · ${counts.posts} posts listed below`} />
        <Tile label="Comments, newest" value={num(s.comments.length)} note="On the newest Reels and posts" />
      </TileRow>

      <Section title="Last 28 days" description={i ? `${shortDay(i.from)} to ${shortDay(i.to)}, from Instagram insights.` : 'From Instagram insights.'}
        info="Instagram's own account insights for a business account. Follower change is given only to accounts with 100 followers or more.">
        {i ? (
          <TileRow>
            <Tile label="Views" value={num(i.views)} note={i.reach != null ? `Reach ${num(i.reach)} accounts` : undefined} />
            <Tile label="Profile views" value={num(i.profileViews)} />
            <Tile label="Accounts engaged" value={num(i.accountsEngaged)} note={i.interactions != null ? `${num(i.interactions)} interactions` : undefined} />
            <Tile label="Follower change" value={i.followerChange == null ? '–' : `+${num(i.followerChange)}`} note={i.followerChange == null ? 'Given from 100 followers' : 'New followers in the period'} />
          </TileRow>
        ) : (
          <Notice tone="warning">{s.insightsNote || 'The last 28 days could not be read.'}</Notice>
        )}
      </Section>

      <Section title="Reels and posts" description="The newest 100, newest first. Press a column's name to sort by it." flush>
        <div className="p-4 pt-3">
          {noInsights && i == null && s.insightsNote && <p className="mb-3 text-xs text-gray-500">Views, reach, saves and shares show – until the insights permission is added (see above).</p>}
          <Segmented className="mb-3" ariaLabel="Type" value={kind} onChange={setKind}
            options={[{ key: 'all', label: 'All', count: counts.all }, { key: 'REELS', label: 'Reels', count: counts.reels }, { key: 'FEED', label: 'Posts', count: counts.posts }]} />
          <DataTable rows={shown} columns={mediaColumns} rowKey={m => m.id} csvName="instagram-media" pageSize={25} empty="Nothing of this type on the account yet." />
        </div>
      </Section>

      <Section title="Comments" description="The newest comments on our Reels and posts. Read only: replies are made in Instagram." flush>
        <div className="p-4 pt-3">
          <DataTable rows={s.comments} columns={commentColumns} rowKey={c => c.id} csvName="instagram-comments" pageSize={20}
            empty="No comments on the newest Reels and posts yet." />
        </div>
      </Section>

      <Section title="How these are counted">
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-gray-600">
          <li>Read with the Graph API through the Facebook Page the account is linked to. Likes and comments come with each Reel; views, reach, saves and shares are Instagram insights and need their own permission.</li>
          <li>Figures are kept for 6 hours. &quot;Refresh now&quot; reads again.</li>
          <li>Comments are listed for the 15 newest Reels and posts that have any. <Pill tone="neutral">Read only</Pill></li>
        </ul>
      </Section>
    </div>
  )
}
