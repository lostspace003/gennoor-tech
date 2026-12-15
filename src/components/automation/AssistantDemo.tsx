'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, GraduationCap, Pause, Play, Presentation, Workflow } from 'lucide-react'
import { Ico } from '@/components/stage/Ico'
import { SCENES, type DemoKind } from '@/data/assistant-poc'

const LOOK = { course: { icon: GraduationCap, tone: 'blue' }, training: { icon: Presentation, tone: 'violet' }, automation: { icon: Workflow, tone: 'cyan' } } as const satisfies Record<DemoKind, unknown>

/** Typing, thinking, answering, the card; then the next question. In milliseconds. */
const TYPE = 34, THINK = 1300, CARD = 1100, REST = 4200

/**
 * The assistant answering, as a moving picture: the questions are typed, the answer and its card arrive. It is drawn,
 * not filmed, so it is sharp on every screen and follows the light and the dark look. It can be stopped, and it stands
 * still, finished, for anyone who asks for less movement.
 */
export default function AssistantDemo({ small }: { small?: boolean }) {
  const [scene, setScene] = useState(0)
  const [typed, setTyped] = useState<number>(SCENES[0].question.length)
  const [stage, setStage] = useState<'type' | 'think' | 'answer' | 'card'>('card')
  const [on, setOn] = useState(false)
  const s = SCENES[scene]

  useEffect(() => { if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setOn(true) }, [])
  useEffect(() => {
    if (!on) return
    const go = (f: () => void, ms: number) => { const t = setTimeout(f, ms); return () => clearTimeout(t) }
    if (stage === 'type') return typed < s.question.length ? go(() => setTyped(typed + 1), TYPE) : go(() => setStage('think'), 350)
    if (stage === 'think') return go(() => setStage('answer'), THINK)
    if (stage === 'answer') return go(() => setStage('card'), CARD)
    return go(() => { setScene((scene + 1) % SCENES.length); setTyped(0); setStage('type') }, REST)
  }, [on, stage, typed, scene, s.question.length])

  const look = LOOK[s.kind]
  return (
    <figure className="relative">
      <figcaption className="sr-only">The assistant answering real questions. {SCENES.map((x) => `Asked: ${x.question}. Answer: ${x.answer} It then shows: ${x.card}.`).join(' ')}</figcaption>
      <div className="st-card overflow-hidden !p-0" aria-hidden="true">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/gennoorbot-face-live.webp" alt="" className="w-9 h-9 rounded-full object-cover" />
          <div><div className="text-[15px] font-semibold leading-tight text-gray-900">GennoorCare</div><div className="text-[12.5px] text-gray-600">Gennoor&apos;s AI assistant</div></div>
        </div>
        <div className={`px-4 py-5 ${small ? 'h-[384px]' : 'h-[384px] sm:h-[330px]'} overflow-hidden`}>
          <div className="flex justify-end min-h-[70px] items-start">
            {typed > 0 && <p className="max-w-[88%] rounded-[18px] rounded-br-md bg-primary-50 px-4 py-2.5 text-[15px] leading-relaxed text-gray-900">{s.question.slice(0, typed)}</p>}
          </div>
          {stage === 'think' && <div className="mt-4 flex gap-1.5">{[0, 1, 2].map((d) => <i key={d} className="gcare-dot w-2 h-2 rounded-full bg-gray-400" style={{ animationDelay: `${d * 0.18}s` }} />)}</div>}
          {(stage === 'answer' || stage === 'card') && <p key={scene} className="gcare-in mt-4 text-[15px] leading-[1.6] text-gray-800">{s.answer}</p>}
          {stage === 'card' && (
            <div className="gcare-in mt-3 flex items-center gap-3.5 rounded-2xl border border-gray-200 p-3.5">
              <Ico icon={look.icon} tone={look.tone} size={38} />
              <div className="min-w-0 flex-1"><div className="text-[14.5px] font-semibold leading-snug text-gray-900">{s.card}</div><div className="text-[13px] leading-snug text-gray-600 mt-0.5">{s.line}</div></div>
              <ArrowRight className="w-4 h-4 text-gray-500" />
            </div>
          )}
        </div>
      </div>
      <button type="button" onClick={() => setOn(!on)} className="absolute top-3 right-3 w-9 h-9 grid place-items-center rounded-full text-gray-600 hover:bg-gray-100" aria-label={on ? 'Stop the moving picture' : 'Play the moving picture'}>
        {on ? <Pause className="w-4 h-4" aria-hidden /> : <Play className="w-4 h-4" aria-hidden />}
      </button>
    </figure>
  )
}
