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
import { READER_CHECK, aboutTheWords, articleRules, lastLookInput, lastLookRules, postRules, readLastLook, selfTalk } from '@/lib/writing-rules'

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

weeklyChecks().catch(e => { console.error(e); failed++ }).finally(() => {
  console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL OK')
  process.exit(failed ? 1 : 0)
})

// ---- 10. The weekly plan (owner, 13 December 2026: "i need variety and planning and everything automated but follow the rules")
async function weeklyChecks() {
  const { nextProfileType, PROFILE_TYPES } = await import('@/lib/autopilot/weekly')
  const { placeWeek, assignPlan, markPublished } = await import('@/lib/autopilot/plan')
  const { mergeCourses, mergeCredentials, readTranscript, udemyCourseLinks, pageTitle, isUdemy } = await import('@/lib/autopilot/sources')
  const { emptyState, DEFAULT_CONFIG } = await import('@/lib/autopilot/types')
  const { postProblems, profileRules, pageRules, peerCheck, lastLookRules: llr } = await import('@/lib/writing-rules')
  const { factCodes, factSheetText, CERTIFICATIONS, LEARNING } = await import('@/data/fact-sheet')
  const { tick } = await import('@/lib/autopilot/engine')

  // The rotation
  const seq: string[] = []
  for (let i = 0; i < 40; i++) seq.push(nextProfileType(seq as any))
  ok('the profile never posts the same kind twice in a row', seq.every((t, i) => i === 0 || t !== seq[i - 1]), seq.slice(0, 8).join(', '))
  ok('news is at most one post in any three', seq.every((_, i) => seq.slice(i, i + 3).filter(t => t === 'news').length <= 1))
  ok('every kind comes round: course, partner, career, news', PROFILE_TYPES.every(t => seq.includes(t)))
  ok('a new course takes the next post, unless the last post was a course', nextProfileType(['news', 'partner'] as any, 'course') === 'course' && nextProfileType(['partner', 'course'] as any, 'course') !== 'course')
  ok('a preferred news post still waits for its turn in three', nextProfileType(['news', 'career'] as any, 'news') !== 'news')

  // The fact sheet
  ok('the fact sheet holds the 27 active certifications of the transcript', CERTIFICATIONS.length === LEARNING.activeCertifications, String(CERTIFICATIONS.length))
  ok('the fact sheet holds no certification number and no e-mail address', !/@|[A-Z0-9]{6}-[A-Z0-9]{4,}/.test(factSheetText()))
  ok('the writers are told to speak as the owner, for professionals, in plain text, under 180 words, 2 or 3 hashtags', /"I", "my"/.test(profileRules()) && /working AI or Microsoft professional/.test(profileRules()) && /Under 180 words/.test(profileRules()) && /2 or 3 hashtags/.test(profileRules()) && /never explain AI-103/.test(profileRules()))
  ok('the page speaks as "we"', /"we" and "our"/.test(pageRules()) && /speaks as one person/.test(peerCheck('page')))
  ok('the last look on the profile does not hold the first person, and lets a real offer through', !/The author speaks in the first person singular/.test(llr('LinkedIn post', 'profile')) && /not in the facts/.test(llr('LinkedIn post', 'profile')))
  ok('the old last look is unchanged for the blog', /first person singular/.test(llr('blog article')) && /called free/.test(llr('blog article')))

  // The gate in code
  const sheet = factSheetText()
  const facts = `${sheet}\nCourse name (use exactly): AI-103 Developing AI Apps and Agents on Azure.\nComplimentary access: anyone new can ask for up to 2 courses in full.`
  const codes = factCodes()
  const GOOD = `I passed AI-103 in August, then built the course I wish I had.\n\nIt covers agents on Azure, with every lab run on camera.\nIf you are new to the Learning Studio, you can ask for complimentary access to up to 2 courses.\n\nWhich lab would you start with?\n\n#AI103 #AzureAI`
  ok('a good profile post passes', postProblems(GOOD, { voice: 'profile', facts, codes }).length === 0, postProblems(GOOD, { voice: 'profile', facts, codes }).join(' | '))
  const bad = (name: string, text: string, o: Partial<Parameters<typeof postProblems>[1]> = {}) => ok(`the gate stops ${name}`, postProblems(text, { voice: 'profile', facts, codes, ...o }).length > 0)
  bad('bold letters', GOOD.replace('I passed AI-103', '𝗜 𝗽𝗮𝘀𝘀𝗲𝗱 AI-103'))
  bad('◆ and 💡', GOOD.replace('It covers', '◆ It covers'))
  bad('💡 alone', GOOD.replace('It covers', '💡 It covers'))
  bad('Markdown bold', GOOD.replace('It covers', '**It covers**'))
  bad('more than 180 words', GOOD.replace('It covers', `${'word '.repeat(180)}It covers`))
  bad('four hashtags', `${GOOD} #A #B`)
  bad('one hashtag', GOOD.replace(' #AzureAI', ''))
  bad('a link in the post', GOOD.replace('Which lab', 'See https://gennoor.com/studio. Which lab'))
  bad('a post that does not speak as me', GOOD.replace('I passed', 'We passed').replace('I wish I had', 'everyone wanted').replace('If you are', 'For anyone'))
  bad('a page post that says "I"', GOOD, { voice: 'page' })
  bad('an exam I never passed', GOOD.replace('AI-103 in August', 'AZ-305 in August'))
  bad('a number that is not in the facts', GOOD.replace('to up to 2 courses', 'to up to 5 courses'))
  bad('a price that is not in the facts', GOOD.replace('Which lab', 'It costs $9. Which lab'))
  bad('"free"', GOOD.replace('complimentary access', 'free access'))
  bad('a greeting as the first line', `Excited to share my new course!\n${GOOD}`)
  bad('a news post without what I would do', GOOD.replace('built the course I wish I had', 'read the news'), { news: true })
  ok('a news post with what I would do passes that rule', !postProblems(GOOD.replace('Which lab would you start with?', 'Here is what I would do this week: run one lab.'), { voice: 'profile', facts, codes, news: true }).some(p => /what I would do/.test(p)))
  bad('a partner post without the Claude Partner line word for word', GOOD, { partner: true })

  // The sources
  const t0 = new Date('2026-12-14T00:00:00Z')
  const found = [
    { id: 'studio:ai-103', source: 'studio' as const, title: 'AI-103 course', url: 'https://gennoor.com/studio/ai-103', code: 'AI-103', offers: ['paid', 'complimentary'] as ('paid' | 'complimentary')[], facts: ['It prepares you for the AI-103 exam.'], labs: ['Lab 1 - Build an agent'] },
    { id: 'studio:ai-500', source: 'studio' as const, title: 'AI-500 course', url: 'https://gennoor.com/studio/ai-500', code: 'AI-500', offers: ['paid', 'complimentary'] as ('paid' | 'complimentary')[], facts: ['It prepares you for the AI-500 exam.'], labs: [] },
    { id: 'claude-cert:x', source: 'claude-cert' as const, title: 'CCAS-F prep course', url: 'https://gennoor.com/claude/certifications/x', offers: [], facts: ['A prep course.'] },
  ]
  const first = mergeCourses(undefined, found, t0, { baseline: true, failed: [] })
  ok('on the first read nothing is "new": it is the catalogue', first.added.length === 0 && first.courses.every(c => !c.isNew))
  const extra = { id: 'udemy:/course/new-one', source: 'udemy' as const, title: 'A New Udemy Course', url: 'https://www.udemy.com/course/new-one/', offers: [], facts: ['A course on Udemy.'] }
  const second = mergeCourses(first.courses, [...found, extra], new Date(t0.getTime() + 86_400_000), { baseline: false, failed: [] })
  ok('a course that appears later is new', second.added.length === 1 && second.added[0].id === extra.id)
  ok('a source that could not be read keeps its courses', mergeCourses(second.courses, found, t0, { baseline: false, failed: ['udemy'] }).courses.some(c => c.id === extra.id))
  ok('a course a source no longer lists is dropped', !mergeCourses(second.courses, found, t0, { baseline: false, failed: [] }).courses.some(c => c.id === extra.id))
  const transcript = { certificationData: { legalName: 'SECRET NAME', mcid: '123', activeCertifications: [
    { name: 'Microsoft Certified: Azure AI Engineer Associate', certificationNumber: 'X1', dateEarned: '2022-05-15T00:00:00+00:00' },
    { name: 'Microsoft Certified: Brand New Thing Associate', certificationNumber: 'X2', dateEarned: '2027-01-05T00:00:00+00:00' },
  ], passedExams: [{ examNumber: 'AB-999', examDateTaken: '2027-01-05T08:00:00+00:00' }] }, contactEmail: 'someone@example.com' }
  const read = readTranscript(transcript)
  ok('the transcript is read into titles, codes and dates, and nothing else', read.length === 2 && read[1].code === 'AB-999' && !JSON.stringify(read).includes('SECRET') && !JSON.stringify(read).includes('X2') && !JSON.stringify(read).includes('@'))
  const creds = mergeCredentials(undefined, read, t0)
  ok('a certification already on the fact sheet is not new; one earned since is', creds.added.length === 1 && creds.added[0].code === 'AB-999')
  ok('Udemy links are judged by their host', isUdemy('https://www.udemy.com/course/x/') && !isUdemy('https://udemy.com.evil.io/course/x/') && !isUdemy('http://www.udemy.com/course/x/'))
  ok('course links and a title are read from a page', udemyCourseLinks('<a href="/course/ai-103-prep/">x</a><a href="https://www.udemy.com/course/ai-103-prep/">y</a>').length === 1 && pageTitle('<meta property="og:title" content="AI-103 Prep &amp; Labs | Udemy">') === 'AI-103 Prep & Labs')

  // Placing and planning a week
  const s = emptyState()
  s.catalog = { courses: second.courses, credentials: creds.credentials, baseline: true }
  // An old-style day already planned for today: its news posts that have not gone out are replaced
  s.days['2026-12-14'] = { date: '2026-12-14', researchAttempts: 1, researchedAt: 'x', slots: [{ id: '2026-12-14-1', date: '2026-12-14', at: '2026-12-14T03:00:00Z', kind: 'post', weekend: false, status: 'ready', genAttempts: 0, regens: 0, updatedAt: 'x', targets: { organization: { status: 'pending', at: 'x', attempts: 0 } } }] }
  const monday = new Date('2026-12-14T00:30:00Z') // 06:00 in India, a Monday
  const placed = placeWeek(s, monday)
  ok('the old daily news post of today is gone', !s.days['2026-12-14'].slots.some(x => x.id === '2026-12-14-1'))
  const prof = placed.filter(x => x.channel === 'member'), page = placed.filter(x => x.channel === 'organization')
  ok('a week has 4 profile posts and 3 page posts', prof.length === 4 && page.length === 3, `${prof.length} + ${page.length}`)
  ok('a profile post goes to the profile first, and the page reposts it later', prof.every(x => x.targets.member && x.targets.organization && Date.parse(x.targets.organization.at) > Date.parse(x.targets.member.at)))
  ok('a page post goes to the page only', page.every(x => x.targets.organization && !x.targets.member))
  ok('placing again places nothing twice', placeWeek(s, monday).length === 0)
  assignPlan(s, monday)
  const typed = placed.slice().sort((a, b) => a.at.localeCompare(b.at))
  const pt = typed.filter(x => x.channel === 'member').map(x => x.type!)
  ok('the new Udemy course takes the first profile post', typed.find(x => x.channel === 'member')!.subject === `course:${extra.id}`, pt.join(', '))
  ok('the new certification takes a profile post', typed.some(x => x.subject === 'cred:AB-999'))
  ok('the new course is announced on the page too', typed.some(x => x.channel === 'organization' && x.type === 'page-new-course' && x.subject === `course:${extra.id}`))
  ok('the profile week follows the rotation', pt.every((t, i) => i === 0 || t !== pt[i - 1]) && pt.filter(t => t === 'news').length <= 1, pt.join(', '))
  ok('every post but the news has its subject and facts now', typed.every(x => x.type === 'news' ? !x.topic : !!x.topic?.facts?.length && !!x.topic.sources[0]?.url))
  const promos = typed.filter(x => x.subject?.startsWith('course:') && x.type !== 'page-new-course')
  ok('no course is promoted twice in a week (a new course is also announced on the page)', new Set(promos.map(x => x.subject)).size === promos.length)
  ok('the page writes a lab post when a course has labs', typed.some(x => x.type === 'page-lab') || page.length < 3, typed.filter(x => x.channel === 'organization').map(x => x.type).join(', '))
  const pc = s.catalog.courses.find(c => c.id === 'studio:ai-103')!
  markPublished(s, { ...typed[0], subject: 'course:studio:ai-103', offer: 'paid', channel: 'member' }, 'member', monday)
  ok('after a course post the other offer comes next', pc.lastOffer === 'paid' && (await import('@/lib/autopilot/weekly')).pickOffer(pc) === 'complimentary')

  // A whole week with fake LinkedIn and fake models: what goes out, in what order, and what never does
  const published: { slot: string; target: string; reshareOf?: string; plain?: boolean }[] = []
  let clock = new Date('2026-12-14T00:00:00Z')
  const st = emptyState()
  st.catalog = { courses: first.courses, credentials: [], baseline: true }
  let writes = 0
  const makeDeps = (writer: (slot: any) => string) => ({
    now: () => clock, load: async () => JSON.parse(JSON.stringify(st)), save: async (x: any) => { Object.assign(st, JSON.parse(JSON.stringify(x))) }, sleep: async () => {},
    research: async () => [{ title: 'A big agent launch', angle: 'Something launched.', date: clock.toISOString().slice(0, 10), facts: ['A vendor launched an agent service on 14 December.'], sources: [{ title: 'News', url: 'https://example.com/n' }] }],
    generate: async (ctx: any) => { writes++; return { draftId: `d-${ctx.slot.id}`, text: writer(ctx.slot), verdict: 'pass' as const, notes: [] } },
    draft: async () => ({ text: 'x', publishedAs: [] }), approve: async () => {},
    publish: async (id: string, target: any, o: any) => { published.push({ slot: id, target, reshareOf: o.reshareOf, plain: o.plain }); return { urn: `urn:${id}:${target}` } },
    tokens: async () => ({ member: { ok: true, days: 50 }, organization: { ok: true, days: 50 } }),
    alert: async () => {}, lastLook: async () => ({ ok: true, notes: [] }),
  })
  const OPEN = ['Monday started with a broken lab.', 'Rain in Mumbai, and a quiet desk.', 'Tea first, then the exam blueprint.', 'Trains are late, the demo is not.', 'Sunday reading: agent memory.', 'A learner asked something sharp.', 'Three windows open, one decision.', 'Midnight debugging taught patience.', 'Whiteboards beat slides for this.', 'Quiet weeks hide the best work.', 'Coffee went cold during the review.', 'Old notebooks still answer questions.', 'Feedback arrived before breakfast.', 'Small teams move surprisingly fast.', 'Every course starts with one question.', 'Labs fail so learners do not.']
  let n = 0
  const write = (slot: any) => `${OPEN[n++ % OPEN.length]}\n` + (slot.channel === 'organization'
    ? `We just opened a lab you can follow step by step.\n\nOur courses run every lab on camera.\n\nWhich lab should we film next?\n\n#AzureAI #Learning`
    : slot.type === 'partner' ? `Gennoor is Certified in the Claude Partner Network.\n\nI help teams put Claude to work, one process at a time.\n\nWhat would you automate first?\n\n#ClaudeAI #Automation`
    : slot.type === 'news' ? `A vendor launched an agent service this week.\n\nHere is what I would do: try it on one task.\n\nWhat would you test first?\n\n#AIAgents #News`
    : `I built this course after passing AI-103.\n\nEvery lab runs on camera.\n\nWhich lab would you start with?\n\n#AI103 #AzureAI`)
  const good = makeDeps(write)
  while (clock < new Date('2026-12-21T00:00:00Z')) { await tick(good as any, {}); clock = new Date(clock.getTime() + 15 * 60_000) }
  const toMember = published.filter(p => p.target === 'member'), toPage = published.filter(p => p.target === 'organization')
  ok('in a week the profile posts 4 times', toMember.length === 4, String(toMember.length))
  ok('the page reposts each profile post and writes 3 of its own (no daily news)', toPage.filter(p => p.reshareOf).length === 4 && toPage.filter(p => !p.reshareOf).length === 3, `${toPage.filter(p => p.reshareOf).length} reposts, ${toPage.filter(p => !p.reshareOf).length} own`)
  ok('every page repost points at the profile post', toPage.filter(p => p.reshareOf).every(p => p.reshareOf === `urn:${p.slot}:member`))
  ok('everything goes out as written, with no restyling step', published.every(p => p.plain === true))

  // A writer that keeps breaking the rules: nothing goes out
  published.length = 0
  clock = new Date('2026-12-21T00:00:00Z')
  for (const k of Object.keys(st)) delete (st as any)[k]
  Object.assign(st, emptyState(), { catalog: { courses: first.courses, credentials: [], baseline: true } })
  const rulebreaker = makeDeps(() => `💡 **Excited to announce** our new course!\n\nIt is free. https://gennoor.com\n\n#A #B #C #D`)
  while (clock < new Date('2026-12-28T00:00:00Z')) { await tick(rulebreaker as any, {}); clock = new Date(clock.getTime() + 15 * 60_000) }
  ok('a post that breaks the rules after every rewrite is held, and nothing of it is published', published.length === 0 && Object.values(st.days).flatMap(d => d.slots).filter(x => x.date >= '2026-12-21' && x.status === 'held').length >= 6, `${published.length} published`)
}
