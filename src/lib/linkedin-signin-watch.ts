/**
 * Is the LinkedIn sign-in still alive before a scheduled post is due? (owner, 16 December 2026)
 *
 * On 16 December the profile's sign-in had been cancelled by LinkedIn while the site still thought it good for 60 days,
 * and the 9:00 AM post failed three times before anyone knew. So: when a scheduled post is due in the next few hours, the
 * sign-in it will use is tried with one read-only call to LinkedIn, at most once an hour. If LinkedIn says the sign-in is
 * no longer valid (401), or the saved token runs out before the post's time, admin@gennoor.com gets one email that day
 * with the page to reconnect on. A 403 (the sign-in is fine but lacks a read permission) or a network error is not a
 * dead sign-in and sends nothing. Nothing is posted, changed or read beyond that one call.
 *
 * Pure: everything it touches comes in through WatchDeps (live ones in linkedin-signin-watch-live.ts).
 */

export type Target = 'member' | 'organization'

export interface DuePost { id: string; topic: string; at: string; as: Target[] }

export interface WatchState {
  accessToken?: string
  expiresAt?: string
  orgAccessToken?: string
  orgExpiresAt?: string
  orgUrn?: string
}

export interface WatchDeps {
  now(): Date
  /** Scheduled posts still waiting to go out (state pending). */
  due(): Promise<DuePost[]>
  state(): Promise<WatchState>
  /** One read-only call with this token. Returns LinkedIn's HTTP status, or 0 when LinkedIn could not be reached. */
  probe(target: Target, token: string, orgUrn?: string): Promise<number>
  alert(subject: string, html: string, key: string): Promise<void>
  /** When this target was last tried (ms), so it is tried at most once an hour. */
  lastProbe(target: Target): number | undefined
  setLastProbe(target: Target, at: number): void
}

/** A post this close is watched. Six hours leaves the whole morning to reconnect before a 9:00 AM post. */
export const LEAD_MS = 6 * 3600_000
export const PROBE_EVERY_MS = 3600_000

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const where = (t: Target) => (t === 'member' ? 'your profile' : 'the company page')
const ist = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })

/** Is this error from a LinkedIn publish a refused sign-in (not a refused post)? */
export function isSignInError(msg: string): boolean {
  return /could not authenticate|invalid access token|expired access token|revoked|\b401\b|unauthori[sz]ed/i.test(msg)
}

export async function signInWatchTick(d: WatchDeps, reconnectUrl: string): Promise<string[]> {
  const now = d.now().getTime()
  const soon = (await d.due()).filter(p => { const t = Date.parse(p.at); return t > now && t - now <= LEAD_MS })
  if (!soon.length) return ['no post due in the next 6 hours']
  const s = await d.state()
  const out: string[] = []
  const day = new Date(now).toISOString().slice(0, 10)
  for (const target of ['member', 'organization'] as const) {
    const posts = soon.filter(p => p.as.includes(target))
    if (!posts.length) continue
    const first = posts.reduce((a, b) => (Date.parse(a.at) <= Date.parse(b.at) ? a : b))
    const token = target === 'member' ? s.accessToken : s.orgAccessToken
    const expires = target === 'member' ? s.expiresAt : s.orgExpiresAt
    let problem = ''
    if (!token || !expires || (target === 'organization' && !s.orgUrn)) problem = `there is no saved LinkedIn sign-in for ${where(target)}`
    else if (Date.parse(expires) <= Date.parse(first.at)) problem = `the LinkedIn sign-in for ${where(target)} runs out on ${ist(expires)}, before the post`
    else {
      const last = d.lastProbe(target)
      if (last !== undefined && now - last < PROBE_EVERY_MS) { out.push(`${target}: tried within the hour`); continue }
      d.setLastProbe(target, now)
      const status = await d.probe(target, token, s.orgUrn).catch(() => 0)
      if (status === 401) problem = `LinkedIn no longer accepts the sign-in for ${where(target)}`
      else { out.push(`${target}: ${status === 0 ? 'LinkedIn not reached, not counted as a dead sign-in' : `sign-in alive (${status})`}`); continue }
    }
    out.push(`${target}: ${problem}`)
    const list = posts.map(p => `<li>${esc(p.topic.slice(0, 90))}, ${ist(p.at)} India time</li>`).join('')
    await d.alert(
      `Reconnect LinkedIn before ${ist(first.at)}`,
      `<p>A post is due on ${where(target)} soon, and ${esc(problem)}. If nothing changes, it will not go out:</p><ul>${list}</ul>` +
      `<p>Open <a href="${esc(reconnectUrl)}">LinkedIn publishing</a> in the admin centre and press <b>Reconnect</b>. The post then goes out at its time by itself.</p>`,
      `signin-${target}-${day}`,
    ).catch(() => {})
  }
  return out
}
