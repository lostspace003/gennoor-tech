import { credentials } from '@/data/credentials'

/**
 * Structured data as the text of a script tag. "<" is written as \u003c (the same character to anything that
 * reads JSON), so words inside the data can never close the tag and start one of their own. A blog post's title,
 * summary and questions are written by a model: "</script><script>…" in one of them would otherwise have run.
 */
const ldJson = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c')

/** One name for the company and one for the site, so every other piece of data can point at them instead of repeating them. */
const ORG_ID = 'https://gennoor.com/#organization'
const SITE_ID = 'https://gennoor.com/#website'

export function OrganizationJsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID,
    name: 'Gennoor Tech',
    legalName: 'Gennoor Tech Private Limited',
    url: 'https://gennoor.com',
    logo: 'https://gennoor.com/media/logos/gennoor-tech-icon-white_180x180_apple-touch-icon.png',
    description: 'Gennoor Tech trains organizations to work with AI and Claude, and builds the automations they use. Certified in the Claude Partner Network. Based in Mumbai, India.',
    address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressCountry: 'IN' },
    founder: {
      '@type': 'Person',
      name: 'Jalal Ahmed Khan',
      jobTitle: 'Microsoft Certified Trainer',
      url: 'https://gennoor.com/about',
      sameAs: [
        'https://www.linkedin.com/in/lostspace003/',
        'https://github.com/lostspace003',
        'https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab',
      ],
    },
    sameAs: [
      'https://www.linkedin.com/company/gennoor-tech-private-limited/',
      'https://github.com/lostspace003',
      'https://www.youtube.com/@GennoorTech',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'jalalkhan@gennoor.com',
      contactType: 'customer service',
      availableLanguage: ['English', 'Hindi', 'Urdu'],
    },
    knowsAbout: [
      'AI training',
      'AI automation',
      'Claude',
      'Microsoft Azure AI',
      'Learning platforms',
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export function PersonJsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Jalal Ahmed Khan',
    jobTitle: 'Microsoft Certified Trainer',
    url: 'https://gennoor.com/about',
    worksFor: {
      '@type': 'Organization',
      name: 'Gennoor Tech',
      url: 'https://gennoor.com',
    },
    description: 'Jalal Ahmed Khan runs Gennoor Tech in Mumbai, India: AI training for organizations, AI automation, and the Learning Studio courses.',
    knowsAbout: [
      'AI training',
      'AI automation',
      'Claude',
      'Azure AI',
    ],
    hasCredential: [
      { '@type': 'EducationalOccupationalCredential', name: 'Microsoft Certified Trainer (MCT)' },
      ...credentials.map(c => ({
        '@type': 'EducationalOccupationalCredential',
        name: `${c.issuer === 'GitHub' ? 'GitHub Certified' : 'Microsoft Certified'}: ${c.name}${c.level === 'Expert' || c.level === 'Associate' ? ` ${c.level}` : ''}`,
        credentialCategory: 'certification',
        recognizedBy: { '@type': 'Organization', name: c.issuer },
        dateCreated: c.earned,
      })),
    ],
    sameAs: [
      'https://www.linkedin.com/in/lostspace003/',
      'https://github.com/lostspace003',
      'https://learn.microsoft.com/en-us/users/lostspace003/transcript/vjw63s4jxnmmwre?tab=credentials-tab',
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export function WebSiteJsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': SITE_ID,
    name: 'Gennoor Tech',
    url: 'https://gennoor.com',
    description: 'AI training and automation, with Claude. Mumbai, India.',
    inLanguage: 'en',
    publisher: { '@id': ORG_ID },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export function ServiceJsonLd({ name, description, url }: { name: string; description: string; url: string }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description,
    url,
    provider: {
      '@type': 'Organization',
      name: 'Gennoor Tech',
      url: 'https://gennoor.com',
    },
    serviceType: 'AI training and automation',
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export function BreadcrumbJsonLd({ items }: { items: { name: string; url: string }[] }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export function FAQJsonLd({ faqs }: { faqs: { question: string; answer: string }[] }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export function CourseJsonLd({
  title,
  description,
  url,
  courseCode,
  duration,
  level,
  audience,
  image,
}: {
  title: string
  description: string
  url: string
  courseCode?: string
  duration?: string
  level?: string
  audience?: string
  image?: string
}) {
  // Schema.org Course — eligible for Google's Course Info rich-result snippet.
  // ISO-8601 duration: "~36 min" → "PT36M". Best-effort parse.
  const isoDuration = (() => {
    if (!duration) return undefined
    const m = duration.match(/(\d+)\s*min/i)
    if (m) return `PT${m[1]}M`
    const h = duration.match(/(\d+)\s*hour/i)
    if (h) return `PT${h[1]}H`
    return undefined
  })()

  const data = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: title,
    description,
    url,
    courseCode,
    provider: {
      '@type': 'Organization',
      name: 'Gennoor Tech',
      sameAs: 'https://gennoor.com',
      url: 'https://gennoor.com',
    },
    inLanguage: 'en',
    isAccessibleForFree: true,
    educationalLevel: level,
    audience: audience ? { '@type': 'EducationalAudience', educationalRole: audience } : undefined,
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      courseWorkload: isoDuration,
      url,
    },
    offers: {
      '@type': 'Offer',
      availability: 'https://schema.org/InStock',
      url,
    },
    ...(image && { image }),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

/**
 * A blog post, as search engines read it. The picture is the post's share picture; the author
 * is the company when the post is signed by the team (a team is not a person).
 */
export function ArticleJsonLd({
  title,
  description,
  url,
  datePublished,
  dateModified,
  authorName,
  authorIsTeam,
  image,
  section,
  keywords,
  wordCount,
}: {
  title: string
  description: string
  url: string
  datePublished: string
  dateModified?: string
  authorName: string
  authorIsTeam?: boolean
  image?: string
  section?: string
  keywords?: string[]
  wordCount?: number
}) {
  const publisher = {
    '@type': 'Organization',
    name: 'Gennoor Tech',
    url: 'https://gennoor.com',
    logo: { '@type': 'ImageObject', url: 'https://gennoor.com/media/logos/gennoor-tech-icon-white_180x180_apple-touch-icon.png' },
  }
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: title,
    description,
    url,
    inLanguage: 'en',
    datePublished,
    dateModified: dateModified || datePublished,
    author: authorIsTeam
      ? { '@type': 'Organization', name: 'Gennoor Tech', url: 'https://gennoor.com/about' }
      : { '@type': 'Person', name: authorName, url: 'https://gennoor.com/about/founder' },
    publisher,
    ...(image && { image: [image] }),
    ...(section && { articleSection: section }),
    ...(keywords && keywords.length > 0 && { keywords: keywords.join(', ') }),
    ...(wordCount && { wordCount }),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}

export interface CourseSeo {
  slug: string
  code: string
  title: string
  description: string
  level: string
  vendor: string
  hours: number
  outcomes: string[]
  imageUrl: string
  hasPromo: boolean
  uploadDate: string
  rating?: { average: number; count: number }
}

/** Course (+ preview video) structured data for a Learning Studio course page. Real data only. */
export function LmsCourseJsonLd({ c }: { c: CourseSeo }) {
  const url = `https://gennoor.com/studio/${c.slug}`
  const provider = { '@type': 'Organization', name: 'Gennoor Tech', url: 'https://gennoor.com' }
  const workload = c.hours > 0 ? `PT${Math.max(1, Math.round(c.hours))}H` : undefined
  const course: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    '@id': `${url}#course`,
    name: c.title,
    description: c.description,
    url,
    courseCode: c.code,
    inLanguage: 'en',
    educationalLevel: c.level,
    image: c.imageUrl,
    provider,
    author: { '@type': 'Person', name: 'Jalal Ahmed Khan', url: 'https://gennoor.com/about/founder' },
    teaches: c.outcomes.slice(0, 12),
    offers: { '@type': 'Offer', availability: 'https://schema.org/InStock', url },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      courseWorkload: workload,
      instructor: { '@type': 'Person', name: 'Jalal Ahmed Khan' },
    },
  }
  if (workload) course.timeRequired = workload
  if (c.rating && c.rating.count > 0) {
    course.aggregateRating = { '@type': 'AggregateRating', ratingValue: c.rating.average.toFixed(1), ratingCount: c.rating.count, bestRating: 5, worstRating: 1 }
  }
  const graph: Record<string, unknown>[] = [course]
  if (c.hasPromo) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: `${c.title}: course preview`,
      description: c.description,
      thumbnailUrl: [c.imageUrl],
      uploadDate: c.uploadDate,
      isAccessibleForFree: true,
      publisher: provider,
    })
  }
  return (
    <>
      {graph.map((g, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(g) }} />
      ))}
    </>
  )
}

/**
 * A film of ours, so a search engine can show it as a video result: its name, what it says, its picture, its length
 * and when it was first published. Only for a film that plays on the page where this is written.
 */
export function VideoJsonLd({ name, description, thumbnail, contentPath, seconds, uploaded, pagePath }: {
  name: string
  description: string
  /** From the slash: '/videos/x-poster.jpg' */
  thumbnail: string
  /** From the slash: '/videos/x.mp4' */
  contentPath: string
  seconds: number
  /** When the film was first put on the site, as an ISO date */
  uploaded: string
  /** The page it plays on, from the slash */
  pagePath: string
}) {
  const abs = (p: string) => (p.startsWith('http') ? p : `https://gennoor.com${p}`)
  const s = Math.max(1, Math.round(seconds))
  const data = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name,
    description: description.length > 300 ? `${description.slice(0, 297).replace(/\s+\S*$/, '')}…` : description,
    thumbnailUrl: [abs(thumbnail)],
    contentUrl: abs(contentPath),
    uploadDate: uploaded,
    duration: `PT${Math.floor(s / 60)}M${s % 60}S`,
    inLanguage: 'en',
    isFamilyFriendly: true,
    url: abs(pagePath),
    publisher: { '@id': ORG_ID },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: ldJson(data) }}
    />
  )
}
