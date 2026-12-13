'use client'

import { useState, useEffect, useCallback } from 'react'
import { ListToolbar, Pager, useListView } from '@/components/admin/ListControls'
import { MessageSquare, RefreshCw, Eye, EyeOff } from 'lucide-react'
import { AdminPage, EmptyState, Loading, Notice, Pill, Segmented, btn, btnPrimary, small } from '@/components/admin/ui'

interface Comment {
  partitionKey: string
  rowKey: string
  parentId: string
  authorName: string
  authorEmail: string
  content: string
  isAuthorReply: boolean
  status: string
  timestamp: string
}

export default function AdminCommentsPage() {
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'approved' | 'hidden'>('all')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Auth comes from the admin session cookie — the /admin middleware already
  // requires Entra sign-in before this page is reachable.
  const fetchComments = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/comments')
      if (!res.ok) {
        if (res.status === 401) throw new Error('Session expired — sign in again at /admin/login')
        throw new Error('Failed to load comments')
      }
      const data = await res.json()
      setComments(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchComments()
  }, [fetchComments])

  const toggleStatus = async (comment: Comment) => {
    const newStatus = comment.status === 'approved' ? 'hidden' : 'approved'
    setActionLoading(comment.rowKey)
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: comment.partitionKey,
          rowKey: comment.rowKey,
          status: newStatus,
        }),
      })
      if (!res.ok) throw new Error('Failed to update')
      setComments(prev =>
        prev.map(c => c.rowKey === comment.rowKey ? { ...c, status: newStatus } : c)
      )
    } catch {
      setError('Failed to update comment status')
    } finally {
      setActionLoading(null)
    }
  }

  const filtered = comments.filter(c => {
    if (filter !== 'all' && c.status !== filter) return false
    return true
  })

  const v = useListView(filtered, { date: c => c.timestamp, text: c => `${c.partitionKey} ${c.authorName} ${c.authorEmail} ${c.content}`, pageSize: 25 })
  const slugGroups = v.rows.reduce<Record<string, Comment[]>>((acc, c) => {
    if (!acc[c.partitionKey]) acc[c.partitionKey] = []
    acc[c.partitionKey].push(c)
    return acc
  }, {})

  const timeAgo = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    return `${days}d ago`
  }

  const count = (st: string) => comments.filter(c => c.status === st).length

  return (
    <AdminPage title="Blog comments" description="Comments readers leave on the blog. A hidden comment stays here and can be shown again."
      meta={!loading || comments.length ? <span>{comments.length} in all · {count('approved')} shown · {count('hidden')} hidden</span> : null}
      actions={<button onClick={() => fetchComments()} disabled={loading} className={btn}><RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</button>}>
      <div className="mb-3">
        <Segmented ariaLabel="Which comments" value={filter} onChange={setFilter}
          options={[{ key: 'all', label: 'All', count: comments.length }, { key: 'approved', label: 'Shown', count: count('approved') }, { key: 'hidden', label: 'Hidden', count: count('hidden') }]} />
      </div>
      <ListToolbar v={v} noun="comment" />
      <Notice tone="error" onClose={() => setError('')}>{error}</Notice>

      <div className="space-y-4">
        {Object.keys(slugGroups).length === 0 ? (
          loading ? <Loading rows={3} /> : (
            <div className="rounded-xl border border-dashed border-gray-300 bg-raised">
              <EmptyState icon={MessageSquare} title={comments.length ? 'No comment matches.' : 'No comments yet.'} hint={comments.length ? 'Try another search, or All.' : 'Comments readers leave on an article appear here.'} />
            </div>
          )
        ) : (
          Object.entries(slugGroups).map(([slug, slugComments]) => (
            <section key={slug} className="border border-gray-200 rounded-xl bg-raised">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-200">
                <h2 className="text-sm font-semibold tracking-normal text-gray-900 break-all">{slug}</h2>
                <Pill>{slugComments.length}</Pill>
              </div>
              <ul className="divide-y divide-gray-200 max-h-[28rem] overflow-y-auto">
                {slugComments.map(c => (
                  <li key={c.rowKey} className={`px-4 py-3.5 flex flex-wrap items-start justify-between gap-3 ${c.status === 'hidden' ? 'bg-gray-50' : ''}`}>
                    <div className={`flex-1 min-w-[200px] ${c.status === 'hidden' ? 'opacity-70' : ''}`}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-gray-900 break-words">{c.authorName}</span>
                        {c.isAuthorReply && <Pill tone="accent">Author</Pill>}
                        {c.parentId && <Pill>Reply</Pill>}
                        {c.status === 'approved' ? <Pill tone="good" dot>Shown</Pill> : <Pill tone="bad" dot>Hidden</Pill>}
                      </div>
                      <p className="text-xs text-gray-500 mt-1 break-all">{c.authorEmail} · {timeAgo(c.timestamp)}</p>
                      <p className="text-sm text-gray-700 mt-1.5 whitespace-pre-wrap break-words leading-relaxed">{c.content}</p>
                    </div>
                    <button
                      onClick={() => toggleStatus(c)}
                      disabled={actionLoading === c.rowKey}
                      className={`shrink-0 ${c.status === 'approved' ? btn : btnPrimary} ${small}`}
                    >
                      {actionLoading === c.rowKey ? 'Saving…' : c.status === 'approved' ? (<><EyeOff className="w-3.5 h-3.5" />Hide</>) : (<><Eye className="w-3.5 h-3.5" />Show again</>)}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </AdminPage>
  )
}
