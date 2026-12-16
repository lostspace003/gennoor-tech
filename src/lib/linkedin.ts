import { BlobServiceClient } from '@azure/storage-blob'

// LinkedIn connection state lives as one small JSON blob next to the CRM data,
// same pattern as the rest of the site. Tokens last ~60 days and LinkedIn does
// not hand out refresh tokens to this app, so the admin re-authorizes then.
const CONTAINER = 'crm-data'
const BLOB = 'linkedin.json'
const API_VERSION = '202609'

/**
 * The two permissions that let a post get its first comment (Community Management API, "social feed" actions:
 * partnerApiSocialActions.CREATE). The Page Publisher app has both granted (14 December 2026). Without them LinkedIn
 * refuses the first comment, so every connection asks for them, and a token saved before they were asked for needs one
 * reconnect (see needsFeedReconnect).
 */
export const MEMBER_FEED_SCOPE = 'w_member_social_feed'
export const ORG_FEED_SCOPE = 'w_organization_social_feed'
export const FEED_SCOPES = [MEMBER_FEED_SCOPE, ORG_FEED_SCOPE] as const

/** What the member connection asks for when it runs on the page app (which holds the Community Management API). */
export const MEMBER_SCOPES = 'openid profile w_member_social w_member_social_feed'
/** What the member connection asks for on the member app (Blog Publisher): it has no Community Management API, so no feed scope. */
export const MEMBER_APP_SCOPES = 'openid profile w_member_social'
export const PAGE_APP_SCOPES = 'openid profile w_member_social w_member_social_feed rw_events r_events w_organization_social w_organization_social_feed rw_organization_admin'
export const ORG_SCOPES = 'w_organization_social rw_organization_admin'

type Env = Record<string, string | undefined>

/** A scope list with the given scopes added when missing (an env override written before the feed scopes existed keeps working). */
export function withScopes(base: string, add: readonly string[]): string {
  const have = base.split(/\s+/).filter(Boolean)
  for (const a of add) if (!have.includes(a)) have.push(a)
  return have.join(' ')
}

const pageAppIn = (env: Env) => !!(env.LINKEDIN_PAGE_CLIENT_ID && env.LINKEDIN_PAGE_CLIENT_SECRET)

/**
 * Which LinkedIn app a connection runs on (14 December 2026). The member app (LINKEDIN_CLIENT_ID, "Blog Publisher") has
 * no Community Management API, and asking an app for a scope it was not granted makes LinkedIn refuse the whole login.
 * So when the page app (LINKEDIN_PAGE_CLIENT_ID, "Page Publisher") is configured, BOTH connections run on it: it holds
 * every scope a profile post and its first comment need. The member app is used only when there is no page app, or
 * when LINKEDIN_MEMBER_FEED=off asks for the old behaviour (member connection on the member app, no first comments).
 * The connect address and the callback both ask this function, so a token is always exchanged by the app that issued it.
 */
export function connectionApp(withOrg: boolean, env: Env = process.env): 'page' | 'member' {
  if (!pageAppIn(env)) return 'member'
  if (withOrg) return 'page'
  return env.LINKEDIN_MEMBER_FEED === 'off' ? 'member' : 'page'
}

/**
 * The scopes asked for, which always match the app `connectionApp` picks:
 * - member connection on the page app: MEMBER_SCOPES (with w_member_social_feed);
 * - member connection on the member app: LINKEDIN_MEMBER_SCOPES or MEMBER_APP_SCOPES, never a feed scope;
 * - page connection on the page app: LINKEDIN_PAGE_SCOPES or PAGE_APP_SCOPES, always extended with both feed scopes;
 * - page connection without a page app: the member app's scopes plus ORG_SCOPES (no feed scope).
 */
export function requestedScopes(withOrg: boolean, env: Env = process.env): string {
  const app = connectionApp(withOrg, env)
  if (withOrg) return app === 'page' ? withScopes(env.LINKEDIN_PAGE_SCOPES || PAGE_APP_SCOPES, FEED_SCOPES) : `${env.LINKEDIN_MEMBER_SCOPES || MEMBER_APP_SCOPES} ${ORG_SCOPES}`
  return app === 'page' ? MEMBER_SCOPES : env.LINKEDIN_MEMBER_SCOPES || MEMBER_APP_SCOPES
}

/** Does a granted scope list (as LinkedIn returned it, space or comma separated) include this scope? */
export const hasScope = (granted: string | undefined, scope: string) => String(granted || '').split(/[\s,]+/).includes(scope)

/**
 * Which saved tokens cannot post a first comment yet: a token is there, and the scopes LinkedIn granted it lack the feed
 * scope (or were not recorded). The admin shows "Reconnect LinkedIn to enable first comments" when either is true.
 */
export function needsFeedReconnect(s: Pick<LinkedInState, 'accessToken' | 'scope' | 'orgAccessToken' | 'orgScope'>, env: Env = process.env): { member: boolean; page: boolean } {
  // Only where a reconnect would bring the scope: a connection that runs on the member app can never get it.
  return {
    member: connectionApp(false, env) === 'page' && !!s.accessToken && !hasScope(s.scope, MEMBER_FEED_SCOPE),
    page: connectionApp(true, env) === 'page' && !!s.orgAccessToken && !hasScope(s.orgScope, ORG_FEED_SCOPE),
  }
}
/**
 * The permission that lets the page app read the page's posts and comments (Community Management API). Asked for only by
 * "Connect page with comments", because asking for a permission the app was not granted makes LinkedIn refuse the whole
 * login, and the plain "Connect + company page" must keep working.
 */
export const PAGE_READ_SCOPE = process.env.LINKEDIN_PAGE_READ_SCOPE || 'r_organization_social'

export interface LinkedInShare { urn: string; as: 'member' | 'organization'; at: string; by: string }

export interface LinkedInState {
  accessToken?: string
  expiresAt?: string
  scope?: string
  /** The app that issued the member token: 'page' (Page Publisher) or 'member' (Blog Publisher). Older tokens: unknown. */
  memberApp?: 'page' | 'member'
  memberUrn?: string
  memberName?: string
  /** Who signed in for the page token. Older tokens: unknown. */
  pageMemberUrn?: string
  orgUrn?: string
  orgName?: string
  /** Token from the company-page app (Community Management API); separate from the member token. */
  orgAccessToken?: string
  orgExpiresAt?: string
  /** What the page token may do, as LinkedIn granted it; reading the page's comments needs a read permission. */
  orgScope?: string
  connectedAt?: string
  /** Token from the advertising app (Lead Sync + Conversions APIs); separate from the posting apps. */
  adsAccessToken?: string
  adsExpiresAt?: string
  adsScope?: string
  /** Ad account numeric id (Campaign Manager), e.g. 519832004. */
  adsAccountId?: string
  /** Conversion rule URNs created once on the ad account, keyed by CRM trigger. */
  adsConversions?: Record<string, string>
  /** Lead Sync progress. */
  adsLastLeadAt?: number
  adsLastSyncAt?: string
  adsLeadsImported?: number
  /** blog slug -> where it was shared */
  shares?: Record<string, LinkedInShare[]>
}

function blobClient() {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  return BlobServiceClient.fromConnectionString(conn).getContainerClient(CONTAINER).getBlockBlobClient(BLOB)
}

/**
 * The sign-in to use for the profile. LinkedIn cancels an app's earlier approval when the same person approves the app
 * again with other permissions. On 14 December 2026 the profile was connected, then the page nine seconds later, both on
 * the page app: the profile's token was dead at once, still looked good for 60 days, and the post of 16 December failed.
 * So when the page token is the later one, comes from the same app and person, and may post on the profile, it is used.
 */
export function withLiveMember(s: LinkedInState): LinkedInState {
  if (s.memberApp !== 'page' || !s.accessToken || !s.orgAccessToken || s.accessToken === s.orgAccessToken) return s
  if (!s.expiresAt || !s.orgExpiresAt || Date.parse(s.orgExpiresAt) <= Date.parse(s.expiresAt)) return s
  if (s.pageMemberUrn && s.pageMemberUrn !== s.memberUrn) return s
  if (!hasScope(s.orgScope, 'w_member_social')) return s
  return { ...s, accessToken: s.orgAccessToken, expiresAt: s.orgExpiresAt, scope: s.orgScope }
}

export async function getLinkedInState(): Promise<LinkedInState> {
  try {
    const download = await blobClient().download()
    const chunks: Buffer[] = []
    for await (const chunk of download.readableStreamBody as AsyncIterable<Buffer>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    return withLiveMember(JSON.parse(Buffer.concat(chunks).toString('utf-8')) as LinkedInState)
  } catch (error: any) {
    if (error?.statusCode === 404) return {}
    throw error
  }
}

export async function saveLinkedInState(state: LinkedInState) {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  await BlobServiceClient.fromConnectionString(conn).getContainerClient(CONTAINER).createIfNotExists()
  const body = JSON.stringify(state)
  await blobClient().upload(body, Buffer.byteLength(body), { blobHTTPHeaders: { blobContentType: 'application/json' } })
}

export function linkedInConfigured() {
  return !!(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET)
}

/** Company-page posting runs on its own LinkedIn app (Community Management API must be the only product on its app). */
export function pageAppConfigured() {
  return !!(process.env.LINKEDIN_PAGE_CLIENT_ID && process.env.LINKEDIN_PAGE_CLIENT_SECRET)
}

const creds = (page: boolean) => page && pageAppConfigured()
  ? { id: process.env.LINKEDIN_PAGE_CLIENT_ID!, secret: process.env.LINKEDIN_PAGE_CLIENT_SECRET! }
  : { id: process.env.LINKEDIN_CLIENT_ID || '', secret: process.env.LINKEDIN_CLIENT_SECRET || '' }

/** Public origin for the OAuth round trip: the host the admin is signed in on (both are registered on the LinkedIn app), else the configured site URL. */
export function oauthOrigin(req: { headers: { get(name: string): string | null } }, fallback: string): string {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(',')[0].trim().toLowerCase()
  return host === 'www.gennoor.com' || host === 'gennoor.com' ? `https://${host}` : fallback
}

export const redirectUri = (origin: string) => `${origin}/api/linkedin/callback`

export function authorizeUrl(origin: string, state: string, withOrg: boolean, readComments = false) {
  const base = requestedScopes(withOrg)
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: creds(connectionApp(withOrg) === 'page').id,
    redirect_uri: redirectUri(origin),
    state,
    // The page app only asks for scopes it has been granted; asking for an unapproved scope fails the whole login.
    scope: withOrg && readComments && !base.split(' ').includes(PAGE_READ_SCOPE) ? `${base} ${PAGE_READ_SCOPE}` : base,
  })
  return `https://www.linkedin.com/oauth/v2/authorization?${q}`
}

export async function exchangeCode(code: string, origin: string, page = false): Promise<{ access_token: string; expires_in: number; scope?: string }> {
  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(origin),
      client_id: creds(page).id,
      client_secret: creds(page).secret,
    }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.access_token) throw new Error(json.error_description || `Token exchange failed (${res.status})`)
  return json
}

const restHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'Linkedin-Version': API_VERSION,
  'X-Restli-Protocol-Version': '2.0.0',
  'Content-Type': 'application/json',
})

export async function fetchMember(token: string): Promise<{ urn: string; name: string }> {
  const res = await fetch('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: `Bearer ${token}` } })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.sub) throw new Error(`Could not read LinkedIn profile (${res.status})`)
  return { urn: `urn:li:person:${json.sub}`, name: json.name || '' }
}

/** First company page the member administers, or null when the org scopes were not granted. */
export async function fetchAdminOrg(token: string): Promise<{ urn: string; name: string } | null> {
  const fromEnv = process.env.LINKEDIN_ORG_ID
  try {
    let id = fromEnv
    if (!id) {
      const acl = await fetch('https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED', { headers: restHeaders(token) })
      if (!acl.ok) return null
      const first = (await acl.json()).elements?.[0]?.organization as string | undefined
      id = first?.split(':').pop()
    }
    if (!id) return null
    let name = 'Company page'
    const org = await fetch(`https://api.linkedin.com/rest/organizations/${id}`, { headers: restHeaders(token) })
    if (org.ok) name = (await org.json()).localizedName || name
    return { urn: `urn:li:organization:${id}`, name }
  } catch {
    return null
  }
}

/** Edits the text of a live post. LinkedIn only allows the commentary to change; media and polls are fixed. */
export async function updatePostText(token: string, postUrn: string, commentary: string): Promise<void> {
  const res = await fetch(`https://api.linkedin.com/rest/posts/${encodeURIComponent(postUrn)}`, {
    method: 'POST',
    headers: { ...restHeaders(token), 'X-RestLi-Method': 'PARTIAL_UPDATE' },
    body: JSON.stringify({ patch: { $set: { commentary } } }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `LinkedIn rejected the edit (${res.status})`)
  }
}

export type PollDuration = 'ONE_DAY' | 'THREE_DAYS' | 'SEVEN_DAYS' | 'FOURTEEN_DAYS'
export interface PollInput { question: string; options: string[]; duration: PollDuration }

type PostContent = { media: { id: string; altText?: string; title?: string } } | { poll: { question: string; options: { text: string }[]; settings: { duration: PollDuration } } } | { article: { source: string; title: string; description: string } } | { media: { id: string; altText?: string } }

async function createPost(token: string, author: string, commentary: string, content?: PostContent): Promise<string> {
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: restHeaders(token),
    body: JSON.stringify({
      author,
      commentary,
      visibility: 'PUBLIC',
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
      ...(content ? { content } : {}),
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `LinkedIn rejected the post (${res.status})`)
  }
  return res.headers.get('x-restli-id') || ''
}

export function publishArticle(opts: {
  token: string; author: string; commentary: string; url: string; title: string; description: string
}): Promise<string> {
  return createPost(opts.token, opts.author, opts.commentary, { article: { source: opts.url, title: opts.title, description: opts.description } })
}

/** Uploads the image to LinkedIn, then posts it. Text-only when no image is given. */
export async function publishPost(opts: {
  token: string; author: string; commentary: string; image?: Buffer; altText?: string; poll?: PollInput
}): Promise<string> {
  if (opts.poll) {
    return createPost(opts.token, opts.author, opts.commentary, {
      poll: { question: opts.poll.question, options: opts.poll.options.map(text => ({ text })), settings: { duration: opts.poll.duration } },
    })
  }
  if (!opts.image) return createPost(opts.token, opts.author, opts.commentary)
  const init = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
    method: 'POST',
    headers: restHeaders(opts.token),
    body: JSON.stringify({ initializeUploadRequest: { owner: opts.author } }),
  })
  const initJson = await init.json().catch(() => ({}))
  if (!init.ok || !initJson.value?.uploadUrl) throw new Error(initJson.message || `LinkedIn image upload init failed (${init.status})`)
  const put = await fetch(initJson.value.uploadUrl, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/octet-stream' },
    body: new Uint8Array(opts.image),
  })
  if (!put.ok) throw new Error(`LinkedIn image upload failed (${put.status})`)
  return createPost(opts.token, opts.author, opts.commentary, { media: { id: initJson.value.image, altText: opts.altText } })
}

/**
 * Creates an external (hosted on our own site) online LinkedIn Event for the organization, then posts it so it
 * becomes visible. Needs the rw_events scope and a token from a member who administers the page.
 * Returns the event id.
 */
/** Uploads an image to LinkedIn for `owner` and returns its image URN. */
export async function uploadLinkedInImage(token: string, owner: string, image: Buffer): Promise<string> {
  const init = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
    method: 'POST', headers: restHeaders(token), body: JSON.stringify({ initializeUploadRequest: { owner } }),
  })
  const j = await init.json().catch(() => ({}))
  if (!init.ok || !j.value?.uploadUrl) throw new Error(j.message || `LinkedIn image upload init failed (${init.status})`)
  const put = await fetch(j.value.uploadUrl, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(image) })
  if (!put.ok) throw new Error(`LinkedIn image upload failed (${put.status})`)
  return j.value.image as string
}

export async function createExternalEvent(opts: {
  token: string; organizer: string; name: string; description?: string
  startsAt: number; endsAt: number; url: string; privacyPolicyUrl: string
  /** Optional cover image bytes; if LinkedIn will not take it the event is still created without it. */
  image?: Buffer
}): Promise<{ eventId: string; postUrn: string; imageApplied?: boolean }> {
  let logo: string | undefined
  if (opts.image) { try { logo = await uploadLinkedInImage(opts.token, opts.organizer, opts.image) } catch { /* create without the image */ } }
  const create = (withLogo: boolean) => fetch('https://api.linkedin.com/rest/events', {
    method: 'POST',
    headers: { ...restHeaders(opts.token), 'X-RestLi-Method': 'create' },
    body: JSON.stringify({
      ...(withLogo && logo ? { logo } : {}),
      name: { localized: { en_US: opts.name } },
      ...(opts.description ? { description: { localized: { en_US: opts.description } } } : {}),
      type: { online: { format: { external: { endsAt: opts.endsAt, url: opts.url } } } },
      organizer: opts.organizer,
      leadGenFormSpec: { privacyPolicyUrl: opts.privacyPolicyUrl },
      startsAt: opts.startsAt,
    }),
  })
  let res = await create(true)
  let imageApplied = !!logo
  // If LinkedIn will not accept the image on an event, the event is still created, just without it.
  if (!res.ok && logo) { res = await create(false); imageApplied = false }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.message || `LinkedIn rejected the event (${res.status})`)
  const eventId = String(body.id || res.headers.get('x-restli-id') || '')
  if (!eventId) throw new Error('LinkedIn created the event but returned no id.')

  // An event only becomes visible, fetchable and editable once it is posted.
  const post = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: restHeaders(opts.token),
    body: JSON.stringify({
      author: opts.organizer,
      commentary: opts.name,
      visibility: 'PUBLIC',
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
      content: { reference: { id: `urn:li:event:${eventId}` } },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    }),
  })
  if (!post.ok) {
    const pb = await post.json().catch(() => ({}))
    throw new Error(`Event ${eventId} was created but could not be posted: ${pb.message || post.status}`)
  }
  return { eventId, postUrn: post.headers.get('x-restli-id') || '', imageApplied }
}

/** Reshares an existing post (LinkedIn's "repost with your thoughts"): the original shows inside, `commentary` is the short text on top. */
export async function resharePost(opts: { token: string; author: string; parentUrn: string; commentary: string }): Promise<string> {
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: restHeaders(opts.token),
    body: JSON.stringify({
      author: opts.author,
      commentary: opts.commentary,
      visibility: 'PUBLIC',
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
      reshareContext: { parent: opts.parentUrn },
    }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `LinkedIn rejected the repost (${res.status})`)
  }
  return res.headers.get('x-restli-id') || ''
}

/** Adds a comment to a post as `actor` (the member or the company page). Returns the comment id when LinkedIn gives one. */
export async function commentOnPost(opts: { token: string; actor: string; postUrn: string; text: string }): Promise<string> {
  const res = await fetch(`https://api.linkedin.com/rest/socialActions/${encodeURIComponent(opts.postUrn)}/comments`, {
    method: 'POST',
    headers: restHeaders(opts.token),
    body: JSON.stringify({ actor: opts.actor, object: opts.postUrn, message: { text: opts.text } }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `LinkedIn rejected the comment (${res.status})`)
  }
  const j = await res.json().catch(() => ({}))
  return String(j.id || j.$URN || res.headers.get('x-restli-id') || '')
}

/** Publishes a PDF as a swipeable document (carousel) post. */
export async function publishDocument(opts: { token: string; author: string; commentary: string; pdf: Buffer; title: string }): Promise<string> {
  const init = await fetch('https://api.linkedin.com/rest/documents?action=initializeUpload', {
    method: 'POST',
    headers: restHeaders(opts.token),
    body: JSON.stringify({ initializeUploadRequest: { owner: opts.author } }),
  })
  const initJson = await init.json().catch(() => ({}))
  if (!init.ok || !initJson.value?.uploadUrl) throw new Error(initJson.message || `LinkedIn document upload init failed (${init.status})`)
  const put = await fetch(initJson.value.uploadUrl, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/octet-stream' },
    body: new Uint8Array(opts.pdf),
  })
  if (!put.ok) throw new Error(`LinkedIn document upload failed (${put.status})`)
  return createPost(opts.token, opts.author, opts.commentary, { media: { id: initJson.value.document, title: opts.title } } as any)
}

/** Deletes one of our posts (any post type, including documents/carousels and event announcements). */
export async function deleteLinkedInPost(token: string, postUrn: string): Promise<void> {
  const res = await fetch(`https://api.linkedin.com/rest/posts/${encodeURIComponent(postUrn)}`, {
    method: 'DELETE',
    headers: { ...restHeaders(token), 'X-RestLi-Method': 'DELETE' },
  })
  if (!res.ok && res.status !== 404) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || `LinkedIn would not delete the post (${res.status})`)
  }
}

/**
 * Uploads an MP4 through the Videos API (multipart: one PUT per upload instruction, then finalize), waits until
 * LinkedIn has processed it, then posts it. Returns the post URN.
 */
export async function publishVideo(opts: { token: string; author: string; commentary: string; video: Buffer; title?: string }): Promise<string> {
  const init = await fetch('https://api.linkedin.com/rest/videos?action=initializeUpload', {
    method: 'POST', headers: restHeaders(opts.token),
    body: JSON.stringify({ initializeUploadRequest: { owner: opts.author, fileSizeBytes: opts.video.length, uploadCaptions: false, uploadThumbnail: false } }),
  })
  const j = await init.json().catch(() => ({}))
  const v = j.value
  if (!init.ok || !v?.video || !Array.isArray(v.uploadInstructions)) throw new Error(j.message || `LinkedIn video upload init failed (${init.status})`)
  const etags: string[] = []
  for (const ins of v.uploadInstructions as { uploadUrl: string; firstByte: number; lastByte: number }[]) {
    const put = await fetch(ins.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(opts.video.subarray(ins.firstByte, ins.lastByte + 1)) })
    if (!put.ok) throw new Error(`LinkedIn video part upload failed (${put.status})`)
    etags.push((put.headers.get('etag') || '').replace(/"/g, ''))
  }
  const fin = await fetch('https://api.linkedin.com/rest/videos?action=finalizeUpload', {
    method: 'POST', headers: restHeaders(opts.token),
    body: JSON.stringify({ finalizeUploadRequest: { video: v.video, uploadToken: v.uploadToken || '', uploadedPartIds: etags } }),
  })
  if (!fin.ok) { const b = await fin.json().catch(() => ({})); throw new Error(b.message || `LinkedIn video finalize failed (${fin.status})`) }
  // Posting before processing finishes can fail; wait up to ~3 minutes.
  for (let i = 0; i < 36; i++) {
    const st = await fetch(`https://api.linkedin.com/rest/videos/${encodeURIComponent(v.video)}`, { headers: restHeaders(opts.token) })
    const s = await st.json().catch(() => ({}))
    if (s.status === 'AVAILABLE') break
    if (s.status === 'PROCESSING_FAILED') throw new Error('LinkedIn could not process the video.')
    await new Promise(r => setTimeout(r, 5000))
  }
  return createPost(opts.token, opts.author, opts.commentary, { media: { id: v.video, title: opts.title } })
}

/**
 * Replies under a comment, as `actor` (the member or the company page). `parent` is the comment answered and `object` the
 * post it is on, both built by `commentRef()` in linkedin-comments.ts from checked numbers, never taken as written.
 * LinkedIn's documentation shows the parent written with the post's activity; a parent written with the post itself is
 * tried once when LinkedIn refuses the first form.
 */
export async function replyToComment(opts: { token: string; actor: string; parents: string[]; object: string; text: string }): Promise<string> {
  let last = ''
  for (const parent of opts.parents) {
    const res = await fetch(`https://api.linkedin.com/rest/socialActions/${encodeURIComponent(parent)}/comments`, {
      method: 'POST',
      headers: restHeaders(opts.token),
      body: JSON.stringify({ actor: opts.actor, object: opts.object, parentComment: parent, message: { text: opts.text } }),
    })
    if (res.ok) {
      const j = await res.json().catch(() => ({}))
      return String(j.commentUrn || j.id || res.headers.get('x-restli-id') || '')
    }
    const body = await res.json().catch(() => ({}))
    last = body.message || `LinkedIn rejected the reply (${res.status})`
    // A refusal for a reason other than the shape of the parent will not change with the other form.
    if (res.status === 401 || res.status === 403 || res.status === 429) break
  }
  throw new Error(last || 'LinkedIn rejected the reply.')
}

/**
 * One read-only call to see whether LinkedIn still accepts a sign-in. Returns the HTTP status: 401 means the sign-in is
 * dead; 200 or 403 (alive, without this read permission) mean it is not. 0 when LinkedIn could not be reached.
 */
export async function probeLinkedIn(target: 'member' | 'organization', token: string, orgUrn?: string): Promise<number> {
  const url = target === 'member'
    ? 'https://api.linkedin.com/v2/userinfo'
    : `https://api.linkedin.com/rest/posts?author=${encodeURIComponent(orgUrn || '')}&q=author&count=1&sortBy=LAST_MODIFIED`
  const headers = target === 'member' ? { Authorization: `Bearer ${token}` } : { ...restHeaders(token), 'X-RestLi-Method': 'FINDER' }
  try { return (await fetch(url, { headers, signal: AbortSignal.timeout(20_000) })).status } catch { return 0 }
}

/** The page's latest posts (needs the page read permission). Returns their URNs, newest first. */
export async function listOrgPosts(token: string, orgUrn: string, count = 10): Promise<string[]> {
  const res = await fetch(`https://api.linkedin.com/rest/posts?author=${encodeURIComponent(orgUrn)}&q=author&count=${count}&sortBy=LAST_MODIFIED`, { headers: { ...restHeaders(token), 'X-RestLi-Method': 'FINDER' } })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.message || `LinkedIn would not list the page's posts (${res.status})`)
  return ((j.elements || []) as any[]).map(e => String(e.id || '')).filter(Boolean)
}

export interface RawComment { commentUrn: string; actor: string; text: string; at: number; object: string; parentComment?: string }

/** The comments on one post or under one comment (needs a read permission). */
export async function listCommentsOn(token: string, urn: string): Promise<RawComment[]> {
  const res = await fetch(`https://api.linkedin.com/rest/socialActions/${encodeURIComponent(urn)}/comments?count=50`, { headers: restHeaders(token) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.message || `LinkedIn would not list the comments (${res.status})`)
  return ((j.elements || []) as any[]).map(e => ({
    commentUrn: String(e.commentUrn || e.$URN || ''), actor: String(e.actor || ''), text: String(e.message?.text || ''),
    at: Number(e.created?.time || 0), object: String(e.object || ''), parentComment: e.parentComment ? String(e.parentComment) : undefined,
  }))
}
