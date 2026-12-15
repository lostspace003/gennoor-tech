import { NextRequest, NextResponse } from 'next/server'
import { requireCrmUser } from '@/lib/crm/access'
import { loadIndexMeta, readIndexStatus } from '@/lib/bot/store'
import { startSiteIndex } from '@/lib/bot/site-index'

function cronAuthorized(req: NextRequest): boolean {
  return Boolean(process.env.CRM_CRON_SECRET && req.headers.get('x-cron-secret') === process.env.CRM_CRON_SECRET)
}

// POST → start the index job (returns immediately; job continues server-side)
export async function POST(req: NextRequest) {
  const cronOk = cronAuthorized(req)
  const user = cronOk ? null : await requireCrmUser()
  if (!cronOk && !user?.isManager) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const r = await startSiteIndex()
  if (!r.started) return NextResponse.json({ started: false, alreadyRunning: true, progress: r.progress }, { status: 409 })
  return NextResponse.json({ started: true, note: 'Indexing runs in the background — poll GET for status.' }, { status: 202 })
}

// GET → index info + job status (manager session or cron secret)
export async function GET(req: NextRequest) {
  const cronOk = cronAuthorized(req)
  const user = cronOk ? null : await requireCrmUser()
  if (!cronOk && !user?.isManager) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [meta, status] = await Promise.all([loadIndexMeta(), readIndexStatus()])
  return NextResponse.json({
    indexed: Boolean(meta),
    pages: meta ? Object.keys(meta.pages).length : 0,
    chunks: meta?.chunks.length || 0,
    updatedAt: meta?.updatedAt || null,
    job: status,
  })
}
