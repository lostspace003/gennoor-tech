/**
 * Shared definitions for the counts the admin centre shows (audit 2026-12-14, fix 5): what an enquiry is, and
 * what a GennoorCare conversation is. The dashboard, the CRM's Enquiries page and the CRM tile all read these,
 * so their totals agree.
 *
 * Plain functions: the server routes and the pages share them.
 */
import { isStaffOrTest } from '@/lib/audience'
import { inRange } from '@/lib/ist-range'

/**
 * The rows of the `Enquiries` table that are real enquiries: a person asking us about training, a call or a
 * project. Sign-ups (Claude workshop, webinar, newsletter, outline downloads) and unsubscribes are kept in the
 * same table but are not enquiries.
 */
export const ENQUIRY_TYPES = [
  'ContactEnquiry', 'CustomTraining', 'PocRequest', 'ExpertCallBooking', 'TrainingEnquiry', 'CertificationEnquiry', 'JoinApplication',
] as const

/** The other kinds of row in the same table, shown on their own pages, never counted as enquiries. */
export const SIGNUP_TYPES = ['ClaudeCoworkRegistration', 'WebinarRegistration', 'NewsletterSubscription', 'OutlineDownload', 'Unsubscribe'] as const

export const ENQUIRY_LABEL: Record<string, string> = {
  ContactEnquiry: 'Contact form', CustomTraining: 'Custom training', PocRequest: 'Proof of concept', ExpertCallBooking: 'Call booking',
  TrainingEnquiry: 'Training enquiry', CertificationEnquiry: 'Certification enquiry', JoinApplication: 'Work with us',
  ClaudeCoworkRegistration: 'Claude workshop', WebinarRegistration: 'Webinar', NewsletterSubscription: 'Newsletter',
  OutlineDownload: 'Outline download', Unsubscribe: 'Unsubscribe',
}

/** Is a row of the Enquiries table (its PartitionKey or `type`) a real enquiry? */
export function isRealEnquiry(type: unknown): boolean {
  return (ENQUIRY_TYPES as readonly string[]).includes(String(type ?? ''))
}

export interface EnquiryLike { type?: string; partitionKey?: string; email?: string; createdAt?: string; timestamp?: string | Date }

/**
 * The real enquiries among rows: the right types, not from staff or test accounts, and inside the range of
 * India days when one is given. A row with no date at all is kept when no range is asked for.
 */
export function realEnquiries<T extends EnquiryLike>(rows: readonly T[], range?: { from: string; to: string }, isStaff: (e: unknown) => boolean = isStaffOrTest): T[] {
  return rows.filter(r => {
    if (!isRealEnquiry(r.type ?? r.partitionKey)) return false
    if (isStaff(r.email)) return false
    if (!range) return true
    return inRange(r.createdAt || r.timestamp, range)
  })
}

export interface BotLogLike { at: string; sessionId?: string; q?: string; leadCaptured?: boolean }

/** The line the lead form writes into the bot log: it is not a message from a visitor. */
export const isSyntheticBotRow = (l: BotLogLike) => !!l.leadCaptured || l.q === '[lead captured]'

/**
 * GennoorCare figures: conversations (different session ids), questions (visitor messages), leads (lead-form rows),
 * inside the range of India days when one is given. Rows without a session id count as one conversation each.
 */
export function botFigures(logs: readonly BotLogLike[], range?: { from: string; to: string }): { conversations: number; questions: number; leads: number } {
  const sessions = new Set<string>()
  let questions = 0
  let leads = 0
  let anon = 0
  for (const l of logs) {
    if (range && !inRange(l.at, range)) continue
    if (isSyntheticBotRow(l)) { leads++; continue }
    if (l.q === '[feedback]') continue // a thumb up or down is not a question
    questions++
    const id = String(l.sessionId || '')
    if (!id || id === 'anon') anon++
    else sessions.add(id)
  }
  return { conversations: sessions.size + anon, questions, leads }
}
