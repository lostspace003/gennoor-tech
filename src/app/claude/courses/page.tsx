import { permanentRedirect } from 'next/navigation'

// The breadcrumb "Courses" step: there is no separate list page, the courses are on /claude.
export default function CoursesIndex() {
  // Permanent (308), so a search engine moves this address's standing to /claude instead of keeping both
  permanentRedirect('/claude#courses')
}
