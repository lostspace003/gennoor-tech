import { NextRequest, NextResponse } from 'next/server'
import { requireCrmUser } from '@/lib/crm/access'
import { BOUNDS, getBotSettings, saveBotSettings } from '@/lib/bot/settings'
import { getUsage } from '@/lib/bot/store'

export const dynamic = 'force-dynamic'

// MANAGERS ONLY: the controls of the website's assistant, and what today has used of its limits.
// What is sent is read by cleanSettings (src/lib/bot/settings.ts): known settings only, each inside its bounds.
async function answer(fresh: boolean) {
  return NextResponse.json({
    settings: await getBotSettings(fresh),
    bounds: BOUNDS,
    today: await getUsage(new Date().toISOString().slice(0, 10)),
    // The server's own switch wins over the one on the page, so the page must be able to say so
    offOnServer: process.env.GENNOORBOT_ENABLED === 'false',
  })
}

export async function GET() {
  const user = await requireCrmUser()
  if (!user?.isManager) return NextResponse.json({ error: 'Managers only' }, { status: 403 })
  return answer(true)
}

export async function POST(req: NextRequest) {
  const user = await requireCrmUser()
  if (!user?.isManager) return NextResponse.json({ error: 'Managers only' }, { status: 403 })
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }) }
  try {
    await saveBotSettings(body?.settings, user.email, body?.clearSaved === true)
    return answer(false)
  } catch (e) {
    console.error('bot-settings:', e)
    return NextResponse.json({ error: 'The controls could not be saved. Nothing was changed.' }, { status: 500 })
  }
}
