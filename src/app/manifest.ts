import type { MetadataRoute } from 'next'
import { siteConfig, BLOB_URL } from '@/lib/site-config'

/**
 * /manifest.webmanifest: the site's name, colours and icons for a phone that adds it to its home screen,
 * and for search engines that read it. The icons are the same files the page head names (src/app/layout.tsx).
 * The colours are the light look's page and the site's blue (docs/DESIGN.md).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteConfig.name}: AI training and automation`,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: '/',
    scope: '/',
    display: 'browser',
    background_color: '#ecf0f6',
    theme_color: '#ecf0f6',
    lang: 'en',
    categories: ['education', 'business'],
    icons: [
      { src: `${BLOB_URL}/logos/gennoor-tech-icon-white_192x192_android-icon.png`, sizes: '192x192', type: 'image/png' },
      { src: `${BLOB_URL}/logos/gennoor-tech-icon-white_512x512_icon-large.png`, sizes: '512x512', type: 'image/png' },
    ],
  }
}
