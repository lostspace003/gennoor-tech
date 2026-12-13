import { offerOf, previewIds, priceOf } from '@/lib/lms-access'
import { pageMeta } from '@/lib/seo'
import type { Metadata } from 'next'
import { listLmsCourses, toCard } from '@/lib/lms'
import { ratingSummaries } from '@/lib/lms-community'
import AcademyBar from '@/components/academy/AcademyBar'
import AcademySwitch from '@/components/academy/AcademySwitch'
import WalkthroughVideo from '@/components/WalkthroughVideo'
import { getCustomTaxonomy } from '@/lib/lms-taxonomy-store'
import LabsCatalog from '@/components/academy/LabsCatalog'
import Link from 'next/link'
import { BadgeCheck } from 'lucide-react'
import { Ico } from '@/components/stage/Ico'

export const metadata: Metadata = pageMeta({
  title: 'Learning Studio: certification and project courses',
  description:
    'Hands-on video courses and real projects for Microsoft, Google, AWS and Claude. Labs run on camera, quizzes check you as you go, and your progress follows you to any device.',
  path: '/studio',
  image: 'studio',
})

export const dynamic = 'force-dynamic'

export default async function LabsPage() {
  const all = await listLmsCourses()
  const previewCount = Object.fromEntries(all.map(c => [c.slug, previewIds(c).length]))
  const cards = all.map(toCard)
  const ratings = await ratingSummaries(cards.map(c => c.slug))
  const prices = Object.fromEntries(await Promise.all(cards.map(async c => [c.slug, await priceOf(c.slug)] as const)))
  const offers = Object.fromEntries(await Promise.all(cards.map(async c => [c.slug, await offerOf(c, prices[c.slug])] as const)))
  const courses = cards.map(c => ({
    ...c, rating: ratings[c.slug]?.count ? ratings[c.slug] : undefined, priceUsd: prices[c.slug]?.usd, priceInr: prices[c.slug]?.inr, previews: previewCount[c.slug],
    offer: offers[c.slug] ? { percent: offers[c.slug]!.percent, regularUsd: offers[c.slug]!.regular.usd, regularInr: offers[c.slug]!.regular.inr } : undefined,
  }))
  return (
    <div className="bg-gray-50 min-h-screen">
      <AcademyBar section="Certifications & Projects" />
      <section className="max-w-6xl mx-auto px-6 pt-5 lg:pt-6 pb-6 text-center">
        <AcademySwitch active="studio" />
        <p className="mt-6 text-[13px] font-semibold uppercase tracking-[0.14em] text-gray-500">Taught by a Microsoft Certified Trainer</p>
        <h1 className="font-heading font-bold tracking-[-0.035em] leading-[1.04] text-[clamp(32px,5.4vw,68px)] text-gray-900 max-w-3xl mx-auto mt-3">
          Pass your certification by building the real thing.
        </h1>
        <p className="text-[18px] sm:text-[19px] leading-[1.5] text-gray-600 max-w-2xl mx-auto mt-5">
          Video courses with hands-on labs, captions and quizzes. Watch the preview lessons of any course now, without signing in.
        </p>
        {/* Complimentary access, offered at the top of the Studio: before this the page never mentioned it. */}
        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5">
          <Link href="/complimentary-access" className="st-pill">Ask for complimentary access</Link>
          <a href="#catalog-top" className="text-[15px] font-semibold text-gray-900 underline underline-offset-4 hover:text-primary-600">Browse the {courses.length} courses</a>
        </div>
        <p className="mt-3 text-[13.5px] text-gray-500 max-w-xl mx-auto">
          New here? Try up to two courses in full, with nothing to pay. We email a code for each course, usually within one working day.
        </p>
      </section>
      {/* How it works and who teaches it, side by side, so the courses start sooner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-8 lg:pb-10" aria-labelledby="how-studio">
        <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] gap-5 lg:gap-7 items-center">
          <WalkthroughVideo />
          <div>
            <h2 id="how-studio" className="font-heading text-[22px] sm:text-[24px] font-bold tracking-[-0.02em] text-gray-900">How the Learning Studio works</h2>
            <p className="mt-2 text-[15px] leading-[1.6] text-gray-600">
              Find a course, watch its preview lessons, ask questions and start learning. The film walks through it from the first click.
            </p>
            <div className="st-card flex items-start gap-4 px-5 py-5 mt-5" aria-label="Who teaches the courses">
              <Ico icon={BadgeCheck} tone="blue" size={40} />
              <div>
                <h3 className="text-[16.5px] font-bold text-gray-900">Taught by an industry expert</h3>
                <p className="mt-0.5 text-sm leading-[1.55] text-gray-600">A Microsoft Certified Trainer with 16+ active certifications and 14+ years of enterprise experience teaches the courses, and the labs are run on camera.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <LabsCatalog courses={courses} custom={await getCustomTaxonomy()} />
    </div>
  )
}
