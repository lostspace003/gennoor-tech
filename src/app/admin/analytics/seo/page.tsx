'use client'

import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, FileText, Globe, Newspaper, Search, XCircle } from 'lucide-react'
import { AdminPage, DataError, Loading, btn } from '@/components/admin/ui'
import { useFigures, StatCard, Panel } from '@/components/admin/dashboard/kit'

interface SeoCheckItem { label: string; description: string; status: 'pass' | 'fail' | 'warning' | 'manual'; action: string; link?: string }
interface SeoData { sitemapUrls: number; pagesUp: number; totalKeyPages: number; totalBlogPosts: number; blogCategories: string[]; latestPost: { title: string; slug: string; date: string } | null; ga4Configured: boolean; ga4Id: string; pageChecks: Array<{ path: string; label: string; status: number; ok: boolean }>; checklist: Array<{ category: string; items: SeoCheckItem[] }> }

/** The SEO checklist and the health of the key pages (it was the SEO tab of the old dashboard). */
export default function SeoHealthPage() {
  const { data: seoData, error, loading, readAt, reload } = useFigures<SeoData>('/api/admin/seo-health', {})
  return (
    <AdminPage title="SEO health" description="The search checklist, and whether the key pages answer." asOf={readAt}
      actions={<button type="button" className={btn} onClick={reload} disabled={loading}>{loading ? 'Checking…' : 'Check again'}</button>}>
      {error && <DataError what="the SEO checks" detail={error} onRetry={reload} />}
      {loading && !seoData ? <Loading tiles={4} rows={3} /> : seoData && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={FileText} label="Sitemap URLs" value={seoData.sitemapUrls} color="blue" />
              <StatCard icon={Newspaper} label="Blog posts" value={seoData.totalBlogPosts} color="teal" />
              <StatCard icon={Globe} label="Key pages up" value={seoData.pagesUp} color="amber" />
              <StatCard icon={BookOpen} label="Blog categories" value={seoData.blogCategories.length} color="purple" />
            </div>
            {seoData.checklist.map(section => {
              const passCount = section.items.filter(i => i.status === 'pass').length
              const totalAuto = section.items.filter(i => i.status !== 'manual').length
              return (
                <Panel key={section.category} title={section.category} subtitle={totalAuto > 0 ? `${passCount}/${totalAuto} automated checks passing` : 'Manual verification needed'}>
                  <div className="space-y-3">{section.items.map((item, i) => (
                    <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border ${item.status === 'pass' ? 'bg-green-50 border-green-200' : item.status === 'fail' ? 'bg-red-50 border-red-200' : item.status === 'warning' ? 'bg-amber-50 border-amber-200' : 'bg-gray-50 border-gray-200'}`}>
                      <div className="mt-0.5 shrink-0">
                        {item.status === 'pass' && <CheckCircle2 className="w-5 h-5 text-green-600" />}
                        {item.status === 'fail' && <XCircle className="w-5 h-5 text-red-600" />}
                        {item.status === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-600" />}
                        {item.status === 'manual' && <Search className="w-5 h-5 text-gray-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">{item.label}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>
                        <p className={`text-xs mt-1 ${item.status === 'pass' ? 'text-green-600' : item.status === 'fail' ? 'text-red-600' : item.status === 'warning' ? 'text-amber-600' : 'text-gray-400'}`}>{item.status === 'manual' ? 'Verify manually: ' : ''}{item.action}</p>
                      </div>
                      {item.link && <a href={item.link} target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-400 hover:text-primary-600 transition-colors shrink-0"><ExternalLink className="w-4 h-4" /></a>}
                    </div>
                  ))}</div>
                </Panel>
              )
            })}
            <Panel title="Key pages health" subtitle="HTTP status of important pages">
              <div className="grid sm:grid-cols-2 gap-2">{seoData.pageChecks.map(page => (
                <div key={page.path} className="flex items-center gap-3 p-2.5 bg-gray-50 border border-gray-200 rounded-lg">
                  {page.ok ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" /> : <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                  <div className="flex-1 min-w-0"><p className="text-sm text-gray-800 truncate">{page.label}</p><p className="text-xs text-gray-400 truncate">{page.path}</p></div>
                  <span className={`text-xs font-mono shrink-0 ${page.ok ? 'text-green-600' : 'text-red-600'}`}>{page.status || '---'}</span>
                </div>
              ))}</div>
            </Panel>
          </div>
      )}
    </AdminPage>
  )
}
