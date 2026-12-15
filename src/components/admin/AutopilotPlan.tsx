'use client'

import { useEffect, useState } from 'react'
import { CalendarDays, ChevronDown, Loader2 } from 'lucide-react'
import InfoTip from '@/components/admin/InfoTip'

// The 30-day LinkedIn plan, on the admin centre's Autopilot page. Each post is made two days before its suggested
// time: words, picture and first comment, as a draft in the Social studio, where the owner approves and schedules it
// (owner, 15 December 2026: "I don't want you to schedule"). The switch lets the plan schedule by itself; it is off.

interface Post { id: string; at: string; when: string; page: boolean; format: string; first: string; draftId: string; state: 'waiting' | 'making' | 'ready' | 'scheduled' | 'posted' | 'failed'; error: string }
const TONE: Record<Post['state'], [string, string]> = {
  waiting: ['Made 2 days before', 'bg-gray-100 text-gray-600'],
  making: ['Being made', 'bg-blue-50 text-blue-700'],
  ready: ['Ready to schedule', 'bg-amber-50 text-amber-800'],
  scheduled: ['Scheduled', 'bg-green-50 text-green-700'],
  posted: ['Posted', 'bg-green-50 text-green-700'],
  failed: ['Not made', 'bg-red-50 text-red-700'],
}

export default function AutopilotPlan() {
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [auto, setAuto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/admin/autopilot/plan').then(r => r.json()).then(j => { if (j.posts) { setPosts(j.posts); setAuto(j.settings?.autoSchedule === true) } else setError(j.error || 'Could not load the plan.') }).catch(() => setError('Could not load the plan.'))
  }, [])
  const flip = async () => {
    const on = !auto
    if (on && !window.confirm('The plan will then schedule each post on LinkedIn by itself, two days before its time. Turn this on?')) return
    setBusy(true); setError('')
    const r = await fetch('/api/admin/autopilot/plan', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ autoSchedule: on }) })
    const j = await r.json().catch(() => ({}))
    setBusy(false)
    if (!r.ok) return setError(j.error || 'Not saved.')
    setAuto(j.settings?.autoSchedule === true)
  }
  const ready = posts?.filter(p => p.state === 'ready').length || 0

  return (
    <details className="rounded-xl border border-gray-200 bg-raised shadow-sm mb-4 group">
      <summary className="px-4 py-3 text-sm font-semibold cursor-pointer list-none flex items-center gap-2"><CalendarDays className="w-4 h-4 text-gray-500" />30-day LinkedIn plan<span className="text-xs font-normal text-gray-500">{posts ? `${posts.length} posts${ready ? `, ${ready} ready to schedule` : ''}` : ''}</span><ChevronDown className="w-4 h-4 ml-auto text-gray-400 group-open:rotate-180 transition-transform" /></summary>
      <div className="px-4 pb-4 border-t border-gray-100 pt-4 space-y-3">
        <p className="text-xs text-gray-600">Each post is made two days before its suggested time, with the words, first comment and picture made for it ahead of time. It waits in the Social studio as a draft. Open it there, approve it and schedule it.</p>
        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer w-fit">
          <input type="checkbox" checked={auto} disabled={busy} onChange={flip} />
          Schedule them by themselves
          <InfoTip text="Off: nothing goes to LinkedIn until you schedule it. On: each post is scheduled for its suggested time as soon as it is made, and the autopilot keeps those days free." />
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        </label>
        {error && <div className="text-xs text-red-700">{error}</div>}
        {!posts && !error && <div className="text-xs text-gray-500 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />Loading</div>}
        {posts && (
          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-lg">
            {posts.map(p => (
              <div key={p.id} className="px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                <span className="w-40 shrink-0 text-gray-600">{p.when}</span>
                <span className="flex-1 min-w-[12rem] font-medium leading-snug">{p.first}</span>
                <span className="text-xs text-gray-500">{p.format}{p.page ? ', page reposts' : ''}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded ${TONE[p.state][1]}`} title={p.error || undefined}>{TONE[p.state][0]}</span>
                {p.draftId && <a href={`/admin/social?draft=${encodeURIComponent(p.draftId)}`} className="text-xs text-blue-700 hover:underline">Open</a>}
              </div>
            ))}
          </div>
        )}
      </div>
    </details>
  )
}
