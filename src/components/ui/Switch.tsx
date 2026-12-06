import type { ReactNode } from 'react'

/**
 * Does this browser draw `<input type=checkbox switch>` itself? Safari 17.4+ does (18+ also plays
 * the iOS haptic on a real tap). Elsewhere (iOS before 17.4, Chrome in the laptop frame, Android)
 * the attribute is ignored and a plain square checkbox would show.
 */
export const NATIVE_SWITCH = typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype

/**
 * An on/off row (UI-4, P0-2): the label on the left, a switch on the right, at least 44 pt tall.
 * Where the native switch exists it is used as is. Elsewhere the same checkbox is drawn as an iOS
 * switch in CSS: a 51×31 track (mint when on) with a white 27 px thumb that moves by transform
 * only, with no slide under Reduce motion. Both forms are `role="switch"`, so VoiceOver says
 * "switch, on" or "off", and both show the focus ring.
 */
export default function Switch({
  checked,
  onChange,
  children,
  description,
  disabled = false,
  className = '',
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
  description?: ReactNode
  disabled?: boolean
  className?: string
}) {
  const input = (
    <input
      type="checkbox"
      role="switch"
      // `switch` is a valid HTML attribute in Safari 17.4+; React passes unknown lowercase attributes through.
      {...(NATIVE_SWITCH ? { switch: '' } : {})}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      className={
        NATIVE_SWITCH
          ? 'focus-ring size-6 shrink-0 accent-[var(--c-accent)]'
          : 'peer focus-ring m-0 block h-[31px] w-[51px] cursor-pointer appearance-none rounded-full bg-ink/15 transition-colors duration-200 checked:bg-mint disabled:cursor-not-allowed motion-reduce:transition-none [html[data-reduce-motion]_&]:transition-none'
      }
    />
  )
  return (
    <label className={`flex min-h-11 items-center justify-between gap-4 ${disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'} ${className}`}>
      <span className="flex flex-col">
        <span className="font-semibold text-ink">{children}</span>
        {description && <span className="text-[15px] leading-5 text-slate">{description}</span>}
      </span>
      {NATIVE_SWITCH ? (
        input
      ) : (
        <span className="relative inline-flex shrink-0">
          {input}
          {/* The thumb: real white in both themes (bg-white is the surface colour in dark mode). */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[2px] top-[2px] size-[27px] rounded-full bg-[var(--sr-white)] shadow-[0_3px_8px_rgb(0_0_0/.15),0_1px_1px_rgb(0_0_0/.16)] transition-transform duration-200 ease-[var(--ease-out)] peer-checked:translate-x-5 motion-reduce:transition-none [html[data-reduce-motion]_&]:transition-none"
          />
        </span>
      )}
    </label>
  )
}
