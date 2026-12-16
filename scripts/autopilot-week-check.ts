/**
 * The weekly plan (owner, 13 December 2026): "i need variety and planning and everything automated but follow the
 * rules". Runs the planner, the rule check and the publishing order on made-up data, with a pretend LinkedIn.
 *
 *   npx tsx scripts/autopilot-week-check.ts          must end with ALL OK
 *
 * No secret, no network, nothing is posted.
 */
import { tick, planWeek, assignPageReposts, ONE_A_WEEK, QUIET, type Deps } from '@/lib/autopilot/engine'
import { DEFAULT_CRITIC, RUBRIC, criticCfg, ratingEmail, readCritique, sharpen, type Critique } from '@/lib/autopilot/critic'
import { forPage } from '@/lib/autopilot/live'
import { realSiteLinks } from '@/lib/article-html'
import { readFileSync } from 'fs'
import { join } from 'path'
import { zonedToUtc } from '@/lib/autopilot/time'
import { DEFAULT_CONFIG, emptyState, type State, type TargetKey } from '@/lib/autopilot/types'
import { ENDINGS, SHAPES, nextEnding, nextPageType, nextProfileType, nextShape, repeatsPost, textSimilarity, type Catalogue } from '@/lib/autopilot/weekly'
import { PARTNER_LINE, lastLookRules, postProblems, proPostRules, proReviewRules, repostLineProblems } from '@/lib/writing-rules'
import { plainForLinkedIn, toBold } from '@/lib/linkedin-format'
import { TIER_LINE } from '@/components/ClaudePartner'
import { FACT_SHEET, PARTNER_SERVICES, careerSubjects, factSheet, missingRecord, newExams } from '@/data/autopilot-record'
import { fetchTranscript, parseTranscript } from '@/lib/autopilot/learn'
import { credentials, learnStats } from '@/data/credentials'
import { cleanRecord, recordSubjects } from '@/lib/autopilot/record'
import { applyFilters, postRows, summarise } from '@/lib/autopilot/analysis'
import { addToHistory, readReach } from '@/lib/autopilot/reach'
import { rewriteToRules, studioProblems } from '@/lib/social/rules-gate'
import { plainForLinkedIn } from '@/lib/linkedin-format'
import { SEED_MOMENTS, cleanBank, commentMoment, countMoments, dropStaleCounts, mergeFound, momentBlock, momentProblems, pickMoment, reviewMoment, seedBank, suggestion, toSlotMoment, usesMoment, type Moment } from '@/lib/autopilot/moments'
import { EXISTING, fetchUdemyCourses, isNew, mergeSeen, parseUdemyPage, udemyUrl } from '@/lib/autopilot/discover'

let failed = 0
const ok = (name: string, pass: boolean, detail = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`); if (!pass) failed++ }
const at = (date: string, hhmm: string) => zonedToUtc(date, hhmm, 'Asia/Kolkata')

// ---- 1. The kinds take turns
const all = ['courses', 'partner', 'career', 'news'] as const
const seq: string[] = []
for (let i = 0; i < 60; i++) seq.push(nextProfileType(seq, [...all])!)
ok('no two profile posts of the same kind in a row', seq.every((t, i) => i === 0 || t !== seq[i - 1]), seq.slice(0, 12).join(' '))
ok('news is at most one post in any three in a row', seq.every((_, i) => seq.slice(i, i + 3).filter(t => t === 'news').length <= 1))
const count = (t: string) => seq.filter(x => x === t).length
ok('courses and the partner network come up most', count('courses') >= count('career') && count('partner') >= count('career') && count('courses') > count('news'), all.map(t => `${t} ${count(t)}`).join(', '))
ok('every kind comes up', all.every(t => count(t) > 0))
ok('with only courses and news, they alternate and news stays at one in three', (() => { const s: string[] = []; for (let i = 0; i < 9; i++) { const n = nextProfileType(s, ['courses', 'news']); if (n) s.push(n) } return s.every((t, i) => i === 0 || t !== s[i - 1]) })())
const pg: string[] = []
for (let i = 0; i < 6; i++) pg.push(nextPageType(pg, ['course', 'lab', 'new-course'])!)
ok('the page turns between a new course, a course and a lab', pg.every((t, i) => i === 0 || t !== pg[i - 1]) && new Set(pg).size === 3, pg.join(' '))

// ---- 1b. Different shapes, and no repeats
const shapes: string[] = [], endings: string[] = []
for (let i = 0; i < 20; i++) { shapes.push(nextShape(shapes, false)); endings.push(nextEnding(endings)) }
ok('no two posts in a row open the same way, and every opening comes up', shapes.every((x, i) => i === 0 || x !== shapes[i - 1]) && new Set(shapes).size === Object.keys(SHAPES).length - 1, shapes.slice(0, 6).join(' '))
ok('a story from a class is never asked for while the record holds no class', !shapes.includes('class-story') && nextShape(['tension', 'question', 'lesson', 'what-id-do'], true) === 'class-story')
ok('no two posts in a row end the same way, and some have no call to action', endings.every((x, i) => i === 0 || x !== endings[i - 1]) && endings.includes('none') && Object.keys(ENDINGS).length === 3)
const A = 'I passed AI-500 in October. The hardest part was not the agents, it was the evaluation of each step and the tracing that shows what went wrong.'
ok('the same post told again is caught', !!repeatsPost(`${A} Try it this week.`, [A]) && textSimilarity(A, A) === 1)
ok('a different post is not', repeatsPost('Claude Code changed how my team reviews pull requests: shorter reviews, clearer comments, fewer back and forth messages.', [A]) === null)

// ---- 2. The rules, checked by code
const FACTS = [...FACT_SHEET, 'I built the course "AI-103 Azure AI Apps and Agents" in the Gennoor Learning Studio: 64 lessons, 12 hands-on labs.', 'The offer now: 40% off on the course page.'].join('\n')
const GOOD = `27 Microsoft exams taught me one thing about AI-103.\n\nThe labs matter more than the slides.\n\nSo I built my AI-103 course around 12 hands-on labs.\nRight now it is 40% off.\n\nLink in the first comment.\n\nWhich lab would you start with?\n\n#AI103 #AzureAI`
ok('a plain post in my voice, with facts from the sheet, passes', postProblems(GOOD, { voice: 'I', facts: FACTS }).length === 0, postProblems(GOOD, { voice: 'I', facts: FACTS }).join(' | '))
const has = (text: string, re: RegExp, o: Partial<Parameters<typeof postProblems>[1]> = {}) => postProblems(text, { voice: 'I', facts: FACTS, ...o }).some(p => re.test(p))
ok('bold letters are caught', has(`${toBold('27 Microsoft exams')} taught me one thing.\n\nI built it.\n\n#AI103 #AzureAI`, /bold/))
ok('◆ and 💡 are caught', has(GOOD.replace('The labs', '💡 The labs'), /symbol/) && has(GOOD.replace('So I', '◆ So I'), /symbol/))
ok('180 words or more is caught', has(`I passed AI-103.\n\n${'word '.repeat(185)}\n\n#AI103 #AzureAI`, /words/))
ok('one hashtag, or four, is caught', has(GOOD.replace(' #AzureAI', ''), /hashtags/) && has(GOOD.replace('#AzureAI', '#AzureAI #A #B'), /hashtags/))
ok('a link in the post is caught', has(GOOD.replace('Link in the first comment.', 'https://gennoor.com/studio/ai-103'), /link/i))
ok('a made-up number is caught', has(GOOD.replace('40% off', '60% off'), /not in the facts: 60/))
ok('"free" is caught', has(GOOD.replace('Right now it is 40% off.', 'Grab it free.'), /free/))
ok('a paraphrased partner line is caught, the exact one passes', has(`${GOOD}\nWe are an official Claude Partner Network member.`, /word for word/) && !has(GOOD.replace('Link in', `${PARTNER_LINE}\n\nLink in`), /word for word/))
ok('the profile must speak as "I"', has(GOOD.replace(/\b(I|my|me)\b/g, 'we'), /speak as "I"/))
ok('the page must speak as "we"', has(GOOD, /The page speaks as "we"/, { voice: 'we' }))
const PG = 'One lab, one working agent, one afternoon.\n\nWe built "Build an agent" into our AI-103 course.\n\n#AI103 #AzureAI'
ok('the page never says the company passed an exam; the founder did', has(PG.replace('We built', 'We also recently passed AI-500. We built'), /founder/, { voice: 'we' }) && has(PG.replace('We built', 'We are certified in AI-103. We built'), /founder/, { voice: 'we' }) && !has(PG.replace('We built', 'Our founder passed AI-500. We built'), /founder/, { voice: 'we' }))
ok('the page writer and reviewer are told the first line is the only one shown, and must be concrete', /only line most people see/.test(proPostRules('we')) && /abstract/.test(proReviewRules('we')) && !/abstract/.test(proReviewRules('I')))
ok('the page is given the owner\'s lines as the founder\'s', forPage('Recent: I passed AI-500 (Agentic AI) on 2026-11-28.') === 'Recent: Our founder passed AI-500 (Agentic AI) on 2026-11-28.' && forPage('I am a Microsoft Certified Trainer (MCT) since 2022.') === 'Our founder is a Microsoft Certified Trainer (MCT) since 2022.' && forPage('New: my course "X" is now out.') === 'New: our course "X" is now out.' && forPage('A training I delivered in November 2026: x.') === 'A training our founder delivered in November 2026: x.')
ok('a news post must say what I would do', has(GOOD, /what I would do/, { news: true }) && !has(`${GOOD.replace('Which lab', 'Here is what I would do: start with one lab. Which lab')}`, /what I would do/, { news: true }))
ok('a weak first line is caught', has(`Excited to share my AI-103 course!\n\nI built it.\n\n#AI103 #AzureAI`, /first line is weak/))
ok('a question opens a post only when the shape asks for one', has(`Why do agents fail AI-500 labs?\n\nI built it.\n\n#AI500 #AzureAI`, /first line is weak/) && !has(`Why do agents fail AI-500 labs?\n\nI built it.\n\n#AI500 #AzureAI`, /first line is weak/, { questionOpening: true }))
ok('the repost line is one plain "we" line', repostLineProblems('Our founder on why labs beat slides.').length === 0 && repostLineProblems('I loved this.').length > 0 && repostLineProblems('Read it #AI').length > 0)
ok('plainForLinkedIn takes the styling out and keeps three hashtags', (() => { const p = plainForLinkedIn(`${toBold('Hook')}\n\n◆ point\n💡 idea\n**bold**\n\n#AI103 #AzureAI #ClaudeCode #Extra`); return p === 'Hook\n\n- point\nidea\nbold\n\n#AI103 #AzureAI #ClaudeCode' && plainForLinkedIn(p) === p })())
ok('the partner line is the site\'s own words', PARTNER_LINE === TIER_LINE)
ok('the last look lets "I" through on the profile and an offer from the facts on a course post', !/speaks in the first person singular/.test(lastLookRules('LinkedIn post', { voice: 'I', offers: true })) && /NOT in the facts/.test(lastLookRules('LinkedIn post', { voice: 'I', offers: true })) && /first person singular/.test(lastLookRules('LinkedIn post')))
ok('the fact sheet has the record and nothing private', FACT_SHEET.length >= 5 && FACT_SHEET.every(f => !/@|\+\d{6}/.test(f)) && FACT_SHEET.some(f => f.includes(PARTNER_LINE)))
ok('career and partner subjects exist from stored data', careerSubjects().length >= 5 && PARTNER_SERVICES.every(p => p.facts.includes(PARTNER_LINE) && !!p.link))
ok('without the Udemy token, the token is asked for; with it, Udemy is not mentioned', missingRecord('no-token').some(m => /UDEMY_INSTRUCTOR_TOKEN/.test(m)) && !missingRecord('ok').some(m => /Udemy/.test(m)))
ok('the fact sheet says 3 active Claude certifications (Credly)', FACT_SHEET.some(f => /3 active Claude certifications/.test(f)) && !FACT_SHEET.some(f => /4 Claude/.test(f)))

// ---- 2b. The courses are found, not listed by hand
ok('a Udemy course link is kept, made whole and tidy', udemyUrl('/course/ai-103-azure/') === 'https://www.udemy.com/course/ai-103-azure/' && udemyUrl('https://udemy.com/course/AI-500') === 'https://www.udemy.com/course/ai-500/')
ok('any other link from Udemy is refused', [ 'https://evil.example/course/x/', 'http://www.udemy.com/course/x/', 'https://www.udemy.com.evil.io/course/x/', 'javascript:alert(1)', 'https://www.udemy.com/user/someone/', '//evil.example/course/x' ].every(u => udemyUrl(u) === null))
const page1 = parseUdemyPage({ results: [
  { id: 101, title: 'AI-103 Azure AI Apps and Agents', url: '/course/ai-103/', is_published: true, headline: 'Build agents\u0000 on Azure' },
  { id: 102, title: 'Claude Code for teams', url: '/course/claude-code/', is_published: false },
  { id: 'x', title: 'no id' }, { id: 103, title: '' }, { id: 104, title: 'Evil', url: 'https://evil.example/course/x/' },
], next: 'https://www.udemy.com/instructor-api/v1/taught-courses/courses/?page=2' })
ok('Udemy\'s answer is read as untrusted data', page1.courses.length === 3 && page1.courses[0].url === 'https://www.udemy.com/course/ai-103/' && !page1.courses[0].headline!.includes('\u0000') && page1.courses[2].url === null && page1.courses[2].published === false)
ok('a published course is available, an unpublished one is on the way', page1.courses[0].published && !page1.courses[1].published)
ok('the next page is followed only on Udemy\'s Instructor API', !!page1.next && parseUdemyPage({ results: [], next: 'https://evil.example/instructor-api/v1/taught-courses/courses/' }).next === null)
const seen1 = mergeSeen([{ key: 'studio-ai-103', source: 'studio', title: 'A', status: 'available' }], {}, '2026-12-13')
ok('the first time a source is read, its courses are not called new', seen1.courses[0].firstSeen === EXISTING && !isNew(seen1.courses[0], '2026-12-13'))
const seen2 = mergeSeen([{ key: 'studio-ai-103', source: 'studio', title: 'A', status: 'available' }, { key: 'studio-new', source: 'studio', title: 'B', status: 'upcoming' }], seen1.seen, '2026-12-20')
ok('a course that appears later is on the way, then new on the day it comes out', seen2.courses[1].firstSeen === '2026-12-20' && !isNew(seen2.courses[1], '2026-12-20') && (() => { const s3 = mergeSeen([{ key: 'studio-new', source: 'studio', title: 'B', status: 'available' }], seen2.seen, '2027-01-10'); return isNew(s3.courses[0], '2027-01-10') && !isNew(s3.courses[0], '2027-02-10') })())
ok('Udemy, once its token is set, does not call all its old courses new', mergeSeen([{ key: 'udemy-101', source: 'udemy', title: 'U', status: 'available' }], seen1.seen, '2026-12-21').courses[0].firstSeen === EXISTING)

// ---- 2c. My record: what the owner types in the admin centre
const rec = cleanRecord({ entries: [
  { id: 'tr000001', kind: 'training', title: 'A two-day Copilot Studio training for a team of 40 in Mumbai', date: '2026-11-20', topic: 'Copilot Studio', exam: 'AB-731' },
  { id: 'ce000001', kind: 'certification', title: 'Microsoft Certified: Agentic AI Business Solutions Architect', date: '2026-11-28', issuer: 'Microsoft' },
  { id: 'ce000002', kind: 'certification', title: 'Older one', issuer: 'Other' },
  { id: 'up000001', kind: 'upcoming', title: 'Claude for analysts', detail: 'Spreadsheets, reports and data checks with Claude', where: 'udemy', date: '2027-02-01' },
  { id: 'mi000001', kind: 'milestone', title: 'I spoke at a university AI week on agents', date: '2026-10-02' },
  { id: 'pa000001', kind: 'training', title: 'A paused training', active: false },
] }, '2026-12-13')
const mine = recordSubjects(rec, '2026-12-13')
ok('a training becomes a career post that the "class I taught" opening can use', mine.trainings.length === 1 && mine.trainings[0].key === 'training-tr000001' && mine.trainings[0].facts.join(' ').includes('team of 40') && mine.trainings[0].facts.some(f => /Linked exam: AB-731/.test(f)))
ok('a paused entry is kept but not used', !JSON.stringify(mine).includes('A paused training'))
ok('the newest certification leads, and is "what is new in my work"', mine.lead[0].title.includes('Agentic AI') && mine.recentWork.some(w => /Recent: .*Agentic AI.*November 2026/.test(w)) && !mine.recentWork.some(w => w.includes('Older one')))
ok('a milestone is a fact and a career post', mine.lead.some(l => l.key === 'milestone-mi000001') && mine.factSheet.some(f => f.includes('university AI week')))
ok('an upcoming course is a course post in my voice and a page post in ours', /I am building a new course on Udemy: "Claude for analysts"/.test(mine.courses[0].facts[0]) && /planned for February 2027/.test(mine.courses[0].facts[0]) && /We are building/.test(mine.pageNew[0].facts[0]) && mine.pageNew[0].key === 'new-upcoming-mine-up000001')
ok('a key stays the same when the words change', recordSubjects(cleanRecord({ entries: rec.entries.map(e => ({ ...e, title: `${e.title} (edited)` })) }), '2026-12-20').trainings[0].key === mine.trainings[0].key)
const facts2c = [...FACT_SHEET, ...mine.trainings.flatMap(c => c.facts)].join('\n')
const TRAINING_POST = `40 people, two days, one Copilot Studio agent each.\n\nThat was my last training in Mumbai.\n\nI ask every team to build before they read.\n\n#CopilotStudio #AzureAI`
ok('a number from a training typed in My record passes the fact check', postProblems(TRAINING_POST, { voice: 'I', facts: facts2c }).length === 0, postProblems(TRAINING_POST, { voice: 'I', facts: facts2c }).join(' | '))
ok('and is caught without it', postProblems(TRAINING_POST, { voice: 'I', facts: FACT_SHEET.join('\n') }).some(p => /not in the facts: 40/.test(p)))
ok('once a training is in use, the email stops asking for trainings, and points to My record when it does', !missingRecord('ok', 1).some(m => /Trainings/.test(m)) && missingRecord('ok', 0).some(m => /Admin centre, Autopilot, My record/.test(m)))

// ---- 2d. The analysis page counts what the plan holds
{
  const T = (status: string, urn?: string) => ({ status, at: '2026-12-01T03:00:00Z', attempts: 1, ...(urn ? { urn } : {}) })
  const days: any[] = [
    { date: '2026-12-01', researchAttempts: 0, slots: [
      { id: 'a', date: '2026-12-01', at: '', kind: 'post', weekend: false, status: 'done', regens: 0, stream: 'profile', postType: 'courses', subject: { key: 'k', title: 'AI-103', facts: [] }, targets: { member: T('done', 'urn:li:share:7400000000000000001'), organization: T('done', 'urn:li:share:7400000000000000002') } },
      { id: 'b', date: '2026-12-01', at: '', kind: 'post', weekend: false, status: 'held', regens: 0, stream: 'page', postType: 'lab', targets: { organization: T('held') } },
    ] },
    { date: '2026-12-09', researchAttempts: 0, slots: [
      { id: 'c', date: '2026-12-09', at: '', kind: 'post', weekend: false, status: 'skipped', regens: 0, stream: 'profile', postType: 'news', targets: { member: T('skipped'), organization: T('skipped') } },
      { id: 'd', date: '2026-12-09', at: '', kind: 'post', weekend: false, status: 'done', regens: 0, topic: { title: 'Old daily', angle: '', sources: [] }, targets: { organization: T('done', 'urn:li:ugcPost:7400000000000000003'), member: T('done', 'urn:li:share:7400000000000000004') } },
    ] },
  ]
  const comments = [{ postId: '7400000000000000001', as: 'member' as const, others: 2 }, { postId: '7400000000000000001', as: 'member' as const }, { postId: '7400000000000000003', as: 'organization' as const }, { postId: '9999999999', as: 'member' as const }]
  const rows = postRows(days, comments)
  ok('one row for each account a post was meant for', rows.length === 7)
  ok('the page reposting the profile is a repost; the old daily profile reshare is a reshare', rows.find(r => r.id === 'a:page')!.repost && !rows.find(r => r.id === 'a:profile')!.repost && rows.find(r => r.id === 'd:profile')!.repost && rows.find(r => r.id === 'd:profile')!.postType === 'daily')
  ok('comments are counted on the post they belong to, "and 2 others" included', rows.find(r => r.id === 'a:profile')!.comments === 4 && rows.find(r => r.id === 'd:page')!.comments === 1 && rows.find(r => r.id === 'a:page')!.comments === 0 && rows.find(r => r.id === 'b:page')!.comments === null)
  const f = applyFilters(rows, { from: '2026-12-01', to: '2026-12-14', account: 'profile', postType: 'all', status: 'all' })
  ok('the filters narrow by account, type and status', f.length === 3 && applyFilters(rows, { from: '', to: '', account: 'all', postType: 'news', status: 'skipped' }).length === 2 && applyFilters(rows, { from: '2026-12-05', to: '', account: 'all', postType: 'all', status: 'all' }).length === 4)
  const sm = summarise(rows, '2026-12-01', '2026-12-14')
  ok('the tiles and the weekly chart add up to the same total', sm.posted + sm.planned + sm.held + sm.skipped === sm.total && sm.perWeek.reduce((n, w) => n + w.posted + w.planned + w.notPosted, 0) === sm.total && sm.perWeek.length === 3 && sm.perWeek[0].week === "2026-11-30", JSON.stringify(sm.perWeek))
  ok('posted, held and skipped are told apart', sm.posted === 4 && sm.held === 1 && sm.skipped === 2 && sm.comments === 5)
}

// ---- 2e. The results beside the plan: LinkedIn and Udemy read with a pretend network, nothing guessed
// ---- 2f. Every LinkedIn post from any tool follows the same rules (the Social studio, scheduled and queued posts)
async function gateCheck() {
  const OLD = '𝗗𝗲𝗺𝗼 𝗶𝘀 𝗲𝗮𝘀𝘆. 𝗣𝗿𝗼𝗱𝘂𝗰𝘁𝗶𝗼𝗻 𝗶𝘀 𝗵𝗮𝗿𝗱.\n\n▪ AI-103 is a Microsoft exam on building Azure AI solutions 💡\n▪ It is free → try it\n\n#AI #Azure #Agents #Cloud #Learning'
  ok('an old-style studio post breaks the rules, and what would go out is plain (no bold letters, symbols or emoji, 3 hashtags at most)', studioProblems(OLD, 'I', [FACTS], true).length >= 2 && !/[\u{1D400}-\u{1D7FF}▪💡→]/u.test(plainForLinkedIn(OLD)) && (plainForLinkedIn(OLD).match(/#/g) || []).length === 3)
  const asked: string[] = []
  const fixed = await rewriteToRules(OLD, 'I', [FACTS], true, 'x', 2, async (_i, input) => { asked.push(input); return GOOD })
  ok('it is rewritten under the rules, told what broke them, and then passes', fixed.problems.length === 0 && fixed.text.includes('AI-103') && asked.length === 1 && /WHAT BREAKS THE RULES/.test(asked[0]))
  const stuck = await rewriteToRules(OLD, 'I', [FACTS], true, 'x', 2, async () => OLD)
  ok('a post that still breaks them after two rewrites is held (its problems are returned)', stuck.problems.length > 0)
  const down = await rewriteToRules(OLD, 'I', [FACTS], true, 'x', 2, async () => { throw new Error('model down') })
  ok('if the writer cannot be reached, the post is held, not sent as it was', down.problems.length > 0)
  ok('the page\'s voice is checked for a page post', studioProblems(GOOD, 'we', [FACTS], true).some(p => /we/.test(p)))
  const src = (f: string) => readFileSync(join(process.cwd(), f), 'utf8')
  ok('every way a post leaves the admin goes through the check', /if \(!opts\.checked && !opts\.reshareOf\)[\s\S]{0,200}gateDraft/.test(src('src/lib/social/publisher.ts'))
    && /publishNew\(id, t/.test(src('src/app/api/admin/social/[id]/publish/route.ts')) && !/publishPost\(/.test(src('src/app/api/admin/social/[id]/publish/route.ts'))
    && (src('src/lib/linkedin-queue.ts').match(/await toRules\(/g) || []).length === 3
    && /startsWith\(HELD\)/.test(src('src/lib/scheduled-publish.ts'))
    && !/polishPost\(/.test(src('src/app/api/admin/social/[id]/format/route.ts')) && !/formatForLinkedIn\(/.test(src('src/app/api/admin/social/[id]/route.ts')))
  ok('an article is no longer shared straight to LinkedIn by the live site', !/directShare/.test(src('src/lib/blog-publish.ts')) && /!deps\.directShare/.test(src('src/lib/blog-pipeline.ts')))
  ok('only the weekly plan\'s posts skip it, because the engine checked them as they went out', /checked: !!opts\.weekly/.test(src('src/lib/autopilot/live.ts')))
}

async function reachCheck() {
  const asked: string[] = []
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  const fake = (async (url: string, init?: RequestInit) => {
    asked.push(`${init?.method || 'GET'} ${url}`)
    if (url.includes('organizationalEntityShareStatistics')) return reply(200, { elements: [{ share: 'urn:li:share:7400000000000000002', totalShareStatistics: { impressionCount: 420, likeCount: 12, commentCount: 3, shareCount: 2, clickCount: 9 } }, { share: 'urn:li:share:7400000000000000099', totalShareStatistics: { impressionCount: 5 } }] })
    if (url.includes('networkSizes')) return reply(200, { firstDegreeSize: 1234 })
    if (url.includes('udemy.com')) return reply(200, { results: [{ id: 1, title: 'AI-900 in a weekend', url: '/course/ai-900-weekend/', is_published: true, num_subscribers: 5100, num_reviews: 300, rating: 4.62 }, { id: 2, title: 'Agents', is_published: false }], next: null })
    return reply(403, {})
  }) as unknown as typeof fetch
  const r = await readReach({ orgToken: 't', orgUrn: 'urn:li:organization:123', memberToken: 'm', memberScope: 'openid profile w_member_social', udemyToken: 'u', pageUrns: ['urn:li:share:7400000000000000002', 'bad'], profileUrns: ['urn:li:share:7400000000000000001'], udemyUrl }, fake)
  ok('the page\'s post figures and followers are read, and only for the posts asked', r.posts['urn:li:share:7400000000000000002']?.impressions === 420 && r.posts['urn:li:share:7400000000000000002']?.reposts === 2 && !r.posts['urn:li:share:7400000000000000099'] && r.pageFollowers === 1234)
  ok('the profile is not asked without the member analytics permission, and says so', !asked.some(a => a.includes('memberCreatorPostAnalytics')) && r.unavailable.some(u => u.what.startsWith('Profile post')))
  ok('Udemy students are read; a course without a count is unavailable, not 0', r.udemy?.[0].students === 5100 && r.udemy?.[0].rating === 4.6 && r.udemy?.[0].url === 'https://www.udemy.com/course/ai-900-weekend/' && r.udemy?.[1].students === null)
  ok('only reads: every request is a GET', asked.length > 0 && asked.every(a => a.startsWith('GET ')))
  const none = await readReach({ pageUrns: [], profileUrns: [], udemyUrl }, fake)
  ok('nothing connected: no figure is made up (none is 0), and why is kept for the log', none.pageFollowers === null && none.udemy === null && Object.keys(none.posts).length === 0 && none.unavailable.length === 3)
  const refused = await readReach({ orgToken: 't', orgUrn: 'urn:li:organization:123', memberToken: 'm', memberScope: 'r_member_postAnalytics', pageUrns: [], profileUrns: ['urn:li:share:7400000000000000001'], udemyUrl }, fake)
  ok('a refusal from LinkedIn is said with its number, not hidden', refused.unavailable.some(u => u.why.includes('403')))
  const h = addToHistory(addToHistory({ days: {} }, '2026-12-12', r), '2026-12-13', none)
  ok('followers and students are kept by day; a day with nothing read adds nothing', h.days['2026-12-12']?.pageFollowers === 1234 && h.days['2026-12-12']?.udemyStudents === 5100 && !h.days['2026-12-13'])
}

// ---- 3. The week, planned and published, with a pretend LinkedIn
const CAT: Catalogue = {
  factSheet: FACT_SHEET,
  career: careerSubjects(),
  courses: [{ key: 'studio-ai-103', title: 'AI-103', facts: ['I built the course "AI-103 Azure AI Apps and Agents" in the Gennoor Learning Studio: 64 lessons, 12 hands-on labs.', 'The offer now: 40% off on the course page.'], link: { label: 'AI-103', url: 'https://gennoor.com/studio/ai-103' } }],
  partner: PARTNER_SERVICES,
  pageCourse: [{ key: 'studio-ai-103', title: 'AI-103', facts: ['We built the course "AI-103 Azure AI Apps and Agents": 64 lessons, 12 hands-on labs.'], link: { label: 'AI-103', url: 'https://gennoor.com/studio/ai-103' } }],
  pageLab: [{ key: 'lab-1', title: 'Build an agent', facts: ['In our course "AI-103" there is a hands-on lab: "Build an agent".'] }],
  pageNew: [],
  missing: ['Your Udemy courses'],
}
const PAGE_GOOD = 'One lab, one working agent, one afternoon.\n\nWe built "Build an agent" into our AI-103 course.\n\nLink in the first comment.\n\n#AI103 #AzureAI'
const NEWS_GOOD = `A bank let an agent approve small loans.\n\nHere is what I would do: start with one task and a person who checks it.\n\nWhich task would you hand over first?\n\n#AIAgents #AzureAI`

function harness() {
  // No quiet days here (the live default holds the owner's December dates); quietCheck tests them.
  const store: { s: State } = { s: { ...emptyState(), config: { ...DEFAULT_CONFIG, quietDates: [] } } }
  const w = { now: at('2026-12-13', '05:00'), published: [] as { id: string; t: TargetKey; reshareOf?: string }[], alerts: [] as string[], texts: {} as Record<string, string>, bad: 0, n: 0, research: 0 }
  const d: Deps = {
    now: () => w.now,
    load: async () => JSON.parse(JSON.stringify(store.s)),
    save: async s => { store.s = JSON.parse(JSON.stringify(s)) },
    sleep: async () => {},
    research: async () => { w.research++; return [{ title: 'A bank lets an agent approve small loans', angle: 'A bank let an agent approve small loans.', date: '2026-12-13', facts: ['A bank let an AI agent approve small loans (Reuters).'], sources: [{ title: 'Reuters', url: 'https://example.com/r' }] }] },
    generate: async ({ slot }) => {
      w.n++
      const id = `d${w.n}`
      const text = w.bad-- > 0 ? `${toBold('Big news')} 💡 everyone should read this.\n\n#A` : slot.stream === 'page' ? PAGE_GOOD : slot.postType === 'news' ? NEWS_GOOD : GOOD
      w.texts[id] = text
      return { draftId: id, text, verdict: 'pass', notes: [] }
    },
    draft: async id => ({ text: w.texts[id], publishedAs: [] }),
    approve: async () => {},
    publish: async (id, t, o) => { w.published.push({ id, t, reshareOf: o.reshareOf }); return { urn: `urn:${id}:${t}` } },
    tokens: async () => ({ organization: { ok: true, days: 30 }, member: { ok: true, days: 30 } }),
    alert: async subject => { w.alerts.push(subject) },
    catalogue: async () => CAT,
  }
  return { store, w, d }
}

/** A news post of the plan is written on a blog article of ours that went live lately; the article is its first comment. */
async function blogCheck() {
  const BLOG = { key: 'blog-ai-act-checks', title: 'What the EU AI Act asks of your team', link: { label: 'What the EU AI Act asks of your team', url: 'https://gennoor.com/resources/blog/ai-act-checks' }, facts: ['The full article is on the Gennoor Tech blog; its link goes in the first comment.', 'The EU AI Act bans some uses of AI from February 2025.'] }
  const h = harness()
  h.d.catalogue = async () => ({ ...CAT, blog: [BLOG] })
  await tick(h.d)
  const news = Object.values(h.store.s.days).flatMap(x => x.slots).filter(x => x.stream === 'profile' && x.postType === 'news').sort((a, b) => a.at.localeCompare(b.at))
  ok('the plan has a news post to give the article to', news.length >= 1, String(news.length))
  const first = news[0]
  const before = h.w.research
  h.w.now = new Date(Date.parse(first.at) - 60 * 60_000); await tick(h.d)
  const got = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.id === first.id)!
  ok('a news post takes our newest article not yet posted, with its link for the first comment, and searches no story', got.subject?.key === BLOG.key && got.subject?.link?.url === BLOG.link.url && !got.topic && h.w.research === before && got.status === 'ready', `${got.status} ${got.reason || ''} ${got.subject?.key}`)
  ok('the plan remembers the article, so no later post uses it again', h.store.s.history.some(x => x.slotId === first.id && x.subjectKey === BLOG.key))
  const h2 = harness()
  h2.d.catalogue = async () => ({ ...CAT, blog: [BLOG] })
  await tick(h2.d)
  h2.store.s.history.push({ at: h2.w.now.toISOString(), title: BLOG.title, subjectKey: BLOG.key })
  const n2 = Object.values(h2.store.s.days).flatMap(x => x.slots).filter(x => x.stream === 'profile' && x.postType === 'news').sort((a, b) => a.at.localeCompare(b.at))[0]
  if (n2) { h2.w.now = new Date(Date.parse(n2.at) - 60 * 60_000); await tick(h2.d) }
  const g2 = n2 && Object.values(h2.store.s.days).flatMap(x => x.slots).find(x => x.id === n2.id)!
  ok('once the article has had its post, a news post finds the story of the day', !!g2 && !g2.subject && !!g2.topic && h2.w.research > 0, `${g2?.status} ${g2?.subject?.key}`)
  // The blog writer is never given an address of ours that does not exist
  const live = ['agentic-ai-production-lessons']
  const r = realSiteLinks('<p>See <a href="/resources/blog/ai-strategy-for-managers">AI strategy for managers</a>, <a href="/resources/blog/agentic-ai-production-lessons">lessons</a>, <a href="https://gennoor.com/made-up">this</a>, <a href="/services/training">training</a> and <a href="https://www.reuters.com/x">Reuters</a>.</p>', live)
  ok('a link to a page of ours that does not exist is taken out, its words kept; real ones and sources stay', r.removed.length === 2 && r.html.includes('AI strategy for managers</p>'.slice(0, 24)) && !r.html.includes('ai-strategy-for-managers') && !r.html.includes('made-up') && r.html.includes('/resources/blog/agentic-ai-production-lessons') && r.html.includes('/services/training') && r.html.includes('reuters.com'), r.removed.join(' '))
  const content = readFileSync(join(process.cwd(), 'src/data/blog-posts/content/google-search-query-growth-ai-search.ts'), 'utf8')
  ok('the published article that linked a guide never written no longer does', !content.includes('ai-strategy-for-managers'))
}

async function week() {
  // Udemy, asked with the token, page by page; no token, no question
  const calls: { url: string; auth: string }[] = []
  const fake = (async (url: string, init?: RequestInit) => {
    calls.push({ url, auth: String((init?.headers as Record<string, string>)?.Authorization || '') })
    const body = calls.length === 1 ? { results: [{ id: 1, title: 'One', url: '/course/one/', is_published: true }], next: 'https://www.udemy.com/instructor-api/v1/taught-courses/courses/?page=2' } : { results: [{ id: 2, title: 'Two', url: '/course/two/', is_published: true }], next: null }
    return new Response(JSON.stringify(body), { status: 200 })
  }) as unknown as typeof fetch
  const got = await fetchUdemyCourses('tok', fake)
  ok('the Udemy courses are read with the token, every page', got?.length === 2 && calls.length === 2 && calls.every(c => c.auth === 'bearer tok'))
  ok('without a token Udemy is not asked', (await fetchUdemyCourses(undefined, fake)) === null && calls.length === 2)
  let threw = false
  try { await fetchUdemyCourses('bad', (async () => new Response('no', { status: 401 })) as unknown as typeof fetch) } catch { threw = true }
  ok('a refused token is an error, so the last list found is used', threw)

  let h = harness()
  // An old daily plan for today, with the page's news still to go out.
  h.store.s.days['2026-12-13'] = { date: '2026-12-13', researchedAt: 'x', researchAttempts: 1, slots: [{ id: '2026-12-13-1', date: '2026-12-13', at: at('2026-12-13', '09:30').toISOString(), kind: 'post', weekend: true, status: 'planned', genAttempts: 0, regens: 0, updatedAt: 'x', targets: { organization: { status: 'pending', at: 'x', attempts: 0 } } }] }
  await tick(h.d)
  const s = h.store.s
  const days = Object.values(s.days).filter(x => x.weekly)
  const slots = days.flatMap(x => x.slots.filter(sl => sl.stream))
  ok('seven days are planned ahead', days.length === 7, days.map(x => x.date).join(' '))
  ok('the profile posts 4 times in the week', slots.filter(x => x.stream === 'profile').length === 4)
  // The owner, 13 December 2026: the page posts once a week, a repost of one profile post; nothing of its own.
  ok('the page writes no post of its own, even with a new course to announce', !slots.some(x => x.stream === 'page') && await (async () => { const h3 = harness(); h3.d.catalogue = async () => ({ ...CAT, pageNew: [{ key: 'up-x', title: 'X', facts: ['We are building a new course, "X". It comes in January.'] }] }); h3.store.s.config.week = { ...h3.store.s.config.week, aheadDays: 14 }; await planWeek(h3.d, h3.store.s, h3.w.now); return !Object.values(h3.store.s.days).flatMap(x => x.slots).some(x => x.stream === 'page') })())
  const reposts = slots.filter(x => x.targets.organization && x.targets.organization.status === 'pending')
  ok('the page reposts one profile post a week, the course post first', reposts.length === 1 && reposts[0].postType === 'courses', reposts.map(x => `${x.date} ${x.postType}`).join(' '))
  ok('the old daily news for today does not go out', s.days['2026-12-13'].slots[0].status === 'skipped' && s.days['2026-12-13'].slots[0].targets.organization?.status === 'skipped')
  const prof = slots.filter(x => x.stream === 'profile').sort((a, b) => a.at.localeCompare(b.at))
  ok('no two profile posts of the same kind in a row', prof.every((x, i) => i === 0 || x.postType !== prof[i - 1].postType), prof.map(x => x.postType).join(' '))
  // A plan made before the change (every profile post reposted, the page's own posts) is put right on the next check.
  ok('an older plan keeps one repost a week and sets the page\'s own posts aside', await (async () => {
    const h4 = harness(); await tick(h4.d)
    const all = Object.values(h4.store.s.days).flatMap(x => x.slots)
    const pr = all.filter(x => x.stream === 'profile')
    for (const x of pr) x.targets.organization = { status: 'pending', at: x.at, attempts: 0 }
    const own: any = { id: '2026-12-16-g9', date: '2026-12-16', at: at('2026-12-16', '12:30').toISOString(), kind: 'post', weekend: false, stream: 'page', postType: 'course', status: 'planned', genAttempts: 0, regens: 0, updatedAt: 'x', targets: { organization: { status: 'pending', at: 'x', attempts: 0 } } }
    h4.store.s.days['2026-12-16'].slots.push(own)
    assignPageReposts(h4.store.s, h4.w.now)
    const left = pr.filter(x => x.targets.organization?.status === 'pending')
    return left.length === 1 && own.status === 'skipped' && own.targets.organization.status === 'skipped' && pr.filter(x => x.targets.organization?.reason === ONE_A_WEEK).length === pr.length - 1
  })())
  ok('a post that promises a link in the first comment, with no link to put there, breaks a rule', postProblems('AI-103 is open now.\n\nLink in the first comment.\n\n#AI #Azure', { voice: 'I', facts: 'AI-103 is open now.', hasLink: false }).some(p => /no link to put there/.test(p)) && !postProblems('AI-103 is open now.\n\nLink in the first comment.\n\n#AI #Azure', { voice: 'I', facts: 'AI-103 is open now.', hasLink: true }).some(p => /no link to put there/.test(p)))
  ok('my profile first, the page reposts 90 minutes later', prof.every(x => x.targets.member) && reposts.every(x => Date.parse(x.targets.organization!.at) - Date.parse(x.targets.member!.at) === 90 * 60_000))
  ok('every post but news knows its subject and facts now', slots.every(x => x.postType === 'news' ? !x.subject : !!x.subject?.facts.length))
  ok('you are asked once for what is missing', h.w.alerts.filter(a => /needs a few facts/.test(a)).length === 1)
  await tick(h.d)
  ok('a second tick plans nothing twice and does not ask again', Object.values(h.store.s.days).flatMap(x => x.slots).length === slots.length + 1 && h.w.alerts.filter(a => /needs a few facts/.test(a)).length === 1)

  // Monday's profile post: drafted, checked, published; the page reposts it (it is the week's course post).
  const mon = prof.find(x => x.date === '2026-12-14')!
  ok('Monday\'s post is the course post the page reposts', mon.postType === 'courses' && !!mon.targets.organization)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const monNow = () => h.store.s.days['2026-12-14'].slots.find(x => x.id === mon.id)!
  ok('Monday\'s post is drafted ahead and passes the rules', monNow().status === 'ready', `${monNow().status} ${monNow().reason || ''}`)
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('my profile posts at its time, the page waits', h.w.published.length === 1 && h.w.published[0].t === 'member')
  h.w.now = at('2026-12-14', '10:01'); await tick(h.d)
  const rep = h.w.published.find(p => p.t === 'organization')
  ok('then the page reposts my post', !!rep && rep.reshareOf === `urn:${monNow().draftId}:member`)
  ok('and the slot is done', monNow().status === 'done')
  ok('the post was drafted with this week\'s market as context, an opening and an ending', (monNow().context?.length || 0) === 1 && !!monNow().shape && !!monNow().ending)

  // Tuesday writes the same words again: rewritten, and held when it keeps repeating
  h.w.now = at('2026-12-15', '05:00'); await tick(h.d)
  const tue = h.store.s.days['2026-12-15'].slots.find(x => x.stream === 'profile')!
  ok('a post that repeats last post\'s words is held, not posted', tue.status === 'held' && /repeat/i.test(tue.reason || ''), tue.reason)
  ok('and it was asked to open differently from Monday', tue.shape !== monNow().shape)

  // A post that breaks the rules is rewritten, and held if it keeps breaking them.
  h = harness(); h.w.bad = 1
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const m2 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
  ok('a restyled draft is rewritten until it passes', m2.status === 'ready' && m2.regens === 1, `${m2.status} regens ${m2.regens}`)
  h = harness(); h.w.bad = 10
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const m3 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
  ok('a draft that keeps breaking the rules is held, not posted', m3.status === 'held' && /bold|symbol|hashtag/.test(m3.reason || ''), m3.reason)
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('and nothing goes out', h.w.published.length === 0)

  // An edit that breaks a rule after the draft passed is caught as it goes out.
  h = harness()
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const m4 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
  h.w.texts[m4.draftId!] = GOOD.replace('40% off', '70% off')
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('a post edited to break a rule is held as it goes out', h.w.published.length === 0 && h.store.s.days['2026-12-14'].slots.find(x => x.id === m4.id)!.targets.member?.status === 'held')

  // The first comment (with the link) failed as the post went out: tried again on the next checks, then emailed.
  for (const fixLater of [true, false]) {
    h = harness()
    const tries: string[] = []
    h.d.publish = async (id, t, o) => { h.w.published.push({ id, t, reshareOf: o.reshareOf }); return { urn: `urn:${id}:${t}`, ...(t === 'member' ? { commentError: 'LinkedIn rejected the comment (404)' } : {}) } }
    h.d.commentAgain = async (_id, t) => { tries.push(t); return fixLater && tries.length >= 2 ? { text: 'c' } : { text: 'The words of the comment', error: 'LinkedIn rejected the comment (404)' } }
    await tick(h.d)
    h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
    for (const hm of ['08:31', '08:46', '09:01', '09:16', '09:31']) { h.w.now = at('2026-12-14', hm); await tick(h.d) }
    const m5 = h.store.s.days['2026-12-14'].slots.find(x => x.stream === 'profile')!
    if (fixLater) ok('a first comment that failed is tried again and, once it goes, is no longer flagged', tries.length === 2 && !m5.targets.member!.commentError && m5.targets.member!.status === 'done', `${tries.length} ${m5.targets.member!.commentError}`)
    else ok('after four refusals, it stops trying and emails the words to add by hand', tries.length === 3 && m5.targets.member!.commentTries === 4 && h.w.alerts.some(a => /without its first comment/.test(a)), `${tries.length} ${h.w.alerts.join('|')}`)
  }

  // A news post finds its story on the day.
  h = harness()
  await tick(h.d)
  const news = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.postType === 'news')
  if (news) {
    h.w.now = new Date(Date.parse(news.at) - 3 * 3600_000); await tick(h.d)
    const n = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.id === news.id)!
    // Two searches: what changed for our courses (nothing here), then the top story
    ok('a news post gets a story on its day and passes', h.w.research === 2 && !!n.topic && !n.topic.course && n.status === 'ready', `${h.w.research} ${n.status} ${n.reason || ''}`)
  }

  // A change for one of our courses, from a primary source, comes before the top story, tied to the course
  h = harness()
  const asked: { pillars?: string[]; courses?: string[] }[] = []
  const courseTitle = CAT.courses[0].title
  const WATCH = { title: 'The exam outline changes on 20 January', angle: 'The skills measured change.', date: '2026-12-12', course: courseTitle, facts: ['Microsoft updated the skills measured for the exam on 20 January (Microsoft Learn).'], sources: [{ title: 'Microsoft Learn', url: 'https://learn.microsoft.com/credentials/' }] }
  h.d.research = async ctx => { asked.push({ pillars: ctx.pillars, courses: ctx.courses }); h.w.research++; return ctx.pillars?.includes('course-watch') ? [WATCH, { ...WATCH, title: 'About a course we do not teach', course: 'Some other course' }] : [] }
  await tick(h.d)
  const cw = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.postType === 'news')
  if (cw) {
    h.w.now = new Date(Date.parse(cw.at) - 3 * 3600_000); await tick(h.d)
    const n = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.id === cw.id)!
    ok('the course watch is asked first, with the titles of our courses', asked[0]?.pillars?.join() === 'course-watch' && !!asked[0]?.courses?.includes(courseTitle), JSON.stringify(asked[0]))
    ok('a change for one of our courses becomes the news post, tied to the course, with no link of ours (the source is the first comment), ending on a question', n.topic?.title === WATCH.title && n.subject?.facts?.some(f => f.includes(courseTitle)) === true && !n.subject?.link && n.ending === 'question' && n.status === 'ready' && asked.length === 1, `${n.status} ${n.topic?.title} ${asked.length}`)
  }
  {
    // A finding for a course we do not teach, or without a source, is not used
    const h3 = harness()
    h3.d.research = async ctx => { h3.w.research++; return ctx.pillars?.includes('course-watch') ? [{ ...WATCH, course: 'Some other course' }, { ...WATCH, sources: [] }] : [{ title: 'A bank lets an agent approve small loans', angle: 'x', date: '2026-12-13', facts: ['A bank let an AI agent approve small loans (Reuters).'], sources: [{ title: 'Reuters', url: 'https://example.com/r' }] }] }
    await tick(h3.d)
    const s3 = Object.values(h3.store.s.days).flatMap(x => x.slots).find(x => x.postType === 'news')
    if (s3) {
      h3.w.now = new Date(Date.parse(s3.at) - 3 * 3600_000); await tick(h3.d)
      const n3 = Object.values(h3.store.s.days).flatMap(x => x.slots).find(x => x.id === s3.id)!
      ok('a finding for a course we do not teach, or with no source, is left out; the top story is used', n3.topic?.title === 'A bank lets an agent approve small loans' && !n3.subject, `${n3.topic?.title}`)
    }
  }
  ok('a news post is in the first week', !!news)

  // The old daily plan is still there for anyone who switches back.
  h = harness(); h.store.s.config.plan = 'daily'
  ok('switching the plan back to daily plans no weekly posts', (await planWeek(h.d, h.store.s, h.w.now)) === 0)
}

/** Quiet days (owner, 14 December 2026): a post of the owner's own is booked, so the autopilot posts nothing that day. */
async function quietCheck() {
  const all = (h: ReturnType<typeof harness>) => Object.values(h.store.s.days).flatMap(x => x.slots)
  ok('the live default keeps out of the days with the owner\'s own December posts', ['2026-12-15', '2026-12-19', '2026-12-21', '2026-12-24'].every(x => DEFAULT_CONFIG.quietDates.includes(x)) && !DEFAULT_CONFIG.quietDates.includes('2026-12-20') && !DEFAULT_CONFIG.quietDates.includes('2026-12-14'))
  // A quiet day is not planned; the others are.
  let h = harness(); h.store.s.config.quietDates = ['2026-12-15', '2026-12-17']
  await tick(h.d)
  const prof = all(h).filter(x => x.stream === 'profile')
  ok('a quiet day is not planned, the other days are', !prof.some(x => ['2026-12-15', '2026-12-17'].includes(x.date)) && prof.length === 2 && !h.store.s.days['2026-12-15']?.weekly, prof.map(x => x.date).join(' '))
  // A slot planned before the day became quiet: nothing drafted, nothing posted, not even late the next day.
  h = harness(); await tick(h.d)
  const tue = all(h).find(x => x.date === '2026-12-15' && x.stream === 'profile')!
  h.store.s.config.quietDates = ['2026-12-15']
  const written = h.w.n
  for (const [dt, hm] of [['2026-12-15', '05:00'], ['2026-12-15', '08:31'], ['2026-12-15', '10:30'], ['2026-12-16', '05:00']]) { h.w.now = at(dt, hm); await tick(h.d) }
  const t2 = all(h).find(x => x.id === tue.id)!
  ok('a slot on a quiet day is neither drafted nor posted, then or the next day', h.w.n === written && !h.w.published.some(p => p.id === t2.draftId) && !t2.draftId && t2.reason === QUIET, `${t2.status} ${t2.reason}`)
  // Taken off the list in time: the slot carries on as before.
  h = harness(); await tick(h.d)
  h.store.s.config.quietDates = ['2026-12-15']
  h.w.now = at('2026-12-15', '03:00'); await tick(h.d)
  h.store.s.config.quietDates = []
  h.w.now = at('2026-12-15', '05:00'); await tick(h.d)
  h.w.now = at('2026-12-15', '08:31'); await tick(h.d)
  const t3 = all(h).find(x => x.date === '2026-12-15' && x.stream === 'profile')!
  ok('a day taken off the list is drafted again (and goes through the usual checks)', !!t3.draftId && t3.reason !== QUIET && h.w.n > 0, `${t3.status} ${t3.reason || ''}`)
  // The week's one page repost never goes to a post on a quiet day, even one that already held it.
  h = harness(); await tick(h.d)
  const had = all(h).filter(x => x.stream === 'profile' && x.targets.organization?.status === 'pending').map(x => x.date)
  h.store.s.config.quietDates = [...had]
  assignPageReposts(h.store.s, h.w.now)
  const reps = all(h).filter(x => x.stream === 'profile' && x.targets.organization?.status === 'pending')
  ok('the page repost moves off a day that turns quiet, to a post that is not', had.length === 1 && reps.length === 1 && reps[0].date !== had[0], `${had.join(' ')} -> ${reps.map(x => x.date).join(' ')}`)
}

/** The critic (owner, 14 December 2026): every post scored, rewritten with the fixes, the best kept, one email with the score. */
async function criticCheck() {
  // The loop, alone
  const scoreOf: Record<string, number> = { A: 5, B: 7, C: 9 }
  const crit = async (t: string): Promise<Critique | null> => ({ score: scoreOf[t] ?? 0, reasons: [`scored ${t}`], fixes: [`fix ${t}`] })
  const steps: Record<string, string> = { A: 'B', B: 'C' }
  const cfg = { ...DEFAULT_CRITIC, target: 8, maxRewrites: 3 }
  const r1 = await sharpen('A', { cfg, critique: crit, improve: async t => steps[t] || null, problems: () => [], now: new Date('2026-12-14T00:00:00Z') })
  ok('it rewrites until the target and keeps the best version', r1.text === 'C' && r1.rating?.score === 9 && r1.rating.scores.join(',') === '5,7,9' && r1.rating.rewrites === 2 && r1.rating.fixes.length === 0, JSON.stringify(r1.rating))
  const r2 = await sharpen('A', { cfg, critique: crit, improve: async t => steps[t] || null, problems: t => (t === 'B' ? ['breaks a rule'] : []), now: new Date() })
  ok('a rewrite that breaks a rule is never kept, however it would score', r2.text === 'A' && r2.rating?.score === 5 && r2.rating.rewrites === 3 && r2.rating.fixes.length === 1)
  const r3 = await sharpen('A', { cfg: { ...cfg, maxRewrites: 1 }, critique: crit, improve: async () => 'B', problems: () => [], now: new Date() })
  ok('it stops after the most rewrites allowed, and says what it would still change', r3.text === 'B' && r3.rating?.rewrites === 1 && r3.rating.fixes[0] === 'fix B')
  const r4 = await sharpen('A', { cfg, critique: async t => (t === 'A' ? { score: 7, reasons: [], fixes: [] } : { score: 6, reasons: [], fixes: [] }), improve: async () => 'B', problems: () => [], now: new Date() })
  ok('a lower-scoring rewrite does not replace a better draft', r4.text === 'A' && r4.rating?.score === 7)
  const r5 = await sharpen('A', { cfg, critique: async () => { throw new Error('down') }, improve: async () => 'B', problems: () => [], now: new Date() })
  ok('a critic that does not answer never stops the post: it goes out unscored', r5.text === 'A' && r5.rating === null)
  ok('the settings are kept in bounds', JSON.stringify(criticCfg({ target: 42, maxRewrites: -3, enabled: 'yes' })) === JSON.stringify({ enabled: true, target: 10, maxRewrites: 0, email: true }) && criticCfg(undefined).target === 8)
  ok('the rubric asks for the learner\'s side without inventing one', /learners often ask me/.test(RUBRIC) && /a specific learner, a quote, a count or a result that is not in the facts( or the REAL MOMENT)? is invented/.test(RUBRIC))
  ok('the reply is read: score kept between 0 and 10, at most 5 short lines', (() => { const c = readCritique('{"score": "8.4/10", "reasons": ["a","b","c","d","e","f"], "fixes": []}'); return c?.score === 8.5 && c.reasons.length === 5 })() && readCritique('{"score": 99}')?.score === 10 && readCritique('no json') === null)

  // In the plan: Monday's course post is scored, rewritten once, and the better words go out
  const BETTER = GOOD.replace('Which lab would you start with?', 'Which lab would you build first at work?')
  const h = harness()
  const mails: { subject: string; html: string }[] = []
  h.d.alert = async (subject, html) => { mails.push({ subject, html }); h.w.alerts.push(subject) }
  h.d.critique = async ({ text }) => (text === BETTER ? { score: 8.5, reasons: ['A specific question at the end.'], fixes: [] } : { score: 6, reasons: ['The question is general.'], fixes: ['Ask which lab they would build first at work.'] })
  h.d.improve = async () => BETTER
  h.d.setText = async (id, text) => { h.w.texts[id] = text }
  await tick(h.d)
  h.w.now = at('2026-12-14', '05:00'); await tick(h.d)
  const mon = Object.values(h.store.s.days).flatMap(x => x.slots).find(x => x.date === '2026-12-14' && x.stream === 'profile')!
  ok('the post is scored, rewritten with the fixes, and the better version is in the draft', mon.status === 'ready' && mon.rating?.score === 8.5 && mon.rating.scores.join(',') === '6,8.5' && h.w.texts[mon.draftId!] === BETTER, `${mon.status} ${JSON.stringify(mon.rating)}`)
  const mail = mails.find(m => /Rated 8\.5\/10/.test(m.subject))
  ok('one email with the score, the reasons, the time in India and the post with its line breaks', !!mail && /Mon, 14 Dec/.test(mail.subject) && mail.html.includes('8.5 out of 10') && mail.html.includes('A specific question at the end.') && /8:30\s?am/i.test(mail.html) && mail.html.includes('Which lab would you build first at work?') && mail.html.includes('white-space:pre-wrap') && mail.html.includes('/admin/autopilot'), mail?.subject)
  ok('the page\'s repost time is in the email too', !!mail && /reposts it at 10:00\s?am/i.test(mail.html))
  h.w.now = at('2026-12-14', '05:20'); await tick(h.d)
  ok('only one email per post', mails.filter(m => /^Rated/.test(m.subject)).length === 1)
  h.w.now = at('2026-12-14', '08:31'); await tick(h.d)
  ok('the better version is the one posted', h.w.published.some(p => p.t === 'member' && h.w.texts[p.id] === BETTER))

  // Switched off: as before, no score and no email
  const off = harness()
  off.store.s.config.critic = { ...DEFAULT_CRITIC, enabled: false }
  let asked = 0
  off.d.critique = async () => { asked++; return { score: 3, reasons: [], fixes: [] } }
  off.d.improve = async () => BETTER
  await tick(off.d); off.w.now = at('2026-12-14', '05:00'); await tick(off.d)
  const m2 = Object.values(off.store.s.days).flatMap(x => x.slots).find(x => x.date === '2026-12-14' && x.stream === 'profile')!
  ok('with the critic off, posts go out as before: no score, no email', asked === 0 && !m2.rating && m2.status === 'ready' && !off.w.alerts.some(a => /^Rated/.test(a)))

  // Words from a model are escaped in the email
  const e = ratingEmail({ text: 'Line one\n<script>alert(1)</script>', rating: { score: 7, target: 8, scores: [7], rewrites: 0, reasons: ['<img src=x onerror=alert(1)>'], fixes: ['use "this" & that'], at: '' }, at: at('2026-12-26', '09:30').toISOString(), tz: 'Asia/Kolkata', mode: 'auto' })
  ok('the email escapes every word a model wrote', !e.html.includes('<script>') && !e.html.includes('<img') && e.html.includes('&lt;script&gt;') && /Saturday, 26 December/.test(e.html) && /9:30\s?am/i.test(e.html))
}

/** Real moments (owner, 14 December 2026): only true moments, never invented; the finder's ones wait for his OK. */
async function momentCheck() {
  const T = '2026-12-14'
  const seed = seedBank()
  ok('the first moments are clean and pass every check', cleanBank(seed, T).moments.length === SEED_MOMENTS.length && momentProblems(cleanBank(seed, T)).length === 0, momentProblems(cleanBank(seed, T)).join(' | '))
  ok('no first moment names a learner or is waiting', SEED_MOMENTS.every(m => !m.person && !m.mayName && m.status === 'approved'))
  const junk = cleanBank({ moments: [
    { id: 'aaaa1111', text: 'A learner told me the labs made it click for them.', source: 'nonsense', date: '2030-01-01', person: '', mayName: true, status: 'weird' },
    { id: '../x', text: 'x'.repeat(2000), source: 'own-note', date: T },
    'not a moment',
  ], dismissed: ['ok-key:1', '<script>'] }, T)
  const j0 = junk.moments[0]
  ok('cleaning: an unknown source, a date ahead, a name flag with no name and a bad id are put right', !!j0 && j0.source === 'own-note' && j0.date === T && !j0.mayName && ['approved', 'suggested', 'paused'].includes(j0.status) && junk.moments.every(m => /^[a-z0-9]{4,16}$/.test(m.id) && m.text.length <= 420), JSON.stringify(junk.moments.map(m => [m.id, m.source, m.date, m.status, m.text.length])))
  ok('cleaning keeps only well-formed keys of what was turned down', junk.dismissed.join() === 'ok-key:1', junk.dismissed.join())
  const one = (p: Partial<Moment>) => momentProblems({ moments: [{ ...SEED_MOMENTS[0], ...p }], dismissed: [] })
  ok('a moment with a link, "free", an emoji or bold letters is refused', [one({ text: 'A learner liked it, see https://evil.example/x for more.' }), one({ text: 'A learner liked the free labs in my course.' }), one({ text: 'A learner liked the labs in my course 🚀' }), one({ text: `A learner liked ${toBold('the labs')} in my course.` }), one({ where: 'mail me at a@b.co' })].every(x => x.length > 0))
  ok('a moment that names a person who has not agreed is refused, and allowed once they agree', one({ text: 'Ali Ansari finished my Fabric course and thanked me.', person: 'Ali Ansari', mayName: false }).length > 0 && one({ text: 'Ali Ansari finished my Fabric course and thanked me.', person: 'Ali Ansari', mayName: true }).length === 0)
  const sug = suggestion({ key: 'udemy-review:9', source: 'udemy-review', where: 'Udemy', date: T, course: 'AI-103', text: 'A learner wrote: "Great labs 🔥🔥 and clear steps"' }, T)
  ok("a finder's suggestion loses its emoji, waits for approval and names nobody", !!sug && sug.status === 'suggested' && sug.addedBy === 'finder' && !sug.person && !/🔥/.test(sug.text))
  const merged = mergeFound({ moments: [sug!], dismissed: ['udemy-review:10'] }, [sug!, { ...sug!, id: 'bbbb2222', key: 'udemy-review:10' }, { ...sug!, id: 'cccc3333', key: 'udemy-review:11' }])
  ok('the finder adds only what is new: nothing already there, nothing turned down', merged.added.map(m => m.key).join() === 'udemy-review:11' && merged.bank.moments.length === 2)
  const r4 = reviewMoment({ key: 'udemy-review:1', source: 'udemy-review', course: 'AI-500', body: 'It goes well beyond the basics and the labs are excellent.', rating: 4.5, at: '2026-12-01T10:00:00Z' }, T)
  ok('a review of 4 stars or more with words becomes a suggestion that quotes it; a low or empty one does not', !!r4 && /4\.5 stars and wrote: "It goes well beyond/.test(r4.text) && r4.date === '2026-12-01' && !reviewMoment({ key: 'k:1', source: 'udemy-review', course: 'x', body: 'It goes well beyond the basics and the labs are excellent.', rating: 3, at: T }, T) && !reviewMoment({ key: 'k:2', source: 'udemy-review', course: 'x', body: 'Good', rating: 5, at: T }, T), r4?.text)
  const c = { id: 'c1', text: 'This course helped me prepare for the exam, the labs were the best part.', whole: true, verified: true, kind: 'comment', author: 'Someone', at: T }
  ok('a LinkedIn comment becomes a suggestion only when whole, checked, about learning and not our own', !!commentMoment(c, T, /\b(jalal|gennoor)\b/i) && !commentMoment({ ...c, verified: false }, T, /jalal/i) && !commentMoment({ ...c, author: 'Gennoor Tech' }, T, /\b(jalal|gennoor)\b/i) && !commentMoment({ ...c, text: 'Congratulations on the new office, looks lovely and bright!' }, T, /jalal/i))
  const counts = countMoments({ today: T, finished: [{ key: 'ai-103', title: 'AI-103', n: 12 }, { key: 'x', title: 'Small', n: 2 }], certificates: 9, complimentary: 3 })
  ok('counts from our own data: only numbers of 5 or more, no names', counts.length === 2 && counts.every(m => m.status === 'suggested' && /\d/.test(m.text)), counts.map(m => m.key).join())
  const stale = dropStaleCounts({ moments: [{ ...counts[0], key: 'studio-certificates:2026-11', id: 'dddd4444' }], dismissed: [] }, counts)
  ok("a new month's count replaces last month's unapproved one", stale.moments.length === 0)
  const fab = SEED_MOMENTS.find(m => /Fabric/.test(m.course))!
  const ai500 = SEED_MOMENTS.find(m => /AI-500/.test(m.course))!
  const now = new Date(`${T}T05:00:00Z`)
  ok('a post about one course takes a moment about that course', pickMoment(SEED_MOMENTS, { postType: 'courses', about: 'AI-500: Designing and Implementing Multi-Agent AI Solutions', used: {}, now })?.course === ai500.course)
  ok('a post about one course never takes a moment about another course', pickMoment(SEED_MOMENTS.filter(m => m.course && m.course !== ai500.course), { postType: 'courses', about: 'AI-500: Designing and Implementing Multi-Agent AI Solutions', used: {}, now }) === null)
  ok('a moment used in the last 30 days is not used again; one used longer ago is', pickMoment([fab], { postType: 'career', about: 'x', used: { [fab.id]: '2026-12-01T00:00:00Z' }, now }) === null && pickMoment([fab], { postType: 'career', about: 'x', used: { [fab.id]: '2026-10-01T00:00:00Z' }, now })?.id === fab.id)
  ok('a paused or waiting moment is never used', pickMoment([{ ...fab, status: 'paused' }, { ...fab, id: 'eeee5555', status: 'suggested' }], { postType: 'career', about: 'x', used: {}, now }) === null)
  ok('the writer is told to quote exactly, add nothing and not name the learner', /exactly as written/.test(momentBlock(toSlotMoment(fab), 'I')) && /Do not name or describe the person/.test(momentBlock(toSlotMoment(fab), 'I')))
  const fabReview = SEED_MOMENTS.find(m => m.source === 'udemy-review' && /Fabric/.test(m.course))!
  ok('a post that quotes the moment uses it; one that does not, does not', usesMoment('One learner wrote that the course "doesn\'t stop at building the solution". That is the point.', fabReview) && !usesMoment(GOOD, fabReview))
  const ud = SEED_MOMENTS.find(m => m.source === 'udemy-stats')!
  ok('the Udemy figures may be stated in a post: their numbers are facts', postProblems('My Udemy courses had 441 enrolments this year, with an average rating of 4.71.\n\nEvery review got an answer.\n\nWhat would you ask me?\n\n#AI #Learning', { voice: 'I', facts: `${FACTS}\n${ud.text}` }).filter(p => /number|figure/i.test(p)).length === 0)

  // The engine: an approved moment is offered to a post; a learner who has not agreed is never named
  const h = harness()
  h.d.moments = async () => [{ ...SEED_MOMENTS[0], id: 'ffff6666', course: '' }, { ...fab, id: 'gggg7777', status: 'suggested' }]
  let finds = 0
  h.d.findMoments = async () => { finds++; return ['Udemy reviews: none new'] }
  await tick(h.d); h.w.now = at('2026-12-14', '05:00'); await tick(h.d); h.w.now = at('2026-12-14', '06:00'); await tick(h.d)
  const offered = Object.values(h.store.s.days).flatMap(x => x.slots).filter(x => x.moment)
  ok('a post is offered an approved moment, never a waiting one', offered.length > 0 && offered.every(x => x.moment!.id === 'ffff6666'), String(offered.length))
  ok('the finder runs once a day, not on every tick (three ticks over two days: two searches)', finds === 2, String(finds))
  ok('a moment counts as used in the history only when the post used it', h.store.s.history.every(x => !x.momentId || Object.values(h.store.s.days).flatMap(d => d.slots).some(sl => sl.id === x.slotId && sl.momentUsed)))
  const e = ratingEmail({ text: 'Post', rating: null, at: at('2026-12-26', '09:30').toISOString(), tz: 'Asia/Kolkata', mode: 'auto', moment: { text: 'A learner wrote: "<b>great</b>"', source: 'udemy-review', date: '2026-12-01', course: 'AI-500', used: true }, suggestions: [{ text: '<script>x</script> review', source: 'udemy-review', date: '2026-12-02' }] })
  ok('the email says which real moment the post uses and lists new suggestions, escaped', /The real moment this post uses/.test(e.html) && /waiting for your OK/.test(e.html) && !e.html.includes('<script>') && !e.html.includes('<b>great'))
  ok('the critic says whether the post used the moment', readCritique('{"score": 8, "reasons": ["a"], "fixes": [], "usedMoment": true}')?.usedMoment === true && readCritique('{"score": 8, "reasons": ["a"], "fixes": []}')?.usedMoment === undefined)
}

// ---- More sources (owner, 16 December 2026: added "but don't enable"): the Microsoft Learn transcript and the AI Academy
async function sourcesCheck() {
  ok('more sources are off unless the owner turns them on', !DEFAULT_CONFIG.moreSources)
  const made = {
    totalModulesCompleted: 600, totalLearningPathsCompleted: 150, totalTrainingMinutes: 30_000, contactEmail: 'someone@example.com', userName: 'someone',
    certificationData: {
      legalName: 'Made Up Person', totalExamsPassed: 33, totalActiveCertifications: 29,
      passedExams: [
        { examNumber: 'ZZ-901', examTitle: 'A Made-Up Exam', examDateTaken: '2026-12-01T06:00:00+00:00' },
        { examNumber: credentials[0].code, examTitle: 'Already stored', examDateTaken: '2026-10-02T06:00:00+00:00' },
        { examNumber: '<script>', examTitle: 'bad code', examDateTaken: '2026-12-02T00:00:00Z' },
        { examNumber: 'ZZ-902', examTitle: 'No date', examDateTaken: 'soon' },
        { examNumber: 'ZZ-903', examTitle: 'An old one the stored list leaves out', examDateTaken: '2022-03-01T00:00:00Z' },
      ],
      activeCertifications: [{ name: 'Made-Up Certified: Something', dateEarned: '2026-12-01T00:00:00Z', status: 'Active' }, { name: 'Gone', dateEarned: '2020-01-01', status: 'Expired' }],
    },
  }
  const l = parseTranscript(made, '2026-12-16')
  ok('the transcript gives its totals', l.examsPassed === 33 && l.activeCount === 29 && l.modules === 600 && l.learningPaths === 150 && l.hours === 500)
  ok('only exams with a real code and date are kept, newest first', l.exams.map(e => e.code).join() === `ZZ-901,${credentials[0].code},ZZ-903`, l.exams.map(e => e.code).join())
  ok('an expired certification is not counted as active', l.certs.length === 1)
  ok('the name, email and user name on the transcript are never kept', !/Made Up Person|someone/.test(JSON.stringify(l)))
  ok('nonsense gives an empty record, not a crash', parseTranscript('x', '2026-12-16').exams.length === 0 && parseTranscript(null, '2026-12-16').examsPassed === undefined)
  const sheet = factSheet(l)
  ok('the fact sheet uses the transcript numbers when read', sheet.some(f => /passed 33 Microsoft exams/.test(f) && /December 2026/.test(f)) && sheet.some(f => /600 modules and 150 learning paths, about 500 hours/.test(f)) && sheet.some(f => /hold 29 active/.test(f)))
  ok('without it, the stored numbers, exactly as before', factSheet().join('\n') === FACT_SHEET.join('\n') && FACT_SHEET.some(f => f.includes(`passed ${learnStats.examsPassed} Microsoft exams`)))
  ok('an exam the stored record lacks becomes the first career post', newExams(l).map(e => e.code).join() === 'ZZ-901' && careerSubjects(l)[0].key === 'cert-ZZ-901' && /ZZ-901, "A Made-Up Exam", in December 2026/.test(careerSubjects(l)[0].facts[0]))
  ok('without it, the career posts are as before', careerSubjects().map(c => c.key).join() === careerSubjects(null).map(c => c.key).join() && !careerSubjects().some(c => c.key === 'cert-ZZ-901'))
  const POST = `I passed 33 Microsoft exams, and the newest one changed how I teach.\n\nZZ-901 was the hardest yet. I wrote every lab twice before it clicked, and that is the part I now teach first.\n\nWhat would you study next?\n\n#Microsoft #Learning`
  ok('a post with the new number passes the rules with the new facts', !postProblems(POST, { voice: 'I', facts: [...sheet, ...careerSubjects(l)[0].facts].join('\n') }).some(p => /not in the facts/.test(p)), postProblems(POST, { voice: 'I', facts: [...sheet, ...careerSubjects(l)[0].facts].join('\n') }).join('; '))
  ok('and is caught with the stored numbers only', postProblems(POST, { voice: 'I', facts: FACT_SHEET.join('\n') }).some(p => /not in the facts/.test(p)))
  // The reader: only Microsoft's own host, and a size limit.
  const res = (url: string, body: string, status = 200) => Object.assign(new Response(body, { status }), {}) as Response & { url: string }
  const fake = (url: string, body: string, status = 200) => (async () => { const r = res(url, body, status); Object.defineProperty(r, 'url', { value: url }); return r }) as unknown as typeof fetch
  ok('the transcript is read from Microsoft Learn', (await fetchTranscript('2026-12-16', fake('https://learn.microsoft.com/api/profiles/transcript/share/x', JSON.stringify(made)))).examsPassed === 33)
  const refused = async (f: typeof fetch) => { try { await fetchTranscript('2026-12-16', f); return false } catch { return true } }
  ok('an answer sent on from another site is refused', await refused(fake('https://learn.microsoft.com.evil.example/x', JSON.stringify(made))) && await refused(fake('https://evil.example/learn.microsoft.com', JSON.stringify(made))))
  ok('a failed or oversized answer is refused', await refused(fake('https://learn.microsoft.com/x', '{}', 500)) && await refused(fake('https://learn.microsoft.com/x', ' '.repeat(2_000_001))))
}

week().then(reachCheck).then(gateCheck).then(blogCheck).then(quietCheck).then(criticCheck).then(momentCheck).then(sourcesCheck).then(() => {
  console.log(failed ? `\n${failed} FAILED` : '\nALL OK')
  process.exit(failed ? 1 : 0)
})
