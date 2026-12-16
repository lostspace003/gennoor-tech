/**
 * The check that the LinkedIn sign-in still works before a scheduled post (src/lib/linkedin-signin-watch.ts), on a
 * made-up clock with made-up posts and answers. Nothing is read from LinkedIn and nothing is sent.
 *   npx tsx scripts/signin-watch-check.ts
 */
import { isSignInError, signInWatchTick, type DuePost, type Target, type WatchDeps, type WatchState } from '../src/lib/linkedin-signin-watch'

let bad = 0
const is = (what: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'WRONG'} ${what}${ok ? '' : `\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`}`)
}
const T = (s: string) => new Date(`${s}:00+05:30`)
const good: WatchState = { accessToken: 'm', expiresAt: '2027-02-14T00:00:00Z', orgAccessToken: 'o', orgExpiresAt: '2027-02-14T00:00:00Z', orgUrn: 'urn:li:organization:1' }

function site(posts: DuePost[], state: WatchState, answer: Partial<Record<Target, number>>) {
  let now = T('2026-12-17T04:00')
  const probes: string[] = [], alerts: string[] = [], last: Partial<Record<Target, number>> = {}
  const d: WatchDeps = {
    now: () => now,
    due: async () => posts,
    state: async () => state,
    probe: async (t) => { probes.push(t); return answer[t] ?? 200 },
    alert: async (subject, _html, key) => { alerts.push(`${key}: ${subject}`) },
    lastProbe: t => last[t],
    setLastProbe: (t, at) => { last[t] = at },
  }
  return { probes, alerts, at: (s: string) => { now = T(s); return signInWatchTick(d, 'https://example.test/admin/linkedin') } }
}
const both: DuePost = { id: 'p2', topic: 'Four ways', at: '2026-12-17T03:30:00Z', as: ['member', 'organization'] }

async function main() {
  { const s = site([both], good, {}); is('no post within 6 hours: nothing is tried', await s.at('2026-12-16T21:00'), ['no post due in the next 6 hours']); is('…and no call to LinkedIn', s.probes, []) }
  { const s = site([both], good, {}); await s.at('2026-12-17T04:00'); is('6 hours ahead: profile and page each tried once', s.probes, ['member', 'organization']); is('…a live sign-in sends nothing', s.alerts, []); await s.at('2026-12-17T04:30'); is('within the hour: not tried again', s.probes.length, 2); await s.at('2026-12-17T05:05'); is('an hour later: tried again', s.probes.length, 4) }
  { const s = site([both], good, { member: 401 }); await s.at('2026-12-17T04:00'); is('profile refused (401): one email about the profile', s.alerts, ['signin-member-2026-12-16: Reconnect LinkedIn before 17 Dec, 9:00 am']) }
  { const s = site([both], good, { organization: 403, member: 0 }); await s.at('2026-12-17T04:00'); is('403 (no read permission) and no answer are not a dead sign-in', s.alerts, []) }
  { const s = site([both], { ...good, orgExpiresAt: '2026-12-17T01:00:00Z' }, {}); await s.at('2026-12-17T04:00'); is('page token runs out before the post: email, without a call', [s.alerts.length, s.probes], [1, ['member']]) }
  { const s = site([{ ...both, as: ['member'] }], good, {}); await s.at('2026-12-17T04:00'); is('a profile-only post never tries the page', s.probes, ['member']) }
  { const s = site([{ ...both, at: '2026-12-17T03:00:00Z' }], good, {}); is('a post already past its time is left to the publisher', await s.at('2026-12-17T09:00'), ['no post due in the next 6 hours']) }
  is('what counts as a refused sign-in', ['member: Could not authenticate', 'Invalid access token', 'LinkedIn upload failed (401)', 'held: breaks the rules', 'LinkedIn upload failed (429)'].map(isSignInError), [true, true, true, false, false])
  console.log(bad ? `\n${bad} WRONG` : '\nALL OK')
  process.exit(bad ? 1 : 0)
}
main()
