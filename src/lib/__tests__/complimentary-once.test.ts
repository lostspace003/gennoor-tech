import { beforeEach, describe, expect, it, vi } from 'vitest'

// Complimentary access is given once to each person and once to each company (owner, 15 December 2026).
// The two addresses are run with made-up requests: nothing is read from storage and no email leaves.
const h = vi.hoisted(() => ({ rows: [] as any[], sent: [] as any[], codes: 0 }))
vi.mock('@/lib/complimentary', async (original) => ({
  ...(await original<typeof import('@/lib/complimentary')>()),
  courseChoices: async () => [{ slug: 'ai-103', title: 'AI-103', code: '', level: '', lessons: 1 }],
  mutateRequests: async (fn: (rows: any[]) => unknown) => fn(h.rows),
  codesFor: async () => { h.codes++; return { 'ai-103': 'CODE' } },
  verifyDecision: (_id: string, action: string) => ({ ok: true, action }),
}))
vi.mock('@/lib/crm/graph', () => ({ graphConfigured: () => true, sendFromOutlook: async (m: any) => { h.sent.push(m) } }))
vi.mock('@/lib/rate-limit', () => ({ rateLimit: () => true, clientIp: () => 'x' }))

import { POST as ask } from '@/app/api/complimentary/route'
import { POST as decide } from '@/app/api/complimentary/decide/route'

const send = (email: string) => ask(new Request('http://x/api/complimentary', { method: 'POST', body: JSON.stringify({ name: 'A', org: 'O', email, courses: ['ai-103'] }) }))
const press = async (id: string, action = 'approve') => {
  const res = await decide(new Request('http://x/d', { method: 'POST', body: new URLSearchParams({ r: id, a: action, e: '1', t: 'x' }) }))
  return new URL(res.headers.get('location')!).searchParams.get('done')!
}
const waiting = (id: string, email: string) => ({ id, at: new Date().toISOString(), name: 'A', org: 'O', email, courses: ['ai-103'], status: 'pending' })

beforeEach(() => { h.rows = []; h.sent = []; h.codes = 0 })

describe('complimentary access, once', () => {
  it('takes the first request, refuses the same person and a colleague, saves nothing and emails nobody for them', async () => {
    expect((await send('asha@acme.com')).status).toBe(200)
    expect(h.sent).toHaveLength(2)
    for (const e of ['asha@acme.com', 'ravi@acme.com']) {
      const r = await send(e)
      expect(r.status).toBe(409)
      expect((await r.json()).error).not.toContain('asha')
    }
    expect(h.rows).toHaveLength(1)
    expect(h.sent).toHaveLength(2)
  })
  it('takes two different people on Gmail', async () => {
    expect((await send('a@gmail.com')).status).toBe(200)
    expect((await send('b@gmail.com')).status).toBe(200)
  })
  it('gives codes to the first of two waiting colleagues only; the second can still be rejected', async () => {
    h.rows = [waiting('1', 'asha@acme.com'), waiting('2', 'ravi@acme.com')]
    expect(await press('1')).toMatch(/^Approved/)
    expect(await press('2')).toMatch(/^Not approved\. asha@acme\.com already has codes/)
    expect(h.codes).toBe(1)
    expect(h.sent.map((m) => m.to[0])).toEqual(['asha@acme.com'])
    expect(await press('2', 'reject')).toMatch(/^Rejected/)
  })
  it('lets a person ask again after a rejection', async () => {
    h.rows = [{ ...waiting('1', 'asha@acme.com'), status: 'rejected' }]
    expect((await send('asha@acme.com')).status).toBe(200)
  })
})
