import { NextRequest, NextResponse } from 'next/server'
import { esc, replyHash, verifyApproval, type ApprovalParams } from '@/lib/student-inbox-email'
import { approveFromEmail, loadInbox } from '@/lib/student-inbox-live'

/**
 * The "Approve and post" button of a Student inbox email (src/lib/student-inbox-email.ts). Who may call it: anyone
 * holding a link we signed for one item and the exact words of its reply, before it expires; the signature is checked
 * here, on both doors. GET only shows the question, the reply and a button (mail scanners open links and must never
 * post). POST, with the same signed fields, posts the reply once.
 */
export const dynamic = 'force-dynamic'

function page(title: string, body: string, status = 200) {
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="robots" content="noindex"/><title>${esc(title)} · Gennoor student inbox</title>
<style>body{font-family:-apple-system,Segoe UI,Arial,sans-serif;background:#f5f5f7;color:#1d1d1f;margin:0;padding:24px 16px}main{max-width:640px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 12px}.box{white-space:pre-wrap;background:#f5f5f7;border-radius:8px;padding:12px 14px;font-size:15px;line-height:1.5}.reply{background:#fff;border:1px solid #d9dce3}button{border:0;color:#fff;background:#0f7b3f;font-size:15px;font-weight:600;padding:12px 20px;border-radius:8px;cursor:pointer;margin-top:16px}a{color:#1c5cab}small{color:#555}</style></head>
<body><main>${body}</main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } })
}

const field = (p: URLSearchParams | FormData, n: string) => String(p.get(n) || '').slice(0, 200)
const params = (p: URLSearchParams | FormData): ApprovalParams => ({ k: field(p, 'k'), h: field(p, 'h'), e: field(p, 'e'), t: field(p, 't') })
const INBOX = '<p><a href="/admin/student-inbox">Open the Student inbox</a></p>'

export async function GET(req: NextRequest) {
  const q = params(req.nextUrl.searchParams)
  const v = verifyApproval(q)
  if (!v.ok) return page('Link not valid', `<h1>That link did not work</h1><p>${esc(v.why)}</p>${INBOX}`, 400)
  const it = (await loadInbox()).items.find(i => i.key === q.k)
  if (!it) return page('Not found', `<h1>That question is no longer in the Student inbox</h1>${INBOX}`, 404)
  if (it.status === 'posted') return page('Already posted', `<h1>This reply was already posted</h1>${INBOX}`)
  if (!it.draft || replyHash(it.draft) !== q.h) return page('Reply changed', `<h1>The reply was changed after the email was sent</h1><p>Open it in the Student inbox to post the new words.</p>${INBOX}`, 409)
  const where = it.source === 'udemy-question' ? 'on Udemy' : 'in the Learning Studio discussion'
  return page('Approve and post', `<h1>Post this reply ${where}?</h1>
<p><small>${esc(it.course)} · ${esc(it.who)}</small></p>
<div class="box">${esc(it.title ? `${it.title}\n\n${it.body}` : it.body)}</div>
<p><b>Your reply</b></p><div class="box reply">${esc(it.draft)}</div>
<p>The student sees it straight away. It cannot be taken back from here.</p>
<form method="post">${(['k', 'h', 'e', 't'] as const).map(n => `<input type="hidden" name="${n}" value="${esc(q[n])}"/>`).join('')}
<button type="submit">Post the reply</button></form>
<p style="margin-top:16px;font-size:14px">Want to change it first? <a href="/admin/student-inbox?key=${encodeURIComponent(it.key)}">Edit it in the Student inbox</a>.</p>`)
}

export async function POST(req: NextRequest) {
  const q = params(await req.formData().catch(() => new FormData()))
  const v = verifyApproval(q)
  if (!v.ok) return page('Link not valid', `<h1>That did not work</h1><p>${esc(v.why)}</p>${INBOX}`, 400)
  const r = await approveFromEmail(q.k, q.h)
  if (r.error) return page('Not posted', `<h1>Not posted</h1><p>${esc(r.error)}</p>${INBOX}`, 409)
  return page('Posted', `<h1>Posted</h1><p>Your reply is now ${r.item?.source === 'udemy-question' ? 'on Udemy' : 'in the Learning Studio discussion'}.</p>${INBOX}`)
}
