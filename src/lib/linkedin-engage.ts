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
export async function repostLine(post: string, spendId: string, voice?: 'page'): Promise<string> {
  // The weekly plan: the company page reposts the founder's own post with one line, in its "we" voice.
  if (voice === 'page') {
    const fallback = 'Our founder on this, worth two minutes of your week.'
    try {
      const t = await ask('Write the one line the Gennoor Tech company page puts on top of a repost of its founder\'s LinkedIn post. One sentence, under 160 characters, in the company\'s "we" voice, specific to the post. Plain text: no hashtags, no emoji, no links, no symbols, no hype. Never "I", "my" or "me". State nothing that is not in the post. Return the line only.', post.slice(0, 2500), spendId, 'Repost line')
      return t.length >= 15 && t.length <= 200 && !/https?:|#|\p{Extended_Pictographic}/u.test(t) ? t : fallback
    } catch { return fallback }
  }
  const fallback = 'Sharing this from the Gennoor Tech page. Worth a read if this is on your roadmap.'
  try {
    const t = await ask('Write the short note a founder puts on top of a repost of their company\'s LinkedIn post. 1-2 sentences, under 220 characters, in everyday words a manager who is not technical understands, specific to the post: say why it matters to a business. Never the first person singular ("I", "my", "me"). No hashtags, no emojis, no links, no hype words, no jargon. Return the note only.', post.slice(0, 2500), spendId, 'Repost line')
    return t.length >= 20 && t.length <= 300 ? t : fallback
  } catch { return fallback }
}

/** A first comment that adds something: a practical next step, a question to practitioners, or one useful detail. Never "Great post". */
export async function firstComment(post: string, spendId: string, extra = '', voice?: 'profile' | 'page'): Promise<string> {
  // The weekly plan: the comment carries the link, in the post's own voice, in plain text.
  if (voice) {
    const fallback = voice === 'profile' ? 'The link is below.' : 'Here is the link.'
    try {
      const t = await ask(`Write the FIRST COMMENT for this LinkedIn post, written by its author (${voice === 'profile' ? 'the founder, as "I"' : 'the company page, as "we"'}). One short sentence that leads into the link that follows it (the link is added after your sentence). Plain text, under 160 characters: no hashtags, no emoji, no symbols, no link of your own, nothing that is not in the post. Return the sentence only.`, `${extra ? `${extra}\n\n` : ''}${post.slice(0, 2500)}`, spendId, 'First comment')
      return t.length >= 10 && t.length <= 220 && !/https?:|#|\p{Extended_Pictographic}/u.test(t) ? t : fallback
    } catch { return fallback }
  }
  const fallback = 'What is the first place your team would try this? Curious how others are approaching it.'
  try {
    const t = await ask('Write the FIRST COMMENT for this LinkedIn post, written by its author. It must be meaningful on its own: add one concrete extra detail, a practical next step, or a specific question the reader can answer from their own work. Everyday words, any technical word explained; never the first person singular. 1-3 sentences, under 280 characters, plain text, no hashtags, no emojis, no "great post"-style filler, no repeating the post. Return the comment only.', `${extra ? `${extra}\n\n` : ''}${post.slice(0, 2500)}`, spendId, 'First comment')
    return t.length >= 25 && t.length <= 600 ? t : fallback
  } catch { return fallback }
}

/** Posts the first comment. Never throws: a failed comment must not cause the post to be retried (and published twice). */
export async function addFirstComment(o: { token: string; actor: string; postUrn: string; post: string; spendId: string; extra?: string; link?: { label: string; url: string }; voice?: 'profile' | 'page' }): Promise<{ text: string; error?: string }> {
  const said = await firstComment(o.post, o.spendId, o.extra, o.voice)
  // The reference link lives in the first comment (the post body stays clean). The weekly plan's comments are plain text.
  const text = o.link?.url ? (o.voice ? `${said}\n${o.link.label}: ${o.link.url}` : `${said}

🔗 ${o.link.label}: ${o.link.url}`) : said
  try { await commentOnPost({ token: o.token, actor: o.actor, postUrn: o.postUrn, text }); return { text } } catch (e: any) { return { text, error: String(e?.message || e).slice(0, 200) } }
}
