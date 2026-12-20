// The YouTube Data API v3 as the channel itself, for the comments on our videos (lib/youtube-comments.ts). Plain fetch,
// no SDK. (lib/youtube.ts is the other one: it reads the public video lists with an API key, for the website's pages.)
// Who we are to Google: an OAuth refresh token of the channel's own account (scopes youtube.force-ssl and youtube.upload),
// from YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN. The access token it buys lasts an hour and is
// kept in memory only, never stored or sent to the browser.

import { safeJson } from '@/lib/safe-text'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const API = 'https://www.googleapis.com/youtube/v3'
/** The "Gennoor Tech" channel. */
export const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID || 'UC_J-GKdhUa7YpXEdt-6fDWQ'

export const youtubeConfigured = () => !!(process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_SECRET && process.env.YOUTUBE_REFRESH_TOKEN)

let cached: { token: string; until: number } | null = null

async function accessToken(): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token
  if (!youtubeConfigured()) throw new Error('YouTube is not set up (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN).')
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.YOUTUBE_CLIENT_ID!, client_secret: process.env.YOUTUBE_CLIENT_SECRET!,
      refresh_token: process.env.YOUTUBE_REFRESH_TOKEN!, grant_type: 'refresh_token',
    }),
    cache: 'no-store',
  })
  const j = await res.json().catch(() => ({}))
  if (!res.ok || !j.access_token) throw new Error(`Google refused the YouTube sign-in (${res.status} ${String(j.error || '').slice(0, 60)}).`)
  cached = { token: String(j.access_token), until: Date.now() + (Number(j.expires_in) || 3600) * 1000 }
  return cached.token
}

async function call(method: 'GET' | 'POST' | 'PUT', path: string, params: Record<string, string>, body?: unknown): Promise<any> {
  const url = new URL(`${API}/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: safeJson(body) } : {}),
    cache: 'no-store',
  })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) {
    const reason = j?.error?.errors?.[0]?.reason || j?.error?.status || ''
    throw new Error(`YouTube answered ${res.status}${reason ? ` (${String(reason).slice(0, 60)})` : ''}`)
  }
  return j
}

/** A read of the Data API as the channel (GET only), for the Channels page (lib/channels/youtube-stats.ts). */
export const youtubeRead = (path: string, params: Record<string, string>) => call('GET', path, params)

/**
 * A report of the YouTube Analytics API (v2) for our own channel. It needs the scope yt-analytics.readonly on the
 * refresh token; without it Google answers 403 and the error says so (isScopeError).
 */
export async function youtubeAnalytics(params: Record<string, string>): Promise<any> {
  const url = new URL('https://youtubeanalytics.googleapis.com/v2/reports')
  url.searchParams.set('ids', 'channel==MINE')
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  const res = await fetch(url, { headers: { Authorization: `Bearer ${await accessToken()}` }, cache: 'no-store' })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) {
    const reason = j?.error?.errors?.[0]?.reason || j?.error?.status || ''
    throw new Error(`YouTube Analytics answered ${res.status}${reason ? ` (${String(reason).slice(0, 60)})` : ''}`)
  }
  return j
}

/** Google refused because the sign-in was not given that permission (a missing scope). */
export const isScopeError = (e: unknown) => /\b(401|403)\b|insufficientPermissions|PERMISSION_DENIED|forbidden|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(String((e as any)?.message ?? e ?? ''))

/**
 * YouTube refused because the Google project's daily allowance of API units is used up (10,000 a day unless raised).
 * It starts again at midnight Pacific time (1:30 PM India time in winter, 12:30 PM in summer).
 */
export const isQuotaError = (e: unknown) => /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/.test(String((e as any)?.message ?? e ?? ''))

export interface YtReply { id: string; authorChannelId: string; authorName: string; text: string; at: string }
export interface YtThread {
  /** The top comment's id: a reply names it as its parent. */
  id: string
  videoId: string
  authorName: string
  authorChannelId: string
  text: string
  at: string
  canReply: boolean
  totalReplyCount: number
  /** The replies YouTube sent with the thread: a few, not always all. */
  replies: YtReply[]
}

const replyOf = (r: any): YtReply => ({ id: String(r?.id || ''), authorChannelId: String(r?.snippet?.authorChannelId?.value || ''), authorName: String(r?.snippet?.authorDisplayName || ''), text: String(r?.snippet?.textOriginal ?? r?.snippet?.textDisplay ?? ''), at: String(r?.snippet?.publishedAt || '') })

/** One thread as YouTube sends it, reduced to what we use. Exported for the checks. */
export function threadOf(t: any): YtThread | null {
  const top = t?.snippet?.topLevelComment
  const s = top?.snippet
  if (!top?.id || !s) return null
  return {
    id: String(top.id), videoId: String(s.videoId || t.snippet.videoId || ''), authorName: String(s.authorDisplayName || ''),
    authorChannelId: String(s.authorChannelId?.value || ''), text: String(s.textOriginal ?? s.textDisplay ?? ''),
    at: String(s.publishedAt || ''), canReply: t.snippet.canReply !== false, totalReplyCount: Number(t.snippet.totalReplyCount) || 0,
    replies: ((t.replies?.comments || []) as any[]).map(replyOf),
  }
}

/** One page of comment threads on all the channel's videos, newest first (commentThreads.list). */
export async function listChannelThreads(pageToken?: string): Promise<{ threads: YtThread[]; next?: string }> {
  const j = await call('GET', 'commentThreads', {
    part: 'snippet,replies', allThreadsRelatedToChannelId: YOUTUBE_CHANNEL_ID, maxResults: '100', order: 'time', textFormat: 'plainText',
    ...(pageToken ? { pageToken } : {}),
  })
  return { threads: ((j.items || []) as any[]).map(threadOf).filter((x): x is YtThread => !!x), next: j.nextPageToken || undefined }
}

/** Every reply under one top comment (comments.list), for a thread with more replies than YouTube sent along. */
export async function listReplies(parentId: string): Promise<YtReply[]> {
  const out: YtReply[] = []
  let pageToken = ''
  for (let i = 0; i < 5; i++) {
    const j = await call('GET', 'comments', { part: 'snippet', parentId, maxResults: '100', textFormat: 'plainText', ...(pageToken ? { pageToken } : {}) })
    for (const r of (j.items || []) as any[]) out.push(replyOf(r))
    if (!j.nextPageToken) break
    pageToken = j.nextPageToken
  }
  return out
}

export interface YtVideo { id: string; title: string; description: string }

/** Titles and descriptions of up to 50 videos (videos.list). */
export async function getVideos(ids: string[]): Promise<YtVideo[]> {
  if (!ids.length) return []
  const j = await call('GET', 'videos', { part: 'snippet', id: ids.slice(0, 50).join(','), maxResults: '50' })
  return ((j.items || []) as any[]).map(v => ({ id: String(v.id || ''), title: String(v.snippet?.title || ''), description: String(v.snippet?.description || '') }))
}

/** Posts a reply under a top comment, as the channel (comments.insert). Returns the new reply's id. */
export async function insertReply(parentId: string, text: string): Promise<string> {
  const j = await call('POST', 'comments', { part: 'snippet' }, { snippet: { parentId, textOriginal: text } })
  return String(j.id || '')
}

/**
 * Takes a comment off our videos (comments.setModerationStatus, "rejected"), and with `ban` hides its writer from the
 * channel: whatever they write later is rejected by YouTube itself. Neither can be undone from here: a hidden person is
 * let back in YouTube Studio (Settings, Community moderation, Hidden users). 50 units.
 */
export async function removeComment(id: string, ban: boolean): Promise<void> {
  await call('POST', 'comments/setModerationStatus', { id, moderationStatus: 'rejected', ...(ban ? { banAuthor: 'true' } : {}) })
}

/** Changes the words of a reply of ours (comments.update). */
export async function updateReply(id: string, text: string): Promise<void> {
  await call('PUT', 'comments', { part: 'snippet' }, { id, snippet: { textOriginal: text } })
}
