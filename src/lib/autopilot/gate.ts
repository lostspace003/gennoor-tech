import type { Voice } from './types'
import { PARTNER_LINE } from './offers'

// The rules a post must pass before it goes out, checked in code (owner, 13 December 2026: "everything automated but
// follow the rules", and "every post must pass the rules before it goes out"). The writer and the reviewer are told the
// same rules (OFFER_CRAFT and OFFER_TRUTH in src/lib/writing-rules.ts); this is what holds a post when they miss one.
// A post that still breaks one after every rewrite is held, never published.

export const MAX_WORDS = 180
export const HASHTAGS = { min: 2, max: 3 }
const FIRST_LINE_WORDS = 12

/** Bold or italic letters (Unicode "mathematical" letters), which LinkedIn shows as styled text. */
const STYLED = /[\u{1D400}-\u{1D7FF}]/u
/** Emoji and the decorative marks the old formatter added (diamond, light bulb, arrows, ticks, square bullets). */
const DECOR = /[\p{Extended_Pictographic}◆◇▪▫▸▹►•✓✔✗→⇒➜➤★☆]/u
const MARKDOWN = /\*\*|__|^#{1,6}\s/m
// Any web address: a scheme, "www.", or a dotted name followed by a path ("evil.example/pay"). A bare "gennoor.com" passes.
const LINK = /\bhttps?:\/\/\S*|\bwww\.\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*/i
const FIRST_PERSON = /\bI(?=[\s'’,.;:!?)]|$)|\b(my|me|mine|myself)\b/i
const WE = /\b(we|we're|we’re|we've|we’ve|our|ours|us)\b/i
const BAD_OPENERS = /^(hi|hello|hey|excited|thrilled|delighted|big news|did you know|today i want|in today's world)\b/i
const PARTNER_CLAIMS = /\b(official|authori[sz]ed|endorsed|preferred|premier)\s+(anthropic|claude)\s+partner|\banthropic partner\b|\bclaude partner\b(?! network)/i
const PRICE = /(₹|\bRs\.?\s?|\bINR\b|\bUSD\b|\$|€|£)\s?\d|\d+\s?(rupees|dollars)\b|\b\d+\s?%\s?off\b|\bdiscount\b/i

const hashtagsOf = (t: string) => t.match(/(^|\s)#[A-Za-z][A-Za-z0-9_]+/g)?.map(x => x.trim()) || []
export const wordCount = (t: string) => t.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length

/**
 * What is wrong with a post, in words a writer can act on; empty when it passes. `facts` is everything the writer was
 * given (the fact sheet, the offer, the story): a price or the word "free" passes only when it is in there.
 */
export function checkPost(text: string, o: { voice: Voice; facts: string }): string[] {
  const out: string[] = []
  const t = (text || '').replace(/\r\n?/g, '\n').trim()
  if (!t) return ['The post is empty.']
  const lines = t.split('\n').map(l => l.trim())
  const body = lines.filter(Boolean)
  const first = body[0] || ''
  const last = body[body.length - 1] || ''

  if (STYLED.test(t)) out.push('It uses bold or italic letters. Write plain text only.')
  if (DECOR.test(t)) out.push(`It uses an emoji or a decorative symbol ("${t.match(DECOR)![0]}"). Write plain text only.`)
  if (MARKDOWN.test(t)) out.push('It uses markdown (** or a # heading). Write plain text only.')
  if (LINK.test(t)) out.push(`It has a link in the post ("${t.match(LINK)![0]}"). The link goes in the first comment.`)

  const words = wordCount(t)
  if (words >= MAX_WORDS) out.push(`It is ${words} words. Keep it under ${MAX_WORDS}, hashtags included.`)

  const tags = hashtagsOf(t)
  const lastTags = hashtagsOf(last)
  if (tags.length < HASHTAGS.min || tags.length > HASHTAGS.max) out.push(`It has ${tags.length} hashtags. Use ${HASHTAGS.min} or ${HASHTAGS.max}, on the last line.`)
  else if (lastTags.length !== tags.length || last.replace(/(^|\s)#[A-Za-z][A-Za-z0-9_]+/g, '').trim()) out.push('The hashtags must be alone on the last line, with none inside a sentence.')

  const firstWords = wordCount(first)
  if (/^#/.test(first)) out.push('The first line is a hashtag.')
  else if (firstWords > FIRST_LINE_WORDS) out.push(`The first line is ${firstWords} words ("${first.slice(0, 80)}"). Keep it under ${FIRST_LINE_WORDS + 1}.`)
  if (BAD_OPENERS.test(first)) out.push(`The first line opens with a greeting or a stock phrase ("${first.slice(0, 40)}").`)
  if (/\?\s*$/.test(first)) out.push('The first line is a question. Open with a claim, a result or a scene.')

  const prose = body.filter(l => !/^#/.test(l)).join('\n')
  if (o.voice === 'profile' && !FIRST_PERSON.test(prose)) out.push('The founder\'s own post must speak as "I".')
  if (o.voice === 'page' && FIRST_PERSON.test(prose)) out.push(`The company page speaks as "we", never "${prose.match(FIRST_PERSON)![0]}".`)
  if (o.voice === 'page' && !WE.test(prose)) out.push('The company page post must speak as "we".')

  if (/claude partner network/i.test(t) && !t.includes(PARTNER_LINE.replace(/\.$/, ''))) out.push(`The partner line must be word for word: "${PARTNER_LINE}"`)
  if (PARTNER_CLAIMS.test(t)) out.push(`It claims more than the partner line ("${t.match(PARTNER_CLAIMS)![0]}"). Use only: "${PARTNER_LINE}"`)

  const facts = o.facts.toLowerCase()
  if (/\bfree\b/i.test(t) && !/\bfree\b/.test(facts)) out.push('It calls something free, and the offer does not say so.')
  const price = t.match(PRICE)
  if (price && !facts.includes(price[0].toLowerCase().trim())) out.push(`It states a price or a discount ("${price[0]}") that is not in the offer.`)
  return out
}
