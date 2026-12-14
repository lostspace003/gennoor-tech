import { redirect } from 'next/navigation'

/** Tech calls are part of "Calls & bookings" now (audit 2026-12-14: one page for every kind of call request). */
export default function TechCallsMoved() {
  redirect('/admin/bookings?view=tech')
}
