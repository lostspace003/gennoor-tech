import type { Metadata } from 'next'

export const metadata: Metadata = { title: { absolute: 'Confirm your tech call | Gennoor Tech' }, robots: { index: false, follow: false } }

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
