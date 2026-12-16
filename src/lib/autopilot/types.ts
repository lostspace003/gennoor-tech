// LinkedIn autopilot: plans the week ahead (the owner's profile first, the company page reposting it, and the page's own
// posts), drafts each post ahead, checks it against the rules, and publishes it at its time unless you got there first.
import { DEFAULT_CRITIC, type CriticCfg, type Rating } from './critic'
import type { SlotMoment } from './moments'

export type Kind = 'post' | 'poll' | 'motion'
export type TargetKey = 'organization' | 'member'

export interface SlotCfg { time: string; kind: Kind }

/** The kinds of post on the owner's profile, which take turns (see `nextProfileType` in weekly.ts). */
export type ProfileType = 'career' | 'courses' | 'partner' | 'news'
/** The kinds of post the company page writes itself. */
export type PageType = 'course' | 'lab' | 'new-course'
/** One post time of the week. `dow`: 0 Sunday ... 6 Saturday, in the autopilot's time zone. */
export interface WeekTime { dow: number; time: string }
/**
 * The weekly plan (owner, 13 December 2026). The profile posts 3 or 4 times a week in the owner's voice; the company
 * page reposts ONE of them a week with one line of its own, `repostAfterMinutes` later, and writes nothing of its own
 * (owner, 13 December 2026: "Once a week, repost of what is presented via the profile should be good enough").
 */
export interface WeekCfg {
  profile: WeekTime[]
  page: WeekTime[]
  repostAfterMinutes: number
  /** How many days ahead are planned. */
  aheadDays: number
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
  /** 'reshare': the profile reposts the company page post with a short note of its own. 'own': the profile publishes its own post. */
  profileMode: 'reshare' | 'own'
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
  /**
   * 'weekly': the weekly plan above (the default from 13 December 2026). 'daily': the old two news posts a day on the
   * page and the profile. A new field, so a saved older setting cannot hold the old daily news in place.
   */
  plan: 'weekly' | 'daily'
  week: WeekCfg
  /**
   * Days (YYYY-MM-DD, in the autopilot's time zone) on which the autopilot posts nothing: a post of the owner's own is
   * already booked in LinkedIn's scheduler for that day (owner, 14 December 2026: no second post on those days, "as of
   * now"). A day is not planned, and a slot already planned for it is neither drafted nor posted. Take a day off the
   * list (Settings, "Quiet days") and the autopilot plans and posts on it again.
   */
  quietDates: string[]
  /**
   * The critic (owner, 14 December 2026): each post of the weekly plan is scored out of 10, rewritten with the
   * critic's fixes until it reaches `target` (at most `maxRewrites` times), and emailed to `alertEmail` with its score.
   * See `src/lib/autopilot/critic.ts`.
   */
  critic: CriticCfg
  /**
   * More sources for the weekly plan (owner, 16 December 2026: add them "but don't enable"): the Microsoft Learn
   * transcript, read once a day for the fact sheet and new exams, and the AI Academy courses on gennoor.com. Off unless
   * the owner turns it on, on the Autopilot page. See `src/lib/autopilot/catalogue.ts` and `learn.ts`.
   */
  moreSources?: boolean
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
  profileMode: 'reshare',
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
  plan: 'weekly',
  week: {
    // The profile: Monday, Tuesday, Thursday mornings and Saturday (4 a week). The page posts once a week, a repost of
    // one of these (owner, 13 December 2026), so it has no times of its own; the engine ignores any saved page times.
    profile: [{ dow: 1, time: '08:30' }, { dow: 2, time: '08:30' }, { dow: 4, time: '08:30' }, { dow: 6, time: '09:30' }],
    page: [],
    repostAfterMinutes: 90,
    aheadDays: 7,
  },
  // The owner's own posts scheduled in LinkedIn from 15 to 24 December 2026: the autopilot keeps out of those days.
  quietDates: ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'],
  critic: DEFAULT_CRITIC,
}

/**
 * One idea from the research. `facts` and `terms` are what the writers work from (they have no web access):
 * the story in five to eight plain sentences, and the technical words a reader who is not technical needs
 * explained. `date` is the day it happened, so a stale idea can be dropped.
 */
export interface TopicIdea {
  title: string; angle: string; hook?: string; vendor?: string; heat?: number; why?: string; format?: string; pillar?: string; company?: string
  date?: string
  /** For a course-watch finding: the exact title of our course it concerns. */
  course?: string
  facts?: string[]
  terms?: { term: string; plain: string }[]
  /** What nobody has said yet, for an article to state plainly ("Microsoft has not said when ..."). */
  unknown?: string[]
  sources: { title: string; url: string }[]
}

export interface TargetState {
  status: 'pending' | 'publishing' | 'done' | 'manual' | 'skipped' | 'failed' | 'held'
  at: string
  attempts: number
  urn?: string
  doneAt?: string
  reason?: string
  /** The first comment (with the link) failed as the post went out; tried again on later checks (engine, 2e). */
  commentError?: string
  commentTries?: number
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
  targets: Partial<Record<TargetKey, TargetState>>
  updatedAt: string
  /** The weekly plan: whose post this is. 'profile' posts as the owner, then the page reposts it with one line. */
  stream?: 'profile' | 'page'
  /** The weekly plan: what kind of post (ProfileType for the profile, PageType for the page). */
  postType?: ProfileType | PageType
  /** The weekly plan: what the post is about and the only facts it may use. A news post gets its story on the day. */
  subject?: { key: string; title: string; facts: string[]; link?: { label: string; url: string } }
  /** The weekly plan: what is happening in the market this week, found as the post is drafted (the angle comes from it). */
  context?: TopicIdea[]
  /** The weekly plan: how the post opens and how it ends, so consecutive posts differ (see SHAPES in weekly.ts). */
  shape?: string
  ending?: string
  /** The angle the writer chose: why this post matters to the reader now. */
  angle?: string
  /** The critic's score of the version that goes out, with its reasons (critic.ts). Absent: not scored. */
  rating?: Rating
  /**
   * The real moment this post was offered (moments.ts, owner 14 December 2026), a copy taken when it was drafted. The
   * post may use it and nothing else of its kind. Absent: the bank had none that fitted.
   */
  moment?: SlotMoment
  /** Whether the post as it goes out uses that moment. */
  momentUsed?: boolean
}

export interface DayPlan { date: string; weekly?: boolean; researchedAt?: string; researchAttempts: number; researchError?: string; slots: Slot[]; digestSent?: boolean }

export interface HistoryEntry { momentId?: string; at: string; title: string; postType?: string; subjectKey?: string; shape?: string; ending?: string; text?: string; angle?: string; vendor?: string; format?: string; pillar?: string; hook?: string; slotId?: string }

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
  /** The last time the owner was asked by email for what the weekly plan is missing (Udemy links, new courses). */
  askedAt?: string
  /** The day (autopilot time zone) the finder last searched the owner's sources for real moments. */
  momentsFoundOn?: string
}

export const emptyState = (): State => ({ config: DEFAULT_CONFIG, days: {}, history: [], alerted: {}, log: [] })
