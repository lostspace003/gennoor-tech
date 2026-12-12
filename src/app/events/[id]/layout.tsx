import type { Metadata } from 'next'
import { pageMeta } from '@/lib/seo'

// The page itself is drawn in the browser ('use client'), which cannot carry a title: it is written here, with the
// event's own address, so a shared link to a session has a title, a description and the site's picture.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const safe = /^[\w-]{1,80}$/.test(id) ? id : ''
  return pageMeta({
    title: 'Live online session: register',
    description: 'A live online session from Gennoor Tech on Microsoft Teams. See the date, the time and what it covers, and register your place before the seats are taken.',
    path: safe ? `/events/${safe}` : '/webinars',
    image: 'webinars',
  })
}

export default function EventLayout({ children }: { children: React.ReactNode }) {
  return children
}
