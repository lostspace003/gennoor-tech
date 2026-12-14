/**
 * Is the person really signed out? next-auth's useSession says "unauthenticated" also when its session request
 * failed or timed out (it turns any error into "no session"). On 14 December 2026 a slow server made
 * /api/auth/session take 10-42 s and the admin centre signed the owner out mid-work. So the admin frame asks the
 * server itself, a few times with growing waits, and leaves only when the server answers clearly: no session.
 */

export type SessionAnswer = 'signed-in' | 'signed-out' | 'unknown'

/** One answer of GET /api/auth/session: 200 with a user = signed in; 200 with null / {} = signed out; anything else = unknown. */
export function classifySessionAnswer(status: number, text: string): SessionAnswer {
  if (status !== 200) return 'unknown'
  let body: any
  try {
    body = JSON.parse(text.trim() || 'null')
  } catch {
    return 'unknown' // a timeout or error page, not an answer
  }
  if (body && typeof body === 'object' && body.user) return 'signed-in'
  if (body === null || (typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 0)) return 'signed-out'
  return 'unknown'
}

/** Waits between tries: 1 s, 3 s, 7 s. */
export const SESSION_RETRY_MS = [1000, 3000, 7000]

/**
 * Asks until there is a clear answer, at most 1 + delays.length times. Each try gives up after `timeoutMs`.
 * Returns 'unknown' if the server never answered clearly: the caller keeps the page and does NOT sign out.
 */
export async function confirmSession(o: {
  fetcher?: (signal: AbortSignal) => Promise<{ status: number; text: string }>
  delays?: number[]
  timeoutMs?: number
  sleep?: (ms: number) => Promise<void>
} = {}): Promise<SessionAnswer> {
  const delays = o.delays ?? SESSION_RETRY_MS
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)))
  const fetcher = o.fetcher ?? (async (signal: AbortSignal) => {
    const r = await fetch('/api/auth/session', { cache: 'no-store', signal })
    return { status: r.status, text: await r.text() }
  })
  for (let i = 0; i <= delays.length; i++) {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), o.timeoutMs ?? 15_000)
    let answer: SessionAnswer = 'unknown'
    try {
      const r = await fetcher(ctl.signal)
      answer = classifySessionAnswer(r.status, r.text)
    } catch {
      answer = 'unknown'
    } finally {
      clearTimeout(t)
    }
    if (answer !== 'unknown') return answer
    if (i < delays.length) await sleep(delays[i])
  }
  return 'unknown'
}

/**
 * A 401 that means "signed out": from our own verifyAdmin ({"error":"Unauthorized"}), not a proxy or a timeout page.
 * The admin pages redirect to the sign-in page only on this.
 */
export function isRealUnauthorized(status: number, text: string): boolean {
  if (status !== 401) return false
  try {
    const b = JSON.parse(text)
    return !!b && b.error === 'Unauthorized'
  } catch {
    return false
  }
}
