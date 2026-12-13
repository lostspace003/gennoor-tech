import { listAllLmsCourses, toCard } from '@/lib/lms'
import { courses as academyCourses } from '@/data/academy/courses'
import { credentials, credentialsAsOf, learnStats, transcriptUrl } from '@/data/credentials'
import { buildBook, buildFacts, pageGroup, SITE, type AcademyCourseIn, type LearnIn, type PageIn, type StudioCourseIn, type UdemyIn } from './offers'
import type { Fact, Offer } from './types'

// Reads our own sources once a day, for the autopilot's offer book and the founder's fact sheet (owner, 13 December
// 2026: "see my mslearn, see my linkedin, see website ... and next what may come up on our website in studio or udemy
// courses, the autopilot checks that and creates best post and plan it"):
//  - the Learning Studio catalogue and the AI Academy, from this site's own data;
//  - the website's sitemap, for any course or programme page the two above do not hold (a page is read for its title
//    and description only);
//  - the Udemy course pages listed on the Autopilot page;
//  - the public Microsoft Learn transcript (totals and the names of active certifications; never the name or e-mail
//    address it also carries).
// LinkedIn does not let an app read a personal profile, so what the owner wants from LinkedIn is added on the Autopilot
// page ("ownerFacts"). Every source may fail on its own: the book is built from what could be read, and the last good
// copy is kept by the caller.

const UA = 'GennoorAutopilot/1.0 (+https://gennoor.com)'
const SOURCE_HOSTS = ['gennoor.com', 'udemy.com', 'learn.microsoft.com']
/** Reads a page of one of our sources. A redirect to any other host is refused (docs/SECURITY.md: a link is judged by its host). */
const get = async (url: string, ms = 12_000) => {
  if (!ourSource(url, SOURCE_HOSTS)) throw new Error('not one of our sources')
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(ms), headers: { 'User-Agent': UA, Accept: 'text/html,application/json,application/xml;q=0.9' } })
  if (!ourSource(r.url || url, SOURCE_HOSTS)) throw new Error(`${new URL(url).hostname} sent us to another site`)
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`)
  return (await r.text()).slice(0, 3_000_000)
}

/** A page's own title and description, from its meta tags. Only text: tags and entities are removed. */
export function pageMeta(html: string): { title: string; description: string } {
  const meta = (name: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i'))?.[1]
    || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`, 'i'))?.[1] || ''
  const text = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;|&#34;/g, '"').replace(/&#39;|&apos;/g, '\'').replace(/&lt;|&gt;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400)
  return { title: text(meta('og:title') || html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || ''), description: text(meta('og:description') || meta('description')) }
}

/**
 * Is this an https address on one of these hosts (or their www.)? Judged by the host `new URL()` gives back, never by
 * the text: only our own site, Udemy and Microsoft Learn are ever read, whatever a sitemap, a setting or a redirect says.
 */
export const ourSource = (url: string, hosts: string[]) => { try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password && hosts.includes(u.hostname.replace(/^www\./, '')) } catch { return false } }
const allowed = ourSource

async function studio(): Promise<StudioCourseIn[]> {
  const all = await listAllLmsCourses()
  return all.map(c => {
    const card = toCard(c)
    return { slug: c.slug, code: c.code, title: c.title, subtitle: c.subtitle, level: c.level, kind: c.kind, vendor: c.vendor, outcomes: c.outcomes, audience: c.audience, lectures: card.lectures, hours: card.hours, published: c.published !== false, labs: true }
  })
}

const academy = (): AcademyCourseIn[] => academyCourses.map(c => ({
  slug: c.slug, title: c.title, subtitle: c.subtitle, status: c.status, availableFrom: c.availableFrom, duration: c.duration, chapterCount: c.chapterCount,
  hookSentence: c.hookSentence, whatYoullLearn: c.whatYoullLearn, url: (c as { interactiveUrl?: string }).interactiveUrl || `/academy/courses/${c.slug}`,
}))

/** Course and programme pages in the sitemap that the catalogue data does not hold, read for their title (at most `max`). */
async function sitemapPages(known: Set<string>, cache: Record<string, PageIn>, max = 30): Promise<PageIn[]> {
  const xml = await get(`${SITE}/sitemap.xml`)
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]).filter(u => allowed(u, ['gennoor.com']) && pageGroup(u))
  const out: PageIn[] = []
  let fetched = 0
  for (const url of [...new Set(urls)]) {
    const g = pageGroup(url)!
    if (known.has(g.id)) continue
    if (cache[url]) { out.push(cache[url]); continue }
    if (fetched >= max) continue
    fetched++
    try { const m = pageMeta(await get(url)); if (m.title) out.push(cache[url] = { url, ...m }) } catch { /* read again tomorrow */ }
  }
  return out
}

/**
 * Udemy courses. Each line of the setting is "link", or "link | title | one line about it". Udemy refuses automated
 * readers (it answered 403 on 13 December 2026), so a line with a title is used as given and nothing is fetched; a bare
 * link is tried once a day and reported when it cannot be read.
 */
export function udemyLines(lines: string[]): { url: string; title?: string; description?: string }[] {
  const out: { url: string; title?: string; description?: string }[] = []
  for (const line of lines) {
    const [link, title, description] = line.split('|').map(x => x.trim())
    if (!allowed(link, ['udemy.com'])) continue
    const path = new URL(link).pathname
    out.push({ url: /\/course\/[a-z0-9-]+/i.test(path) ? `https://www.udemy.com${path.match(/\/course\/[a-z0-9-]+/i)![0]}/` : link, title: title || undefined, description: description || undefined })
  }
  return out
}

async function udemy(lines: string[]): Promise<{ list: UdemyIn[]; note: string }> {
  const list: UdemyIn[] = []
  const failed: string[] = []
  for (const l of udemyLines(lines).slice(0, 30)) {
    if (l.title) { list.push({ url: l.url, title: l.title, description: l.description }); continue }
    if (!/\/course\//.test(l.url)) { failed.push(l.url); continue }
    try { const m = pageMeta(await get(l.url)); if (m.title && !/^udemy$/i.test(m.title)) list.push({ url: l.url, title: m.title.replace(/\s*\|\s*Udemy\s*$/i, ''), description: m.description }); else failed.push(l.url) } catch { failed.push(l.url) }
  }
  return { list, note: failed.length ? `${failed.length} Udemy link(s) could not be read (Udemy refuses automated readers): add the title after the link, as "link | title"` : '' }
}

/** Totals and active certification names from the public Microsoft Learn transcript. */
export async function learn(): Promise<LearnIn | null> {
  const share = transcriptUrl.match(/transcript\/([a-z0-9]+)/i)?.[1]
  if (!share) return null
  const j = JSON.parse(await get(`https://learn.microsoft.com/api/profiles/transcript/share/${share}`))
  const c = j?.certificationData || {}
  const n = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : undefined)
  return {
    examsPassed: n(c.totalExamsPassed),
    activeCount: n(c.totalActiveCertifications),
    active: (Array.isArray(c.activeCertifications) ? c.activeCertifications : []).map((x: any) => String(x?.name || x?.title || '').slice(0, 120)).filter(Boolean),
    modules: n(j?.totalModulesCompleted ?? j?.modulesCompleted),
    learningPaths: n(j?.totalLearningPathsCompleted ?? j?.learningPathsCompleted),
    hours: n(j?.totalTrainingMinutes) ? Math.round(Number(j.totalTrainingMinutes) / 60) : undefined,
  }
}

/** Everything read today. `cache` keeps the title of a website page, so a page is fetched once. */
export async function watchSources(o: { udemyUrls: string[]; ownerFacts: string[]; pageCache?: Record<string, PageIn> }): Promise<{ book: Offer[]; facts: Fact[]; note: string; pageCache: Record<string, PageIn> }> {
  const notes: string[] = []
  const cache = { ...(o.pageCache || {}) }
  const st = await studio().catch(e => { notes.push(`Learning Studio: ${String(e?.message || e).slice(0, 80)}`); return [] as StudioCourseIn[] })
  const ac = academy()
  const known = new Set([...st.filter(c => c.published).map(c => `studio:${c.slug}`), ...ac.map(c => `academy:${c.slug}`)])
  const pages = await sitemapPages(known, cache).catch(e => { notes.push(`sitemap: ${String(e?.message || e).slice(0, 80)}`); return [] as PageIn[] })
  const ud = o.udemyUrls.length ? await udemy(o.udemyUrls).catch(e => ({ list: [] as UdemyIn[], note: `Udemy: ${String(e?.message || e).slice(0, 80)}` })) : { list: [], note: 'no Udemy pages listed yet' }
  if (ud.note) notes.push(ud.note)
  const lr = await learn().catch(e => { notes.push(`Microsoft Learn: ${String(e?.message || e).slice(0, 80)}`); return null })
  const book = buildBook({ studio: st, academy: ac, pages, udemy: ud.list })
  const facts = buildFacts({
    learn: lr || { examsPassed: learnStats.examsPassed, modules: learnStats.modules, learningPaths: learnStats.learningPaths, hours: learnStats.learningHours },
    credentials, credentialsAsOf, mctSince: learnStats.mctSince, ownerFacts: o.ownerFacts,
  })
  return { book, facts, note: notes.join('; '), pageCache: cache }
}
