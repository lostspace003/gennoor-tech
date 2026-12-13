/**
 * The checks that would have caught the autopilot failure of 12 and 13 November 2026, when no post could be
 * written for two days: the list of recent opening lines (kept in Unicode bold, where one letter is two units)
 * was cut in the middle of a letter, and the request that carried it was refused.
 *
 *   npx tsx scripts/autopilot-check.ts          must end with ALL OK
 *
 * It reads no secret and calls nothing: it only runs the pure functions the autopilot uses to build what it sends,
 * and (section 13) a week of the autopilot itself with made-up writers and a LinkedIn that only records.
 * Run it before every pull request that touches src/lib/autopilot, src/lib/safe-text.ts or the writing rules.
 */
import { cut, hasBrokenLetter, safeJson, wellFormed } from '@/lib/safe-text'
import { toBold as boldText } from '@/lib/linkedin-format'
import { HOOK_RULES, PILLARS, POST_FORMATS, buildBrief, echoedHook, firstLine, formatOf, freshEnough, pillarOf, pillarsFor } from '@/lib/autopilot/variety'
import { PAGE_CHECK, PROFILE_CHECK, READER_CHECK, aboutTheWords, articleRules, firstPersonSingular, lastLookInput, lastLookRules, pageRules, plainPostProblems, postRules, profileRules, readLastLook, selfTalk } from '@/lib/writing-rules'
import { plainForLinkedIn } from '@/lib/linkedin-format'
import { dayEntries, newsAllowed, pickPromo, pickRecordFact } from '@/lib/autopilot/variety'
import { recordFacts, recordText } from '@/lib/autopilot/record'
import { credentials, learnStats } from '@/data/credentials'
import { allPromotions, websiteCourses } from '@/data/course-promotions'
import { applyAction, tick, type Deps } from '@/lib/autopilot/engine'
import { DEFAULT_CONFIG, emptyState, type Slot, type State, type TargetKey } from '@/lib/autopilot/types'
import { zonedToUtc } from '@/lib/autopilot/time'
import { plainRequest, promoText } from '@/lib/autopilot/live'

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

// ---- 10. The profile and the page (owner, 13 December 2026: the Claude Duet posts did about 30 times better)
const rec = recordText()
const prof = profileRules('career', rec)
ok('the profile speaks as "I" to working professionals and students, and does not explain exam names', /first person: "I"/.test(prof) && /students/.test(prof) && /Never explain an exam code or a product name/.test(prof))
ok('the profile may use only the record, and the record is given', /Every claim about yourself comes from the RECORD/.test(prof) && prof.includes('AI-500') && prof.includes(`${learnStats.examsPassed} exams passed`))
ok('every Microsoft and GitHub credential is in the record, with its date', credentials.every((c) => rec.includes(c.code) && rec.includes(String(new Date(`${c.earned}T00:00:00Z`).getUTCFullYear()))), `${recordFacts().length} facts`)
ok('the profile post is plain text, under 180 words, 2 or 3 hashtags', /Plain text only/.test(prof) && /Under 180 words/.test(prof) && /Two or three hashtags/.test(prof))
ok('a news post on the profile is "what I would do about it"', /What I would do about it/.test(profileRules('news', rec)))
ok('the page speaks as "we", never "I", and puts the link in the first comment', /as "we"\. Never "I"/.test(pageRules()) && /first comment/.test(pageRules()))
ok('the rules for everything else still forbid "free" and a price', /Nothing of ours is called "free"/.test(postRules()))
ok('a course post may say complimentary or a price only from the offer given', /ONLY when the COURSE facts carry that offer/.test(prof) && /said exactly as given/.test(pageRules()))
const good = 'I passed AI-500 on 3 October.\n\nIt took six weeks of evenings.\n\nWhich exam are you preparing for next?\n\n#AI500 #MicrosoftCertified'
ok('a plain post of the right size passes the code checks', plainPostProblems(good, 180).length === 0, plainPostProblems(good, 180).join(' | '))
ok('bold letters, ◆, 💡, too many words and too many hashtags are each caught', plainPostProblems(`${boldText('I passed')} ◆ 💡 ${'word '.repeat(190)} #A #B #C #D`, 180).length === 4)
ok('"I" is found outside quotes, and not inside them or in a word', firstPersonSingular('Here is what I would do.') && !firstPersonSingular('Type "I am new here" into the box. Image and AI.'))
const lookProfile = lastLookRules('LinkedIn post', { voice: 'profile' }), lookOffer = lastLookRules('LinkedIn post', { voice: 'page', offer: true })
ok('the last look does not hold a profile post for "I"', /first person \("I", "my"\) is correct here/.test(lookProfile) && !/The author speaks in the first person singular/.test(lookProfile))
ok('the last look lets "complimentary" through on a course post with an offer, and holds a made-up one', /"Complimentary" or the price the writer was given is fine/.test(lookOffer) && /not the offer the writer was given/.test(lookOffer))
ok('the last look of a company post still holds "I" and "free"', /speaks in the first person singular/.test(lastLookRules('LinkedIn post')) && /called free, or a price/.test(lastLookRules('LinkedIn post')))
ok('the rules still fit what the service accepts', prof.length < 20_000 && PROFILE_CHECK.length < 6_000 && PAGE_CHECK.length < 6_000, `${prof.length}`)

// ---- 11. No restyling
const restyled = `${boldText('I passed AI-500.')}\n\n◆ What it took\n▪ 40 hours 💡\n**Key**: practice.\n\n#AI500 #Azure #MicrosoftCertified #Extra`
const plainOut = plainForLinkedIn(restyled)
ok('plainForLinkedIn() undoes bold, symbols and emoji, and keeps 3 hashtags', plainOut === 'I passed AI-500.\n\n- What it took\n- 40 hours\nKey: practice.\n\n#AI500 #Azure #MicrosoftCertified', JSON.stringify(plainOut))
ok('plainForLinkedIn() is the same when run twice', plainForLinkedIn(plainOut) === plainOut)

// ---- 12. The week
const week2 = [0, 1, 2, 3, 4, 5, 6].map((d) => dayEntries(d, DEFAULT_CONFIG))
const prof7 = week2.flat().filter((e) => e.audience === 'member'), page7 = week2.flat().filter((e) => e.audience === 'organization')
ok('the profile has 3 or 4 posts a week, mostly career, at most one news', prof7.length >= 3 && prof7.length <= 4 && prof7.filter((e) => e.stream === 'career').length >= 2 && prof7.filter((e) => e.stream === 'news').length <= 1, prof7.map((e) => e.stream).join(','))
ok('the page has 2 or 3 posts of its own a week, a course or a lab, and no news', page7.length >= 2 && page7.length <= 3 && page7.every((e) => ['course', 'lab'].includes(e.stream)))
ok('a switched-off target has no posts', dayEntries(1, { ...DEFAULT_CONFIG, targets: { member: false, organization: true } }).every((e) => e.audience === 'organization'))
const H = (streams: string[]) => streams.map((st, i) => ({ at: `2026-12-0${i + 1}T00:00:00Z`, audience: 'member' as const, stream: st as 'career' }))
ok('news is never one post in three or more', !newsAllowed(H([])) && !newsAllowed(H(['career', 'news'])) && !newsAllowed(H(['career', 'career', 'news', 'career'])) && newsAllowed(H(['career', 'career'])) && newsAllowed(H(['news', 'career', 'career', 'career', 'career'])))
const facts = [{ key: 'a', line: 'A' }, { key: 'b', line: 'B' }, { key: 'c', line: 'C' }]
ok('a career post takes a fact never used, then the one used longest ago', pickRecordFact(facts, [{ at: '2026-12-01', recordKey: 'a' }])?.key === 'b' && pickRecordFact(facts, [{ at: '2026-12-03', recordKey: 'a' }, { at: '2026-12-01', recordKey: 'b' }, { at: '2026-12-02', recordKey: 'c' }])?.key === 'b')
const PROMOS = [
  { key: 'x', type: 'course' as const, status: 'available' as const, offers: [{ kind: 'complimentary' }, { kind: 'paid' }] },
  { key: 'y', type: 'course' as const, status: 'upcoming' as const },
  { key: 'z', type: 'course' as const, status: 'available' as const, offers: [{ kind: 'complimentary', until: '2026-01-01' }] },
]
ok('an upcoming course comes first', pickPromo(PROMOS, [], 'course', '2026-12-14')?.promo.key === 'y')
const r1 = pickPromo(PROMOS, [{ at: '1', promo: 'y' }, { at: '2', promo: 'z' }], 'course', '2026-12-14')
const r2 = pickPromo(PROMOS, [{ at: '1', promo: 'y' }, { at: '2', promo: 'z' }, { at: '3', promo: 'x', offer: r1?.offer }], 'course', '2026-12-14', ['y', 'z'])
ok('a course\'s offers take turns: sometimes complimentary, sometimes paid', r1?.promo.key === 'x' && r2?.promo.key === 'x' && r1.offer !== r2.offer && [r1.offer, r2.offer].sort().join() === '0,1')
ok('an offer past its last day is not used', pickPromo([PROMOS[2]], [], 'course', '2026-12-14')?.offer === undefined)
ok('a lab post takes a course when there is no lab', pickPromo(PROMOS, [], 'lab', '2026-12-14')?.promo.type === 'course')
ok('nothing to promote is nothing, not a guess', pickPromo([], [], 'course', '2026-12-14') === null)
ok('every promoted link is on gennoor.com or udemy.com', allPromotions().every((p) => ['gennoor.com', 'www.udemy.com', 'udemy.com'].includes(new URL(p.url).hostname) && (p.offers || []).every((o) => !o.url || ['gennoor.com', 'www.udemy.com', 'udemy.com'].includes(new URL(o.url).hostname))), `${allPromotions().length} courses`)
ok('a course post with no offer is told to say nothing about price', /NO OFFER: say nothing about price/.test(promoText({ key: 'k', where: 'website', type: 'course', title: 'T', status: 'available', url: 'https://gennoor.com/x' })))
ok('a course post with an offer is given it word for word', promoText(websiteCourses()[0], 0).includes(websiteCourses()[0].offers![0].text))

// ---- 13. A week of the autopilot, with nothing sent anywhere
async function simulatedWeek() {
  const at = (date: string, hhmm: string) => zonedToUtc(date, hhmm, 'Asia/Kolkata')
  const store: { s: State } = { s: { ...emptyState(), config: { ...DEFAULT_CONFIG } } }
  const w = { now: at('2026-12-14', '05:10'), published: [] as { id: string; t: TargetKey; reshareOf?: string }[], alerts: [] as string[], gen: 0, slots: [] as Slot[] }
  const POST = 'I passed AI-500 on 3 October.\n\nIt took six weeks of evenings.\n\nWhich exam are you preparing for next?\n\n#AI500 #MicrosoftCertified'
  const OPENINGS = ['Six weeks of evenings went into one exam.', 'Our multi-agent course has a new home.', 'Practice tests changed how I study.', 'Students keep asking which certification comes first.', 'Regulators moved faster than expected this month.', 'A lab beats a lecture for agents.', 'Fabric surprised me twice last year.']
  const d: Deps = {
    now: () => w.now, load: async () => JSON.parse(JSON.stringify(store.s)), save: async (x) => { store.s = JSON.parse(JSON.stringify(x)) }, sleep: async () => {},
    research: async () => [{ title: 'A new AI rule', angle: 'a', date: '2026-12-19', sources: [{ title: 's', url: 'https://example.com/s' }] }],
    generate: async ({ slot }) => { w.gen++; w.slots.push(slot); return { draftId: `d${w.gen}`, text: `${OPENINGS[(w.gen - 1) % OPENINGS.length]}\n\n${POST}`, verdict: 'pass', notes: [] } },
    draft: async (id) => ({ text: POST, publishedAs: w.published.filter((p) => p.id === id).map((p) => p.t) }),
    approve: async () => {},
    publish: async (id, t, o) => { w.published.push({ id, t, reshareOf: o.reshareOf }); return { urn: `urn:li:share:${id}-${t}` } },
    tokens: async () => ({ organization: { ok: true, days: 30 }, member: { ok: true, days: 30 } }),
    alert: async (subject) => { w.alerts.push(subject) },
    record: () => recordFacts(), promotions: () => allPromotions(), links: () => '',
  }
  const run = async (date: string, hhmm: string) => { w.now = at(date, hhmm); await tick(d) }
  const day = (date: string) => store.s.days[date]
  // A slot planned the old way on Sunday (the page's daily news) is not posted after this change.
  store.s.days['2026-12-13'] = { date: '2026-12-13', researchAttempts: 1, researchedAt: '2026-12-13T00:00:00Z', slots: [{ id: '2026-12-13-2', date: '2026-12-13', at: at('2026-12-13', '17:00').toISOString(), kind: 'post', weekend: true, status: 'ready', draftId: 'old', approved: true, genAttempts: 0, regens: 0, updatedAt: '', targets: { organization: { status: 'pending', at: at('2026-12-13', '17:00').toISOString(), attempts: 0 } } }] }
  await run('2026-12-14', '05:10')
  ok('a slot planned the old way is skipped, not posted', day('2026-12-13').slots[0].status === 'skipped' && !w.published.some((p) => p.id === 'old'))
  const mon = day('2026-12-14').slots
  ok('Monday: one profile career post, reposted by the page two hours later', mon.length === 1 && mon[0].audience === 'member' && mon[0].stream === 'career' && !!mon[0].topic?.recordKey && Date.parse(mon[0].targets.organization!.at) - Date.parse(mon[0].targets.member!.at) === 120 * 60_000)
  ok('the plan is made once a day, not again at the next check', (await (async () => { const id = mon[0].topic?.title; await run('2026-12-14', '05:25'); return day('2026-12-14').slots[0].topic?.title === id })()))
  await run('2026-12-14', '05:40')
  ok('the profile post is written ahead and you are asked to approve it', day('2026-12-14').slots[0].status === 'ready' && w.alerts.some((a) => /Approve your profile post/.test(a)))
  await run('2026-12-14', '08:31')
  ok('even with auto-publish on, nothing goes out in your name before you approve it', w.published.length === 0)
  applyAction(store.s, day('2026-12-14').slots[0].id, 'approve', at('2026-12-14', '08:40'))
  await run('2026-12-14', '08:45')
  ok('once approved, the profile posts its own post', w.published.length === 1 && w.published[0].t === 'member' && !w.published[0].reshareOf)
  await run('2026-12-14', '10:50')
  ok('the page reposts the profile post (a repost, with the profile post as its parent)', w.published.length === 2 && w.published[1].t === 'organization' && w.published[1].reshareOf === 'urn:li:share:d1-member')
  ok('the slot is done', day('2026-12-14').slots[0].status === 'done')
  await run('2026-12-15', '05:10'); await run('2026-12-15', '07:10'); await run('2026-12-15', '11:01')
  const tue = day('2026-12-15').slots
  ok('Tuesday: the page\'s own course post, as "we", goes out by itself in auto mode', tue.length === 1 && tue[0].audience === 'organization' && tue[0].stream === 'course' && !!tue[0].promo && w.published.some((p) => p.t === 'organization' && p.id === tue[0].draftId && !p.reshareOf))
  ok('it is not reposted to the profile', !tue[0].targets.member)
  // Wednesday's profile post is never approved: the page has nothing to repost.
  await run('2026-12-16', '05:10'); await run('2026-12-16', '07:10'); await run('2026-12-16', '12:00')
  ok('an unapproved profile post never goes out, and neither does its repost', !w.published.some((p) => p.id === day('2026-12-16').slots[0].draftId))
  for (const date of ['2026-12-17', '2026-12-18', '2026-12-19']) { await run(date, '05:10'); await run(date, '07:30') }
  const fri = day('2026-12-18').slots[0], sat = day('2026-12-19').slots[0]
  ok('Friday: a course post on the profile', fri.audience === 'member' && fri.stream === 'course' && !!fri.promo)
  ok('Saturday: news on the profile when it is within one post in three', sat.audience === 'member' && sat.stream === 'news' && sat.topic?.title === 'A new AI rule')
  const req = plainRequest(sat, [], [])
  ok('what the news writer is given: "what I would do", the record, the story, no "never I"', /What I would do about it/.test(req.writer) && req.writer.includes('AI-500') && req.topic === 'A new AI rule' && req.refs.includes('The story:') && !/Never the first person singular/.test(req.writer))
  const courseReq = plainRequest(fri, [], [])
  ok('a course post\'s first comment carries the course\'s own link', courseReq.sourceUrls[0].startsWith('https://gennoor.com/'))
  // A second news day straight after is a career post instead.
  store.s.config.profilePlan = [...store.s.config.profilePlan, { day: 0, time: '09:30', stream: 'news' }]
  await run('2026-12-20', '05:10')
  ok('news two days running becomes a career post', day('2026-12-20').slots[0].stream === 'career')
  // A page course day with nothing to promote is held, and you are told what is missing.
  const s2: State = { ...emptyState(), config: { ...DEFAULT_CONFIG } }; store.s = s2
  d.promotions = () => []
  await run('2026-12-15', '05:10')
  ok('a course day with no course in the list is held and you are told what to add', day('2026-12-15').slots[0].status === 'held' && w.alerts.some((a) => /needs something from you/.test(a)))
}

simulatedWeek().then(() => {
  console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL OK')
  process.exit(failed ? 1 : 0)
}).catch((e) => { console.error(e); process.exit(1) })
