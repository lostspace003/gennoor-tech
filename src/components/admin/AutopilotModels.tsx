'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, ChevronDown, Cpu, Loader2, XCircle } from 'lucide-react'
import InfoTip from '@/components/admin/InfoTip'

// Models, on the admin centre's Autopilot page (owner, 15 December 2026: "I want to give option in autopilot to add my
// api key and project and whatever is required so that the model can be swapped when I want"). The key is typed here
// and never shown again: the server keeps it encrypted and tells the page only its last four characters
// (api/admin/autopilot/models, src/lib/ai-models.ts).

interface View { endpoint: string; text: string; review: string; image: string; hasKey: boolean; keyLast4: string; updatedAt?: string; updatedBy?: string; defaults: { endpoint: string; text: string; review: string; image: string; auth: string } }
interface Test { model: 'text' | 'review' | 'image'; deployment: string; ok: boolean; ms: number; note: string }

const field = 'w-full text-sm border border-gray-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-blue-500 bg-raised'
const btn = 'inline-flex items-center gap-1 px-2.5 py-1.5 text-[13px] font-medium rounded-md border border-gray-200 bg-raised hover:border-gray-400 disabled:opacity-40'
const LABEL: Record<Test['model'], string> = { text: 'Writing model', review: 'Picture check model', image: 'Image model' }

export default function AutopilotModels() {
  const [v, setV] = useState<View | null>(null)
  const [form, setForm] = useState({ endpoint: '', text: '', review: '', image: '', key: '' })
  const [busy, setBusy] = useState<'' | 'save' | 'test' | 'clear'>('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tests, setTests] = useState<Test[] | null>(null)

  const show = (m: View) => { setV(m); setForm({ endpoint: m.endpoint, text: m.text, review: m.review, image: m.image, key: '' }) }
  useEffect(() => { fetch('/api/admin/autopilot/models').then(r => r.json()).then(j => j.models ? show(j.models) : setError(j.error || 'Could not load the models.')).catch(() => setError('Could not load the models.')) }, [])

  const save = async (extra: Record<string, unknown> = {}, what: 'save' | 'clear' = 'save') => {
    setBusy(what); setError(''); setNotice('')
    const body: Record<string, unknown> = { endpoint: form.endpoint, text: form.text, review: form.review, image: form.image, ...extra }
    if (form.key.trim() && what === 'save') body.key = form.key.trim()
    const r = await fetch('/api/admin/autopilot/models', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok) return setError(j.error || 'Not saved.')
    show(j.models); setTests(null)
    setNotice(what === 'clear' ? 'The key was removed. The site\'s own settings are used again where a field is empty.' : 'Saved. Press Test to make one small call to each model.')
  }
  const test = async () => {
    setBusy('test'); setError(''); setNotice('')
    const r = await fetch('/api/admin/autopilot/models', { method: 'POST' })
    const j = await r.json().catch(() => ({}))
    setBusy('')
    if (!r.ok) return setError(j.error || 'The test did not run.')
    setTests(j.results)
  }

  const dirty = !!v && (form.endpoint !== v.endpoint || form.text !== v.text || form.review !== v.review || form.image !== v.image || !!form.key.trim())
  const d = v?.defaults

  return (
    <details className="rounded-xl border border-gray-200 bg-raised shadow-sm mb-4 group">
      <summary className="px-4 py-3 text-sm font-semibold cursor-pointer list-none flex items-center gap-2"><Cpu className="w-4 h-4 text-gray-500" />Models<span className="text-xs font-normal text-gray-500">{v ? (v.hasKey || v.endpoint || v.text || v.image ? 'your own choice' : 'the site\'s settings') : ''}</span><ChevronDown className="w-4 h-4 ml-auto text-gray-400 group-open:rotate-180 transition-transform" /></summary>
      <div className="px-4 pb-4 border-t border-gray-100 pt-4 space-y-3">
        {!v && !error && <div className="text-xs text-gray-500 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />Loading</div>}
        {v && d && <>
          <p className="text-xs text-gray-600">The Azure models that write the posts, check the pictures and draw them. Leave a field empty to keep the site's setting, shown in grey.</p>
          <div className="grid lg:grid-cols-2 gap-3 text-xs text-gray-500">
            <label className="lg:col-span-2">Endpoint<InfoTip text="The address of your Azure OpenAI or Foundry resource, for example https://my-resource.openai.azure.com. A Foundry project address is fine: only its start is kept." /><input value={form.endpoint} placeholder={d.endpoint} onChange={e => setForm({ ...form, endpoint: e.target.value })} className={field} /></label>
            <label className="lg:col-span-2">API key<InfoTip text="The key of that resource (Keys and Endpoint in the Azure portal). It is kept encrypted and never shown again. Leave it empty to keep the saved key." />
              <input type="password" autoComplete="new-password" value={form.key} placeholder={v.hasKey ? `Saved, ending in ${v.keyLast4}` : `None saved: ${d.auth} is used`} onChange={e => setForm({ ...form, key: e.target.value })} className={field} />
            </label>
            <label>Writing model<InfoTip text="The deployment name of the text model that researches and writes the posts." /><input value={form.text} placeholder={d.text} onChange={e => setForm({ ...form, text: e.target.value })} className={field} /></label>
            <label>Picture check model<InfoTip text="The deployment name of the model that reads each picture back, word by word. It must see pictures (vision). Empty: the writing model." /><input value={form.review} placeholder={d.review} onChange={e => setForm({ ...form, review: e.target.value })} className={field} /></label>
            <label>Image model<InfoTip text="The deployment name of the image model, such as gpt-image-2." /><input value={form.image} placeholder={d.image} onChange={e => setForm({ ...form, image: e.target.value })} className={field} /></label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={!dirty || !!busy} onClick={() => save()} className={`${btn} border-primary-600 text-primary-700`}>{busy === 'save' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Save</button>
            <button disabled={dirty || !!busy} onClick={test} className={btn} title={dirty ? 'Save first' : ''}>{busy === 'test' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Test connection</button>
            {v.hasKey && <button disabled={!!busy} onClick={() => save({ clearKey: true }, 'clear')} className={btn}>Remove the key</button>}
            {v.updatedAt && <span className="text-xs text-gray-500">Changed {new Date(v.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{v.updatedBy ? ` by ${v.updatedBy}` : ''}</span>}
          </div>
          {busy === 'test' && <p className="text-xs text-gray-500">One small call to each model. The picture takes up to a minute.</p>}
          {tests && <ul className="text-[13px] space-y-1">{tests.map(t => (
            <li key={t.model} className="flex items-start gap-1.5">{t.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />}<span><b>{LABEL[t.model]}</b> ({t.deployment}): {t.ok ? `works, ${(t.ms / 1000).toFixed(1)} s` : t.note}</span></li>
          ))}</ul>}
        </>}
        {notice && <p className="text-xs text-emerald-700">{notice}</p>}
        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>
    </details>
  )
}
