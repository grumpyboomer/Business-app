import { useEffect, useState } from 'react'
import type { Criterion, CriterionKey } from '../../lib/match'
import { useReduceMotion } from '../shell/ReduceMotion'

/**
 * 4-segment match ring (guests · event · city · budget). Met = Aurora segment, missed = hollow
 * outline, not asked = faint track. Segments fade in one by one over about 700 ms the first time
 * it is shown (`play`), opacity only.
 * The centre shows the count, never a bare percentage (DECISION-BRIEF §5): "3" over "of 4".
 */
const ORDER: CriterionKey[] = ['guests', 'event', 'city', 'budget']
const SHORT: Record<CriterionKey, string> = { guests: 'guests', event: 'event', city: 'city', budget: 'budget' }

export default function MatchRing({
  criteria,
  size = 56,
  play = true,
  tone = 'light',
  className = '',
}: {
  criteria: Criterion[]
  size?: number
  /** Animate the fill now (the card became visible). */
  play?: boolean
  /** 'glass' when it sits on a photo. */
  tone?: 'light' | 'glass'
  className?: string
}) {
  const reduced = useReduceMotion()
  const [filled, setFilled] = useState(reduced)
  useEffect(() => {
    if (reduced) return setFilled(true)
    if (!play) return
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setFilled(true)))
    return () => cancelAnimationFrame(t)
  }, [play, reduced])

  const by = Object.fromEntries(criteria.map((c) => [c.key, c])) as Record<CriterionKey, Criterion>
  const asked = criteria.filter((c) => c.met !== null)
  const met = asked.filter((c) => c.met).length
  // Under 36 px (map pins) the ring is thinner and the centre count is left out; the pin's label says it.
  const mini = size < 36
  const stroke = mini ? 3 : 5
  const r = (size - stroke) / 2 - (mini ? 0.5 : 1)
  const c = 2 * Math.PI * r
  const gap = mini ? 3 : 6
  const seg = c / 4 - gap
  const gid = `ring-${criteria.map((x) => `${x.key}${x.met}`).join('')}-${size}`

  const label = `Fits ${met} of ${asked.length}: ${ORDER.map((k) => `${SHORT[k]} ${by[k]?.met === null ? 'not asked' : by[k]?.met ? 'met' : 'not met'}`).join(', ')}`

  return (
    <div
      role="img"
      aria-label={label}
      className={`grid shrink-0 place-items-center rounded-full ${className.includes('absolute') ? '' : 'relative'} ${tone === 'glass' ? 'bg-white/85 shadow-1 backdrop-blur dark:bg-[#161F5C]/85' : ''} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--sr-mint)" />
            <stop offset="1" stopColor="var(--sr-cyan)" />
          </linearGradient>
        </defs>
        {ORDER.map((k, i) => {
          const m = by[k]?.met ?? null
          const offset = (c / 4) * i + gap / 2
          return (
            <g key={k}>
              {/* track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={m === false ? 'var(--sr-slate)' : 'currentColor'}
                strokeOpacity={m === false ? 0.55 : 0.12}
                strokeWidth={m === false ? 1.5 : stroke}
                strokeDasharray={`${seg} ${c - seg}`}
                strokeDashoffset={-offset}
                strokeLinecap="round"
                className="text-ink"
              />
              {m === true && (
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={`url(#${gid})`}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={`${seg} ${c - seg}`}
                  strokeDashoffset={-offset}
                  className="d-ring-seg"
                  // Fills segment by segment over about 700 ms (opacity only).
                  style={{ opacity: filled ? 1 : 0, transitionDelay: `${i * 150}ms` }}
                />
              )}
            </g>
          )
        })}
      </svg>
      {!mini && <span className="relative text-center leading-none text-ink" aria-hidden="true">
        <span className="block font-display text-[17px] font-bold tabular-nums">{asked.length ? met : '–'}</span>
        <span className="block text-[10px] font-semibold text-slate">{asked.length ? `of ${asked.length}` : 'no brief'}</span>
      </span>}
    </div>
  )
}
