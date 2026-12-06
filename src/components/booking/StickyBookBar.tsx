import { AnimatePresence, motion } from 'motion/react'
import type { Space } from '../../data/types'
import { shortDate } from '../../lib/checkout'
import type { BookingDraft } from '../../lib/journey'
import { spring } from '../../lib/motion'
import { formatSAR } from '../../lib/pricing'
import Button from '../ui/Button'
import Money from './Money'

/** Matches the first tier of CANCELLATION_TERMS (config/business.ts): full refund up to 7 days before. */
const FREE_CANCEL_DAYS = 7
import type { BookingDerived } from './useBookingDraft'

/**
 * Sticky booking bar on the space page (Airbnb): the price, the chosen date and time, the
 * cancellation line, and Book (the word the match card and the Bookings tab use, P1-8). It slides up once the inline price block leaves the view.
 * Tapping the price opens the price sheet.
 */
export default function StickyBookBar({
  space,
  draft,
  derived,
  visible,
  bookable,
  onReserve,
  onPrice,
}: {
  space: Space
  draft: BookingDraft | null
  derived: BookingDerived | null
  visible: boolean
  bookable: boolean
  onReserve: () => void
  onPrice: () => void
}) {
  const planned = Boolean(draft?.date && draft.startTime && derived?.breakdown)
  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          key="bar"
          initial={{ y: '110%' }}
          animate={{ y: 0 }}
          exit={{ y: '110%' }}
          transition={spring.smooth}
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 pt-3 shadow-2 backdrop-blur-sm"
          style={{ paddingBottom: 'max(var(--safe-bottom), 12px)' }}
        >
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <button type="button" onClick={onPrice} className="focus-ring min-w-0 flex-1 rounded-chip text-left" aria-label="Price details">
              <span className="block truncate text-[17px] font-semibold text-ink">
                {planned && derived?.breakdown ? (
                  <>
                    <Money value={derived.breakdown.total} className="underline decoration-1 underline-offset-4" />
                    <span className="font-normal text-slate"> · {shortDate(draft!.date!)} · {draft!.startTime}–{derived.endTime}</span>
                  </>
                ) : (
                  <>
                    <span className="underline decoration-1 underline-offset-4">{formatSAR(space.pricePerHour)}</span>
                    <span className="font-normal text-slate"> / hour · min {space.minHours} h</span>
                  </>
                )}
              </span>
              <span className="block text-[13px] leading-4 text-slate">Free cancellation to {FREE_CANCEL_DAYS} days before</span>
            </button>
            <Button variant="primary" haptic disabled={!bookable} onClick={onReserve} className="h-12 shrink-0 px-6 text-[17px]">
              {bookable ? 'Book' : 'Not bookable yet'}
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
