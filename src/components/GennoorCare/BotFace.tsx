/**
 * The faces of our two assistants (src/lib/assistants.ts), each in its whole picture, hair and shoulders too (owner,
 * 16 December 2026). Buzz, on the website, is an illustration of the owner that blinks; a moving picture cannot be
 * stopped by a style, so a visitor whose device asks for less movement is given the still one. Bella, inside a course,
 * is a drawn character, nobody real, and stands still. `large` is for a face of Bella's drawn wider than 48 pixels.
 */
export default function BotFace({ className, large, who = 'buzz' }: { className?: string; large?: boolean; who?: 'buzz' | 'bella' }) {
  const file = `/logos/${who}-face${large && who === 'bella' ? '-large' : ''}`
  const size = large && who === 'bella' ? 240 : 96
  return (
    <picture className="contents">
      <source media="(prefers-reduced-motion: reduce)" srcSet={`${file}.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={who === 'buzz' ? `${file}-live.webp` : `${file}.webp`} alt="" width={size} height={size} className={`rounded-full object-cover ${className || ''}`} />
    </picture>
  )
}
