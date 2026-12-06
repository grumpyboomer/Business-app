import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { press, spring } from '../../lib/motion'

/**
 * Start-time chips that show only the free slots (OpenTable / Resy). Long-press a chip to open
 * the wheel picker for a custom time (Uber "Schedule ahead"); the "Other time" chip is the
 * button alternative for people who can't long-press.
 */
export default function SlotChips({
  times,
  value,
  onChange,
  onCustom,
  endLabel,
}: {
  times: readonly string[]
  value: string | null
  onChange: (time: string) => void
  /** Opens the custom-time wheel, starting at the given time. Without it there is no "Other time" chip. */
  onCustom?: (from: string | null) => void
  /** "→ 20:00" under the selected chip. */
  endLabel: (time: string) => string
}) {
  const scroller = useRef<HTMLDivElement>(null)

  // Keep the chosen chip in view (e.g. after the wheel picked a time further along). Scroll only
  // this row: scrollIntoView would also scroll the sheet's own root while it slides in, which
  // left the plan sheet stuck at the top of the screen.
  useEffect(() => {
    const row = scroller.current
    const el = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !el) return
    const r = row.getBoundingClientRect()
    const c = el.getBoundingClientRect()
    row.scrollLeft += c.left + c.width / 2 - (r.left + r.width / 2)
  }, [value])

  const custom = value !== null && !times.includes(value)
  return (
    <div ref={scroller} className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Start time">
      {custom && <Slot time={value} selected end={endLabel(value)} onSelect={() => onCustom?.(value)} onLong={() => onCustom?.(value)} />}
      {times.map((t) => (
        <Slot key={t} time={t} selected={t === value} end={endLabel(t)} onSelect={() => onChange(t)} onLong={() => onCustom?.(t)} />
      ))}
      {onCustom && <button
        type="button"
        onClick={() => onCustom(value)}
        className="focus-ring inline-flex min-h-[56px] shrink-0 snap-start items-center rounded-2xl border border-dashed border-slate/60 px-4 text-[15px] font-semibold text-slate"
      >
        Other time
      </button>}
    </div>
  )
}

function Slot({ time, selected, end, onSelect, onLong }: { time: string; selected: boolean; end: string; onSelect: () => void; onLong: () => void }) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      aria-label={`Start at ${time}, ends ${end.replace('→ ', '')}`}
      whileTap={press}
      transition={spring.snappy}
      onPointerDown={(e) => {
        fired.current = false
        start.current = { x: e.clientX, y: e.clientY }
        clear()
        timer.current = window.setTimeout(() => {
          fired.current = true
          onLong()
        }, 500)
      }}
      onPointerMove={(e) => {
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) clear()
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onPointerLeave={clear}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (fired.current) return
        onSelect()
      }}
      className={`focus-ring inline-flex min-h-[56px] shrink-0 snap-start select-none flex-col items-center justify-center rounded-2xl border px-4 leading-tight ${
        selected ? 'border-transparent bg-mint text-deep' : 'border-line bg-white text-ink'
      }`}
      style={{ WebkitTouchCallout: 'none' }}
    >
      <span className="font-display text-[17px] font-semibold tabular-nums">{time}</span>
      <span className={`text-[12px] tabular-nums ${selected ? 'text-deep/75' : 'text-slate'}`}>{end}</span>
    </motion.button>
  )
}
