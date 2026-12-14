import { afterEach, describe, expect, it, vi } from 'vitest'
import { TtlCache } from '../cache'
import { armQueryAll, armRequest, CostApiError, retryAfterSeconds } from '../http'

describe('TtlCache', () => {
  it('keeps an answer for its time, then asks again', async () => {
    let now = 0
    const c = new TtlCache<number>(1000, () => now)
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2)
    expect((await c.getOrLoad('k', load)).value).toBe(1)
    now = 999
    expect((await c.getOrLoad('k', load)).value).toBe(1)
    expect(load).toHaveBeenCalledTimes(1)
    now = 1001
    expect((await c.getOrLoad('k', load)).value).toBe(2)
    expect(load).toHaveBeenCalledTimes(2)
  })
  it('asks again when forced', async () => {
    const c = new TtlCache<number>(1000, () => 0)
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2)
    await c.getOrLoad('k', load)
    expect((await c.getOrLoad('k', load, true)).value).toBe(2)
  })
  it('shares one call between people asking at once', async () => {
    const c = new TtlCache<number>(1000)
    let resolve!: (n: number) => void
    const load = vi.fn(() => new Promise<number>(r => { resolve = r }))
    const a = c.getOrLoad('k', load), b = c.getOrLoad('k', load)
    resolve(7)
    expect((await a).value).toBe(7)
    expect((await b).value).toBe(7)
    expect(load).toHaveBeenCalledTimes(1)
  })
  it('shows the older answer, marked stale, when a new call fails', async () => {
    let now = 0
    const c = new TtlCache<number>(1000, () => now)
    await c.getOrLoad('k', async () => 1)
    now = 5000
    const r = await c.getOrLoad('k', async () => { throw new Error('429') })
    expect(r).toEqual({ value: 1, at: 0, stale: true })
  })
  it('does not keep failures', async () => {
    const c = new TtlCache<number>(1000)
    await expect(c.getOrLoad('k', async () => { throw new Error('boom') })).rejects.toThrow('boom')
    expect((await c.getOrLoad('k', async () => 3)).value).toBe(3)
  })
  it('drops the oldest entries past its size', async () => {
    const c = new TtlCache<number>(1000, () => 0, 2)
    c.set('a', 1); c.set('b', 2); c.set('c', 3)
    expect(c.get('a')).toBeUndefined()
    expect(c.get('c')?.value).toBe(3)
  })
})

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers })

describe('armRequest', () => {
  afterEach(() => vi.restoreAllMocks())
  it('reads Retry-After and Cost Management rate-limit headers', () => {
    expect(retryAfterSeconds(new Headers({ 'retry-after': '7' }))).toBe(7)
    expect(retryAfterSeconds(new Headers({ 'x-ms-ratelimit-microsoft.costmanagement-qpu-retry-after': '12', 'retry-after': '3' }))).toBe(12)
    expect(retryAfterSeconds(new Headers())).toBeUndefined()
  })
  it('waits as long as Azure asks after a 429, then succeeds', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({}, 429, { 'retry-after': '4' })).mockResolvedValueOnce(json({ ok: 1 }))
    const sleep = vi.fn(async () => {})
    expect(await armRequest('https://management.azure.com/x', 't', { method: 'GET' }, { fetch: f, sleep })).toEqual({ ok: 1 })
    expect(sleep).toHaveBeenCalledWith(4000)
  })
  it('gives up with a plain sentence when the wait is too long', async () => {
    const f = vi.fn().mockResolvedValue(json({}, 429, { 'retry-after': '120' }))
    const err = await armRequest('https://management.azure.com/x', 't', { method: 'GET' }, { fetch: f, sleep: async () => {} }).catch(e => e)
    expect(err).toBeInstanceOf(CostApiError)
    expect(err).toMatchObject({ status: 429, retryAfterSec: 120 })
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('says which role is missing on 403', async () => {
    const f = vi.fn().mockResolvedValue(json({ error: { message: 'AuthorizationFailed' } }, 403))
    await expect(armRequest('https://management.azure.com/x', 't', { method: 'GET' }, { fetch: f })).rejects.toThrow(/Cost Management Reader/)
  })
  it('follows nextLink pages on management.azure.com only', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(json({ properties: { columns: [{ name: 'Cost' }], rows: [[1]], nextLink: 'https://management.azure.com/next' } }))
      .mockResolvedValueOnce(json({ properties: { columns: [{ name: 'Cost' }], rows: [[2]], nextLink: 'https://evil.example/next' } }))
    const p = await armQueryAll('https://management.azure.com/q', 't', {}, { fetch: f })
    expect(p.rows).toEqual([[1], [2]])
    expect(f).toHaveBeenCalledTimes(2)
  })
})
