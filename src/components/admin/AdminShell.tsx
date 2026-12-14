'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import RouteProgress from '@/components/portal/RouteProgress'
import BusyPointer from '@/components/BusyPointer'
import AdminThemeSwitch from '@/components/admin/AdminThemeSwitch'
import AdminJump, { type JumpItem } from '@/components/admin/AdminJump'
import { AskHost } from '@/components/admin/ui'
import { isAdminUser, isCrmManager } from '@/lib/crm/users'
import { confirmSession } from '@/lib/session-check'
import {
  LayoutDashboard, Linkedin, Sparkles, GraduationCap, MessageSquare, Users, PhoneCall, Mail, Menu, X, ExternalLink, Wallet, PenLine, Bot, Network, History,
  ChevronLeft, ChevronRight, ChevronDown, PanelLeftOpen, BarChart3, TrendingUp, Search, Globe, Lock, LogOut, MessageCircle, Award, Star,
  Film, CalendarDays, LineChart, Megaphone, MailCheck, MessagesSquare, Inbox, BellRing, Zap, Calendar, BadgeCheck, Handshake, FolderOpen, UsersRound,
  Phone, Settings, HardDrive, PieChart, ScrollText, ClipboardList, TvMinimalPlay,
} from 'lucide-react'

/**
 * THE frame of the back office: the admin centre and the CRM share it (audit 2026-12-14, "One admin shell").
 *
 * - The menu on the left has ONE level: groups of pages, every row a page (docs/DESIGN.md, "The menu").
 * - The bar on top says where you are: Group / Page / Record, drawn from GROUPS and the address.
 * - Who sees what: everyone on ADMIN_USERS sees every group; a person who has the CRM only sees the CRM
 *   group, and is taken to the CRM if they open an admin page. Team and GennoorCare chats are for CRM
 *   managers. Signed out, any page goes to the sign-in page and comes back after.
 * - Every row is a next/link: moving between pages never reloads the site. Only "View site" opens a tab.
 *
 * Pages tell the frame two small things through useShell(): a count beside a menu row (the CRM's replies
 * waiting) and the name of the record that is open (the lead's name), for the breadcrumb.
 */

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>
interface NavItem { href: string; label: string; icon: Icon; managerOnly?: boolean }
interface NavGroup { title: string; crm?: boolean; items: NavItem[] }

export const GROUPS: NavGroup[] = [
  { title: 'Overview', items: [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/admin/sessions', label: 'Work history', icon: History },
  ] },
  { title: 'Courses / LMS', items: [
    { href: '/admin/lms', label: 'Learning Studio', icon: GraduationCap },
    { href: '/admin/course-updates', label: "What's new emails", icon: BellRing },
    { href: '/admin/video-series', label: 'Cert videos', icon: Film },
  ] },
  { title: 'Learners', items: [
    { href: '/admin/learners', label: 'Learner analytics', icon: LineChart },
    { href: '/admin/learners/certificates', label: 'Certificates', icon: Award },
    { href: '/admin/learners/feedback', label: 'Course feedback', icon: Star },
    { href: '/admin/community', label: 'Community', icon: Users },
    { href: '/admin/student-inbox', label: 'Student inbox', icon: Inbox },
    { href: '/admin/comments', label: 'Blog comments', icon: MessageSquare },
  ] },
  { title: 'Sales', items: [
    { href: '/admin/payments', label: 'Payments', icon: Wallet },
    { href: '/admin/weekend', label: 'AI Weekend', icon: CalendarDays },
    { href: '/admin/events', label: 'Events', icon: Calendar },
    { href: '/admin/bookings', label: 'Calls & bookings', icon: PhoneCall },
    { href: '/admin/cowork', label: 'Cowork sign-ups', icon: ClipboardList },
  ] },
  { title: 'CRM', crm: true, items: [
    { href: '/crm/queue', label: 'Today', icon: Zap },
    { href: '/crm/leads', label: 'Leads', icon: Users },
    { href: '/crm/inbox', label: 'Replies', icon: Inbox },
    { href: '/crm/scheduler', label: 'Meetings', icon: Calendar },
    { href: '/crm/emails', label: 'Emails', icon: Mail },
    { href: '/crm/customers', label: 'Paid customers', icon: BadgeCheck },
    { href: '/crm/enquiries', label: 'Enquiries', icon: MessageSquare },
    { href: '/crm/partnerships', label: 'Partnerships', icon: Handshake },
    { href: '/crm/botlog', label: 'GennoorCare chats', icon: MessageCircle, managerOnly: true },
    { href: '/crm/documents', label: 'Files', icon: FolderOpen },
    { href: '/crm/team', label: 'Team', icon: UsersRound, managerOnly: true },
    { href: '/crm/playbook', label: 'Call guide', icon: Phone },
  ] },
  { title: 'Content', items: [
    { href: '/admin/blog', label: 'Blog studio', icon: PenLine },
    { href: '/admin/social', label: 'Social studio', icon: Sparkles },
  ] },
  { title: 'Marketing', items: [
    { href: '/admin/newsletter', label: 'Weekly email', icon: MailCheck },
    { href: '/admin/linkedin-hub', label: 'LinkedIn hub', icon: Network },
    { href: '/admin/autopilot', label: 'Autopilot', icon: Bot },
    { href: '/admin/autopilot-analysis', label: 'Autopilot analysis', icon: BarChart3 },
    { href: '/admin/linkedin-comments', label: 'LinkedIn comments', icon: MessagesSquare },
    { href: '/admin/youtube-comments', label: 'YouTube comments', icon: TvMinimalPlay },
    { href: '/admin/campaign', label: 'Film campaign', icon: Megaphone },
    { href: '/admin/emails', label: 'Email log', icon: ScrollText },
  ] },
  { title: 'Analytics', items: [
    { href: '/admin/analytics/traffic', label: 'Traffic', icon: TrendingUp },
    { href: '/admin/analytics/seo', label: 'SEO health', icon: Search },
    { href: '/admin/analytics/indexing', label: 'Indexing', icon: Globe },
  ] },
  { title: 'Azure costs', items: [
    { href: '/admin/azure-costs', label: 'Azure costs', icon: PieChart },
  ] },
  { title: 'Settings', items: [
    { href: '/admin/mailboxes', label: 'Mailboxes', icon: Mail },
    { href: '/admin/linkedin', label: 'LinkedIn connection', icon: Linkedin },
    { href: '/admin/settings/setup', label: 'Setup', icon: Settings },
    { href: '/admin/settings/storage', label: 'Storage', icon: HardDrive },
    { href: '/admin/settings/auth-log', label: 'Auth log', icon: Lock },
  ] },
]

/** The menu row a path belongs to: the longest row address it starts with (the dashboard only on itself). */
export function findCurrent(path: string, groups: NavGroup[] = GROUPS): { group: NavGroup; item: NavItem } | null {
  let best: { group: NavGroup; item: NavItem } | null = null
  for (const group of groups) for (const item of group.items) {
    const hit = item.href === '/admin' ? path === '/admin' : path === item.href || path.startsWith(item.href + '/')
    if (hit && (!best || item.href.length > best.item.href.length)) best = { group, item }
  }
  return best
}

// ── What pages tell the frame ──────────────────────────────────────────────────────────────────────

interface ShellApi {
  /** A count beside a menu row (0 hides it). */
  setBadge: (href: string, n: number) => void
  /** The name of the record that is open, for the breadcrumb ('' when none). */
  setRecord: (label: string) => void
}
const ShellContext = createContext<ShellApi>({ setBadge: () => {}, setRecord: () => {} })
export const useShell = () => useContext(ShellContext)

// Same idiom as the website's own menu: a quiet panel with a hairline border, the logo on top,
// monochrome icons, and a soft tinted pill on the current page.
const ROW = 'flex items-center gap-[11px] rounded-lg px-3 py-2 text-[13.5px] transition-colors duration-100'
const ROW_IDLE = 'text-gray-900 font-normal hover:bg-gray-100'
const ROW_ACTIVE = 'bg-primary-100 text-primary-600 font-semibold'

/** The Gennoor Tech logo, drawn inline in the brand colours so it sits cleanly on the rail. */
function RailLogo({ home, sub }: { home: string; sub: string }) {
  const arc: Array<[number, number]> = [[105.8, 84.0], [93.4, 99.9], [75.4, 108.8], [55.3, 108.9], [37.1, 100.3], [24.5, 84.6], [20.0, 65.0], [24.5, 45.4], [37.1, 29.7], [55.3, 21.1], [75.4, 21.2], [93.4, 30.1], [105.8, 46.0]]
  return (
    <Link href={home} aria-label={`Gennoor Tech ${sub.toLowerCase()} home`} className="flex select-none items-center gap-2.5">
      <svg viewBox="10 10 110 110" className="h-[42px] w-[42px] flex-shrink-0" aria-hidden="true">
        {arc.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={6.4} fill="#2563EB" />)}
        <circle cx={80} cy={65} r={6.4} fill="#F59E0B" /><circle cx={95} cy={65} r={6.4} fill="#F59E0B" /><circle cx={110} cy={65} r={6.4} fill="#2563EB" />
      </svg>
      <div className="min-w-0">
        <div className="text-[20px] font-extrabold leading-none tracking-[-0.01em] whitespace-nowrap">
          <span className="text-gray-800">Ge</span><span className="text-primary-600">nn</span><span className="text-amber-500">oo</span><span className="text-primary-600">r</span><span className="text-gray-800"> Tech</span>
        </div>
        <div className="mt-1 whitespace-nowrap text-[10.5px] font-bold uppercase tracking-[0.1em] text-gray-500">{sub}</div>
      </div>
    </Link>
  )
}

function Waiting({ text }: { text: string }) {
  return (
    <div className="h-dvh flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-500">{text}</p>
      </div>
    </div>
  )
}

/** Pages outside the frame: the sign-in page and the old CRM address that only redirects. */
const UNFRAMED = (p: string) => p.startsWith('/admin/login') || p.startsWith('/admin/crm-complete')

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || ''
  if (UNFRAMED(path)) return <>{children}</>
  return <Gate path={path}>{children}</Gate>
}

/**
 * Signed in, and allowed here: otherwise to the sign-in page, or (CRM only) to the CRM.
 * A failed or slow session check never signs the person out (14 December 2026: the owner was sent to the sign-in
 * page mid-work while the server was slow): the page stays, the server is asked again a few times
 * (confirmSession), and only a clear "no session" from the server leads to the sign-in page.
 */
function Gate({ path, children }: { path: string; children: React.ReactNode }) {
  const { data: liveSession, status, update } = useSession()
  const router = useRouter()
  // The last session seen: kept on screen while a re-check is under way
  const lastGood = useRef<typeof liveSession>(null)
  if (status === 'authenticated' && liveSession) lastGood.current = liveSession
  const session = status === 'authenticated' ? liveSession : lastGood.current
  const [checkFailed, setCheckFailed] = useState(false)
  const email = session?.user?.email || ''
  const admin = isAdminUser(email)
  const known = !!session
  const crmOnlyOnAdmin = known && !admin && path.startsWith('/admin')

  useEffect(() => {
    if (status !== 'unauthenticated') { setCheckFailed(false); return }
    let stop = false
    let again: ReturnType<typeof setTimeout> | undefined
    const check = async () => {
      const answer = await confirmSession()
      if (stop) return
      if (answer === 'signed-out') {
        const back = `${window.location.pathname}${window.location.search}`
        router.replace(`/admin/login?callbackUrl=${encodeURIComponent(back || '/admin')}`)
      } else if (answer === 'signed-in') {
        setCheckFailed(false)
        void update() // the session is there: refresh useSession
      } else {
        setCheckFailed(true) // the server is slow: keep the page, ask again in 20 s
        again = setTimeout(check, 20_000)
      }
    }
    void check()
    return () => { stop = true; if (again) clearTimeout(again) }
  }, [status, router, update])

  useEffect(() => {
    if (crmOnlyOnAdmin) router.replace('/crm/queue')
  }, [crmOnlyOnAdmin, router])

  if (!known || crmOnlyOnAdmin) {
    const text = checkFailed ? 'The server is slow to confirm your sign-in. Trying again…' : path.startsWith('/crm') ? 'Loading Gennoor CRM…' : 'Loading the admin centre…'
    return <Waiting text={text} />
  }
  return <Frame path={path} admin={admin} manager={isCrmManager(email)}>{children}</Frame>
}

/** The menu is open by default (it folds to icons, and that is remembered); on phones it is a drawer. */
function Frame({ path, admin, manager, children }: { path: string; admin: boolean; manager: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false) // mobile drawer
  const [collapsed, setCollapsed] = useState(false) // desktop: icons only
  const [badges, setBadges] = useState<Record<string, number>>({})
  const [record, setRecordState] = useState('')
  // Every group folds under its title, on phones AND on the desktop (owner, 19 November and 14 December 2026:
  // "a drop down opens and then we can see the things"; scrolling only when needed). The group of the page you
  // are on opens by itself; what you open or close is remembered in this browser. Icons-only mode shows all rows.
  const [unfolded, setUnfolded] = useState<Set<string>>(new Set())
  const [jump, setJump] = useState(false) // the "Go to" window
  const [mac, setMac] = useState(false)

  // Only what this person may open: the CRM group alone for the CRM team, manager rows for managers.
  const groups = useMemo(() => GROUPS
    .filter(g => admin || g.crm)
    .map(g => ({ ...g, items: g.items.filter(i => !i.managerOnly || manager) }))
    .filter(g => g.items.length > 0), [admin, manager])
  const here = findCurrent(path, groups)
  const hereGroup = here?.group.title

  const setBadge = useCallback((href: string, n: number) => setBadges(b => (b[href] === n ? b : { ...b, [href]: n })), [])
  const setRecord = useCallback((label: string) => setRecordState(label), [])
  const api = useMemo(() => ({ setBadge, setRecord }), [setBadge, setRecord])

  useEffect(() => { try { setCollapsed(localStorage.getItem('admin-rail') === 'collapsed') } catch { /* default open */ } }, [])
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('admin-menu-open') || '[]')
      if (Array.isArray(saved)) setUnfolded(s => new Set([...s, ...saved.filter((x: unknown) => typeof x === 'string')]))
    } catch { /* nothing saved */ }
  }, [])
  useEffect(() => { setOpen(false); setRecordState('') }, [path])
  useEffect(() => {
    if (hereGroup) setUnfolded(s => (s.has(hereGroup) ? s : new Set(s).add(hereGroup)))
  }, [hereGroup])
  const fold = (title: string) => setUnfolded(s => {
    const n = new Set(s); if (n.has(title)) n.delete(title); else n.add(title)
    try { localStorage.setItem('admin-menu-open', JSON.stringify([...n])) } catch { /* ignore */ }
    return n
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
      // Ctrl K (or ⌘ K) opens "Go to" from anywhere in the back office
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setJump(j => !j) }
    }
    try { setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) } catch { /* ignore */ }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const toggle = () => setCollapsed(c => { try { localStorage.setItem('admin-rail', c ? 'open' : 'collapsed') } catch { /* ignore */ } return !c })

  const jumpItems: JumpItem[] = groups.flatMap(g => g.items.map(i => ({ href: i.href, label: i.label, group: g.title, icon: i.icon })))
  const jumpKey = mac ? '⌘K' : 'Ctrl K'
  // The drawer always has words, even if the desktop rail was folded to icons in this browser
  const labels = !collapsed || open
  const home = admin ? '/admin' : '/crm/queue'
  // Deeper than the menu row (a lead, a campaign's partner): a third crumb, the record's name when the page gave one
  const deeper = !!here && path !== here.item.href && here.item.href !== '/admin'
  const recordLabel = record || (deeper ? (here!.item.href === '/crm/leads' ? 'Lead' : 'Details') : '')

  const crumbs = here ? (
    <>
      <span className="shrink-0 text-gray-500">{here.group.title}</span>
      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-gray-300" aria-hidden="true" />
      {deeper
        ? <Link href={here.item.href} className="shrink-0 text-gray-500 hover:text-gray-900">{here.item.label}</Link>
        : <span className="truncate font-medium text-gray-900" aria-current="page">{here.item.label}</span>}
      {deeper && <><ChevronRight className="w-3.5 h-3.5 shrink-0 text-gray-300" aria-hidden="true" /><span className="truncate font-medium text-gray-900" aria-current="page">{recordLabel}</span></>}
    </>
  ) : <span className="font-medium text-gray-900">{admin ? 'Admin centre' : 'CRM'}</span>

  return (
    <ShellContext.Provider value={api}>
      <div data-admin className="h-dvh flex bg-gray-50 text-gray-900">
        <RouteProgress />
        <BusyPointer />
        {open && <div className="fixed inset-0 z-40 bg-gray-900/25 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}

        <aside
          aria-label="Admin navigation"
          className={`fixed lg:static z-50 inset-y-0 left-0 w-[272px] max-w-[86vw] ${collapsed ? 'lg:w-[68px]' : 'lg:w-[248px]'} shrink-0 flex flex-col bg-gray-50 border-r border-gray-200 transition-[width,transform] duration-200 ease-out ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        >
          {/* Mobile header */}
          <div className="flex items-center justify-between h-[52px] pl-4 pr-2 border-b border-gray-200 lg:hidden">
            <span className="text-[15px] font-semibold">{admin ? 'Admin centre' : 'CRM'}</span>
            <button onClick={() => setOpen(false)} className="p-2.5 rounded-lg text-gray-500 hover:bg-gray-100" aria-label="Close the menu"><X className="w-5 h-5" /></button>
          </div>

          {/* Logo (it goes to the admin home) + fold button (desktop) */}
          <div className={`hidden lg:block relative ${labels ? 'px-4 pt-5 pb-3' : 'px-2 pt-3 pb-2'}`}>
            {labels ? (
              <>
                <RailLogo home={home} sub={admin ? 'Admin centre' : 'CRM'} />
                <button onClick={toggle} aria-label="Fold the menu to icons" title="Fold the menu to icons"
                  className="absolute -right-3 top-[30px] z-10 flex h-6 w-6 items-center justify-center rounded-full bg-raised border border-gray-300 text-gray-600 shadow-sm hover:text-gray-900 hover:border-gray-400">
                  <ChevronLeft className="w-[14px] h-[14px]" strokeWidth={2.25} />
                </button>
              </>
            ) : (
              <button onClick={toggle} aria-label="Open the menu" title="Open the menu" className="w-full flex items-center justify-center p-2 rounded-lg text-gray-500 hover:bg-gray-100">
                <PanelLeftOpen className="w-[17px] h-[17px]" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* One level: groups of pages. Every row is a page. */}
          <nav className="flex-1 overflow-y-auto px-3 py-1.5" aria-label="Admin sections">
            {groups.map((g, gi) => {
              const isOpen = unfolded.has(g.title)
              const listId = `admin-menu-${g.title.toLowerCase().replace(/[^a-z]+/g, '-')}`
              return (
                <div key={g.title} className={gi > 0 ? 'mt-1.5 pt-1.5 border-t border-gray-200' : ''}>
                  {labels && (
                    <>
                      {/* The title folds the group (every screen size) */}
                      <button type="button" onClick={() => fold(g.title)} aria-expanded={isOpen} aria-controls={listId}
                        className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-gray-500 hover:bg-gray-100">
                        <span>{g.title}</span>
                        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <ul id={listId} className={`space-y-0.5 ${labels && !isOpen ? 'hidden' : ''}`}>
                    {g.items.map(n => {
                      const on = here?.item.href === n.href
                      const count = badges[n.href] || 0
                      return (
                        <li key={n.href}>
                          <Link href={n.href} title={labels ? undefined : `${n.label}${count ? ` · ${count}` : ''}`} aria-current={on ? 'page' : undefined}
                            className={`${ROW} ${on ? ROW_ACTIVE : ROW_IDLE} ${labels ? '' : 'justify-center px-0 relative'}`}>
                            <n.icon className={`w-[17px] h-[17px] shrink-0 ${on ? 'text-primary-600' : 'text-gray-400'}`} strokeWidth={1.7} />
                            {labels && <span className="truncate flex-1">{n.label}</span>}
                            {count > 0 && (labels
                              ? <span className="px-1.5 py-0.5 min-w-[20px] text-center text-xs leading-none rounded-full bg-red-600 text-white">{count}</span>
                              : <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-red-600" aria-hidden="true" />)}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </nav>

          <div className={`border-t border-gray-200 ${labels ? 'p-3' : 'p-2'} space-y-0.5`}>
            <AdminThemeSwitch label={labels} className={`${ROW} ${ROW_IDLE} w-full text-left ${labels ? '' : 'justify-center px-0'}`} />
            <a href="/" target="_blank" rel="noreferrer" title="View site" className={`${ROW} ${ROW_IDLE} ${labels ? '' : 'justify-center px-0'}`}>
              <ExternalLink className="w-[17px] h-[17px] shrink-0 text-gray-400" strokeWidth={1.7} />{labels && <span>View site</span>}
            </a>
            <button onClick={() => signOut({ callbackUrl: '/admin/login' })} title="Sign out" className={`${ROW} ${ROW_IDLE} w-full text-left ${labels ? '' : 'justify-center px-0'} hover:text-red-600`}>
              <LogOut className="w-[17px] h-[17px] shrink-0 text-gray-400" strokeWidth={1.7} />{labels && <span>Sign out</span>}
            </button>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          {/* Phone top bar: the three-line button opens the same menu as a drawer, and the bar says where you are */}
          <header className="lg:hidden shrink-0 h-12 flex items-center gap-2 px-3 border-b border-gray-200 bg-raised min-w-0">
            <button onClick={() => setOpen(true)} aria-label="Open the menu" aria-expanded={open} className="w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-gray-700 hover:bg-gray-100"><Menu className="w-5 h-5" /></button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">{crumbs}</nav>
            <button onClick={() => setJump(true)} aria-label="Go to a page" className="ml-auto w-10 h-10 shrink-0 rounded-lg flex items-center justify-center text-gray-600 hover:bg-gray-100"><Search className="w-[18px] h-[18px]" /></button>
          </header>

          {/* Where you are (Group / Page / Record), and "Go to" */}
          <div className="hidden lg:block shrink-0 border-b border-gray-200 bg-raised">
            <div className="h-11 px-4 lg:px-6 flex items-center gap-3">
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] min-w-0">{crumbs}</nav>
              <button type="button" onClick={() => setJump(true)} aria-label="Go to a page" title={`Go to a page (${jumpKey})`}
                className="ml-auto flex h-8 w-64 max-w-[40%] items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-2.5 text-[13px] text-gray-500 hover:border-gray-400 hover:text-gray-700">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="flex-1 truncate text-left">Go to a page…</span>
                <kbd className="shrink-0 rounded border border-gray-200 bg-raised px-1.5 text-[11px] leading-[18px] text-gray-500">{jumpKey}</kbd>
              </button>
            </div>
          </div>
          {/* A fresh fade-in per admin page; the CRM's pages share one key so its leads (CrmProvider, in crm/layout) load once per visit */}
          <main key={path.startsWith('/crm') ? 'crm' : path} className="flex-1 min-h-0 overflow-y-auto admin-page-in">{children}</main>
        </div>
        <AdminJump items={jumpItems} open={jump} onClose={() => setJump(false)} />
        <AskHost />
      </div>
    </ShellContext.Provider>
  )
}
