import { Plus_Jakarta_Sans, Sora } from 'next/font/google'

/**
 * The site's two typefaces, the same two the logo is drawn in (src/components/GennoorLogo.tsx,
 * public/email/header.png): Plus Jakarta Sans for reading and for the interface, Sora for the large
 * headings. See docs/DESIGN.md, "Type".
 *
 * next/font downloads them when the site is built and serves them from gennoor.com itself: no request
 * to Google from a visitor's browser, one variable file for each (every weight in one), latin letters
 * only, shown in the system face until loaded (`swap`) with a fallback sized to match so nothing jumps.
 *
 * They reach the page as two CSS variables on <html>: --font-sans and --font-display.
 */
export const fontSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
})

export const fontDisplay = Sora({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
})

/** Put on <html>: both variables, ready for every page and every component. */
export const fontVariables = `${fontSans.variable} ${fontDisplay.variable}`
