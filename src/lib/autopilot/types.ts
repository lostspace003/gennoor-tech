// LinkedIn autopilot: plans the week's posts for the owner's profile and the company page, drafts them ahead, and
// publishes each at its slot unless you got there first. A profile post goes out only once the owner approves it.
export type Kind = 'post' | 'poll' | 'motion'
export type TargetKey = 'organization' | 'member'

/**
 * What a post is about (owner, 13 December 2026). On the profile: `career` (an item of the owner's real record),
 * `news` ("what I would do about it", at most one post in three) and `course` (one of the owner's courses). On the
 * company page: `course` and `lab`, in a "we" voice. The page's daily news has stopped.
 */
export type Stream = 'career' | 'news' | 'course' | 'lab'
/** One post of the week: the day (0 Sunday ... 6 Saturday), the time and what it is about. */
export interface PlanEntry { day: number; time: string; stream: Stream }

export interface SlotCfg { time: string; kind: Kind }
export interface Config {
  /** Master switch: the big button on the Autopilot page. On by default; stays as the admin leaves it. */
  enabled: boolean
  /** 'auto' publishes by itself; 'review' only prepares drafts and never publishes. */
  mode: 'auto' | 'review'
  tz: string
  weekdaySlots: SlotCfg[]
  weekendSlots: SlotCfg[]
  targets: Record<TargetKey, boolean>
  /** The profile post goes out this long after the company page post, with a different opening line. */
  staggerMinutes: number
  /**
   * No longer read (13 December 2026). The profile always publishes its own post; the page reposts it (`pageReposts`).
   * Kept because saved settings carry it.
   */
  profileMode: 'reshare' | 'own'
  /** The profile's posts of the week: 3 or 4, mostly career. Each one waits for the owner's approval. */
  profilePlan: PlanEntry[]
  /** The company page's own posts of the week: 2 or 3, a course or a lab, in a "we" voice. */
  pagePlan: PlanEntry[]
  /** The company page reposts each profile post, with one line, this long after it. */
  pageReposts: boolean
  pageRepostMinutes: number
  /** At most this share of the profile's recent posts are news (owner: "at most one post in three"). */
  newsShareMax: number
  researchTime: string
  digestTime: string
  /** Drafts are prepared this long before their slot, so there is time to review and retry. */
  draftLeadMinutes: number
  /** A slot that could not publish within this window is skipped, never posted late. */
  missedGraceMinutes: number
  topics: string[]
  /** Topics we never post about; given to the writer and reviewer as instructions. */
  avoid: string[]
  /** A hard screen: a draft containing any of these words is held for you, whatever the reviewer said. */
  avoidKeywords: string[]
  weekendTheme: string
  alertEmail: string
  dailyMax: number
  minGapMinutes: number
  maxRegens: number
  /** Most posts about any one company in 7 days (relaxed only when a day cannot otherwise be filled). */
  companyWeeklyMax: number
  /** Companies exempt from that cap because they are the business's core (Microsoft has its own daily slot). */
  coreVendors: string[]
  /**
   * `weekdaySlots`, `weekendSlots` and `dailyMax` are no longer read for planning (13 December 2026): the week is
   * `profilePlan` and `pagePlan`.
   *
   * No longer read. The stream of each slot now comes from `pillarsFor()` in variety.ts, which changes with the day of
   * the week; this saved list could not be changed by a new release, because the saved settings win over the defaults.
   */
  slotPillars: string[]
}

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  mode: 'auto',
  tz: 'Asia/Kolkata',
  // Two posts a day, published without asking (owner, 27 November 2026: "I'm okay with 2 LinkedIn posts ... not
  // required to ask for an approval"). India's morning commute and the Gulf morning; the end of the workday plus Europe.
  weekdaySlots: [{ time: '08:30', kind: 'post' }, { time: '17:30', kind: 'post' }],
  // Weekends: a later start.
  weekendSlots: [{ time: '09:30', kind: 'post' }, { time: '17:00', kind: 'post' }],
  targets: { organization: true, member: true },
  staggerMinutes: 45,
  profileMode: 'own',
  // Owner, 13 December 2026: "3 or 4 posts a week instead of 14", mostly career and certification, news at most one
  // in three and always "what I would do about it". India's morning, when people who work in AI read LinkedIn.
  profilePlan: [
    { day: 1, time: '08:30', stream: 'career' },  // Monday
    { day: 3, time: '08:30', stream: 'career' },  // Wednesday
    { day: 5, time: '08:30', stream: 'course' },  // Friday
    { day: 6, time: '09:30', stream: 'news' },    // Saturday
  ],
  // "2 or 3 posts a week of its own, in a 'we' voice: a course, a lab, a new course. The link goes in the first comment."
  pagePlan: [
    { day: 2, time: '11:00', stream: 'course' },  // Tuesday
    { day: 4, time: '11:00', stream: 'lab' },     // Thursday (a course when there is no lab yet)
  ],
  pageReposts: true,
  pageRepostMinutes: 120,
  newsShareMax: 1 / 3,
  researchTime: '05:00',
  digestTime: '07:00',
  draftLeadMinutes: 240,
  missedGraceMinutes: 150,
  topics: [
    'AI agents and agentic AI: what actually works in production, on any vendor',
    'Microsoft: Azure AI Foundry, Copilot Studio, Agent Framework, Fabric, GitHub Copilot',
    'Google: Gemini, Vertex AI, Gemini Enterprise and Google Cloud AI',
    'AWS: Bedrock, AgentCore, SageMaker and Amazon Q',
    'OpenAI, Anthropic (Claude), Meta, Mistral and open-source models: launches and what they mean for IT teams',
    'MCP and agent protocols: how AI systems connect to enterprise tools',
    'AI security, governance and regulation: incidents, the EU AI Act, India rules',
    'AI skills, careers and certifications for IT professionals',
    'Big tech launches and benchmark claims, explained plainly',
  ],
  avoid: ['politics and elections', 'religion', 'attacks on named competitors or individuals', 'medical, legal or investment advice', 'unverified rumours or leaks', 'layoff news'],
  avoidKeywords: ['election', 'politic', 'religio', 'layoff', 'rumour', 'rumor', 'leaked', 'lawsuit against'],
  weekendTheme: 'Weekend reading: a week-in-review, a clear explainer, a myth-versus-fact, or a practical "save this for Monday" learning pick. Calmer and more useful than the weekday news posts.',
  alertEmail: 'admin@gennoor.com',
  dailyMax: 4,
  minGapMinutes: 60,
  maxRegens: 2,
  companyWeeklyMax: 1,
  coreVendors: ['microsoft'],
  // Weekday and weekend slots run post, poll, post, post: Microsoft first, a debate for the poll, then a real use
  // case and something hands-on.
  slotPillars: ['microsoft', 'debate', 'use-case', 'hands-on'],
}

/**
 * One idea from the research. `facts` and `terms` are what the writers work from (they have no web access):
 * the story in five to eight plain sentences, and the technical words a reader who is not technical needs
 * explained. `date` is the day it happened, so a stale idea can be dropped.
 */
export interface TopicIdea {
  title: string; angle: string; hook?: string; vendor?: string; heat?: number; why?: string; format?: string; pillar?: string; company?: string
  date?: string
  facts?: string[]
  terms?: { term: string; plain: string }[]
  /** What nobody has said yet, for an article to state plainly ("Microsoft has not said when ..."). */
  unknown?: string[]
  sources: { title: string; url: string }[]
  /** A career post: the key of the item of the owner's record it is about (`src/lib/autopilot/record.ts`). */
  recordKey?: string
}

export interface TargetState {
  status: 'pending' | 'publishing' | 'done' | 'manual' | 'skipped' | 'failed' | 'held'
  at: string
  attempts: number
  urn?: string
  doneAt?: string
  reason?: string
}

export interface Slot {
  id: string
  date: string
  at: string
  kind: Kind
  weekend: boolean
  topic?: TopicIdea
  draftId?: string
  /** Opening-line variant used for the personal profile so the two posts are not identical. */
  variant?: string
  status: 'planned' | 'drafting' | 'ready' | 'done' | 'held' | 'skipped'
  reason?: string
  genAttempts: number
  regens: number
  /** The admin took this slot over: the autopilot prepares nothing more and never publishes it. */
  manual?: boolean
  /** The admin wrote this slot's post in Social Studio (draftId points to it); handing back is then refused. */
  ownDraft?: boolean
  /** You approved this draft (button in the email or on the page), so it posts even in review mode. */
  approved?: boolean
  /** Whose post this is: the owner's profile (the page reposts it) or the company page's own. Old slots have none. */
  audience?: TargetKey
  stream?: Stream
  /** The course or lab of a course post (`src/data/course-promotions.ts`) and the offer it carries, if any. */
  promo?: { key: string; offer?: number }
  targets: Partial<Record<TargetKey, TargetState>>
  updatedAt: string
}

export interface DayPlan { date: string; researchedAt?: string; researchAttempts: number; researchError?: string; slots: Slot[]; digestSent?: boolean }

export interface HistoryEntry { at: string; title: string; angle?: string; vendor?: string; format?: string; pillar?: string; hook?: string; slotId?: string; audience?: TargetKey; stream?: Stream; recordKey?: string; promo?: string; offer?: number }

export interface State {
  config: Config
  days: Record<string, DayPlan>
  /** Recent topics, to avoid repeating ourselves: what, which vendor, which format and how the post opened. */
  history: HistoryEntry[]
  lock?: { until: string; by: string }
  lastTick?: string
  lastTickNote?: string
  /** dedupe key -> date it was last alerted, so one problem does not send an email every ten minutes */
  alerted: Record<string, string>
  log: { at: string; msg: string }[]
}

export const emptyState = (): State => ({ config: DEFAULT_CONFIG, days: {}, history: [], alerted: {}, log: [] })
