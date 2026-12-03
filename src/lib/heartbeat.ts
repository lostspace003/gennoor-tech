import { pipelineTick } from '@/lib/blog-pipeline'
import { liveBlogPipelineDeps } from '@/lib/blog-publish'
import { blogAutoTick } from '@/lib/blog-auto'
import { liveAutoDeps } from '@/lib/blog-auto-live'
import { warmTick } from '@/lib/linkedin-warm'
import { syncLeadGenLeads, adsAppConfigured } from '@/lib/linkedin-ads'
import { jobsTick } from '@/lib/linkedin-queue'
import { blogScheduleTick, socialScheduleTick } from '@/lib/scheduled-publish'
import { replyTick } from '@/lib/crm/reply-sync'
import { weeklyEmailTick } from '@/lib/newsletter-live'

let running = false

/**
 * One heartbeat drives: posts and blogs you scheduled by hand, the blog publishing flow (merge, live, and a LinkedIn share only when
 * someone ticked it by hand), the daily blog (website only), replies from leads, and the weekly email of new posts.
 * Used by the cron route and by the in-app timer, so both do exactly the same work. A run already going is not doubled.
 */
export async function runHeartbeat(): Promise<void> {
  if (running) return
  running = true
  try {
    const run = async (name: string, fn: () => Promise<string[]>) => {
      try { console.log(`[${name}]`, (await fn()).join(' | ')) } catch (e) { console.error(`[${name}] failed`, e) }
    }
    // Replies from leads: a reply moves the lead to Talking and a "stop" stops the emails, whether or not anyone has the CRM open
    await run('crm-replies', () => replyTick())
    // No automatic LinkedIn posts (owner, 4 December 2026: "hardly anyone is reaching out ... that auto post can be removed").
    // The autopilot, the Claude video series and the film campaign no longer run; their code and admin pages are kept.
    // To bring one back, put its line here again: tick(liveDeps()), videoSeriesTick(), campaignTick().
    await run('blog-pipeline', () => pipelineTick(liveBlogPipelineDeps()))
    await run('social-scheduled', () => socialScheduleTick())
    await run('blog-scheduled', () => blogScheduleTick())
    await run('linkedin-warm', () => warmTick())
    await run('linkedin-jobs', () => jobsTick())
    if (adsAppConfigured()) await run('linkedin-leadgen', async () => { const r = await syncLeadGenLeads(); return [`imported ${r.imported} of ${r.scanned}`] })
    await run('blog-auto', () => blogAutoTick(liveAutoDeps()))
    // The weekly email of new posts to the people who asked for it: one issue on Thursday, a few emails at a time
    await run('newsletter', () => weeklyEmailTick())
  } finally {
    running = false
  }
}
