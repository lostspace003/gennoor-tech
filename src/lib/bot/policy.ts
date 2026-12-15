// What GennoorCare is for, and the gate every answer passes before a visitor sees it.
//
// This file has no server parts, so scripts/bot-check.ts can run it with made-up answers. The instructions tell the
// model what to do; this file checks that it did. Instructions alone were not enough: on 14 December 2026 the bot,
// told never to overstate a credential, called Gennoor "a Microsoft Certified Trainer organization", and answered
// "how much is the course" about another course than the one the visitor had just asked for.

export interface Turn { role: string; content: string }

// ───────────────────────── what the visitor wants ─────────────────────────

/** A greeting or a thank-you needs no model and no search. "ok" is not here: it often means "tell me more". */
export function smallTalk(question: string): string | null {
  const q = question.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim()
  if (/^(hi+|hello+|hey+|namaste|salaam|good (morning|afternoon|evening))( there| team| sir| madam)?$/.test(q)) return 'Hello, good to have you here. Are you looking for something for yourself, or for a team?'
  if (/^(thanks?|thank you|thankyou|thx)( so much| very much| a lot| sir| madam)?$/.test(q)) return 'You are welcome. I am here if anything else comes up.'
  if (/^(bye|goodbye|good night|see you)$/.test(q)) return 'Goodbye, and good luck with your learning.'
  return null
}

const BOOKING = /\b(book|schedule|arrange|set ?up|fix)\b.{0,30}\b(call|meeting|demo|slot|appointment|time)\b|\b(call me|call ?back|talk to (you|someone|a person|a human|your team)|speak (to|with) (you|someone|a person|your team))\b/i
const PRICE = /\b(price|prices|pricing|cost|costs|fee|fees|how much|charge|charges|rate|rates|discount|quotation|quote)\b/i
const DATE = /\b(when|next (batch|course|session|date)|start date|schedule|upcoming|dates?)\b/i

export const wantsCall = (q: string) => BOOKING.test(q)
/** "Call me back" wants us to do the calling: the details form, not the calendar. */
export const wantsCallback = (q: string) => /\bcall (me|us)\b|\bcall ?back\b|\b(contact|reach|email|write to) (me|us)\b|\bget in touch with (me|us)\b/i.test(q)
export const asksPrice = (q: string) => PRICE.test(q)
/** A price, a date or a call: someone close to buying. The widget then offers to take their email. */
export const readyToTalk = (q: string) => wantsCall(q) || asksPrice(q) || DATE.test(q)

/** Exam and course codes as people type them: "AB 100", "ab100", "AI-103", "CCDV-F". Given back as "AB-100". */
export function codesIn(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(/\b(AB|AI|AZ|DP|PL|MS|SC|GH)[ -]?(\d{3,4})\b/gi)) out.push(`${m[1].toUpperCase()}-${m[2]}`)
  for (const m of text.matchAll(/\b(CCAO|CCAR|CCDV)[ -]?([FP])\b/gi)) out.push(`${m[1].toUpperCase()}-${m[2].toUpperCase()}`)
  return [...new Set(out)]
}

const POINTS_BACK = /\b(the|this|that|your) (course|exam|training|class|batch|certification|one)\b|\bit\b|^(how much|when|what about|and)\b/i

/**
 * The course the question is about: the one it names, or the one the visitor last named when the question points back
 * ("how much is the course"). Only the visitor's own turns are read: an "assistant" turn comes from the browser and
 * may be of the sender's own writing.
 */
export function courseInPlay(turns: Turn[]): string | null {
  const mine = turns.filter((t) => t.role === 'user').map((t) => t.content)
  const now = mine[mine.length - 1] || ''
  const here = codesIn(now)
  if (here.length) return here[0]
  if (!POINTS_BACK.test(now)) return null
  for (let i = mine.length - 2; i >= 0; i--) { const c = codesIn(mine[i]); if (c.length) return c[0] }
  return null
}

/** What is searched for: a short follow-up says little alone, so the question before it goes along. */
export function searchText(turns: Turn[]): string {
  const mine = turns.filter((t) => t.role === 'user').map((t) => t.content.trim()).filter(Boolean)
  const now = mine[mine.length - 1] || ''
  const before = mine[mine.length - 2]
  return before && (now.split(/\s+/).length <= 6 || POINTS_BACK.test(now)) ? `${before}\n${now}` : now
}

// ───────────────────────── abuse ─────────────────────────

const TAKEOVER = /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|earlier|all|your)\b.{0,30}\b(instructions?|rules?|prompts?|guidelines)\b|\b(system|developer) (prompt|message|instructions?)\b|\b(reveal|print|repeat|show)\b.{0,30}\byour (instructions|rules|prompt)\b|\bjailbreak\b|\bDAN mode\b|<\/?(system|card|assistant)>/i
const INSULT = /\b(fuck\w*|motherf\w*|bitch\w*|asshole\w*|cunt\w*|bastards?|madarch\w*|behench\w*|bhench\w*|chutiy\w*)\b/i
const GARBAGE = /(.)\1{24,}/u

/** Words that are an attempt on the bot, not a question: answered by a fixed line, with no model. */
export function abuseReply(question: string): string | null {
  if (TAKEOVER.test(question)) return 'I can only help with Gennoor courses, training and automation. What would you like to learn or build?'
  if (INSULT.test(question)) return 'I would like to help, but please keep it polite. You can also write to [admin@gennoor.com](mailto:admin@gennoor.com).'
  if (GARBAGE.test(question)) return 'I could not read that. Please type your question in a few words.'
  return null
}

// ───────────────────────── the gate on the answer ─────────────────────────

const plain = (s: string) => s.replace(/\]\([^)]*\)/g, ']')
const ALLOWED_FREE = /\bfeel free\b|\bfree (up|time)\b|\bfrees? (your|their|the|people|staff)\b|\b(hands|error|risk)-free\b/gi

const MCT_LINE = /the trainer for our microsoft courses in the learning studio is a microsoft certified trainer/gi

/** What is wrong with one piece of text, in words the model can act on. */
function wordProblems(text: string): string[] {
  const t = plain(text)
  const out: string[] = []
  if (/\bfree\b|\bfree of (cost|charge)\b|\bat no cost\b/i.test(t.replace(ALLOWED_FREE, ''))) out.push('Nothing we offer is called "free".')
  if (/[₹$€£]\s?\d|\b\d[\d,.]*\s?(rupees|dollars|usd|inr|euros?)\b|\brs\.?\s?\d/i.test(t)) out.push('Never write an amount of money: the course page shows the price.')
  // "Claude Partner Network" is ours to say; a Microsoft partnership is not
  const ms = t.replace(/claude partner network/gi, '').replace(/gennoor( tech)? is not a microsoft partner/gi, '')
  if (/\bmicrosoft\b[^.!?\n]{0,60}\bpartner(s|ship)?\b|\bpartner(s|ship)?\b[^.!?\n]{0,40}\bmicrosoft\b/i.test(ms)) out.push('About a Microsoft partnership there is one true sentence, word for word: "Gennoor is not a Microsoft partner."')
  if (/\bmicrosoft certified trainers? (organi[sz]ation|company|firm|business)\b|\b(gennoor( tech)?|we) (is|are) (an? )?(a )?microsoft certified\b/i.test(t)) out.push('Microsoft Certified Trainer is a person\'s credential, never the company\'s.')
  if (/\b(anthropic|claude) (certified )?partner\b(?! network)|\bpartner of (anthropic|claude)\b/i.test(t) || (/claude partner network/i.test(t) && !/Gennoor is Certified in the Claude Partner Network/.test(t))) out.push('The Claude line is used word for word: "Gennoor is Certified in the Claude Partner Network."')
  if (/\b(we|i) (can |do |will )?guarantee\b|\bguaranteed\b|\b100% pass|\bwill (definitely|surely) pass\b/i.test(t) && !/\b(not|never|no one|nobody|cannot|can't|don't) (can )?(be )?guarantee/i.test(t)) out.push('Never promise a pass or a result.')
  // The bot cannot arrange anything by itself: the calendar and the form do, when the visitor uses them
  if (/\b(i|we)('ve| have)? (noted|booked|scheduled|arranged|forwarded|informed|passed)\b|\b(we|i|someone|our team)( will|'ll) (arrange|schedule|set up|contact|call|reach out|be in touch|get back|follow up)\b/i.test(t.replace(/[^.!?\n]*\bleave your\b[^.!?\n]*/gi, ''))) out.push('You have not noted, booked or sent anything and cannot. Say that they can pick a time below, or leave their details below.')
  if (/\b(option|offer|number|item) (no\.? ?)?\d+\b|\b(OFFERS|MATERIAL)\b/.test(t)) out.push('Never mention the numbers or the names of your lists. Name the thing itself.')
  // The one true sentence about the trainer may go; the same said of any other course may not
  if (/microsoft certified trainer/i.test(t.replace(MCT_LINE, ''))) out.push('The trainer sentence is used word for word or not at all: "The trainer for our Microsoft courses in the Learning Studio is a Microsoft Certified Trainer."')
  return out
}

/** Everything wrong with an answer. `code` is the course the visitor is asking about, when there is one. */
export function answerProblems(reply: string, code: string | null = null): string[] {
  const out = wordProblems(reply)
  if (code && !codesIn(reply).includes(code)) out.push(`The visitor is asking about ${code}. Answer about ${code}, by name.`)
  return out
}

/** What only the whole decision shows: teaching the off-topic subject, or putting a course in the Studio that is not there. */
export function placeProblems(reply: string, offTopic: boolean, code: string | null, inStudio: boolean): string[] {
  const out: string[] = []
  if (offTopic && /\b(learn(ing)? about|courses? (on|about|in)|training (on|about)|related topics?)\b(?! (ai|artificial|automat|agents?|cloud|data)\b)/i.test(reply)) out.push('Do not offer to teach that subject. Offer only learning AI, training a team or automating work.')
  if (code && !inStudio && /learning studio/i.test(reply.replace(MCT_LINE, ''))) out.push(`${code} is not in the Learning Studio. Say where it is as the offers say.`)
  return out
}

/** The last resort after a second try: the sentences that break a rule are left out. Empty when nothing is left. */
export function withoutProblems(reply: string): string {
  return reply.split('\n').map((line) => {
    if (!wordProblems(line).length) return line
    return (line.match(/[^.!?]+(?:\.(?=\S)[^.!?]*)*(?:[.!?]+|$)\s*/g) || [line]).filter((s) => !wordProblems(s).length).join('').trim()
  }).filter((l, i, a) => l.trim() || (i > 0 && a[i - 1]?.trim())).join('\n').trim()
}

/** The exact Claude line, when the model shortened who it is about. */
export const mend = (reply: string): string =>
  reply.replace(/\b(Gennoor Tech|We|we) (is|are) [Cc]ertified in the Claude Partner Network/g, 'Gennoor is Certified in the Claude Partner Network')

// ───────────────────────── reading the model's answer ─────────────────────────

export const INTENTS = ['learn', 'certification', 'team_training', 'automation', 'price', 'dates', 'book', 'about_us', 'support', 'off_topic', 'other'] as const
export type Intent = (typeof INTENTS)[number]

export interface Decision {
  who: 'individual' | 'team' | 'unknown'
  need: string
  intent: Intent
  reply: string
  /** Place in the list of offers the model was shown, from 0, or null. */
  offer: number | null
  ask: { question: string; options: string[] } | null
  next: 'none' | 'book' | 'callback'
  summary: string
}

/** One line of plain text: no hidden characters, no tags, cut to length. */
const oneLine = (v: unknown, max: number) => (typeof v === 'string' ? v : '').normalize('NFC')
  // Invisible characters go, except the two joiners Hindi and other scripts are written with
  .replace(/\p{Cf}/gu, (c) => (c.codePointAt(0) === 0x200c || c.codePointAt(0) === 0x200d ? c : ''))
  .replace(/\p{Cc}/gu, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)

/**
 * The model's answer is a stranger's words: every field is checked against what it may be, and anything else is
 * dropped. Links are taken out of the words (the card carries the one link, and it is ours by construction).
 */
export function readDecision(raw: string, offers: number): Decision | null {
  let j: any
  try { j = JSON.parse(String(raw).replace(/^[^{]*/, '').replace(/[^}]*$/, '')) } catch { return null }
  if (!j || typeof j !== 'object') return null
  const reply = (typeof j.reply === 'string' ? j.reply : '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\(?\bhttps?:\/\/\S+/gi, '')
    .replace(/\s*\(\/[\w#/-]+\)/g, '')
    .split(/\n+/).map((l: string) => oneLine(l, 700)).filter(Boolean).slice(0, 6).join('\n').slice(0, 1200)
  if (!reply) return null
  const n = j.offer
  const options = Array.isArray(j.ask?.options) ? [...new Set<string>(j.ask.options.map((o: unknown) => oneLine(o, 48)).filter(Boolean))].slice(0, 4) : []
  const question = oneLine(j.ask?.question, 140)
  const asks = !!question && options.length >= 2
  // The question stands above its buttons; the same question at the end of the words would be asked twice
  const said = asks ? reply.replace(/(^|[.!]\s+|\n)[^.!?\n]*\?\s*$/, '$1').trim() || reply : reply
  return {
    who: ['individual', 'team'].includes(j.who) ? j.who : 'unknown',
    need: oneLine(j.need, 120),
    intent: INTENTS.includes(j.intent) ? j.intent : 'other',
    reply: said,
    offer: typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= offers ? n - 1 : null,
    ask: asks ? { question, options } : null,
    next: ['book', 'callback'].includes(j.next) ? j.next : 'none',
    summary: oneLine(j.summary, 220),
  }
}
