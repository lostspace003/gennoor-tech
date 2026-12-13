/**
 * Every LinkedIn post, from any tool in the admin, follows the same rules as the autopilot (owner, 13 December 2026:
 * "Yes, fix both": the Social studio still wrote bold letters, ▪ bullets, an emoji and 185 words, and old queued posts
 * were written the old way). The rules are `proPostRules` and the check is `postProblems` (src/lib/writing-rules.ts):
 * "I" on the owner's profile, "we" on the company page.
 *
 * - The Social studio writes and revises with these rules, and keeps the text plain (`plain`), never restyled.
 * - Before a post that the autopilot did not check goes out (published now, scheduled, or queued from before), it is
 *   checked; a post that breaks a rule is rewritten under the rules, and held if it still breaks one.
 *
 * Facts for the number check: the owner's fact sheet and record, the draft's topic, and the words already in the
 * draft (what the owner typed is theirs to state). A rewrite may not add a number that is not among them.
 */
import { plainForLinkedIn } from '@/lib/linkedin-format'
import { postProblems, proPostRules } from '@/lib/writing-rules'
import { commentHasLink } from './first-comment'
import { TEXT_MODEL, foundry, getDraft, mutateDraft, recordSpend, textUsd, tokensOf } from './studio'

export type Voice = 'I' | 'we'
export const voiceOf = (t: 'member' | 'organization'): Voice => (t === 'member' ? 'I' : 'we')
const textOf = (j: any): string => j?.output_text || (j?.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('')

/** The owner's fact sheet and recent work, as the autopilot has them; empty when they cannot be read. */
export async function ownerFacts(): Promise<string[]> {
  try {
    const { liveCatalogue } = await import('@/lib/autopilot/catalogue')
    const c = await liveCatalogue()
    return [...c.factSheet, ...(c.recentWork || [])]
  } catch { return [] }
}

/** What breaks the rules in a post as it would go out (plain text). */
export const studioProblems = (text: string, voice: Voice, facts: string[], hasLink: boolean) =>
  postProblems(plainForLinkedIn(text), { voice, facts: facts.join('\n'), hasLink })

/** The Social studio's writer: the autopilot's rules, the voice of where it goes, only the facts given. */
export const studioWriter = (voice: Voice, facts: string[]) => `You write one LinkedIn post for ${voice === 'I' ? 'the owner\'s own profile, as "I"' : 'the Gennoor Tech company page, as "we"'}. Use ONLY the facts below and the reference material the editor gives; never invent a number, a name or an offer.

${proPostRules(voice)}

FACTS (use only these):
${facts.map(f => `- ${f}`).join('\n') || '- (none beyond the reference material)'}

Also write an image prompt for a realistic, text-free photograph of a believable real-world scene (styled per the art direction you are given, no logos, no readable text).
Reply as JSON only: {"text": string, "imagePrompt": string}`

/** Rewrites a post under the rules until it passes, at most `tries` times. Never throws. */
export async function rewriteToRules(text: string, voice: Voice, facts: string[], hasLink: boolean, spendId: string, tries = 2, ask: (instructions: string, input: string) => Promise<string> = defaultAsk(spendId)): Promise<{ text: string; problems: string[] }> {
  let cur = plainForLinkedIn(text)
  let problems = studioProblems(cur, voice, facts, hasLink)
  for (let i = 0; problems.length && i < tries; i++) {
    try {
      const out = await ask(`You rewrite one LinkedIn post so it follows these rules. Keep its subject and its true facts; use no fact or number that is not in the facts or the post.\n\n${proPostRules(voice)}\n\nReturn only the post text.`,
        `FACTS:\n${facts.map(f => `- ${f}`).join('\n')}\n\nTHE POST:\n${cur}\n\nWHAT BREAKS THE RULES:\n${problems.map(p => `- ${p}`).join('\n')}`)
      if (!out.trim()) break
      cur = plainForLinkedIn(out)
      problems = studioProblems(cur, voice, facts, hasLink)
    } catch { break }
  }
  return { text: cur, problems }
}

const defaultAsk = (spendId: string) => async (instructions: string, input: string) => {
  const j = await foundry('/openai/v1/responses', { model: TEXT_MODEL, instructions, input })
  await recordSpend(spendId, 'Rewritten to the writing rules', textUsd(j), tokensOf(j))
  return textOf(j).trim()
}

/**
 * Before a Social studio draft goes out as a new post: checked in the voice of where it goes, rewritten if it breaks a
 * rule, and saved plain when it passes. Returns what still breaks the rules: empty means it may go out.
 */
export async function gateDraft(id: string, voice: Voice): Promise<string[]> {
  const d = await getDraft(id)
  if (!d) return ['The draft was not found.']
  const facts = [...(await ownerFacts()), d.topic, d.text, ...(d.poll ? [d.poll.question, ...d.poll.options] : [])]
  const hasLink = commentHasLink(d)
  const r = await rewriteToRules(d.text, voice, facts, hasLink, id)
  if (r.problems.length) return r.problems
  await mutateDraft(id, x => { x.text = r.text; x.plain = true })
  return []
}

export const HELD = 'Held, not posted: it breaks the writing rules'
