import { isWeekend, localParts, zonedToUtc } from './time'
import type { PostType, Slot, State, TargetKey, TargetState } from './types'
import {
  CAREER_ANGLES, PARTNER_SERVICES, careerTopic, courseTopic, labTopic, nextPageType, nextProfileType, partnerTopic,
  pickCourse, pickOffer, waitingNew, weekTimes,
} from './weekly'

// The weekly plan in the autopilot's state: placing the week's posts, and deciding what each one is about. Pure: no
// network, no clock but the one passed in. `tick` in engine.ts calls these.

const iso = (d: Date) => d.toISOString()
const DAY = 86_400_000

/** The next `n` local dates from today, with their day of the week. */
export function nextDates(now: Date, tz: string, n = 7): { date: string; dow: number }[] {
  const today = localParts(now, tz).date
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(Date.parse(`${today}T12:00:00Z`) + i * DAY)
    return { date: x.toISOString().slice(0, 10), dow: x.getUTCDay() }
  })
}

/**
 * Places the posts of the coming seven days, from the weekly times in the settings. A day planned the old way (the daily
 * news on the page) keeps only what already went out; everything else on it is replaced by the weekly plan. A time
 * that has passed, or is too close to write for, is not placed. Returns the new slots.
 */
export function placeWeek(s: State, now: Date, horizon = 7): Slot[] {
  const cfg = s.config
  const dates = nextDates(now, cfg.tz, horizon)
  for (const { date } of dates) {
    const day = s.days[date]
    if (day && !day.weekly) {
      day.slots = day.slots.filter(sl => sl.status === 'done' || Object.values(sl.targets).some(t => t && ['done', 'publishing'].includes(t.status)))
      day.weekly = true
      day.researchedAt ||= iso(now)
    }
  }
  const added: Slot[] = []
  for (const { date, time, channel } of weekTimes(dates, cfg)) {
    const day = s.days[date] ||= { date, researchAttempts: 0, slots: [], weekly: true, researchedAt: iso(now) }
    const key = `${channel}@${time}`
    if (day.planned?.includes(key)) continue
    ;(day.planned ||= []).push(key)
    const at = zonedToUtc(date, time, cfg.tz)
    if (at.getTime() <= now.getTime() + 30 * 60_000) continue
    const t = (when: Date): TargetState => ({ status: 'pending', at: iso(when), attempts: 0 })
    // A profile post goes out first; the page reposts it with one line. A page post is the page's alone.
    const targets: Partial<Record<TargetKey, TargetState>> = channel === 'member'
      ? { ...(cfg.targets.member ? { member: t(at) } : {}), ...(cfg.targets.member && cfg.targets.organization ? { organization: t(new Date(at.getTime() + (cfg.pageRepostMinutes ?? 90) * 60_000)) } : {}) }
      : (cfg.targets.organization ? { organization: t(at) } : {})
    if (!Object.keys(targets).length) continue
    const slot: Slot = {
      id: `${date}-${channel === 'member' ? 'p' : 'c'}${time.replace(':', '')}`, date, at: iso(at), kind: 'post', weekend: isWeekend(new Date(`${date}T12:00:00Z`).getUTCDay()),
      channel, status: 'planned', genAttempts: 0, regens: 0, targets, updatedAt: iso(now),
    }
    day.slots.push(slot)
    added.push(slot)
  }
  return added
}

/** Every slot of the weekly plan, oldest first. */
const weeklySlots = (s: State) => Object.values(s.days).flatMap(d => d.slots).filter(sl => sl.channel).sort((a, b) => a.at.localeCompare(b.at))

/** A slot whose subject may still change: planned, not written, not taken over, and still ahead. */
export const isOpen = (sl: Slot, now: Date) => sl.status === 'planned' && !sl.manual && !sl.draftId && Date.parse(sl.at) > now.getTime()

/**
 * Decides the kind and the subject of every open slot, in time order, so the rules hold across the whole plan: never the
 * same kind twice in a row on the profile, news at most one in three, a new course or a new certification first, every
 * course and every partner service in turn, the paid and the complimentary offer in turn. Slots already written keep what
 * they have, and count. Returns how many slots changed.
 */
export function assignPlan(s: State, now: Date): number {
  const all = weeklySlots(s)
  const courses = s.catalog?.courses || []
  const creds = s.catalog?.credentials || []
  const prev: Record<TargetKey, PostType[]> = { member: [], organization: [] }
  const takenCourses = new Set<string>(), takenSubjects = new Set<string>()
  // What the posts written or published in the last two weeks were about counts as taken.
  for (const sl of all) if (!isOpen(sl, now) && sl.status !== 'skipped' && sl.subject && Date.parse(sl.at) > now.getTime() - 14 * DAY) {
    takenSubjects.add(sl.subject)
    if (sl.type === 'page-new-course') takenSubjects.add(`page-new:${sl.subject.slice(7)}`)
    if (sl.subject.startsWith('course:')) takenCourses.add(sl.subject.slice(7))
  }
  // When a subject was last used, by any slot: the least recent goes next.
  const lastUse = (subject: string) => all.filter(x => x.subject === subject && x.status !== 'skipped').map(x => x.at).sort().pop() || ''
  const leastRecent = (keys: string[], prefix: string) => [...keys].sort((a, b) => lastUse(`${prefix}:${a}`).localeCompare(lastUse(`${prefix}:${b}`)) || keys.indexOf(a) - keys.indexOf(b))
  let changed = 0
  for (const sl of all) {
    const ch = sl.channel!
    if (!isOpen(sl, now)) { if (sl.type && sl.status !== 'skipped') prev[ch].push(sl.type); continue }
    const before = `${sl.type}|${sl.subject}|${sl.offer}|${sl.topic?.title}`
    let type: PostType
    sl.subject = undefined; sl.offer = undefined; sl.topic = undefined
    if (ch === 'member') {
      const newCourse = waitingNew(courses, 'member').some(c => !takenCourses.has(c.id))
      const newCred = creds.find(c => c.isNew && !c.posted && !takenSubjects.has(`cred:${c.key}`))
      type = nextProfileType(prev.member, newCourse ? 'course' : newCred ? 'career' : undefined)
      if (type !== 'course' && type !== 'career' && newCred) { const t2 = nextProfileType(prev.member, 'career'); if (t2 === 'career') type = t2 }
      if (type === 'course') {
        // Every course has had its turn lately: the one promoted longest ago goes again.
        const c = pickCourse(courses, 'member', takenCourses, now) || pickCourse(courses, 'member', new Set(), now)
        if (c) { const offer = pickOffer(c); sl.topic = courseTopic(c, 'course', offer); sl.subject = `course:${c.id}`; sl.offer = offer; takenCourses.add(c.id) }
        else type = nextProfileType(prev.member, undefined, ['course'])
      }
      if (type === 'career') {
        if (newCred) { sl.topic = careerTopic('', newCred); sl.subject = `cred:${newCred.key}` }
        else { const k = leastRecent(CAREER_ANGLES.map(a => a.key).filter(k => !takenSubjects.has(`career:${k}`)), 'career')[0] || CAREER_ANGLES[0].key; sl.topic = careerTopic(k); sl.subject = `career:${k}` }
      }
      if (type === 'partner') {
        const k = leastRecent(PARTNER_SERVICES.map(p => p.key).filter(k => !takenSubjects.has(`partner:${k}`)), 'partner')[0] || PARTNER_SERVICES[0].key
        sl.topic = partnerTopic(k); sl.subject = `partner:${k}`
      }
      // news: the story is found on the morning of the post, so it is today's (see `tick`)
    } else {
      // A new course is announced on the page too, even when the profile announced it the same week.
      const fresh = waitingNew(courses, 'organization').find(c => !takenSubjects.has(`page-new:${c.id}`))
      const withLabs = courses.filter(c => c.labs?.length)
      type = nextPageType(prev.organization, !!fresh, withLabs.length > 0)
      if (type === 'page-new-course' && fresh) { const offer = pickOffer(fresh); sl.topic = courseTopic(fresh, type, offer); sl.subject = `course:${fresh.id}`; sl.offer = offer; takenCourses.add(fresh.id); takenSubjects.add(`page-new:${fresh.id}`) }
      if (type === 'page-lab') {
        const labs = withLabs.flatMap(c => c.labs!.map(l => ({ c, l, key: `${c.id}|${l}` })))
        const key = leastRecent(labs.map(x => x.key).filter(k => !takenSubjects.has(`lab:${k}`)), 'lab')[0] || leastRecent(labs.map(x => x.key), 'lab')[0]
        const pick = labs.find(x => x.key === key)
        if (pick) { sl.topic = labTopic(pick.c, pick.l); sl.subject = `lab:${pick.key}` } else type = 'page-course'
      }
      if (type === 'page-course') {
        const c = pickCourse(courses, 'organization', takenCourses, now) || pickCourse(courses, 'organization', new Set(), now)
        if (c) { const offer = pickOffer(c); sl.topic = courseTopic(c, type, offer); sl.subject = `course:${c.id}`; sl.offer = offer; takenCourses.add(c.id) }
      }
    }
    sl.type = type
    if (sl.subject) takenSubjects.add(sl.subject)
    // A page post with nothing to say (no course could be read) is not written.
    if (ch === 'organization' && !sl.topic) { sl.status = 'skipped'; sl.reason = 'no course could be read from the sources for this page post' }
    prev[ch].push(type)
    if (`${sl.type}|${sl.subject}|${sl.offer}|${sl.topic?.title}` !== before) { changed++; sl.updatedAt = iso(now) }
  }
  return changed
}

/** After a post went out on its own channel: the course was promoted (with this offer), the new course announced, the certification posted. */
export function markPublished(s: State, slot: Slot, channel: TargetKey, now: Date) {
  if (channel !== slot.channel || !slot.subject) return
  const at = iso(now)
  if (slot.subject.startsWith('course:')) {
    const c = s.catalog?.courses.find(x => x.id === slot.subject!.slice(7))
    if (c) {
      c.lastPromoted = at
      if (slot.offer) c.lastOffer = slot.offer
      if (c.isNew) c.newAnnounced = { ...c.newAnnounced, [channel]: at }
    }
  }
  if (slot.subject.startsWith('cred:')) {
    const c = s.catalog?.credentials.find(x => x.key === slot.subject!.slice(5))
    if (c) { c.posted = at; c.isNew = false }
  }
}

/** The plan as a list for the weekly email and the page: when, whose, what kind, about what. */
export function planRows(s: State, from: Date, days = 7) {
  return weeklySlots(s).filter(sl => Date.parse(sl.at) >= from.getTime() - 60 * 60_000 && Date.parse(sl.at) < from.getTime() + days * DAY)
}
