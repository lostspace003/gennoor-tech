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
import { HOOK_RULES, OWN_FORMATS, PILLARS, POST_FORMATS, buildBrief, echoedHook, firstLine, formatOf, freshEnough, pillarOf, pillarsFor, profileMix, streamOf } from '@/lib/autopilot/variety'
import { READER_CHECK, aboutTheWords, articleRules, lastLookInput, lastLookRules, pageRules, postRules, proReaderCheck, profileRules, readLastLook, selfTalk } from '@/lib/writing-rules'
import { plainPost, wordCount, extractHashtags } from '@/lib/linkedin-format'
import { DEFAULT_WEEK } from '@/lib/autopilot/types'
import { OWN_STREAMS, ownIdeas, type CourseFact } from '@/lib/autopilot/own-ideas'
import { PARTNER_LINE, UDEMY_COURSES, careerSeeds, myRecord } from '@/data/linkedin-profile'
import { credentials, learnStats } from '@/data/credentials'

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
ok('the news streams are the top story, the five subjects, the open stream and the profile\'s news', PILLARS.filter((p) => p.news).map((p) => p.key).join() === 'top-story,agents,ml-research,industries,ethics,governance,ai-news,news-mine', PILLARS.filter((p) => p.news).map((p) => p.key).join())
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

// ---- 10. The profile and the page (owner, 13 December 2026: the Claude posts that did about thirty times better)
const prof = profileRules(), page = pageRules()
ok('the profile speaks as "I", to AI and Microsoft professionals and students, and does not explain exam or product names', /first person: "I"/.test(prof) && /students preparing/.test(prof) && /Never explain those/.test(prof) && !/NOT technical/.test(prof))
ok('the profile post is plain: no bold, no ◆ or 💡, under 180 words, 2 or 3 hashtags, link in the first comment', /Plain text only/.test(prof) && /◆/.test(prof) && /💡/.test(prof) && /Under 180 words/.test(prof) && /Exactly 2 or 3 hashtags/.test(prof) && /first comment/.test(prof))
ok('the profile may say only what is in MY RECORD', /must be in MY RECORD/.test(prof))
ok('news on the profile always says what I would do about it', /what I would do about it/.test(prof) && /what I would do about it/i.test(formatOf(OWN_FORMATS, 'news-mine')?.guide || ''))
ok('the page speaks as "we" and never "I"', /Write as "we"/.test(page) && /Never "I"/.test(page))
ok('courses: only real names and offers; "complimentary", never "free"', [prof, page].every((r) => /Name only courses that are in the reference material/.test(r) && /never "free"/.test(r) && /Never invent a coupon/.test(r)))
ok('the Claude Partner line is given word for word to both', [prof, page].every((r) => r.includes(PARTNER_LINE)))
ok('the profile and page rules fit in what a request carries', prof.length < 20_000 && page.length < 20_000 && proReaderCheck('profile').length < 6_000, `${prof.length}, ${page.length}`)
ok('the reviewer of a profile post does not ask to explain an exam code, and checks the record and the length', /need NO explanation/.test(proReaderCheck('profile')) && /MY RECORD/.test(proReaderCheck('profile')) && /180 words/.test(proReaderCheck('profile')))
const lookP = lastLookRules('LinkedIn post', 'profile')
ok('the last look lets the profile say "I" and state a real offer, but still holds an invented one', !/speaks in the first person singular/.test(lookP) && /A real offer from the facts is fine/.test(lookP) && /called free/.test(lookP))
ok('the last look of the older posts is unchanged', /The author speaks in the first person singular/.test(lastLookRules('LinkedIn post')) && /a price, a fee or a discount of Gennoor's is stated/.test(lastLookRules('LinkedIn post')))

// ---- 11. Plain text, as it goes out from the profile
const styled = `${boldText('I passed AI-500 last week.')}\n\n◆ What it covers\n💡 The key insight → build one agent\n✓ One\n- Two\n\n**Plan** your week. 🚀\n\n#AzureAI #MicrosoftCertified #AIAgents #Extra`
const plain = plainPost(styled)
ok('plainPost() takes out bold letters, ** markers, ◆ ✓ → 💡 and other emoji', !/[\u{1D5D4}-\u{1D7FF}◆✓→💡🚀*]/u.test(plain) && plain.startsWith('I passed AI-500 last week.'), plain.split('\n')[0])
ok('plainPost() keeps at most 3 hashtags on one last line', plain.split('\n').pop() === '#AzureAI #MicrosoftCertified #AIAgents' && extractHashtags(plain).length === 3)
ok('plainPost() is the same when run twice', plainPost(plain) === plain)
ok('wordCount() counts the words a reader sees', wordCount('I passed AI-500.\n\n#AzureAI #AIAgents') === 5)

// ---- 12. The week: 3 or 4 profile posts, mostly career, news at most one in three; 2 or 3 page posts
const mix = profileMix(DEFAULT_WEEK, '2026-12-14', 8)
ok('the profile posts 3 or 4 times a week', mix.posts >= 24 && mix.posts <= 32, `${mix.posts} in 8 weeks`)
ok('news is at most one profile post in three (owner, 13 December 2026)', mix.news * 3 <= mix.posts, `${mix.news} of ${mix.posts}`)
ok('career and certification posts are the largest share', mix.career * 2 >= mix.posts && mix.career > mix.news, `${mix.career} of ${mix.posts}`)
const pagePosts = DEFAULT_WEEK.filter((w) => w.who === 'page').length
ok('the page posts 2 or 3 times a week of its own, and no daily news', pagePosts >= 2 && pagePosts <= 3 && DEFAULT_WEEK.filter((w) => w.who === 'page').every((w) => w.streams.every((k) => k.startsWith('page-'))))
ok('every stream of the week has a format, and only the profile\'s news is researched', DEFAULT_WEEK.flatMap((w) => w.streams).every((k) => !!formatOf(OWN_FORMATS, k) && (OWN_STREAMS.includes(k) || k === 'news-mine')))
ok('a slot with two streams takes turns week by week', streamOf({ streams: ['news-mine', 'partner'] }, '2026-12-19') !== streamOf({ streams: ['news-mine', 'partner'] }, '2026-12-26'))
ok('course promotion and the Claude Partner posts are both in the week', DEFAULT_WEEK.some((w) => w.who === 'profile' && w.streams.includes('course')) && DEFAULT_WEEK.some((w) => w.who === 'profile' && w.streams.includes('partner')) && DEFAULT_WEEK.some((w) => w.streams.includes('page-partner')))

// ---- 13. The record and the ideas built from it: nothing that is not ours
const rec = myRecord()
ok('MY RECORD lists every active certification and the transcript totals, and nothing about Udemy until it is given', credentials.every((c) => rec.includes(c.code)) && rec.includes(`${learnStats.examsPassed} exams passed`) && (UDEMY_COURSES.length > 0 || !/Udemy/.test(rec)))
const seeds = careerSeeds()
const used = [seeds[0].title, seeds[1].title]
const car = ownIdeas('career', { courses: [], recent: used, date: '2026-12-14' })
ok('career ideas rotate: the ones posted lately come last', car.length > 2 && !used.includes(car[0].title) && car.every((i) => i.own && i.format === 'career' && i.link?.url))
ok('career ideas carry only facts from the record', car.every((i) => (i.facts || []).every((f) => rec.includes(f.split(',')[0].split(' (')[0]) || /exams passed|Certified Trainer|teaching engineering|Since 2021|Courses I built/.test(f))))
const COURSES: CourseFact[] = [
  { title: 'AI-103: Build and Ship AI Agents on Microsoft Azure', url: 'https://gennoor.com/studio/ai-103', where: 'studio', about: 'Build AI apps and agents in Python on Microsoft Foundry.', outcomes: ['Build a Python chat app on Microsoft Foundry'], offer: '40% off the regular price in the Learning Studio' },
  { title: 'A course on Udemy', url: 'https://www.udemy.com/course/example/', where: 'udemy', about: '', outcomes: [], offer: 'Coupon as the owner gave it' },
]
const crs = ownIdeas('course', { courses: COURSES, recent: [], date: '2026-12-16' })
ok('course ideas are only the courses given, each with its own link and offer', crs.length === 2 && crs.every((i) => COURSES.some((c) => i.title === `Course: ${c.title}` && i.link?.url === c.url && (i.facts || []).some((f) => f.includes(c.offer)))))
ok('a Learning Studio course post carries the complimentary access as the site says it', crs.find((i) => /AI-103/.test(i.title))!.facts!.some((f) => /Complimentary access/.test(f)) && !crs.find((i) => /Udemy/.test(i.title))!.facts!.some((f) => /Complimentary access/.test(f)))
const ptn = ownIdeas('partner', { courses: [], recent: [], date: '2026-12-19' })
ok('partner ideas say the membership word for word and point to "Talk to us"', ptn.length >= 3 && ptn.every((i) => i.facts![0] === PARTNER_LINE && i.link?.label === 'Talk to us'))
ok('a stream we do not know gives no ideas', ownIdeas('top-story', { courses: COURSES, recent: [], date: '2026-12-14' }).length === 0)

console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL OK')
process.exit(failed ? 1 : 0)
