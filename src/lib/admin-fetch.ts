/**
 * The admin pages' JSON fetch. An answer that is not JSON (App Service's timeout page after ~230 s, a restart,
 * a proxy error page) becomes one plain sentence instead of "Unexpected token < in JSON at position 0".
 */

export const SERVER_GAVE_UP = 'The server took too long or restarted; press the button again, nothing is lost.'
export const NO_CONNECTION = 'The server could not be reached. Check the connection and press the button again.'

export class AdminFetchError extends Error {
  status: number
  /** the answer was not JSON (a timeout or error page) */
  notJson: boolean
  constructor(message: string, status: number, notJson = false) {
    super(message)
    this.name = 'AdminFetchError'
    this.status = status
    this.notJson = notJson
  }
}

/** Turns status + body text into the JSON value, or throws an AdminFetchError with a plain message. Pure (tested). */
export function readAdminResponse<T = any>(status: number, text: string, o: { slowMessage?: string } = {}): T {
  let body: any
  const trimmed = text.trim()
  if (trimmed) {
    try {
      body = JSON.parse(trimmed)
    } catch {
      throw new AdminFetchError(o.slowMessage || SERVER_GAVE_UP, status, true)
    }
  } else if (status >= 200 && status < 300) {
    body = {}
  } else {
    throw new AdminFetchError(o.slowMessage || SERVER_GAVE_UP, status, true)
  }
  if (status < 200 || status >= 300) {
    const msg = body && typeof body.error === 'string' && body.error
      ? body.error
      : status === 401 || status === 403 ? 'You are signed out. Sign in again and retry.' : `The server said no (${status}).`
    throw new AdminFetchError(msg, status)
  }
  return body as T
}

export async function adminJson<T = any>(url: string, init: RequestInit & { json?: unknown; slowMessage?: string } = {}): Promise<T> {
  const { json, slowMessage, ...rest } = init
  const req: RequestInit = { cache: 'no-store', ...rest }
  if (json !== undefined) {
    req.method ??= 'POST'
    req.headers = { 'Content-Type': 'application/json', ...(rest.headers || {}) }
    req.body = JSON.stringify(json)
  }
  let res: Response
  try {
    res = await fetch(url, req)
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e
    throw new AdminFetchError(NO_CONNECTION, 0, true)
  }
  const text = await res.text().catch(() => '')
  return readAdminResponse<T>(res.status, text, { slowMessage })
}
