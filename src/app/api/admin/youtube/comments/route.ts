import { after, NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { loadYtComments, setYtAutoReplies, ytCommentAction, ytWithLink, youtubeCommentsRun, YT_REPLIES_A_DAY, type YtAction } from '@/lib/youtube-comments'
import { youtubeConfigured } from '@/lib/youtube-api'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Comments on our YouTube channel (lib/youtube-comments.ts).
// Who may call: the admin centre's own people only (verifyAdmin), checked here, since middleware does not cover /api.
// What arrives: an action from a fixed list, a comment's id (checked against YouTube's shape), and for Reply the words
// the person wrote (length and hidden characters checked). Nothing here can name a video, a person or an address.
// Remove takes only a comment of our own list that is already skipped (removeByHand).
// The switch for automatic replies takes a true or false, nothing else. "Run now" starts the daily run in the background.

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  try {
    const s = await loadYtComments()
    return NextResponse.json({
      items: s.items.map(ytWithLink),
      checkedAt: s.checkedAt, checkError: s.checkError, lastRun: s.lastRun, running: s.running,
      repliesToday: s.replies?.day === new Date().toISOString().slice(0, 10) ? s.replies.count : 0, repliesCap: YT_REPLIES_A_DAY,
      configured: youtubeConfigured(),
      auto: s.auto || { on: true, since: '' },
    })
  } catch (e) {
    console.error('youtube comments: load failed', e)
    return NextResponse.json({ error: 'Could not load the comments.' }, { status: 500 })
  }
}

const ACTIONS: YtAction[] = ['reply', 'redraft', 'skip', 'restore', 'remove']

export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const b = await req.json().catch(() => ({}))
  if (b?.action === 'auto') {
    if (typeof b.on !== 'boolean') return NextResponse.json({ error: 'Say on or off.' }, { status: 400 })
    try { return NextResponse.json({ ok: true, auto: await setYtAutoReplies(b.on) }) } catch (e) {
      console.error('youtube comments: switch failed', e)
      return NextResponse.json({ error: 'That did not work. Try again in a minute.' }, { status: 500 })
    }
  }
  if (b?.action === 'run') {
    if (!youtubeConfigured()) return NextResponse.json({ error: 'YouTube is not set up yet (three settings on the server).' }, { status: 400 })
    after(async () => {
      try { console.log('youtube comments (button):', (await youtubeCommentsRun('button')).join(' · ')) } catch (e) { console.error('youtube comments: run failed', e) }
    })
    return NextResponse.json({ ok: true, started: true })
  }
  const action = ACTIONS.find(a => a === b?.action)
  if (!action) return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
  try {
    const r = await ytCommentAction(b.id, action, b.text)
    return NextResponse.json(r, { status: r.ok ? 200 : 400 })
  } catch (e) {
    console.error('youtube comments: action failed', e)
    return NextResponse.json({ error: 'That did not work. Try again in a minute.' }, { status: 500 })
  }
}
