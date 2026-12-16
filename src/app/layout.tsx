import type { Metadata, Viewport } from 'next'
import '@/styles/globals.css'
import '@/styles/stage.css'
import PortalShell from '@/components/portal/PortalShell'
import Footer from '@/components/layout/Footer'
import GoogleAnalytics from '@/components/GoogleAnalytics'
import GennoorCare from '@/components/GennoorCare/GennoorCare'
import SameTabLinks from '@/components/SameTabLinks'
import PageViewTracker from '@/components/PageViewTracker'
import BehaviorTracker from '@/components/BehaviorTracker'
import AttributionTracker from '@/components/AttributionTracker'
import RippleProvider from '@/components/RippleProvider'
import CircleTransition from '@/components/CircleTransition'
import { OrganizationJsonLd, WebSiteJsonLd } from '@/components/JsonLd'
import { siteConfig, BLOB_URL } from '@/lib/site-config'
import { THEME_SCRIPT } from '@/lib/theme'
import { shareImage } from '@/lib/seo'
import { fontVariables } from '@/lib/fonts'

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} - ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: [
    'AI training',
    'AI automation',
    'Claude training',
    'Claude Partner Network',
    'AI certification courses',
    'Learning Studio',
    'Microsoft Certified Trainer',
    'Azure AI',
    'Mumbai',
    'India',
  ],
  applicationName: siteConfig.name,
  category: 'education',
  authors: [{ name: 'Jalal Ahmed Khan' }],
  creator: 'Jalal Ahmed Khan',
  publisher: siteConfig.name,
  // A phone would otherwise turn any run of digits on a page (a course code, a year range) into a phone link.
  formatDetection: { telephone: false, address: false, email: false },
  // A page that does not name its own address gets its own path: no page is left without one.
  alternates: { canonical: './' },
  icons: {
    icon: [
      { url: `${BLOB_URL}/logos/gennoor-tech-icon-white_16x16_favicon-16.png`, sizes: '16x16', type: 'image/png' },
      { url: `${BLOB_URL}/logos/gennoor-tech-icon-white_32x32_favicon-32.png`, sizes: '32x32', type: 'image/png' },
      { url: `${BLOB_URL}/logos/gennoor-tech-icon-white_48x48_favicon-48.png`, sizes: '48x48', type: 'image/png' },
      { url: `${BLOB_URL}/logos/gennoor-tech-icon-white_64x64_favicon-64.png`, sizes: '64x64', type: 'image/png' },
    ],
    apple: `${BLOB_URL}/logos/gennoor-tech-icon-white_180x180_apple-touch-icon.png`,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
    // The picture a shared link shows (src/lib/og-pages.ts). A page with its own is named in its pageMeta.
    images: [shareImage('site', `${siteConfig.name}: ${siteConfig.tagline}`)],
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.name,
    description: siteConfig.description,
    creator: '@jalalkhan',
    images: ['/og/site'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

/**
 * The phone's own settings for the page. width=device-width and initial-scale=1 are what make a phone lay the
 * page out at its real width (Next writes them; they are named here so nobody removes them). Zooming is never
 * switched off.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // The page's own ground in the light look, which every visitor meets first (docs/DESIGN.md, section 1)
  themeColor: '#ecf0f6',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* The look of the site (dark or light), put on <html> before anything is drawn */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <OrganizationJsonLd />
        <WebSiteJsonLd />
      </head>
      <body className="antialiased">
        <RippleProvider />
        <CircleTransition />
        <GoogleAnalytics />
        <PageViewTracker />
        <AttributionTracker />
        <BehaviorTracker />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-4 focus:left-4 focus:px-4 focus:py-2 focus:bg-primary-700 focus:text-white focus:rounded-lg">
          Skip to main content
        </a>

        <div className="relative z-10">
          <PortalShell>
            <div id="main-content">
              {children}
            </div>
            <Footer />
          </PortalShell>
          <GennoorCare />
          <SameTabLinks />
        </div>
      </body>
    </html>
  )
}