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
import { tick } from '@/lib/autopilot/engine'
import { liveDeps } from '@/lib/autopilot/live'
import { commentsTick } from '@/lib/linkedin-comments'
import { youtubeGuardTick } from '@/lib/youtube-comments'
import { snapshotReachDaily } from '@/lib/autopilot/reach-live'
import { inboxTick } from '@/lib/student-inbox-live'
import { courseUpdatesTick } from '@/lib/course-updates-live'
import { dailyRuns } from '@/lib/daily-runs-live'
import { livePlanTick } from '@/lib/social/plan-live'
import { liveSignInWatchTick } from '@/lib/linkedin-signin-watch-live'

let running = false

/**
 * Everything automatic is paused until this moment (owner, 26 December 2026: the Foundry bill went up; "other things
 * should not be working until 12th of January"; owner then asked for the 13th). No LinkedIn, CRM, YouTube, blog, newsletter, student inbox or daily
 * report work runs, so no model is called. What a visitor does on the site (forms, sign-in, the assistant, buying a
 * course, the emails those send) does not come through here and keeps working. It starts again by itself at midnight
 * India time on 13 January 2027; to start earlier, set a past date here and merge.
 */
export const PAUSED_UNTIL = Date.parse('2027-01-13T00:00:00+05:30')
export const automationPaused = (now = Date.now()) => now < PAUSED_UNTIL

/**
 * One heartbeat drives: the LinkedIn autopilot and the comments on our posts, posts and blogs you scheduled by hand, the blog publishing flow (merge, live, and a LinkedIn share only when
 * someone ticked it by hand), the daily blog (website only), replies from leads, and the weekly email of new posts.
 * Used by the cron route and by the in-app timer, so both do exactly the same work. A run already going is not doubled.
 */
export async function runHeartbeat(): Promise<void> {
  if (running) return
  if (automationPaused()) { console.log('heartbeat: paused until 13 January 2027 (India time)'); return }
  running = true
  try {
    const run = async (name: string, fn: () => Promise<string[]>) => {
      try { console.log(`[${name}]`, (await fn()).join(' | ')) } catch (e) { console.error(`[${name}] failed`, e) }
    }
    // First, so nothing slow makes them late: the CRM digest and YouTube comments at 10:30, the daily report and YouTube
    // catch-up at 19:30 India time, each once a day whoever calls (lib/daily-runs.ts)
    await run('daily-runs', () => dailyRuns())
    // Replies from leads: a reply moves the lead to Talking and a "stop" stops the emails, whether or not anyone has the CRM open
    await run('crm-replies', () => replyTick())
    // The autopilot is back (owner, 12 December 2026: "automatic post is required ... it should be viral, relevant to the
    // new content ... for the news that is happening every day"): a post on the day's top AI story and one on the day's news
    // subject (agents, machine learning, industries, ethics, rules). The big switch on the Autopilot page still decides.
    // The Claude video series and the film campaign stay off (owner, 4 December 2026); to bring one back, put its line
    // here again: videoSeriesTick(), campaignTick().
    await run('autopilot', () => tick(liveDeps()))
    // Once a day, only reading: the page's followers and the Udemy students, for the line over time on Autopilot analysis.
    await run('reach', () => snapshotReachDaily())
    // Once an hour: what students wrote on Udemy and the Studio, with drafted replies. Nothing is posted from here.
    await run('student-inbox', () => inboxTick())
    // An approved "what's new" note goes to the course's students a few at a time (nothing goes without approval)
    await run('course-updates', () => courseUpdatesTick())
    // Comments on our LinkedIn posts: read new ones, draft replies, and post those that pass every check (owner, 13 December
    // 2026: "Fully automatic"; the switch is on the LinkedIn comments page). The rest wait for Approve.
    await run('linkedin-comments', () => commentsTick())
    // Once an hour: obscene and abusive comments are taken off our YouTube videos by a fixed word rule, with no model
    // (owner, 16 December 2026). Answers are still given once a day, by the morning run.
    await run('youtube-guard', () => youtubeGuardTick())
    await run('blog-pipeline', () => pipelineTick(liveBlogPipelineDeps()))
    // A post due in the next 6 hours: is the LinkedIn sign-in it will use still accepted? One read, at most hourly, and
    // an email to reconnect if not (owner, 16 December 2026, after the 9:00 AM post failed on a cancelled sign-in).
    await run('linkedin-signin', () => liveSignInWatchTick())
    await run('social-scheduled', () => socialScheduleTick())
    await run('blog-scheduled', () => blogScheduleTick())
    // The 30-day LinkedIn plan (owner, 15 December 2026): two days before each post, its picture is drawn and checked
    // and it is scheduled above. After the scheduled posts, so a slow picture never makes a post late.
    await run('linkedin-plan', () => livePlanTick())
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
