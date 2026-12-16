/**
 * The fixed rule for obscene and abusive comments (owner, 16 December 2026: "there should be a rule, not an AI model").
 * One list of words for YouTube and for our own site. No model is asked, so the same words always get the same answer.
 *
 * - 'block': sexual filth, slurs, abuse aimed at a person, threats. The comment goes and its writer may not write again.
 * - 'remove': a swear word and nothing worse. The comment goes; a second one blocks the writer (`verdictFor`).
 *
 * Criticism is never touched ("worst course", "waste of money", "this is stupid"). A removal on YouTube cannot be undone,
 * so a word that is also a name, a place or a technical term stays out of the lists ("Lund", "Lauda", "kill the process",
 * "detect porn with Content Safety", "FK"). Pure: no imports, nothing read, nothing saved.
 */
export type RuleLevel = 'remove' | 'block'
export interface RuleHit { level: RuleLevel; reason: string }

const HIDDEN = /[­​-‏‪-‮⁠-⁤﻿]/g
const LEET: Record<string, string> = { '@': 'a', $: 's', '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's' }

/** Undoes the usual disguises: hidden characters, odd letters, f.u.c.k, f u c k, sh1t, fuuuuck. */
export function plainWords(text: unknown): string {
  return String(text ?? '').slice(0, 20_000).replace(HIDDEN, '').normalize('NFKC').normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC').toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/(?<![\p{L}\p{N}])(?:\p{L}[\s.*_-]{1,3}){2,}\p{L}(?![\p{L}\p{N}])/gu, m => m.replace(/[\s.*_-]/g, ''))
    .replace(/[a-z0-9@$]+/g, w => (/[a-z]/.test(w) ? w.replace(/[@$01345]/g, c => LEET[c]) : w))
    .replace(/([a-z])\1{2,}/g, '$1')
    .replace(/[ \t\r\n]+/g, ' ')
}

const PEOPLE = '(?:muslims|hindus|jews|christians|sikhs|dalits|blacks|whites|indians|pakistanis|bangladeshis|gays|women)'
const BLOCK: [RegExp, string][] = [
  [/\bmother ?f+u+c*k\w*/, 'abuse'],
  [/\bf+u+c*k+(?:ing)? ?(?:you|u|ya|off|your|ur|yourself)\b/, 'abuse'],
  [/\b(?:you|u|ur|your|you're|son of a|fucking) (?:are )?(?:a |an )?(?:\w+ )?(?:bitch|whore|slut|cunt)s?\b/, 'abuse'],
  [/\b(?:cunts?|cocksuckers?|whores?|sluts?)\b/, 'abuse'],
  [/\b(?:suck|lick) (?:my|on my|this) (?:dick|cock|balls|ass|pussy)\b/, 'sexual words'],
  [/\b(?:my|your|ur|her|big|huge|hard) (?:dick|cock|pussy|boobs|tits|penis|vagina)\b/, 'sexual words'],
  [/\b(?:blow ?jobs?|hand ?jobs?|jerk(?:ing)? off|cum ?shots?|dildos?|horny|gang ?bang)\b/, 'sexual words'],
  [/\b(?:send|show)(?: me)?(?: your| ur)? nudes?\b|\bnude (?:pics?|photos?|videos?)\b|\bporn ?hub\b|\b(?:watch|free|hot) porn\b|\bporn videos?\b|\bxxx videos?\b|\bsex (?:chat|videos?|with me|service)\b|\bhave sex with (?:me|you|her)\b/, 'sexual words'],
  [/\b(?:nigg(?:er|a)s?|fagg?ots?|kikes?)\b/, 'a slur'],
  [/\bi(?:'ll| will| am going to|'m going to|'m gonna| wanna| want to) (?:kill|rape|murder|stab|shoot) (?:you|u|your family|her|him|them)\b/, 'a threat'],
  [/\b(?:go )?(?:kill|hang) (?:yourself|urself)\b|\bkys\b/, 'a threat'],
  [new RegExp(`\\b(?:death to|kill|gas) (?:all )?(?:the )?${PEOPLE}\\b`), 'hate'],
  // Hindi and Urdu abuse, in both scripts
  [/\bma+da+r ?cho+d\w*|\bb(?:ahan|ehen|ehan|hen|ehn|en) ?cho+d\w*/, 'abuse'],
  [/\bchu+t(?:i+y|y)(?:a|e|o|on|apa)\b|\bga+ndu\b|\bbhos(?:a?di|da)\w*|\bla[vw]de\b|\brandi (?:ke|ki|ka)\b|\bteri (?:ma+|behen|bahan) (?:ki|ka|ko) (?:chu+t|cho+d)\w*/, 'abuse'],
  [/मादरचोद|मादर चोद|बहनचोद|बहन चोद|भेनचोद|भैंचोद|चूतिय|गांडू|भोसड़ी|भोसडी/, 'abuse'],
]
const REMOVE: RegExp[] = [
  /\bf+u+c*k+(?:s|ed|er|ers|in|ing|up)?\b|\bfck(?:ing|ed|er)?\b|\bfcuk\w*|(?<![a-z0-9])f[*@#]{1,3}c?k(?:s|ed|er|ing)?\b/,
  /\b(?:bull ?)?shit(?:s|ty|head)?\b|(?<![a-z0-9])sh[*@#]t\b/,
  /\b(?:bitch(?:es|y)?|ass ?holes?|bastards?|dick ?heads?|wankers?|haramzad\w*|retard(?:s|ed)?)\b/,
]

/** What the rule says about these words, or null when nothing is wrong with them. */
export function commentRule(text: unknown): RuleHit | null {
  // As typed too: undoing a disguise must never hide a word written plainly
  const forms = [plainWords(text), String(text ?? '').slice(0, 20_000).normalize('NFC').toLowerCase()]
  for (const [re, what] of BLOCK) if (forms.some(f => re.test(f))) return { level: 'block', reason: `Obscene or abusive: ${what}.` }
  if (REMOVE.some(re => forms.some(f => re.test(f)))) return { level: 'remove', reason: 'A swear word.' }
  return null
}

/** The rule for one person: `before` is how many of their comments it has already taken away. The second one blocks. */
export function verdictFor(text: unknown, before: number): (RuleHit & { block: boolean }) | null {
  const hit = commentRule(text)
  return hit && { ...hit, block: hit.level === 'block' || before >= 1 }
}

export const REFUSED = 'This was not posted: it has words our community does not allow. If it happens again, you will not be able to write here.'
export const BLOCKED = 'You can no longer write in the community, because of words our community does not allow. If you think this is a mistake, write to info@gennoor.com.'
