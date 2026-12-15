import type { BotLogEntry } from './store'
import type { Intent } from './policy'

/**
 * One chat with a visitor, as the server keeps it. The assistant's memory lives here and not in the visitor's
 * browser: until 15 December 2026 the browser sent the earlier answers back, so anyone could write them.
 * This file has no server parts; reading and writing are in ./store.ts.
 */
export interface ChatTurn {
  at: string
  role: 'user' | 'assistant'
  content: string
  intent?: Intent
  /** The card shown with an answer. */
  offer?: { title: string; url: string }
  /** How the answer was made. */
  by?: 'model' | 'saved' | 'fixed'
  /** An attempt on the bot, a limit that was reached, or a question that is not for us. */
  flag?: 'abuse' | 'limit' | 'off_topic'
}

export interface Chat {
  id: string
  startedAt: string
  lastAt: string
  name?: string
  who: 'individual' | 'team' | 'unknown'
  need: string
  summary: string
  turns: ChatTurn[]
  tokens: number
  lead?: boolean
  booking?: boolean
  helpful?: boolean
  feedback?: string
}

/** Made by the server: the UTC day, then 24 random characters. The day says where the file is. */
export const isChatId = (id: unknown): id is string => typeof id === 'string' && /^20\d{6}-[0-9a-f]{24}$/.test(id)
export const chatDay = (id: string) => `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}`

export type Outcome = 'lead' | 'booking' | 'offer' | 'answered' | 'off_topic' | 'blocked'

export interface ChatRow {
  id: string
  startedAt: string
  lastAt: string
  name: string
  who: Chat['who']
  summary: string
  outcome: Outcome
  topic: Intent
  questions: number
  turns: ChatTurn[]
  helpful?: boolean
  feedback?: string
  /** Kept before 15 December 2026: only questions and answers, with no summary written at the time. */
  old?: boolean
}

const SYNTHETIC = /^\[(lead captured|feedback)\]$/
const links = (a: string) => [...a.matchAll(/\[([^\]]+)\]\((\/[^)\s]+)\)/g)].map((m) => ({ title: m[1], url: m[2] }))

export function outcomeOf(c: Pick<Chat, 'lead' | 'booking' | 'turns'>): Outcome {
  if (c.lead) return 'lead'
  if (c.booking) return 'booking'
  if (c.turns.some((t) => t.offer)) return 'offer'
  const mine = c.turns.filter((t) => t.role === 'assistant')
  if (mine.length && mine.every((t) => t.flag === 'abuse' || t.flag === 'limit')) return 'blocked'
  if (mine.length && mine.every((t) => t.flag)) return 'off_topic'
  return 'answered'
}

/** The last real subject of a chat: a greeting or a price question says less than the course before it. */
export function topicOf(turns: ChatTurn[]): Intent {
  const all = turns.map((t) => t.intent).filter((i): i is Intent => !!i)
  return [...all].reverse().find((i) => ['certification', 'learn', 'team_training', 'automation'].includes(i)) || all[all.length - 1] || 'other'
}

export function rowOf(c: Chat): ChatRow {
  const first = c.turns.find((t) => t.role === 'user')?.content || ''
  return {
    id: c.id, startedAt: c.startedAt, lastAt: c.lastAt, name: c.name || '', who: c.who, outcome: outcomeOf(c), topic: topicOf(c.turns),
    summary: c.summary || (first ? `Asked: ${first.slice(0, 160)}` : 'No question'), questions: c.turns.filter((t) => t.role === 'user').length,
    turns: c.turns, helpful: c.helpful, feedback: c.feedback,
  }
}

/** The older log held one line for each question. Here the lines of one visitor's day become one chat again. */
export function chatsFromLogs(logs: BotLogEntry[]): ChatRow[] {
  const by = new Map<string, BotLogEntry[]>()
  for (const l of logs) {
    if (isChatId(l.sessionId)) continue
    const key = `${l.sessionId}|${l.at.slice(0, 10)}`
    by.set(key, [...(by.get(key) || []), l])
  }
  return [...by.entries()].map(([key, rows]): ChatRow => {
    rows.sort((a, b) => a.at.localeCompare(b.at))
    const said = rows.filter((r) => !SYNTHETIC.test(r.q))
    const asked = said.map((r) => r.q).filter((q) => q.trim().length > 3)
    const turns: ChatTurn[] = said.flatMap((r): ChatTurn[] => [
      { at: r.at, role: 'user', content: r.q },
      { at: r.at, role: 'assistant', content: r.a.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'), by: r.cached ? 'saved' : 'model', offer: links(r.a)[0] },
    ])
    return {
      id: key, startedAt: rows[0].at, lastAt: rows[rows.length - 1].at, name: '', who: 'unknown', topic: 'other', old: true,
      outcome: outcomeOf({ lead: rows.some((r) => r.leadCaptured), turns }), questions: said.length, turns,
      summary: asked.length ? `Asked: ${asked.slice(0, 3).map((q) => q.slice(0, 90)).join(' · ')}` : 'Said hello and left',
    }
  }).filter((r) => r.questions > 0)
}

/** All chats together, counted. No model is used, so the numbers are exact. */
export function overall(rows: ChatRow[]) {
  const count = <K extends string>(f: (r: ChatRow) => K) => {
    const m: Partial<Record<K, number>> = {}
    for (const r of rows) m[f(r)] = (m[f(r)] || 0) + 1
    return m
  }
  const offers = new Map<string, { title: string; url: string; n: number }>()
  for (const r of rows) {
    const shown = new Map(r.turns.filter((t) => t.offer).map((t) => [t.offer!.url, t.offer!]))
    for (const o of shown.values()) offers.set(o.url, { ...o, n: (offers.get(o.url)?.n || 0) + 1 })
  }
  return {
    chats: rows.length,
    questions: rows.reduce((n, r) => n + r.questions, 0),
    outcome: count((r) => r.outcome),
    topic: count((r) => r.topic),
    who: count((r) => r.who),
    helpful: rows.filter((r) => r.helpful === true).length,
    notHelpful: rows.filter((r) => r.helpful === false).length,
    offers: [...offers.values()].sort((a, b) => b.n - a.n).slice(0, 8),
  }
}
