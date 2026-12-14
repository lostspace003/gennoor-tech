'use client'

import { BarChart3, CheckCircle2, Code2, Database, ExternalLink, FileText, Globe, Link2, Mail, Search, Server, Settings, Shield, Activity, XCircle } from 'lucide-react'
import { AdminPage, DataError, Loading, Section, Pill } from '@/components/admin/ui'
import { useFigures } from '@/components/admin/dashboard/kit'

interface SetupCheck { label: string; description: string; configured: boolean; value?: string }
interface SetupData { environment: string; platform: string; totalChecks: number; configuredCount: number; checks: Record<string, SetupCheck> }

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = { adminSecret: Shield, ga4MeasurementId: BarChart3, sitemap: Search, azureStorage: Database, appInsights: Activity, smtp: Mail, azureOpenAI: Code2, siteUrl: Globe, blobUrl: Link2 }

const LINKS = [
  { title: 'Google Analytics', description: 'Traffic and behaviour', href: 'https://analytics.google.com', icon: BarChart3 },
  { title: 'Search Console', description: 'Indexing and search performance', href: 'https://search.google.com/search-console', icon: Search },
  { title: 'Azure Portal', description: 'App Service, Storage, OpenAI', href: 'https://portal.azure.com', icon: Server },
  { title: 'Sitemap', description: 'The XML sitemap', href: '/sitemap.xml', icon: FileText },
  { title: 'Hostinger', description: 'Domain and DNS', href: 'https://www.hostinger.com/cpanel-login', icon: Globe },
]

/** Which services the site is connected to. */
export default function SetupPage() {
  const { data, error, loading, readAt, reload } = useFigures<SetupData>('/api/admin/setup-status', {})
  return (
    <AdminPage title="Setup" description="The services the website is connected to, and the ones still missing." asOf={readAt}>
      {error && <DataError what="the setup checks" detail={error} onRetry={reload} />}
      {loading && !data ? <Loading rows={4} /> : data && (
        <div className="space-y-6">
          <Section title="Environment" actions={<span className="text-sm text-gray-700"><b className="text-gray-900 tabular-nums">{data.configuredCount}/{data.totalChecks}</b> services configured</span>}>
            <div className="flex flex-wrap gap-2"><Pill tone="accent">{data.platform}</Pill><Pill>{data.environment}</Pill></div>
          </Section>
          <div className="grid gap-3">
            {Object.entries(data.checks).map(([key, check]) => {
              const Icon = ICON_MAP[key] || Settings
              return (
                <div key={key} className={`rounded-xl border bg-raised p-4 flex items-center gap-4 ${check.configured ? 'border-gray-200' : 'border-red-200'}`}>
                  <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${check.configured ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}><Icon className="w-5 h-5" /></span>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">{check.label}{check.configured ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-red-600" />}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{check.description}</p>
                    {check.value && <p className="text-xs text-gray-500 mt-1 font-mono truncate">{check.value}</p>}
                  </div>
                  <Pill tone={check.configured ? 'good' : 'bad'}>{check.configured ? 'Active' : 'Missing'}</Pill>
                </div>
              )
            })}
          </div>
          <Section title="Quick links" description="Outside dashboards and tools (open in a new tab)">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {LINKS.map(link => (
                <a key={link.title} href={link.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-gray-400 transition-colors">
                  <link.icon className="w-4 h-4 text-gray-500 shrink-0" />
                  <span className="flex-1 min-w-0"><span className="block text-sm font-medium text-gray-900">{link.title}</span><span className="block text-xs text-gray-500 truncate">{link.description}</span></span>
                  <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                </a>
              ))}
            </div>
          </Section>
        </div>
      )}
    </AdminPage>
  )
}
