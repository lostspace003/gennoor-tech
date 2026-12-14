import { after, NextRequest, NextResponse } from 'next/server'
import { youtubeCommentsRun } from '@/lib/youtube-comments'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * Called once a day, by the MORNING run of .github/workflows/scheduled.yml (and by the evening run with ?catchUp=1, which
 * does something only when the morning read failed) (x-cron-secret, like the heartbeat). It
 * answers at once and does the work after the response, so Azure's 4-minute request limit never cuts a run short.
 * Who may call: only the scheduled run, with the secret. Nothing arrives but the header.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRM_CRON_SECRET
  if (!secret || req.headers.get('x-cron-secret') !== secret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // The evening run adds ?catchUp=1: it reads again only when the morning read failed. Nothing else is read from the address.
  const by = req.nextUrl.searchParams.get('catchUp') === '1' ? 'catch-up' : 'schedule'
  after(async () => {
    try { console.log('youtube comments:', (await youtubeCommentsRun(by)).join(' · ')) } catch (e) { console.error('youtube comments: run failed', e) }
  })
  return NextResponse.json({ accepted: true })
}
