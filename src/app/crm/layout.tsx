import type { Metadata, Viewport } from 'next'
import CrmShell from './shell'

export const metadata: Metadata = {
  title: 'Gennoor CRM',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

/** The CRM is drawn inside the admin centre's one frame (src/components/admin/AdminShell.tsx). */
export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return <CrmShell>{children}</CrmShell>
}
