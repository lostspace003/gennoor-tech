// Calls to Azure Resource Manager for the costs page: a bearer token, the "too many requests" answer handled
// by waiting as long as Azure asks (within limits), and the pages of a long answer followed.

import type { QueryProperties } from './parse'

export class CostApiError extends Error {
  constructor(message: string, public status: number, public retryAfterSec?: number) { super(message) }
}

/** Seconds Azure asks us to wait: Retry-After, or one of Cost Management's own rate-limit headers. */
export function retryAfterSeconds(h: Headers): number | undefined {
  const names = [
    'retry-after',
    'x-ms-ratelimit-microsoft.costmanagement-qpu-retry-after',
    'x-ms-ratelimit-microsoft.costmanagement-entity-retry-after',
    'x-ms-ratelimit-microsoft.costmanagement-tenant-retry-after',
    'x-ms-ratelimit-microsoft.costmanagement-client-retry-after',
  ]
  let best: number | undefined
  for (const n of names) {
    const v = h.get(n)
    if (!v) continue
    let s = Number(v)
    if (!Number.isFinite(s)) { const t = Date.parse(v); s = Number.isFinite(t) ? Math.ceil((t - Date.now()) / 1000) : NaN }
    if (Number.isFinite(s) && s >= 0) best = Math.max(best ?? 0, s)
  }
  return best
}

export interface FetchDeps {
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  /** Longest single wait for a 429, in seconds; a longer request is given up and reported. */
  maxWaitSec?: number
  retries?: number
}

const realSleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

/** One call, retried after a 429 when Azure's wait is short enough. Errors carry a plain sentence. */
export async function armRequest(url: string, token: string, init: { method: 'GET' | 'POST'; body?: unknown }, deps: FetchDeps = {}): Promise<any> {
  const f = deps.fetch || fetch
  const sleep = deps.sleep || realSleep
  const maxWait = deps.maxWaitSec ?? 20
  const retries = deps.retries ?? 2
  for (let attempt = 0; ; attempt++) {
    const res = await f(url, {
      method: init.method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      cache: 'no-store',
    })
    if (res.status === 429) {
      const wait = retryAfterSeconds(res.headers) ?? 10
      if (attempt < retries && wait <= maxWait) { await sleep(Math.max(1, wait) * 1000); continue }
      throw new CostApiError('Azure is limiting how often costs can be read. Try again in a minute.', 429, wait)
    }
    const j: any = await res.json().catch(() => ({}))
    if (!res.ok) {
      const azure = j?.error?.message ? ` (Azure said: ${String(j.error.message).slice(0, 200)})` : ''
      if (res.status === 401 || res.status === 403) {
        throw new CostApiError(`The website is not allowed to read costs for this subscription. It needs the Cost Management Reader role there.${azure}`, res.status)
      }
      if (res.status === 404) throw new CostApiError(`Azure could not find this.${azure}`, 404)
      throw new CostApiError(`Azure did not answer as expected (${res.status}).${azure}`, res.status)
    }
    return j
  }
}

/** A Query or Forecast call with every page of rows joined into one answer. */
export async function armQueryAll(url: string, token: string, body: unknown, deps: FetchDeps = {}, maxPages = 20): Promise<QueryProperties> {
  const out: QueryProperties = { columns: [], rows: [] }
  let next: string | null = url
  for (let page = 0; next && page < maxPages; page++) {
    const j = await armRequest(next, token, { method: 'POST', body }, deps)
    const p: QueryProperties = j?.properties || {}
    if (!out.columns?.length) out.columns = p.columns || []
    out.rows!.push(...(p.rows || []))
    next = p.nextLink || null
    if (next && !next.startsWith('https://management.azure.com/')) next = null
  }
  return out
}
