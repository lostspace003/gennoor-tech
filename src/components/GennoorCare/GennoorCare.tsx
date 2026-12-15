'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRight, ArrowUp, BookOpen, CalendarDays, GraduationCap, Mail, Minus, Presentation, SquarePen, ThumbsDown, ThumbsUp, Workflow } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { isChromelessRoute, isLearnRoute } from '@/lib/chrome'
import { botLink } from '@/lib/bot/links'
import { Ico, type Tone } from '@/components/stage/Ico'

/**
 * GennoorCare: the website's assistant, as a calm window at the foot of every public page.
 *
 * The server decides what is said, which card is shown and what comes next (src/app/api/gennoorcare/route.ts); this
 * file draws it. The chat itself is kept on the server under an id, so nothing typed here can change what the
 * assistant believes it said. Another part of a page can open it, with or without a question:
 *   window.dispatchEvent(new CustomEvent('gennoorcare:open', { detail: { question: '…' } }))
 */

interface Offer { title: string; url: string; kind: 'course' | 'training' | 'automation' | 'claude' | 'page'; what: string }
interface Msg {
  role: 'user' | 'assistant'
  content: string
  offer?: Offer | null
  ask?: { question: string; options: string[] } | null
  next?: 'none' | 'book' | 'callback'
}

const FACE = '/logos/gennoorbot-face-live.webp'
const STORE = 'gcare.chat'

const STARTERS: Array<{ icon: LucideIcon; tone: Tone; label: string; question: string }> = [
  { icon: GraduationCap, tone: 'blue', label: 'Find a course for me', question: 'I want to learn AI. Which course fits me?' },
  { icon: Presentation, tone: 'violet', label: 'Train my team', question: 'I am looking for AI training for my team.' },
  { icon: Workflow, tone: 'cyan', label: 'Automate some work', question: 'We have repeated work that we want to automate.' },
  { icon: BookOpen, tone: 'claude', label: 'Prepare for a Claude exam', question: 'I want to prepare for a Claude certification.' },
]

const LOOK: Record<Offer['kind'], { icon: LucideIcon; tone: Tone; go: string }> = {
  course: { icon: GraduationCap, tone: 'blue', go: 'See the course' },
  training: { icon: Presentation, tone: 'violet', go: 'See the training' },
  automation: { icon: Workflow, tone: 'cyan', go: 'See how we work' },
  claude: { icon: BookOpen, tone: 'claude', go: 'See the details' },
  page: { icon: ArrowRight, tone: 'blue', go: 'Open the page' },
}

/** Our own links become links; everything else stays words. The server has checked them too. */
function Words({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').filter((l) => l.trim()).map((line, i) => (
        <p key={i} className={i ? 'mt-2' : ''}>
          {line.split(/(\[[^\]]+\]\([^)]+\))/g).map((part, j) => {
            const md = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
            if (!md) return <span key={j}>{part.replace(/\*\*/g, '')}</span>
            const link = botLink(md[2])
            return link ? <a key={j} href={link.href} className="text-primary-600 underline underline-offset-2">{md[1]}</a> : <span key={j}>{md[1]}</span>
          })}
        </p>
      ))}
    </>
  )
}

export default function GennoorCare() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(false)
  const [sent, setSent] = useState(false)
  const [rated, setRated] = useState<boolean | null>(null)
  const chatId = useRef('')
  const working = useRef(false)
  const list = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)

  // The chat lasts for this tab. A browser that refuses storage must still get the whole site, so every touch is
  // guarded (found 13 November 2026: one unguarded read took every public page down).
  useEffect(() => {
    try {
      const was = JSON.parse(sessionStorage.getItem(STORE) || 'null')
      if (was && Array.isArray(was.msgs)) {
        chatId.current = String(was.id || '')
        setMsgs(was.msgs.slice(-40))
        setSent(!!was.sent)
        if (typeof was.rated === 'boolean') setRated(was.rated)
      }
    } catch { /* no storage: the chat lasts for this page */ }
  }, [])
  useEffect(() => {
    if (!msgs.length) return
    try { sessionStorage.setItem(STORE, JSON.stringify({ id: chatId.current, msgs: msgs.slice(-40), sent, rated })) } catch { /* as above */ }
  }, [msgs, sent, rated])

  const ask = useCallback(async (text: string) => {
    const content = text.trim().slice(0, 500)
    if (!content || working.current) return
    working.current = true
    setBusy(true)
    setInput('')
    setForm(false)
    setMsgs((m) => [...m, { role: 'user', content }])
    let answer: Msg
    try {
      const res = await fetch('/api/gennoorcare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: content, chatId: chatId.current }) })
      const data = await res.json()
      if (data.chatId) chatId.current = data.chatId
      answer = { role: 'assistant', content: data.reply || 'I did not get that. Please try once more.', offer: data.offer, ask: data.ask, next: data.next }
    } catch {
      answer = { role: 'assistant', content: 'The connection dropped. Please try again, or write to [admin@gennoor.com](mailto:admin@gennoor.com).' }
    }
    setMsgs((m) => [...m, answer])
    if (answer.next === 'callback') setForm(true)
    setBusy(false)
    working.current = false
  }, [])

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true)
      const q = (e as CustomEvent).detail?.question
      if (typeof q === 'string') void ask(q)
    }
    window.addEventListener('gennoorcare:open', onOpen)
    return () => window.removeEventListener('gennoorcare:open', onOpen)
  }, [ask])

  // A new answer is read from its first line: the visitor's question goes to the top, the answer follows it
  useEffect(() => {
    const box = list.current
    if (!open || !box) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const mine = box.querySelectorAll<HTMLElement>('[data-mine]')
    const last = mine[mine.length - 1]
    if (last) box.scrollTo({ top: form ? box.scrollHeight : last.offsetTop - 16, behavior: calm ? 'auto' : 'smooth' })
  }, [msgs, busy, form, open])

  const close = useCallback(() => { setOpen(false); setTimeout(() => launcher.current?.focus(), 0) }, [])
  useEffect(() => {
    if (!open) return
    // On a phone the keyboard would cover the greeting, so the field waits for a touch there
    if (window.matchMedia('(min-width: 640px)').matches) field.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  // The admin centre, the CRM and the lesson player have helpers of their own
  if (isChromelessRoute(pathname) && !isLearnRoute(pathname)) return null

  const tell = (body: object) => { if (chatId.current) fetch('/api/gennoorcare/feedback', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatId: chatId.current, ...body }) }).catch(() => {}) }
  const restart = () => {
    chatId.current = ''
    setMsgs([]); setForm(false); setSent(false); setRated(null)
    try { sessionStorage.removeItem(STORE) } catch { /* nothing was kept */ }
    field.current?.focus()
  }
  const answers = msgs.filter((m) => m.role === 'assistant').length
  const lastIndex = msgs.length - 1

  if (!open) {
    return (
      <button
        ref={launcher}
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 rounded-full transition-transform motion-safe:hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-2"
        aria-label={msgs.length ? 'Continue your chat with GennoorCare' : 'Chat with GennoorCare'}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FACE} alt="" className="w-14 h-14 rounded-full object-cover drop-shadow-lg" />
      </button>
    )
  }

  return (
    <section
      role="dialog"
      aria-label="GennoorCare, the Gennoor assistant"
      className="gcare-in fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 z-50 sm:w-[400px] h-[100dvh] sm:h-[640px] sm:max-h-[calc(100dvh-40px)] bg-raised text-gray-900 sm:rounded-[22px] shadow-2xl sm:border border-gray-200 flex flex-col overflow-hidden"
    >
      <header className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={FACE} alt="" className="w-10 h-10 rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-tight text-gray-900">GennoorCare</h2>
          <p className="text-[13px] text-gray-600 leading-tight mt-0.5">Gennoor&apos;s AI assistant</p>
        </div>
        {msgs.length > 0 && (
          <button onClick={restart} disabled={busy} className="w-10 h-10 grid place-items-center rounded-full text-gray-600 hover:bg-gray-100 disabled:opacity-40" aria-label="Start a new chat" title="Start a new chat"><SquarePen className="w-[18px] h-[18px]" aria-hidden /></button>
        )}
        <button onClick={close} className="w-10 h-10 grid place-items-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close. Your chat is kept" title="Close"><Minus className="w-5 h-5" aria-hidden /></button>
      </header>

      <div ref={list} className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-5" aria-live="polite" aria-busy={busy}>
        {!msgs.length && (
          <div>
            <p className="text-[22px] font-bold tracking-[-0.02em] leading-snug text-gray-900">What would you like to get done?</p>
            <p className="text-[15px] leading-relaxed text-gray-600 mt-2">Ask in your own words and I will point you to what fits: a course, training for your team, or some work we can automate.</p>
            <ul className="mt-5 space-y-2.5">
              {STARTERS.map((s) => (
                <li key={s.label}>
                  <button onClick={() => void ask(s.question)} className="w-full flex items-center gap-3.5 rounded-2xl border border-gray-200 px-3.5 py-3 text-left hover:border-primary-300 hover:bg-gray-50 transition-colors">
                    <Ico icon={s.icon} tone={s.tone} size={38} />
                    <span className="flex-1 text-[15.5px] font-medium text-gray-900">{s.label}</span>
                    <ArrowRight className="w-4 h-4 text-gray-500" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {msgs.map((m, i) => m.role === 'user' ? (
          <div key={i} data-mine className={`flex justify-end ${i ? 'mt-6' : ''}`}>
            <p className="max-w-[85%] rounded-[18px] rounded-br-md bg-primary-50 px-4 py-2.5 text-[15px] leading-relaxed text-gray-900 break-words whitespace-pre-line">{m.content}</p>
          </div>
        ) : (
          <div key={i} className="gcare-in mt-4 text-[15px] leading-[1.6] text-gray-800 break-words">
            <Words text={m.content} />
            {m.offer && botLink(m.offer.url) && <OfferCard offer={m.offer} />}
            {m.next === 'book' && (
              <Link href="/contact#book" onClick={() => { tell({ booking: true }); if (window.matchMedia('(max-width: 639px)').matches) setOpen(false) }} className="mt-3 flex items-center gap-3.5 rounded-2xl border border-gray-200 p-3.5 hover:border-primary-300 transition-colors">
                <Ico icon={CalendarDays} tone="green" size={40} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[15px] font-semibold text-gray-900">Pick a time for a call</span>
                  <span className="block text-[13.5px] text-gray-600">Choose a slot in our calendar</span>
                </span>
                <ArrowRight className="w-4 h-4 text-gray-500" aria-hidden />
              </Link>
            )}
            {m.ask && i === lastIndex && !form && (
              <div className="mt-4">
                <p className="text-[14px] font-medium text-gray-900">{m.ask.question}</p>
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {m.ask.options.map((o) => (
                    <button key={o} onClick={() => void ask(o)} disabled={busy} className="rounded-full border border-primary-300 px-3.5 py-2 text-[14px] text-primary-700 hover:bg-primary-50 transition-colors">{o}</button>
                  ))}
                </div>
              </div>
            )}
            {i === lastIndex && !form && !sent && m.next === 'book' && (
              <button onClick={() => setForm(true)} className="mt-3 inline-flex items-center gap-2 py-1 text-[14px] text-primary-700 hover:underline underline-offset-2"><Mail className="w-4 h-4" aria-hidden />Or leave your details</button>
            )}
            {i === lastIndex && answers >= 2 && !form && !busy && (
              <div className="mt-4 flex items-center gap-1 text-[13px] text-gray-600">
                {rated === null ? (
                  <>
                    <span className="mr-1">Is this helping?</span>
                    <button onClick={() => { setRated(true); tell({ helpful: true }) }} className="w-9 h-9 grid place-items-center rounded-full hover:bg-gray-100" aria-label="Yes, this is helping"><ThumbsUp className="w-4 h-4" aria-hidden /></button>
                    <button onClick={() => { setRated(false); tell({ helpful: false }) }} className="w-9 h-9 grid place-items-center rounded-full hover:bg-gray-100" aria-label="No, this is not helping"><ThumbsDown className="w-4 h-4" aria-hidden /></button>
                  </>
                ) : <span>{rated ? 'Thank you, good to know.' : 'Thank you for telling us. You can also leave your details and a person will help.'}</span>}
              </div>
            )}
          </div>
        ))}

        {busy && (
          <div className="mt-4 flex items-center gap-1.5" role="status">
            <span className="sr-only">GennoorCare is writing</span>
            {[0, 1, 2].map((d) => <i key={d} className="gcare-dot w-2 h-2 rounded-full bg-gray-400" style={{ animationDelay: `${d * 0.18}s` }} />)}
          </div>
        )}

        {form && !sent && (
          <DetailsForm
            chatId={chatId.current}
            interest={msgs.filter((m) => m.role === 'user').slice(-3).map((m) => m.content).join(' | ')}
            onCancel={() => setForm(false)}
            onDone={(name) => { setSent(true); setForm(false); setMsgs((m) => [...m, { role: 'assistant', content: `Thank you, ${name}. Your details are with our team, and a person will write to you.` }]) }}
          />
        )}
      </div>

      <footer className="px-3 pt-3 pb-[max(10px,env(safe-area-inset-bottom))] border-t border-gray-200 shrink-0">
        <form onSubmit={(e) => { e.preventDefault(); void ask(input) }} className="flex items-end gap-2 rounded-[22px] border border-gray-300 bg-surface pl-4 pr-1.5 py-1.5 focus-within:border-primary-500">
          <textarea
            ref={field}
            rows={1}
            value={input}
            maxLength={500}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(input) } }}
            placeholder="Ask a question"
            aria-label="Your question"
            className="gcare-field flex-1 min-w-0 resize-none bg-transparent py-2 text-[16px] leading-6 max-h-24 text-gray-900 placeholder:text-gray-500 border-0 outline-none focus:outline-none focus:ring-0"
          />
          <button type="submit" disabled={busy || !input.trim()} className="w-10 h-10 shrink-0 grid place-items-center rounded-full bg-primary-600 text-[#fff] disabled:bg-gray-200 disabled:text-gray-500 transition-colors" aria-label="Send"><ArrowUp className="w-5 h-5" aria-hidden /></button>
        </form>
        <p className="text-center text-[12px] text-gray-600 mt-2">AI can make mistakes. Please do not share private details.</p>
      </footer>
    </section>
  )
}

function OfferCard({ offer }: { offer: Offer }) {
  const look = LOOK[offer.kind] || LOOK.page
  return (
    <a href={botLink(offer.url)!.href} className="group mt-3 flex items-start gap-3.5 rounded-2xl border border-gray-200 p-3.5 hover:border-primary-300 transition-colors">
      <Ico icon={look.icon} tone={look.tone} size={40} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold leading-snug text-gray-900">{offer.title}</span>
        <span className="block text-[13.5px] leading-snug text-gray-600 mt-1 line-clamp-3">{offer.what}</span>
        <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-primary-700 mt-2">{look.go}<ArrowRight className="w-3.5 h-3.5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden /></span>
      </span>
    </a>
  )
}

function DetailsForm({ chatId, interest, onCancel, onDone }: { chatId: string; interest: string; onCancel: () => void; onDone: (firstName: string) => void }) {
  const [v, setV] = useState({ name: '', email: '', company: '', phone: '', website_hp: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      const res = await fetch('/api/gennoorcare/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, interest, chatId }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error)
      onDone(v.name.trim().split(/\s+/)[0])
    } catch (err) {
      setError((err as Error).message || 'That did not go through. Please write to admin@gennoor.com.')
      setBusy(false)
    }
  }
  const input = (k: 'name' | 'email' | 'company' | 'phone', label: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className="block text-[13.5px] text-gray-700 mb-1">{label}</span>
      <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="w-full rounded-xl border border-gray-300 bg-surface px-3 py-2.5 text-[16px] text-gray-900 focus:border-primary-500 focus:outline-none" {...more} />
    </label>
  )
  return (
    <form onSubmit={send} className="gcare-in mt-4 rounded-2xl border border-gray-200 p-4 space-y-3">
      <p className="text-[15px] font-semibold text-gray-900">Where can we reach you?</p>
      {input('name', 'Your name', { required: true, autoComplete: 'name', maxLength: 80 })}
      {input('email', 'Email', { required: true, type: 'email', autoComplete: 'email', maxLength: 120 })}
      {input('company', 'Company or college, if any', { autoComplete: 'organization', maxLength: 100 })}
      {input('phone', 'Phone, if you prefer a call', { type: 'tel', autoComplete: 'tel', maxLength: 30 })}
      <input value={v.website_hp} onChange={(e) => setV({ ...v, website_hp: e.target.value })} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {error && <p role="alert" className="text-[13.5px] text-red-700">{error}</p>}
      <div className="flex items-center gap-3 pt-1">
        <button type="submit" disabled={busy} className="rounded-full bg-primary-600 text-[#fff] px-5 py-2.5 text-[15px] font-medium disabled:opacity-60">{busy ? 'Sending' : 'Send'}</button>
        <button type="button" onClick={onCancel} className="px-2 py-2 text-[14px] text-gray-600 hover:underline">Not now</button>
      </div>
    </form>
  )
}
