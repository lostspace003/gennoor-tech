import { NextRequest, NextResponse } from 'next/server'
import { applyMomentAction, verifyMomentLink, type MomentLinkParams } from '@/lib/autopilot/moment-actions'
import { loadMoments, saveMoments } from '@/lib/autopilot/moments-live'
import { SOURCE_LABEL } from '@/lib/autopilot/moments'

// The Approve and Not useful buttons in the email of new real moments land here (lib/autopilot/moment-actions.ts).
// Who may call: anyone holding a link signed with our secret for one moment, one action and its exact words, before it
// expires; nothing else is accepted. GET only shows the moment and a button, so mail scanners that open links never
// act; POST, with the same signed parameters, applies it, and only while the moment still waits for approval.
export const dynamic = 'force-dynamic'

const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function page(title: string, body: string, status = 200) {
  return new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="robots" content="noindex"/><title>${esc(title)} · Gennoor autopilot</title>
<style>body{font-family:-apple-system,Segoe UI,Arial,sans-serif;background:#f5f5f7;color:#1d1d1f;margin:0;padding:24px 16px}main{max-width:640px;margin:0 auto;background:#fff;border-radius:12px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 12px}blockquote{margin:0 0 12px;background:#f6f6f6;padding:12px;border-radius:8px;font-size:15px;line-height:1.5}button{padding:10px 20px;border:0;border-radius:8px;color:#fff;font-weight:600;font-size:15px;cursor:pointer}a{color:#0066cc}.small{font-size:13px;color:#555}</style></head>
<body><main>${body}</main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' } })
}

const OPEN = '<p><a href="/admin/autopilot">Open the Autopilot page</a></p>'
const params = (p: URLSearchParams | FormData): MomentLinkParams => {
  const g = (k: string) => String(p.get(k) || '').slice(0, 80)
  return { m: g('m'), a: g('a'), h: g('h'), e: g('e'), t: g('t') }
}

export async function GET(req: NextRequest) {
  const q = params(req.nextUrl.searchParams)
  const v = verifyMomentLink(q)
  if (!v.ok) return page('Link not valid', `<h1>That link did not work</h1><p>${esc(v.why)}</p>${OPEN}`, 400)
  const m = (await loadMoments()).moments.find(x => x.id === q.m)
  if (!m || m.status !== 'suggested') return page('Already done', `<h1>Nothing left to do here</h1><p>${m ? (m.status === 'approved' ? 'This moment is already approved and in use.' : 'This moment was already dealt with on the Autopilot page.') : 'This moment is no longer in the list.'}</p>${OPEN}`)
  const yes = v.action === 'approve'
  return page(yes ? 'Approve this moment' : 'Turn down this moment', `<h1>${yes ? 'Approve this real moment?' : 'Turn down this real moment?'}</h1>
<blockquote>${esc(m.text)}</blockquote>
<p class="small">${esc([SOURCE_LABEL[m.source], m.date, m.course].filter(Boolean).join(' · '))}</p>
<p>${yes ? 'Posts may use it from now on, quoted exactly and without naming the learner.' : 'It will be removed and not suggested again.'}</p>
<form method="post">${(['m', 'a', 'h', 'e', 't'] as const).map(k => `<input type="hidden" name="${k}" value="${esc(q[k])}"/>`).join('')}
<button type="submit" style="background:${yes ? '#0f7b3f' : '#8a1c1c'}">${yes ? 'Approve' : 'Not useful'}</button></form>
<p class="small" style="margin-top:16px">Want to edit it first? <a href="/admin/autopilot">Open the Autopilot page</a>, "Real moments".</p>`)
}

export async function POST(req: NextRequest) {
  const q = params(await req.formData().catch(() => new FormData()))
  const v = verifyMomentLink(q)
  if (!v.ok) return page('Link not valid', `<h1>That did not work</h1><p>${esc(v.why)}</p>${OPEN}`, 400)
  try {
    const r = applyMomentAction(await loadMoments(), q.m, v.action, q.h)
    if (r.changed) await saveMoments({ ...r.bank, updatedAt: new Date().toISOString() })
    return page(r.changed ? 'Done' : 'Nothing changed', `<h1>${esc(r.message)}</h1>${OPEN}`)
  } catch {
    return page('Could not save', `<h1>That could not be saved just now</h1><p>Please try again, or approve it on the Autopilot page.</p>${OPEN}`, 500)
  }
}
