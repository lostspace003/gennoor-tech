import type { Metadata } from 'next'
import { pageMeta } from '@/lib/seo'
import { Clock, MessagesSquare, Video } from 'lucide-react'
import BookingCalendar from '@/components/booking/BookingCalendar'
import Ground from '@/components/stage/Ground'
import { Ico } from '@/components/stage/Ico'

export const metadata: Metadata = pageMeta({
  title: 'Book a discovery call',
  description: 'Book a 30-minute call with a Gennoor Tech expert about AI training, certification preparation or automation for your team. Pick a time that suits you.',
  path: '/resources/calendar',
  image: 'call',
})

const POINTS = [
  { icon: Clock, tone: 'blue', text: '30 minutes, at a time you pick' },
  { icon: MessagesSquare, tone: 'violet', text: 'Training, exam prep or automation' },
  { icon: Video, tone: 'green', text: 'Online, on Microsoft Teams' },
] as const

const turn = (i: number) => ({ '--i': i }) as React.CSSProperties

export default function BookingCalendarPage() {
  return (
    <div>
      <Ground glow="blue" mx={70} my={30} className="px-4 sm:px-6 pt-8 lg:pt-12 pb-8 lg:pb-10">
        <div className="max-w-5xl mx-auto">
          <h1 className="st-rise display-hero">Book a call</h1>
          <p className="st-rise lede max-w-[620px] mt-5" style={turn(1)}>
            Talk to a Gennoor Tech expert about what your team needs. Pick a date and a time that suit you.
          </p>
          <ul className="st-rise flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-x-7 mt-7" style={turn(2)}>
            {POINTS.map(p => (
              <li key={p.text} className="flex items-center gap-3 text-[15px] text-gray-600">
                <Ico icon={p.icon} tone={p.tone} size={34} />
                {p.text}
              </li>
            ))}
          </ul>
        </div>
      </Ground>

      <div className="px-4 sm:px-6 py-8 lg:py-12">
        <BookingCalendar />
      </div>
    </div>
  )
}
