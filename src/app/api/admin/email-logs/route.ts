import { NextRequest, NextResponse } from 'next/server'
import { getEmailLogs } from '@/lib/azure-storage'
import { verifyAdmin, unauthorizedResponse } from '@/lib/admin-auth'
import { inRange, rangeFromParams } from '@/lib/ist-range'

/**
 * The email log for a range of India days: body { days } or { from, to }. EmailLogs is partitioned by UTC date, so
 * one extra day is read and each row is kept by its own time (audit 2026-12-14). `source` says which sender wrote it.
 */
export async function POST(request: NextRequest) {
  const { authorized } = await verifyAdmin(request)
  if (!authorized) return unauthorizedResponse()
  try {
    let body: Record<string, unknown> = {}
    try { body = await request.json() } catch { /* defaults */ }
    const range = rangeFromParams(body, 30)
    const all = await getEmailLogs(range.days + 1)
    const logs = all.filter(l => inRange(l.createdAt, range))

    const totalSent = logs.filter(l => l.status === 'sent').length
    const totalFailed = logs.filter(l => l.status === 'failed').length
    const uniqueRecipients = new Set(logs.filter(l => l.status === 'sent').map(l => String(l.to || '').toLowerCase())).size
    const bySource: Record<string, number> = {}
    for (const l of logs) { const s = String(l.source || 'website'); bySource[s] = (bySource[s] || 0) + 1 }

    return NextResponse.json({
      range: { from: range.from, to: range.to, days: range.days },
      readAt: new Date().toISOString(),
      logs,
      totalSent,
      totalFailed,
      uniqueRecipients,
      total: logs.length,
      bySource,
    }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Email logs error:', error)
    return NextResponse.json({ error: 'Failed to fetch email logs' }, { status: 500 })
  }
}
