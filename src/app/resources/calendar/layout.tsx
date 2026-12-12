import { BreadcrumbJsonLd } from '@/components/JsonLd'

// The page's title, description, address and share picture are in page.tsx (pageMeta). A layout that set its own
// plain title here took " | Gennoor Tech" off the page's title, and its hand-written share tags had no picture
// (docs/SEO.md, section 2).
export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <BreadcrumbJsonLd items={[
        { name: 'Home', url: 'https://gennoor.com' },
        { name: 'Resources', url: 'https://gennoor.com/resources/blog' },
        { name: 'Book a Call', url: 'https://gennoor.com/resources/calendar' },
      ]} />
      {children}
    </>
  )
}
