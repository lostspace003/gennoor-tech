/**
 * The AI Weekend is archived and nothing is called free (owner, 4 December 2026: "That is not selling", "nothing
 * free"). The partnership toolkits were written before that: their pitches offered a "Campus AI Weekend" and
 * "48 free AI Essentials". This rewrites those words into what we do offer: a workshop on the campus (a session for
 * a student club or a faculty, as on /students) and the 48 AI Essentials courses, named without "free".
 * Only these phrases change; everything else in a text is left exactly as it was. Pure, so it can be checked.
 */
const SWAPS: Array<[RegExp, string]> = [
  [/\bzero-cost\s+/gi, ''],
  [/Women-in-AI Weekend/g, 'Women-in-AI Workshop'],
  [/\bAI Weekends\b/g, 'AI Workshops'],
  [/\bAI Weekend\b/g, 'AI Workshop'],
  [/\b48 (?:Free|free|complimentary) /g, '48 '],
]

export function withoutWeekend(text: string): string {
  return SWAPS.reduce((t, [re, to]) => t.replace(re, to), text)
}
