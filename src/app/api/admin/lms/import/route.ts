import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { createJob, getJob } from '@/lib/lms-import-job'
import { isJobId, jobView } from '@/lib/lms-import-progress'

export const dynamic = 'force-dynamic'

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length <= 80).slice(0, 40) : undefined)
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : undefined)

/**
 * Start a course import (Course Factory package, container SAS URL). Returns the job id at once; the work is
 * done in rounds by POST /api/admin/lms/import/run, and GET ?id= reads where it stands. Flow: src/lib/lms-import-job.ts.
 * The SAS is checked here and never stored.
 */
export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const b = await req.json().catch(() => ({}))
  if (!b.sasUrl || typeof b.sasUrl !== 'string') return NextResponse.json({ error: 'Paste the container SAS URL' }, { status: 400 })
  try {
    const job = await createJob(b.sasUrl, { slug: str(b.slug), vendor: str(b.vendor), kind: str(b.kind), topics: strings(b.topics), domains: strings(b.domains) })
    return NextResponse.json({ job: jobView(job, Date.now()) })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Could not start the import' }, { status: 400 })
  }
}

/** Where an import stands: its seven steps, counts, bytes, elapsed time and time left. */
export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const id = req.nextUrl.searchParams.get('id')
  if (!isJobId(id)) return NextResponse.json({ error: 'No such import' }, { status: 404 })
  try {
    const job = await getJob(id)
    if (!job) return NextResponse.json({ error: 'No such import' }, { status: 404 })
    return NextResponse.json({ job: jobView(job, Date.now()) })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Could not read the import' }, { status: 500 })
  }
}
