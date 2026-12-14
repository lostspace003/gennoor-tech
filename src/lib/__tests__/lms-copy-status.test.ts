import { describe, expect, it, vi } from 'vitest'
import { finishedCounts, isFinished, makeCountCache } from '@/lib/lms-copy-status'

describe('course file counts', () => {
  it('a copy is finished only when every file is in place', () => {
    expect(isFinished({ total: 10, success: 10, pending: 0, failed: 0, missing: 0 })).toBe(true)
    expect(isFinished({ total: 10, success: 9, pending: 1, failed: 0, missing: 0 })).toBe(false)
    expect(isFinished({ total: 10, success: 10, pending: 0, failed: 1, missing: 0 })).toBe(false)
    expect(isFinished({ total: 0, success: 0, pending: 0, failed: 0, missing: 0 })).toBe(false)
    expect(isFinished(null)).toBe(false)
    expect(finishedCounts({ total: 5200, at: 1 })).toEqual({ total: 5200, success: 5200, pending: 0, failed: 0, missing: 0 })
  })

  it('counts a course at most once per 30 s, and again after that', async () => {
    let t = 0
    const cache = makeCountCache<number>(30_000, () => t)
    const make = vi.fn(async () => 1)
    await cache.get('genai-eng', make)
    t = 29_000
    await cache.get('genai-eng', make)
    expect(make).toHaveBeenCalledTimes(1)
    t = 31_000
    await cache.get('genai-eng', make)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('two requests at the same moment share one count; a failed count is not kept', async () => {
    const cache = makeCountCache<number>(30_000, () => 0)
    const make = vi.fn(async () => { throw new Error('storage down') })
    await Promise.all([cache.get('a', make).catch(() => 0), cache.get('a', make).catch(() => 0)])
    expect(make).toHaveBeenCalledTimes(1)
    await cache.get('a', make).catch(() => 0)
    expect(make).toHaveBeenCalledTimes(2)
  })
})
