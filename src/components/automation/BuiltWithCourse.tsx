import Link from 'next/link'
import FilmPlayer from '@/components/home/FilmPlayer'
import films from '@/data/films.json'
import AssistantDemo from './AssistantDemo'
import { ASSISTANT_COURSE, ASSISTANT_PAGE, CONCEPTS } from '@/data/assistant-poc'

/** On the page of the course the assistant's ideas come from: what can be built with it, moving, and live to try. */
export default function BuiltWithCourse({ slug }: { slug: string }) {
  if (slug !== ASSISTANT_COURSE.slug) return null
  return (
    <section aria-labelledby="built-with" className="st-card p-5 sm:p-7">
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-7 items-center">
        <div>
          <h2 id="built-with" className="font-heading text-[23px] sm:text-[28px] font-bold leading-tight tracking-[-0.02em] text-gray-900">What can be built with it</h2>
          <p className="mt-3 text-[16px] leading-[1.6] text-gray-700">The assistant on this website. It uses ideas from {CONCEPTS.length} of the modules, and it is live: you can ask it a question now.</p>
          <ul className="mt-4 flex flex-wrap gap-2">{CONCEPTS.filter((c) => [3, 4, 5, 9, 12].includes(c.module)).map((c) => <li key={c.module} className="st-chip text-[13.5px]"><i />{c.title}</li>)}</ul>
          <Link href={ASSISTANT_PAGE} className="st-pill st-sm mt-6 inline-flex">See how it works</Link>
          <p className="mt-4 text-[13.5px] leading-[1.5] text-gray-600">An example of ours. The course has its own projects, in Python.</p>
        </div>
        <AssistantDemo small />
      </div>
      <div className="mt-8 pt-7 border-t border-gray-200">
        <h3 className="text-[18px] font-bold tracking-[-0.01em] text-gray-900 mb-4">Watch how it works</h3>
        <FilmPlayer src={films.assistant.src} poster={films.assistant.poster} title={films.assistant.title} transcript={films.assistant.transcript} seconds={films.assistant.seconds} />
      </div>
    </section>
  )
}
