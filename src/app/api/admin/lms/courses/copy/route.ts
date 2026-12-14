import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { listAllLmsCourses } from '@/lib/lms'
import { countCourseCopy } from '@/lib/lms-copy-status'

export const dynamic = 'force-dynamic'

/** How many of ONE course's files are in storage (counted at most once per 30 s; a finished copy is remembered). */
export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const slug = req.nextUrl.searchParams.get('slug') || ''
  if (!/^[a-z0-9-]{1,63}$/.test(slug)) return NextResponse.json({ error: 'No such course' }, { status: 404 })
  if (!process.env.LMS_STORAGE_CONNECTION_STRING && !process.env.AZURE_STORAGE_CONNECTION_STRING) return NextResponse.json({ copy: null })
  const course = (await listAllLmsCourses()).find(c => c.slug === slug)
  if (!course) return NextResponse.json({ error: 'No such course' }, { status: 404 })
  try {
    return NextResponse.json({ copy: await countCourseCopy(course) })
  } catch {
    return NextResponse.json({ copy: null, error: 'Storage could not be counted just now' })
  }
}
