import { readBotJson, writeBotJson } from './store'

/**
 * The controls of the website's assistant, set by a manager on the GennoorCare page (Controls). Each number is kept
 * between bounds, so a slip of the hand can neither switch the limits off nor shut the assistant for everyone.
 */
export interface BotSettings {
  /** Off: the chat says it is resting and gives our email address. No model is called. */
  enabled: boolean
  /** Give a saved answer when the same opening question comes again within a day. */
  cache: boolean
  /** Questions one visitor may ask in a minute, and in a day. */
  perMinute: number
  perDay: number
  /** Questions in one chat. */
  perChat: number
  /** For the whole site, each day (UTC): model tokens, and questions answered by the model. */
  dailyTokens: number
  dailyQuestions: number
  /** Raised by "Clear saved answers": every saved answer gets a new key, so none of the old ones is read again. */
  cacheVersion: number
}

export interface BotSettingsFile extends BotSettings { changes: Array<{ at: string; by: string; what: string }> }

export const DEFAULTS: BotSettings = { enabled: true, cache: true, perMinute: 8, perDay: 40, perChat: 30, dailyTokens: 600_000, dailyQuestions: 400, cacheVersion: 1 }
export const BOUNDS: Record<'perMinute' | 'perDay' | 'perChat' | 'dailyTokens' | 'dailyQuestions', [number, number]> = {
  perMinute: [2, 20], perDay: [5, 200], perChat: [5, 60], dailyTokens: [20_000, 3_000_000], dailyQuestions: [20, 5_000],
}

/** Only known settings, each of the right kind and inside its bounds. Anything else keeps what it was. */
export function cleanSettings(input: unknown, was: BotSettings): BotSettings {
  const i = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const out: BotSettings = { ...was }
  for (const k of ['enabled', 'cache'] as const) if (typeof i[k] === 'boolean') out[k] = i[k] as boolean
  for (const k of Object.keys(BOUNDS) as Array<keyof typeof BOUNDS>) {
    const n = i[k]
    if (typeof n === 'number' && Number.isFinite(n)) out[k] = Math.min(BOUNDS[k][1], Math.max(BOUNDS[k][0], Math.round(n)))
  }
  return out
}

const FILE = 'bot-settings.json'
let memo: { at: number; value: BotSettingsFile } | null = null

export async function getBotSettings(fresh = false): Promise<BotSettingsFile> {
  if (!fresh && memo && Date.now() - memo.at < 60_000) return memo.value
  const saved = await readBotJson<Partial<BotSettingsFile>>(FILE)
  const value: BotSettingsFile = {
    ...cleanSettings(saved, DEFAULTS),
    cacheVersion: Number.isInteger(saved?.cacheVersion) ? saved!.cacheVersion! : DEFAULTS.cacheVersion,
    changes: Array.isArray(saved?.changes) ? saved!.changes! : [],
  }
  memo = { at: Date.now(), value }
  return value
}

const NAMES: Record<keyof BotSettings, string> = {
  enabled: 'Assistant', cache: 'Saved answers', perMinute: 'Questions a minute', perDay: 'Questions a day for one visitor', perChat: 'Questions in one chat',
  dailyTokens: 'Tokens a day', dailyQuestions: 'Questions a day for the site', cacheVersion: 'Saved answers cleared',
}
const say = (v: unknown) => (typeof v === 'boolean' ? (v ? 'on' : 'off') : Number(v).toLocaleString('en-IN'))

export async function saveBotSettings(input: unknown, by: string, clearCache = false): Promise<BotSettingsFile> {
  const was = await getBotSettings(true)
  const next = cleanSettings(input, was)
  if (clearCache) next.cacheVersion = was.cacheVersion + 1
  const changed = (Object.keys(DEFAULTS) as Array<keyof BotSettings>).filter((k) => next[k] !== was[k])
  if (!changed.length) return was
  const what = changed.map((k) => (k === 'cacheVersion' ? NAMES[k] : `${NAMES[k]}: ${say(was[k])} to ${say(next[k])}`)).join('; ')
  const value: BotSettingsFile = { ...was, ...next, changes: [{ at: new Date().toISOString(), by, what }, ...was.changes].slice(0, 50) }
  await writeBotJson(FILE, value)
  memo = { at: Date.now(), value }
  return value
}
