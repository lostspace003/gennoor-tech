import { foundry, recordSpend, textUsd, tokensOf } from '@/lib/social/studio'
import { commentOnPost } from '@/lib/linkedin'
import { cleanDraft } from '@/lib/linkedin-comment-gates'

/**
 * A model's words for a comment of ours, with every link and web address taken out: the only link in a first comment
 * is the one we add after it, from our own sources (docs/SECURITY.md, "Words written by a model").
 */
export const commentWords = (text: string) => cleanDraft(text).replace(/ {2,}/g, ' ').trim()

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

/**
 * A first comment that adds something: a practical next step, a question to practitioners, or one useful detail. Never
 * "Great post". `voice` is set for the autopilot's weekly posts: the founder's comment speaks as "I", the page's as "we",
 * and the reader is a working professional (owner, 13 December 2026).
 */
export async function firstComment(post: string, spendId: string, extra = '', voice?: 'profile' | 'page'): Promise<string> {
  const fallback = voice === 'profile' ? 'The link is below. Tell me which part you would start with.' : voice === 'page' ? 'The link is below. Tell us which part you would start with.' : 'What is the first place your team would try this? Curious how others are approaching it.'
  const who = voice === 'profile'
    ? 'written by its author, the founder, in the first person ("I"), for a working AI or Microsoft professional or a student (never explain an exam code or a product name)'
    : voice === 'page'
      ? 'written by the company page that posted it, as "we", never "I", for a working AI or Microsoft professional or a student (never explain an exam code or a product name)'
      : 'written by its author. Everyday words, any technical word explained; never the first person singular'
  try {
    const asked = await ask(`Write the FIRST COMMENT for this LinkedIn post, ${who}. It must be meaningful on its own: add one concrete extra detail from the post, a practical next step, or a specific question the reader can answer from their own work. Use only what the post says: no new facts, no price, nothing called free. 1-3 sentences, under 280 characters, plain text, no hashtags, no emojis, no "great post"-style filler, no repeating the post. A link is added after it by itself: do not write one. Return the comment only.`, `${extra ? `${extra}\n\n` : ''}${post.slice(0, 2500)}`, spendId, 'First comment')
    const t = voice ? commentWords(asked) : asked
    return t.length >= 25 && t.length <= 600 ? t : fallback
  } catch { return fallback }
}

/** The one line the company page puts on top of its repost of the founder's post: "we", plain, no hashtags or links. */
export async function pageRepostLine(post: string, spendId: string): Promise<string> {
  const fallback = 'From our founder this week. Worth a read if this is on your plan.'
  try {
    const t = await ask('Write the one line the Gennoor Tech company page puts on top of its repost of a post by its founder. One sentence, under 160 characters, as "we" (never "I"), specific to the post, for a working AI or Microsoft professional or a student. Plain text: no hashtags, no emojis, no links, no bold, no hype words, no price, nothing called free, no new facts. Return the line only.', post.slice(0, 2500), spendId, 'Page repost line')
    const line = t.replace(/\s+/g, ' ').replace(/^["“]|["”]$/g, '').trim()
    return line.length >= 20 && line.length <= 200 && !/\b(I|my|me)\b|#|https?:|\bfree\b/.test(line) ? line : fallback
  } catch { return fallback }
}

/** Posts the first comment. Never throws: a failed comment must not cause the post to be retried (and published twice). */
export async function addFirstComment(o: { token: string; actor: string; postUrn: string; post: string; spendId: string; extra?: string; link?: { label: string; url: string }; voice?: 'profile' | 'page' }): Promise<{ text: string; error?: string }> {
  const said = await firstComment(o.post, o.spendId, o.extra, o.voice)
  // The reference link lives in the first comment (the post body stays clean).
  const text = o.link?.url ? `${said}

${o.voice ? '' : '🔗 '}${o.link.label}: ${o.link.url}` : said
  try { await commentOnPost({ token: o.token, actor: o.actor, postUrn: o.postUrn, text }); return { text } } catch (e: any) { return { text, error: String(e?.message || e).slice(0, 200) } }
}
