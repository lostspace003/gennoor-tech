import { BookOpen, KeyRound, MailCheck } from 'lucide-react'
import { pageMeta } from '@/lib/seo'
import { courseChoices } from '@/lib/complimentary'
import ComplimentaryForm from '@/components/ComplimentaryForm'
import { Ico } from '@/components/stage/Ico'

export const dynamic = 'force-dynamic'

export const metadata = pageMeta({
  title: 'Complimentary access to the Learning Studio',
  description: 'Ask for complimentary access to up to two Learning Studio courses. Choose the courses, and we email a code for each.',
  path: '/complimentary-access',
})

const QUESTIONS = [
  { q: 'Is there anything to pay?', a: 'No. Complimentary access opens the whole course: every lesson, lab and quiz. You are not asked for a card.' },
  { q: 'How long until I get my code?', a: 'Our team looks at each request and usually replies by email within one working day, with a code for each course you chose.' },
  { q: 'Can my colleague ask too?', a: 'Complimentary access is given once to each person, and once to each company or university. To train more of your team, write to admin@gennoor.com.' },
  { q: 'Can I see a course before I ask?', a: 'Yes. Every course has preview lessons you can watch without signing in. Open any course from the Learning Studio to see what is inside.' },
]

export default async function ComplimentaryAccessPage({ searchParams }: { searchParams: Promise<{ course?: string | string[] }> }) {
  const courses = await courseChoices().catch(() => [])
  // A course page links here with `?course=<slug>`: that course is chosen already, only if it is on the live list.
  const asked = (await searchParams).course
  const first = typeof asked === 'string' && courses.some((c) => c.slug === asked) ? asked : undefined
  const steps = [
    { icon: BookOpen, title: 'Choose up to two courses', body: 'Open any course first to see what is inside.' },
    { icon: MailCheck, title: 'We look at your request', body: 'Usually within one working day.' },
    { icon: KeyRound, title: 'A code for each course', body: 'Full access, not a preview, with nothing to pay.' },
  ]
  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-10 lg:py-14">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] items-start">
        <div>
          <p className="st-kicker">Complimentary access</p>
          <h1 className="display-section mt-2 text-gray-900">Try a full course before you spend anything</h1>
          <p className="lede mt-3 text-gray-600">Choose up to two Learning Studio courses and tell us where to send the codes. We email you a code for each course.</p>
          <ul className="mt-6 space-y-4">
            {steps.map((s) => (
              <li key={s.title} className="flex gap-3">
                <Ico icon={s.icon} tone="blue" size={40} />
                <span><span className="block font-semibold text-gray-900">{s.title}</span><span className="block text-sm text-gray-600">{s.body}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <ComplimentaryForm courses={courses} initial={first} />
      </div>
      <section className="mt-12 max-w-3xl" aria-labelledby="ca-questions">
        <h2 id="ca-questions" className="text-[20px] sm:text-[22px] font-bold text-gray-900">Questions</h2>
        <dl className="mt-4 grid gap-5">
          {QUESTIONS.map((x) => (
            <div key={x.q}>
              <dt className="font-semibold text-gray-900">{x.q}</dt>
              <dd className="mt-1 text-[15px] text-gray-600">{x.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
