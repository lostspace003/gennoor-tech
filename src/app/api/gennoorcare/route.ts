import { after, NextRequest, NextResponse } from 'next/server'
import { aiConfigured } from '@/lib/crm/ai'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { think, WEAK_MATCH, type Answer } from '@/lib/bot/agent'
import { botFirstName, isPlainQuestion } from '@/lib/bot/links'
import { abuseReply, readyToTalk, smallTalk } from '@/lib/bot/policy'
import { getBotSettings } from '@/lib/bot/settings'
import type { Chat, ChatTurn } from '@/lib/bot/chats'
import { addUsage, appendLog, getCachedAnswer, getUsage, isCacheableQuestion, loadChat, newChatId, questionKey, saveChat, setCachedAnswer, type UsageBump } from '@/lib/bot/store'

export const dynamic = 'force-dynamic'

/**
 * PUBLIC: one question to GennoorCare, the website's assistant. Anyone may call it, so everything is decided here
 * and nothing the browser says is believed: not the earlier answers (the chat is kept on the server, ./chats.ts),
 * not a link, not a name longer than one word.
 *
 * What stands between a stranger and the model, cheapest first (docs/SECURITY.md, "The chatbot"):
 *   the switch and the day's limits (Controls on the GennoorCare page), limits for one visitor and one chat, a pause
 *   after three attempts on the bot, fixed lines for greetings and attempts, saved answers, and a stop after four
 *   questions that are not for us. Then the model, and a gate on what it wrote (./policy.ts).
 */

const MAX_INPUT = 500
const MAX_BODY = 20_000
const DAY = 24 * 60 * 60_000
// Trying the assistant on this machine with the real model: nothing is written, no limit is used up
const READONLY = process.env.GENNOORBOT_READONLY === 'true'
const trial = new Map<string, Chat>()

const REST = 'Our assistant is resting for a moment. Please write to [admin@gennoor.com](mailto:admin@gennoor.com) or pick a time for a call, and a person will help you.'

interface Out { reply: string; offer?: Answer['offer']; ask?: Answer['ask']; next?: Answer['next']; offerLead?: boolean }

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text()
    if (raw.length > MAX_BODY) return NextResponse.json({ reply: 'That message is too long for me. Please ask in a few sentences.' }, { status: 413 })
    let body: any
    try { body = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }) }
    // A page opened before this version sends the whole chat; its last question is all that is read
    const old = Array.isArray(body?.messages) ? body.messages.filter((m: any) => m?.role === 'user').pop()?.content : ''
    const question = String(typeof body?.message === 'string' ? body.message : old || '').normalize('NFC').trim().slice(0, MAX_INPUT)
    if (!question) return NextResponse.json({ error: 'No question' }, { status: 400 })

    const settings = await getBotSettings()
    const ip = clientIp(req.headers)
    const now = new Date().toISOString()

    // ── before any reading or writing: the switch and the limits for one visitor ──
    const refuse = (out: Out, bump: UsageBump) => {
      if (!READONLY) after(() => addUsage(0, bump).catch(() => {}))
      return NextResponse.json({ ...out, links: [] })
    }
    if (!settings.enabled || process.env.GENNOORBOT_ENABLED === 'false') return NextResponse.json({ reply: REST, next: 'book', links: [] })
    if (!READONLY) {
      if (!rateLimit(`bot-minute:${ip}`, settings.perMinute, 60_000)) return refuse({ reply: 'One moment, please. You are asking faster than I can answer well.' }, { limited: 1 })
      if (!rateLimit(`bot-day:${ip}`, settings.perDay, DAY)) return refuse({ reply: 'We have covered a lot today. For anything more, please pick a time for a call or leave your email.', next: 'book', offerLead: true }, { limited: 1 })
    }

    // ── the chat so far, from our own store ──
    const known = READONLY ? trial.get(String(body.chatId)) : await loadChat(body.chatId)
    const chat: Chat = known && Date.now() - Date.parse(known.lastAt) < DAY
      ? known
      : { id: newChatId(), startedAt: now, lastAt: now, who: 'unknown', need: '', summary: '', turns: [], tokens: 0 }
    const name = botFirstName(body.visitorName)
    if (name) chat.name = name

    const finish = async (out: Out, turn: Partial<ChatTurn>, bump: UsageBump, tokens = 0, cached = false) => {
      const at = new Date().toISOString()
      chat.turns.push(
        { at: now, role: 'user', content: question },
        { at, role: 'assistant', content: out.reply, ...(out.offer ? { offer: { title: out.offer.title, url: out.offer.url } } : {}), ...turn },
      )
      chat.turns = chat.turns.slice(-120)
      chat.lastAt = at
      chat.tokens += tokens
      if (READONLY) trial.set(chat.id, chat)
      else {
        // The chat is saved before the answer leaves, so the next question finds it. The counting can come after.
        await saveChat(chat).catch((e) => console.error('[gennoorcare] chat not saved:', e?.message))
        after(async () => {
          await addUsage(tokens, bump).catch(() => {})
          await appendLog({ at: now, sessionId: chat.id, q: question, a: out.reply, links: out.offer ? [out.offer.url] : [], cached }).catch(() => {})
        })
      }
      return NextResponse.json({ ...out, chatId: chat.id, links: out.offer ? [{ title: out.offer.title, url: out.offer.url }] : [] })
    }

    // ── answers that need no model ──
    const asked = chat.turns.filter((t) => t.role === 'user').length
    if (asked >= settings.perChat) return finish({ reply: 'We have talked through a lot here. The best next step is a short call with our team.', next: 'book', offerLead: true }, { by: 'fixed', flag: 'limit' }, { limited: 1 })
    if (chat.turns.filter((t) => t.flag === 'abuse').length >= 3) return finish({ reply: 'I have paused this chat. Please write to [admin@gennoor.com](mailto:admin@gennoor.com) if you need help.' }, { by: 'fixed', flag: 'abuse' }, { blocked: 1 })
    const attempt = abuseReply(question)
    if (attempt) return finish({ reply: attempt }, { by: 'fixed', flag: 'abuse' }, { blocked: 1 })
    const hello = smallTalk(question)
    if (hello) {
      const first = !asked && /Hello/.test(hello)
      return finish({ reply: hello, ask: first ? { question: 'Who is it for?', options: ['For myself', 'For my team or company', 'For my college'] } : null }, { by: 'fixed', intent: 'other' }, { fixed: 1 })
    }

    // A saved answer is given to EVERY visitor who opens with the same words, so it may be shaped by nothing but those
    // words: only for a first question, in plain words, with no name told to the model.
    const opening = !asked && settings.cache && isCacheableQuestion(question) && isPlainQuestion(question)
    const key = questionKey(question, settings.cacheVersion)
    if (opening && !READONLY) {
      const hit = await getCachedAnswer<Answer>(key)
      if (hit?.reply) {
        chat.who = hit.who; chat.need = hit.need; chat.summary = hit.summary
        return finish({ reply: hit.reply, offer: hit.offer, ask: hit.ask, next: hit.next, offerLead: readyToTalk(question) }, { by: 'saved', intent: hit.intent }, { saved: 1 }, 0, true)
      }
    }

    // ── the model ──
    if (!aiConfigured()) return finish({ reply: REST, next: 'book', offerLead: true }, { by: 'fixed', flag: 'limit' }, { limited: 1 })
    if (!READONLY) {
      const used = await getUsage(now.slice(0, 10))
      if (used.tokens >= settings.dailyTokens || used.requests >= settings.dailyQuestions) return finish({ reply: REST, next: 'book', offerLead: true }, { by: 'fixed', flag: 'limit' }, { limited: 1 })
    }
    const recent = chat.turns.filter((t) => t.role === 'assistant').slice(-4)
    const wandering = recent.length === 4 && recent.every((t) => t.flag === 'off_topic')
    if (wandering) return finish({ reply: 'I can only help with learning AI, training a team or automating work. Shall we start with one of those?', ask: { question: 'What would help you most?', options: ['A course for me', 'Training for my team', 'Automate some work'] } }, { by: 'fixed' }, { fixed: 1 })

    const r = await think([...chat.turns.map((t) => ({ role: t.role, content: t.content })), { role: 'user', content: question }], { name: opening ? '' : chat.name, who: chat.who, need: chat.need })
    if (r.who !== 'unknown') chat.who = r.who
    if (r.need && r.intent !== 'off_topic') chat.need = r.need
    if (r.summary) chat.summary = r.summary
    const off = r.intent === 'off_topic'
    const answer: Answer = { reply: r.reply, offer: r.offer, ask: r.ask, next: r.next, intent: r.intent, who: r.who, need: r.need, summary: r.summary }
    // Kept for the next visitor only when our own pages stood behind it and no rule had to be mended
    if (opening && !READONLY && !off && !r.mended && r.best >= WEAK_MATCH) after(() => setCachedAnswer(key, answer).catch(() => {}))
    return finish(
      { reply: r.reply, offer: r.offer, ask: r.ask, next: r.next, offerLead: readyToTalk(question) || r.next !== 'none' },
      { by: 'model', intent: r.intent, ...(off ? { flag: 'off_topic' as const } : {}) },
      { requests: 1, ...(off ? { offTopic: 1 } : {}), ...(r.mended ? { mended: 1 } : {}) },
      r.tokens,
    )
  } catch (error) {
    // Azure's own safety filter refuses some messages: that is an answer, not a fault
    if (/content_filter|content management policy/i.test(String((error as Error)?.message))) return NextResponse.json({ reply: 'I cannot help with that. I am here for AI courses, training and automation.', links: [] })
    console.error('GennoorCare error:', error)
    return NextResponse.json({ reply: REST, next: 'book', offerLead: true, links: [] })
  }
}
