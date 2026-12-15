/**
 * A picture post from a fresh idea: this week's real news, linked to one of our courses, told as the owner's own
 * story, and never like a recent post (owner, 15 December 2026: "Fresh idea fresh design will be created rather then
 * repetitive?", and "see the real world scenario and then link it to our thing").
 *
 * The route, every step checked in code, not on the model's word:
 *   1. the news of the last 14 days is searched, and only a known publisher's own page is used (`usableNews`);
 *   2. the writer is shown the recent posts (their first lines, formats and looks) and must pick another format,
 *      another kind of opening and an idea none of them had;
 *   3. the post must pass every writing rule, open unlike any recent post (`tooClose`), use a format and a look the
 *      last post did not, and its first comment must link only to gennoor.com. A draft that fails is rewritten once
 *      with what was wrong;
 *   4. the picture is drawn in the next look and read back word by word; the reviewer also compares it with the last
 *      pictures and refuses a near copy (`makePicture`).
 * Every model call's cost is written with `spend`.
 */
import { postProblems, proPostRules } from '@/lib/writing-rules'
import { plainForLinkedIn } from '@/lib/linkedin-format'
import { cleanFirstComment } from './first-comment'
import { LOOKS, makePicture, quotedWords, type Look, type PictureResult, type PictureStyle, type SpendFn } from './infographic'
import { tooClose, usableNews, type NewsItem } from './plan'
import { TEXT_MODEL, foundry, textUsd, tokensOf } from './studio'

/** The picture formats a post may take. The writer picks one the recent posts did not use. */
export const FORMATS = [
  'comparison table', 'checklist one-pager', 'mind map', 'timeline', 'levels staircase', 'myth versus fact',
  'before and after', 'decision flowchart', 'cheat sheet of terms', 'map of services', 'mistakes one-pager', 'numbered steps',
] as const
/** The kinds of opening line. Two posts in a row never open the same way. */
export const HOOKS = ['a number from the facts', 'a small scene from teaching', 'a plain contrarian claim', 'a confession of a mistake', 'the news itself, in one line'] as const

export interface RecentPost { text: string; format?: string; hook?: string; look?: Look }
export interface Course { title: string; url: string }
export interface FreshPost {
  idea: string; format: string; hook: string; style: PictureStyle; look: Look
  text: string; firstComment: string; picture: string; news: NewsItem
}
export interface FreshResult { post: FreshPost | null; problems: string[]; rounds: number; usd: number; seconds: number; picture?: PictureResult; log: string[] }

const textOf = (j: any): string => j?.output_text || (j?.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('')
const jsonOf = (s: string): any => { const m = String(s).match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : {} } catch { return {} } }
const firstLine = (t: string) => t.trim().split('\n')[0]

/** The next look for a picture of this style: never the look of the post before. */
export function nextLook(style: PictureStyle, recent: RecentPost[]): Look {
  const used = recent.map(r => r.look).filter(Boolean) as Look[]
  const list = LOOKS[style]
  // The look used longest ago (or never) comes next.
  return [...list].sort((a, b) => (used.includes(a) ? used.length - used.indexOf(a) : 0) - (used.includes(b) ? used.length - used.indexOf(b) : 0))[0]
}

/** What is wrong with a drafted fresh post, in words the writer can act on. Empty means it may go on to its picture. */
/** Exam codes named in a text, like AI-103 or AB-620. */
export const examCodes = (t: string): string[] => [...new Set((String(t).match(/\b[A-Z]{2,4}-\d{3}\b/g) || []))]

export function freshProblems(p: Partial<FreshPost> & { newsIndex?: number }, o: { facts: string; recent: RecentPost[]; courses: Course[]; newsCount: number; news?: NewsItem[] }): string[] {
  const out: string[] = []
  const text = String(p.text || '')
  out.push(...postProblems(text, { voice: 'I', facts: o.facts, hasLink: true }))
  const last = o.recent[0]
  if (!FORMATS.includes(p.format as any)) out.push(`The format must be one of: ${FORMATS.join(', ')}.`)
  else if (last?.format && p.format === last.format) out.push(`The last post was a ${last.format}. Pick another format.`)
  if (!HOOKS.includes(p.hook as any)) out.push(`"hook" must name the kind of opening, one of: ${HOOKS.join('; ')}.`)
  else if (last?.hook && p.hook === last.hook) out.push(`The last post opened with ${last.hook}. Open another way.`)
  if (!Number.isInteger(p.newsIndex) || (p.newsIndex as number) < 1 || (p.newsIndex as number) > o.newsCount) out.push(`"newsIndex" must be the number of the news item the post starts from, 1 to ${o.newsCount}.`)
  const near = o.recent.find(r => tooClose(firstLine(text), firstLine(r.text)))
  if (near) out.push(`The first line reads like a recent post ("${firstLine(near.text).slice(0, 80)}"). Write a new one.`)
  const fc = cleanFirstComment(p.firstComment)
  if (fc.error || !fc.text) out.push('The first comment is missing.')
  const links = fc.text.match(/https?:\/\/\S+/g) || []
  const ours = new Set(o.courses.map(c => c.url))
  if (!links.length) out.push('The first comment must link to the course that covers this.')
  if (fc.text.replace(/https?:\/\/\S+/g, ' ').trim().split(/\s+/).filter(Boolean).length < 6) out.push('The first comment needs a sentence or two that says what the course gives, beside the link.')
  for (const l of links) {
    let ok = false
    try { const u = new URL(l.replace(/[).,]+$/, '')); ok = u.protocol === 'https:' && (u.hostname === 'gennoor.com' || u.hostname === 'www.gennoor.com') && ours.has(`https://gennoor.com${u.pathname}`) } catch { ok = false }
    if (!ok) out.push(`The first comment links to ${l.slice(0, 80)}. Link only to one of our course pages as given.`)
  }
  if (/\bfree\b/i.test(fc.text)) out.push('The first comment says "free". Say "complimentary".')
  // The course linked must teach what the post names (owner, 15 December 2026: the weak spots must not come back).
  const linked = o.courses.find(c => links.some(l => { try { return c.url === `https://gennoor.com${new URL(l.replace(/[).,]+$/, '')).pathname}` } catch { return false } }))
  const covers = (c: Course, code: string) => `${c.title} ${c.url}`.toLowerCase().includes(code.toLowerCase())
  const taught = examCodes(text).filter(code => o.courses.some(c => covers(c, code)))
  if (linked && taught.length && !taught.some(code => covers(linked, code))) out.push(`The post names ${taught.join(' and ')} but the first comment links "${linked.title}". Link the course for one of them, or leave the exam out of the post.`)
  // A feature the news calls a preview is called a preview in the post.
  const item = o.news && Number.isInteger(p.newsIndex) ? o.news[(p.newsIndex as number) - 1] : undefined
  if (item && /\bpreview\b/i.test(`${item.title} ${item.what}`) && !/\bpreview\b/i.test(text)) out.push('The news says some of this is in preview. Say "in preview" in the post for those features.')
  const words = quotedWords(String(p.picture || ''))
  const twice = words.filter((w, i) => words.findIndex(x => x.toLowerCase() === w.toLowerCase()) !== i)
  if (twice.length) out.push(`The picture brief gives "${twice[0]}" more than once. Every word in the picture appears once.`)
  if (quotedWords(String(p.picture || '')).length < 4) out.push('The picture brief must give every word of the picture in double quotes, at least 4.')
  if (String(p.picture || '').length > 2500) out.push('The picture brief is too long. Keep it under 2,500 characters.')
  return out
}

const WRITER = (rules: string) => `${rules}

You plan and write one LinkedIn post for the owner's own profile, with one picture (an infographic) and the first comment.
The post starts from one real news item of this week, given to you, and links it to the course of ours that helps with it.
It is told as the owner, in "I", from his own work as a trainer, using only the facts given. Teach one thing a reader can save.

Freshness is the point. You are shown the recent posts with their format, kind of opening and look. Pick:
- an idea none of them had,
- a format from this list that the last post did not use: ${FORMATS.join('; ')},
- a kind of opening from this list that the last post did not use: ${HOOKS.join('; ')},
- a first line that shares no phrase with any recent first line.

The picture brief describes one portrait infographic: its layout for the chosen format, its sections, and EVERY word
the picture carries, each in double quotes, short (a title of at most 8 words, labels of at most 6 words, at most
40 words in all). No logos, website, people or photographs. Do not choose colours: the look is chosen for you.
The first line is about the chosen news item's own subject: a number from the facts may open the post only when that number is about this subject.
Name an exam code (like AI-103) only if the first comment links that exam's own course; otherwise leave exam codes out.
If the news says a feature is in preview, call it a preview in the post.
In the picture, every word appears once: no label repeated in several boxes.
The first comment is one or two plain sentences that say what the course gives the reader, then the course page's address, exactly as given.
"hook" is the kind of opening you chose, written exactly as in its list. "newsIndex" is the number of the news item the post starts from.
Reply as JSON only: {"idea": string, "newsIndex": number, "format": string, "hook": string, "style": "clean" or "notebook", "text": string, "firstComment": string, "picture": string}`

const FIT = `You review one LinkedIn post before it is drawn. You are given the post, the news item it starts from and the course its first comment links.
Answer two questions strictly:
- openingFits: does the first line speak about the news item's own subject, so a reader knows at once what the post is about? A number or a story from the author's record that is not about this subject is false.
- courseFits: does the linked course teach the thing the post is about, so a reader who clicks finds it?
Reply as JSON only: {"openingFits": boolean, "openingWhy": string, "courseFits": boolean, "courseWhy": string}`

/** The reviewer's two judgements that code cannot make: the opening is about the subject, the course fits it. */
async function fitProblems(draft: any, item: NewsItem | undefined, courses: Course[], call: (label: string, body: Record<string, unknown>) => Promise<any>): Promise<string[]> {
  if (!item) return []
  const fc = cleanFirstComment(draft.firstComment).text
  const course = courses.find(c => fc.includes(c.url))
  const r = await call('Fresh post: reviewed', {
    reasoning: { effort: 'low' }, instructions: FIT,
    input: `NEWS: ${item.date}, ${item.source}: ${item.title}. ${item.what}\n\nCOURSE LINKED: ${course ? course.title : 'none'}\n\nPOST:\n${draft.text}`,
  })
  const out: string[] = []
  if (r.openingFits !== true) out.push(`The first line is not about the news item's subject (${String(r.openingWhy || 'reviewer').slice(0, 160)}). Open on the subject itself.`)
  if (r.courseFits !== true) out.push(`The linked course does not fit the post (${String(r.courseWhy || 'reviewer').slice(0, 160)}). Link the course that teaches this.`)
  return out
}

/** Writes, checks and draws one fresh post. */
export async function writeFreshPost(spendId: string, o: {
  facts: string[]; courses: Course[]; recent: RecentPost[]; recentPictures?: Buffer[]; topics: string; today: string; spend: SpendFn; maxRounds?: number
}): Promise<FreshResult> {
  const t0 = Date.now(), log: string[] = []
  let usd = 0
  const call = async (label: string, body: Record<string, unknown>) => {
    const j = await foundry('/openai/v1/responses', { model: TEXT_MODEL, ...body })
    const cost = textUsd(j); usd += cost
    await o.spend(spendId, label, cost, tokensOf(j))
    return jsonOf(textOf(j))
  }
  // 1. This week's news, from the publishers' own pages.
  const found = await call('Fresh post: news search', {
    tools: [{ type: 'web_search' }], reasoning: { effort: 'low' },
    instructions: 'You find current news for a LinkedIn post. Use web search. Only items from the publisher\'s own site (Microsoft, Azure, GitHub, Anthropic, OpenAI), published in the 14 days before the date given. Give the date the page itself shows. Reply as JSON only: {"items": [{"title": string, "date": "YYYY-MM-DD", "what": string (one plain sentence of what happened; say "in preview" for each feature the page calls a preview), "source": string (publisher), "url": string (the page)}]} with 3 to 6 items, newest first.',
    input: `Today is ${o.today}. Find this week's news about: ${o.topics}.`,
  })
  const news = usableNews(found.items, new Date(`${o.today}T12:00:00Z`))
  log.push(`news: ${news.length} usable item(s)${news.length ? `: ${news.map(n => `${n.date} ${n.title}`).join(' | ')}` : ''}`)
  if (!news.length) return { post: null, problems: ['No news from a known publisher in the last 14 days.'], rounds: 0, usd, seconds: (Date.now() - t0) / 1000, log }

  // 2 and 3. Write, check in code, rewrite once with what was wrong.
  const facts = o.facts.join('\n')
  const input = [
    `THE FACTS (the only facts and numbers you may use):\n${o.facts.map(f => `- ${f}`).join('\n')}`,
    `THIS WEEK'S NEWS (pick one):\n${news.map((n, i) => `${i + 1}. ${n.date}, ${n.source}: ${n.title}. ${n.what}`).join('\n')}`,
    `OUR COURSE PAGES (link exactly one in the first comment):\n${o.courses.map(c => `- ${c.title}: ${c.url}`).join('\n')}`,
    `THE RECENT POSTS, newest first:\n${o.recent.slice(0, 12).map(r => `- [${r.format || 'unknown format'}; opening: ${r.hook || 'unknown'}; look: ${r.look || 'unknown'}] ${firstLine(r.text)}`).join('\n') || '- none'}`,
  ].join('\n\n')
  let draft: any = {}, problems: string[] = [], rounds = 0
  for (rounds = 1; rounds <= (o.maxRounds ?? 3); rounds++) {
    draft = await call(`Fresh post: written (round ${rounds})`, {
      reasoning: { effort: 'medium' }, instructions: WRITER(proPostRules('I')),
      input: rounds === 1 ? input : `${input}\n\nYOUR LAST DRAFT:\n${JSON.stringify(draft)}\n\nWHAT IS WRONG WITH IT (fix every point):\n${problems.map(p => `- ${p}`).join('\n')}`,
    })
    draft.text = plainForLinkedIn(String(draft.text || ''))
    draft.newsIndex = Number(draft.newsIndex)
    problems = freshProblems(draft, { facts: `${facts}\n${news.map(n => `${n.date} ${n.title}. ${n.what}`).join('\n')}`, recent: o.recent, courses: o.courses, newsCount: news.length, news })
    if (!problems.length) problems = await fitProblems(draft, news[draft.newsIndex - 1], o.courses, call)
    log.push(`round ${rounds}: ${problems.length ? problems.join(' / ') : 'every check passed'}`)
    if (!problems.length) break
  }
  if (problems.length) return { post: null, problems, rounds: rounds - 1, usd, seconds: (Date.now() - t0) / 1000, log }

  // 4. The picture, in the next look, compared with the last pictures.
  const style: PictureStyle = draft.style === 'notebook' ? 'notebook' : 'clean'
  const look = nextLook(style, o.recent)
  const item = news[Number(draft.newsIndex) - 1]
  const pic = await makePicture(spendId, String(draft.picture), style, look, o.recentPictures || [], { spend: o.spend })
  usd += pic.usd
  log.push(`picture: ${pic.pictures} drawn, ${pic.note}`)
  const post: FreshPost = { idea: String(draft.idea || ''), format: draft.format, hook: String(draft.hook || ''), style, look, text: draft.text, firstComment: cleanFirstComment(draft.firstComment).text, picture: String(draft.picture), news: item }
  return { post: pic.png ? post : null, problems: pic.png ? [] : [`picture: ${pic.note}`], rounds: rounds, usd, seconds: (Date.now() - t0) / 1000, picture: pic, log }
}
