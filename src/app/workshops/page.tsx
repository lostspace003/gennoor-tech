import { Metadata } from 'next'
import { pageMeta } from '@/lib/seo'
import Link from 'next/link'
import { Bot, Clock, LayoutGrid, MessagesSquare, Sparkles, Users, Workflow } from 'lucide-react'
import Ground from '@/components/stage/Ground'
import Reveal from '@/components/stage/Reveal'
import { Ico } from '@/components/stage/Ico'
import { OpenCustomTraining } from '@/components/custom-training/CustomTraining'

export const metadata: Metadata = pageMeta({
  title: 'Hands-on AI workshops: Claude, Azure AI, Copilot',
  description: 'Hands-on AI workshops taught live by an industry expert: Claude, Azure AI, Copilot Studio and more. See the recaps and join the next session.',
  path: '/workshops',
  image: 'workshops',
})

/** The workshop that has run. Its numbers are the ones on its recap page. */
const LAST = {
  title: 'Claude for Productivity',
  body: 'A hands-on workshop on Claude Cowork, from the basics to Excel, PowerPoint and Chrome.',
  href: '/workshops/claude-cowork',
  facts: [
    { icon: Clock, label: '4 hours 17 minutes' },
    { icon: Users, label: '73 registered, 32 attended' },
    { icon: LayoutGrid, label: '8 hands-on modules' },
  ],
}

/** Workshops we are preparing. No dates until they are set. */
const NEXT = [
  {
    icon: Bot,
    tone: 'blue',
    title: 'Azure AI Agents Bootcamp',
    body: 'Build AI agents with Azure AI Foundry, Semantic Kernel and LangGraph, from a single agent to several working together.',
  },
  {
    icon: MessagesSquare,
    tone: 'violet',
    title: 'Copilot Studio Masterclass',
    body: 'Build copilots for your organization with Microsoft Copilot Studio, from simple chat to plugins that work with Microsoft 365.',
  },
] as const

const turn = (i: number) => ({ '--i': i }) as React.CSSProperties

export default function WorkshopsPage() {
  return (
    <div>
      {/* ===== Top ===== */}
      <Ground glow="violet" mx={70} my={40} className="px-4 sm:px-6 pt-8 lg:pt-12 pb-10 lg:pb-14">
        <div className="max-w-[1120px] mx-auto">
          <h1 className="st-rise display-hero">Workshops</h1>
          <p className="st-rise lede max-w-[620px] mt-5" style={turn(1)}>
            Live, hands-on sessions on AI tools and workflows. You build as we go, taught by an industry expert.
          </p>
          <div className="st-rise flex flex-col sm:flex-row gap-4 sm:gap-6 sm:items-center mt-8" style={turn(2)}>
            <Link href={LAST.href} className="st-pill self-start">See the last workshop</Link>
            <Link href="/webinars" className="st-link text-[16px]">Upcoming live sessions ›</Link>
          </div>
        </div>
      </Ground>

      {/* ===== The workshop that has run ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="last">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="last" className="display-section">The last one.</h2>
          <Reveal>
            <Link href={LAST.href} className="st-card st-lit group mt-6 grid md:grid-cols-[auto_minmax(0,1fr)_auto] gap-5 md:gap-7 items-start md:items-center p-5 sm:p-6">
              <Ico icon={Sparkles} tone="claude" size={44} />
              <div className="min-w-0">
                <h3 className="font-heading text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-gray-900">{LAST.title}</h3>
                <p className="text-[15px] leading-[1.6] text-gray-600 mt-1.5 max-w-[620px]">{LAST.body}</p>
                <ul className="flex flex-wrap gap-x-5 gap-y-2 mt-4">
                  {LAST.facts.map(f => (
                    <li key={f.label} className="inline-flex items-center gap-2 text-[14px] text-gray-500">
                      <f.icon className="w-4 h-4 text-primary-600" aria-hidden />
                      {f.label}
                    </li>
                  ))}
                </ul>
              </div>
              <span className="st-link text-[15px] whitespace-nowrap">See the recap ›</span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ===== Being prepared ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14 bg-gray-50" aria-labelledby="next">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="next" className="display-section">Being prepared.</h2>
          <p className="text-[15.5px] text-gray-600 mt-2 max-w-[620px]">
            We announce the date of each one on our Webinar &amp; Expert Talks page once it is set.
          </p>
          <div className="grid md:grid-cols-2 gap-4 sm:gap-5 mt-6">
            {NEXT.map(w => (
              <Reveal key={w.title}>
                <div className="st-card h-full p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <Ico icon={w.icon} tone={w.tone} size={42} />
                    <span className="st-chip">In preparation</span>
                  </div>
                  <h3 className="font-heading text-[18px] sm:text-[19px] font-bold tracking-[-0.01em] text-gray-900 mt-4">{w.title}</h3>
                  <p className="text-[15px] leading-[1.6] text-gray-600 mt-1.5">{w.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== For a team ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="team">
        <div className="max-w-[1120px] mx-auto">
          <div className="st-card p-5 sm:p-8 grid md:grid-cols-[auto_minmax(0,1fr)] gap-5 md:gap-7 items-start">
            <Ico icon={Workflow} tone="green" size={44} />
            <div>
              <h2 id="team" className="font-heading text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-gray-900">Want a workshop for your team?</h2>
              <p className="text-[15.5px] leading-[1.6] text-gray-600 mt-2 max-w-[620px]">
                We run any of these for one team, on your own tools and examples, online or at your office.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 sm:items-center mt-6">
                <OpenCustomTraining className="st-pill self-start">Ask for a team workshop</OpenCustomTraining>
                <Link href="/resources/calendar" className="st-link text-[16px]">Or book a call ›</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
