// The Gennoor Tech YouTube channel in figures, for the admin page Channels (admin/channels, the YouTube tab).
// Read as the channel itself with the refresh token of lib/youtube-api.ts (Data API v3), and the YouTube Analytics API
// for the last 28 days when that token carries yt-analytics.readonly (else a note says what is missing).
// Cost: about 1 unit for the channel, 1 for each 50 playlists, 1 for each 50 videos of every playlist and the uploads,
// 1 for each 50 videos' details; a few dozen units in all, and kept 6 hours (lib/channels/shared.ts).

import { YOUTUBE_CHANNEL_ID, youtubeAnalytics, youtubeConfigured, youtubeRead, isQuotaError, isScopeError } from '@/lib/youtube-api'
import { cachedReading, clip, count, dayBefore, safeUrl, type Cached } from './shared'

/** Where YouTube's pictures come from; any other address is dropped. */
const YT_IMG = ['ytimg.com', 'ggpht.com', 'googleusercontent.com'] as const

export type VideoKind = 'lesson' | 'short' | 'film'

export interface YtChannelVideo {
  id: string
  title: string
  publishedAt: string
  kind: VideoKind
  views: number | null
  likes: number | null
  comments: number | null
  durationSec: number
  privacy: string
  /** Ids of our playlists the video is in. */
  playlists: string[]
}

export interface YtChannelPlaylist { id: string; title: string; count: number; views: number; privacy: string; cover: string }

export interface YtAnalytics28 {
  from: string
  to: string
  views: number | null
  watchHours: number | null
  subscribersGained: number | null
  subscribersLost: number | null
  daily: Array<{ day: string; views: number }>
  traffic: Array<{ source: string; views: number }>
  countries: Array<{ country: string; views: number }>
}

export interface YtChannelStats {
  channel: { title: string; handle: string; subscribers: number | null; views: number | null; videos: number | null; hiddenSubscribers: boolean; picture: string }
  analytics: YtAnalytics28 | null
  /** Why the 28-day figures are missing, in plain words (a missing permission, the allowance used up). */
  analyticsNote?: string
  playlists: YtChannelPlaylist[]
  videos: YtChannelVideo[]
  /** Things that could not be read; the rest of the page is still right. */
  notes: string[]
}

const ID = /^[A-Za-z0-9_-]{6,64}$/
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/

/** Seconds of an ISO 8601 duration as YouTube writes it (PT1H2M3S, P1DT2H, P0D). */
export function isoSeconds(d: unknown): number {
  const m = typeof d === 'string' ? d.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/) : null
  if (!m) return 0
  return Math.round((+(m[1] || 0)) * 86400 + (+(m[2] || 0)) * 3600 + (+(m[3] || 0)) * 60 + (+(m[4] || 0)))
}

/**
 * What a video is, from what YouTube tells us: a Short (60 seconds or less, or up to 3 minutes with #shorts), a lesson
 * (the numbered course titles: "0.1 / 12. ...", "3. ...", "Part 2 ...", "Lesson 4 ..."), otherwise a course film
 * (promos, course introductions, the longer videos). A guess from the title and length; YouTube does not say.
 */
export function videoKind(title: string, description: string, sec: number): VideoKind {
  const tagged = /#shorts?\b/i.test(`${title} ${description.slice(0, 400)}`)
  if ((sec > 0 && sec <= 60) || (sec > 0 && sec <= 180 && tagged)) return 'short'
  if (/^\s*(\d+(\.\d+)?\s*\/\s*\d+|\d+(\.\d+)*[.)]\s|part\s+\d+|lesson\s+\d+|module\s+\d+)/i.test(title)) return 'lesson'
  return 'film'
}

async function allPages(path: string, params: Record<string, string>, maxPages: number): Promise<any[]> {
  const out: any[] = []
  let pageToken = ''
  for (let i = 0; i < maxPages; i++) {
    const j = await youtubeRead(path, { ...params, maxResults: '50', ...(pageToken ? { pageToken } : {}) })
    out.push(...((j.items || []) as any[]))
    if (!j.nextPageToken) break
    pageToken = String(j.nextPageToken)
  }
  return out
}

const rowsOf = (j: any): any[][] => (Array.isArray(j?.rows) ? j.rows : [])

/** The plain names of YouTube's traffic sources. */
const TRAFFIC: Record<string, string> = {
  YT_SEARCH: 'YouTube search', SUGGESTED: 'Suggested videos', BROWSE: 'Browse features (home, subscriptions)', SHORTS: 'Shorts feed',
  EXT_URL: 'External websites and apps', PLAYLIST: 'Playlists', YT_CHANNEL: 'Channel pages', NO_LINK_OTHER: 'Direct or unknown',
  NOTIFICATION: 'Notifications', YT_OTHER_PAGE: 'Other YouTube pages', END_SCREEN: 'End screens', ANNOTATION: 'Cards and annotations',
  SUBSCRIBER: 'Subscriber feeds', HASHTAGS: 'Hashtag pages', SOUND_PAGE: 'Sound pages', LIVE_REDIRECT: 'Live redirects',
  ADVERTISING: 'YouTube advertising', CAMPAIGN_CARD: 'Campaign cards', RELATED_VIDEO: 'Related video', PRODUCT_PAGE: 'Product pages',
  VIDEO_REMIXES: 'Remixes', IMMERSIVE_LIVE: 'Immersive live',
}
const country = (code: string) => {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code } catch { return code }
}

async function readAnalytics(): Promise<YtAnalytics28> {
  const from = dayBefore(28), to = dayBefore(1)
  const base = { startDate: from, endDate: to }
  const [tot, daily, traffic, countries] = await Promise.all([
    youtubeAnalytics({ ...base, metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost' }),
    youtubeAnalytics({ ...base, metrics: 'views', dimensions: 'day', sort: 'day' }),
    youtubeAnalytics({ ...base, metrics: 'views', dimensions: 'insightTrafficSourceType', sort: '-views', maxResults: '10' }),
    youtubeAnalytics({ ...base, metrics: 'views', dimensions: 'country', sort: '-views', maxResults: '10' }),
  ])
  const t = rowsOf(tot)[0] || []
  const minutes = count(t[1])
  return {
    from, to,
    views: count(t[0]), watchHours: minutes == null ? null : Math.round(minutes / 6) / 10,
    subscribersGained: count(t[2]), subscribersLost: count(t[3]),
    daily: rowsOf(daily).map(r => ({ day: clip(r[0], 10), views: count(r[1]) ?? 0 })).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r.day)),
    traffic: rowsOf(traffic).map(r => { const k = clip(r[0], 40); return { source: TRAFFIC[k] || k.toLowerCase().replace(/_/g, ' '), views: count(r[1]) ?? 0 } }),
    countries: rowsOf(countries).map(r => { const k = clip(r[0], 4); return { country: /^[A-Z]{2}$/.test(k) ? country(k) : k || 'Unknown', views: count(r[1]) ?? 0 } }),
  }
}

async function readChannel(): Promise<YtChannelStats> {
  const notes: string[] = []
  const ch = (await youtubeRead('channels', { part: 'snippet,statistics,contentDetails', id: YOUTUBE_CHANNEL_ID })).items?.[0]
  if (!ch) throw new Error('YouTube did not find the channel.')
  const st = ch.statistics || {}
  const uploads = String(ch.contentDetails?.relatedPlaylists?.uploads || '')

  // Every upload (the channel's own list, private and unlisted too, since we read as the channel)
  const uploadItems = ID.test(uploads) ? await allPages('playlistItems', { part: 'contentDetails', playlistId: uploads }, 40) : []
  const ids = [...new Set(uploadItems.map(i => String(i?.contentDetails?.videoId || '')).filter(id => VIDEO_ID.test(id)))]

  const details: any[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const j = await youtubeRead('videos', { part: 'snippet,statistics,contentDetails,status', id: ids.slice(i, i + 50).join(','), maxResults: '50' })
    details.push(...((j.items || []) as any[]))
  }

  // Playlists, and which videos are in each
  const lists = await allPages('playlists', { part: 'snippet,contentDetails,status', mine: 'true' }, 10)
  const member = new Map<string, string[]>()
  const playlists: YtChannelPlaylist[] = []
  const viewsOf = new Map(details.map(v => [String(v.id), count(v.statistics?.viewCount) ?? 0]))
  for (const p of lists.slice(0, 120)) {
    const pid = String(p?.id || '')
    if (!ID.test(pid)) continue
    let vids: string[] = []
    try {
      vids = (await allPages('playlistItems', { part: 'contentDetails', playlistId: pid }, 10)).map(i => String(i?.contentDetails?.videoId || '')).filter(id => VIDEO_ID.test(id))
    } catch (e) {
      if (isQuotaError(e)) throw e
      notes.push(`The videos of the playlist "${clip(p?.snippet?.title, 80)}" could not be read.`)
    }
    for (const v of vids) member.set(v, [...(member.get(v) || []), pid])
    playlists.push({
      id: pid, title: clip(p?.snippet?.title, 200) || '(no title)', count: count(p?.contentDetails?.itemCount) ?? vids.length,
      views: vids.reduce((n, v) => n + (viewsOf.get(v) || 0), 0), privacy: clip(p?.status?.privacyStatus, 20) || 'public',
      cover: safeUrl(p?.snippet?.thumbnails?.medium?.url || p?.snippet?.thumbnails?.default?.url, YT_IMG),
    })
  }
  if (lists.length > 120) notes.push(`Only the first 120 of ${lists.length} playlists are counted.`)

  const videos: YtChannelVideo[] = details.map(v => {
    const sec = isoSeconds(v.contentDetails?.duration)
    const title = clip(v.snippet?.title, 200)
    return {
      id: String(v.id), title, publishedAt: clip(v.snippet?.publishedAt, 30), kind: videoKind(title, clip(v.snippet?.description, 1000), sec),
      views: count(v.statistics?.viewCount), likes: count(v.statistics?.likeCount), comments: count(v.statistics?.commentCount),
      durationSec: sec, privacy: clip(v.status?.privacyStatus, 20) || 'public', playlists: member.get(String(v.id)) || [],
    }
  }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))

  let analytics: YtAnalytics28 | null = null
  let analyticsNote: string | undefined
  try { analytics = await readAnalytics() } catch (e) {
    analyticsNote = isScopeError(e) && !isQuotaError(e)
      ? 'The last 28 days (watch time, subscribers gained and lost, traffic sources, countries) need the YouTube Analytics permission (yt-analytics.readonly) on the channel\'s Google sign-in. The sign-in was made with youtube.force-ssl and youtube.upload only: make a new refresh token with yt-analytics.readonly added and put it in YOUTUBE_REFRESH_TOKEN.'
      : `The last 28 days could not be read just now (${e instanceof Error ? e.message.slice(0, 120) : 'error'}).`
  }

  return {
    channel: {
      title: clip(ch.snippet?.title, 120), handle: clip(ch.snippet?.customUrl, 80),
      subscribers: count(st.subscriberCount), views: count(st.viewCount), videos: count(st.videoCount), hiddenSubscribers: !!st.hiddenSubscriberCount,
      picture: safeUrl(ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url, YT_IMG),
    },
    analytics, analyticsNote, playlists, videos, notes,
  }
}

export interface YtChannelReading { configured: boolean; reading?: Cached<YtChannelStats> }

/** The channel's figures, kept 6 hours; `force` reads again ("Refresh now"). */
export async function youtubeChannelStats(force = false): Promise<YtChannelReading> {
  if (!youtubeConfigured()) return { configured: false }
  return { configured: true, reading: await cachedReading('youtube', force, readChannel) }
}
