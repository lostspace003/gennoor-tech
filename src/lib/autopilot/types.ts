// LinkedIn autopilot: plans the week's posts, drafts them ahead, and publishes each at its slot unless you got there first.
export type Kind = 'post' | 'poll' | 'motion'
export type TargetKey = 'organization' | 'member'
/**
 * Who a slot is for. "profile": the owner's own profile posts it, in the owner's voice, after the owner approves it;
 * the company page then reposts it with one line. "page": the company page's own post about a course or a lab.
 * Unset: a slot planned before 13 December 2026 (the page posted the news and the profile reshared it).
 */
export type Audience = 'profile' | 'page'

export interface SlotCfg {
  time: string; kind: Kind
  /** Who posts it. Unset is read as "profile". */
  audience?: Audience
  /** The days of the week it runs, 0 Sunday to 6 Saturday. Unset: every day of its list (weekday or weekend). */
  days?: number[]
}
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
   * 'own' since 13 December 2026: the profile publishes its own post and the page reposts it. 'reshare' (the profile
   * reposting the page) is still what a blog share does when asked; the autopilot no longer does it.
   */
  profileMode: 'reshare' | 'own'
  /**
   * Which plan the saved settings follow. Saved settings win over the defaults, so a new plan is put in place once, by
   * `loadState()`, when this is below `PLAN_VERSION`.
   */
  planVersion?: number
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
   * No longer read. The stream of each slot now comes from `pillarsFor()` in variety.ts, which changes with the day of
   * the week; this saved list could not be changed by a new release, because the saved settings win over the defaults.
   */
  slotPillars: string[]
}

/** The plan of 13 December 2026: the profile first, the page reposts it, and the page's own course posts. */
export const PLAN_VERSION = 2

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  mode: 'auto',
  tz: 'Asia/Kolkata',
  // The owner, 13 December 2026, after the Claude Duet posts on the profile did about thirty times better than the
  // page's daily news: 3 or 4 profile posts a week, each approved by the owner because it speaks in their name, and
  // the page's daily news stopped. The page reposts each profile post with one line, and puts out 2 or 3 posts a week
  // of its own about a course or a lab.
  // Profile: Monday, Wednesday and Friday at 08:30, Saturday at 10:00 (4 a week). Page: Tuesday and Thursday at 13:00.
  weekdaySlots: [
    { time: '08:30', kind: 'post', audience: 'profile', days: [1, 3, 5] },
    { time: '13:00', kind: 'post', audience: 'page', days: [2, 4] },
  ],
  weekendSlots: [{ time: '10:00', kind: 'post', audience: 'profile', days: [6] }],
  targets: { organization: true, member: true },
  // The page reposts the profile post this long after it went out.
  staggerMinutes: 90,
  profileMode: 'own',
  planVersion: PLAN_VERSION,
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
  dailyMax: 2,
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
  /** From our own record or catalogue, not from the web: the repeat check on themes does not apply, its own rotation does. */
  own?: boolean
  /** What it is about, for that rotation: an exam code, a course slug, a lab ("ai-500#Module 2"). */
  key?: string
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
  /** Opening-line variant used for the personal profile so the two posts are not identical (slots before 13 December 2026). */
  variant?: string
  /** Who posts it (see `Audience`). Unset on slots planned before 13 December 2026. */
  audience?: Audience
  /** The stream it was planned from (a key of `PILLARS` in variety.ts). */
  pillar?: string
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
  targets: Partial<Record<TargetKey, TargetState>>
  updatedAt: string
}

export interface DayPlan { date: string; researchedAt?: string; researchAttempts: number; researchError?: string; slots: Slot[]; digestSent?: boolean }

export interface HistoryEntry { at: string; title: string; angle?: string; vendor?: string; format?: string; pillar?: string; hook?: string; slotId?: string; audience?: Audience; key?: string }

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
