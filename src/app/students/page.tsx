import type { Metadata } from 'next'
import Link from 'next/link'
import { Award, BadgeCheck, BookOpen, FlaskConical, GraduationCap, Mic, School, Users } from 'lucide-react'
import { pageMeta } from '@/lib/seo'
import Ground from '@/components/stage/Ground'
import { Ico } from '@/components/stage/Ico'

export const metadata: Metadata = pageMeta({
  title: 'AI courses for engineering students',
  description: 'Certification courses, hands-on labs and real projects in AI for students of IT, computer science, AI and ML. And sessions for student clubs and colleges.',
  path: '/students',
  image: 'students',
})

/** What a student does in a course. It is a sequence, so it is numbered. */
const PATH = [
  { icon: BookOpen, tone: 'blue', title: 'Learn', body: 'Short video lessons with captions, at your own pace.' },
  { icon: FlaskConical, tone: 'violet', title: 'Build', body: 'Labs run on camera, then a real project of your own.' },
  { icon: Award, tone: 'gold', title: 'Prove it', body: 'Quizzes as you go, and preparation for the certification exam.' },
] as const

const OFFER = [
  { icon: GraduationCap, tone: 'blue', title: 'Certification courses', body: 'Microsoft, Google, AWS and Claude: the skills employers ask for, and the exam that shows it.', href: '/studio', cta: 'See the courses' },
  { icon: FlaskConical, tone: 'violet', title: 'Real projects', body: 'Build an AI agent or an app you can show in an interview, step by step.', href: '/studio', cta: 'Open the Learning Studio' },
  { icon: BadgeCheck, tone: 'claude', title: 'Claude certification prep', body: 'Prepare for the Claude certifications, from the foundations to the professional level.', href: '/claude/certifications', cta: 'See the certifications' },
] as const

/** For the people who run a club or a department. */
const GROUPS = [
  { icon: Mic, tone: 'violet', title: 'A session for your club', body: 'A live online session on a topic your members choose: building an AI agent, Copilot, or preparing for a certification.' },
  { icon: School, tone: 'blue', title: 'A programme with your department', body: 'Courses and labs for a class or a batch, planned with the faculty around the semester.' },
  { icon: Users, tone: 'cyan', title: 'Your members, one place', body: 'Everyone learns in the Learning Studio, and you can see how the group is moving.' },
] as const

const turn = (i: number) => ({ '--i': i }) as React.CSSProperties

export default function StudentsPage() {
  return (
    <div>
      {/* ===== Top: who it is for, and the three steps of a course ===== */}
      <Ground glow="deep" mx={60} my={44} className="px-4 sm:px-6 pt-8 lg:pt-12 pb-10 lg:pb-14">
        <div className="max-w-[1120px] mx-auto grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] gap-9 lg:gap-12 items-center">
          <div className="text-center lg:text-left">
            <h1 className="st-rise display-hero">AI skills for students.</h1>
            <p className="st-rise text-[clamp(17px,1.6vw,21px)] leading-[1.5] text-gray-600 max-w-[520px] mx-auto lg:mx-0 mt-5" style={turn(1)}>
              Courses, labs and certification preparation for students of IT, computer science, AI and ML.
            </p>
            <div className="st-rise flex flex-col sm:flex-row flex-wrap gap-x-6 gap-y-4 justify-center lg:justify-start items-center mt-8" style={turn(2)}>
              <Link href="/studio" className="st-pill">See the courses</Link>
              <Link href="/contact?topic=student-club" className="st-link text-[16px]">Invite us to your club ›</Link>
            </div>
          </div>
          <ol className="grid gap-3" aria-label="How a course works">
            {PATH.map((p, i) => (
              <li key={p.title} className="st-left st-card relative flex items-center gap-5 p-5" style={turn(i + 2)}>
                <Ico icon={p.icon} tone={p.tone} size={44} />
                <div className="min-w-0">
                  <h2 className="text-[19.5px] font-bold tracking-[-0.01em] text-gray-900">{p.title}</h2>
                  <p className="text-[15px] leading-[1.5] text-gray-600 mt-1">{p.body}</p>
                </div>
                <span className="st-num absolute right-5 top-3.5 !text-[28px] sm:!text-[34px]" aria-hidden="true">0{i + 1}</span>
              </li>
            ))}
          </ol>
        </div>
      </Ground>

      {/* ===== What a student gets ===== */}
      <section className="px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="for-you">
        <div className="max-w-[1120px] mx-auto">
          <h2 id="for-you" className="display-section">What you can learn.</h2>
          <p className="lede mt-3 max-w-[620px]">Watch the preview lessons of any course before you decide.</p>
          <div className="grid md:grid-cols-3 gap-4 mt-8">
            {OFFER.map(o => (
              <Link key={o.title} href={o.href} className="st-card group flex flex-col p-5 sm:p-6">
                <Ico icon={o.icon} tone={o.tone} size={44} />
                <h3 className="text-[19.5px] font-bold tracking-[-0.01em] text-gray-900 mt-5">{o.title}</h3>
                <p className="text-[15px] leading-[1.55] text-gray-600 mt-2 flex-1">{o.body}</p>
                <span className="st-link text-[14.5px] mt-5">{o.cta} ›</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ===== For student clubs and colleges ===== */}
      <section className="bg-gray-50 px-4 sm:px-6 py-10 lg:py-14" aria-labelledby="clubs">
        <div className="max-w-[1120px] mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div className="max-w-[620px]">
              <h2 id="clubs" className="display-section">For student clubs and colleges.</h2>
              <p className="lede mt-3">Run a tech club, a developer group or a department? Bring AI training to your members.</p>
            </div>
            <Link href="/contact?topic=student-club" className="st-pill st-ghost whitespace-nowrap">Invite us</Link>
          </div>
          <div className="grid md:grid-cols-3 gap-4 mt-8">
            {GROUPS.map(g => (
              <div key={g.title} className="st-card flex flex-col p-5 sm:p-6">
                <Ico icon={g.icon} tone={g.tone} size={44} />
                <h3 className="text-[19.5px] font-bold tracking-[-0.01em] text-gray-900 mt-5">{g.title}</h3>
                <p className="text-[15px] leading-[1.55] text-gray-600 mt-2">{g.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 py-12 lg:py-16 text-center">
        <h2 className="display-section max-w-[680px] mx-auto">Start with one course.</h2>
        <p className="lede mt-3.5 max-w-[480px] mx-auto">Pick a certification or a project, and watch the preview lessons first.</p>
        <div className="mt-8"><Link href="/studio" className="st-pill">Open the Learning Studio</Link></div>
      </section>
    </div>
  )
}
