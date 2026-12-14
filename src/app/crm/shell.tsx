'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { SessionProvider } from 'next-auth/react'
import { RefreshCw } from 'lucide-react'
import AdminShell, { GROUPS, findCurrent, useShell } from '@/components/admin/AdminShell'
import { CrmProvider, useCrm } from '@/components/crm/CrmContext'
import { DataError, PageHeader, btn, btnPrimary, small } from '@/components/admin/ui'
import { needsAnswer } from '@/lib/crm/replies'

/**
 * The CRM inside the one admin frame (audit 2026-12-14): the same menu, the same breadcrumb, the same sign-in
 * gate as the admin centre. The leads are loaded once per CRM visit (CrmProvider sits here, under the frame,
 * so moving between CRM pages keeps them). What the CRM's own top bar did is now the page header below:
 * the page's name, Refresh, New lead, and a notice when the leads could not be loaded. The count of replies
 * waiting goes to the "Replies" row of the menu.
 */
export default function CrmShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AdminShell>
        <CrmProvider>
          {/* The bar, then the page in the rest of the height: the CRM's workspaces (a lead, Replies) fill it and scroll inside */}
          <div className="h-full flex flex-col">
            <CrmBar />
            <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
          </div>
        </CrmProvider>
      </AdminShell>
    </SessionProvider>
  )
}

function CrmBar() {
  const pathname = usePathname() || ''
  const { leads, loading, loadError, reload, notify, isManager, userEmail } = useCrm()
  const { setBadge } = useShell()

  // Beside "Replies": the leads on this desk who wrote to us and are waiting for an answer. (The mailboxes are
  // looked at by the provider, every three minutes; see CrmContext.)
  const me = userEmail.toLowerCase()
  const waiting = leads.filter((l) => needsAnswer(l) && (isManager || !l.owner || l.owner.toLowerCase() === me)).length
  useEffect(() => { setBadge('/crm/inbox', waiting) }, [waiting, setBadge])

  const here = findCurrent(pathname, GROUPS)
  const title = /^\/crm\/leads\/./.test(pathname) ? 'Lead' : here?.item.label || 'CRM'
  const open = leads.filter((l) => !l.dumped).length

  return (
    <div className="shrink-0 px-4 pt-4 sm:px-5 lg:px-6 lg:pt-5">
      <PageHeader
        title={title}
        meta={<span>{loading ? 'Reading the leads…' : `${open} leads`}</span>}
        actions={<>
          <button type="button" onClick={() => reload().then(() => notify('Refreshed'))} className={`${btn} ${small}`} title="Read the leads again">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh
          </button>
          <Link href="/crm/leads?new=1" className={`${btnPrimary} ${small}`} title="Add a lead">New lead</Link>
        </>}
      />
      {loadError && <DataError what="the leads" detail={loadError} onRetry={() => { void reload() }} />}
    </div>
  )
}
