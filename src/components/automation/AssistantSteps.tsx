'use client'

import { useState } from 'react'
import { ClipboardCheck, FileSearch, History, ListChecks, MessageSquareText, ShieldCheck } from 'lucide-react'
import { Ico } from '@/components/stage/Ico'
import { STEPS } from '@/data/assistant-poc'

const LOOK = {
  guard: { icon: ShieldCheck, tone: 'green' }, cache: { icon: History, tone: 'cyan' }, search: { icon: FileSearch, tone: 'blue' },
  decide: { icon: ListChecks, tone: 'violet' }, gate: { icon: ClipboardCheck, tone: 'rose' }, show: { icon: MessageSquareText, tone: 'blue' },
} as const

/** One question followed through six steps. The visitor presses a step; on a phone the open step unfolds in its place. */
export default function AssistantSteps() {
  const [at, setAt] = useState(0)
  const detail = (i: number) => {
    const s = STEPS[i]
    return (
      <>
        <p className="text-[16px] leading-[1.6] text-gray-700">{s.body}</p>
        <dl className="mt-5 rounded-2xl border border-gray-200 bg-surface divide-y divide-gray-200">
          {s.shows.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3 text-[14.5px]"><dt className="text-gray-600">{k}</dt><dd className="font-semibold text-gray-900 text-right">{v}</dd></div>)}
        </dl>
        <p className="mt-4 text-[14px] text-gray-600">From the course: module {s.module}, {s.concept.toLowerCase().replace('rag', 'RAG')}</p>
      </>
    )
  }
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-5 mt-8 items-start">
      <ol className="space-y-2.5">
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <button type="button" onClick={() => setAt(i)} aria-expanded={i === at} className={`w-full st-card !p-3.5 flex items-center gap-4 text-left transition-colors ${i === at ? '!border-primary-600' : 'hover:border-primary-300'}`}>
              <Ico icon={LOOK[s.key].icon} tone={LOOK[s.key].tone} size={40} />
              <span className="min-w-0"><span className="block text-[13px] text-gray-600">Step {i + 1}</span><span className="block text-[16.5px] font-semibold leading-snug text-gray-900">{s.title}</span></span>
            </button>
            {i === at && <div className="gcare-in lg:hidden px-1 pt-4 pb-3">{detail(i)}</div>}
          </li>
        ))}
      </ol>
      <div className="hidden lg:block st-card p-7 sticky top-24" aria-live="polite">
        <div key={at} className="gcare-in">
          <h3 className="text-[22px] font-bold tracking-[-0.015em] text-gray-900 mb-3">{STEPS[at].title}</h3>
          {detail(at)}
        </div>
      </div>
    </div>
  )
}
