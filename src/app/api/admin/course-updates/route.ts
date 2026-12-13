import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { listAllLmsCourses } from '@/lib/lms'
import { approveUpdate, audienceSize, deleteUpdate, draftUpdate, loadUpdates, saveUpdate } from '@/lib/course-updates-live'

/**
 * "What's new in this course" (lib/course-updates.ts). Who may call it: a person on ADMIN_USERS (`verifyAdmin`), on
 * both doors; everyone else gets 401. GET lists the notes (without who they went to), the courses, and how many
 * people each course would reach. POST { action: draft | save | approve | delete }. Only "approve" starts emails.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const ID = /^[0-9a-f]{12}$/
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/
const MAX_BODY = 12_000

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const [store, courses] = await Promise.all([loadUpdates(), listAllLmsCourses().catch(() => [])])
  const updates = store.updates.map(({ queue, sent, failed, ...u }) => ({ ...u, total: queue?.length || 0, sentCount: sent?.length || 0, failedCount: failed?.length || 0 }))
  return NextResponse.json({ updates, courses: courses.filter(c => c.published !== false).map(c => ({ slug: c.slug, title: c.title || c.code || c.slug })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const raw = await req.text()
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'Too long.' }, { status: 413 })
  let b: Record<string, unknown> = {}
  try { b = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Not JSON.' }, { status: 400 }) }
  const action = String(b.action || ''), id = String(b.id || ''), slug = String(b.slug || '')
  if (action === 'draft') {
    if (!SLUG.test(slug)) return NextResponse.json({ error: 'Pick a course.' }, { status: 400 })
    const r = await draftUpdate(slug, String(b.changes || ''))
    return r.error ? NextResponse.json({ error: r.error }, { status: 400 }) : NextResponse.json({ update: r.update, audience: await audienceSize(slug).catch(() => null) })
  }
  if (action === 'audience') {
    if (!SLUG.test(slug)) return NextResponse.json({ error: 'Pick a course.' }, { status: 400 })
    return NextResponse.json({ audience: await audienceSize(slug).catch(() => null) })
  }
  if (!ID.test(id)) return NextResponse.json({ error: 'Unknown note.' }, { status: 400 })
  const r = action === 'save' ? await saveUpdate(id, String(b.note || ''), typeof b.udemyNote === 'string' ? b.udemyNote : undefined)
    : action === 'approve' ? await approveUpdate(id)
    : action === 'delete' ? await deleteUpdate(id)
    : { error: 'Unknown action.' }
  if ('problems' in r && r.problems?.length) return NextResponse.json({ error: r.problems.join(' '), problems: r.problems }, { status: 422 })
  if (r.error) return NextResponse.json({ error: r.error }, { status: r.error === 'Not found.' ? 404 : 400 })
  const u = 'update' in r ? r.update : undefined
  return NextResponse.json(u ? { update: (({ queue, sent, failed, ...x }) => ({ ...x, total: queue?.length || 0, sentCount: sent?.length || 0, failedCount: failed?.length || 0 }))(u) } : { ok: true })
}
