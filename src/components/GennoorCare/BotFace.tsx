/**
 * The face of our two assistants, Buzz and Bell (src/lib/assistants.ts): the same for both, an illustration of the owner
 * that blinks, in its whole picture, hair and shoulders too (owner, 16 December 2026). A moving picture cannot be stopped
 * by a style, so a visitor whose device asks for less movement is given the still one instead. `large` is for a face
 * drawn wider than 48 pixels.
 */
export default function BotFace({ className, large }: { className?: string; large?: boolean }) {
  const file = large ? '/logos/buzz-face-large' : '/logos/buzz-face'
  const size = large ? 240 : 96
  return (
    <picture className="contents">
      <source media="(prefers-reduced-motion: reduce)" srcSet={`${file}.webp`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${file}-live.webp`} alt="" width={size} height={size} className={`rounded-full object-cover ${className || ''}`} />
    </picture>
  )
}
