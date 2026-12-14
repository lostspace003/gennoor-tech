'use client'

import { useEffect, useState } from 'react'
import {
  AlertTriangle, Bot, Calendar, CheckCircle, CheckCircle2, Clock, Database, ExternalLink, FileText, Mail, MessageSquare, Phone, RefreshCw,
  Send, Trash2, Users, Video, X, XCircle, Download, Globe, MapPin,
} from 'lucide-react'
import { AdminPage, DataError, Segmented, ask } from '@/components/admin/ui'
import { TimeSlider, LeadLocalTime } from '@/components/crm/shared'
import { istInstant, isoToIstParts, leadTimeZone, formatInZone } from '@/lib/crm/timezones'
import { inRange } from '@/lib/ist-range'
import { isStaffOrTest } from '@/lib/audience'
import PeriodPicker, { usePeriod } from '@/components/admin/dashboard/PeriodPicker'
import { StatCard, Panel, Empty, downloadCSV } from '@/components/admin/dashboard/kit'
import TechCallsSection from '@/components/admin/dashboard/TechCalls'

interface BookingAppointment { rowKey: string; name: string; email: string; whatsapp?: string; topic?: string; serviceName: string; serviceId: string; date: string; startTime: string; endTime: string; timezone: string; country?: string; status: string; createdAt: string; graphAppointmentId?: string; joinWebUrl?: string; adminMessage?: string; acceptedAt?: string; rejectedAt?: string; changeRequestedAt?: string; cancelledAt?: string; rescheduledAt?: string; outcomeNotes?: string }
interface OutcomeNote { text: string; createdAt: string }
interface CallRequest { rowKey: string; name: string; email: string; whatsapp?: string; whatsappCountry?: string; company?: string; designation?: string; message?: string; programTitle?: string; timestamp?: string; createdAt: string; replied: boolean; repliedAt?: string; lastSubject?: string; scheduled?: boolean; scheduledAt?: string; scheduledDate?: string; scheduledTime?: string; scheduledServiceName?: string; joinWebUrl?: string }

type View = 'bookings' | 'requests' | 'tech'

/**
 * Calls & bookings (audit 2026-12-14): Microsoft Bookings appointments, "Book a call" requests and tech calls, on one
 * page. The period is in India days; staff and test accounts are left out of the counts (they stay in the lists so
 * they can still be handled).
 */
export default function BookingsPage() {
  const { period, setPeriod, range, label } = usePeriod(30)
  const [view, setView] = useState<View>('bookings')
  useEffect(() => { const v = new URLSearchParams(window.location.search).get('view'); if (v === 'requests' || v === 'tech') setView(v) }, [])
  const [bookingsError, setBookingsError] = useState('')
  const [callRequestsError, setCallRequestsError] = useState('')
  const [readAt, setReadAt] = useState<string | null>(null)
  const [bookingsData, setBookingsData] = useState<BookingAppointment[]>([])
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [bookingsAction, setBookingsAction] = useState<string | null>(null)
  const [bookingModal, setBookingModal] = useState<{ type: 'outcome' | 'reply' | 'reschedule' | 'reject'; booking: BookingAppointment } | null>(null)
  const [modalMessage, setModalMessage] = useState('')
  const [modalSubject, setModalSubject] = useState('')
  const [modalNotes, setModalNotes] = useState<OutcomeNote[]>([])
  const [modalNewNote, setModalNewNote] = useState('')
  const [modalResched, setModalResched] = useState({ date: '', startTime: '', endTime: '' })
  const [modalSending, setModalSending] = useState(false)
  const [bookingPage, setBookingPage] = useState(1)
  const [bookingsPerPage, setBookingsPerPage] = useState(10)
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all')
  const [selectedBookings, setSelectedBookings] = useState<Set<string>>(new Set())
  const [bookingDeleting, setBookingDeleting] = useState(false)
  const [callRequests, setCallRequests] = useState<CallRequest[]>([])
  const [callRequestsLoading, setCallRequestsLoading] = useState(false)
  const [selectedCallRequests, setSelectedCallRequests] = useState<Set<string>>(new Set())
  const [callRequestPage, setCallRequestPage] = useState(1)
  const [callRequestFilter, setCallRequestFilter] = useState<'all' | 'new' | 'replied'>('all')
  const [callRequestsDeleting, setCallRequestsDeleting] = useState(false)
  const [callDraft, setCallDraft] = useState<{ req: CallRequest; instructions: string; subject: string; bodyHtml: string; drafting: boolean; sending: boolean; error: string; sent: boolean } | null>(null)
  const [callSchedule, setCallSchedule] = useState<{ req: CallRequest; date: string; time: string; serviceId: string; submitting: boolean; error: string; done: boolean; joinUrl: string } | null>(null)
  const [bookingServices, setBookingServices] = useState<{ id: string; name: string; duration: string }[]>([])

  const loadBookings = async () => {
    setBookingsLoading(true)
    try {
      const r = await fetch('/api/bookings/appointments', { cache: 'no-store' })
      if (!r.ok) throw new Error(`the server answered ${r.status}`)
      const d = await r.json(); setBookingsData(d.appointments || []); setBookingsError(''); setReadAt(new Date().toISOString())
    } catch (e) { setBookingsError(e instanceof Error ? e.message : 'no answer') } finally { setBookingsLoading(false) }
  }
  useEffect(() => { loadBookings(); refreshCallRequests() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const isInDateRange = (d: string | undefined) => !!d && inRange(d, range)
  const periodText = label.toLowerCase()

  async function handleBookingAction(rowKey: string, action: string, extra?: Record<string, any>) {
    setBookingsAction(rowKey)
    try {
      const res = await fetch('/api/bookings/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowKey, action, ...extra }),
      })
      if (res.ok) {
        const bRes = await fetch('/api/bookings/appointments')
        if (bRes.ok) { const bData = await bRes.json(); setBookingsData(bData.appointments || []) }
      }
    } catch {} finally { setBookingsAction(null); closeModal() }
  }

  // Reschedule pickers are IST wall-clock; the bookings API stores UTC —
  // convert here. End time is only sent when it lands on the same UTC date
  // after start; otherwise the server falls back to the service duration.
  function confirmReschedule() {
    if (!bookingModal || !modalResched.date || !modalResched.startTime) return
    const sIso = istInstant(modalResched.date, modalResched.startTime).toISOString()
    const eIso = modalResched.endTime ? istInstant(modalResched.date, modalResched.endTime).toISOString() : ''
    const sameUtcDay = eIso && eIso.slice(0, 10) === sIso.slice(0, 10) && eIso > sIso
    handleBookingAction(bookingModal.booking.rowKey, 'reschedule', {
      message: modalMessage,
      newDate: sIso.slice(0, 10),
      newStartTime: sIso.slice(11, 16),
      ...(sameUtcDay ? { newEndTime: eIso.slice(11, 16) } : {}),
    })
  }

  function openModal(type: 'outcome' | 'reply' | 'reschedule' | 'reject', booking: BookingAppointment) {
    setBookingModal({ type, booking })
    setModalMessage('')
    setModalNewNote('')
    setModalSending(false)
    if (type === 'outcome') {
      try { setModalNotes(booking.outcomeNotes ? JSON.parse(booking.outcomeNotes) : []) } catch { setModalNotes([]) }
    }
    if (type === 'reply') {
      setModalSubject(`Re: ${booking.serviceName} — ${booking.date}`)
      setModalMessage('')
    }
    if (type === 'reschedule') {
      // Bookings are stored as UTC wall-clock; the picker works in IST
      try {
        const s = isoToIstParts(`${booking.date}T${booking.startTime}:00Z`)
        const e = isoToIstParts(`${booking.date}T${(booking.endTime || booking.startTime)}:00Z`)
        setModalResched({ date: s.date, startTime: s.time, endTime: e.time })
      } catch {
        setModalResched({ date: booking.date, startTime: booking.startTime, endTime: booking.endTime })
      }
      setModalMessage('')
    }
    if (type === 'reject') {
      setModalMessage('')
    }
  }

  function closeModal() {
    setBookingModal(null); setModalMessage(''); setModalSubject(''); setModalNewNote(''); setModalSending(false)
  }

  async function saveOutcomeNote() {
    if (!bookingModal || !modalNewNote.trim()) return
    setModalSending(true)
    const updated = [...modalNotes, { text: modalNewNote.trim(), createdAt: new Date().toISOString() }]
    try {
      const res = await fetch('/api/bookings/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowKey: bookingModal.booking.rowKey, action: 'update-notes', notes: JSON.stringify(updated) }),
      })
      if (res.ok) {
        setModalNotes(updated); setModalNewNote('')
        const bRes = await fetch('/api/bookings/appointments')
        if (bRes.ok) { const bData = await bRes.json(); setBookingsData(bData.appointments || []) }
      }
    } catch {} finally { setModalSending(false) }
  }

  async function sendReplyEmail() {
    if (!bookingModal || !modalMessage.trim()) return
    setModalSending(true)
    try {
      await fetch('/api/bookings/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowKey: bookingModal.booking.rowKey, action: 'send-reply', subject: modalSubject, replyBody: modalMessage }),
      })
    } catch {} finally { setModalSending(false); closeModal() }
  }

  async function refreshCallRequests() {
    setCallRequestsLoading(true)
    try {
      const r = await fetch('/api/admin/call-requests', { cache: 'no-store' })
      if (!r.ok) throw new Error(`the server answered ${r.status}`)
      const d = await r.json(); setCallRequests(d.requests || []); setCallRequestsError('')
    } catch (e) { setCallRequestsError(e instanceof Error ? e.message : 'no answer') } finally { setCallRequestsLoading(false) }
  }

  async function deleteCallRequest(rowKey: string, name: string) {
    if (!(await ask({ title: `Delete the call request from ${name || 'this person'}?`, body: 'It is removed for good.', yes: 'Delete', danger: true }))) return
    setCallRequestsLoading(true)
    try {
      const res = await fetch('/api/admin/call-requests', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowKeys: [rowKey] }),
      })
      if (res.ok) setCallRequests(prev => prev.filter(c => c.rowKey !== rowKey))
    } catch {} finally { setCallRequestsLoading(false) }
  }

  async function bulkDeleteCallRequests() {
    if (selectedCallRequests.size === 0) return
    if (!(await ask({ title: `Delete ${selectedCallRequests.size} call request${selectedCallRequests.size === 1 ? '' : 's'}?`, body: 'They are removed for good.', yes: 'Delete', danger: true }))) return
    setCallRequestsDeleting(true)
    try {
      const res = await fetch('/api/admin/call-requests', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rowKeys: [...selectedCallRequests] }),
      })
      if (res.ok) {
        setCallRequests(prev => prev.filter(c => !selectedCallRequests.has(c.rowKey)))
        setSelectedCallRequests(new Set())
      }
    } catch {} finally { setCallRequestsDeleting(false) }
  }

  function openCallDraft(req: CallRequest) {
    const firstName = (req.name || '').trim().split(/\s+/)[0] || 'there'
    setCallDraft({
      req,
      instructions: 'Offer a discovery call this Friday, IST: morning 9:00 AM–12:00 PM or afternoon 2:00 PM–5:00 PM. Ask them to pick a time.',
      subject: `Discovery Call with Gennoor Tech — ${firstName}`,
      bodyHtml: '',
      drafting: false,
      sending: false,
      error: '',
      sent: false,
    })
  }

  async function generateCallDraft() {
    if (!callDraft) return
    setCallDraft(d => d && ({ ...d, drafting: true, error: '' }))
    try {
      const res = await fetch('/api/admin/call-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'draft', rowKey: callDraft.req.rowKey, instructions: callDraft.instructions }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setCallDraft(d => d && ({ ...d, subject: data.subject || d.subject, bodyHtml: data.bodyHtml || '', drafting: false }))
      } else {
        setCallDraft(d => d && ({ ...d, drafting: false, error: data.message || 'Failed to draft' }))
      }
    } catch {
      setCallDraft(d => d && ({ ...d, drafting: false, error: 'Failed to draft' }))
    }
  }

  async function sendCallDraft() {
    if (!callDraft || !callDraft.bodyHtml.trim()) return
    setCallDraft(d => d && ({ ...d, sending: true, error: '' }))
    try {
      const res = await fetch('/api/admin/call-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', rowKey: callDraft.req.rowKey, subject: callDraft.subject, bodyHtml: callDraft.bodyHtml }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setCallDraft(d => d && ({ ...d, sending: false, sent: true }))
        refreshCallRequests()
      } else {
        setCallDraft(d => d && ({ ...d, sending: false, error: data.message || 'Send failed' }))
      }
    } catch {
      setCallDraft(d => d && ({ ...d, sending: false, error: 'Send failed' }))
    }
  }

  async function loadBookingServices() {
    if (bookingServices.length) return
    try {
      const r = await fetch('/api/bookings/services')
      if (r.ok) { const d = await r.json(); if (d.success) setBookingServices(d.services || []) }
    } catch {}
  }

  function openCallSchedule(req: CallRequest) {
    loadBookingServices()
    const base = req.scheduledDate ? new Date(`${req.scheduledDate}T00:00:00Z`) : new Date()
    if (!req.scheduledDate) base.setDate(base.getDate() + 1)
    const date = base.toISOString().slice(0, 10)
    setCallSchedule({ req, date, time: req.scheduledTime || '15:00', serviceId: '', submitting: false, error: '', done: false, joinUrl: '' })
  }

  async function submitCallSchedule() {
    if (!callSchedule || !callSchedule.date || !callSchedule.time) return
    setCallSchedule(s => s && ({ ...s, submitting: true, error: '' }))
    try {
      const res = await fetch('/api/admin/call-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'schedule', rowKey: callSchedule.req.rowKey, date: callSchedule.date, time: callSchedule.time, serviceId: callSchedule.serviceId || undefined }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setCallSchedule(s => s && ({ ...s, submitting: false, done: true, joinUrl: data.joinWebUrl || '' }))
        refreshCallRequests()
      } else {
        setCallSchedule(s => s && ({ ...s, submitting: false, error: data.message || 'Failed to schedule' }))
      }
    } catch {
      setCallSchedule(s => s && ({ ...s, submitting: false, error: 'Failed to schedule meeting' }))
    }
  }

  const bookingsView = (() => {
          // The period at the top applies here too (when the request came in, or the day booked),
          // then the in-tab status filter. Shadows the outer filteredBookings.
          const filteredBookings = bookingsData
            .filter(b => isInDateRange(b.date) || isInDateRange(b.createdAt))
            .filter(b => bookingStatusFilter === 'all' ? true : b.status === bookingStatusFilter)
            .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
          // The counts leave out staff and test bookings (src/lib/audience.ts); the list keeps them so they can be handled
          const countable = filteredBookings.filter(b => !isStaffOrTest(b.email))
          const totalPages = Math.ceil(filteredBookings.length / bookingsPerPage)
          const safePage = Math.min(bookingPage, totalPages || 1)
          const pagedBookings = filteredBookings.slice((safePage - 1) * bookingsPerPage, safePage * bookingsPerPage)
          const isAllSelected = filteredBookings.length > 0 && filteredBookings.every(b => selectedBookings.has(b.rowKey))
          // Call requests: filtered + paginated at 10/page
          const periodCallRequests = callRequests.filter(c => isInDateRange(c.createdAt || c.timestamp))
          const visibleCallRequests = periodCallRequests.filter(c => callRequestFilter === 'all' ? true : callRequestFilter === 'new' ? !c.replied : c.replied)
          const crPerPage = 10
          const crTotalPages = Math.ceil(visibleCallRequests.length / crPerPage)
          const crSafePage = Math.min(callRequestPage, crTotalPages || 1)
          const pagedCallRequests = visibleCallRequests.slice((crSafePage - 1) * crPerPage, crSafePage * crPerPage)
          const crAllSelected = visibleCallRequests.length > 0 && visibleCallRequests.every(c => selectedCallRequests.has(c.rowKey))
          return (
          <div className="space-y-6 animate-fadeIn">
            {view === 'requests' && (
            <Panel
              title="Call requests"
              subtitle={`${visibleCallRequests.length} of ${callRequests.length} · ${periodText} · from the website "Book a Call" form`}
              action={
                <div className="flex items-center gap-2 flex-wrap">
                  <select value={callRequestFilter} onChange={e => { setCallRequestFilter(e.target.value as 'all' | 'new' | 'replied'); setCallRequestPage(1) }} className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-raised text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="all">All ({periodCallRequests.length})</option>
                    <option value="new">New ({periodCallRequests.filter(c => !c.replied).length})</option>
                    <option value="replied">Replied ({periodCallRequests.filter(c => c.replied).length})</option>
                  </select>
                  {selectedCallRequests.size > 0 && (
                    <button onClick={bulkDeleteCallRequests} disabled={callRequestsDeleting} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg transition-colors disabled:opacity-50">
                      <Trash2 className={`w-3.5 h-3.5 ${callRequestsDeleting ? 'animate-spin' : ''}`} /> Delete ({selectedCallRequests.size})
                    </button>
                  )}
                  <button onClick={refreshCallRequests} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-raised hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-md transition-colors">
                    <RefreshCw className={`w-3.5 h-3.5 ${callRequestsLoading ? 'animate-spin' : ''}`} /> Refresh
                  </button>
                </div>
              }
            >
              {visibleCallRequests.length === 0 ? <Empty text="No call requests" /> : (
                <div className="space-y-3">
                  <label className="flex items-center gap-2 px-1 py-1 text-xs text-gray-500 cursor-pointer select-none w-fit">
                    <input type="checkbox" checked={crAllSelected} onChange={() => {
                      if (crAllSelected) { setSelectedCallRequests(new Set()) } else { setSelectedCallRequests(new Set(visibleCallRequests.map(c => c.rowKey))) }
                    }} className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
                    Select all ({visibleCallRequests.length})
                  </label>
                  {pagedCallRequests.map(cr => {
                    const submitted = cr.timestamp || cr.createdAt
                    const crSelected = selectedCallRequests.has(cr.rowKey)
                    return (
                      <div key={cr.rowKey} className={`border rounded-xl p-4 shadow-sm ${crSelected ? 'ring-2 ring-primary-400 border-primary-300' : ''} ${cr.replied ? 'bg-gray-50 border-gray-200' : 'bg-primary-50/40 border-primary-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                          <input type="checkbox" checked={crSelected} onChange={() => {
                            const next = new Set(selectedCallRequests)
                            if (crSelected) next.delete(cr.rowKey); else next.add(cr.rowKey)
                            setSelectedCallRequests(next)
                          }} className="w-4 h-4 mt-0.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h3 className="text-sm font-semibold text-gray-800">{cr.name || 'Unknown'}</h3>
                              {cr.scheduled
                                ? <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">Scheduled</span>
                                : cr.replied
                                  ? <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">Replied</span>
                                  : <span className="px-2 py-0.5 rounded text-xs font-medium bg-primary-100 text-primary-700">New</span>}
                              {cr.programTitle && <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">{cr.programTitle}</span>}
                            </div>
                            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 mt-2 text-sm">
                              <div className="flex items-center gap-1.5 text-gray-600">
                                <Mail className="w-3.5 h-3.5 text-gray-400" />
                                <a href={`mailto:${cr.email}`} className="text-primary-600 hover:underline truncate">{cr.email}</a>
                              </div>
                              {cr.whatsapp && (
                                <div className="flex items-center gap-1.5 text-gray-600">
                                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                                  <a href={`https://wa.me/${cr.whatsapp.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">{cr.whatsapp}</a>
                                </div>
                              )}
                              {cr.company && (
                                <div className="flex items-center gap-1.5 text-gray-600">
                                  <Database className="w-3.5 h-3.5 text-gray-400" />
                                  <span className="truncate">{cr.company}{cr.designation ? ` · ${cr.designation}` : ''}</span>
                                </div>
                              )}
                              {submitted && (
                                <div className="flex items-center gap-1.5 text-gray-500">
                                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                                  <span>{new Date(submitted).toLocaleString()}</span>
                                </div>
                              )}
                            </div>
                            {cr.message && (
                              <div className="mt-2 p-2 bg-surface/70 rounded-lg text-xs text-gray-600 border border-gray-100 whitespace-pre-wrap">
                                <span className="font-medium text-gray-700">Message:</span> {cr.message}
                              </div>
                            )}
                            {cr.replied && cr.repliedAt && !cr.scheduled && (
                              <p className="mt-2 text-xs text-green-700">Replied {new Date(cr.repliedAt).toLocaleString()}{cr.lastSubject ? ` · "${cr.lastSubject}"` : ''}</p>
                            )}
                            {cr.scheduled && cr.scheduledDate && (
                              <p className="mt-2 text-xs text-gray-700">
                                Meeting scheduled · {cr.scheduledDate} at {cr.scheduledTime} IST{cr.scheduledServiceName ? ` · ${cr.scheduledServiceName}` : ''}
                                {cr.joinWebUrl && <> · <a href={cr.joinWebUrl} target="_blank" rel="noopener noreferrer" className="underline font-medium">Teams link</a></>}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                            <button onClick={() => openCallSchedule(cr)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors">
                              <Calendar className="w-3.5 h-3.5" /> {cr.scheduled ? 'Reschedule' : 'Schedule meeting'}
                            </button>
                            <button onClick={() => openCallDraft(cr)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors">
                              <Bot className="w-3.5 h-3.5" /> {cr.replied ? 'Draft again' : 'Draft & send reply'}
                            </button>
                            <button onClick={() => deleteCallRequest(cr.rowKey, cr.name)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg transition-colors">
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  {crTotalPages > 1 && (
                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <span className="text-xs text-gray-400">
                        {(crSafePage - 1) * crPerPage + 1}–{Math.min(crSafePage * crPerPage, visibleCallRequests.length)} of {visibleCallRequests.length}
                      </span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setCallRequestPage(p => Math.max(1, p - 1))} disabled={crSafePage === 1} className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">Prev</button>
                        {(() => {
                          const pages: number[] = []
                          const start = Math.max(1, Math.min(crSafePage, crTotalPages - 4))
                          for (let i = start; i <= Math.min(start + 4, crTotalPages); i++) pages.push(i)
                          return pages.map(p => (
                            <button key={p} onClick={() => setCallRequestPage(p)} className={`w-8 h-8 text-xs font-medium rounded-lg transition-colors ${p === crSafePage ? 'bg-primary-600 text-white' : 'border border-gray-200 hover:bg-gray-50 text-gray-600'}`}>{p}</button>
                          ))
                        })()}
                        <button onClick={() => setCallRequestPage(p => Math.min(crTotalPages, p + 1))} disabled={crSafePage === crTotalPages} className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">Next</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Panel>
            )}
            {view === 'bookings' && <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Clock} label="Pending" value={countable.filter(b => b.status === 'pending').length} color="amber" />
              <StatCard icon={CheckCircle} label="Accepted" value={countable.filter(b => b.status === 'accepted').length} color="teal" />
              <StatCard icon={XCircle} label="Rejected" value={countable.filter(b => b.status === 'rejected').length} color="purple" />
              <StatCard icon={AlertTriangle} label="Change requested" value={countable.filter(b => b.status === 'change-requested').length} color="blue" />
            </div>
            {filteredBookings.length > 0 && (() => {
              const total = countable.length
              const accepted = countable.filter(b => b.status === 'accepted').length
              const rejected = countable.filter(b => b.status === 'rejected').length
              const pending = countable.filter(b => b.status === 'pending').length
              const acceptRate = total ? Math.round((accepted / total) * 100) : 0
              return (
                <Panel title="Funnel" tip="How call requests are spread across Pending, Accepted, Rejected and Change Requested." subtitle={`${label} · ${total} bookings, staff and test left out`}>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="flex-1 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"><p className="text-xs text-amber-700">Requested</p><p className="text-lg font-bold text-amber-900">{total}</p></div>
                    <span className="text-gray-300">{'>'}</span>
                    <div className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2"><p className="text-xs text-gray-700">Accepted</p><p className="text-lg font-bold text-gray-900">{accepted} <span className="text-xs font-normal text-gray-600">({acceptRate}%)</span></p></div>
                    <span className="text-gray-300">{'>'}</span>
                    <div className="flex-1 bg-red-50 border border-red-200 rounded-lg px-3 py-2"><p className="text-xs text-red-700">Rejected</p><p className="text-lg font-bold text-red-900">{rejected}</p></div>
                    <span className="text-gray-300">{'>'}</span>
                    <div className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2"><p className="text-xs text-gray-600">Open</p><p className="text-lg font-bold text-gray-800">{pending}</p></div>
                  </div>
                </Panel>
              )
            })()}
            <Panel title="Booking requests" subtitle={`${filteredBookings.length} ${bookingStatusFilter === 'all' ? 'total' : bookingStatusFilter} · ${periodText}`} action={
              <div className="flex items-center gap-2 flex-wrap">
                <select value={bookingStatusFilter} onChange={e => { setBookingStatusFilter(e.target.value); setBookingPage(1) }} className="px-2.5 py-1.5 text-xs border border-gray-200 rounded-lg bg-raised text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="change-requested">Change requested</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                {selectedBookings.size > 0 && (
                  <>
                    <button onClick={() => {
                      const selected = filteredBookings.filter(b => selectedBookings.has(b.rowKey))
                      const csvData = selected.map(b => {
                        let outcome = ''
                        try { const notes: OutcomeNote[] = b.outcomeNotes ? JSON.parse(b.outcomeNotes) : []; outcome = notes.map(n => n.text).join('; ') } catch {}
                        return { Name: b.name, Email: b.email, Date: b.date, Time: `${b.startTime}${b.endTime && b.endTime !== b.startTime ? ' - ' + b.endTime : ''} UTC`, Service: b.serviceName, Status: b.status, Outcome: outcome }
                      })
                      downloadCSV(csvData, `bookings-report-${new Date().toISOString().slice(0, 10)}`)
                    }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 rounded-lg transition-colors">
                      <Download className="w-3.5 h-3.5" /> Download Report ({selectedBookings.size})
                    </button>
                    <button onClick={async () => {
                      if (!(await ask({ title: `Delete ${selectedBookings.size} booking${selectedBookings.size === 1 ? '' : 's'}?`, body: 'They are removed for good.', yes: 'Delete', danger: true }))) return
                      setBookingDeleting(true)
                      try {
                        const res = await fetch('/api/bookings/appointments', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rowKeys: [...selectedBookings] }) })
                        if (res.ok) { const r = await fetch('/api/bookings/appointments'); if (r.ok) { const d = await r.json(); setBookingsData(d.appointments || []) }; setSelectedBookings(new Set()) }
                      } catch {} finally { setBookingDeleting(false) }
                    }} disabled={bookingDeleting} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg transition-colors disabled:opacity-50">
                      <Trash2 className={`w-3.5 h-3.5 ${bookingDeleting ? 'animate-spin' : ''}`} /> Delete ({selectedBookings.size})
                    </button>
                  </>
                )}
                <button onClick={async () => { setBookingsLoading(true); try { const r = await fetch('/api/bookings/appointments'); if (r.ok) { const d = await r.json(); setBookingsData(d.appointments || []) } } catch {} finally { setBookingsLoading(false) } }} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-gray-100 hover:bg-primary-50 text-gray-600 hover:text-primary-600 border border-gray-200 rounded-lg transition-colors">
                  <RefreshCw className={`w-3.5 h-3.5 ${bookingsLoading ? 'animate-spin' : ''}`} /> Refresh
                </button>
              </div>
            }>
              {filteredBookings.length === 0 ? <Empty text={bookingStatusFilter === 'all' ? 'No bookings yet' : `No ${bookingStatusFilter} bookings`} /> : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 px-1 py-1 text-xs text-gray-500 cursor-pointer select-none">
                      <input type="checkbox" checked={isAllSelected} onChange={() => {
                        if (isAllSelected) { setSelectedBookings(new Set()) } else { setSelectedBookings(new Set(filteredBookings.map(b => b.rowKey))) }
                      }} className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
                      Select all ({filteredBookings.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400">Per page:</span>
                      <select value={bookingsPerPage} onChange={e => { setBookingsPerPage(Number(e.target.value)); setBookingPage(1) }} className="px-2 py-1 text-xs border border-gray-200 rounded-lg bg-raised text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500">
                        {[10, 15, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  </div>
                  {pagedBookings.map(apt => {
                    const bookingDate = apt.date ? new Date(apt.date + 'T00:00:00') : null
                    const isPast = bookingDate ? bookingDate < new Date() : false
                    const statusColor = apt.status === 'accepted' ? 'bg-green-100 text-green-700' : apt.status === 'rejected' ? 'bg-red-100 text-red-700' : apt.status === 'cancelled' ? 'bg-red-100 text-red-700' : apt.status === 'change-requested' ? 'bg-primary-100 text-primary-700' : 'bg-amber-100 text-amber-700'
                    const isSelected = selectedBookings.has(apt.rowKey)
                    return (
                      <div key={apt.rowKey} className={`border rounded-xl p-4 shadow-sm ${isSelected ? 'ring-2 ring-primary-400 border-primary-300' : ''} ${isPast && apt.status !== 'pending' ? 'bg-gray-50 border-gray-200 opacity-75' : apt.status === 'pending' ? 'bg-amber-50/30 border-amber-200' : 'bg-raised border-gray-200'}`}>
                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                          <div className="flex flex-col items-center gap-2 shrink-0">
                            <input type="checkbox" checked={isSelected} onChange={() => {
                              const next = new Set(selectedBookings)
                              if (isSelected) next.delete(apt.rowKey); else next.add(apt.rowKey)
                              setSelectedBookings(next)
                            }} className="w-4 h-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500" />
                            <div className="w-16 text-center">
                              {bookingDate && (
                                <>
                                  <div className="text-xs text-gray-500 uppercase">{bookingDate.toLocaleDateString('en-US', { month: 'short' })}</div>
                                  <div className="text-2xl font-bold text-gray-800">{bookingDate.getDate()}</div>
                                  <div className="text-xs text-gray-500">{bookingDate.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h3 className="text-sm font-semibold text-gray-800">{apt.serviceName}</h3>
                              <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${statusColor}`}>{apt.status}</span>
                              {isPast && apt.status !== 'pending' && <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">Past</span>}
                            </div>

                            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 mt-2 text-sm">
                              <div className="flex items-center gap-1.5 text-gray-600">
                                <Users className="w-3.5 h-3.5 text-gray-400" />
                                <span className="font-medium">{apt.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-gray-600">
                                <Mail className="w-3.5 h-3.5 text-gray-400" />
                                <a href={`mailto:${apt.email}`} className="text-primary-600 hover:underline truncate">{apt.email}</a>
                              </div>
                              {apt.whatsapp && (
                                <div className="flex items-center gap-1.5 text-gray-600">
                                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                                  <a href={`https://wa.me/${apt.whatsapp.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">{apt.whatsapp}</a>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5 text-gray-600">
                                <Clock className="w-3.5 h-3.5 text-gray-400" />
                                <span>{apt.startTime}{apt.endTime && apt.endTime !== apt.startTime ? ` – ${apt.endTime}` : ''} UTC</span>
                              </div>
                              {apt.country && (
                                <div className="flex items-center gap-1.5 text-gray-600">
                                  <Globe className="w-3.5 h-3.5 text-gray-400" />
                                  <span>{apt.country}</span>
                                </div>
                              )}
                              {apt.timezone && apt.timezone !== 'UTC' && (
                                <div className="flex items-center gap-1.5 text-gray-600">
                                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                                  <span>{apt.timezone}</span>
                                </div>
                              )}
                            </div>

                            {apt.topic && (
                              <div className="mt-2 p-2 bg-gray-50 rounded-lg text-xs text-gray-600 border border-gray-100">
                                <span className="font-medium text-gray-700">Topic:</span> {apt.topic}
                              </div>
                            )}

                            {apt.adminMessage && apt.status !== 'pending' && (
                              <div className="mt-2 p-2 bg-primary-50 rounded-lg text-xs text-primary-700 border border-primary-100">
                                <span className="font-medium">Admin note:</span> {apt.adminMessage}
                              </div>
                            )}

                          </div>

                          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                            {apt.joinWebUrl && (
                              <a href={apt.joinWebUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors">
                                <Video className="w-3.5 h-3.5" /> Join Teams
                              </a>
                            )}
                            {apt.status === 'pending' && (
                              <button onClick={() => handleBookingAction(apt.rowKey, 'accept')} disabled={bookingsAction === apt.rowKey} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-colors disabled:opacity-50">
                                {bookingsAction === apt.rowKey ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />} Accept
                              </button>
                            )}
                            {(apt.status === 'pending' || apt.status === 'accepted') && (
                              <button onClick={() => openModal('reschedule', apt)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-lg transition-colors">
                                <Clock className="w-3.5 h-3.5" /> Reschedule
                              </button>
                            )}
                            {apt.status === 'pending' && (
                              <button onClick={() => openModal('reject', apt)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors">
                                <XCircle className="w-3.5 h-3.5" /> Reject / Change
                              </button>
                            )}
                            {apt.status === 'accepted' && (
                              <button onClick={() => openModal('reject', apt)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-red-100 hover:bg-red-200 text-red-700 rounded-lg transition-colors">
                                <XCircle className="w-3.5 h-3.5" /> Cancel
                              </button>
                            )}
                            <button onClick={() => openModal('outcome', apt)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors">
                              <FileText className="w-3.5 h-3.5" /> Outcome
                            </button>
                            <button onClick={() => openModal('reply', apt)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors">
                              <Mail className="w-3.5 h-3.5" /> Reply
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <span className="text-xs text-gray-400">
                        {(safePage - 1) * bookingsPerPage + 1}–{Math.min(safePage * bookingsPerPage, filteredBookings.length)} of {filteredBookings.length}
                      </span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setBookingPage(p => Math.max(1, p - 1))} disabled={safePage === 1} className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">Prev</button>
                        {(() => {
                          const pages: number[] = []
                          const start = Math.max(1, Math.min(safePage, totalPages - 4))
                          for (let i = start; i <= Math.min(start + 4, totalPages); i++) pages.push(i)
                          return pages.map(p => (
                            <button key={p} onClick={() => setBookingPage(p)} className={`w-8 h-8 text-xs font-medium rounded-lg transition-colors ${p === safePage ? 'bg-primary-600 text-white' : 'border border-gray-200 hover:bg-gray-50 text-gray-600'}`}>{p}</button>
                          ))
                        })()}
                        <button onClick={() => setBookingPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages} className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">Next</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Panel>
            </>}
          </div>
  )})()

  return (
    <AdminPage title="Calls & bookings" description="Booked appointments, call requests from the website and tech calls, in one place." asOf={readAt}
      actions={<PeriodPicker value={period} onChange={setPeriod} />}>
      {bookingsError && <DataError what="the bookings" detail={bookingsError} onRetry={loadBookings} />}
      {callRequestsError && <DataError what="the call requests" detail={callRequestsError} onRetry={refreshCallRequests} />}
      <Segmented<View> ariaLabel="Which calls" value={view} onChange={setView} className="mb-4"
        options={[{ key: 'bookings', label: 'Bookings' }, { key: 'requests', label: 'Call requests', count: callRequests.filter(c => !c.replied).length || undefined }, { key: 'tech', label: 'Tech calls' }]} />
      {view === 'tech' ? <TechCallsSection /> : bookingsView}

        {/* ─── CALL REQUEST DRAFT/SEND MODAL ──────────────── */}
        {callDraft && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50" onClick={() => setCallDraft(null)}>
            <div className="bg-raised rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 border-b border-gray-200">
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">Reply to {callDraft.req.name || 'call request'}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">To {callDraft.req.email} · from admin@gennoor.com (CC admin@gennoor.com)</p>
                </div>
                <button onClick={() => setCallDraft(null)} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"><X className="w-5 h-5" /></button>
              </div>

              {callDraft.sent ? (
                <div className="p-5 text-center">
                  <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3" />
                  <p className="text-gray-800 font-medium">Reply sent to {callDraft.req.email}</p>
                  <p className="text-sm text-gray-500 mt-1">A copy was CC&apos;d to admin@gennoor.com.</p>
                  <button onClick={() => setCallDraft(null)} className="mt-4 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors">Close</button>
                </div>
              ) : (
                <div className="p-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Instructions for the AI (which day & times to offer)</label>
                    <textarea value={callDraft.instructions} onChange={e => setCallDraft(d => d && ({ ...d, instructions: e.target.value }))} rows={2}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-y" />
                  </div>
                  <button onClick={generateCallDraft} disabled={callDraft.drafting}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors disabled:opacity-50">
                    {callDraft.drafting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                    {callDraft.drafting ? 'Drafting with GPT-5.4…' : (callDraft.bodyHtml ? 'Regenerate draft' : 'Generate draft')}
                  </button>

                  {callDraft.error && <p className="text-sm text-red-600">{callDraft.error}</p>}

                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Subject</label>
                    <input value={callDraft.subject} onChange={e => setCallDraft(d => d && ({ ...d, subject: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Body (editable HTML — wrapped in Gennoor branding on send)</label>
                    <textarea value={callDraft.bodyHtml} onChange={e => setCallDraft(d => d && ({ ...d, bodyHtml: e.target.value }))} rows={8}
                      placeholder="Click “Generate draft”, or write the email body here."
                      className="w-full px-3 py-2 text-sm font-mono border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-y" />
                  </div>

                  {callDraft.bodyHtml && (
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Preview</label>
                      <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 text-sm text-gray-700 leading-relaxed" dangerouslySetInnerHTML={{ __html: callDraft.bodyHtml }} />
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                    <button onClick={() => setCallDraft(null)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                    <button onClick={sendCallDraft} disabled={callDraft.sending || !callDraft.bodyHtml.trim()}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50">
                      {callDraft.sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      {callDraft.sending ? 'Sending…' : 'Send reply'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── SCHEDULE MEETING (call request) ─────────────── */}
        {callSchedule && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50" onClick={() => setCallSchedule(null)}>
            <div className="bg-raised rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 border-b border-gray-200">
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">Schedule meeting</h2>
                  <p className="text-xs text-gray-500 mt-0.5">With {callSchedule.req.name || callSchedule.req.email} · creates a Microsoft Teams meeting</p>
                </div>
                <button onClick={() => setCallSchedule(null)} className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"><X className="w-5 h-5" /></button>
              </div>

              {callSchedule.done ? (
                <div className="p-5 text-center">
                  <CheckCircle className="w-10 h-10 text-green-500 mx-auto mb-3" />
                  <p className="text-gray-800 font-medium">Meeting scheduled with {callSchedule.req.name || callSchedule.req.email}</p>
                  <p className="text-sm text-gray-500 mt-1">A branded confirmation with the Teams link was emailed (CC admin@gennoor.com).</p>
                  {callSchedule.joinUrl && (
                    <a href={callSchedule.joinUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors">
                      <Calendar className="w-4 h-4" /> Open Teams meeting
                    </a>
                  )}
                  <div><button onClick={() => setCallSchedule(null)} className="mt-4 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors">Close</button></div>
                </div>
              ) : (
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Date</label>
                      <input type="date" value={callSchedule.date} onChange={e => setCallSchedule(s => s && ({ ...s, date: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 mb-1">Time (IST)</label>
                      <input type="time" value={callSchedule.time} onChange={e => setCallSchedule(s => s && ({ ...s, time: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500" />
                    </div>
                  </div>
                  <TimeSlider value={callSchedule.time} onChange={time => setCallSchedule(s => s && ({ ...s, time }))} label="Call time (IST)" />
                  <LeadLocalTime date={callSchedule.date} time={callSchedule.time} country={callSchedule.req.whatsappCountry} who="Customer" />
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Service</label>
                    <select value={callSchedule.serviceId} onChange={e => setCallSchedule(s => s && ({ ...s, serviceId: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-raised focus:outline-none focus:ring-2 focus:ring-gray-500">
                      <option value="">Discovery Call (default)</option>
                      {bookingServices.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <p className="text-xs text-gray-500">Times are in IST. The customer gets a branded confirmation with the Teams join link; admin@gennoor.com is CC&apos;d.</p>

                  {callSchedule.error && <p className="text-sm text-red-600">{callSchedule.error}</p>}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                    <button onClick={() => setCallSchedule(null)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">Cancel</button>
                    <button onClick={submitCallSchedule} disabled={callSchedule.submitting || !callSchedule.date || !callSchedule.time}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors disabled:opacity-50">
                      {callSchedule.submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                      {callSchedule.submitting ? 'Scheduling…' : 'Schedule & notify'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── BOOKING MODALS ─────────────────────────────── */}
        {bookingModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50" onClick={closeModal}>
            <div className="bg-raised rounded-2xl shadow-xl max-w-lg w-full max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-800">
                  {bookingModal.type === 'outcome' && 'Meeting Outcome'}
                  {bookingModal.type === 'reply' && 'Reply to Customer'}
                  {bookingModal.type === 'reschedule' && 'Reschedule Booking'}
                  {bookingModal.type === 'reject' && (bookingModal.booking.status === 'accepted' ? 'Cancel Booking' : 'Reject / Suggest Change')}
                </h2>
                <button onClick={closeModal} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
              </div>

              {/* Booking details (shown in all modals) */}
              <div className="px-5 pt-4 pb-2">
                <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-gray-800">{bookingModal.booking.serviceName}</span>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${bookingModal.booking.status === 'accepted' ? 'bg-green-100 text-green-700' : bookingModal.booking.status === 'rejected' ? 'bg-red-100 text-red-700' : bookingModal.booking.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{bookingModal.booking.status}</span>
                  </div>
                  <p className="text-gray-600"><strong>{bookingModal.booking.name}</strong> &middot; {bookingModal.booking.email}</p>
                  {bookingModal.booking.whatsapp && <p className="text-gray-500">WhatsApp: {bookingModal.booking.whatsapp}</p>}
                  <p className="text-gray-500">{bookingModal.booking.date} &middot; {bookingModal.booking.startTime}{bookingModal.booking.endTime !== bookingModal.booking.startTime ? ` – ${bookingModal.booking.endTime}` : ''} UTC
                    {(() => { try { const p = isoToIstParts(`${bookingModal.booking.date}T${bookingModal.booking.startTime}:00Z`); return ` (${p.date} ${p.time} IST)` } catch { return '' } })()}</p>
                  {bookingModal.booking.topic && <p className="text-gray-500 mt-1">Topic: {bookingModal.booking.topic}</p>}
                  {bookingModal.booking.country && <p className="text-gray-500">{bookingModal.booking.country}{bookingModal.booking.timezone !== 'UTC' ? ` (${bookingModal.booking.timezone})` : ''}</p>}
                </div>
              </div>

              {/* ── OUTCOME MODAL ── */}
              {bookingModal.type === 'outcome' && (
                <div className="p-5 space-y-4">
                  {modalNotes.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-medium text-gray-700">Previous Notes</h3>
                      {modalNotes.map((note, i) => (
                        <div key={i} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                          <p className="text-sm text-gray-700">{note.text}</p>
                          <p className="text-xs text-gray-400 mt-1">{new Date(note.createdAt).toLocaleString()}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {modalNotes.length === 0 && <p className="text-sm text-gray-400">No outcome notes yet.</p>}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Add Note</label>
                    <textarea value={modalNewNote} onChange={e => setModalNewNote(e.target.value)} placeholder="Meeting outcome, follow-ups, action items..." className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-500 resize-none" rows={3} />
                  </div>
                  <button onClick={saveOutcomeNote} disabled={modalSending || !modalNewNote.trim()} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors disabled:opacity-50">
                    {modalSending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} Save Note
                  </button>
                </div>
              )}

              {/* ── REPLY MODAL ── */}
              {bookingModal.type === 'reply' && (
                <div className="p-5 space-y-4">
                  {bookingModal.booking.adminMessage && (
                    <div>
                      <h3 className="text-sm font-medium text-gray-700 mb-1">Previous Admin Message</h3>
                      <div className="p-3 bg-primary-50 rounded-lg border border-primary-100 text-sm text-primary-800">{bookingModal.booking.adminMessage}</div>
                    </div>
                  )}
                  {(() => { try { const notes: OutcomeNote[] = bookingModal.booking.outcomeNotes ? JSON.parse(bookingModal.booking.outcomeNotes) : []; return notes.length > 0 ? (
                    <div>
                      <h3 className="text-sm font-medium text-gray-700 mb-1">Outcome Notes</h3>
                      {notes.map((n, i) => (
                        <div key={i} className="p-2 bg-gray-50 rounded-lg border border-gray-100 text-sm text-gray-600 mb-1">
                          {n.text} <span className="text-xs text-gray-400">— {new Date(n.createdAt).toLocaleDateString()}</span>
                        </div>
                      ))}
                    </div>
                  ) : null } catch { return null } })()}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                    <input type="text" value={modalSubject} onChange={e => setModalSubject(e.target.value)} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                    <textarea value={modalMessage} onChange={e => setModalMessage(e.target.value)} placeholder="Type your reply..." className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none" rows={4} />
                  </div>
                  <button onClick={sendReplyEmail} disabled={modalSending || !modalMessage.trim()} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors disabled:opacity-50">
                    {modalSending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send Email
                  </button>
                </div>
              )}

              {/* ── RESCHEDULE MODAL ── */}
              {bookingModal.type === 'reschedule' && (
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">New Date</label>
                      <input type="date" value={modalResched.date} onChange={e => setModalResched(p => ({ ...p, date: e.target.value }))} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start (IST)</label>
                      <input type="time" value={modalResched.startTime} onChange={e => setModalResched(p => ({ ...p, startTime: e.target.value }))} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End (IST)</label>
                      <input type="time" value={modalResched.endTime} onChange={e => setModalResched(p => ({ ...p, endTime: e.target.value }))} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                  </div>
                  <TimeSlider value={modalResched.startTime} onChange={startTime => setModalResched(p => ({ ...p, startTime }))} label="Start time (IST)" />
                  {(() => {
                    const b = bookingModal.booking
                    const tz = (b.timezone && b.timezone !== 'UTC') ? b.timezone : leadTimeZone(b.country)
                    if (!tz || !modalResched.date || !modalResched.startTime) return null
                    try {
                      const local = formatInZone(istInstant(modalResched.date, modalResched.startTime), tz)
                      return (
                        <p className="text-xs text-primary-800 bg-primary-50 border border-primary-200 rounded-lg px-3 py-2">
                          Customer&apos;s local time{b.country ? ` (${b.country})` : ''}: <strong>{local}</strong>
                        </p>
                      )
                    } catch { return null }
                  })()}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Note to Customer (optional)</label>
                    <textarea value={modalMessage} onChange={e => setModalMessage(e.target.value)} placeholder="Reason for rescheduling..." className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none" rows={2} />
                  </div>
                  <button onClick={confirmReschedule} disabled={bookingsAction === bookingModal.booking.rowKey || !modalResched.date || !modalResched.startTime} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-lg transition-colors disabled:opacity-50">
                    {bookingsAction === bookingModal.booking.rowKey ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />} Confirm Reschedule
                  </button>
                </div>
              )}

              {/* ── REJECT / CANCEL MODAL ── */}
              {bookingModal.type === 'reject' && (
                <div className="p-5 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Message to Customer (optional)</label>
                    <textarea value={modalMessage} onChange={e => setModalMessage(e.target.value)} placeholder="Reason for cancellation or suggestion..." className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 resize-none" rows={3} />
                  </div>
                  <div className="flex gap-2">
                    {bookingModal.booking.status === 'pending' && (
                      <>
                        <button onClick={() => handleBookingAction(bookingModal.booking.rowKey, 'reject', { message: modalMessage })} disabled={bookingsAction === bookingModal.booking.rowKey} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50">
                          {bookingsAction === bookingModal.booking.rowKey ? <RefreshCw className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />} Reject
                        </button>
                        <button onClick={() => handleBookingAction(bookingModal.booking.rowKey, 'suggest-change', { message: modalMessage })} disabled={bookingsAction === bookingModal.booking.rowKey} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors disabled:opacity-50">
                          {bookingsAction === bookingModal.booking.rowKey ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Suggest Change
                        </button>
                      </>
                    )}
                    {bookingModal.booking.status === 'accepted' && (
                      <button onClick={() => handleBookingAction(bookingModal.booking.rowKey, 'cancel', { message: modalMessage })} disabled={bookingsAction === bookingModal.booking.rowKey} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50">
                        {bookingsAction === bookingModal.booking.rowKey ? <RefreshCw className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />} Cancel Booking
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
    </AdminPage>
  )
}
