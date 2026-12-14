'use client'

import { useState } from 'react'
import { AlertTriangle, CheckCircle, Code2, ExternalLink, FileText, Globe, Lock, RefreshCw, Search, Send, Shield, Zap, Clock } from 'lucide-react'
import { AdminPage, DataError } from '@/components/admin/ui'
import { useFigures, StatCard, Panel } from '@/components/admin/dashboard/kit'

interface GscData {
  configured: boolean
  reason?: string
  error?: string
  indexedCount?: number
  sitemaps?: Array<{ path: string; lastSubmitted?: string; lastDownloaded?: string; isPending?: boolean; errors?: string; warnings?: string }>
  summary28d?: { clicks: number; impressions: number; ctr: number; position: number }
  topPages?: Array<{ page: string; clicks: number; impressions: number; ctr: number; position: number }>
  checkedAt?: string
}
interface KwData { configured?: boolean; reason?: string; d28?: { striking: { query: string; page: string; impressions: number; clicks: number; position: number }[] } }

/** Google and Bing indexing: Search Console coverage, the re-index workflow, and the manual IndexNow push. */
export default function IndexingPage() {
  const seo = useFigures<{ sitemapUrls: number }>('/api/admin/seo-health', {})
  const gsc = useFigures<GscData>('/api/admin/gsc-coverage', {})
  const kw = useFigures<KwData>('/api/admin/gsc-keywords', {})
  const seoData = seo.data
  const gscData = gsc.data
  const kwData = kw.data
  const [indexNowState, setIndexNowState] = useState<{ pushing: boolean; result?: { success: boolean; submitted?: number; total?: number; error?: string; submittedAt?: string } }>({ pushing: false })
  const [gscResubmit, setGscResubmit] = useState<{ submitting: boolean; result?: { success: boolean; message?: string } }>({ submitting: false })
  return (
    <AdminPage title="Indexing" description="Whether Google and Bing know the site's pages, and the tools to tell them again." asOf={gsc.readAt}>
      {seo.error && <DataError what="the sitemap count" detail={seo.error} onRetry={seo.reload} />}
      {gsc.error && <DataError what="Google Search Console" detail={gsc.error} onRetry={gsc.reload} />}
      {kw.error && <DataError what="the search keywords" detail={kw.error} onRetry={kw.reload} />}
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Search} label="Sitemap URLs" value={seoData?.sitemapUrls || 0} color="blue" />
              <StatCard icon={Globe} label="Google indexed (90d)" value={gscData?.indexedCount || 0} color="amber" error={!!gsc.error && !gscData} subtitle={!gscData ? (gsc.error ? undefined : 'Loading…') : gscData.configured === false ? 'Not configured' : undefined} />
              <StatCard icon={Send} label="Last manual push" value={indexNowState.result?.submitted || 0} color="teal" />
              <StatCard icon={Clock} label="Auto trigger" value={0} color="purple" subtitle="Each main deploy" />
            </div>

            <Panel title="Automation" subtitle="One GitHub Actions workflow runs both Bing + Google in parallel">
              <div className="space-y-3">
                <div className="flex items-start gap-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <div className="w-10 h-10 bg-raised border border-green-300 rounded-lg flex items-center justify-center shrink-0"><Zap className="w-5 h-5 text-green-600" /></div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">SEO Re-index workflow — Bing + Google in one shot</p>
                    <p className="text-xs text-gray-500 mt-0.5">Auto-fires after every successful main deploy (90s wait so Azure propagates), plus safety cron every 4 days at 03:00 UTC. Two parallel jobs: <strong>IndexNow</strong> submits every <code className="text-xs px-1 py-0.5 bg-raised rounded border border-green-200">/sitemap.xml</code> URL to Bing / Yandex / Naver / Seznam; <strong>GSC</strong> PUTs the sitemap to Google Search Console via OAuth.</p>
                  </div>
                  <a href="https://github.com/lostspace003/gennoor-tech/actions/workflows/seo-reindex.yml" target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-400 hover:text-green-600 transition-colors shrink-0" title="View workflow runs"><ExternalLink className="w-4 h-4" /></a>
                </div>
              </div>
            </Panel>

            <Panel title="Google coverage" subtitle={gscData?.checkedAt ? `Live from Search Console API — checked ${new Date(gscData.checkedAt).toLocaleString()}` : 'Live from Search Console API'}>
              {!gscData ? (
                <div className="flex items-center gap-3 p-4 bg-gray-50 border border-gray-200 rounded-lg"><RefreshCw className="w-4 h-4 animate-spin text-gray-400" /><p className="text-sm text-gray-500">Loading Google data...</p></div>
              ) : gscData.configured === false ? (
                <div className="flex items-start gap-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="w-10 h-10 bg-raised border border-amber-300 rounded-lg flex items-center justify-center shrink-0"><AlertTriangle className="w-5 h-5 text-amber-600" /></div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">Not yet configured</p>
                    <p className="text-xs text-gray-500 mt-0.5">{gscData.reason || gscData.error || 'See workflow logs for details.'}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      <a href="https://console.developers.google.com/apis/api/searchconsole.googleapis.com/overview?project=406342268554" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">Enable Search Console API →</a>
                      <a href="https://search.google.com/search-console/users" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">Add service account to GSC →</a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">Indexed (last 90d)</p><p className="text-xl font-bold text-gray-800">{gscData.indexedCount?.toLocaleString() || 0}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">Clicks (28d)</p><p className="text-xl font-bold text-gray-800">{Math.round(gscData.summary28d?.clicks || 0).toLocaleString()}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">Impressions (28d)</p><p className="text-xl font-bold text-gray-800">{Math.round(gscData.summary28d?.impressions || 0).toLocaleString()}</p></div>
                    <div className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">Avg Position (28d)</p><p className="text-xl font-bold text-gray-800">{(gscData.summary28d?.position || 0).toFixed(1)}</p></div>
                  </div>
                  {gscData.sitemaps && gscData.sitemaps.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-2">Sitemaps known to Google</p>
                      <div className="space-y-2">
                        {gscData.sitemaps.map(s => (
                          <div key={s.path} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                            <FileText className="w-4 h-4 text-gray-400 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-gray-800 truncate">{s.path}</p>
                              <p className="text-xs text-gray-500">Submitted {s.lastSubmitted ? new Date(s.lastSubmitted).toLocaleDateString() : '—'} · Downloaded {s.lastDownloaded ? new Date(s.lastDownloaded).toLocaleDateString() : '—'}</p>
                            </div>
                            {s.errors && parseInt(s.errors) > 0 ? <span className="text-xs px-2 py-0.5 bg-red-100 text-red-700 rounded">{s.errors} errors</span> : s.warnings && parseInt(s.warnings) > 0 ? <span className="text-xs px-2 py-0.5 bg-amber-100 text-amber-700 rounded">{s.warnings} warnings</span> : <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">OK</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {gscData.topPages && gscData.topPages.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-2">Top pages by clicks (28d)</p>
                      <div className="overflow-x-auto max-h-[70vh] overflow-y-auto"><table className="w-full text-[13px]"><thead><tr className="sticky top-0 bg-gray-50 text-xs uppercase tracking-wide text-gray-500"><th className="text-left px-3 py-2 font-medium">Page</th><th className="text-right px-3 py-2 font-medium">Clicks</th><th className="text-right px-3 py-2 font-medium">Impr.</th><th className="text-right px-3 py-2 font-medium">CTR</th><th className="text-right px-3 py-2 font-medium">Pos.</th></tr></thead>
                      <tbody>{gscData.topPages.map((p, i) => (
                        <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                          <td className="px-3 py-2 text-[13px] text-gray-700 max-w-[280px] truncate"><a href={p.page} target="_blank" rel="noopener noreferrer" className="hover:text-primary-600 hover:underline">{p.page.replace('https://gennoor.com', '')}</a></td>
                          <td className="px-3 py-2 text-[13px] text-right text-gray-800 font-medium">{Math.round(p.clicks).toLocaleString()}</td>
                          <td className="px-3 py-2 text-[13px] text-right text-gray-600">{Math.round(p.impressions).toLocaleString()}</td>
                          <td className="px-3 py-2 text-[13px] text-right text-gray-500">{((p.ctr || 0) * 100).toFixed(1)}%</td>
                          <td className="px-3 py-2 text-[13px] text-right text-gray-500">{(p.position || 0).toFixed(1)}</td>
                        </tr>
                      ))}</tbody></table></div>
                    </div>
                  )}
                  {kwData?.configured && kwData.d28 && kwData.d28.striking.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 mb-2">Search keywords close to page 1 (position 8 to 20, last 28 days)</p>
                      <div className="overflow-x-auto max-h-[70vh] overflow-y-auto"><table className="w-full text-[13px]"><thead><tr className="sticky top-0 bg-gray-50 text-xs uppercase tracking-wide text-gray-500"><th className="text-left px-3 py-2 font-medium">Query</th><th className="text-left px-3 py-2 font-medium">Page</th><th className="text-right px-3 py-2 font-medium">Impr.</th><th className="text-right px-3 py-2 font-medium">Pos.</th></tr></thead>
                      <tbody>{kwData.d28.striking.slice(0, 10).map((k, i) => (
                        <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                          <td className="px-3 py-2 text-[13px] text-gray-800 font-medium">{k.query}</td>
                          <td className="px-3 py-2 text-[13px] text-gray-600 max-w-[220px] truncate">{k.page.replace('https://gennoor.com', '') || '/'}</td>
                          <td className="px-3 py-2 text-[13px] text-right text-gray-600">{Math.round(k.impressions).toLocaleString()}</td>
                          <td className="px-3 py-2 text-[13px] text-right text-gray-500">{k.position.toFixed(1)}</td>
                        </tr>
                      ))}</tbody></table></div>
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button
                      onClick={async () => {
                        setGscResubmit({ submitting: true })
                        try {
                          const res = await fetch('/api/admin/gsc-resubmit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
                          const data = await res.json()
                          setGscResubmit({ submitting: false, result: { success: res.ok, message: data.message || data.error } })
                        } catch (err) {
                          setGscResubmit({ submitting: false, result: { success: false, message: err instanceof Error ? err.message : 'Network error' } })
                        }
                      }}
                      disabled={gscResubmit.submitting}
                      className="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-2"
                    >
                      {gscResubmit.submitting ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Resubmitting...</> : <><Send className="w-3.5 h-3.5" /> Resubmit sitemap to Google</>}
                    </button>
                  </div>
                  {gscResubmit.result && (
                    <p className={`text-xs text-right ${gscResubmit.result.success ? 'text-green-600' : 'text-red-600'}`}>{gscResubmit.result.success ? '✓ Sitemap resubmitted' : `✗ ${gscResubmit.result.message}`}</p>
                  )}
                </div>
              )}
            </Panel>

            <Panel title="Search engine status" subtitle="Where each engine stands">
              <div className="space-y-4">
                <div className="flex items-center gap-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="w-10 h-10 bg-raised border border-amber-300 rounded-lg flex items-center justify-center shrink-0"><Search className="w-5 h-5 text-amber-600" /></div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">Google</p>
                    <p className="text-xs text-gray-500">{gscData?.configured ? `${gscData.indexedCount?.toLocaleString() || 0} pages indexed of ${seoData?.sitemapUrls || 0} (live from Search Console API). Sitemap auto-resubmitted every 4 days.` : 'Google does NOT participate in IndexNow. Sitemap is auto-resubmitted via Search Console API every 4 days (once you enable the API).'}</p>
                  </div>
                  <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-400 hover:text-primary-600 transition-colors shrink-0"><ExternalLink className="w-4 h-4" /></a>
                </div>
                <div className="flex items-center gap-4 p-4 bg-primary-50 border border-primary-200 rounded-lg">
                  <div className="w-10 h-10 bg-raised border border-primary-300 rounded-lg flex items-center justify-center shrink-0"><Globe className="w-5 h-5 text-primary-600" /></div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">Bing / Yandex / Naver / Seznam</p>
                    <p className="text-xs text-gray-500">Receive every sitemap URL via IndexNow on each cron run ({seoData?.sitemapUrls || 0} URLs per cycle). Engines typically crawl within hours. Verify the site in Bing Webmaster Tools for the live indexed count.</p>
                  </div>
                  <a href="https://www.bing.com/webmasters" target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-400 hover:text-primary-600 transition-colors shrink-0"><ExternalLink className="w-4 h-4" /></a>
                </div>
                <div className="flex items-center gap-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <div className="w-10 h-10 bg-raised border border-green-300 rounded-lg flex items-center justify-center shrink-0"><CheckCircle className="w-5 h-5 text-green-600" /></div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">SEO Fixes Applied</p>
                    <p className="text-xs text-gray-500">www → non-www 301 redirect active. Canonical domain: gennoor.com. IndexNow key live. Sitemap covers home, services, academy, blog, case studies, training, certs, industries, and PoCs.</p>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="Manual push" subtitle="On-demand submit between cron runs">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="text-sm text-gray-600">
                  <p>Submits <strong>all {seoData?.sitemapUrls || 0}</strong> URLs from <code className="text-xs px-1.5 py-0.5 bg-gray-100 rounded">/sitemap.xml</code> to IndexNow immediately. Use after publishing time-sensitive content (the cron handles the rest every 4 days).</p>
                  {indexNowState.result && (
                    <p className={`mt-2 text-xs ${indexNowState.result.success ? 'text-green-600' : 'text-red-600'}`}>
                      {indexNowState.result.success
                        ? `✓ Submitted ${indexNowState.result.submitted}/${indexNowState.result.total} URLs at ${new Date(indexNowState.result.submittedAt!).toLocaleString()}`
                        : `✗ ${indexNowState.result.error || 'Failed'}`}
                    </p>
                  )}
                </div>
                <button
                  onClick={async () => {
                    setIndexNowState({ pushing: true })
                    try {
                      const res = await fetch('/api/admin/indexnow-push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
                      const data = await res.json()
                      setIndexNowState({ pushing: false, result: data })
                    } catch (err) {
                      setIndexNowState({ pushing: false, result: { success: false, error: err instanceof Error ? err.message : 'Network error' } })
                    }
                  }}
                  disabled={indexNowState.pushing}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                >
                  {indexNowState.pushing ? <><RefreshCw className="w-4 h-4 animate-spin" /> Pushing...</> : <><Send className="w-4 h-4" /> Push Now</>}
                </button>
              </div>
            </Panel>

            <Panel title="Quick actions" subtitle="Search engine tools">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{[
                { title: 'Google Search Console', description: 'Check indexed pages & request indexing', href: 'https://search.google.com/search-console', icon: Search },
                { title: 'Bing Webmaster Tools', description: 'Submit URLs & check crawl status', href: 'https://www.bing.com/webmasters', icon: Globe },
                { title: 'SEO Re-index Workflow', description: 'View automated Bing + Google reindex history', href: 'https://github.com/lostspace003/gennoor-tech/actions/workflows/seo-reindex.yml', icon: Zap },
                { title: 'Google Rich Results', description: 'Test structured data markup', href: 'https://search.google.com/test/rich-results', icon: Code2 },
                { title: 'Sitemap', description: 'View current sitemap.xml', href: '/sitemap.xml', icon: FileText },
                { title: 'Robots.txt', description: 'View crawl directives', href: '/robots.txt', icon: Shield },
                { title: 'IndexNow Key', description: 'Verify key file is live', href: '/1774b0e00b584216b04f41a75b9de8e2.txt', icon: Lock },
              ].map(link => (
                <a key={link.title} href={link.href} target={link.href.startsWith('/') ? '_self' : '_blank'} rel="noopener noreferrer" className="flex items-center gap-3 p-3 bg-gray-50 hover:bg-primary-50 border border-gray-200 rounded-lg transition-colors group">
                  <div className="w-9 h-9 bg-raised border border-gray-200 group-hover:border-primary-300 rounded-lg flex items-center justify-center shrink-0"><link.icon className="w-4 h-4 text-gray-600 group-hover:text-primary-600" /></div>
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium text-gray-800">{link.title}</p><p className="text-xs text-gray-500 truncate">{link.description}</p></div>
                  <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                </a>
              ))}</div>
            </Panel>
          </div>
    </AdminPage>
  )
}
