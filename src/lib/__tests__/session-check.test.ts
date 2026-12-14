import { describe, expect, it, vi } from 'vitest'
import { classifySessionAnswer, confirmSession, isRealUnauthorized } from '@/lib/session-check'

const noSleep = async () => {}

describe('a slow or failed session check never signs the person out', () => {
  it('reads one answer', () => {
    expect(classifySessionAnswer(200, '{"user":{"email":"a@b.c"},"expires":"x"}')).toBe('signed-in')
    expect(classifySessionAnswer(200, 'null')).toBe('signed-out')
    expect(classifySessionAnswer(200, '{}')).toBe('signed-out')
    expect(classifySessionAnswer(200, '')).toBe('signed-out')
    expect(classifySessionAnswer(504, '<html>Gateway Timeout</html>')).toBe('unknown')
    expect(classifySessionAnswer(500, '{}')).toBe('unknown')
    expect(classifySessionAnswer(200, '<html>Restarting</html>')).toBe('unknown')
  })

  it('timeouts then a session: signed in, after retrying', async () => {
    const answers = [() => { throw new Error('aborted') }, () => ({ status: 504, text: 'timeout' }), () => ({ status: 200, text: '{"user":{"email":"a@b.c"}}' })]
    const fetcher = vi.fn(async () => answers.shift()!())
    expect(await confirmSession({ fetcher, sleep: noSleep })).toBe('signed-in')
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it('the server never answers clearly: unknown (the page stays), never signed out', async () => {
    const fetcher = vi.fn(async () => { throw new Error('Failed to fetch') })
    expect(await confirmSession({ fetcher, sleep: noSleep, delays: [1, 2, 3] })).toBe('unknown')
    expect(fetcher).toHaveBeenCalledTimes(4)
  })

  it('a clear "no session" signs out at once', async () => {
    const fetcher = vi.fn(async () => ({ status: 200, text: 'null' }))
    expect(await confirmSession({ fetcher, sleep: noSleep })).toBe('signed-out')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('waits longer between tries', async () => {
    const waits: number[] = []
    await confirmSession({ fetcher: async () => ({ status: 503, text: '' }), sleep: async ms => { waits.push(ms) } })
    expect(waits).toEqual([1000, 3000, 7000])
  })

  it('only our own 401 signs out of an admin page; a timeout or a proxy 401 does not', () => {
    expect(isRealUnauthorized(401, '{"error":"Unauthorized"}')).toBe(true)
    expect(isRealUnauthorized(401, '<html>401</html>')).toBe(false)
    expect(isRealUnauthorized(504, '{"error":"Unauthorized"}')).toBe(false)
    expect(isRealUnauthorized(500, 'Stream timeout')).toBe(false)
  })
})
