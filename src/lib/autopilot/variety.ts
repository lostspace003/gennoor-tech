import type { Config, HistoryEntry, PlanEntry, Stream, TargetKey, TopicIdea } from './types'
import { toPlain } from '@/lib/linkedin-format'
import { cut } from '@/lib/safe-text'

// Variety rules shared by the LinkedIn and blog autopilots: post formats that rotate, a wider pool of research
// sources than vendor press releases, a repeat check that compares meaning (not just title words), a per-vendor
// weekly cap and a check that a new opening line does not echo a recent one. Pure functions, so they are testable.

export interface Format { key: string; label: string; guide: string }

/** LinkedIn post formats. The research editor tags every idea with one; the planner rotates them. */
export const POST_FORMATS: Format[] = [
  { key: 'news-explained', label: 'Today\'s news, explained', guide: 'The story people are talking about today, for a reader who is not technical. Line 1, the hook, under 14 words: what happened, with the surprise or the stakes in it, so a manager stops scrolling. Line 2: the one fact that makes it matter (a number with its meaning, a date, who is affected). Then what it is, in one or two sentences with every technical word explained. Then two or three short points on what it changes for a business. Then our view in one plain sentence: what we think a team should do. End with one specific question readers can answer from their own work. 110-180 words.' },
  { key: 'walkthrough', label: 'Try-it walkthrough', guide: 'Something the reader can try today with the AI tools they already have at work. Open with the time or the trouble it saves, then 3-5 steps a person who does not write code can follow (use → for each step) and the result to expect.' },
  { key: 'use-case', label: 'Real use case', guide: 'How a real company, named in the source, used AI: the problem they had, what they did in plain words, the result the source reports with what was measured, and the lesson for the reader.' },
  { key: 'workflow', label: 'Copyable workflow', guide: 'A prompt, a checklist or a way of working the reader can copy and use today. Show it, then say when it works and when it does not. Ask readers to save it.' },
  { key: 'builder-buzz', label: 'What people are trying', guide: 'Something people are excited about right now (a new tool, a demo, a study, a new way of working), explained plainly: what it is, why people care, whether a business can use it yet.' },
  { key: 'contrarian', label: 'Contrarian take', guide: 'Challenge a popular claim or common practice, backed by the source. State the common belief, why it is wrong or incomplete, and what to do instead.' },
  { key: 'number', label: 'One number explained', guide: 'Lead with one striking number from the source. Say what was measured, what it means, what it does not mean, and the decision it should change.' },
  { key: 'myth-fact', label: 'Myth vs fact', guide: 'Three or four common myths about one topic, each followed by the fact, all traceable to the sources.' },
  { key: 'news-take', label: 'News, with a take', guide: 'One fresh release or announcement. Say what it is in one plain line, then what it changes for the reader. At most one of these a day.' },
]

/** Long-form blog formats. */
export const BLOG_FORMATS: Format[] = [
  { key: 'how-to', label: 'How-to guide', guide: 'A step-by-step guide to doing one real thing, with prerequisites, numbered steps, pitfalls and how to check it worked.' },
  { key: 'case-study', label: 'Case study breakdown', guide: 'Break down how a real organisation used AI: the starting problem, the architecture or approach, the results the sources report, what transfers to other teams.' },
  { key: 'comparison', label: 'Comparison', guide: 'Compare two to four tools, models or approaches against the criteria an enterprise cares about (cost, control, security, effort), and say when to pick each.' },
  { key: 'deep-dive', label: 'Explainer deep dive', guide: 'Explain how something actually works under the hood, plainly, then what it means for design and operating decisions.' },
  { key: 'contrarian', label: 'Contrarian analysis', guide: 'Take on a popular belief with evidence: the belief, what the evidence says, the better approach.' },
  { key: 'field-guide', label: 'Field guide / checklist', guide: 'A practical reference the reader will bookmark: a checklist, decision tree or readiness assessment for one topic, with the reasoning behind each item.' },
]

export const formatOf = (list: Format[], key?: string) => list.find(f => f.key === key)

/**
 * Content pillars: each slot of the day has one, and each pillar gets its own research search, so the day always has
 * the core business (Microsoft), a real use case, something hands-on and a debate, from different places on the web.
 */
export interface Pillar {
  key: string; label: string; brief: string; formats: string[]
  /** An idea that happened longer ago than this is dropped (see `freshEnough`). */
  maxAgeDays: number
  /** A stream of news may return to a company it covered this week: the cap on one company a week does not apply. */
  news?: boolean
}
export const PILLARS: Pillar[] = [
  // The owner's words (13 November 2026): "The hot news, the cake of the market needs to be found."
  { key: 'top-story', label: 'Today\'s top story', formats: ['news-explained'], maxAgeDays: 3, news: true,
    brief: 'The one or two AI stories most people are talking about in the last 48 hours, on any subject: a major model or product launch (OpenAI, Anthropic, Google, Microsoft, Meta, Mistral, xAI, NVIDIA, Apple, Amazon), a big deal or funding round, a new law or rule, an outage or a security incident, a widely shared study or number. Look at the front pages: Reuters, Bloomberg, The Verge, TechCrunch, the Economic Times, Mint, the vendors\' own newsrooms, the Hacker News front page, and what is trending on LinkedIn and X. The test: would a manager hear about this at lunch today? Take the biggest stories, not the most technical ones, and never an old story dressed as new.' },
  // The owner's words (12 December 2026): "post on the viral news ... with respect to AI and agents and machine
  // learning and different industries and ethics and AI governance ... it should be viral, relevant to the new content".
  // Five news streams and the open stream `ai-news` below take turns on each day's second post (see `NEWS_DAYS`). All are news: a story older than five days is dropped, and the cap of one company a week does not apply.
  { key: 'agents', label: 'AI agents in the news', formats: ['news-explained', 'news-take', 'contrarian'], maxAgeDays: 5, news: true,
    brief: 'This week\'s news about AI agents (programs that carry out a task step by step by themselves): a launch, a big company putting agents to work, an agent that went wrong, a study of what agents really do, a fight over who controls them. Any vendor: OpenAI, Anthropic, Google, Microsoft, Salesforce, ServiceNow, Amazon, start-ups. Look at Reuters, The Verge, TechCrunch, The Information, the Economic Times, Mint, the vendors\' newsrooms and what is trending on LinkedIn and X. The test: would a manager forward this to their team today?' },
  { key: 'ml-research', label: 'Machine learning breakthroughs', formats: ['news-explained', 'number', 'myth-fact'], maxAgeDays: 5, news: true,
    brief: 'This week\'s machine learning news a non-technical manager would find surprising: a new model and what it can now do, a study or a striking number, a record broken, a cost that fell, a claim that turned out wrong. Look at Reuters, MIT Technology Review, Nature news, The Verge, TechCrunch, Hacker News and the labs\' own blogs (OpenAI, Anthropic, Google DeepMind, Meta AI, Mistral). Explain what changed for a business, never the maths.' },
  { key: 'industries', label: 'AI across industries', formats: ['news-explained', 'use-case', 'number'], maxAgeDays: 5, news: true,
    brief: 'This week\'s news of AI changing one industry: banking, insurance, retail, health care, manufacturing, logistics, telecom, energy, education, media, government, law. A named company or regulator doing something new with AI, a deal, a result it reported, a rule for that industry. Spread across India, the Gulf, Europe and the US. Look at Reuters, Bloomberg, the Economic Times, Mint, the FT, Gulf News and industry press. Choose a story a manager in that industry would talk about at lunch.' },
  { key: 'ethics', label: 'AI ethics and trust', formats: ['news-explained', 'contrarian', 'news-take'], maxAgeDays: 5, news: true,
    brief: 'This week\'s news about AI and trust: bias found in a system, a deepfake or scam, a privacy complaint, a copyright case, an AI mistake with real consequences, a company pulling back a feature, a debate about jobs, a public statement by a lab or researcher. Report what happened fairly, give both sides, and say what a business should check in its own use of AI. Never take a side in party politics and never name a private person.' },
  { key: 'governance', label: 'AI rules and governance', formats: ['news-explained', 'news-take', 'number'], maxAgeDays: 5, news: true,
    brief: 'This week\'s news about the rules for AI: the EU AI Act and its deadlines, India\'s rules and advisories (MeitY), the US states and federal agencies, the UK, the Gulf (UAE, Saudi Arabia), standards such as ISO 42001, a regulator\'s fine or warning, a company\'s new AI policy. Say plainly who must do what and by when, and what a business should do this quarter. Look at Reuters, the regulators\' own pages, the Economic Times, Mint, IAPP and law firms\' alerts.' },
  // The owner's words (13 December 2026): "not only this agents, ML, industries, ethics, governance but any newe
  // topics or news on AI that deserves attention". An open stream with no fixed subject (see `NEWS_DAYS`).
  { key: 'ai-news', label: 'New in AI, any subject', formats: ['news-explained', 'news-take', 'number', 'builder-buzz', 'contrarian'], maxAgeDays: 5, news: true,
    brief: 'This week\'s AI news that deserves attention and is NOT mainly about AI agents, machine learning research, one industry, ethics or rules (those have their own posts). Look wide for what is new: a new kind of product or device, chips, data centres and the power they use, open models and open source, robots, AI in science and medicine, AI for consumers, AI and jobs or skills, AI in schools, a security incident, a new word everyone is suddenly using, a surprising deal, a sharp change in prices, a country\'s big AI plan. Any company, any region. Look at Reuters, Bloomberg, the FT, The Verge, TechCrunch, Wired, MIT Technology Review, the Economic Times, Mint, the Hacker News front page and what is trending on LinkedIn and X. The test: is it new, is it true, and would a manager be glad to hear about it today? Never an old story dressed as new.' },
  { key: 'microsoft', label: 'Microsoft and Azure', formats: ['walkthrough', 'workflow', 'news-take', 'myth-fact', 'number', 'use-case'], maxAgeDays: 10,
    brief: 'Microsoft AI at work, the core of the business: Microsoft 365 Copilot, Copilot Studio, Azure AI Foundry, Azure OpenAI, Agent Framework, Fabric, GitHub Copilot, Power Platform AI, and Microsoft AI certifications (AI-102, AI-900 and new ones). Look at the Microsoft 365 and Azure blogs, Microsoft Learn and Tech Community, GitHub changelogs, Ignite and Build sessions, and real customer stories. Favour what a team can use or decide this week, and what a person who does not write code can try.' },
  { key: 'use-case', label: 'Real use case', formats: ['use-case', 'number'], maxAgeDays: 45,
    brief: 'How real organisations use AI in their daily work, from any industry and any company EXCEPT Microsoft: customer case studies, company blogs, conference talks, earnings-call remarks, and survey numbers. Spread across regions (India, the Gulf, Europe, the US) and industries (banking, retail, health, manufacturing, telecom, public sector, software). One company per idea, and never two ideas about the same company. Choose stories a manager can picture: a named team, a task they do, the time or money it changed.' },
  { key: 'hands-on', label: 'Try it today', formats: ['walkthrough', 'workflow', 'builder-buzz'], maxAgeDays: 30,
    brief: 'Something a person at work can try today with an AI assistant they already have (Claude, ChatGPT, Copilot, Gemini): a prompt that works, a way to write a weekly report in minutes, a way to turn notes into slides or a spreadsheet, a simple automation, a first agent, a new feature worth switching on. Look at what people share on LinkedIn, X, Reddit (r/ClaudeAI, r/OpenAI, r/ChatGPT) and YouTube, and at the vendors\' own tips. Prefer what needs no code. A tool for developers only when it is the talk of the week, and then explained for everyone. Any vendor, but not Microsoft. Each idea must be something a reader can try or copy.' },
  { key: 'debate', label: 'Debate', formats: ['contrarian', 'myth-fact', 'news-take', 'number'], maxAgeDays: 10,
    brief: 'What people who use AI at work are arguing about: does it really save time, cost against value, build or buy, which assistant to choose, can an AI agent be trusted with real tasks, AI and jobs, AI security incidents, new rules (the EU AI Act, India). Each idea must have two credible sides that a manager could vote on in a poll, with the question put in plain words. Any vendor or none, but not Microsoft.' },
]
export const pillarOf = (key?: string) => PILLARS.find(p => p.key === key)

/**
 * The news streams of each day's later posts, Sunday to Saturday: the first takes the second post, the next the
 * third. The default day has two posts, so the second post's stream is what really runs: each of the five subjects
 * has a day, and the open stream `ai-news` has two (Wednesday and Saturday); on the other days it takes a third post.
 */
export const NEWS_DAYS: string[][] = [
  ['ethics', 'ai-news'],      // Sunday
  ['agents', 'ai-news'],      // Monday
  ['ml-research', 'ai-news'], // Tuesday
  ['ai-news', 'agents'],      // Wednesday
  ['governance', 'ai-news'],  // Thursday
  ['industries', 'ai-news'],  // Friday
  ['ai-news', 'industries'],  // Saturday
]

/** The five fixed news subjects (owner, 12 December 2026). */
export const NEWS_SUBJECTS = ['agents', 'ml-research', 'industries', 'ethics', 'governance']


/**
 * The stream of each slot of a day. The first post is always the top story, on any subject; the later posts follow
 * `NEWS_DAYS`: one of the five news subjects (agents, machine learning, industries, ethics, rules) or the open stream,
 * any new AI story that deserves attention; a further post takes the subjects not yet used that day. A poll is
 * always the debate. `today` is the date in the autopilot's own time zone (YYYY-MM-DD).
 *
 * Before 12 December 2026 the later posts took turns between Microsoft, a real use case and something to try.
 * The owner asked for news on those five subjects every day instead, and on 13 December 2026 for any other AI news
 * that deserves attention too; the other pillars stay for the research of a day that cannot be filled from the news.
 */
export function pillarsFor(today: string, slots: { kind: string }[]): string[] {
  const day = new Date(`${today}T12:00:00Z`).getUTCDay() // 0 Sunday ... 6 Saturday
  const order = [...NEWS_DAYS[day], ...[...NEWS_SUBJECTS, 'ai-news'].filter(p => !NEWS_DAYS[day].includes(p))]
  let posts = 0
  return slots.map(s => {
    if (s.kind === 'poll') return 'debate'
    posts++
    return posts === 1 ? 'top-story' : order[(posts - 2) % order.length]
  })
}

// ---- The week of the profile and the page (owner, 13 December 2026) ------------------------------------------------

/** One post of a day: whose it is, when (HH:MM in the autopilot's time zone) and what it is about. */
export interface DayEntry { audience: TargetKey; time: string; stream: Stream }

/** The posts of one day of the week (0 Sunday ... 6 Saturday), earliest first. A target that is switched off has none. */
export function dayEntries(dow: number, cfg: Pick<Config, 'profilePlan' | 'pagePlan' | 'targets'>): DayEntry[] {
  const pick = (plan: PlanEntry[] | undefined, audience: TargetKey) => (cfg.targets[audience] ? (plan || []) : []).filter(e => e.day === dow).map(e => ({ audience, time: e.time, stream: e.stream }))
  return [...pick(cfg.profilePlan, 'member'), ...pick(cfg.pagePlan, 'organization')].sort((a, b) => a.time.localeCompare(b.time))
}

/**
 * May the profile post news now? At most `max` of its posts are news (owner: "news at most one post in three"):
 * the share is counted over the profile's last posts with this one added, so three in a row can never hold two.
 */
export function newsAllowed(history: Pick<HistoryEntry, 'audience' | 'stream'>[], max = 1 / 3, window = 6): boolean {
  const recent = history.filter(h => h.audience === 'member' && h.stream).slice(-(window - 1))
  const news = recent.filter(h => h.stream === 'news').length + 1
  // The last two posts are looked at on their own too: news, career, news is two in three.
  const lastTwo = recent.slice(-2).filter(h => h.stream === 'news').length + 1
  return news / (recent.length + 1) <= max + 1e-9 && lastTwo / Math.min(3, recent.length + 1) <= max + 1e-9
}

/** The news stream of a profile news post: the day's first subject (see `NEWS_DAYS`). */
export const newsPillarFor = (today: string) => NEWS_DAYS[new Date(`${today}T12:00:00Z`).getUTCDay()][0]

/** The item of the record a career post is about: one never posted about first, else the one posted about longest ago. */
export function pickRecordFact<T extends { key: string }>(facts: T[], history: Pick<HistoryEntry, 'recordKey' | 'at'>[]): T | null {
  if (!facts.length) return null
  const last = new Map<string, string>()
  for (const h of history) if (h.recordKey && (!last.has(h.recordKey) || last.get(h.recordKey)! < h.at)) last.set(h.recordKey, h.at)
  const never = facts.find(f => !last.has(f.key))
  return never || [...facts].sort((a, b) => last.get(a.key)!.localeCompare(last.get(b.key)!))[0]
}

/**
 * The course or lab a course post is about, and which of its live offers it carries: the one promoted longest ago
 * (on either the profile or the page), an upcoming course first among equals; a lab post takes a lab when there is one.
 * The offers of a course are taken in turn, so it is sometimes complimentary and sometimes paid.
 * Returns null when there is nothing to promote.
 */
export function pickPromo<P extends { key: string; type: 'course' | 'lab'; status: 'available' | 'upcoming'; offers?: { until?: string }[] }>(
  promos: P[], history: Pick<HistoryEntry, 'promo' | 'offer' | 'at'>[], stream: Stream, today: string, taken: string[] = [],
): { promo: P; offer?: number } | null {
  const usable = promos.filter(p => !taken.includes(p.key))
  const labs = usable.filter(p => p.type === 'lab')
  const pool = stream === 'lab' && labs.length ? labs : usable.filter(p => p.type === 'course')
  if (!pool.length) return null
  const last = (k: string) => history.filter(h => h.promo === k).map(h => h.at).sort().pop() || ''
  // The course promoted longest ago (or never) first; among those, an upcoming one. So a course that will come is
  // announced early, and is not promoted every time.
  const ranked = [...pool].sort((a, b) => last(a.key).localeCompare(last(b.key)) || (a.status === 'upcoming' ? 0 : 1) - (b.status === 'upcoming' ? 0 : 1))
  const promo = ranked[0]
  const live = (promo.offers || []).map((o, i) => ({ o, i })).filter(x => !x.o.until || x.o.until >= today)
  if (!live.length) return { promo }
  const prev = history.filter(h => h.promo === promo.key && typeof h.offer === 'number').sort((a, b) => a.at.localeCompare(b.at)).pop()?.offer
  const next = live.find(x => prev === undefined || x.i > prev) || live[0]
  return { promo, offer: next.i }
}

/**
 * Is this idea recent enough for its stream? An idea with no date is kept, except in a news stream, where
 * "when did it happen" is the whole point. `today` is YYYY-MM-DD.
 */
export function freshEnough(idea: { date?: string }, pillar: Pillar | undefined, today: string, fallbackDays = 21): boolean {
  const at = idea.date && /^\d{4}-\d{2}-\d{2}/.test(idea.date) ? Date.parse(`${idea.date.slice(0, 10)}T12:00:00Z`) : NaN
  if (Number.isNaN(at)) return !pillar?.news
  const age = (Date.parse(`${today}T12:00:00Z`) - at) / 86_400_000
  // A date a day ahead is a time-zone difference, not a mistake; further ahead is one.
  return age >= -1.5 && age <= (pillar?.maxAgeDays ?? fallbackDays)
}

/** Where the research editor should look, beyond vendor newsrooms. */
export const RESEARCH_SOURCES = `Look well beyond vendor press releases. Search across:
- What builders are sharing and trying: Hacker News front page, GitHub trending (AI repos), Reddit (r/LocalLLaMA, r/MachineLearning, r/ClaudeAI, r/OpenAI, r/AZURE, r/sysadmin), developer posts on X and LinkedIn, YouTube demos.
- Research: arXiv and Papers with Code, lab and university blogs, benchmark leaderboards.
- How real companies use AI: engineering blogs (Netflix, Uber, Airbnb, Shopify, Stripe, LinkedIn, Indian firms such as Flipkart, Swiggy, Zomato, Razorpay, Infosys, TCS), customer stories, conference talks.
- Numbers: analyst and survey reports (Gartner, McKinsey, Stanford AI Index, Stack Overflow survey), pricing pages, benchmark results.
- Vendor news (Microsoft, Google, AWS, OpenAI, Anthropic, Meta, open source) and regulators, as only one of these streams.`

// ---- Similarity ----------------------------------------------------------------------------------------------------

const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3))
/** Word-overlap (Jaccard) similarity: cheap, used when embeddings are unavailable and for opening lines. */
export function wordSimilarity(a: string, b: string) {
  const x = words(a), y = words(b)
  if (!x.size || !y.size) return 0
  let n = 0
  x.forEach(w => { if (y.has(w)) n++ })
  return n / (x.size + y.size - n)
}

export function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i] }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1)
}

// Calibrated on a simulated week (text-embedding-3-small on title + angle): the same story retold scored 0.75-0.81,
// a recurring theme 0.60-0.79, unrelated posts 0.40 on average (90th percentile 0.52).
/** At or above this, an idea is the same story told again (checked against 30 days). */
export const SEMANTIC_REPEAT = 0.72
/** At or above this, an idea is on the same theme as an earlier post... */
export const THEME_NEAR = 0.6
/** ...and a theme already covered this many times in 7 days is rested. */
export const THEME_MAX_PER_WEEK = 2
/** Word overlap at or above this means a repeat, when embeddings are not available. */
export const WORD_REPEAT = 0.5

export type Embed = (texts: string[]) => Promise<number[][]>

const ideaText = (i: { title: string; angle?: string }) => `${i.title}. ${i.angle || ''}`.trim()

/**
 * Drops ideas that repeat something already posted, or repeat each other. With `embed` it compares meaning
 * (title + angle) so a reworded story is still caught; it always also applies the word-overlap check, and falls
 * back to it alone when embedding fails.
 */
export async function freshIdeas<T extends { title: string; angle?: string }>(ideas: T[], past: { title: string; angle?: string; at?: string }[], embed?: Embed, now?: Date, themeMax = THEME_MAX_PER_WEEK): Promise<T[]> {
  ideas = ideas.filter(i => i.title)
  let vecs: number[][] | null = null
  if (embed && ideas.length) {
    try {
      const all = await embed([...ideas.map(ideaText), ...past.map(ideaText)])
      if (all.length === ideas.length + past.length) vecs = all
    } catch { vecs = null }
  }
  const pastVecs = vecs ? vecs.slice(ideas.length) : []
  const kept: { i: T; v?: number[] }[] = []
  ideas.forEach((idea, k) => {
    const v = vecs?.[k]
    const repeatsPast = past.some((p, j) => wordSimilarity(p.title, idea.title) >= WORD_REPEAT || (v && cosine(v, pastVecs[j]) >= SEMANTIC_REPEAT))
    // Theme fatigue: the same subject (say, coding benchmarks) at most twice a week, even told differently.
    const weekAgo = now ? now.getTime() - 7 * 86_400_000 : null
    const themeHits = v && weekAgo !== null ? past.filter((p, j) => p.at && Date.parse(p.at) > weekAgo && cosine(v, pastVecs[j]) >= THEME_NEAR).length : 0
    if (themeHits >= themeMax) return
    const repeatsKept = kept.some(x => wordSimilarity(x.i.title, idea.title) >= WORD_REPEAT || (v && x.v && cosine(v, x.v) >= SEMANTIC_REPEAT))
    if (!repeatsPast && !repeatsKept) kept.push({ i: idea, v })
  })
  return kept.map(x => x.i)
}

// ---- Vendors -------------------------------------------------------------------------------------------------------

const VENDOR_ALIASES: [RegExp, string][] = [
  [/microsoft|azure|copilot|github|fabric/, 'microsoft'],
  [/google|gemini|vertex|deepmind/, 'google'],
  [/aws|amazon|bedrock|agentcore/, 'aws'],
  [/openai|chatgpt|gpt/, 'openai'],
  [/anthropic|claude/, 'anthropic'],
  [/meta|llama/, 'meta'],
  [/mistral/, 'mistral'],
  [/nvidia/, 'nvidia'],
  [/spotify/, 'spotify'],
]
/** One canonical vendor key, so "Azure AI Foundry" and "Microsoft" count as the same vendor. */
export function vendorKey(v?: string): string {
  const s = (v || '').toLowerCase().trim()
  if (!s) return ''
  return VENDOR_ALIASES.find(([re]) => re.test(s))?.[1] ?? s
}

const NO_VENDOR = ['', 'none', 'n/a', 'industry', 'open source', 'various', 'multiple', 'community']
// Hosts that publish about everyone, so they say nothing about whose story it is.
const GENERIC_HOSTS = new Set(['github', 'arxiv', 'reddit', 'ycombinator', 'medium', 'substack', 'x', 'twitter', 'youtube', 'linkedin', 'techcrunch', 'theverge', 'venturebeat', 'wired', 'reuters', 'bloomberg', 'zdnet', 'infoq', 'huggingface', 'paperswithcode', 'thenewstack', 'forbes', 'cnbc', 'businessinsider', 'economictimes', 'livemint', 'gartner', 'mckinsey', 'stanford', 'newscura'])
/**
 * Whose story an idea is. Uses the vendor tag, and when that is empty or "none", the first source's site
 * (shopify.engineering -> shopify), so two posts about one company on the same day are still caught.
 */
export function ideaVendor(i: { vendor?: string; company?: string; sources?: { url: string }[] }): string {
  // The organisation the story is about comes first: Wayfair's use of Gemini is a Wayfair story, not a Google one.
  const c = vendorKey(i.company)
  if (c && !NO_VENDOR.includes(c)) return c
  const v = vendorKey(i.vendor)
  if (v && !NO_VENDOR.includes(v)) return v
  for (const src of i.sources || []) {
    try {
      const parts = new URL(src.url).hostname.replace(/^www\./, '').split('.')
      // shopify.engineering -> shopify, engineering.atspotify.com -> atspotify (alias -> spotify), example.co.in -> example
      let k = parts.length > 1 ? parts.length - 2 : 0
      if (k > 0 && ['co', 'com', 'org', 'ac', 'gov', 'net'].includes(parts[k])) k--
      const host = parts[k]
      // Check the site before aliasing: a repo on github.com is not a Microsoft story.
      if (host && !GENERIC_HOSTS.has(host)) return vendorKey(host)
    } catch { /* not a URL */ }
  }
  return ''
}

/** How many times each vendor was posted about in the window. */
export function vendorCounts(history: { at: string; vendor?: string }[], now: Date, days = 7): Record<string, number> {
  const out: Record<string, number> = {}
  for (const h of history) {
    if (Date.parse(h.at) < now.getTime() - days * 86_400_000) continue
    const k = vendorKey(h.vendor)
    if (k && !NO_VENDOR.includes(k)) out[k] = (out[k] || 0) + 1
  }
  return out
}

// ---- Slot planner --------------------------------------------------------------------------------------------------

/**
 * Picks one idea per slot, in order: hottest first, but never the same vendor twice in a day, never a vendor that has
 * hit its weekly cap (relaxed only if there is otherwise not enough to fill the day), never the same format twice in
 * a row or twice in a day where an alternative exists, and at most one plain news post a day.
 */
export function planSlots(ideas: TopicIdea[], slots: { kind: string }[], o: { lastFormat?: string; vendorWeek: Record<string, number>; vendorCap: number; pillars?: string[]; core?: string[]; pillarFormats?: Record<string, string[]> }): TopicIdea[] | null {
  const pool = [...ideas].sort((a, b) => (b.heat || 0) - (a.heat || 0))
  const core = o.core || []
  const pick = (strict: boolean): TopicIdea[] | null => {
    const used = new Set<TopicIdea>(), vendorsToday = new Set<string>(), formatsToday: string[] = []
    let prev = o.lastFormat
    const out: TopicIdea[] = []
    for (const [idx, slot] of slots.entries()) {
      // The slot's pillar comes first; another pillar's idea is used only when the pillar has nothing usable.
      const want = o.pillars?.length ? o.pillars[idx % o.pillars.length] : undefined
      const own = want ? pool.filter(i => i.pillar === want) : pool
      const ok = (i: TopicIdea, level: number) => {
        if (used.has(i)) return false
        const v = ideaVendor(i)
        if (v && vendorsToday.has(v)) return false
        // The weekly cap on one company does not hold back the news: if a company is today's story, it is today's story.
        if (strict && v && !core.includes(v) && !pillarOf(i.pillar)?.news && (o.vendorWeek[v] || 0) >= o.vendorCap) return false
        if (slot.kind === 'poll') return true
        const f = i.format || ''
        if (level >= 1 && f && f === prev) return false
        if (level >= 2 && f && formatsToday.includes(f)) return false
        // Each pillar rotates its formats across days too (the Microsoft slot should not be "a number" every day).
        if (level >= 2 && f && want && o.pillarFormats?.[want]?.includes(f)) return false
        if (level >= 1 && f === 'news-take' && formatsToday.includes('news-take')) return false
        return true
      }
      const choice = own.find(i => ok(i, 2)) || own.find(i => ok(i, 1)) || own.find(i => ok(i, 0))
        || pool.find(i => ok(i, 2)) || pool.find(i => ok(i, 1)) || pool.find(i => ok(i, 0))
      if (!choice) return null
      used.add(choice); out.push(choice)
      const v = ideaVendor(choice); if (v) vendorsToday.add(v)
      if (slot.kind !== 'poll' && choice.format) { formatsToday.push(choice.format); prev = choice.format }
    }
    return out
  }
  return pick(true) || pick(false)
}

// ---- Opening lines -------------------------------------------------------------------------------------------------

/**
 * The opening line of a post, in plain letters. Published posts keep their first line in Unicode bold, where
 * one letter is two units: compared as written they match nothing, and cut at "200" they can end on half a
 * letter (that stopped every draft on 12 and 13 November 2026; see lib/safe-text.ts).
 */
export const firstLine = (text: string) => cut(toPlain(text).split('\n').map(l => l.replace(/[*_#]/g, '').trim()).find(Boolean) || '', 200)

/** The recent opening line that the new one echoes, or null. Catches same-shape hooks like "Your agent passes every demo…". */
export function echoedHook(text: string, recentHooks: string[]): string | null {
  const h = firstLine(text)
  if (!h) return null
  const lead = (s: string) => s.toLowerCase().split(/\s+/).slice(0, 4).join(' ')
  return recentHooks.find(r => r && (wordSimilarity(r, h) >= 0.45 || (lead(r).length > 10 && lead(r) === lead(h)))) ?? null
}

/**
 * The editor's notes sent with a post, never longer than `max` (the agent service refuses a longer brief) and
 * never holding half a letter. What must be there is kept whole: the rules, the format, what to avoid and the
 * problems to fix from the last attempt. The recent openings fill the room that is left, newest first.
 */
export function buildBrief(p: { rules: string; format?: string; weekend?: string; avoid?: string[]; notes?: string[]; openings?: string[] }, max: number): string {
  const fixes = (p.notes || []).map(n => cut(n.replace(/\s+/g, ' ').trim(), 300)).filter(Boolean).slice(0, 6)
  const tail = [
    p.weekend ? `Weekend flavour: ${p.weekend}` : '',
    p.avoid?.length ? `Never mention: ${p.avoid.join('; ')}.` : '',
    fixes.length ? `\nFix these problems from the last attempt:\n- ${fixes.join('\n- ')}` : '',
  ].filter(Boolean).join('\n')
  const head = [p.rules.trim(), (p.format || '').trim()].filter(Boolean).join('\n')
  let room = max - head.length - tail.length - HOOK_RULES.length - 8
  const lines: string[] = []
  for (const h of [...(p.openings || [])].reverse()) {
    const line = `- ${cut(h.replace(/\s+/g, ' ').trim(), 140)}`
    if (lines.length >= 12 || line.length + 1 > room) break
    lines.unshift(line)
    room -= line.length + 1
  }
  const openings = lines.length ? `${HOOK_RULES}\n${lines.join('\n')}` : ''
  return cut([head, openings, tail].filter(Boolean).join('\n\n'), max)
}

export const HOOK_RULES = `Opening line: before writing, draft five different hooks of different types (the reader's problem, one striking number, a contrarian claim, a specific question, the outcome the reader gets) and use the strongest. It must not open with "X launched / announced", and must not resemble these recent openings in wording or shape:`
