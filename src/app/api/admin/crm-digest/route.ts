import { NextRequest, NextResponse } from 'next/server'
import { runCrmDigest } from '@/lib/crm/digest'

// The CRM morning digest, sent now. Every day it is sent by the site's own heartbeat (lib/daily-runs.ts); this
// address is for a run started by hand in GitHub. Secured by CRM_CRON_SECRET, never called by browser users.
export async function POST(req: NextRequest) {
  const secret = process.env.CRM_CRON_SECRET
  if (!secret || req.headers.get('x-cron-secret') !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return NextResponse.json(await runCrmDigest())
  } catch (error) {
    console.error('Digest error:', error)
    return NextResponse.json({ error: 'Digest failed' }, { status: 500 })
  }
}
