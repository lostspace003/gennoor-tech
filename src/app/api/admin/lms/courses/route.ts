import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { isBuiltInCourse, listAllLmsCourses } from '@/lib/lms'
import { finishedCounts, readFinished, type FinishedCopy } from '@/lib/lms-copy-status'

/**
 * The admin course list, at once. File counts come only from what is remembered for finished copies; a course
 * still copying has `copy: null` and the page asks GET /api/admin/lms/courses/copy?slug= for it, one at a time
 * (see src/lib/lms-copy-status.ts: counting every course here stalled the whole site on 14 Dec 2026).
 */
export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()

  const [courses, finished] = await Promise.all([listAllLmsCourses(), readFinished().catch(() => ({} as Record<string, FinishedCopy>))])
  const rows = courses.map(c => ({
    slug: c.slug,
    code: c.code,
    title: c.title,
    stats: c.stats,
    published: (c as { published?: boolean }).published !== false,
    vendor: c.vendor || '',
    kind: c.kind || '',
    level: c.level || '',
    topics: c.topics_tags || [],
    domains: c.domains || [],
    track: c.track || '',
    lessons: c.sections.flatMap(sec => sec.items.map(i => ({ id: i.id, title: i.title, section: sec.title }))),
    builtIn: isBuiltInCourse(c.slug),
    protected: !!c.protected,
    copy: finished[c.slug] ? finishedCounts(finished[c.slug]) : null,
  }))
  return NextResponse.json({ courses: rows })
}
