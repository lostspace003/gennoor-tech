import { foundry, recordSpend, textUsd, tokensOf } from '@/lib/social/studio'
import { commentOnPost } from '@/lib/linkedin'

const MODEL = process.env.FOUNDRY_POST_MODEL || process.env.FOUNDRY_WEB_MODEL || 'gpt-5.4'

const textOf = (j: any): string => (j.output_text || (j.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('') || '').trim()

async function ask(instructions: string, input: string, spendId: string, label: string): Promise<string> {
  const j = await foundry('/openai/v1/responses', { model: MODEL, instructions, input })
  await recordSpend(spendId, label, textUsd(j), tokensOf(j))
  return textOf(j)
}

/** The short line the personal profile puts on top of a repost of the company page post: 1-2 sentences, never "I". */
export async function repostLine(post: string, spendId: string): Promise<string> {
  const fallback = 'Sharing this from the Gennoor Tech page. Worth a read if this is on your roadmap.'
  try {
    const t = await ask('Write the short note a founder puts on top of a repost of their company\'s LinkedIn post. 1-2 sentences, under 220 characters, in everyday words a manager who is not technical understands, specific to the post: say why it matters to a business. Never the first person singular ("I", "my", "me"). No hashtags, no emojis, no links, no hype words, no jargon. Return the note only.', post.slice(0, 2500), spendId, 'Repost line')
    return t.length >= 20 && t.length <= 300 ? t : fallback
  } catch { return fallback }
}

/** A first comment that adds something: a practical next step, a question to practitioners, or one useful detail. Never "Great post". */
export async function firstComment(post: string, spendId: string, extra = '', voice: 'I' | 'we' | 'none' = 'none'): Promise<string> {
  const fallback = voice === 'I' ? 'If you try this, tell me how it goes.' : 'What is the first place your team would try this? Curious how others are approaching it.'
  const who = voice === 'I' ? 'Written by the owner in the first person ("I"), for working AI and Microsoft professionals and students: never explain an exam code or a product name.' : voice === 'we' ? 'Written by the company page as "we"; never "I", "my" or "me".' : 'Everyday words, any technical word explained; never the first person singular.'
  try {
    const t = await ask(`Write the FIRST COMMENT for this LinkedIn post, written by its author. It must be meaningful on its own: add one concrete extra detail from the post, a practical next step, or a specific question the reader can answer from their own work. ${who} Never add a fact, number or offer that is not in the post. 1-3 sentences, under 280 characters, plain text, no hashtags, no emojis, no "great post"-style filler, no repeating the post. Return the comment only.`, `${extra ? `${extra}\n\n` : ''}${post.slice(0, 2500)}`, spendId, 'First comment')
    return t.length >= 25 && t.length <= 600 ? t : fallback
  } catch { return fallback }
}

/** Posts the first comment. Never throws: a failed comment must not cause the post to be retried (and published twice). */
export async function addFirstComment(o: { token: string; actor: string; postUrn: string; post: string; spendId: string; extra?: string; link?: { label: string; url: string }; voice?: 'I' | 'we' }): Promise<{ text: string; error?: string }> {
  const said = await firstComment(o.post, o.spendId, o.extra, o.voice)
  // The reference link lives in the first comment (the post body stays clean). The weekly plan's comments are plain too.
  const text = o.link?.url ? `${said}

${o.voice ? '' : '🔗 '}${o.link.label}: ${o.link.url}` : said
  return { text, ...(await commentWithRetry({ token: o.token, actor: o.actor, postUrn: o.postUrn, text })) }
}

/**
 * Posts a comment, trying again twice: LinkedIn often refuses a comment on a post made a moment ago (owner's page,
 * 13 December 2026: "Link in the first comment" and no comment four minutes later). Never throws.
 */
export async function commentWithRetry(o: { token: string; actor: string; postUrn: string; text: string }, waits = [4000, 10000], sleep = (ms: number) => new Promise(r => setTimeout(r, ms))): Promise<{ error?: string }> {
  let error = ''
  for (let i = 0; i <= waits.length; i++) {
    try { await commentOnPost(o); return {} } catch (e: any) { error = String(e?.message || e).slice(0, 200) }
    if (i < waits.length) await sleep(waits[i])
  }
  return { error }
}

/**
 * The one line the company page puts on top of its repost of the owner's profile post (the weekly plan): "we",
 * plain, under 200 characters, no hashtags. Checked by `repostLineProblems`; a line that fails is replaced by a plain one.
 */
export async function pageRepostLine(post: string, spendId: string, check: (l: string) => string[]): Promise<string> {
  const fallback = 'Worth reading from our founder.'
  try {
    const t = (await ask('Write ONE line the Gennoor Tech company page puts on top of its repost of the founder\'s LinkedIn post. Speak as "we" (never "I", "my", "me"). Under 160 characters, one sentence, specific to the post, plain text: no hashtags, no emojis, no links, no bold, no hype. Use no fact, number or offer that is not in the post. Return the line only.', post.slice(0, 2500), spendId, 'Page repost line')).replace(/\s*\n\s*/g, ' ').replace(/^["“]|["”]$/g, '').trim()
    return check(t).length ? fallback : t
  } catch { return fallback }
}
