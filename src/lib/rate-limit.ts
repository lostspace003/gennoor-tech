/**
 * Lightweight in-process sliding-window rate limiter.
 *
 * Effective on the single-instance Azure App Service deployment; if the app
 * is ever scaled out, instances each keep their own window so limits are
 * per-instance — acceptable for the current single-instance setup.
 */

type Window = { count: number; resetAt: number }

const windows = new Map<string, Window>()

// Periodically drop expired windows so the map doesn't grow unbounded.
const SWEEP_INTERVAL_MS = 10 * 60 * 1000
let lastSweep = Date.now()

function sweep(now: number) {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return
  lastSweep = now
  for (const [key, w] of windows) {
    if (w.resetAt <= now) windows.delete(key)
  }
}

/**
 * Returns true if the call identified by `key` is allowed, false if the
 * limit (`max` calls per `windowMs`) has been exceeded.
 */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now()
  sweep(now)
  const w = windows.get(key)
  if (!w || w.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  w.count += 1
  return w.count <= max
}

/**
 * The address a request really came from. Azure App Service ADDS the caller's address at the END of x-forwarded-for;
 * everything before it was written by the caller. Until 15 December 2026 the FIRST one was read, so one person could
 * send a new made-up address with each request and no limit on the site ever applied to them.
 * If a proxy of ours (Front Door, Cloudflare) is ever put before the site, this must be read again.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const last = headers.get('x-forwarded-for')?.split(',').map((s) => s.trim()).filter(Boolean).pop()
  if (last) return last.replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1')
  return headers.get('x-real-ip') || headers.get('x-client-ip') || 'unknown'
}
