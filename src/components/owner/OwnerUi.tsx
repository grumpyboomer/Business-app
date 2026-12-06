import type { ReactNode } from 'react'
import { hapticRef } from '../../lib/haptics'

/** Shared building blocks for the owner screens (Host tab). Owner track only. */

/** Page column: phone-width content, centred in the laptop frame and on wide screens. */
export function OwnerPage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[560px] ${className}`}>{children}</div>
}

/**
 * Pinned bottom bar for a flow screen (tab bar hidden). It sticks to the bottom of the screen's
 * scroller and clears the home indicator. Glass layer 2 of 2 (the nav bar is the other).
 */
export function BottomBar({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="glass-flat sticky bottom-0 z-10 mt-6 border-t border-line px-4 pt-3" style={{ paddingBottom: 'max(var(--safe-bottom), 12px)' }}>
      <div className="mx-auto max-w-[560px]">
        {children}
        {note && <p className="mt-2 text-center text-[13px] leading-[18px] text-slate">{note}</p>}
      </div>
    </div>
  )
}

/** iOS inset grouped list section. */
export function Group({ title, footer, children, className = '' }: { title?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mt-6 px-4 ${className}`}>
      {title && <h2 className="label mb-2 px-1">{title}</h2>}
      <div className="card divide-y divide-line overflow-hidden">{children}</div>
      {footer && <p className="mt-2 px-1 text-[13px] leading-[18px] text-slate">{footer}</p>}
    </section>
  )
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 text-slate">
      <path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A tappable list row: leading slot, title, subtitle, trailing value and a chevron. */
export function Row({
  title,
  subtitle,
  leading,
  trailing,
  onClick,
  chevron = true,
  label,
}: {
  title: ReactNode
  subtitle?: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  chevron?: boolean
  /** Accessible name when the visible text is not enough. */
  label?: string
}) {
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-6 text-ink">{title}</span>
        {subtitle && <span className="block text-[15px] leading-5 text-slate">{subtitle}</span>}
      </span>
      {trailing && <span className="shrink-0 text-right text-[15px] text-slate">{trailing}</span>}
      {onClick && chevron && <Chevron />}
    </>
  )
  if (!onClick) return <div className="flex min-h-14 items-center gap-3 px-4 py-3">{body}</div>
  return (
    <button type="button" onClick={onClick} aria-label={label} className="focus-ring flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-ink/5">
      {body}
    </button>
  )
}

/** Numbered step circle that turns solid Mint with a check once done (Deep Ink check on Mint). */
export function StepDot({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold tabular-nums transition-colors duration-300 ${done ? 'bg-mint text-deep' : 'border border-line text-slate'}`}
    >
      {done ? (
        <svg width="16" height="16" viewBox="0 0 16 16">
          <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        n
      )}
    </span>
  )
}

/** Round − / + stepper button. Real taps tick a haptic on iPhone (price tick moment). */
export function StepButton({ label, onClick, disabled, children, haptic = false }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; haptic?: boolean }) {
  return (
    <button
      ref={haptic ? hapticRef : undefined}
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="focus-ring pressable relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white text-[22px] font-semibold text-ink disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** The prototype's "pick one" pill (selected = solid Mint, Deep Ink text). */
export function chipClass(on: boolean) {
  return `focus-ring pressable inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold ${on ? 'border-transparent bg-mint text-deep' : 'border-line bg-white text-ink'}`
}
