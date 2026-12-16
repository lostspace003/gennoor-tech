import type { Metadata } from 'next'
import { SITE_ASSISTANT } from '@/lib/assistants'
import Link from 'next/link'
import { Check, ClipboardCheck, GraduationCap, Hammer, MessageSquareText, SlidersHorizontal } from 'lucide-react'
import { pageMeta } from '@/lib/seo'
import Ground from '@/components/stage/Ground'
import Reveal from '@/components/stage/Reveal'
import { Ico } from '@/components/stage/Ico'
import FilmPlayer from '@/components/home/FilmPlayer'
import { VideoJsonLd } from '@/components/JsonLd'
import films from '@/data/films.json'
import PocRequestForm from '@/components/automation/PocRequestForm'
import AssistantDemo from '@/components/automation/AssistantDemo'
import AssistantSteps from '@/components/automation/AssistantSteps'
import AskAssistant from '@/components/automation/AskAssistant'
import { ASSISTANT_COURSE, ASSISTANT_PAGE, CONCEPTS } from '@/data/assistant-poc'

export const metadata: Metadata = pageMeta({
  title: 'An AI assistant for a website: a proof of concept',
  description: 'See how our website assistant works, step by step, and ask it a question. It answers from our own pages, and every answer is checked first.',
  path: ASSISTANT_PAGE,
  image: 'ai-assistant',
})

const film = films.assistant
const turn = (i: number) => ({ '--i': i }) as React.CSSProperties

const TRY = ['Can you build a chatbot for our website?', 'I know nothing about AI. Where do I start?', 'What is the weather in Dubai today?']

const TEAM = [
  { icon: MessageSquareText, tone: 'blue', title: 'Every chat in one line', body: 'Who it was, what they wanted and how it ended, with the whole chat beside it.' },
  { icon: ClipboardCheck, tone: 'rose', title: 'What people ask for', body: 'All chats counted: the subjects, the offers shown, and who wants a call.' },
  { icon: SlidersHorizontal, tone: 'violet', title: 'The controls', body: 'Switch it off, set the limits, clear saved answers. Each change is recorded.' },
] as const

export default function AiAssistantPage() {
  return (
    <div>
      <VideoJsonLd name={film.title} description={film.transcript} thumbnail={film.poster} contentPath={film.src} seconds={Number(film.seconds)} uploaded="2026-12-15" pagePath={ASSISTANT_PAGE} />
      {/* ===== Top: the promise, and the assistant answering ===== */}
      <Ground glow="green" mx={66} my={40} className="px-4 sm:px-6 pt-8 lg:pt-12 pb-10 lg:pb-14">
        <div className="max-w-[1120px] mx-auto grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-9 lg:gap-14 items-center">
          <div className="text-center lg:text-left">
            <p className="st-rise st-kicker" style={turn(1)}>A proof of concept, live on this website</p>
            <h1 className="st-rise display-hero !text-[clamp(30px,4.2vw,56px)] mt-2" style={turn(1)}>An assistant that understands what people came for.</h1>
            <p className="st-rise text-[clamp(17px,1.5vw,20px)] leading-[1.5] text-gray-600 max-w-[540px] mx-auto lg:mx-0 mt-5" style={turn(2)}>
              {SITE_ASSISTANT}, called GennoorCare in the film, reads our own pages, answers in a few plain words, and shows one useful next step. We built it with the ideas we teach in one course.
            </p>
            <div className="st-rise flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center lg:justify-start items-center mt-8" style={turn(3)}>
              <AskAssistant className="st-pill whitespace-nowrap">Ask it something</AskAssistant>
              <a href="#poc" className="st-link text-[16px] whitespace-nowrap">Have one built for you ›</a>
            </div>
          </div>
          <div className="st-rise" style={turn(2)}>
            <AssistantDemo />
            <p className="text-[13.5px] text-gray-600 mt-3 text-center lg:text-left">Real questions from our tests, with the answers it gave.</p>
          </div>
        </div>
      </Ground>

      {/* ===== The film ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="film">
        <div className="max-w-[1120px] mx-auto grid lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] gap-7 lg:gap-12 items-center">
          <div>
            <h2 id="film" className="display-section">Watch how it works.</h2>
            <p className="lede mt-3.5">A film of a minute and a half. It starts with the promise the assistant should not have made.</p>
          </div>
          <FilmPlayer src={film.src} poster={film.poster} title={film.title} transcript={film.transcript} seconds={film.seconds} />
        </div>
      </section>

      {/* ===== One question, step by step ===== */}
      <section className="bg-gray-50 px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="steps">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="steps" className="display-section">Follow one question.</h2>
          <p className="lede mt-3.5 max-w-[700px]">&ldquo;We are 40 people in finance and need AI training.&rdquo; Six things happen before the answer appears, usually within a few seconds.</p>
          <AssistantSteps />
        </div>
      </section>

      {/* ===== What testing found: the honest part ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="tested">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="tested" className="display-section">Talking is easy. Being right is the work.</h2>
          <p className="lede mt-3.5 max-w-[700px]">We asked it 27 questions and marked every answer. This is one it got wrong, and what we changed.</p>
          <div className="grid md:grid-cols-2 gap-4 mt-8">
            <div className="st-card p-6">
              <p className="text-[14px] font-semibold text-gray-600">First version</p>
              <p className="mt-3 text-[18px] leading-[1.5] text-gray-900">&ldquo;I have noted your interest to book a call about the AB-100 course. We will arrange for this shortly.&rdquo;</p>
              <p className="mt-4 text-[15px] leading-[1.55] text-gray-600">It sounds helpful. But nothing had been noted and nobody was going to call.</p>
            </div>
            <div className="st-card st-lit p-6">
              <p className="text-[14px] font-semibold text-green-700">After the check was added</p>
              <p className="mt-3 text-[18px] leading-[1.5] text-gray-900">&ldquo;You can pick a time to book a call below.&rdquo;</p>
              <p className="mt-4 text-[15px] leading-[1.55] text-gray-600">Now it may only say what is true, and the calendar is right under the words.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Try it ===== */}
      <section className="bg-gray-50 px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="try">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="try" className="display-section">Try it now.</h2>
          <p className="lede mt-3.5 max-w-[640px]">Press a question, or ask your own. The last one is not its job: see what it does.</p>
          <ul className="flex flex-wrap gap-3 mt-7">
            {TRY.map((q) => <li key={q}><AskAssistant question={q} className="rounded-full border border-primary-300 bg-raised px-5 py-3 text-[15.5px] text-left text-primary-700 hover:bg-primary-50 transition-colors">{q}</AskAssistant></li>)}
          </ul>
        </div>
      </section>

      {/* ===== What the team sees ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="team">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="team" className="display-section">Your team stays in charge.</h2>
          <p className="lede mt-3.5 max-w-[640px]">Behind the window is a page for the people who run it.</p>
          <Reveal as="ul" className="grid md:grid-cols-3 gap-4 mt-8">
            {TEAM.map((t, i) => (
              <li key={t.title} className="st-rise st-card p-6" style={turn(i)}>
                <Ico icon={t.icon} tone={t.tone} size={42} />
                <h3 className="text-[18px] font-bold tracking-[-0.01em] text-gray-900 mt-5">{t.title}</h3>
                <p className="text-[15px] leading-[1.55] text-gray-600 mt-2">{t.body}</p>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ===== The course behind it ===== */}
      <section className="bg-gray-50 px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="course">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="course" className="display-section">The ideas come from one course.</h2>
          <p className="lede mt-3.5 max-w-[700px]">Each card is a module of {ASSISTANT_COURSE.title}, and the job it does here.</p>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-8">
            {CONCEPTS.map((c) => (
              <li key={c.module} className="st-card p-5">
                <p className="text-[13.5px] font-semibold text-primary-700">Module {c.module}</p>
                <h3 className="text-[17px] font-bold text-gray-900 mt-1.5">{c.title}</h3>
                <p className="text-[14.5px] leading-[1.5] text-gray-600 mt-1.5">{c.body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[760px] text-[16px] leading-[1.6] text-gray-700">The course also teaches teams of agents that work together. We left that out here on purpose: one assistant was enough. Knowing what to leave out is part of the skill. In the course you practise these ideas in Python; our assistant runs inside this website, so it is written in the website&apos;s own language.</p>
          <Link href={ASSISTANT_COURSE.href} className="st-link text-[16px] inline-block mt-5">See the course ›</Link>
        </div>
      </section>

      {/* ===== Two ways forward ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="next">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="next" className="display-section">Learn to build one, or have one built.</h2>
          <div className="grid lg:grid-cols-2 gap-4 mt-8">
            <div className="st-card p-6 sm:p-7 flex flex-col">
              <div className="flex items-center gap-4"><Ico icon={GraduationCap} tone="blue" size={44} /><h3 className="text-[20px] font-bold tracking-[-0.01em] text-gray-900">Learn it yourself</h3></div>
              <p className="mt-4 text-[15.5px] leading-[1.6] text-gray-700 flex-1">Step-by-step video lessons, labs you run on your own computer, quizzes and a certificate, at your own pace. Or the same subject taught live to your team, around your own work.</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3"><Link href={ASSISTANT_COURSE.href} className="st-pill st-ghost">See the course</Link><Link href="/training" className="st-link text-[15.5px]">Training for a team ›</Link></div>
            </div>
            <div className="st-card st-lit p-6 sm:p-7 flex flex-col">
              <div className="flex items-center gap-4"><Ico icon={Hammer} tone="violet" size={44} /><h3 className="text-[20px] font-bold tracking-[-0.01em] text-gray-900">Have it built for you</h3></div>
              <ul className="mt-4 space-y-3 flex-1">
                {['It answers from your pages and documents', 'We agree in writing what it may and may not say', 'You try it on your own questions before you decide'].map((t) => <li key={t} className="flex items-start gap-3 text-[15.5px] text-gray-900"><Check className="w-5 h-5 text-green-700 shrink-0 mt-0.5" strokeWidth={2} aria-hidden />{t}</li>)}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3"><Link href="/contact#book" className="st-pill">Book a call</Link><a href="#poc" className="st-link text-[15.5px]">Or write to us ›</a></div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== The form ===== */}
      <section id="poc" className="bg-gray-50 px-4 sm:px-6 py-12 lg:py-16 scroll-mt-20" aria-labelledby="poc-title">
        <div className="max-w-[1120px] mx-auto grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-8 lg:gap-12 items-start">
          <div>
            <h2 id="poc-title" className="display-section">What should yours answer?</h2>
            <p className="lede mt-3.5">Tell us who asks, and what they ask most. We reply within one business day, with questions or a short plan, or tell you honestly if it is not a fit.</p>
          </div>
          <div className="st-card p-6 sm:p-8"><PocRequestForm example={`${SITE_ASSISTANT}, the website assistant`} topic="An AI assistant for our website" /></div>
        </div>
      </section>
    </div>
  )
}
