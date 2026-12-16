import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { actOnItem, inboxTick, loadInbox, type InboxAction } from '@/lib/student-inbox-live'

/**
 * The student inbox (lib/student-inbox.ts). Who may call it: a person on ADMIN_USERS (`verifyAdmin`); everyone else
 * gets 401. GET lists what students wrote, with the drafted replies. POST { key, action, text? } acts on one item:
 * save, post (the only action that writes to Udemy or the Studio, one approved reply), copied, dismiss, reopen,
 * redraft; or { action: 'check' } reads Udemy and the Studio now and drafts, posting nothing.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const KEY = /^(?:udemy-(?:question|review):[A-Za-z0-9][A-Za-z0-9_=:-]{0,79}|studio-thread:[\w-]{1,80}:[\w-]{1,40}|studio-review:[\w-]{1,80}:[0-9a-f]{16})$/
const ACTIONS: InboxAction[] = ['save', 'post', 'copied', 'dismiss', 'reopen', 'redraft']
const MAX_BODY = 16_000

export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  return NextResponse.json(await loadInbox(), { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const raw = await req.text()
  if (raw.length > MAX_BODY) return NextResponse.json({ error: 'Too long.' }, { status: 413 })
  let b: Record<string, unknown> = {}
  try { b = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Not JSON.' }, { status: 400 }) }
  if (b.action === 'check') return NextResponse.json({ log: await inboxTick(new Date(), true), ...(await loadInbox()) })
  const key = String(b.key || ''), action = String(b.action || '') as InboxAction
  if (!KEY.test(key) || !ACTIONS.includes(action)) return NextResponse.json({ error: 'Unknown item or action.' }, { status: 400 })
  const r = await actOnItem(key, action, typeof b.text === 'string' ? b.text : undefined)
  if (r.problems) return NextResponse.json({ error: r.problems.join(' '), problems: r.problems }, { status: 422 })
  if (r.error) return NextResponse.json({ error: r.error }, { status: r.error === 'Not found.' ? 404 : 400 })
  return NextResponse.json({ item: r.item })
}
