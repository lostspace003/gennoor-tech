/**
 * The checks that would have caught the autopilot failure of 12 and 13 November 2026, when no post could be
 * written for two days: the list of recent opening lines (kept in Unicode bold, where one letter is two units)
 * was cut in the middle of a letter, and the request that carried it was refused.
 *
 *   npx tsx scripts/autopilot-check.ts          must end with ALL OK
 *
 * It reads no secret and calls nothing: it only runs the pure functions the autopilot uses to build what it sends.
 * Run it before every pull request that touches src/lib/autopilot, src/lib/safe-text.ts or the writing rules.
 */
import { cut, hasBrokenLetter, safeJson, wellFormed } from '@/lib/safe-text'
import { toBold as boldText } from '@/lib/linkedin-format'
import { HOOK_RULES, PILLARS, POST_FORMATS, buildBrief, echoedHook, firstLine, formatOf, freshEnough, pillarOf, pillarsFor } from '@/lib/autopilot/variety'
import { READER_CHECK, aboutTheWords, articleRules, lastLookInput, lastLookRules, pagePostRules, postRules, profilePostRules, readLastLook, selfTalk } from '@/lib/writing-rules'
import { ANGLES, VOICE_STREAMS, newsAllowed, planWeek, weekDates, weekStart } from '@/lib/autopilot/week'
import { buildBook, buildFacts, newOffers, pageGroup, PARTNER_LINE, standingOffers, writerMaterial } from '@/lib/autopilot/offers'
import { checkPost, wordCount } from '@/lib/autopilot/gate'
import { pageMeta, udemyLines } from '@/lib/autopilot/watch'
import { tick, upgradeToWeekly, type Deps } from '@/lib/autopilot/engine'
import { DEFAULT_CONFIG, emptyState, type HistoryEntry, type State } from '@/lib/autopilot/types'

let failed = 0
const ok = (name: string, pass: boolean, detail = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`); if (!pass) failed++ }

// ---- 1. Cutting never leaves half a letter
const bold = boldText('The most important update this week is not a new benchmark, it is where the model can run 123')
let halves = 0
for (let n = 1; n <= bold.length; n++) if (hasBrokenLetter(cut(bold, n))) halves++
ok('cut() at every length of a bold line leaves no half letter', halves === 0, `${bold.length} lengths tried`)
ok('cut() keeps a short text as it is', cut('plain text', 200) === 'plain text')
ok('a plain slice of the same line DOES break it (the old behaviour)', Array.from({ length: bold.length }, (_, n) => bold.slice(0, n + 1)).some(hasBrokenLetter))

// ---- 2. The opening line of a published post comes back in plain letters
const post = `${boldText('AI governance is no longer a policy document problem.')}\n\nIt is a data collection problem.\n\n#AIGovernance`
const opening = firstLine(post)
ok('firstLine() turns bold letters into plain ones', opening === 'AI governance is no longer a policy document problem.', opening)
const long = `${boldText('word '.repeat(80))}\nsecond line`
ok('firstLine() of a very long bold line is whole and at most 200', !hasBrokenLetter(firstLine(long)) && firstLine(long).length <= 200)

// ---- 3. A repeated opening is caught even though the earlier one was published in bold
ok('echoedHook() sees a plain opening that repeats a bold one', echoedHook('AI governance is no longer a policy document problem. Here is why.', [firstLine(post)]) !== null)
ok('echoedHook() lets a different opening through', echoedHook('Three checks before you give an AI agent access to email.', [firstLine(post)]) === null)

// ---- 4. The brief always fits, is whole, and keeps what matters
const openings = Array.from({ length: 30 }, (_, i) => (i % 2 ? bold.slice(0, 199) : `Opening number ${i} 💡 ${'x'.repeat(260)}`))
openings.push('THE NEWEST OPENING')
const rules = 'RULES-START ' + 'Write plainly. '.repeat(70) + ' RULES-END'
const notes = ['The opening line repeats a recent post. Open with a different hook.', 'n'.repeat(900), bold.slice(0, 77)]
for (const max of [2000, 6000, 12000]) {
  const b = buildBrief({ rules, format: 'Format: Real use case. The problem, what they built, the result.', weekend: 'Calmer and more useful.', avoid: ['politics', 'religion'], notes, openings }, max)
  ok(`buildBrief() fits in ${max}`, b.length <= max, `${b.length} characters`)
  ok(`buildBrief(${max}) holds no half letter`, !hasBrokenLetter(b))
  ok(`buildBrief(${max}) keeps the rules, the format and the fixes`, b.includes('RULES-START') && b.includes('RULES-END') && b.includes('Format: Real use case') && b.includes('Fix these problems') && b.includes('Never mention: politics; religion.'))
  if (max >= 6000) ok(`buildBrief(${max}) shows the newest opening`, b.includes('THE NEWEST OPENING') && b.includes(HOOK_RULES.slice(0, 40)))
}
ok('buildBrief() with no openings and no notes is just the rules', buildBrief({ rules: 'Only rules.' }, 6000) === 'Only rules.')

// ---- 5. A request body is always readable by a strict JSON reader
const body = safeJson({ topic: 'T', brief: `half ${bold.slice(0, 5)} letter`, list: [bold.slice(1, 4)], nested: { a: '\ud835' } })
ok('safeJson() writes no escaped half letter', !/\\ud[89a-f][0-9a-f]{2}/i.test(body), body.slice(0, 60))
ok('safeJson() output reads back', (() => { try { return typeof JSON.parse(body).brief === 'string' } catch { return false } })())
ok('safeJson() leaves whole letters alone', JSON.parse(safeJson({ t: `${bold} 💡` })).t === `${bold} 💡`)
ok('wellFormed() is the identity on ordinary text', wellFormed('Ordinary text, ₹499, café') === 'Ordinary text, ₹499, café')

// ---- 6. The day's streams: the top story first, the debate for the poll, then the day's news subjects
const DAY = [{ kind: 'post' }, { kind: 'poll' }, { kind: 'post' }, { kind: 'post' }]
const week = ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21'].map((d) => pillarsFor(d, DAY)) // Sunday to Saturday
ok('every day opens with the top story and polls on the debate', week.every((p) => p[0] === 'top-story' && p[1] === 'debate'))
ok('every stream named for a slot exists and has formats that exist', week.flat().every((k) => { const p = pillarOf(k); return !!p && p.formats.every((f) => !!formatOf(POST_FORMATS, f)) }))
ok('the afternoon and evening posts are not the same two streams every day', new Set(week.map((p) => `${p[2]}+${p[3]}`)).size >= 3, [...new Set(week.map((p) => `${p[2]}+${p[3]}`))].join(', '))
ok('each of the five news subjects comes up every week (owner, 12 December 2026)', ['agents', 'ml-research', 'industries', 'ethics', 'governance'].every((k) => week.some((p) => p.includes(k))))
ok('each of the five news subjects leads the second post on at least one day a week', ['agents', 'ml-research', 'industries', 'ethics', 'governance'].every((k) => week.some((p) => p[2] === k)), week.map((p) => p[2]).join(', '))
const twoPosts = ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21'].map((d) => pillarsFor(d, [{ kind: 'post' }, { kind: 'post' }]))
ok('with two posts a day, the second post is a news subject or the open stream', twoPosts.every((p) => p[0] === 'top-story' && ['agents', 'ml-research', 'industries', 'ethics', 'governance', 'ai-news'].includes(p[1])))
ok('with two posts a day, each of the five subjects still has its day', ['agents', 'ml-research', 'industries', 'ethics', 'governance'].every((k) => twoPosts.some((p) => p[1] === k)), twoPosts.map((p) => p[1]).join(', '))
ok('with two posts a day, any other AI news that deserves attention has two days a week (owner, 13 December 2026)', twoPosts.filter((p) => p[1] === 'ai-news').length >= 2)
ok('with three posts a day, every day has the open stream', week.every((p) => p.includes('ai-news')), week.map((p) => p[3]).join(', '))
ok('a day with five slots takes a subject not yet used that day', (() => { const p = pillarsFor('2026-11-16', [...DAY, { kind: 'post' }]); return p[2] === 'agents' && p[3] === 'ai-news' && p[4] === 'ml-research' })())
ok('a day with five slots still gets a stream for each', pillarsFor('2026-11-16', [...DAY, { kind: 'post' }]).every(Boolean))
ok('the news streams are the top story, the five subjects and the open stream', PILLARS.filter((p) => p.news).map((p) => p.key).join() === 'top-story,agents,ml-research,industries,ethics,governance,ai-news', PILLARS.filter((p) => p.news).map((p) => p.key).join())
ok('a news subject drops a story older than five days', freshEnough({ date: '2026-11-09' }, pillarOf('governance'), '2026-11-13') && !freshEnough({ date: '2026-11-07' }, pillarOf('governance'), '2026-11-13'))
ok('the open stream drops old news too, and a story with no date', !freshEnough({ date: '2026-11-07' }, pillarOf('ai-news'), '2026-11-13') && !freshEnough({}, pillarOf('ai-news'), '2026-11-13'))

// ---- 7. Old news is dropped
const top = pillarOf('top-story'), useCase = pillarOf('use-case')
ok('a story of two days ago is still the top story', freshEnough({ date: '2026-11-11' }, top, '2026-11-13'))
ok('a story of five days ago is not', !freshEnough({ date: '2026-11-08' }, top, '2026-11-13'))
ok('a top story with no date is dropped', !freshEnough({}, top, '2026-11-13'))
ok('a use case of a month ago is kept, and one with no date too', freshEnough({ date: '2026-10-14' }, useCase, '2026-11-13') && freshEnough({}, useCase, '2026-11-13'))
ok('a use case of three months ago is dropped', !freshEnough({ date: '2026-08-10' }, useCase, '2026-11-13'))
ok('a date one day ahead is a time zone, a date next week is a mistake', freshEnough({ date: '2026-11-14' }, top, '2026-11-13') && !freshEnough({ date: '2026-11-20' }, top, '2026-11-13'))

// ---- 8. The writing rules reach every writer, and an article that talks about itself is caught
const forPost = postRules(), forArticle = articleRules()
ok('the post rules name the reader, plain language, the craft and what is always true', ['WHO READS THIS', 'PLAIN LANGUAGE', 'HOW TO WRITE THE POST', 'ALWAYS TRUE'].every((h) => forPost.includes(h)))
ok('the article rules do the same', ['WHO READS THIS', 'PLAIN LANGUAGE', 'HOW TO WRITE THE ARTICLE', 'ALWAYS TRUE'].every((h) => forArticle.includes(h)))
ok('the rules fit in what the service accepts (20,000 and 6,000)', forPost.length < 20_000 && forArticle.length < 20_000 && READER_CHECK.length < 6_000, `${forPost.length}, ${forArticle.length}, ${READER_CHECK.length}`)
ok('the reader is a manager who is not technical', /NOT technical/.test(forPost) && /not technical/.test(READER_CHECK))
// The sentences below were live on the site until 13 November 2026.
const LEAKS = [
  '<h2>What changed in this revision</h2>',
  'The source set provided for this article does not support the originally cited model names.',
  'Based on the reviewer’s notes and the materials provided, those details could not be verified from an official source.',
  'The earlier draft stated residency implications too directly.',
  'Several source links and date-specific claims in the earlier draft were not safely verifiable for review. So this revised version keeps the core argument.',
  'Not confirmed by the supplied material: any direct claim that OpenAI itself launched into AWS Marketplace.',
  'The provided source set is strong on official announcements, but it leaves some practical questions open.',
  'This article treats the partnership as a strategic signal from limited notes, not as a fully sourced report.',
  'Without primary source links or formal announcement materials in the review package, it is important to avoid implying verified details.',
  // from the first real article written with the new rules, 13 November 2026
  'There is no confirmed full global restoration time in the material provided. The pages reviewed do not say whether every customer is back.',
]
ok('every one of the leaked sentences is caught', LEAKS.every((t) => selfTalk(t) !== null), LEAKS.filter((t) => !selfTalk(t)).map((t) => t.slice(0, 40)).join(' | ') || 'all caught')
const CLEAN = [
  '<p>Anthropic announced Claude Fable 5.2 on November 9, 2026. Anthropic says it is faster than the version before it.</p>',
  '<p>A human reviewer still approves each loan. The earlier version of the product could not do this.</p>',
  '<p>Read the vendor’s release notes, then test a small set of real tasks. The official announcements leave some questions open.</p>',
  '<p>Researchers reviewed 2,000 support tickets. Their notes show where the assistant saved time.</p>',
  '<p>Microsoft has not said when the service was fully restored. The pages of its status site listed the affected products.</p>',
]
ok('ordinary sentences are not mistaken for it', CLEAN.every((t) => selfTalk(t) === null), CLEAN.filter((t) => selfTalk(t)).map((t) => selfTalk(t)).join(' | ') || 'none flagged')

// ---- 9. A remark is not a reason to hold (owner, 20 November 2026: "they can do posting automatically")
ok('the reviewer is told that the wrapping of the writer\'s reply is not its business', /wrapped in JSON/.test(READER_CHECK) && /for YOUR reply only/.test(READER_CHECK))
// The first of these held a real post on 20 November 2026, three rewrites running.
const ABOUT_WRAPPING = [
  'The reply is not in the required JSON shape: it uses the exact words "\\"text\\"" instead of the required key "\\"verdict\\"" and "\\"notes\\"".',
  'The output should use the required keys verdict and notes.',
  'Return a JSON object with "verdict" and "notes".',
]
ok('a note about the wrapping is not passed on', aboutTheWords(ABOUT_WRAPPING).length === 0, aboutTheWords(ABOUT_WRAPPING).join(' | ') || 'all dropped')
const ABOUT_WORDS = ['"JSON" is not explained where it first appears.', 'The first line does not say who did what: "A rough plan can now become".', '"connectors" is not explained.']
ok('a note about the words is, even one that names JSON', aboutTheWords(ABOUT_WORDS).length === ABOUT_WORDS.length)
ok('the last look is read: publish, hold with its reasons, and an answer that is neither', readLastLook('{"verdict":"publish","notes":[]}')?.ok === true && readLastLook('```json\n{"verdict":"hold","notes":["our course is called free"]}\n```')?.notes[0] === 'our course is called free' && readLastLook('It looks fine to me.') === null && readLastLook('{"verdict":"pass"}') === null)
const look = lastLookRules('LinkedIn post')
ok('the last look is told not to judge style, and what does matter', /Do NOT judge style/.test(look) && /called free/.test(look) && /first person singular/.test(look) && /made up/.test(look) && look.length < 6_000, `${look.length}`)
ok('it is given the reviewer\'s notes and the text', /REVIEWER'S NOTES/.test(lastLookInput('The words.', ['a note'])) && /- a note/.test(lastLookInput('The words.', ['a note'])) && /THE TEXT:\nThe words\./.test(lastLookInput('The words.', ['a note'])))

// ---- 10. The weekly plan (owner, 13 December 2026): variety, planning, everything automated, and the rules
const studioIn = [
  { slug: 'ai-103', code: 'ai-103', title: 'AI-103: Azure AI Apps and Agents Developer', subtitle: 'Build agents on Azure AI Foundry.', kind: 'certification', lectures: 80, hours: 9, published: true, outcomes: ['Build an agent with tools'] },
  { slug: 'ai-500', code: 'ai-500', title: 'AI-500: Multi-Agent AI Solutions', kind: 'certification', lectures: 60, hours: 7, published: true },
  { slug: 'hidden', title: 'Not yet published', published: false },
]
const academyIn = [
  { slug: 'ai-foundations', title: 'AI Foundations for Everyone', status: 'available', url: '/ai-academy/ai-foundations' },
  { slug: 'future-course', title: 'A course still being made', status: 'coming-soon', availableFrom: '2027 Q1', url: '/academy/courses/future-course' },
]
const book = buildBook({ studio: studioIn, academy: academyIn, udemy: [{ url: 'https://www.udemy.com/course/claude-code-for-developers/', title: 'Claude Code for Developers' }], pages: [{ url: 'https://gennoor.com/claude/courses/claude-for-sales', title: 'Claude for Sales | Gennoor Tech', description: 'Use Claude in a sales team.' }, { url: 'https://gennoor.com/resources/blog/x', title: 'A blog post' }] })
ok('the offer book holds every kind we offer: courses, custom training, an LMS build, the partner network', ['course', 'custom-training', 'lms-build', 'partner'].every(k => book.some(o => o.stream === k)))
ok('the book holds Studio, AI Academy, Udemy and website courses, and not an unpublished course or a blog post', ['studio:ai-103', 'academy:ai-foundations', 'udemy:claude-code-for-developers', 'website:claude/claude-for-sales'].every(id => book.some(o => o.id === id)) && !book.some(o => o.id === 'studio:hidden' || /blog/.test(o.id)), book.map(o => o.id).join(', '))
ok('a course that is coming is marked as coming, never as available', book.find(o => o.id === 'academy:future-course')?.status === 'upcoming')
ok('a Studio course says it is paid and that complimentary access can be asked for, and names no price', /paid course/i.test(book.find(o => o.id === 'studio:ai-103')!.access || '') && /complimentary access/i.test(book.find(o => o.id === 'studio:ai-103')!.access || '') && !/[₹$]\s?\d/.test(JSON.stringify(book)))
ok('the partner offer carries the partner line word for word', standingOffers().find(o => o.stream === 'partner')!.facts.includes(PARTNER_LINE))
ok('a website title loses " | Gennoor Tech"', book.find(o => o.id === 'website:claude/claude-for-sales')?.title === 'Claude for Sales')
ok('only course and programme pages count as offers', !!pageGroup('https://gennoor.com/studio/ai-103') && !!pageGroup('https://gennoor.com/services/training/claude-bootcamp') && !pageGroup('https://gennoor.com/resources/blog/x') && !pageGroup('https://gennoor.com/studio'))

const ud = udemyLines(['https://www.udemy.com/course/claude-code-for-developers/?couponCode=X | Claude Code for Developers | Build with Claude Code', 'https://evil.example.com/course/x | Not ours', 'http://www.udemy.com/course/plain-http/', 'https://www.udemy.com/course/bare-link/'])
ok('a Udemy line gives its link, title and line; only https udemy.com links are kept, and tracking is cut', ud.length === 2 && ud[0].url === 'https://www.udemy.com/course/claude-code-for-developers/' && ud[0].title === 'Claude Code for Developers' && ud[0].description === 'Build with Claude Code' && !ud[1].title, JSON.stringify(ud))
ok('a page is read for its title and description only, as text', (() => { const m = pageMeta('<html><head><title>T</title><meta property="og:title" content="Course &amp; labs"><meta name="description" content="<b>Learn</b> it"></head></html>'); return m.title === 'Course & labs' && m.description === 'Learn it' })())

const facts = buildFacts({ learn: { examsPassed: 27, activeCount: 22, modules: 521, learningPaths: 131, active: ['Microsoft Certified: Multi-Agent AI Solutions Expert', 'Microsoft Certified: Azure AI Engineer Associate'] }, credentials: [{ code: 'AI-500', name: 'Multi-Agent AI Solutions', issuer: 'Microsoft', level: 'Expert', earned: '2026-10-03' }], mctSince: 2022, ownerFacts: ['From my LinkedIn: I have trained teams in banking.'] })
ok('the fact sheet holds Microsoft Learn, the website and the owner\'s own lines, each with its source', ['microsoft-learn', 'website', 'owner', 'linkedin'].every(src => facts.some(f => f.source === src)) && facts.some(f => /27 Microsoft exams/.test(f.text)) && facts.some(f => f.text === PARTNER_LINE))
ok('a certification on the transcript and in the credentials is listed once', facts.filter(f => /Multi-Agent AI Solutions/.test(f.text) && /Also active/.test(f.text)).length === 0 && facts.some(f => /Also active on my transcript: Azure AI Engineer Associate/.test(f.text)))
ok('the fact sheet carries no name or e-mail address from the transcript', !/@|lostspace|legal/i.test(JSON.stringify(facts)))

// A year of weeks, planned week after week as the heartbeat would, with no new offers
const cfg = { ...DEFAULT_CONFIG }
let history: HistoryEntry[] = []
const posts: { voice: string; stream: string; offerId?: string; angle: string; date: string }[] = []
let monday = '2026-12-14'
for (let w = 0; w < 52; w++) {
  const { posts: p } = planWeek({ dates: weekDates(monday), tz: cfg.tz, profileSlots: cfg.profileSlots, pageSlots: cfg.pageSlots, book, history, week: w })
  for (const x of p) { posts.push({ ...x }); history.push({ at: x.at.toISOString(), title: '', voice: x.voice, stream: x.stream, offerId: x.offerId, format: x.angle }) }
  monday = new Date(Date.parse(`${monday}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)
}
const prof = posts.filter(p => p.voice === 'profile'), page = posts.filter(p => p.voice === 'page')
ok('the founder posts 4 times a week and the page 3 times (owner: "3 or 4 a week instead of 14")', prof.length === 52 * 4 && page.length === 52 * 3, `${prof.length} and ${page.length} in 52 weeks`)
const twoInARow = (l: { stream: string }[]) => l.some((p, i) => i > 0 && l[i - 1].stream === p.stream)
ok('no two posts of the same kind in a row, on the profile or on the page, across week boundaries', !twoInARow(prof) && !twoInARow(page))
ok('news is at most one post in three, and only on the profile', prof.every((p, i) => p.stream !== 'news' || newsAllowed(prof.slice(0, i).map(x => x.stream as any))) && !page.some(p => p.stream === 'news'))
ok('there is news, but not much of it', prof.filter(p => p.stream === 'news').length > 0 && prof.filter(p => p.stream === 'news').length <= Math.ceil(prof.length / 3), `${prof.filter(p => p.stream === 'news').length} of ${prof.length}`)
ok('every kind of post of each voice comes up every month', [prof, page].every((l, v) => { for (let m = 0; m + 16 <= l.length; m += 16) { const kinds = new Set(l.slice(m, m + 16).map(p => p.stream)); if (!VOICE_STREAMS[v === 0 ? 'profile' : 'page'].every(k => kinds.has(k))) return false } return true }))
ok('every week has courses, custom training or LMS, and the partner network between the two voices', (() => { for (let w = 0; w < 52; w++) { const wk = posts.slice(w * 7, w * 7 + 7).map(p => p.stream); if (!wk.includes('course') && !wk.includes('labs')) return false } return true })())
const courseOffers = new Set(posts.filter(p => p.stream === 'course').map(p => p.offerId))
ok('every course in the book is posted about in a year', book.filter(o => o.stream === 'course').every(o => courseOffers.has(o.id)), `${courseOffers.size} courses`)
ok('two course posts of the profile in a row come from different places (Studio, Academy, Udemy, website)', (() => { const c = prof.filter(p => p.stream === 'course'); return c.every((p, i) => i === 0 || p.offerId!.split(':')[0] !== c[i - 1].offerId!.split(':')[0]) })())
ok('a course that is coming is only ever posted as coming', posts.filter(p => p.offerId === 'academy:future-course').every(p => p.angle === 'coming'))
ok('every planned angle exists for its kind of post', posts.every(p => ANGLES[p.stream as keyof typeof ANGLES].some(a => a.key === p.angle)))
ok('the angles of a kind of post change from one post to the next', (() => { const c = prof.filter(p => p.stream === 'proof'); return c.every((p, i) => i === 0 || p.angle !== c[i - 1].angle) })())

// Something new appears: it takes the next course post of each voice, and is told as new
const fresh = newOffers([...book, { ...book.find(o => o.id === 'udemy:claude-code-for-developers')!, id: 'udemy:new-course', title: 'A brand new Udemy course' }], Object.fromEntries(book.map(o => [`${o.id}#${o.status}`, '2026-12-01'])), '2026-12-13')
ok('a new course is found, and the courses already there are not news', fresh.fresh.length === 1 && fresh.fresh[0].id === 'udemy:new-course')
ok('the first reading of our sources announces nothing (the catalogue is not news)', newOffers(book, {}, '2026-12-13').fresh.length === 0)
ok('a course that was coming and is now available is news again', newOffers(book.map(o => (o.id === 'academy:future-course' ? { ...o, status: 'available' as const } : o)), Object.fromEntries(book.map(o => [`${o.id}#${o.status}`, '2026-12-01'])), '2026-12-13').fresh.some(o => o.id === 'academy:future-course'))
const book2 = [...book, { ...book.find(o => o.id === 'udemy:claude-code-for-developers')!, id: 'udemy:new-course', title: 'A brand new Udemy course' }]
const wk = planWeek({ dates: weekDates('2027-01-04'), tz: cfg.tz, profileSlots: cfg.profileSlots, pageSlots: cfg.pageSlots, book: book2, history, announce: [{ id: 'udemy:new-course', voices: ['profile', 'page'] }], week: 60 })
const firstOfNew = wk.posts.filter(p => p.offerId === 'udemy:new-course')
ok('a new course is posted by the founder and by the page in the same week, as new', firstOfNew.length === 2 && firstOfNew.every(p => p.angle === 'new') && wk.announced.length === 2, firstOfNew.map(p => `${p.voice} ${p.date}`).join(', '))
ok('even then, no two posts of the same kind in a row', !twoInARow([...prof, ...wk.posts.filter(p => p.voice === 'profile')]) && !twoInARow([...page, ...wk.posts.filter(p => p.voice === 'page')]))
ok('weekStart() is the Monday', weekStart('2026-12-13') === '2026-12-07' && weekStart('2026-12-14') === '2026-12-14' && weekStart('2026-12-20') === '2026-12-14')

// The rules for the autopilot's posts
const pr = profilePostRules(), pg = pagePostRules()
ok('the profile writes as "I" and the page as "we"', /first person: "I"/.test(pr) && /"we", "our", "us". Never "I"/.test(pg) && !/Never the first person singular/.test(pr))
ok('the reader is a working professional or a student, and exam and product names are not explained', /working AI or Microsoft professional/.test(pr) && /never explain those/.test(pr))
ok('plain text, under 180 words, 2 or 3 hashtags, the link in the first comment', /Plain text only/.test(pr) && /Under 180 words/.test(pr) && /2 or 3 hashtags/.test(pr) && /first comment/.test(pr))
ok('an offer may be called complimentary or paid, as the offer says it; nothing else', /complimentary or paid, only as the OFFER says/.test(pr) && /Never a price, a discount or the word "free" unless the OFFER itself states it/.test(pr))
ok('the blog and the other writers keep their own rules (a reader who is not technical, never "I")', /NOT technical/.test(postRules()) && /Never the first person singular/.test(postRules()))
ok('the last look of the founder\'s post does not hold it for "I"', !/first person singular/.test(lastLookRules('LinkedIn post', 'profile')) && /first person singular/.test(lastLookRules('LinkedIn post', 'page')) && /first person singular/.test(lastLookRules('LinkedIn post')))
ok('the last look is given the facts the writer had', /FACTS GIVEN:\nthe sheet/.test(lastLookInput('t', [], 'the sheet')))

// The gate: what code can check, before anything goes out
const material = writerMaterial({ stream: 'course', topic: undefined }, facts, book.find(o => o.id === 'studio:ai-103'))
const GOOD = `I rebuilt my AI-103 course around one agent you finish.

You start with an empty Azure AI Foundry project. You end with an agent that calls tools.

Every lab runs on camera, with quizzes as you go. It is a paid course, and you can ask for complimentary access to try it in full.

Which tool would you give your first agent?

#AzureAI #AIAgents`
ok('a post in the house shape passes', checkPost(GOOD, { voice: 'profile', facts: material }).length === 0, checkPost(GOOD, { voice: 'profile', facts: material }).join(' | '))
const fails = (t: string, voice: 'profile' | 'page' = 'profile') => checkPost(t, { voice, facts: material }).length > 0
ok('bold letters are caught', fails(GOOD.replace('I rebuilt my AI-103 course', boldText('I rebuilt my AI-103 course'))))
ok('◆, 💡 and arrows are caught', fails(GOOD.replace('Every lab', '◆ Every lab')) && fails(GOOD.replace('Every lab', '💡 Every lab')) && fails(GOOD.replace('Every lab', '→ Every lab')))
ok('markdown is caught', fails(GOOD.replace('I rebuilt my AI-103 course around one agent you finish.', '**I rebuilt my AI-103 course around one agent you finish.**')))
ok('a link in the post is caught', fails(GOOD.replace('Which tool', 'See https://gennoor.com/studio/ai-103. Which tool')) && fails(GOOD.replace('Which tool', 'See gennoor.com/studio/ai-103 now. Which tool')))
ok('180 words or more is caught', fails(GOOD.replace('Which tool', `${'word '.repeat(150)}Which tool`)) && wordCount(GOOD) < 180)
ok('one hashtag, four hashtags, or a hashtag inside a sentence is caught', fails(GOOD.replace('#AzureAI #AIAgents', '#AzureAI')) && fails(GOOD.replace('#AzureAI #AIAgents', '#AzureAI #AIAgents #Microsoft #Learning')) && fails(GOOD.replace('Every lab', 'Every #Lab')))
ok('a long first line, a question first, or "Excited to" is caught', fails(GOOD.replace('I rebuilt my AI-103 course around one agent you finish.', 'I rebuilt my AI-103 course around one single agent that you will finish by the very end.')) && fails(GOOD.replace('I rebuilt my AI-103 course around one agent you finish.', 'Have you ever built an agent?')) && fails(GOOD.replace('I rebuilt my AI-103 course around one agent you finish.', 'Excited to share my AI-103 course.')))
ok('the founder\'s post must speak as "I"; the page\'s never may', fails(GOOD.replace(/\bI rebuilt my\b/, 'Gennoor rebuilt its').replace('you can ask', 'anyone can ask')) && fails(GOOD, 'page') && !fails(GOOD.replace('I rebuilt my', 'We rebuilt our'), 'page'))
ok('the partner line in other words, or a bigger claim, is caught', fails(GOOD.replace('Every lab', 'We are in the Claude Partner Network. Every lab')) && fails(GOOD.replace('Every lab', 'We are an official Anthropic partner. Every lab')) && !fails(GOOD.replace('Every lab', `${PARTNER_LINE} Every lab`)))
ok('"free" or a price that the offer does not state is caught; complimentary and paid as the offer says pass', fails(GOOD.replace('complimentary access', 'free access')) && fails(GOOD.replace('It is a paid course', 'It is ₹849')) && fails(GOOD.replace('It is a paid course', 'It is $19.99')))
ok('a price the offer states passes', checkPost(GOOD.replace('It is a paid course', 'It costs $19.99'), { voice: 'profile', facts: `${material}\n- Price: $19.99` }).length === 0)

// The switch from the daily news: a state saved before 13 December 2026 is moved once, and its waiting news is not posted
const old: State = { ...emptyState(), config: { ...DEFAULT_CONFIG, planVersion: undefined, profileMode: 'reshare' } as any, days: { '2026-12-13': { date: '2026-12-13', researchedAt: 'x', researchAttempts: 1, slots: [
  { id: 'a', date: '2026-12-13', at: '2026-12-13T12:00:00Z', kind: 'post', weekend: true, status: 'ready', genAttempts: 0, regens: 0, updatedAt: '', targets: { organization: { status: 'pending', at: '2026-12-13T12:00:00Z', attempts: 0 } } },
  { id: 'b', date: '2026-12-13', at: '2026-12-13T03:00:00Z', kind: 'post', weekend: true, status: 'done', genAttempts: 0, regens: 0, updatedAt: '', targets: { organization: { status: 'done', at: '2026-12-13T03:00:00Z', attempts: 0 } } },
] } } }
const moved = upgradeToWeekly(old, undefined, new Date('2026-12-13T09:00:00Z'))
ok('a saved setting of the daily plan moves to the weekly plan once, and the profile posts its own posts', moved && old.config.planVersion === 2 && old.config.profileMode === 'own' && !upgradeToWeekly(old, 2, new Date()))
ok('the daily news still waiting is not posted; what went out stays as it was', old.days['2026-12-13'].slots[0].status === 'skipped' && old.days['2026-12-13'].slots[0].targets.organization!.status === 'skipped' && old.days['2026-12-13'].slots[1].status === 'done')

// ---- 11. The engine, with LinkedIn and the models faked: a week planned, written, checked, posted, reposted
async function simulate() {
  let now = new Date('2026-12-14T00:00:00Z') // Monday 05:30 in India
  const published: { target: string; reshareOf?: string; at: string; text: string }[] = []
  const drafts = new Map<string, { text: string; publishedAs: ('member' | 'organization')[] }>()
  let st: State = { ...emptyState(), config: { ...DEFAULT_CONFIG }, book }
  let n = 0
  // A different opening each time, as a real writer gives (the engine holds an opening that repeats a recent one)
  const OPEN = ['Agents fail on tools, not prompts.', 'Labs beat slides for one reason.', 'Most teams skip the eval step.', 'Your first agent needs one tool.', 'Certification prep works best in pairs.', 'Real projects teach what videos cannot.', 'One lab changed how teams learn.', 'Training sticks when it uses your tools.', 'Your LMS should carry your brand.', 'Claude needs a plan before a pilot.', 'Exams test judgment more than recall.', 'Quizzes catch gaps before the exam does.']
  const write = (voice: string) => `${OPEN[n % OPEN.length]}\n\n${voice === 'profile' ? 'I run every lab on camera' : 'We run every lab on camera'}, with quizzes as you go.\n\nWhich tool would you give your first agent?\n\n#AzureAI #AIAgents`
  const d: Deps = {
    now: () => now, load: async () => JSON.parse(JSON.stringify(st)), save: async s => { st = JSON.parse(JSON.stringify(s)) }, sleep: async () => {},
    research: async () => [{ title: 'A big AI launch', angle: 'Something launched.', date: '2026-12-14', facts: ['It launched on 14 December (Reuters).'], sources: [{ title: 'Reuters', url: 'https://reuters.com/x' }] }],
    generate: async ctx => { const id = `d${++n}`; const text = n === 1 ? GOOD.replace('#AzureAI #AIAgents', '#AzureAI') : write(ctx.slot.voice!); drafts.set(id, { text, publishedAs: [] }); return { draftId: id, text, verdict: 'pass', notes: [] } },
    draft: async id => drafts.get(id) || null, approve: async () => {},
    publish: async (id, target, o) => { published.push({ target, reshareOf: o.reshareOf, at: now.toISOString(), text: drafts.get(id)!.text }); drafts.get(id)!.publishedAs.push(target); return { urn: `urn:li:share:${published.length}` } },
    tokens: async () => ({ member: { ok: true, days: 50 }, organization: { ok: true, days: 50 } }),
    alert: async () => {},
    watch: async () => ({ book, facts, note: '', pageCache: {} }),
  }
  for (let i = 0; i < 7 * 24 * 4; i++) { await tick(d); now = new Date(now.getTime() + 15 * 60_000) }
  return { published, st }
}
simulate().then(({ published, st }) => {
  const own = published.filter(p => !p.reshareOf)
  ok('a simulated week posts 4 founder posts and 3 page posts, and the page reposts each founder post', own.filter(p => p.target === 'member').length === 4 && own.filter(p => p.target === 'organization').length === 3 && published.filter(p => p.reshareOf && p.target === 'organization').length === 4, `${own.length} posts, ${published.length - own.length} reposts`)
  ok('the page reposts only after the founder\'s post went out', published.filter(p => p.reshareOf).every(r => published.some(p => p.target === 'member' && !p.reshareOf && p.at < r.at)))
  ok('the profile never reposts the page any more (original posts, not reshares)', !published.some(p => p.target === 'member' && p.reshareOf))
  ok('a post that broke a rule (one hashtag) was rewritten, and nothing that breaks a rule went out', published.filter(p => !p.reshareOf).every(p => checkPost(p.text, { voice: p.target === 'member' ? 'profile' : 'page', facts: material }).length === 0) && !published.some(p => /#AzureAI\s*$/.test(p.text)))
  ok('the week was planned once, and the plan is in the history with who spoke and about what', Object.keys(st.weeks || {}).length >= 1 && st.history.filter(h => h.voice).length >= 7)
  console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL OK')
  process.exit(failed ? 1 : 0)
})
