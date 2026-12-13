// LinkedIn autopilot: plans each week ahead (the founder's posts and the company page's), drafts each post ahead, checks it against the rules and publishes it at its time unless you got there first.
export type Kind = 'post' | 'poll' | 'motion'
export type TargetKey = 'organization' | 'member'

export interface SlotCfg { time: string; kind: Kind }

/** Who speaks: the founder's own profile ("I") or the company page ("we"). */
export type Voice = 'profile' | 'page'
/**
 * What a post is about (owner, 13 December 2026: "variety and planning and everything automated but follow the rules").
 * The profile rotates course, custom-training, partner, proof and news; the page course, labs, custom-training,
 * lms-build and partner. See `src/lib/autopilot/week.ts`.
 */
export type Stream = 'course' | 'labs' | 'custom-training' | 'lms-build' | 'partner' | 'proof' | 'news'
/** One weekly time: `day` 0 Sunday ... 6 Saturday, in the autopilot's time zone. */
export interface WeekSlotCfg { day: number; time: string }

/**
 * Something we offer, as one of our own sources states it: a course on the Learning Studio, AI Academy or Udemy, a
 * training programme on the website, custom training, a custom LMS build, working with us on Claude. `facts` are the
 * only things a post may say about it; `url` goes in the first comment.
 */
export interface Offer {
  id: string
  stream: 'course' | 'custom-training' | 'lms-build' | 'partner'
  source: 'studio' | 'academy' | 'udemy' | 'website' | 'owner'
  title: string
  url: string
  status: 'available' | 'upcoming'
  /** Whether it is paid or complimentary, exactly as the source says it. */
  access?: string
  facts: string[]
  /** A Learning Studio course with hands-on labs, so the page can post about a lab. */
  labs?: boolean
  /** A certification course: its exam code, for the reader who knows it. */
  exam?: string
}

/** One line of the founder's fact sheet and where it was read. Posts use nothing else about the founder. */
export interface Fact { text: string; source: 'microsoft-learn' | 'website' | 'linkedin' | 'owner' }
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
   * 2 since 13 December 2026: a weekly plan of original posts about what we offer, for the profile and the page
   * (src/lib/autopilot/week.ts), in place of daily news. A saved setting wins over a default, so `loadState` moves a
   * saved setting of version 1 to the new plan once.
   */
  planVersion?: number
  /** The founder's own posts each week: 3 or 4 (owner, 13 December 2026: "3 or 4 a week instead of 14"). */
  profileSlots: WeekSlotCfg[]
  /** The company page's own posts each week: 2 or 3. */
  pageSlots: WeekSlotCfg[]
  /** The page reposts each profile post with one line of its own, this long after it went out. 0: it does not. */
  pageRepostMinutes: number
  /** Udemy course pages to watch (and the instructor page, if any): new ones become posts. */
  udemyUrls: string[]
  /** Lines the owner adds to the fact sheet (for example from the LinkedIn profile): used as given. */
  ownerFacts: string[]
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
  // The founder publishes original posts (owner, 13 December 2026: "original posts, not reshares").
  profileMode: 'own',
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
  planVersion: 2,
  // The founder: Monday, Wednesday and Thursday mornings and Saturday late morning, India time (the Gulf and Europe
  // see the morning ones on their own morning). Four a week; remove one on the Autopilot page for three.
  profileSlots: [{ day: 1, time: '08:30' }, { day: 3, time: '08:30' }, { day: 4, time: '17:30' }, { day: 6, time: '10:30' }],
  // The page: Tuesday and Friday late morning, Thursday before lunch. Never the same hour as a profile post.
  pageSlots: [{ day: 2, time: '11:30' }, { day: 4, time: '11:30' }, { day: 5, time: '11:30' }],
  pageRepostMinutes: 120,
  udemyUrls: [],
  ownerFacts: [],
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
  /** The autopilot's weekly plan (planVersion 2): who speaks, what about, which offer and which angle. */
  voice?: Voice
  stream?: Stream
  offerId?: string
  angle?: string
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

export interface HistoryEntry { at: string; title: string; angle?: string; vendor?: string; format?: string; pillar?: string; hook?: string; slotId?: string; voice?: Voice; stream?: Stream; offerId?: string; date?: string }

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
  /** Weeks already planned (the Monday's date -> when). */
  weeks?: Record<string, string>
  /** The offers and the fact sheet as last read from our sources, and the day they were read. */
  book?: Offer[]
  facts?: Fact[]
  watchedOn?: string
  watchNote?: string
  /** Every offer (id and status) ever seen, with the day it was first seen: something new is announced once. */
  seen?: Record<string, string>
  /** New offers waiting for a post: the profile's first course post, then the page's. */
  announce?: { id: string; voices: Voice[]; since: string }[]
  /** The title and description of each website page read by the watcher, so a page is fetched once. */
  pageCache?: Record<string, { url: string; title: string; description?: string }>
}

export const emptyState = (): State => ({ config: DEFAULT_CONFIG, days: {}, history: [], alerted: {}, log: [] })
