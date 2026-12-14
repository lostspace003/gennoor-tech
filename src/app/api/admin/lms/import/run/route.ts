import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { runRound } from '@/lib/lms-import-job'
import { isJobId, jobView } from '@/lib/lms-import-progress'

export const dynamic = 'force-dynamic'
// A round stops starting work after ROUND_MS (90 s), well under App Service's ~230 s front-end limit.
export const maxDuration = 200

/**
 * One round of an import job: { jobId, sasUrl, resume? }. Safe to call again at any time (two tabs, a restart,
 * a lost answer): a busy job answers { busy: true }, and files already in storage are skipped.
 */
export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const b = await req.json().catch(() => ({}))
  if (!isJobId(b.jobId)) return NextResponse.json({ error: 'No such import' }, { status: 404 })
  if (!b.sasUrl || typeof b.sasUrl !== 'string') return NextResponse.json({ error: 'Paste the container SAS URL again to continue' }, { status: 400 })
  try {
    const r = await runRound(b.jobId, b.sasUrl, { resume: b.resume === true })
    return NextResponse.json({ job: jobView(r.job, Date.now()), busy: !!r.busy, waitMs: r.waitMs ?? 0 })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'The import round failed' }, { status: 400 })
  }
}
