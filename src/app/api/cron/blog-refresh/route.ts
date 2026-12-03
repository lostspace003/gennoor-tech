import { after, NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { blogPostsMeta } from '@/data/blog-posts'
import { siteUrl } from '@/lib/tech-call-mail'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * Draws every article page again. Called by the deploy, after each new build is live (x-cron-secret, like the
 * other cron addresses); nobody else may call it.
 *
 * Why (December 2026): four articles the daily blog had shared on LinkedIn answered "not found" for days. The
 * server had stored a "not found" copy of each address, kept for a year, and a deploy does not remove old
 * files, so the new build's article never took its place. This marks every stored article copy stale and then
 * asks for each one, so the fresh copy is made at once instead of on some visitor's first click.
 *
 * Nothing from the request is used: the addresses come from our own list of posts.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRM_CRON_SECRET
  if (!secret || req.headers.get('x-cron-secret') !== secret) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // The deploy names the commit it has just put out. Until that build is the one answering, nothing is refreshed: drawing the
  // articles again with the build that is about to go would mend nothing (3 December 2026: the old build answered first).
  const build = process.env.BUILD_COMMIT || 'local'
  const expect = req.headers.get('x-expect-build')
  if (expect && expect !== build) return NextResponse.json({ waiting: true, build }, { status: 409 })
  // Every page, not only the articles: on 4 December 2026 /training and /contact also kept the previous build's copy after a
  // deploy. Each page is drawn again on its next visit; the articles are asked for below so theirs is ready at once.
  revalidatePath('/', 'layout')
  revalidatePath('/resources/blog/[slug]', 'page')
  revalidatePath('/resources/blog')
  const slugs = blogPostsMeta.map(p => p.slug)
  after(async () => {
    const base = siteUrl()
    // The first request after the refresh may still get the old copy while the new one is drawn; the second gets the new one.
    for (let round = 0; round < 2; round++) {
      for (const slug of slugs) {
        try { await fetch(`${base}/resources/blog/${slug}`, { signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'GennoorBlogRefresh/1.0' } }) } catch { /* the next visit draws it */ }
      }
    }
  })
  return NextResponse.json({ refreshed: slugs.length, build })
}
