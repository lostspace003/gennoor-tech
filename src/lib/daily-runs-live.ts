import { BlobServiceClient } from '@azure/storage-blob'
import { runCrmDigest } from '@/lib/crm/digest'
import { sendDailyReport } from '@/lib/daily-report-live'
import { startSiteIndex } from '@/lib/bot/site-index'
import { youtubeCommentsRun } from '@/lib/youtube-comments'
import { dailyRunsTick, type DailyJobId } from './daily-runs'

/** The daily jobs wired to the real things. Server only. The rules are in ./daily-runs.ts; read that first. */

const claimBlob = (day: string, job: DailyJobId) => {
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING
  if (!conn) throw new Error('AZURE_STORAGE_CONNECTION_STRING not configured')
  return BlobServiceClient.fromConnectionString(conn).getContainerClient('crm-data').getBlockBlobClient(`daily-runs/${day}/${job}.json`)
}
const json = { blobHTTPHeaders: { blobContentType: 'application/json' } }

/** Storage itself decides who is first: the file is created only if it is not there yet. */
async function claim(day: string, job: DailyJobId): Promise<boolean> {
  const body = JSON.stringify({ startedAt: new Date().toISOString() })
  try {
    await claimBlob(day, job).upload(body, Buffer.byteLength(body), { ...json, conditions: { ifNoneMatch: '*' } })
    return true
  } catch (e: any) {
    if (e?.statusCode === 409 || e?.statusCode === 412) return false
    throw e
  }
}

async function finish(day: string, job: DailyJobId, ok: boolean, note: string): Promise<void> {
  const body = JSON.stringify({ finishedAt: new Date().toISOString(), ok, note: note.slice(0, 1000) })
  await claimBlob(day, job).upload(body, Buffer.byteLength(body), json)
}

/** For the heartbeat. */
export const dailyRuns = () => dailyRunsTick({
  now: () => Date.now(),
  claim,
  finish,
  run: {
    'site-index': async () => ((await startSiteIndex()).started ? 'started' : 'already running'),
    'crm-digest': async () => {
      const r = await runCrmDigest()
      if (!r.success) throw new Error('The email service did not take the digest')
      return `sent, ${r.replies} to answer`
    },
    'youtube-comments': async () => (await youtubeCommentsRun('schedule')).join(' · '),
    'daily-report': async () => `sent for ${(await sendDailyReport()).day}`,
    'youtube-catch-up': async () => (await youtubeCommentsRun('catch-up')).join(' · '),
  },
})
