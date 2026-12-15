import { NextRequest } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { rateLimit } from '@/lib/rate-limit'
import { makeFreshDraft } from '@/lib/social/fresh-live'

/**
 * Social studio, "Fresh picture post": makes one post from this week's news, with its picture and first comment, and
 * saves it as a draft; nothing is scheduled or posted. Who may call it: a person on ADMIN_USERS (`verifyAdmin`); others
 * get 401. At most 6 in an hour, as each costs about half a dollar. The notes field is at most 300 characters and
 * reaches the news search only as a topic. Steps stream as NDJSON with a ping every 8 seconds.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function POST(req: NextRequest) {
  const { authorized, email } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  if (!(await rateLimit(`social-fresh:${email || 'admin'}`, 6, 3600_000))) return Response.json({ error: 'Six fresh posts in an hour is the limit. Try again later.' }, { status: 429 })
  const b = await req.json().catch(() => ({}))
  const brief = String(b?.brief || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 300)
  const enc = new TextEncoder()
  const out = new ReadableStream({
    async start(ctrl) {
      const send = (o: unknown) => { try { ctrl.enqueue(enc.encode(JSON.stringify(o) + '\n')) } catch { /* the browser has gone */ } }
      const beat = setInterval(() => send({ type: 'ping' }), 8000)
      try {
        const r = await makeFreshDraft(line => send({ type: 'step', label: line }), brief)
        if (r.draft) send({ type: 'result', draftId: r.draft.id, usd: r.usd })
        else send({ type: 'error', message: `No post was made: ${r.problems.slice(0, 3).join(' ')}`.slice(0, 600) })
      } catch (e: any) {
        send({ type: 'error', message: String(e?.message || 'The fresh post failed.').slice(0, 300) })
      } finally {
        clearInterval(beat)
        try { ctrl.close() } catch { /* already closed */ }
      }
    },
  })
  return new Response(out, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } })
}
