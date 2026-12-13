import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { commentAction, loadComments, pageCanRead, setAutoReplies, withLink, REPLIES_A_DAY, type CommentAction } from '@/lib/linkedin-comments'
import { getLinkedInState } from '@/lib/linkedin'

export const dynamic = 'force-dynamic'

// Comments on our LinkedIn posts (docs/LINKEDIN.md, section 6).
// Who may call: the admin centre's own people only (verifyAdmin), checked here, since middleware does not cover /api.
// What arrives: an action from a fixed list, a comment's number (checked to be digits), and for Approve the reply
// the person wrote (length and hidden characters checked). Nothing here can name a post, a person or an address.
// The switch for automatic replies takes a true or false, nothing else.

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  try {
    const [s, st] = await Promise.all([loadComments(), getLinkedInState()])
    return NextResponse.json({
      items: s.items.map(withLink),
      mailCheckedAt: s.mailCheckedAt, mailError: s.mailError, pageCheckedAt: s.pageCheckedAt, pageError: s.pageError,
      repliesToday: s.replies?.day === new Date().toISOString().slice(0, 10) ? s.replies.count : 0, repliesCap: REPLIES_A_DAY,
      profileConnected: !!(st.accessToken && st.expiresAt && new Date(st.expiresAt) > new Date()),
      pageConnected: !!(st.orgAccessToken && st.orgExpiresAt && new Date(st.orgExpiresAt) > new Date()),
      pageCanRead: pageCanRead(st.orgScope),
      auto: s.auto || { on: true, since: '' },
    })
  } catch (e) {
    console.error('linkedin comments: load failed', e)
    return NextResponse.json({ error: 'Could not load the comments.' }, { status: 500 })
  }
}

const ACTIONS: CommentAction[] = ['approve', 'dismiss', 'restore', 'redraft', 'check']

export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const b = await req.json().catch(() => ({}))
  if (b?.action === 'auto') {
    if (typeof b.on !== 'boolean') return NextResponse.json({ error: 'Say on or off.' }, { status: 400 })
    try { return NextResponse.json({ ok: true, auto: await setAutoReplies(b.on) }) } catch (e) {
      console.error('linkedin comments: switch failed', e)
      return NextResponse.json({ error: 'That did not work. Try again in a minute.' }, { status: 500 })
    }
  }
  const action = ACTIONS.find(a => a === b?.action)
  if (!action) return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
  try {
    const r = await commentAction(b.id, action, b.text)
    return NextResponse.json(r, { status: r.ok ? 200 : 400 })
  } catch (e) {
    console.error('linkedin comments: action failed', e)
    return NextResponse.json({ error: 'That did not work. Try again in a minute.' }, { status: 500 })
  }
}
