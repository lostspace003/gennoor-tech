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
import { HOOK_RULES, PILLARS, POST_FORMATS, buildBrief, echoedHook, firstLine, formatOf, freshEnough, pagePillar, pillarOf, pillarsFor, profilePillar } from '@/lib/autopilot/variety'
import { ownIdeas, restingKeys } from '@/lib/autopilot/own-ideas'
import { applyAction, planDay, slotsFor, tick, toPlan2, type Deps } from '@/lib/autopilot/engine'
import { DEFAULT_CONFIG, PLAN_VERSION, emptyState, type State, type TopicIdea } from '@/lib/autopilot/types'
import { RECORD_CODES, factSheet } from '@/data/linkedin-record'
import { plainForLinkedIn } from '@/lib/linkedin-format'
import { PROFILE_CHECK, READER_CHECK, aboutTheWords, articleRules, lastLookInput, lastLookRules, pageRules, postRules, profileProblems, profileRules, readLastLook, selfTalk } from '@/lib/writing-rules'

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

// ---- 6. The plan of 13 December 2026: the profile first and mostly career, the page's own course posts
// The owner: "Mostly career and certification posts. News at most one post in three", "3 or 4 posts a week",
// "Stop the daily news on the page", "2 or 3 posts a week of its own".
const profileRun: string[] = []
for (let i = 0; i < 24; i++) profileRun.push(profilePillar(profileRun))
ok('profile news is at most one post in three, in every run of three', profileRun.every((_, i) => profileRun.slice(i, i + 3).filter((p) => p === 'profile-news').length <= 1), profileRun.slice(0, 8).join(', '))
ok('profile posts are mostly career and certification: half are exams, three in four are career or courses built', profileRun.filter((p) => p === 'career').length >= profileRun.length / 2 && profileRun.filter((p) => p !== 'profile-news').length >= profileRun.length * 0.75, `${profileRun.filter((p) => p === 'career').length} of ${profileRun.length}`)
ok('the profile also writes about the courses built, and has news', profileRun.includes('learning') && profileRun.includes('profile-news'))
ok('the page takes a course and a lab in turn, and a new course first when there is one', pagePillar([]) === 'course' && pagePillar(['course']) === 'lab' && pagePillar(['lab']) === 'course' && pagePillar(['lab'], true) === 'new-course')
const weekDates = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'] // Sunday to Saturday
const weekPlan = weekDates.map((d) => slotsFor(d, DEFAULT_CONFIG))
const perWeek = (a: string) => weekPlan.flat().filter((x) => x.audience === a).length
ok('3 or 4 profile posts a week by default', perWeek('profile') >= 3 && perWeek('profile') <= 4, `${perWeek('profile')}`)
ok('2 or 3 company page posts of its own a week', perWeek('page') >= 2 && perWeek('page') <= 3, `${perWeek('page')}`)
ok('no day has the page posting news: every slot is a profile post or a page course post', weekPlan.flat().every((x) => x.audience === 'profile' || x.audience === 'page'))
ok('the new streams exist, with formats that exist, and say who posts them', ['career', 'learning', 'profile-news', 'course', 'lab', 'new-course'].every((k) => { const p = pillarOf(k); return !!p && !!p.audience && p.formats.every((f) => !!formatOf(POST_FORMATS, f)) }))
ok('only the profile news is researched on the web; career, learning, courses and labs come from our own record', ['career', 'learning', 'course', 'lab', 'new-course'].every((k) => pillarOf(k)?.own) && !pillarOf('profile-news')?.own)
ok('a news story for the profile older than five days is dropped', freshEnough({ date: '2026-12-09' }, pillarOf('profile-news'), '2026-12-13') && !freshEnough({ date: '2026-12-07' }, pillarOf('profile-news'), '2026-12-13'))
ok('the news streams of the old plan are still there for the research', PILLARS.filter((p) => p.news).map((p) => p.key).join() === 'top-story,agents,ml-research,industries,ethics,governance,ai-news,profile-news', PILLARS.filter((p) => p.news).map((p) => p.key).join())
const nowDec = new Date('2026-12-13T00:00:00Z')
const career = ownIdeas('career', new Set(), nowDec)
ok('career ideas are exams on the record, each with a key and facts', career.length > 0 && career.every((i) => i.own && i.key && i.facts?.length && i.facts.every((f) => !/undefined/.test(f))), career.map((i) => i.key).join(', '))
ok('an exam posted about this month rests', !ownIdeas('career', restingKeys([{ at: '2026-12-01T00:00:00Z', pillar: 'career', key: career[0].key }], nowDec), nowDec).some((i) => i.key === career[0].key))
ok('every exam named in a career idea is on the record', career.every((i) => (i.facts || []).every((f) => [...f.matchAll(/\b([A-Z]{2,3}-\d{3,4})\b/g)].every((m) => RECORD_CODES.has(m[1])))))
const courseIdeas = ownIdeas('course', new Set(), nowDec, 20), labIdeas = ownIdeas('lab', new Set(), nowDec, 20)
ok('page ideas carry the course link for the first comment', [...courseIdeas, ...labIdeas].every((i) => i.sources[0]?.url.startsWith('https://gennoor.com/')), `${courseIdeas.length} courses, ${labIdeas.length} labs`)
ok('a lab idea names its real steps', labIdeas.length > 0 && labIdeas.every((i) => /Its steps: .+;/.test(i.facts?.[1] || '')))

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

// ---- 10. The profile speaks as the owner, from the fact sheet, in plain text (owner, 13 December 2026)
const facts = factSheet(), forProfile = profileRules(facts)
ok('the profile writer is given the fact sheet, with the real exams and courses', forProfile.includes("THE OWNER'S REAL RECORD") && /AI-500/.test(forProfile) && /AI-103: Build and Ship AI Agents/.test(forProfile) && /Microsoft Certified Trainer/.test(forProfile))
ok('the fact sheet is short', facts.length < 4_000 && forProfile.length < 20_000, `${facts.length}, ${forProfile.length}`)
ok('the profile speaks as "I", to working professionals and students, and does not explain exam names', /Speak as "I"/.test(forProfile) && /working AI or Microsoft professional/.test(forProfile) && /Do not explain those/.test(forProfile) && !/Never the first person singular/.test(forProfile))
ok('the profile may say about the owner only what is on the fact sheet', /use ONLY the fact sheet/.test(forProfile) && /Trainings delivered/.test(facts))
ok('the profile rules ask for plain text, under 180 words, 2 or 3 hashtags', /Plain text only/.test(forProfile) && /Under 180 words/.test(forProfile) && /2 or 3 hashtags/.test(forProfile))
ok('news on the profile always says what I would do about it', /what I would do about it/.test(forProfile) && /what I would do/.test(formatOf(POST_FORMATS, 'news-i-would-do')?.guide || ''))
ok('"free" is still forbidden on the profile until the owner decides', /Nothing of ours is called "free"/.test(forProfile))
ok('the profile reviewer does not flag "I" or exam names, and checks the fact sheet', /never flag it/.test(PROFILE_CHECK) && /not on the fact sheet/.test(PROFILE_CHECK) && PROFILE_CHECK.length < 6_000)
const lookProfile = lastLookRules('LinkedIn post', 'profile')
ok('the last look on the profile does not hold a post for "I"', !/2\. The author speaks in the first person singular/.test(lookProfile) && /Speaking as "I" is right here/.test(lookProfile) && /first person singular/.test(lastLookRules('LinkedIn post')))
ok('the page speaks as "we"', /"we"/.test(pageRules()) && /The company speaks as "we"/.test(pageRules()))
const styled = `${boldText('I passed AI-500 last week.')}\n\n◆ What it tests\n💡 Read the case study twice.\n▪ one\n▪ two\n\n#AI500 #AzureAI #MicrosoftCertified #Extra`
const plain = plainForLinkedIn(styled)
ok('a profile post goes out with no bold letters, no ◆, no 💡, and at most 3 hashtags', plain.startsWith('I passed AI-500 last week.') && !/[◆▪💡]/u.test(plain) && plain.endsWith('#AI500 #AzureAI #MicrosoftCertified') && plain.includes('- one') && plain.includes('\nRead the case study twice.'), JSON.stringify(plain))
ok('plainForLinkedIn() run twice gives the same text', plainForLinkedIn(plain) === plain)
ok('code sees a long post, the wrong number of hashtags and styled letters', profileProblems(`${'word '.repeat(185)}#AI102 #AzureAI`).length === 1 && profileProblems('Short post.\n\n#One').length === 1 && profileProblems(`${boldText('Hi')} there #AI102 #AzureAI`).length === 1 && profileProblems('Plain and short.\n\n#AI102 #AzureAI').length === 0)

// ---- 11. The saved settings move to the new plan once, and the page's daily news stops
const old: State = { ...emptyState(), config: { ...DEFAULT_CONFIG, weekdaySlots: [{ time: '08:30', kind: 'post' }, { time: '17:30', kind: 'post' }], weekendSlots: [{ time: '09:30', kind: 'post' }], profileMode: 'reshare', planVersion: undefined, dailyMax: 4 } }
old.days['2026-12-13'] = { date: '2026-12-13', researchAttempts: 1, slots: [
  { id: '2026-12-13-1', date: '2026-12-13', at: '2026-12-13T03:00:00Z', kind: 'post', weekend: true, status: 'ready', genAttempts: 0, regens: 0, updatedAt: '', targets: { organization: { status: 'pending', at: '', attempts: 0 }, member: { status: 'pending', at: '', attempts: 0 } } },
] }
old.days['2026-12-12'] = { date: '2026-12-12', researchAttempts: 1, slots: [
  { id: '2026-12-12-1', date: '2026-12-12', at: '2026-12-12T03:00:00Z', kind: 'post', weekend: true, status: 'done', genAttempts: 0, regens: 0, updatedAt: '', targets: { organization: { status: 'done', at: '', attempts: 0 } } },
] }
toPlan2(old, new Date('2026-12-13T01:00:00Z'))
ok('the old times are replaced by the profile and page slots', old.config.planVersion === PLAN_VERSION && old.config.profileMode === 'own' && [...old.config.weekdaySlots, ...old.config.weekendSlots].every((x) => x.audience && x.days?.length))
ok('today, planned on the old plan and not posted, is planned again', !old.days['2026-12-13'])
ok('yesterday, already posted, is kept as it was', old.days['2026-12-12']?.slots[0].status === 'done')

// ---- 12. A week run through the engine: approval, the profile first, the page's one-line repost
const posted: { target: string; reshareOf?: string; at: string }[] = []
const researched: string[][] = []
let clock = new Date('2026-12-14T00:00:00Z') // Monday, 05:30 in India
let state: State = { ...emptyState(), config: { ...DEFAULT_CONFIG } }
const deps: Deps = {
  now: () => clock, load: async () => JSON.parse(JSON.stringify(state)), save: async (x) => { state = JSON.parse(JSON.stringify(x)) }, sleep: async () => {},
  research: async (ctx) => { researched.push(ctx.pillars || []); return (ctx.pillars || []).flatMap((p) => [1, 2, 3].map((n): TopicIdea => ({ title: `A news story ${n} for ${p} on ${ctx.date}`, angle: 'x', pillar: p, format: 'news-i-would-do', date: ctx.date, heat: 5, sources: [{ title: 's', url: 'https://example.com/a' }] }))) },
  generate: async ({ slot }) => ({ draftId: `d-${slot.id}`, text: slot.audience === 'profile' ? 'I passed AI-500 in October. Here is what it tests.\n\nShort and plain.\n\n#AI500 #AzureAI' : 'We teach this course.\n\n#AzureAI #AIAgents', verdict: 'pass', notes: [] }),
  draft: async (id) => ({ text: 'x', publishedAs: posted.filter((p) => p.at === id).map((p) => p.target as 'member' | 'organization') }),
  approve: async () => {}, publish: async (id, target, o) => { posted.push({ target, reshareOf: o.reshareOf, at: id }); return { urn: `urn:li:share:${target}-${id}` } },
  tokens: async () => ({ member: { ok: true, days: 50 }, organization: { ok: true, days: 50 } }), alert: async () => {},
}
const run = async (iso: string) => { clock = new Date(iso); return tick(deps) }
;(async () => {
  await run('2026-12-14T00:00:00Z') // Monday 05:30 IST: plan and draft the 08:30 profile post
  const mon = state.days['2026-12-14']
  ok('Monday has one profile post, drafted and waiting', mon?.slots.length === 1 && mon.slots[0].audience === 'profile' && mon.slots[0].status === 'ready', JSON.stringify(mon?.slots.map((x) => [x.audience, x.status, x.pillar])))
  ok('Monday is planned once, not again at the next tick', (await run('2026-12-14T00:15:00Z'), state.history.filter((h) => h.slotId === '2026-12-14-1').length === 1))
  ok('our own streams need no web search', researched.every((r) => r.every((p) => p === 'profile-news')))
  await run('2026-12-14T03:05:00Z') // 08:35 IST, past its time
  ok('a profile post never goes out without the owner\'s approval, even in auto mode', posted.length === 0 && state.config.mode === 'auto')
  applyAction(state, '2026-12-14-1', 'approve', clock)
  await run('2026-12-14T03:10:00Z')
  ok('once approved, the profile posts its own post, not a repost', posted.length === 1 && posted[0].target === 'member' && !posted[0].reshareOf, JSON.stringify(posted))
  await run('2026-12-14T03:30:00Z')
  ok('the page waits before reposting', posted.length === 1)
  await run('2026-12-14T04:45:00Z')
  ok('then the page reposts the profile post', posted.length === 2 && posted[1].target === 'organization' && posted[1].reshareOf === 'urn:li:share:member-d-2026-12-14-1', JSON.stringify(posted[1]))
  await run('2026-12-15T00:00:00Z') // Tuesday: the page's own post
  const tue = state.days['2026-12-15']
  ok('Tuesday has the page\'s own post about a course, posted by the page only', tue?.slots.length === 1 && tue.slots[0].audience === 'page' && ['course', 'lab', 'new-course'].includes(tue.slots[0].pillar || '') && !tue.slots[0].targets.member, JSON.stringify(tue?.slots.map((x) => [x.pillar, Object.keys(x.targets)])))
  await run('2026-12-15T07:35:00Z') // 13:05 IST
  ok('a page post goes out by itself in auto mode, as a post of its own', posted.length === 3 && posted[2].target === 'organization' && !posted[2].reshareOf)
  for (const d of ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']) await run(`${d}T00:00:00Z`)
  const profileSlots = Object.values(state.days).flatMap((d) => d.slots).filter((x) => x.audience === 'profile')
  const streams = profileSlots.sort((a, b) => a.at.localeCompare(b.at)).map((x) => x.pillar)
  ok('over two weeks the profile is mostly career, news at most one in three', streams.every((_, i) => streams.slice(i, i + 3).filter((p) => p === 'profile-news').length <= 1) && streams.filter((p) => p === 'career').length >= streams.length / 2, streams.join(', '))
  ok('nothing was planned on Sunday', !state.days['2026-12-20']?.slots.length)
  console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL OK')
  process.exit(failed ? 1 : 0)
})()
