'use client'

import { AtSign } from 'lucide-react'
import { BarChart } from '@/components/admin/charts'
import { DataTable, EmptyState, Notice, Pill, Section, Tile, TileRow, card, type Column } from '@/components/admin/ui'
import type { ThChannelReading, ThPost, ThReply } from '@/lib/channels/threads-stats'
import { Out, Thumb, day, dayTime, num, shortDay } from './kit'

const TYPE: Record<string, string> = { TEXT_POST: 'Text', IMAGE: 'Image', VIDEO: 'Video', CAROUSEL_ALBUM: 'Carousel', AUDIO: 'Audio', REPOST_FACADE: 'Repost' }
const typeOf = (m: ThPost) => TYPE[m.type] || 'Post'

export default function ThreadsTab({ data }: { data: ThChannelReading }) {
  if (!data.configured) {
    return <div className={card}><EmptyState icon={AtSign} title="Threads is not connected" hint="The website needs THREADS_ACCESS_TOKEN and THREADS_USER_ID in its App Service settings: the long-lived Threads token of @studybro.genai, and the account's Threads user id." /></div>
  }
  const s = data.reading?.value
  if (!s) return null
  const p = s.profile
  const i = s.insights

  const postColumns: Column<ThPost>[] = [
    { key: 'text', header: 'Post', value: m => m.text, className: 'min-w-[280px]', cell: m => <Out href={m.link} className="line-clamp-2">{m.text ? m.text.slice(0, 140) : '(no text)'}</Out> },
    { key: 'at', header: 'Date', value: m => m.at, className: 'whitespace-nowrap', cell: m => day(m.at) },
    { key: 'kind', header: 'Type', value: m => typeOf(m), cell: m => typeOf(m) },
    { key: 'views', header: 'Views', numeric: true, value: m => m.views ?? -1, cell: m => num(m.views) },
    { key: 'likes', header: 'Likes', numeric: true, value: m => m.likes ?? -1, cell: m => num(m.likes) },
    { key: 'replies', header: 'Replies', numeric: true, value: m => m.replies ?? -1, cell: m => num(m.replies) },
    { key: 'reposts', header: 'Reposts', numeric: true, value: m => m.reposts ?? -1, cell: m => num(m.reposts) },
    { key: 'quotes', header: 'Quotes', numeric: true, value: m => m.quotes ?? -1, cell: m => num(m.quotes) },
  ]
  const replyColumns: Column<ThReply>[] = [
    { key: 'text', header: 'Reply', value: c => c.text, className: 'min-w-[280px]', cell: c => <div className="whitespace-pre-line break-words">{c.link ? <Out href={c.link}>{c.text || '(no text)'}</Out> : c.text}</div> },
    { key: 'user', header: 'From', value: c => c.user, cell: c => (c.user ? `@${c.user}` : '–') },
    { key: 'on', header: 'On', value: c => c.postText, className: 'min-w-[180px]', cell: c => <Out href={c.postLink} className="line-clamp-2 text-xs">{c.postText || '(no text)'}</Out> },
    { key: 'at', header: 'When', value: c => c.at, className: 'whitespace-nowrap', cell: c => dayTime(c.at) },
  ]

  return (
    <div className="space-y-4">
      {s.notes.length > 0 && <Notice tone="warning">{s.notes.join(' ')}</Notice>}

      <Section>
        <div className="flex flex-wrap items-start gap-4">
          <Thumb src={p.picture} alt="" className="h-16 w-16 !rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Out href={`https://www.threads.net/@${encodeURIComponent(p.username || 'studybro.genai')}`} className="text-base font-semibold">@{p.username || 'studybro.genai'}</Out>
              {p.name && <span className="text-sm text-gray-600">{p.name}</span>}
            </div>
            {p.bio && <p className="mt-1 whitespace-pre-line text-[13px] text-gray-700">{p.bio}</p>}
          </div>
        </div>
      </Section>

      <TileRow>
        <Tile label="Followers" value={num(p.followers)} />
        <Tile label="Views, 28 days" value={num(i?.views)} spark={i?.daily.map(d => d.views)} />
        <Tile label="Posts listed" value={num(s.posts.length)} note="The 25 newest" />
        <Tile label="Replies to answer" value={num(s.replies.length)} note="From others, on the 10 newest posts" />
      </TileRow>

      <Section title="Last 28 days" description={i ? `${shortDay(i.from)} to ${shortDay(i.to)}, from Threads insights.` : 'From Threads insights.'}
        info="Threads' own account insights. Views are counted per day; likes, replies, reposts and quotes are totals for the period.">
        {i ? (
          <div className="space-y-4">
            <TileRow>
              <Tile label="Views" value={num(i.views)} spark={i.daily.map(d => d.views)} />
              <Tile label="Likes" value={num(i.likes)} />
              <Tile label="Replies" value={num(i.replies)} />
              <Tile label="Reposts and quotes" value={i.reposts == null && i.quotes == null ? '–' : num((i.reposts ?? 0) + (i.quotes ?? 0))} note={`${num(i.reposts)} reposts · ${num(i.quotes)} quotes`} />
            </TileRow>
            <BarChart data={i.daily.map(d => ({ name: shortDay(d.day), value: d.views }))} empty="No views in these 28 days." />
          </div>
        ) : (
          <Notice tone="warning">{s.insightsNote || 'The last 28 days could not be read.'}</Notice>
        )}
      </Section>

      <Section title="Posts" description="The 25 newest, newest first. Press a column's name to sort by it." flush>
        <div className="p-4 pt-3">
          <DataTable rows={s.posts} columns={postColumns} rowKey={m => m.id} csvName="threads-posts" pageSize={25} empty="No posts on the account yet." />
        </div>
      </Section>

      <Section title="Replies needing an answer" description="Replies from other people on the 10 newest posts, newest first. Read only: answers are made in Threads." flush>
        <div className="p-4 pt-3">
          <DataTable rows={s.replies} columns={replyColumns} rowKey={c => c.id} csvName="threads-replies" pageSize={20}
            empty="No replies from others on the newest posts yet." />
        </div>
      </Section>

      <Section title="How these are counted">
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-gray-600">
          <li>Read with the Threads API with the account&apos;s own token. Views, likes, replies, reposts and quotes are Threads insights and need the permission threads_manage_insights.</li>
          <li>Figures are kept for 6 hours. &quot;Refresh now&quot; reads again.</li>
          <li>Replies are listed for the 10 newest posts; our own replies are left out. <Pill tone="neutral">Read only</Pill></li>
        </ul>
      </Section>
    </div>
  )
}
