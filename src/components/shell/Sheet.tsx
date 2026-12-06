import { Sheet as ModalSheet } from 'react-modal-sheet'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { duration, ease } from '../../lib/motion'
import Icon from '../ui/Icon'
import { useReduceMotion } from './ReduceMotion'
import { sheetClosed, sheetOpened } from './sheetHistory'

/**
 * The shell bottom sheet: react-modal-sheet with the brand look and iOS detents.
 * Shared contract (docs/iphone/OWNERSHIP.md); every track uses this, never react-modal-sheet directly.
 *
 *   <Sheet open={open} onClose={() => setOpen(false)} title="Must have">…</Sheet>
 *   <Sheet open detents={DETENTS.half} …>            // medium + large, iOS style
 *   <Sheet open footer={<Button block …/>} …>       // pinned action under the scroll area
 *
 * Detents: 'content' (default) hugs its content up to the full height; or snap points as
 * fractions of the screen height (ascending, react-modal-sheet adds 0 and 1 itself).
 * Drag down or tap the backdrop to close; the close button is the non-drag alternative.
 * Escape and the browser's Back (or iOS Safari's edge swipe) close the top sheet: each open sheet
 * pushes one history entry (sheetHistory.ts). Focus returns to the control that opened it.
 */

export const DETENTS = {
  /** Medium (about half) and large, like iOS .medium / .large. */
  half: [0.5, 1] as number[],
  /** Small peek, medium, large. */
  peek: [0.25, 0.5, 1] as number[],
}

export interface SheetProps {
  open: boolean
  onClose: () => void
  /** Visible title, also the dialog's accessible name. */
  title: string
  /** Hide the visible title (it stays the accessible name). */
  hideTitle?: boolean
  children: ReactNode
  /** 'content' (default) or ascending snap points (fractions of the screen height). */
  detents?: 'content' | number[]
  /** Index into `detents` to open at (snap-point sheets only). Defaults to the largest. */
  initialSnap?: number
  /** Pinned under the scrolling content (e.g. "Continue · SAR 1,240"). */
  footer?: ReactNode
  /** Shown right of the title, e.g. the AI tag or "2 of 4". */
  accessory?: ReactNode
  /** Block drag-to-close (e.g. while paying). The close button still works unless disableClose. */
  disableDrag?: boolean
  disableClose?: boolean
  onSnap?: (index: number) => void
  className?: string
}

export default function Sheet({
  open,
  onClose,
  title,
  hideTitle = false,
  children,
  detents = 'content',
  initialSnap,
  footer,
  accessory,
  disableDrag = false,
  disableClose = false,
  onSnap,
  className = '',
}: SheetProps) {
  const reduced = useReduceMotion()
  const titleId = useId()
  useSheetHistory(titleId, open, onClose, disableClose)
  const [footerEl, setFooterEl] = useState<HTMLDivElement | null>(null)
  const footerHeight = useHeight(footerEl)
  const snapPoints = Array.isArray(detents) ? [0, ...detents.filter((d) => d > 0 && d < 1), 1] : undefined
  return (
    <ModalSheet
      isOpen={open}
      onClose={disableClose ? () => {} : onClose}
      detent={Array.isArray(detents) ? 'default' : 'content'}
      snapPoints={snapPoints}
      initialSnap={snapPoints ? (initialSnap !== undefined ? initialSnap + 1 : snapPoints.length - 1) : undefined}
      disableDrag={disableDrag}
      prefersReducedMotion={reduced}
      tweenConfig={{ ease: [...ease.sheet] as [number, number, number, number], duration: duration.sheet }}
      onSnap={onSnap}
    >
      <ModalSheet.Container
        unstyled
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`!rounded-t-[24px] bg-white text-ink shadow-2 ${className}`}
      >
        <ModalSheet.Header unstyled className="relative px-5 pt-2">
          <div className="mx-auto h-[5px] w-9 rounded-full bg-ink/20" aria-hidden="true" />
          <div className="flex min-h-12 items-center gap-3 pt-1">
            <h2 id={titleId} className={`flex-1 font-display text-[19px] font-semibold leading-6 ${hideTitle ? 'sr-only' : ''}`}>
              {title}
            </h2>
            {accessory}
            {!disableClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="focus-ring pressable -mr-2 inline-flex size-11 items-center justify-center rounded-full text-slate hover:bg-ink/5"
              >
                <span className="grid size-[30px] place-items-center rounded-full bg-ink/[0.08] dark:bg-paper/[0.12]">
                  <Icon name="close" size={16} />
                </span>
              </button>
            )}
          </div>
        </ModalSheet.Header>
        {/* A focused field never ends up hidden by the pinned footer (WCAG 2.4.11). */}
        <ModalSheet.Content unstyled scrollClassName="px-5 pb-4" scrollStyle={footer ? { scrollPaddingBottom: footerHeight } : undefined}>
          {children}
          {!footer && <div style={{ height: 'var(--safe-bottom)' }} aria-hidden="true" />}
        </ModalSheet.Content>
        {footer && (
          <div ref={setFooterEl} className="border-t border-line bg-white px-5 pt-3" style={{ paddingBottom: 'max(var(--safe-bottom), 16px)' }}>
            {footer}
          </div>
        )}
      </ModalSheet.Container>
      <ModalSheet.Backdrop unstyled onTap={disableClose ? undefined : onClose} className="bg-deep/40" />
    </ModalSheet>
  )
}

/**
 * Escape, Back and focus for one sheet. The history entry is removed a tick after the sheet
 * closes, so React's StrictMode re-run of the effect (dev only) does not push it twice.
 */
function useSheetHistory(id: string, open: boolean, onClose: () => void, locked: boolean): void {
  const latest = useRef({ onClose, locked })
  latest.current = { onClose, locked }
  const pending = useRef<number | null>(null)
  const opener = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    if (pending.current !== null) {
      window.clearTimeout(pending.current)
      pending.current = null
    } else {
      const active = document.activeElement
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null
      sheetOpened(id, () => latest.current.onClose(), () => latest.current.locked)
    }
    return () => {
      pending.current = window.setTimeout(() => {
        pending.current = null
        sheetClosed(id)
        const back = opener.current
        opener.current = null
        const focus = document.activeElement
        const lost = !focus || focus === document.body || Boolean(focus.closest('[role="dialog"]'))
        if (back?.isConnected && lost) back.focus({ preventScroll: true })
      }, 0)
    }
  }, [id, open])
}

/** Live height of an element (0 when absent). */
function useHeight(el: HTMLElement | null): number {
  const [h, setH] = useState(0)
  useEffect(() => {
    if (!el) return
    const ro = new ResizeObserver(() => setH(el.offsetHeight))
    ro.observe(el)
    setH(el.offsetHeight)
    return () => ro.disconnect()
  }, [el])
  return h
}
