/**
 * Which Azure models the autopilot uses, set by the owner on the Autopilot page (owner, 15 December 2026: "I want to
 * give option in autopilot to add my api key and project and whatever is required so that the model can be swapped
 * when I want ... without entra id the foundry project endpoint with key").
 *
 * - The address, the three deployment names and the key are kept in `autopilot/models.json`. The key is kept
 *   encrypted (AES-256-GCM, with a key made from the site's own secret) and never goes back to the browser: the page
 *   is told only that a key is saved and its last four characters.
 * - An empty field means "as before": the site's own settings (FOUNDRY_OPENAI_BASE, FOUNDRY_API_KEY and the model
 *   settings, or Entra ID when no key is set).
 * - Used by the Social studio and the autopilot's writing (src/lib/social/studio.ts `foundry`), its pictures and their
 *   check (src/lib/social/infographic.ts), the 30-day plan and fresh posts. The research search (src/lib/crm/foundry.ts,
 *   shared with the CRM) and the agent service keep their own settings.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { BlobServiceClient } from '@azure/storage-blob'
import { foundryAuthHeader, foundryConfigured } from '@/lib/crm/foundry'

const BLOB = 'autopilot/models.json'
const CONTAINER = 'crm-data'

export interface ModelSettings {
  /** The resource's address; only its https origin is kept. */
  endpoint: string
  /** Writes posts and plans. */
  text: string
  /** Reads a picture back word by word (needs vision). */
  review: string
  /** Draws the pictures. */
  image: string
  keyEnc?: string
  keyLast4?: string
  updatedAt?: string
  updatedBy?: string
}
/** What the page may see: never the key. */
export interface ModelView { endpoint: string; text: string; review: string; image: string; hasKey: boolean; keyLast4: string; updatedAt?: string; updatedBy?: string; defaults: { endpoint: string; text: string; review: string; image: string; auth: string } }
export interface ResolvedModels { base: string; text: string; review: string; image: string; header: () => Promise<Record<string, string>>; source: 'page' | 'site'; configured: boolean }

export const DEFAULTS = () => {
  const text = process.env.FOUNDRY_POST_MODEL || process.env.FOUNDRY_WEB_MODEL || 'gpt-5.4'
  return {
    endpoint: process.env.FOUNDRY_OPENAI_BASE || 'https://admin-5924-resource.openai.azure.com',
    text,
    review: process.env.FOUNDRY_REVIEW_MODEL || text,
    image: process.env.FOUNDRY_IMAGE_DEPLOYMENT || 'gpt-image-2',
  }
}

// ---- The gates: what the page sends is a stranger's words until checked ----------------------------------------

const AZURE_HOSTS = ['.openai.azure.com', '.services.ai.azure.com', '.cognitiveservices.azure.com']
const DEPLOYMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

/** An Azure resource's address: https, on one of Azure's own AI hosts, read with new URL(); only the origin is kept. */
export function cleanEndpoint(v: unknown): { value: string; error?: string } {
  const s = String(v ?? '').trim()
  if (!s) return { value: '' }
  let u: URL
  try { u = new URL(s) } catch { return { value: '', error: 'The address is not a web address.' } }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return { value: '', error: 'The address must start with https:// and hold no name, password or port.' }
  const host = u.hostname.toLowerCase()
  if (!AZURE_HOSTS.some(h => host.endsWith(h) && host.length > h.length && /^[a-z0-9-]+$/.test(host.slice(0, -h.length)))) return { value: '', error: 'The address must be an Azure AI resource: …openai.azure.com, …services.ai.azure.com or …cognitiveservices.azure.com.' }
  return { value: `https://${host}` }
}

export function cleanDeployment(v: unknown, label: string): { value: string; error?: string } {
  const s = String(v ?? '').trim()
  if (!s) return { value: '' }
  return DEPLOYMENT.test(s) ? { value: s } : { value: '', error: `${label}: a deployment name has only letters, digits, dot, dash and underscore, up to 64.` }
}

/** An API key: one line of letters and digits, 16 to 200 characters. */
export function cleanKey(v: unknown): { value: string; error?: string } {
  const s = String(v ?? '').trim()
  if (!s) return { value: '' }
  return /^[A-Za-z0-9_\-.=+/]{16,200}$/.test(s) ? { value: s } : { value: '', error: 'The key does not look like an Azure key (one line of letters and digits).' }
}

// ---- The key, kept encrypted -------------------------------------------------------------------------------------

const secret = () => process.env.MODELS_SECRET || process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || ''
const aesKey = (s: string) => createHash('sha256').update(`gennoor-models:${s}`).digest()

export function sealKey(key: string, s = secret()): string {
  if (!s) throw new Error('The site has no secret to keep a key with (NEXTAUTH_SECRET).')
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', aesKey(s), iv)
  const enc = Buffer.concat([c.update(key, 'utf8'), c.final()])
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.')
}

export function openKey(sealed: string, s = secret()): string | null {
  try {
    const [v, iv, tag, enc] = sealed.split('.')
    if (v !== 'v1' || !s) return null
    const d = createDecipheriv('aes-256-gcm', aesKey(s), Buffer.from(iv, 'base64'))
    d.setAuthTag(Buffer.from(tag, 'base64'))
    return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8')
  } catch { return null }
}

// ---- Stored settings -----------------------------------------------------------------------------------------------

function container() {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  return BlobServiceClient.fromConnectionString(conn).getContainerClient(CONTAINER)
}

export async function loadModels(): Promise<ModelSettings> {
  const empty: ModelSettings = { endpoint: '', text: '', review: '', image: '' }
  if (!process.env.AZURE_STORAGE_CONNECTION_STRING) return empty
  try {
    const d = await container().getBlockBlobClient(BLOB).downloadToBuffer()
    const j = JSON.parse(d.toString('utf8'))
    return { ...empty, ...j }
  } catch (e: any) {
    if (e?.statusCode === 404) return empty
    throw e
  }
}

async function saveModels(s: ModelSettings) {
  const c = container()
  await c.createIfNotExists()
  const buf = Buffer.from(JSON.stringify(s))
  await c.getBlockBlobClient(BLOB).upload(buf, buf.length, { blobHTTPHeaders: { blobContentType: 'application/json' } })
  cache = null
}

export function viewOf(s: ModelSettings): ModelView {
  const d = DEFAULTS()
  return {
    endpoint: s.endpoint, text: s.text, review: s.review, image: s.image, hasKey: !!s.keyEnc, keyLast4: s.keyEnc ? (s.keyLast4 || '') : '',
    updatedAt: s.updatedAt, updatedBy: s.updatedBy,
    defaults: { ...d, auth: process.env.FOUNDRY_API_KEY ? 'the site\'s key' : 'Entra ID' },
  }
}

/**
 * Applies what the page sent. `key` is written only when a new one is typed; `clearKey` removes it. Anything not
 * sent stays as it was. Returns the problems, and nothing is saved when there is one.
 */
export async function updateModels(input: Record<string, unknown>, by: string): Promise<{ view?: ModelView; problems: string[] }> {
  const cur = await loadModels()
  const problems: string[] = []
  const next: ModelSettings = { ...cur }
  if ('endpoint' in input) { const r = cleanEndpoint(input.endpoint); if (r.error) problems.push(r.error); else next.endpoint = r.value }
  for (const [k, label] of [['text', 'Writing model'], ['review', 'Picture check model'], ['image', 'Image model']] as const) {
    if (k in input) { const r = cleanDeployment(input[k], label); if (r.error) problems.push(r.error); else next[k] = r.value }
  }
  if (input.clearKey === true) { delete next.keyEnc; delete next.keyLast4 }
  else if (typeof input.key === 'string' && input.key.trim()) {
    const r = cleanKey(input.key)
    if (r.error) problems.push(r.error)
    else { try { next.keyEnc = sealKey(r.value); next.keyLast4 = r.value.slice(-4) } catch (e: any) { problems.push(String(e?.message || e)) } }
  }
  // A key of our own is sent only to an address the owner typed beside it, never to the site's default one.
  if (next.keyEnc && !next.endpoint) problems.push('A key needs its address: type the endpoint it belongs to.')
  if (problems.length) return { problems }
  next.updatedAt = new Date().toISOString()
  next.updatedBy = by.slice(0, 120)
  await saveModels(next)
  return { view: viewOf(next), problems: [] }
}

// ---- What every call uses ----------------------------------------------------------------------------------------

let cache: { at: number; value: ResolvedModels } | null = null

/** The models in use now: the page's choice where given, the site's settings otherwise. Read once a minute at most. */
export async function aiModels(): Promise<ResolvedModels> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value
  const d = DEFAULTS()
  let s: ModelSettings = { endpoint: '', text: '', review: '', image: '' }
  try { s = await loadModels() } catch { /* the site's settings */ }
  const key = s.keyEnc && s.endpoint ? openKey(s.keyEnc) : null
  const value: ResolvedModels = {
    base: s.endpoint || d.endpoint,
    text: s.text || d.text,
    review: s.review || s.text || d.review,
    image: s.image || d.image,
    header: key ? async () => ({ 'api-key': key }) : foundryAuthHeader,
    source: s.endpoint || s.text || s.review || s.image || key ? 'page' : 'site',
    configured: !!key || foundryConfigured(),
  }
  cache = { at: Date.now(), value }
  return value
}

/** A 1 by 1 white PNG: the smallest picture the check model can be shown. */
const DOT = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC'

export interface ModelTest { model: 'text' | 'review' | 'image'; deployment: string; ok: boolean; ms: number; note: string }

/** One tiny call to each model, with the settings in use now. A picture is drawn at the lowest quality. */
export async function testModels(r?: ResolvedModels): Promise<ModelTest[]> {
  const m = r || await aiModels()
  const headers = { ...(await m.header()), 'Content-Type': 'application/json' }
  const run = async (model: ModelTest['model'], deployment: string, go: () => Promise<Response>, ok: (j: any) => boolean): Promise<ModelTest> => {
    const t0 = Date.now()
    try {
      const res = await go()
      const j = await res.json().catch(() => ({}))
      const pass = res.ok && ok(j)
      return { model, deployment, ok: pass, ms: Date.now() - t0, note: pass ? 'answered' : `${res.status}: ${String(j?.error?.message || 'no answer').replace(/\s+/g, ' ').slice(0, 160)}` }
    } catch (e: any) { return { model, deployment, ok: false, ms: Date.now() - t0, note: String(e?.message || e).slice(0, 160) } }
  }
  const responses = (body: unknown) => fetch(`${m.base}/openai/v1/responses`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) })
  return Promise.all([
    run('text', m.text, () => responses({ model: m.text, input: 'Reply with the word OK.', max_output_tokens: 64 }), j => !!j?.output),
    run('review', m.review, () => responses({ model: m.review, max_output_tokens: 64, input: [{ role: 'user', content: [{ type: 'input_text', text: 'What colour is this picture? One word.' }, { type: 'input_image', image_url: `data:image/png;base64,${DOT}` }] }] }), j => !!j?.output),
    run('image', m.image, () => fetch(`${m.base}/openai/deployments/${encodeURIComponent(m.image)}/images/generations?api-version=2025-04-01-preview`, { method: 'POST', headers, body: JSON.stringify({ prompt: 'A plain blue square.', size: '1024x1024', quality: 'low', n: 1 }), signal: AbortSignal.timeout(180_000) }), j => !!j?.data?.[0]?.b64_json),
  ])
}
