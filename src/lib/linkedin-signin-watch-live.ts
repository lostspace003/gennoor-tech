import { getLinkedInState, probeLinkedIn } from '@/lib/linkedin'
import { listDrafts } from '@/lib/social/studio'
import { sendAdminAlert } from '@/lib/blog-publish'
import { signInWatchTick, type Target } from '@/lib/linkedin-signin-watch'

// Kept in memory: after a restart the sign-in is simply tried once more, which costs one read.
const last: Partial<Record<Target, number>> = {}
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.gennoor.com').replace(/\/$/, '')

/** The heartbeat's check that the LinkedIn sign-in still works a few hours before a scheduled post. */
export function liveSignInWatchTick(): Promise<string[]> {
  return signInWatchTick({
    now: () => new Date(),
    due: async () => (await listDrafts())
      .filter(d => d.scheduled?.state === 'pending')
      .map(d => ({ id: d.id, topic: d.topic, at: d.scheduled!.at, as: d.scheduled!.as.filter(t => !d.published.some(p => p.as === t)) })),
    state: () => getLinkedInState(),
    probe: (t, token, orgUrn) => probeLinkedIn(t, token, orgUrn),
    alert: (subject, html, key) => sendAdminAlert(subject, html, key),
    lastProbe: t => last[t],
    setLastProbe: (t, at) => { last[t] = at },
  }, `${site()}/admin/linkedin`)
}
