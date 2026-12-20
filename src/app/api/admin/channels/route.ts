import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { youtubeChannelStats } from '@/lib/channels/youtube-stats'
import { instagramChannelStats } from '@/lib/channels/instagram-stats'
import { threadsChannelStats } from '@/lib/channels/threads-stats'
import { isQuotaError } from '@/lib/youtube-api'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// The Channels page's figures (admin/channels): the YouTube channel, the Instagram account and the Threads account.
// Who may call: the admin centre's own people only (verifyAdmin), checked here, since middleware does not cover /api.
// What arrives: `platform` from a fixed list (youtube, instagram, threads) and `refresh=1`; nothing else is read, and nothing
// that arrives reaches Google or Meta. Read only: this address changes nothing on either platform.
// What leaves: figures, titles, captions and comments as the platforms gave them (cut to length), links and pictures
// only on Google's and Meta's own hosts (lib/channels/shared.ts, safeUrl). Never a token: the tokens stay in the
// server's settings, and an error from a platform is passed on as its message only.
// GET ?platform=youtube|instagram|threads&refresh=1

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const q = req.nextUrl.searchParams
  const platform = q.get('platform')
  if (platform !== 'youtube' && platform !== 'instagram' && platform !== 'threads') return NextResponse.json({ error: 'Choose YouTube, Instagram or Threads.' }, { status: 400 })
  const force = q.get('refresh') === '1'
  const headers = { 'Cache-Control': 'private, no-store' }
  try {
    const data = platform === 'youtube' ? await youtubeChannelStats(force)
      : platform === 'instagram' ? await instagramChannelStats(force) : await threadsChannelStats(force)
    return NextResponse.json(data, { headers })
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 300) : ''
    console.error('[channels]', platform, msg)
    const error = platform === 'youtube' && isQuotaError(e)
      ? 'YouTube\'s daily allowance of API units is used up (shared with uploads and comment replies). It starts again at 1:30 PM India time.'
      : msg.startsWith('Meta no longer accepts') || msg.startsWith('Threads no longer accepts') ? msg
        : `${platform === 'youtube' ? 'YouTube' : platform === 'instagram' ? 'Instagram' : 'Threads'} could not be read just now. ${msg}`.trim()
    return NextResponse.json({ error }, { status: 502, headers })
  }
}
