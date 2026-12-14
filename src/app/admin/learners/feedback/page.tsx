'use client'

import { AdminPage, DataError, Loading, Section, Tile, TileRow, EmptyState } from '@/components/admin/ui'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { useFigures, istDate } from '@/components/admin/dashboard/kit'
import { inRange } from '@/lib/ist-range'

interface FeedbackData { summary: { total: number; avgRating: number; fiveStar: number; lowRated: number }; perCourse: Array<{ courseId: string; count: number; avgRating: number; commentsCount: number }>; recent: Array<{ courseId: string; learnerName: string; learnerEmail: string; rating: number; comments: string; createdAt: string }> }

const stars = (n: number) => `${'★'.repeat(Math.max(0, Math.min(5, n)))}${'☆'.repeat(5 - Math.max(0, Math.min(5, n)))}`

/** What learners said about the courses. */
export default function FeedbackPage() {
  const { period, setPeriod, range, label } = usePeriod(30)
  const { data, error, loading, readAt, reload } = useFigures<FeedbackData>('/api/admin/course-feedback', {})
  const recent = (data?.recent || []).filter(r => inRange(r.createdAt, range))
  const s = data?.summary
  const failed = !!error && !data
  return (
    <AdminPage title="Course feedback" description="Ratings and comments learners left on the courses." asOf={readAt} actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {error && <DataError what="the course feedback" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading tiles={4} rows={2} /> : (
        <div className="space-y-6">
          <TileRow>
            <Tile label="Reviews, all time" value={s?.total ?? 0} error={failed} />
            <Tile label="Average rating" value={s?.total ? `${Math.round((s.avgRating || 0) * 10) / 10} ★` : '-'} error={failed} />
            <Tile label="5 ★ reviews" value={s?.fiveStar ?? 0} error={failed} />
            <Tile label="Low (1 or 2 ★)" value={s?.lowRated ?? 0} error={failed} />
          </TileRow>
          <div className="grid lg:grid-cols-2 gap-4">
            <Section title="By course" description="Average rating and number of reviews, all time">
              {(data?.perCourse || []).length === 0 ? <EmptyState title="No reviews yet." /> : (
                <ul className="space-y-2">
                  {(data?.perCourse || []).slice(0, 12).map(c => (
                    <li key={c.courseId} className="flex items-center gap-3 text-[13px]">
                      <span className="flex-1 truncate text-gray-700" title={c.courseId}>{c.courseId}</span>
                      <span className={`font-medium ${c.avgRating >= 4 ? 'text-emerald-700' : c.avgRating >= 3 ? 'text-amber-800' : 'text-red-700'}`}>{c.avgRating} ★</span>
                      <span className="w-20 text-right text-gray-500 tabular-nums">{c.count} {c.count === 1 ? 'review' : 'reviews'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="Recent reviews" description={label}>
              {recent.length === 0 ? <EmptyState title={`No reviews · ${label.toLowerCase()}.`} /> : (
                <ul className="max-h-[500px] overflow-y-auto space-y-2">
                  {recent.map((r, i) => (
                    <li key={i} className="rounded-lg border border-gray-200 p-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-gray-800 truncate">{r.learnerName || r.learnerEmail}</span>
                        <span className={`text-xs font-medium ${r.rating >= 4 ? 'text-emerald-700' : r.rating >= 3 ? 'text-amber-800' : 'text-red-700'}`} aria-label={`${r.rating} of 5`}>{stars(r.rating)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500 truncate">{r.courseId} · {istDate(r.createdAt)}</p>
                      {r.comments && <p className="mt-1 text-xs text-gray-600 italic">&ldquo;{r.comments}&rdquo;</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </div>
      )}
    </AdminPage>
  )
}
