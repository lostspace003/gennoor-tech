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

/**
 * The one line the company page puts on top of its repost of the owner's profile post (owner, 13 December 2026: "my
 * profile posts first, and the page reposts with one line"). As "we", plain text, under 160 characters.
 */
export async function pageRepostLine(post: string, spendId: string): Promise<string> {
  const fallback = 'From our founder\'s profile, worth a read.'
  try {
    const t = await ask('Write the ONE line a company page puts on top of its repost of its founder\'s LinkedIn post. As "we", never "I". One sentence, under 160 characters, plain text, specific to the post (what a reader gets from it). No hashtags, no emojis, no links, no hype, no price or offer the post does not give. Return the line only.', post.slice(0, 2500), spendId, 'Page repost line')
    const line = t.replace(/\s+/g, ' ').trim()
    return line.length >= 15 && line.length <= 200 && !/(^|[^A-Za-z])(I|my|me)(?![A-Za-z])/.test(line) ? line : fallback
  } catch { return fallback }
}

/** A first comment that adds something: a practical next step, a question to practitioners, or one useful detail. Never "Great post". */
export async function firstComment(post: string, spendId: string, extra = '', voice: 'company' | 'profile' | 'page' = 'company'): Promise<string> {
  const fallback = voice === 'company' ? 'What is the first place your team would try this? Curious how others are approaching it.' : 'The link is below.'
  const who = voice === 'profile'
    ? 'This is the author\'s own profile: write in the first person ("I") like the post, for AI and Microsoft professionals and students; exam codes and product names need no explaining. Add nothing about the author that the post does not already say, and no price or offer the post does not already give.'
    : voice === 'page'
      ? 'This is the company page: write as "we", never "I", for AI and Microsoft professionals and students; exam codes and product names need no explaining. No price or offer the post does not already give.'
      : 'Everyday words, any technical word explained; never the first person singular.'
  try {
    const t = await ask(`Write the FIRST COMMENT for this LinkedIn post, written by its author. It must be meaningful on its own: add one concrete extra detail, a practical next step, or a specific question the reader can answer from their own work. ${who} 1-3 sentences, under 280 characters, plain text, no hashtags, no emojis, no "great post"-style filler, no repeating the post. Return the comment only.`, `${extra ? `${extra}\n\n` : ''}${post.slice(0, 2500)}`, spendId, 'First comment')
    return t.length >= 25 && t.length <= 600 ? t : fallback
  } catch { return fallback }
}

/** Posts the first comment. Never throws: a failed comment must not cause the post to be retried (and published twice). */
export async function addFirstComment(o: { token: string; actor: string; postUrn: string; post: string; spendId: string; extra?: string; link?: { label: string; url: string }; more?: { label: string; url: string }[]; voice?: 'company' | 'profile' | 'page' }): Promise<{ text: string; error?: string }> {
  const said = await firstComment(o.post, o.spendId, o.extra, o.voice)
  // The reference link lives in the first comment (the post body stays clean). A plain post's comment is plain too.
  const links = [o.link, ...(o.more || [])].filter((l): l is { label: string; url: string } => !!l?.url)
  const mark = o.voice && o.voice !== 'company' ? '' : '🔗 '
  const text = links.length ? `${said}\n\n${links.map(l => `${mark}${l.label}: ${l.url}`).join('\n')}` : said
  try { await commentOnPost({ token: o.token, actor: o.actor, postUrn: o.postUrn, text }); return { text } } catch (e: any) { return { text, error: String(e?.message || e).slice(0, 200) } }
}
