import { cn } from '@/lib/utils'

const ARC: Array<[number, number]> = [[98.1, 77.7], [86.5, 92.6], [69.7, 100.9], [50.9, 101], [34, 92.9], [22.2, 78.3], [18, 60], [22.2, 41.7], [34, 27.1], [50.9, 19], [69.7, 19.1], [86.5, 27.4]]
const DOT = 7.4
// The logo's two colours on the website, the same in both looks
const BLUE = '#3d94ff'
const GOLD = '#ffb02e'

/**
 * The name as the logo (owner, 15 December 2026: "when we are writing this G, then why to repeat G again?"):
 * the ring of dots IS the G of "Gennoor", and the other letters follow it on one line. Everything is measured in
 * the size of the letters, so a size is given once, as the font size, and the G always fits. The G is as tall as
 * the T, and its lowest dots go a little below the line: only two dots reach the bottom of the ring, so a G set exactly
 * on the line looks as if it floats ("The dotted G looks to be in air").
 * The words are for the eye only: the link or the picture around it says "Gennoor Tech" to a screen reader.
 */
export default function BrandName({ under, className, underClassName }: { under?: string; className?: string; underClassName?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex flex-col items-center font-sans font-extrabold tracking-[-0.01em] whitespace-nowrap', className)}>
      <span className="block leading-none">
        <svg viewBox={`${18 - DOT} ${19 - DOT} ${84 + 2 * DOT} ${82 + 2 * DOT}`} className="inline-block" style={{ height: '0.86em', width: 'auto', verticalAlign: '-0.065em', marginRight: '0.06em' }}>
          {ARC.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={DOT} fill={BLUE} />)}
          <circle cx={74} cy={60} r={DOT} fill={GOLD} />
          <circle cx={88} cy={60} r={DOT} fill={GOLD} />
          <circle cx={102} cy={60} r={DOT} fill={BLUE} />
        </svg>
        <span className="text-gray-900">e</span><span style={{ color: BLUE }}>nn</span><span style={{ color: GOLD }}>oo</span><span style={{ color: BLUE }}>r</span><span className="text-gray-700"> Tech</span>
      </span>
      {under && <span className={cn('mt-1.5 block font-heading font-bold uppercase tracking-[0.1em] text-gray-500', underClassName)} style={{ lineHeight: 1 }}>{under}</span>}
    </span>
  )
}
