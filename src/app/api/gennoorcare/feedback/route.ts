import { NextRequest, NextResponse } from 'next/server'
import { appendLog, loadChat, saveChat } from '@/lib/bot/store'
import { clientIp, rateLimit } from '@/lib/rate-limit'

// PUBLIC, write-only: was the chat helpful, and did the visitor open the booking page. Only for a chat of ours that
// exists (its id is 24 random characters made by the server), and only these two facts.
export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(`bot-feedback:${clientIp(req.headers)}`, 12, 24 * 60 * 60_000)) return NextResponse.json({ success: true })
    const { chatId, helpful, comment, booking } = await req.json()
    const chat = await loadChat(chatId)
    if (!chat) return NextResponse.json({ success: true })
    if (booking === true) chat.booking = true
    if (typeof helpful === 'boolean') {
      chat.helpful = helpful
      if (typeof comment === 'string' && comment.trim()) chat.feedback = comment.trim().slice(0, 240)
      await appendLog({ at: new Date().toISOString(), sessionId: chat.id, q: '[feedback]', a: `${helpful ? 'Helpful' : 'Not helpful'}${chat.feedback ? `: ${chat.feedback}` : ''}`, links: [] })
    }
    await saveChat(chat)
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ success: true }) // feedback must never error at the visitor
  }
}
