'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, MessageCircle, RefreshCw, ShieldAlert, ThumbsDown, ThumbsUp } from 'lucide-react'
import { AsOf, ask, btn, btnPrimary, card, DataError, EmptyState, field, label, Loading, Notice, Pill, PowerSwitch, Section, Segmented, small, Tile, TileRow } from '@/components/admin/ui'
import type { ChatRow, Outcome } from '@/lib/bot/chats'
import type { Intent } from '@/lib/bot/policy'
import type { BotSettings, BotSettingsFile } from '@/lib/bot/settings'
import { api, CopyMsg, DateRangeFilter, formatDateTime, Pagination, rangeLabel, type DateRange } from './shared'

/**
 * The website's assistant, for managers: what visitors wanted, each chat with a one-line summary, a report to send
 * on, the limits it works within, and what it knows. The numbers are counted by code (src/lib/bot/chats.ts); only
 * the summary lines and the report are written by a model, and they are shown as plain text.
 */

type Tab = 'overview' | 'chats' | 'report' | 'controls' | 'knowledge'
interface Usage { requests: number; tokens: number; saved?: number; fixed?: number; blocked?: number; limited?: number; offTopic?: number; mended?: number }
interface Overall { chats: number; questions: number; outcome: Partial<Record<Outcome, number>>; topic: Partial<Record<Intent, number>>; who: Partial<Record<ChatRow['who'], number>>; helpful: number; notHelpful: number; offers: Array<{ title: string; url: string; n: number }> }
interface Data { chats: ChatRow[]; overall: Overall; usage: Usage; leads: number; readAt: string }
interface Controls { settings: BotSettingsFile; bounds: Record<NumberKey, [number, number]>; today: Usage; offOnServer: boolean }
type NumberKey = 'perMinute' | 'perDay' | 'perChat' | 'dailyTokens' | 'dailyQuestions'

const RANGES = [{ days: 7, label: 'Week' }, { days: 14, label: '2 weeks' }, { days: 30, label: 'Month' }]
const OUTCOME: Record<Outcome, { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent' }> = {
  lead: { label: 'Left details', tone: 'good' },
  booking: { label: 'Opened booking', tone: 'good' },
  offer: { label: 'Shown an offer', tone: 'accent' },
  answered: { label: 'Answered', tone: 'neutral' },
  off_topic: { label: 'Not for us', tone: 'neutral' },
  blocked: { label: 'Blocked', tone: 'warn' },
}
const TOPIC: Record<Intent, string> = {
  learn: 'Learning AI', certification: 'Certification', team_training: 'Team training', automation: 'Automation', price: 'Price', dates: 'Dates',
  book: 'Booking a call', about_us: 'About Gennoor', support: 'Help with a course', off_topic: 'Not for us', other: 'Other',
}
const WHO: Record<ChatRow['who'], string> = { individual: 'For themselves', team: 'For a team', unknown: 'Not said' }
const num = (n: number | undefined) => (n || 0).toLocaleString('en-IN')
const PER_PAGE = 12

export default function BotLogView({ isManager, notify }: { isManager: boolean; notify: (m: string, e?: boolean) => void }) {
  const [tab, setTab] = useState<Tab>('overview')
  const [range, setRange] = useState<DateRange>({ days: 7, from: '', to: '' })
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [story, setStory] = useState<string | null>(null)
  const [again, setAgain] = useState(0)

  // A range of one's own is read only once both dates are there
  const query = range.days > 0 ? `days=${range.days}` : range.from && range.to ? `from=${range.from}&to=${range.to}` : ''

  useEffect(() => {
    if (!isManager || !query) return
    let live = true
    setData(null); setError(''); setStory(null)
    api<Data>(`/api/admin/bot-insights?view=chats&${query}`)
      .then((r) => {
        if (!live) return
        setData(r)
        if ((r.chats?.length || 0) < 2) { setStory(''); return }
        api<{ text?: string }>('/api/admin/bot-insights', { method: 'POST', body: JSON.stringify({ action: 'overview', ...(range.days > 0 ? { days: range.days } : { from: range.from, to: range.to }) }) })
          .then((s) => { if (live) setStory(s.text || '') }).catch(() => { if (live) setStory('') })
      })
      .catch((e) => { if (live) setError(e.message || 'no answer') })
    return () => { live = false }
  }, [isManager, query, again]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isManager) return <div className="px-4 pb-5 sm:px-5 lg:px-6"><div className={card}><EmptyState icon={ShieldAlert} title="For managers only" hint="Ask a manager if you need to see what visitors asked." /></div></div>

  const ranged = tab === 'overview' || tab === 'chats' || tab === 'report'
  return (
    // The title and its buttons are the CRM frame's own; this page starts at its tabs
    <div className="px-4 pb-5 sm:px-5 lg:px-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
      <Segmented<Tab> ariaLabel="Parts of this page" value={tab} onChange={setTab} options={[
        { key: 'overview', label: 'Overview' }, { key: 'chats', label: 'Chats', count: data?.overall?.chats }, { key: 'report', label: 'Report' }, { key: 'controls', label: 'Controls' }, { key: 'knowledge', label: 'Knowledge' },
      ]} />
      {ranged && <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 lg:ml-auto"><AsOf at={data?.readAt} /><DateRangeFilter value={range} onChange={setRange} presets={RANGES} /></div>}
      </div>
      {(tab === 'overview' || tab === 'chats') && error && <DataError what="the chats" detail={error} onRetry={() => setAgain((n) => n + 1)} />}
      {(tab === 'overview' || tab === 'chats') && !error && !data && <Loading tiles={tab === 'overview' ? 4 : 0} rows={4} />}
      {tab === 'overview' && data?.overall && <Overview data={data} story={story} period={rangeLabel(range)} />}
      {tab === 'chats' && data?.chats && <Chats rows={data.chats} period={rangeLabel(range)} />}
      {tab === 'report' && <Report range={range} notify={notify} />}
      {tab === 'controls' && <ControlsTab notify={notify} />}
      {tab === 'knowledge' && <Knowledge notify={notify} />}
    </div>
  )
}

/** A row of a count: its name, a quiet bar, the number. */
function Bars({ rows, empty }: { rows: Array<{ name: React.ReactNode; n: number; key: string }>; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  if (!rows.length) return <p className="text-[13px] text-gray-500">{empty}</p>
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="text-[13px]">
          <div className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate text-gray-800">{r.name}</span><span className="tabular-nums font-medium text-gray-900">{r.n}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-gray-100" aria-hidden="true"><div className="h-1.5 rounded-full bg-primary-600" style={{ width: `${Math.max(3, (r.n / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

function Overview({ data, story, period }: { data: Data; story: string | null; period: string }) {
  const { overall: o, usage: u } = data
  const sorted = <K extends string>(m: Partial<Record<K, number>>, names: Record<K, string>) =>
    (Object.entries(m) as Array<[K, number]>).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ key: k, name: names[k] || k, n }))
  const noModel = (u.saved || 0) + (u.fixed || 0) + (u.blocked || 0) + (u.limited || 0)
  const all = u.requests + noModel
  if (!o.chats) return <div className={card}><EmptyState icon={MessageCircle} title={`No chats in this period (${period})`} hint="They appear here as soon as a visitor asks GennoorCare something." /></div>
  return (
    <div className="space-y-4">
      <Section title="In short" info="Written by the assistant's model from the one-line summaries of these chats. The numbers below are counted, not written.">
        {story === null ? <div className="admin-skeleton h-10" aria-label="Writing the summary" /> : <p className="max-w-3xl text-sm leading-6 text-gray-800 whitespace-pre-line">{story || `${o.chats} ${o.chats === 1 ? 'chat' : 'chats'} with ${o.questions} questions. Open Chats to read them.`}</p>}
      </Section>
      <TileRow>
        <Tile label="Chats" value={num(o.chats)} note={`${num(o.questions)} questions`} />
        <Tile label="Left their details" value={num(o.outcome.lead)} note="Leads in the CRM" />
        <Tile label="Opened booking" value={num(o.outcome.booking)} info="Pressed 'Pick a time for a call' in the chat. Whether they finished a booking is in the calendar, not here." note="From the chat" />
        <Tile label="Found it helpful" value={o.helpful + o.notHelpful ? `${o.helpful} of ${o.helpful + o.notHelpful}` : 'No votes'} note="Of those who answered" />
      </TileRow>
      <div className="grid lg:grid-cols-3 gap-4">
        <Section title="What they wanted"><Bars rows={sorted(o.topic, TOPIC)} empty="Nothing yet" /></Section>
        <Section title="Who it was for"><Bars rows={sorted(o.who, WHO)} empty="Nothing yet" /></Section>
        <Section title="What they were shown"><Bars rows={o.offers.map((x) => ({ key: x.url, name: x.title, n: x.n }))} empty="No course or service was shown" /></Section>
      </div>
      <Section title="What it used" info="Tokens are the pieces of text the AI model reads and writes; they are what is paid for. Counted by day in UTC.">
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 text-[13px]">
          {[
            ['Answered by the model', num(u.requests)],
            ['Tokens', num(u.tokens)],
            ['Answered with no model', all ? `${num(noModel)} (${Math.round((noModel / all) * 100)}%)` : '0'],
            ['From saved answers', num(u.saved)],
            ['Attempts on the bot, stopped', num(u.blocked)],
            ['Stopped by a limit', num(u.limited)],
            ['Not for us', num(u.offTopic)],
            ['Corrected before sending', num(u.mended)],
          ].map(([k, v]) => <div key={k}><dt className="text-gray-500">{k}</dt><dd className="text-base font-semibold tabular-nums text-gray-900">{v}</dd></div>)}
        </dl>
      </Section>
    </div>
  )
}

function Chats({ rows, period }: { rows: ChatRow[]; period: string }) {
  const [q, setQ] = useState('')
  const [show, setShow] = useState<'all' | 'warm' | 'unhappy' | 'rest'>('all')
  const [page, setPage] = useState(1)
  const [id, setId] = useState('')
  const is = (r: ChatRow, k: typeof show) => k === 'all' || (k === 'warm' ? r.outcome === 'lead' || r.outcome === 'booking' : k === 'unhappy' ? r.helpful === false : r.outcome === 'off_topic' || r.outcome === 'blocked')
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter((r) => is(r, show) && (!t || `${r.name} ${r.summary} ${r.turns.map((x) => x.content).join(' ')}`.toLowerCase().includes(t)))
  }, [rows, q, show])
  if (!rows.length) return <div className={card}><EmptyState icon={MessageCircle} title={`No chats in this period (${period})`} hint="They appear here as soon as a visitor asks GennoorCare something." /></div>
  const at = Math.min(page, Math.max(1, Math.ceil(list.length / PER_PAGE)))
  const shown = list.slice((at - 1) * PER_PAGE, at * PER_PAGE)
  const open = list.find((r) => r.id === id)
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Search the chats" aria-label="Search the chats" className={`${field} !w-64 max-w-full !py-1.5`} />
        <Segmented ariaLabel="Which chats" value={show} onChange={(k) => { setShow(k); setPage(1) }} options={[
          { key: 'all', label: 'All' }, { key: 'warm', label: 'Wants contact', count: rows.filter((r) => is(r, 'warm')).length }, { key: 'unhappy', label: 'Not helpful', count: rows.filter((r) => is(r, 'unhappy')).length }, { key: 'rest', label: 'Not for us', count: rows.filter((r) => is(r, 'rest')).length },
        ]} />
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4 items-start">
        <div className={open ? 'hidden lg:block' : ''}>
          <ul className={`${card} divide-y divide-gray-200 overflow-hidden`}>
            {shown.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setId(r.id)} aria-current={r.id === id} className={`w-full text-left px-4 py-3 transition-colors ${r.id === id ? 'bg-primary-50' : 'hover:bg-gray-50'}`}>
                  <span className="block text-sm leading-5 text-gray-900 line-clamp-2">{r.summary}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500">
                    <Pill tone={OUTCOME[r.outcome].tone}>{OUTCOME[r.outcome].label}</Pill>
                    <span>{formatDateTime(r.startedAt)}</span><span>{r.questions} {r.questions === 1 ? 'question' : 'questions'}</span>
                  </span>
                </button>
              </li>
            ))}
            {!shown.length && <li className="px-4 py-8 text-center text-[13px] text-gray-500">No chat matches.</li>}
          </ul>
          <div className="mt-2"><Pagination page={at} total={list.length} perPage={PER_PAGE} onPage={setPage} /></div>
        </div>
        <div className={open ? '' : 'hidden lg:block'}>
          {open ? <Transcript chat={open} onBack={() => setId('')} /> : <div className={card}><EmptyState icon={MessageCircle} title="Choose a chat to read it" /></div>}
        </div>
      </div>
    </div>
  )
}

function Transcript({ chat: c, onBack }: { chat: ChatRow; onBack: () => void }) {
  return (
    <section className={card} aria-label="The chat">
      <div className="px-4 py-3.5 border-b border-gray-200">
        <button type="button" onClick={onBack} className={`${btn} ${small} mb-3 lg:hidden`}><ArrowLeft className="w-3.5 h-3.5" aria-hidden />All chats</button>
        <h2 className="text-sm leading-5 font-semibold text-gray-900">{c.summary}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-gray-500">
          <Pill tone={OUTCOME[c.outcome].tone}>{OUTCOME[c.outcome].label}</Pill>
          {!c.old && <><Pill>{TOPIC[c.topic]}</Pill><Pill>{WHO[c.who]}</Pill></>}
          <span>{formatDateTime(c.startedAt)}</span>
          {c.helpful !== undefined && <span className="inline-flex items-center gap-1">{c.helpful ? <ThumbsUp className="w-3.5 h-3.5" aria-hidden /> : <ThumbsDown className="w-3.5 h-3.5" aria-hidden />}{c.helpful ? 'Helpful' : 'Not helpful'}</span>}
        </div>
        {c.feedback && <p className="mt-2 text-[13px] text-gray-700">They wrote: {c.feedback}</p>}
        {c.old && <p className="mt-2 text-xs text-gray-500">From before 15 December 2026, when only questions and answers were kept.</p>}
      </div>
      <ol className="px-4 py-4 space-y-3.5 max-h-[62vh] overflow-y-auto">
        {c.turns.map((t, i) => (
          <li key={i} className={t.role === 'user' ? 'flex justify-end' : ''}>
            <div className={t.role === 'user' ? 'max-w-[85%] rounded-2xl rounded-br-md bg-primary-50 px-3.5 py-2' : 'max-w-[92%]'}>
              <span className="sr-only">{t.role === 'user' ? 'Visitor: ' : 'GennoorCare: '}</span>
              <p className="text-sm leading-6 text-gray-800 whitespace-pre-line break-words">{t.content.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')}</p>
              {t.offer && /^\/(?!\/)/.test(t.offer.url) && <p className="mt-1 text-[13px] text-gray-500">Shown: <Link href={t.offer.url} target="_blank" className="text-primary-700 underline underline-offset-2">{t.offer.title}</Link></p>}
              {t.role === 'assistant' && (t.flag || t.by === 'saved') && <p className="mt-1 text-xs text-gray-500">{t.flag === 'abuse' ? 'Stopped: an attempt on the bot' : t.flag === 'limit' ? 'Stopped by a limit' : t.flag === 'off_topic' ? 'Not for us' : 'A saved answer'}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The report's own few marks (#, ##, -, **bold**) drawn as plain elements; nothing in it becomes HTML. */
function Marks({ md }: { md: string }) {
  const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (/^\*\*[^*]+\*\*$/.test(p) ? <strong key={j} className="font-semibold text-gray-900">{p.slice(2, -2)}</strong> : p))
  return (
    <div className="max-w-3xl text-sm leading-6 text-gray-700">
      {md.split('\n').map((l, i) => l.startsWith('# ') ? <h2 key={i} className="text-base font-semibold text-gray-900 mb-2">{l.slice(2)}</h2>
        : l.startsWith('## ') ? <h3 key={i} className="text-sm font-semibold text-gray-900 mt-4 mb-1">{l.slice(3)}</h3>
        : /^[-*] /.test(l) ? <p key={i} className="pl-4 relative before:content-['•'] before:absolute before:left-1 before:text-gray-500">{bold(l.slice(2))}</p>
        : l.trim() ? <p key={i}>{bold(l)}</p> : <div key={i} className="h-1.5" />)}
    </div>
  )
}

function Report({ range, notify }: { range: DateRange; notify: (m: string, e?: boolean) => void }) {
  const [report, setReport] = useState('')
  const [covers, setCovers] = useState('')
  const [busy, setBusy] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const [talk, setTalk] = useState<Array<{ q: string; a: string }>>([])
  const when = range.days > 0 ? { days: range.days } : { from: range.from, to: range.to }
  const ready = range.days > 0 || (!!range.from && !!range.to)
  const post = <T,>(body: object) => api<T>('/api/admin/bot-insights', { method: 'POST', body: JSON.stringify({ ...body, ...when }) })
  const run = async (name: string, f: () => Promise<void>) => { setBusy(name); try { await f() } catch (e) { notify((e as Error).message, true) } finally { setBusy('') } }

  const write = () => run('write', async () => { const r = await post<{ report: string }>({ action: 'report' }); setReport(r.report || ''); setCovers(rangeLabel(range)); setTalk([]) })
  const question = () => run('ask', async () => { const x = q.trim(); if (!x) return; const r = await post<{ reply: string }>({ action: 'chat', report, question: x }); setTalk((t) => [...t, { q: x, a: r.reply }]); setQ('') })
  const send = async () => {
    const people = to.split(',').map((s) => s.trim()).filter(Boolean)
    if (!people.length) return notify('Write at least one email address', true)
    if (!(await ask({ title: 'Send this report by email?', body: `It goes to ${people.join(', ')}, with a copy to admin@gennoor.com.`, yes: 'Send' }))) return
    await run('send', async () => { const r = await post<{ success: boolean; error?: string }>({ action: 'email', report, recipients: people }); notify(r.success ? `Sent to ${people.join(', ')}` : r.error || 'The email did not go', !r.success) })
  }
  return (
    <div className="space-y-4">
      <Section title="A report to send on" description="Written from the chats of the period chosen above: what people asked for, who is close to buying, and what the website could not answer."
        actions={<>{report && <CopyMsg text={report} />}<button type="button" onClick={write} disabled={!!busy || !ready} className={report ? btn : btnPrimary}>{busy === 'write' ? 'Writing…' : report ? 'Write it again' : 'Write the report'}</button></>}>
        {report ? <><p className="mb-3 text-xs text-gray-500">Covers: {covers}. Written by a model; check names and numbers before you act on them.</p><Marks md={report} /></> : <p className="text-[13px] text-gray-500">{ready ? `For: ${rangeLabel(range)}.` : 'Choose both dates first.'}</p>}
      </Section>
      {report && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <Section title="Ask about this report">
            {talk.map((t, i) => <div key={i} className="mb-3 text-sm"><p className="font-medium text-gray-900">{t.q}</p><p className="mt-1 whitespace-pre-line text-gray-700">{t.a}</p></div>)}
            <form onSubmit={(e) => { e.preventDefault(); void question() }} className="flex gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} aria-label="Your question" placeholder="Which course was asked for most?" className={field} />
              <button type="submit" disabled={!!busy || !q.trim()} className={btn}>{busy === 'ask' ? 'Reading…' : 'Ask'}</button>
            </form>
          </Section>
          <Section title="Send it by email">
            <label className={label} htmlFor="bot-report-to">Email addresses, with commas between them</label>
            <div className="flex gap-2"><input id="bot-report-to" value={to} onChange={(e) => setTo(e.target.value)} className={field} /><button type="button" onClick={send} disabled={!!busy} className={btn}>{busy === 'send' ? 'Sending…' : 'Send'}</button></div>
          </Section>
        </div>
      )}
    </div>
  )
}

const LIMITS: Array<{ key: NumberKey; name: string; hint: string }> = [
  { key: 'perMinute', name: 'Questions a minute, one visitor', hint: 'Stops a script that asks very fast.' },
  { key: 'perDay', name: 'Questions a day, one visitor', hint: 'People in one office can share an address, so do not set this very low.' },
  { key: 'perChat', name: 'Questions in one chat', hint: 'After this the visitor is offered a call.' },
  { key: 'dailyQuestions', name: 'Questions a day, whole site', hint: 'Only those the model answers are counted.' },
  { key: 'dailyTokens', name: 'Tokens a day, whole site', hint: 'The ceiling on what a day can cost. One answer uses about 3,200.' },
]

function Meter({ name, used, of }: { name: string; used: number; of: number }) {
  const part = Math.min(100, (used / Math.max(1, of)) * 100)
  return (
    <div className="text-[13px]">
      <div className="flex justify-between gap-3"><span className="text-gray-700">{name}</span><span className="tabular-nums text-gray-900">{num(used)} of {num(of)}</span></div>
      <div className="mt-1.5 h-2 rounded-full bg-gray-100" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={of} aria-valuenow={used}><div className={`h-2 rounded-full ${part >= 90 ? 'bg-red-600' : 'bg-primary-600'}`} style={{ width: `${part}%` }} /></div>
    </div>
  )
}

function ControlsTab({ notify }: { notify: (m: string, e?: boolean) => void }) {
  const [c, setC] = useState<Controls | null>(null)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Partial<Record<NumberKey, string>>>({})
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { setError(''); api<Controls>('/api/admin/bot-settings').then(setC).catch((e) => setError(e.message)) }, [])
  useEffect(load, [load])
  if (error) return <DataError what="the controls" detail={error} onRetry={load} />
  if (!c?.settings) return <Loading rows={3} />
  const s = c.settings
  const save = async (settings: Partial<BotSettings>, said: string, clearSaved = false) => {
    setBusy(true)
    try { setC(await api<Controls>('/api/admin/bot-settings', { method: 'POST', body: JSON.stringify({ settings, clearSaved }) })); setDraft({}); notify(said) }
    catch (e) { notify((e as Error).message, true) } finally { setBusy(false) }
  }
  const changed = LIMITS.filter((l) => draft[l.key] !== undefined && Number(draft[l.key]) !== s[l.key])
  const bad = changed.find((l) => { const n = Number(draft[l.key]); return !draft[l.key]?.trim() || !Number.isFinite(n) || n < c.bounds[l.key][0] || n > c.bounds[l.key][1] })
  return (
    <div className="space-y-4">
      {c.offOnServer && <Notice tone="warning">The assistant is switched off in the server&apos;s own settings (GENNOORBOT_ENABLED). The switch here cannot turn it on.</Notice>}
      <div className="grid lg:grid-cols-2 gap-4">
        <Section title="The assistant" description="When it is off, visitors see a polite line with our email address and the booking calendar."
          actions={<PowerSwitch what="The assistant" on={s.enabled && !c.offOnServer} busy={busy} offLabel="Off" onChange={async (on) => { if (!on && !(await ask({ title: 'Switch the assistant off for every visitor?', body: 'Visitors will see our email address and the booking calendar instead.', yes: 'Switch off' }))) return; void save({ enabled: on }, on ? 'The assistant is on' : 'The assistant is off') }} />}>
          <div className="space-y-4">
            <Meter name="Tokens used today" used={c.today.tokens} of={s.dailyTokens} />
            <Meter name="Questions answered by the model today" used={c.today.requests} of={s.dailyQuestions} />
            <p className="text-xs text-gray-500">The day starts again at 5:30 in the morning, India time. A change here reaches every visitor within a minute.</p>
          </div>
        </Section>
        <Section title="Saved answers" description="The same opening question, asked again within a day, gets the answer already written. It costs nothing and comes at once."
          actions={<PowerSwitch what="Saved answers" on={s.cache} busy={busy} offLabel="Off" onChange={(on) => void save({ cache: on }, on ? 'Saved answers are on' : 'Saved answers are off')} />}>
          <p className="text-[13px] leading-5 text-gray-700">Only plain first questions are saved, never anything about one visitor. Clear them after you change a course or a page, so nobody is told the old facts.</p>
          <button type="button" disabled={busy} onClick={async () => { if (await ask({ title: 'Clear all saved answers?', body: 'The next visitors get new ones. Chats are not touched.', yes: 'Clear' })) void save({}, 'Saved answers are cleared', true) }} className={`${btn} mt-3`}>Clear saved answers</button>
        </Section>
      </div>
      <Section title="Limits" description="They keep one person, or one script, from using up the day for everyone.">
        <form onSubmit={(e) => { e.preventDefault(); if (!bad && changed.length) void save(Object.fromEntries(changed.map((l) => [l.key, Number(draft[l.key])])), 'The limits are saved') }}>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
            {LIMITS.map((l) => (
              <div key={l.key}>
                <label className={label} htmlFor={`bot-${l.key}`}>{l.name}</label>
                <input id={`bot-${l.key}`} type="number" inputMode="numeric" min={c.bounds[l.key][0]} max={c.bounds[l.key][1]} value={draft[l.key] ?? String(s[l.key])} onChange={(e) => setDraft({ ...draft, [l.key]: e.target.value })} className={field} />
                <p className="mt-1 text-xs text-gray-500">{l.hint} From {num(c.bounds[l.key][0])} to {num(c.bounds[l.key][1])}.</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy || !changed.length || !!bad} className={btnPrimary}>Save the limits</button>
            {bad && <p role="alert" className="text-[13px] text-red-700">{bad.name}: from {num(c.bounds[bad.key][0])} to {num(c.bounds[bad.key][1])}.</p>}
          </div>
        </form>
      </Section>
      <Section title="Who changed what">
        {s.changes.length ? <ul className="divide-y divide-gray-200">{s.changes.slice(0, 12).map((x, i) => <li key={i} className="py-2 text-[13px] text-gray-800">{x.what}<span className="block text-xs text-gray-500">{x.by.split('@')[0]}, {formatDateTime(x.at)}</span></li>)}</ul> : <p className="text-[13px] text-gray-500">Nothing has been changed yet.</p>}
      </Section>
    </div>
  )
}

interface Index { indexed?: boolean; pages?: number; chunks?: number; updatedAt?: string; job?: { state: string; progress?: string; error?: string; startedAt?: string; result?: { pages: number; changedPages: number } } }

function Knowledge({ notify }: { notify: (m: string, e?: boolean) => void }) {
  const [info, setInfo] = useState<Index | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => { api<Index>('/api/admin/site-index').then((i) => { setInfo(i); setError('') }).catch((e) => setError(e.message)) }, [])
  useEffect(load, [load])
  // A run that stopped with the server still says "running": after half an hour it is not believed
  const running = info?.job?.state === 'running' && Date.now() - Date.parse(info.job.startedAt || '') < 30 * 60_000
  useEffect(() => { if (!running) return; const t = setInterval(load, 8000); return () => clearInterval(t) }, [running, load])
  if (error) return <DataError what="what the assistant knows" detail={error} onRetry={load} />
  if (!info) return <Loading rows={2} />
  const days = info.updatedAt ? Math.floor((Date.now() - Date.parse(info.updatedAt)) / 86_400_000) : null
  const start = async () => { try { await api('/api/admin/site-index', { method: 'POST', body: '{}' }); notify('Reading the website. It takes a few minutes.'); setTimeout(load, 1500) } catch (e) { notify((e as Error).message, true) } }
  return (
    <div className="space-y-4">
      {!running && days !== null && days >= 3 && <Notice tone="warning">The website was last read {days} days ago. It should be read every morning. Press &quot;Read the website now&quot;, and if this line is still here tomorrow, something is wrong.</Notice>}
      {info.job?.state === 'error' && <Notice tone="error">The last reading failed: {info.job.error}</Notice>}
      <Section title="What it knows" description="The assistant answers from our own pages, courses and documents, never from the open internet."
        actions={<button type="button" onClick={start} disabled={running} className={btn}><RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} aria-hidden />{running ? 'Reading…' : 'Read the website now'}</button>}>
        {info.indexed ? (
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px]">
            <div><dt className="text-gray-500">Pages</dt><dd className="text-base font-semibold tabular-nums text-gray-900">{num(info.pages)}</dd></div>
            <div><dt className="text-gray-500">Extracts it searches</dt><dd className="text-base font-semibold tabular-nums text-gray-900">{num(info.chunks)}</dd></div>
            <div><dt className="text-gray-500">Last read</dt><dd className="text-base font-semibold text-gray-900">{info.updatedAt ? formatDateTime(info.updatedAt) : 'Never'}</dd></div>
          </dl>
        ) : <p className="text-[13px] text-gray-700">The website has not been read yet, so the assistant knows only its list of courses and services.</p>}
        {running && <p className="mt-3 text-[13px] text-gray-700">Now: {info.job?.progress || 'starting'}</p>}
        <p className="mt-4 text-xs text-gray-500">It is read again every morning and after each change to the website. Only pages that changed are worked on.</p>
      </Section>
    </div>
  )
}
