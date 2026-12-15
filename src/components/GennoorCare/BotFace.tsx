/**
 * The assistant's face: an illustration of the owner that blinks (owner, 15 December 2026). A moving picture cannot be stopped
 * by a style, so a visitor whose device asks for less movement is given the still one instead.
 */
export default function BotFace({ className }: { className?: string }) {
  return (
    <picture className="contents">
      <source media="(prefers-reduced-motion: reduce)" srcSet="/logos/gennoorcare-face.webp" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logos/gennoorcare-face-live.webp" alt="" width={96} height={96} className={`rounded-full object-cover ${className || ''}`} />
    </picture>
  )
}
