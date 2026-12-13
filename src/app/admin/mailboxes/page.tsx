'use client'

import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Pill, Section } from '@/components/admin/ui'
import type { MailboxInfo } from '@/lib/mailboxes'

type Row = MailboxInfo & { status: 'ok' | 'missing' | 'error' | 'unknown'; total?: number; unread?: number }

const GROUPS: { key: MailboxInfo['group']; title: string; note: string }[] = [
  { key: 'Site', title: 'Used by the website', note: 'The site sends from these or tells visitors to write to them.' },
  { key: 'Team', title: 'Team mailboxes', note: 'Personal mailboxes. Not used by the site.' },
  { key: 'Spare', title: 'Ready, not used yet', note: 'These exist. Nothing sends from them. Each has a note on how to start using it.' },
]

const USE_LABEL: Record<string, string> = { sends: 'Sends', receives: 'Receives', copy: 'Gets a copy', ready: 'Ready' }

export default function MailboxesPage() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/admin/mailboxes').then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
      .then(d => setRows(d.mailboxes)).catch(e => setError(`Could not load (${e.message})`))
  }, [])

  const missing = rows?.filter(r => r.status === 'missing').length || 0
  return (
    <AdminPage title="Mailboxes" description="Every Gennoor mailbox, what the site does with it, and whether it exists in Microsoft 365 right now."
      meta={rows && <><span>{rows.length} mailboxes</span>{missing > 0 && <Pill tone="bad">{missing} not found</Pill>}</>}>
      <Notice tone="error">{error}</Notice>
      {!rows && !error && <Loading rows={4} label="Checking Microsoft 365" />}

      <div className="space-y-5">
        {rows && GROUPS.map(g => {
          const list = rows.filter(r => r.group === g.key)
          return (
            <Section key={g.key} title={g.title} description={g.note} flush>
              {list.length === 0 ? <EmptyState icon={Mail} title="No mailbox in this group." /> : (
                <ul className="divide-y divide-gray-200">
                  {list.map(r => (
                    <li key={r.address} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="font-medium text-gray-900 break-all">{r.address}</span>
                        <span className="text-sm text-gray-500">{r.purpose}</span>
                        <span className="ml-auto flex flex-wrap items-center gap-1.5">
                          {r.uses.map(u => <Pill key={u}>{USE_LABEL[u]}</Pill>)}
                          {r.status === 'ok' && <Pill tone="good" dot>Active{typeof r.unread === 'number' ? ` · ${r.unread} unread` : ''}</Pill>}
                          {r.status === 'missing' && <Pill tone="bad" dot>Not found</Pill>}
                          {r.status === 'error' && <Pill tone="warn" dot>Could not check</Pill>}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1 break-words">{r.usedFor}</p>
                      {r.connect && <p className="text-sm text-gray-700 mt-1.5 break-words rounded-lg bg-primary-50 px-3 py-2"><strong className="text-primary-700">To use it:</strong> {r.connect}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )
        })}
      </div>
    </AdminPage>
  )
}
