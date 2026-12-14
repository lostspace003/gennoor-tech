'use client'

import { useCallback, useEffect, useState } from 'react'
import { Video, CalendarClock, PhoneCall } from 'lucide-react'
import { EmptyState, Loading, Notice, Pill, Segmented, ask, btn, btnPrimary, field, small } from '@/components/admin/ui'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'

interface Call {
  id: string; status: 'pending' | 'approved' | 'declined'; createdAt: string; name: string; email: string; phone: string; country: string
  audience: string; teamSize: number; organization: string; userLocation: string; orgLocation: string; note: string; course: string
  whenIst: string; whenTheirs: string; teamsUrl: string
  proposalStatus: '' | 'awaiting' | 'accepted' | 'declined'; proposalMessage: string; proposedIst: string; proposedTheirs: string
}

interface Day { date: string; slots: { time: string; open: boolean }[] }

const TONE: Record<Call['status'], 'warn' | 'good' | 'bad'> = { pending: 'warn', approved: 'good', declined: 'bad' }
const SAY: Record<Call['status'], string> = { pending: 'Waiting', approved: 'Approved', declined: 'Declined' }

/** Tech calls (the /tech-call form): approving one creates the Teams meeting from admin@gennoor.com and emails the confirmation. Part of Calls & bookings. */
export default function TechCallsSection() {
  const [calls, setCalls] = useState<Call[] | null>(null)
  const [filter, setFilter] = useState<'pending' | 'approved' | 'declined' | 'all'>('pending')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [days, setDays] = useState<Day[]>([])
  const [askId, setAskId] = useState('')
  const [pDate, setPDate] = useState('')
  const [pTime, setPTime] = useState('')
  const [pMsg, setPMsg] = useState('')

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/tech-calls')
    if (!r.ok) { setError(`Could not load the tech calls (the server answered ${r.status}). Retry with the page's Refresh.`); return }
    setCalls((await r.json()).calls)
  }, [])
  useEffect(() => { load() }, [load])

  const act = async (id: string, action: 'approve' | 'decline') => {
    if (action === 'decline' && !(await ask({ title: 'Decline this request?', body: 'The visitor is emailed to say the call will not go ahead.', yes: 'Decline', danger: true }))) return
    setBusy(id); setError('')
    const r = await fetch('/api/admin/tech-calls', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }) })
    setBusy('')
    if (!r.ok) setError((await r.json().catch(() => ({}))).error || 'Action failed')
    await load()
  }

  const openAsk = async (id: string) => {
    setAskId(id); setPDate(''); setPTime(''); setPMsg(''); setError('')
    const r = await fetch('/api/tech-call/slots')
    if (r.ok) setDays((await r.json()).days)
  }

  const sendAsk = async (id: string) => {
    setBusy(id); setError('')
    const r = await fetch('/api/admin/tech-calls', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action: 'propose', date: pDate, time: pTime, message: pMsg }) })
    setBusy('')
    if (!r.ok) { setError((await r.json().catch(() => ({}))).error || 'Could not send'); return }
    setAskId('')
    await load()
  }

  const byStatus = (calls || []).filter(c => filter === 'all' || c.status === filter)
  const v = useListView(byStatus, { date: c => c.createdAt, text: c => `${c.name} ${c.email} ${c.organization} ${c.country} ${c.course} ${c.note}`, pageSize: 8 })
  const shown = v.rows

  const count = (f: Call['status']) => (calls || []).filter(c => c.status === f).length
  return (
    <div>
      <p className="mb-3 text-[13px] text-gray-500">Approving a request creates the Microsoft Teams meeting from admin@gennoor.com and emails the confirmation.</p>
      <div className="mb-3">
        <Segmented ariaLabel="Which requests" value={filter} onChange={setFilter}
          options={[
            { key: 'pending', label: 'Waiting', count: calls ? count('pending') : undefined },
            { key: 'approved', label: 'Approved', count: calls ? count('approved') : undefined },
            { key: 'declined', label: 'Declined', count: calls ? count('declined') : undefined },
            { key: 'all', label: 'All', count: calls?.length },
          ]} />
      </div>
      <ListToolbar v={v} noun="request" />
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>
      {!calls ? <Loading rows={3} /> : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-raised"><EmptyState icon={PhoneCall} title={filter === 'pending' ? 'No request is waiting for you.' : 'No request here.'} hint={filter === 'pending' ? 'New requests from the website appear here.' : undefined} /></div>
      ) : (
        <ul className="space-y-3">
          {shown.map(c => (
            <li key={c.id} className="bg-raised border border-gray-200 rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-gray-900 break-words">{c.name}</h2>
                    <Pill tone={TONE[c.status]} dot>{SAY[c.status]}</Pill>
                  </div>
                  <p className="text-sm text-gray-600">{c.organization} · {c.audience === 'Team' ? `Team of ${c.teamSize}` : 'Individual'} · {c.country}</p>
                </div>
                <div className="sm:text-right text-sm">
                  <p className="font-medium text-gray-900">{c.whenIst}</p>
                  <p className="text-gray-500">Their time: {c.whenTheirs}</p>
                </div>
              </div>
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm mt-3 pt-3 border-t border-gray-200 text-gray-700 break-words">
                <div><dt className="inline text-gray-500">Email: </dt><dd className="inline">{c.email} (verified)</dd></div>
                <div><dt className="inline text-gray-500">Phone: </dt><dd className="inline">{c.phone}</dd></div>
                <div><dt className="inline text-gray-500">User location: </dt><dd className="inline">{c.userLocation || 'N/A'}</dd></div>
                <div><dt className="inline text-gray-500">Organization location: </dt><dd className="inline">{c.orgLocation || 'N/A'}</dd></div>
                <div className="sm:col-span-2"><dt className="inline text-gray-500">Course: </dt><dd className="inline">{c.course || 'General'}</dd></div>
                <div className="sm:col-span-2"><dt className="inline text-gray-500">Looking for: </dt><dd className="inline">{c.note}</dd></div>
              </dl>
              {c.status === 'approved' && c.teamsUrl && <a href={c.teamsUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 mt-3 text-sm text-primary-700 hover:underline"><Video className="w-4 h-4" />Teams meeting link</a>}
              {c.proposalStatus && (
                <p className={`mt-3 text-sm rounded-lg border px-3 py-2 break-words ${c.proposalStatus === 'awaiting' ? 'bg-amber-50 border-amber-200 text-amber-900' : c.proposalStatus === 'accepted' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                  {c.proposalStatus === 'awaiting' && `Waiting for the visitor to answer: ${c.proposedIst} (their time ${c.proposedTheirs})`}
                  {c.proposalStatus === 'accepted' && 'The visitor confirmed the new time. The updated invite was sent automatically.'}
                  {c.proposalStatus === 'declined' && `The visitor said no to ${c.proposedIst}. The time above is unchanged.`}
                </p>
              )}
              {(c.status === 'pending' || c.status === 'approved') && askId !== c.id && (
                <button onClick={() => openAsk(c.id)} className={`mt-3 ${btn} ${small}`}><CalendarClock className="w-3.5 h-3.5" />Ask for a different time</button>
              )}
              {askId === c.id && (
                <div className="mt-3 border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-3">
                  <p className="text-sm font-medium text-gray-900">Suggest a new date and time (IST, only open slots are listed)</p>
                  <div className="flex flex-wrap gap-3">
                    <select value={pDate} onChange={e => { setPDate(e.target.value); setPTime('') }} className={`${field} !w-auto`} aria-label="New date">
                      <option value="">Date</option>
                      {days.filter(d => d.slots.some(s => s.open)).map(d => <option key={d.date} value={d.date}>{d.date}</option>)}
                    </select>
                    <select value={pTime} onChange={e => setPTime(e.target.value)} disabled={!pDate} className={`${field} !w-auto`} aria-label="New time">
                      <option value="">Time</option>
                      {days.find(d => d.date === pDate)?.slots.filter(s => s.open).map(s => <option key={s.time} value={s.time}>{s.time} IST</option>)}
                    </select>
                  </div>
                  <textarea value={pMsg} onChange={e => setPMsg(e.target.value)} maxLength={1000} rows={3} placeholder="Short message for the visitor (optional)" className={field} />
                  <div className="flex flex-wrap gap-2">
                    <button disabled={!pDate || !pTime || busy === c.id} onClick={() => sendAsk(c.id)} className={btnPrimary}>{busy === c.id ? 'Sending…' : 'Send to the visitor'}</button>
                    <button onClick={() => setAskId('')} className={btn}>Cancel</button>
                  </div>
                  <p className="text-xs text-gray-500">The visitor gets Yes / No buttons. If they say yes, the Teams invite is created or updated and sent automatically. You do not need to confirm it.</p>
                </div>
              )}
              {c.status === 'pending' && (
                <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-gray-200">
                  <button disabled={busy === c.id} onClick={() => act(c.id, 'approve')} className={btnPrimary}>
                    {busy === c.id ? 'Working…' : 'Approve and send Teams invite'}
                  </button>
                  <button disabled={busy === c.id} onClick={() => act(c.id, 'decline')} className={btn}>Decline</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pager v={v} />
    </div>
  )
}
