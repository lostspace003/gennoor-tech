// The Instagram account @studybro.genai in figures, for the admin page Channels (admin/channels, the Instagram tab).
// Read with the Graph API (v21) through the Facebook Page "Gennoor Tech" the account is linked to, with the Page's
// long-lived token: META_PAGE_TOKEN, META_PAGE_ID, META_IG_USER_ID (App Service settings, never in the code or the logs).
// The token goes in the Authorization header, never in an address, so it cannot end up in a log line.
// Insights (reach, views, profile views, saves, shares) need instagram_manage_insights on the token (and read_insights
// for the Page); without them Meta answers "(#10) ... does not have permission", and the page says what is missing.
// Kept 6 hours (lib/channels/shared.ts): one reading is about 10 calls, plus one per Reel or post for its insights.

import { cachedReading, clip, count, dayBefore, profileWebsite, safeUrl, type Cached } from './shared'

const GRAPH = 'https://graph.facebook.com/v21.0'
/** Where Instagram's pictures come from; any other address is dropped. */
const IG_IMG = ['cdninstagram.com', 'fbcdn.net'] as const
const IG_LINK = ['instagram.com'] as const
const NUM_ID = /^\d{5,30}$/

export const metaConfigured = () => !!(process.env.META_PAGE_TOKEN && NUM_ID.test(process.env.META_IG_USER_ID || ''))

/** A Graph API error, with Meta's own code (10 and 200 = a permission is missing, 190 = the token no longer works). */
class GraphError extends Error {
  constructor(message: string, public code: number) { super(message) }
}
const isPermission = (e: unknown) => e instanceof GraphError && (e.code === 10 || (e.code >= 200 && e.code < 300))
const isTokenDead = (e: unknown) => e instanceof GraphError && e.code === 190

async function graph(path: string, params: Record<string, string> = {}): Promise<any> {
  const url = new URL(`${GRAPH}/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.META_PAGE_TOKEN}` }, cache: 'no-store' })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || j?.error) {
    const code = Number(j?.error?.code) || res.status
    // Meta's message names the problem, never the token; cut short all the same.
    throw new GraphError(`Meta answered ${res.status}: ${clip(j?.error?.message, 160) || 'error'}`, code)
  }
  return j
}

export interface IgMedia {
  id: string
  caption: string
  at: string
  /** REELS, FEED, STORY. */
  product: string
  /** IMAGE, VIDEO, CAROUSEL_ALBUM. */
  type: string
  likes: number | null
  comments: number | null
  /** Null where the insights permission is missing or Meta gave no figure. */
  views: number | null
  reach: number | null
  saves: number | null
  shares: number | null
  link: string
  thumb: string
}

export interface IgComment { id: string; mediaId: string; mediaCaption: string; mediaLink: string; user: string; text: string; at: string; likes: number | null }

export interface IgInsights28 {
  from: string
  to: string
  views: number | null
  reach: number | null
  profileViews: number | null
  accountsEngaged: number | null
  interactions: number | null
  /** New followers per day, added up (Meta gives it only for accounts with 100 followers or more). */
  followerChange: number | null
}

export interface IgChannelStats {
  profile: {
    username: string; name: string; bio: string; website: string; picture: string
    followers: number | null; follows: number | null; media: number | null
  }
  page: { name: string; followers: number | null } | null
  insights: IgInsights28 | null
  /** Why some figures are missing, in plain words. */
  insightsNote?: string
  media: IgMedia[]
  comments: IgComment[]
  notes: string[]
}

const PERMISSION_NOTE = 'Reach, views, profile views, accounts engaged, follower change, and the views, reach, saves and shares of each Reel need the permission instagram_manage_insights (and read_insights for the Page) on the Page token. The token has instagram_basic and pages_read_engagement only. Make a new long-lived Page token in the Meta app with those two permissions added and put it in META_PAGE_TOKEN.'

const insightValue = (j: any): number | null => {
  const d = Array.isArray(j?.data) ? j.data[0] : null
  if (!d) return null
  if (d.total_value) return count(d.total_value.value)
  const values = Array.isArray(d.values) ? d.values : []
  if (!values.length) return null
  return values.reduce((n: number, v: any) => n + (count(v?.value) ?? 0), 0)
}

/** The account's last 28 days, metric by metric, so one the account type lacks does not lose the others. */
async function readInsights(ig: string): Promise<{ insights: IgInsights28 | null; permission: boolean; missing: string[] }> {
  const since = String(Math.floor(Date.parse(`${dayBefore(28)}T00:00:00Z`) / 1000))
  const until = String(Math.floor(Date.parse(`${dayBefore(0)}T00:00:00Z`) / 1000))
  const total = { period: 'day', metric_type: 'total_value', since, until }
  const ask = async (metric: string, params: Record<string, string>) => {
    try { return { metric, value: insightValue(await graph(`${ig}/insights`, { metric, ...params })), error: null as unknown } } catch (e) { return { metric, value: null, error: e } }
  }
  const got = await Promise.all([
    ask('views', total), ask('reach', total), ask('profile_views', total), ask('accounts_engaged', total), ask('total_interactions', total),
    ask('follower_count', { period: 'day', since, until }),
  ])
  if (got.some(g => isTokenDead(g.error))) throw got.find(g => isTokenDead(g.error))!.error
  const permission = got.every(g => isPermission(g.error))
  if (permission) return { insights: null, permission: true, missing: [] }
  const v = (m: string) => got.find(g => g.metric === m)?.value ?? null
  return {
    insights: {
      from: dayBefore(28), to: dayBefore(1),
      views: v('views'), reach: v('reach'), profileViews: v('profile_views'), accountsEngaged: v('accounts_engaged'),
      interactions: v('total_interactions'), followerChange: v('follower_count'),
    },
    permission: false,
    missing: got.filter(g => g.error).map(g => g.metric),
  }
}

async function mediaInsights(m: { id: string; product: string }): Promise<Partial<IgMedia>> {
  const metric = m.product === 'STORY' ? 'views,reach,shares' : 'views,reach,saved,shares'
  const j = await graph(`${m.id}/insights`, { metric })
  const by = new Map<string, number | null>((Array.isArray(j?.data) ? j.data : []).map((d: any) => [String(d?.name), count(d?.values?.[0]?.value ?? d?.total_value?.value)]))
  return { views: by.get('views') ?? null, reach: by.get('reach') ?? null, saves: by.get('saved') ?? null, shares: by.get('shares') ?? null }
}

async function readInstagram(): Promise<IgChannelStats> {
  const ig = process.env.META_IG_USER_ID!
  const pageId = process.env.META_PAGE_ID || ''
  const notes: string[] = []

  const p = await graph(ig, { fields: 'username,name,biography,website,profile_picture_url,followers_count,follows_count,media_count' })
  let page: IgChannelStats['page'] = null
  if (NUM_ID.test(pageId)) {
    try {
      const pg = await graph(pageId, { fields: 'name,followers_count' })
      page = { name: clip(pg?.name, 120), followers: count(pg?.followers_count) }
    } catch (e) { if (isTokenDead(e)) throw e; notes.push('The Facebook Page could not be read.') }
  }

  // Reels and posts, newest first (at most 100)
  const raw: any[] = []
  let after = ''
  for (let i = 0; i < 2; i++) {
    const j = await graph(`${ig}/media`, { fields: 'id,caption,media_type,media_product_type,timestamp,like_count,comments_count,permalink,thumbnail_url,media_url', limit: '50', ...(after ? { after } : {}) })
    raw.push(...(Array.isArray(j?.data) ? j.data : []))
    after = String(j?.paging?.cursors?.after || '')
    if (!j?.paging?.next || !after) break
  }
  const media: IgMedia[] = raw.filter(m => NUM_ID.test(String(m?.id || ''))).map(m => ({
    id: String(m.id), caption: clip(m.caption, 300).replace(/\s+/g, ' ').trim(), at: clip(m.timestamp, 30),
    product: clip(m.media_product_type, 20) || 'FEED', type: clip(m.media_type, 30),
    likes: count(m.like_count), comments: count(m.comments_count), views: null, reach: null, saves: null, shares: null,
    link: safeUrl(m.permalink, IG_LINK), thumb: safeUrl(m.thumbnail_url || (m.media_type === 'VIDEO' ? '' : m.media_url), IG_IMG),
  }))

  const { insights, permission, missing } = await readInsights(ig)
  let insightsNote: string | undefined = permission ? PERMISSION_NOTE : undefined
  if (missing.length) notes.push(`Meta gave no figure for ${missing.join(', ')} for this account (some need 100 followers or more).`)

  // Each item's views, reach, saves and shares: only when the account insights were allowed
  if (!permission && media.length) {
    for (let i = 0; i < Math.min(media.length, 50); i += 10) {
      const batch = media.slice(i, Math.min(i + 10, 50))
      const res = await Promise.allSettled(batch.map(m => mediaInsights(m)))
      res.forEach((r, k) => { if (r.status === 'fulfilled') Object.assign(batch[k], r.value) })
      const refused = res.filter(r => r.status === 'rejected')
      if (refused.length && refused.every(r => isPermission((r as PromiseRejectedResult).reason))) { insightsNote = insightsNote || PERMISSION_NOTE; break }
    }
  }

  // The newest comments on our newest Reels and posts (read only)
  const comments: IgComment[] = []
  for (const m of media.filter(x => (x.comments ?? 0) > 0).slice(0, 15)) {
    try {
      const j = await graph(`${m.id}/comments`, { fields: 'id,text,username,timestamp,like_count', limit: '25' })
      for (const c of (Array.isArray(j?.data) ? j.data : [])) {
        if (!NUM_ID.test(String(c?.id || ''))) continue
        comments.push({
          id: String(c.id), mediaId: m.id, mediaCaption: m.caption.slice(0, 80), mediaLink: m.link,
          user: clip(c.username, 60), text: clip(c.text, 1000), at: clip(c.timestamp, 30), likes: count(c.like_count),
        })
      }
    } catch (e) {
      if (isTokenDead(e)) throw e
      notes.push(isPermission(e) ? 'Comments need the permission instagram_manage_comments on the Page token.' : 'The comments of one Reel could not be read.')
      if (isPermission(e)) break
    }
  }
  comments.sort((a, b) => b.at.localeCompare(a.at))

  return {
    profile: {
      username: clip(p?.username, 60), name: clip(p?.name, 120), bio: clip(p?.biography, 600), website: profileWebsite(p?.website),
      picture: safeUrl(p?.profile_picture_url, IG_IMG), followers: count(p?.followers_count), follows: count(p?.follows_count), media: count(p?.media_count),
    },
    page, insights, insightsNote, media, comments: comments.slice(0, 100), notes: [...new Set(notes)],
  }
}

export interface IgChannelReading { configured: boolean; reading?: Cached<IgChannelStats> }

/** The account's figures, kept 6 hours; `force` reads again ("Refresh now"). */
export async function instagramChannelStats(force = false): Promise<IgChannelReading> {
  if (!metaConfigured()) return { configured: false }
  try {
    return { configured: true, reading: await cachedReading('instagram', force, readInstagram) }
  } catch (e) {
    if (isTokenDead(e)) throw new Error('Meta no longer accepts the Page token (it was changed or withdrawn). Make a new long-lived Page token and put it in META_PAGE_TOKEN.')
    throw e
  }
}
