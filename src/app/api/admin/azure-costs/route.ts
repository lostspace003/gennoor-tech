import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { getCostDashboard } from '@/lib/cost-dashboard'
import { CostApiError } from '@/lib/cost-dashboard/http'
import { isSafeName, isSubscriptionId } from '@/lib/cost-dashboard/query'
import { isPreset, isValidDate } from '@/lib/cost-dashboard/range'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * The Azure costs page's figures (admin only). Every value that comes in is checked against a fixed form before it
 * reaches Azure: the subscription must be one of the configured list, dates real dates, names plain names.
 * GET ?sub=<id>&preset=this-month|last-month|last-7|last-30|last-90|custom&from=&to=&granularity=daily|monthly
 *     &service=<ServiceName>&rg=<ResourceGroupName>&refresh=1
 */
export async function GET(req: NextRequest) {
  const { authorized } = await verifyAdmin(req)
  if (!authorized) return unauthorizedResponse()
  const q = req.nextUrl.searchParams
  const sub = (q.get('sub') || '').trim()
  const preset = q.get('preset') || 'this-month'
  const from = q.get('from') || '', to = q.get('to') || ''
  const granularity = q.get('granularity') || 'daily'
  const service = (q.get('service') || '').trim()
  const rg = (q.get('rg') || '').trim()
  const bad = (m: string) => NextResponse.json({ error: m }, { status: 400 })
  if (sub && !isSubscriptionId(sub)) return bad('That is not a subscription.')
  if (!isPreset(preset)) return bad('Choose a period from the list.')
  if (preset === 'custom' && (!isValidDate(from) || !isValidDate(to))) return bad('Choose a start date and an end date.')
  if (granularity !== 'daily' && granularity !== 'monthly') return bad('Choose daily or monthly.')
  if (service && !isSafeName(service)) return bad('That service name cannot be used as a filter.')
  if (rg && !isSafeName(rg)) return bad('That resource group name cannot be used as a filter.')
  try {
    const data = await getCostDashboard({
      subscriptionId: sub || undefined, preset, from, to, granularity,
      filter: { service: service || undefined, resourceGroup: rg || undefined },
      force: q.get('refresh') === '1',
    })
    return NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof CostApiError) {
      const status = e.status === 429 ? 429 : e.status === 400 ? 400 : 502
      return NextResponse.json({ error: e.message, retryAfter: e.retryAfterSec }, { status, headers: e.retryAfterSec ? { 'Retry-After': String(e.retryAfterSec) } : undefined })
    }
    const msg = e instanceof Error ? e.message : ''
    // resolveRange's own sentences ("The end date cannot be in the future.") are safe to show.
    if (/^(Choose|The (start|end) date)/.test(msg)) return bad(msg)
    console.error('[azure-costs]', e)
    return NextResponse.json({ error: 'Azure costs could not be read just now. Try again in a few minutes.' }, { status: 502 })
  }
}
